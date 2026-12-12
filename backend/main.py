import logging
import asyncio, contextlib, csv, io, json, math, os, secrets, time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, Header, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from CoolProp.CoolProp import PropsSI
from .physics import Parameters, simulate, thermal_step
from .diagnostics import Diagnostics
from . import storage
from .runtime import identity

from .integration import router as integration_router, check_freshness, ASSETS

VERSION = identity()
parameters=Parameters()
diagnostics=Diagnostics()
state={'running':True,'fault':'none','snapshot':None,'ticks':0,'thermal_limit':False}
external=[]
session_history=[]

def new_batch():
    # Illustrative 100 kg vessel, 65 kg initial charge, no makeup or gas withdrawal.
    return dict(elapsed_s=0., water_level_pct=65., hydrogen_total_kg=0.,
                oxygen_total_kg=0., electricity_kwh=0.)

def tick(advance=True):
    global parameters
    batch=state.setdefault('batch',new_batch())
    speed=state.get('speed',1)
    if advance:
        state['ticks']+=1
    load=parameters.current_a
    if not state.get('scenario'):
        load=min(500,load*(1+.015*math.sin(state['ticks']/25)))
    p=parameters.model_copy(update={'current_a':load})
    for _ in range(speed if advance else 0):
        rates=simulate(p)
        dt=2.
        if rates['water_kg_h']>0:
            dt=min(dt,batch['water_level_pct']*3600/rates['water_kg_h'])
        next_t=thermal_step(p,dt)
        if not 20<=next_t<=85:
            state.update(running=False,thermal_limit=True)
            break
        batch['elapsed_s']+=dt
        batch['water_level_pct']-=rates['water_kg_h']*dt/3600
        for quantity, rate in [('hydrogen_total_kg','hydrogen_kg_h'),
                               ('oxygen_total_kg','oxygen_kg_h'),('electricity_kwh','power_kw')]:
            batch[quantity]+=rates[rate]*dt/3600
        p=p.model_copy(update={'temperature_c':next_t})
        if batch['water_level_pct']<1e-9:
            batch['water_level_pct']=0.
            state['running']=False
            break
    parameters=parameters.model_copy(update={'temperature_c':p.temperature_c})
    values=simulate(p)
    values.update(**batch,speed=speed)
    fault=state['fault']
    values.update(timestamp=time.time(),source='SIMULATED',mode='simulation',
        vibration_mm_s=5.2 if fault=='compressor' else 1.2+.08*math.sin(state['ticks']/8),
        hydrogen_concentration_pct=.8 if fault=='leak' else 0,
        voltage_residual_v=0,temperature_residual_c=0,
        equipment_health='attention' if fault!='none' else 'nominal', fault=fault)
    alerts=[]
    if fault=='compressor': alerts.append({'severity':'warning','asset':'C-101','message':'Synthetic vibration excursion: inspect compressor scenario.'})
    if fault=='leak': alerts.append({'severity':'critical','asset':'H2-101','message':'Synthetic H₂ detector excursion. Demonstration threshold exceeded.'})
    if values['temperature_c']>80: alerts.append({'severity':'warning','asset':'EL-101','message':'Simulated stack temperature above 80 °C.'})
    if values['hydrogen_kg_h']>0.8:
        alerts.append(dict(severity='critical',asset='GS-101',message='High simulated hydrogen output above demo setpoint 0.8 kg/h.'))
    if fault=='temperature':
        alerts.append(dict(severity='critical',asset='EL-101',message='High temperature test signal (82 C). Model is unchanged.'))
    if fault=='production':
        alerts.append(dict(severity='critical',asset='GS-101',message='High hydrogen flow test signal (0.9 kg/h). Model is unchanged.'))
    if fault=='equipment':
        alerts.append(dict(severity='critical',asset=state['failed_asset'],message='Injected equipment fault. Simulation test only.'))
    for alert in alerts:
        alert['code']=alert['asset']+'-'+alert['message'].split('.')[0]
    values['alerts']=alerts
    state['snapshot']=values
    session_history.append(values)
    del session_history[:-600]
    if state['thermal_limit']:
        alerts.append({'severity':'warning','asset':'EL-101','message':'Model temperature boundary reached. Adjust the scenario.'})
    if not batch['water_level_pct']:
        alerts.append({'severity':'warning','asset':'TK-101','message':'Simulated feedwater depleted. Start a new batch.'})
    values['equipment_health']='attention' if alerts else 'nominal'
    storage.save(values)

async def monitor():
    while True:
        try:
            await asyncio.to_thread(check_freshness)
        except Exception:
            logging.exception("Sensor monitoring failed")
        await asyncio.sleep(1)

async def loop():
    while True:
        await asyncio.sleep(2)
        if state['running']: tick()

@asynccontextmanager
async def lifespan(app):
    tick(False); task=asyncio.create_task(loop()); watcher=asyncio.create_task(monitor())
    yield
    watcher.cancel()
    with contextlib.suppress(asyncio.CancelledError): await watcher
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError): await task

app=FastAPI(title='VOLTERA Research API',version='0.1.0',lifespan=lifespan,
    description='Illustrative PEM prototype. No physical control endpoints. All live dashboard data is simulated.')
app.include_router(integration_router)

def allowed_origin(scope):
    origin=scope.headers.get('origin')
    port=scope.url.port or 80
    return origin is None or origin in {f'http://{host}:{p}' for host in ('localhost','127.0.0.1') for p in (port,5173)}

@app.middleware('http')
async def local_origin(request: Request, call_next):
    if request.method not in ('GET','HEAD','OPTIONS') and not allowed_origin(request):
        return Response('Origin not allowed',403)
    response=await call_next(request)
    if request.url.path in ('/', '/api/version', '/api/status'):
        response.headers['Cache-Control']='no-store'
    return response

@app.get('/api/version')
def version(): return VERSION

@app.get('/api/status')
def status(): return {**state,'build':VERSION['build'],'parameters':parameters.model_dump(),'external_samples':len(external)}

@app.get('/api/history')
def history(limit: int=300): return storage.history(max(1,min(limit,5000)))

@app.post('/api/simulate')
def simulation(p: Parameters):
    try: return simulate(p)
    except ValueError as e: raise HTTPException(422,str(e))

@app.put('/api/config')
async def configure(p: Parameters):
    global parameters
    simulation(p); parameters=p; state['thermal_limit']=False
    return parameters.model_dump()

class BatchRequest(BaseModel):
    parameters: Parameters
    speed: Literal[1,10,30]=1

@app.post('/api/batch')
async def start_batch(body: BatchRequest):
    global parameters
    simulation(body.parameters)
    parameters=body.parameters
    session_history.clear()
    state.update(batch=new_batch(),ticks=0,speed=body.speed,scenario=True,
                 running=True,thermal_limit=False,fault='none')
    tick(False)
    return status()

class Control(BaseModel):
    running: bool
    fault: Literal['none','compressor','leak','equipment','temperature','production']='none'
    failed_asset: str|None=None

@app.post('/api/demo')
async def demo(body: Control):
    if body.running and state.get('batch',{}).get('water_level_pct')==0:
        raise HTTPException(409,'Feedwater depleted. Start a new simulation batch.')
    if body.fault=='equipment' and body.failed_asset not in ASSETS:
        raise HTTPException(422,'Select a known equipment ID')
    changed=body.fault!=state['fault'] or body.failed_asset!=state.get('failed_asset')
    state.update(body.model_dump())
    if changed: tick(False)
    return {'running':state['running'],'fault':state['fault']}

@app.get('/api/reference')
def reference():
    path=Path(__file__).with_name('reference.local.json')
    if not path.is_file():return {'tests':[]}
    return FileResponse(path,headers={'Cache-Control':'no-store'})

@app.get('/api/diagnostics')
def ai(): return diagnostics.evaluate(state['snapshot'] or {},session_history)

class PropertyRequest(BaseModel):
    fluid: Literal['Water','Hydrogen','Oxygen']
    temperature_c: float=Field(60,ge=20,le=85)
    pressure_bar: float=Field(10,ge=1,le=30)

@app.post('/api/properties')
def properties(p: PropertyRequest):
    try:
        return {key:PropsSI(symbol,'T',p.temperature_c+273.15,'P',p.pressure_bar*1e5,p.fluid)
                for key,symbol in [('density_kg_m3','D'),('enthalpy_j_kg','H'),('heat_capacity_j_kg_k','C')]}
    except Exception as e: raise HTTPException(422,f'Property state unavailable: {e}')

class Sample(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    sensor: Literal['temperature','pressure','flow','voltage','current','hydrogen_concentration','water_level','vibration','power']
    value: float
    unit: str
    timestamp: float
    source: str=Field(min_length=1,max_length=100)

UNITS={'temperature':('°C',-20,150),'pressure':('bar',0,400),'flow':('kg/h',0,10000),'voltage':('V',0,2000),'current':('A',0,10000),'hydrogen_concentration':('%',0,100),'water_level':('%',0,100),'vibration':('mm/s',0,200),'power':('kW',0,100000)}

def validate_sample(s):
    unit,low,high=UNITS[s.sensor]
    if s.unit!=unit or not low<=s.value<=high: raise HTTPException(422,f'{s.sensor} requires {unit}, range {low}–{high}')
    if not time.time()-86400*365<=s.timestamp<=time.time()+60: raise HTTPException(422,'Timestamp is stale or in the future')

def authorize(token):
    configured=os.getenv('VOLTERA_INGEST_TOKEN')
    if not configured: raise HTTPException(503,'External ingestion disabled. Set VOLTERA_INGEST_TOKEN to opt in.')
    if not token or not secrets.compare_digest(token,configured): raise HTTPException(401,'Invalid ingestion token')

@app.post('/api/ingest')
def ingest(samples: list[Sample], x_ingest_token: str|None=Header(None)):
    authorize(x_ingest_token)
    if len(samples)>5000: raise HTTPException(413,'Maximum 5000 samples')
    for s in samples: validate_sample(s)
    external.extend([s.model_dump() for s in samples]); del external[:-5000]
    return {'accepted':len(samples),'physical_control':False}

@app.get('/api/external')
def external_data(x_ingest_token: str|None=Header(None)):
    authorize(x_ingest_token); return external

@app.post('/api/import-csv')
async def import_csv(request: Request):
    raw=await request.body()
    if len(raw)>2_000_000: raise HTTPException(413,'CSV exceeds 2 MB')
    try:
        rows=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        if not rows or len(rows)>5000: raise ValueError('Require 1–5000 rows')
        samples=[Sample(**row) for row in rows]
        for s in samples: validate_sample(s)
        # Offline imports stay separate from live demo, no credentials needed.
        external.extend([{**s.model_dump(),'source':'CSV / '+s.source} for s in samples]); del external[:-5000]
        return {'accepted':len(samples),'samples':external[-len(samples):],'notice':'Offline imported data; not live or plant-verified.'}
    except HTTPException: raise
    except Exception as e: raise HTTPException(422,str(e))

@app.get('/api/export')
def export():
    rows=storage.history(5000); out=io.StringIO()
    if rows:
        keys=list(dict.fromkeys(k for row in rows for k,v in row.items() if not isinstance(v,(list,dict))))
        writer=csv.DictWriter(out,fieldnames=keys,extrasaction='ignore');writer.writeheader();writer.writerows(rows)
    return Response(out.getvalue(),media_type='text/csv',headers={'Content-Disposition':'attachment; filename=voltera-simulated-history.csv'})

@app.get('/api/report')
def report():
    return Response(json.dumps({'generated_at':time.time(),'disclaimer':'SIMULATION ONLY. Illustrative plant; uncalibrated model. Not a safety assessment.',
        'parameters':parameters.model_dump(),'snapshot':state['snapshot'],'diagnostics':ai()},indent=2),media_type='application/json',headers={'Content-Disposition':'attachment; filename=voltera-research-report.json'})

@app.websocket('/ws')
async def stream(ws: WebSocket):
    if not allowed_origin(ws):
        await ws.close(code=1008); return
    await ws.accept()
    try:
        while True:
            await ws.send_json(status()); await asyncio.sleep(2)
    except (WebSocketDisconnect,RuntimeError): pass

DIST=Path(__file__).resolve().parents[1]/'frontend'/'dist'
if DIST.exists():
    app.mount('/assets',StaticFiles(directory=DIST/'assets'),name='assets')
    @app.get('/')
    def index(): return FileResponse(DIST/'index.html')
