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
from .integration import router as integration_router

parameters=Parameters()
diagnostics=Diagnostics()
state={'running':True,'fault':'none','snapshot':None,'ticks':0,'thermal_limit':False}
external=[]
session_history=[]

def tick():
    global parameters
    state['ticks']+=1
    # Deterministic, labelled synthetic load profile; physics generates process values.
    load=parameters.current_a*(1+.015*math.sin(state['ticks']/25))
    p=parameters.model_copy(update={'current_a':min(500,load)})
    values=simulate(p)
    fault=state['fault']
    values.update(timestamp=time.time(),source='SIMULATED',mode='simulation',
        vibration_mm_s=5.2 if fault=='compressor' else 1.2+.08*math.sin(state['ticks']/8),
        hydrogen_concentration_pct=.8 if fault=='leak' else 0,
        water_level_pct=65, voltage_residual_v=0,temperature_residual_c=0,
        equipment_health='attention' if fault!='none' else 'nominal', fault=fault)
    alerts=[]
    if fault=='compressor': alerts.append({'severity':'warning','asset':'C-101','message':'Synthetic vibration excursion: inspect compressor scenario.'})
    if fault=='leak': alerts.append({'severity':'critical','asset':'H2-101','message':'Synthetic H₂ detector excursion. Demonstration threshold exceeded.'})
    if values['temperature_c']>80: alerts.append({'severity':'warning','asset':'EL-101','message':'Simulated stack temperature above 80 °C.'})
    values['alerts']=alerts
    state['snapshot']=values
    session_history.append(values)
    del session_history[:-600]
    next_t=thermal_step(p,2)
    if not 20<=next_t<=85:
        state['running']=False; state['thermal_limit']=True
        values['alerts'].append({'severity':'warning','asset':'EL-101','message':'Simulation paused at model temperature boundary; adjust parameters.'})
    else: parameters=parameters.model_copy(update={'temperature_c':next_t})
    storage.save(values)

async def loop():
    while True:
        if state['running']: tick()
        await asyncio.sleep(2)

@asynccontextmanager
async def lifespan(app):
    tick(); task=asyncio.create_task(loop())
    yield
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError): await task

app=FastAPI(title='VOLTERA Research API',version='0.1.0',lifespan=lifespan,
    description='Illustrative PEM prototype. No physical control endpoints. All live dashboard data is simulated.')
app.include_router(integration_router)

@app.middleware('http')
async def local_origin(request: Request, call_next):
    origin=request.headers.get('origin')
    if request.method not in ('GET','HEAD','OPTIONS') and origin and origin not in ('http://127.0.0.1:8000','http://localhost:8000','http://localhost:5173','http://127.0.0.1:5173'):
        return Response('Origin not allowed',403)
    return await call_next(request)

@app.get('/api/status')
def status(): return {**state,'parameters':parameters.model_dump(),'external_samples':len(external)}

@app.get('/api/history')
def history(limit: int=300): return storage.history(max(1,min(limit,5000)))

@app.post('/api/simulate')
def simulation(p: Parameters):
    try: return simulate(p)
    except ValueError as e: raise HTTPException(422,str(e))

@app.put('/api/config')
def configure(p: Parameters):
    global parameters
    simulation(p); parameters=p; state['thermal_limit']=False
    return parameters.model_dump()

class Control(BaseModel):
    running: bool
    fault: Literal['none','compressor','leak']='none'

@app.post('/api/demo')
def demo(body: Control):
    state.update(body.model_dump()); return {'running':state['running'],'fault':state['fault']}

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
        keys=[k for k,v in rows[0].items() if not isinstance(v,(list,dict))]
        writer=csv.DictWriter(out,fieldnames=keys,extrasaction='ignore');writer.writeheader();writer.writerows(rows)
    return Response(out.getvalue(),media_type='text/csv',headers={'Content-Disposition':'attachment; filename=voltera-simulated-history.csv'})

@app.get('/api/report')
def report():
    return Response(json.dumps({'generated_at':time.time(),'disclaimer':'SIMULATION ONLY. Illustrative plant; uncalibrated model. Not a safety assessment.',
        'parameters':parameters.model_dump(),'snapshot':state['snapshot'],'diagnostics':ai()},indent=2),media_type='application/json',headers={'Content-Disposition':'attachment; filename=voltera-research-report.json'})

@app.websocket('/ws')
async def stream(ws: WebSocket):
    if ws.headers.get('origin') not in ('http://127.0.0.1:8000','http://localhost:8000','http://localhost:5173','http://127.0.0.1:5173',None):
        await ws.close(code=1008); return
    await ws.accept()
    try:
        while True:
            await ws.send_json({**state,'parameters':parameters.model_dump()}); await asyncio.sleep(2)
    except (WebSocketDisconnect,RuntimeError): pass

DIST=Path(__file__).resolve().parents[1]/'frontend'/'dist'
if DIST.exists():
    app.mount('/assets',StaticFiles(directory=DIST/'assets'),name='assets')
    @app.get('/')
    def index(): return FileResponse(DIST/'index.html')
