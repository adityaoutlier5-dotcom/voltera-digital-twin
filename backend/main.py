import logging
import asyncio, contextlib, csv, io, json, math, os, secrets, time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, Query, HTTPException, WebSocket, WebSocketDisconnect, Header, Request
from fastapi.responses import FileResponse, StreamingResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict
from threading import Lock
from .physics import Parameters, simulate, thermal_step
from . import storage, process, research, accounts
from .runtime import identity, release

from .integration import router as integration_router, check_freshness, ASSETS

VERSION = identity()
RELEASE = release()
STARTED = time.monotonic()
# The starting demonstration refills. Explicit research batches retain the zero-feed default.
parameters=Parameters(makeup_kg_h=120)
_diagnostics = None
_diagnostics_lock = Lock()


def get_diagnostics():
    """Train only on first use in a sync endpoint, never on the event loop."""
    global _diagnostics
    with _diagnostics_lock:
        if _diagnostics is None:
            from .diagnostics import Diagnostics
            _diagnostics = Diagnostics()
        return _diagnostics


state={'running':True,'fault':'none','snapshot':None,'ticks':0,'thermal_limit':False}
external=[]
session_history=[]

new_batch=research.batch

def tick(advance=True):
    global parameters
    batch=state.setdefault('batch',new_batch())
    speed=state.get('speed',1)
    if advance:
        state['ticks']+=1
    fault=state['fault']
    failed=state.get('failed_asset') if fault=='equipment' else None
    unit=state.setdefault('_unit',process.initial(parameters))
    p=parameters
    if not state.get('scenario') and parameters.control=='manual':
        p=p.model_copy(update={'current_a':min(500,p.current_a*(1+.015*math.sin(state['ticks']/25)))})
    remaining=2*speed if advance else 0.
    while True:
        before=unit.copy()
        try:
            values,p,dt=process.step(p,batch,unit,fault,failed,min(p.dt_s,remaining))
        except ArithmeticError:
            unit.update(before)
            state.update(running=False,thermal_limit=True)
            values,p,dt=process.step(p,batch,unit,fault,failed,0)
            break
        remaining-=dt
        if (batch['water_level_pct']<1e-9 and (advance or values['inlet_kg_h']<=0)) or unit['stored_kg']>=p.storage_kg-1e-10 and values['hydrogen_kg_h']>p.demand_kg_h:
            if batch['water_level_pct']<1e-9:batch['water_level_pct']=0.
            state['running']=False
            break
        if remaining<1e-8 or dt<=0:break
    parameters=parameters.model_copy(update={'temperature_c':p.temperature_c})
    values.update(**batch,speed=speed,parameters=parameters.model_dump(),run_id=state.setdefault('run_id',secrets.token_hex(6)))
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
    if fault in process.FAULTS:
        alerts.append(dict(severity='critical',asset=process.FAULTS[fault],message='Training fault - '+fault))
    if unit['phase']=='tripped':
        alerts.append(dict(severity='critical',asset='EL-101',message='Simulated trip latched. Clear the cause and reset in Control Room.'))
    if not state['running'] and values['available_kg']<1e-9:
        alerts.append(dict(severity='warning',asset='H2-101',message='Storage batch full. Change demand or start a new batch.'))
    level=batch['water_level_pct']
    if level<=0:
        alerts.append(dict(asset='TK-101',severity='critical',message='Water tank empty. Open inlet and resume to refill.'))
    elif level<=20:
        alerts.append(dict(asset='TK-101',severity='critical',message='Low water reserve (20% or less). Check treated supply.'))
    elif state['running'] and values['water_net_kg_h'] < -1e-8:
        alerts.append(dict(asset='TK-101',severity='warning',message='Water level falling. Consumption exceeds treated inlet.'))
    if state['running'] and p.demand_kg_h>values['hydrogen_kg_h']+1e-8:
        if unit['stored_kg']<1e-10:
            alerts.append(dict(asset='H2-101',severity='warning',message='Storage empty. Delivery limited to current production.'))
        else:
            alerts.append(dict(asset='H2-101',severity='warning',message='Hydrogen reserve falling. Delivery exceeds production.'))
    values['sensors']=process.sample(parameters,values,state.setdefault('_measure',{}),fault)
    for alert in alerts:
        alert['code']=alert['asset']+'-'+alert['message'].split('.')[0]
    values['alerts']=alerts
    state['snapshot']=values
    session_history.append(values)
    del session_history[:-600]
    if state['thermal_limit']:
        alerts.append({'severity':'warning','asset':'EL-101','message':'Model temperature boundary reached. Adjust the scenario.'})
    if not batch['water_level_pct']:
        alerts.append({'severity':'warning','asset':'TK-101','message':'Simulated feedwater depleted. Open the inlet and resume or start a new batch.'})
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

app=FastAPI(title='VOLTERA Research API',version=RELEASE['version'],lifespan=lifespan,
    description='Illustrative electrolysis prototype. No physical control endpoints. All live dashboard data is simulated.')
app.include_router(integration_router)
app.include_router(research.router)
app.include_router(accounts.router)

CLOUD = bool(os.getenv('RENDER') or os.getenv('VOLTERA_CLOUD_ORIGIN'))
CLOUD_ORIGINS = {url.rstrip('/') for url in
    (os.getenv('VOLTERA_CLOUD_ORIGIN',''), os.getenv('RENDER_EXTERNAL_URL',''))
    if url.startswith('https://')}
PUBLIC_DEMO = {'/api/accounts/me','/api/health','/api/version','/api/status','/api/history',
    '/api/reference','/api/diagnostics','/api/integration/status','/api/report','/api/export',
    '/api/records','/api/properties','/api/simulate','/api/config','/api/demo','/api/batch',
    '/api/operation','/api/research/study','/api/research/calibrate','/api/import-csv'}
demo_guest = dict(name='Public demo',role='operator',protected=False,cloud=True)
study_slot = asyncio.Semaphore(1)

def allowed_origin(scope):
    origin=scope.headers.get('origin')
    if CLOUD:
        return origin is None or origin in CLOUD_ORIGINS
    port=scope.url.port or 80
    return origin is None or origin in {f'http://{host}:{p}' for host in ('localhost','127.0.0.1') for p in (port,5173)}

@app.middleware('http')
async def local_origin(request: Request, call_next):
    if request.method not in ('GET','HEAD','OPTIONS') and not allowed_origin(request):
        return Response('Origin not allowed',403)
    path=request.url.path
    if CLOUD and path.startswith('/api/'):
        from fastapi.responses import JSONResponse
        if path not in PUBLIC_DEMO:
            return JSONResponse({'detail':'Local workstation only'},403)
        if path=='/api/accounts/me':
            return JSONResponse(demo_guest,headers={'Cache-Control':'no-store'})
        if path in {'/api/research/study','/api/research/calibrate'}:
            if study_slot.locked():
                return JSONResponse({'detail':'A study is in progress. Retry shortly.'},429)
            async with study_slot:
                return await call_next(request)
        response=await call_next(request)
        response.headers['Cache-Control']='no-store'
        return response
    user=accounts.identify(request)
    public={'/api/version','/api/accounts/login','/api/accounts/me','/api/integration/readings'}
    if path.startswith('/api/') and path not in public:
        if not user:
            return Response('{"detail":"Sign in required"}',401,media_type='application/json')
        if not accounts.allowed(user,request.method,path):
            accounts.log(user['name'],path,403)
            return Response('{"detail":"Role does not allow this action"}',403,media_type='application/json')
    response=await call_next(request)
    if user and request.method not in ('GET','HEAD','OPTIONS') and path not in public:
        accounts.log(user['name'],path,response.status_code)
    if path.startswith('/api/'):
        response.headers['Cache-Control']='no-store'
    if request.url.path in ('/', '/api/version', '/api/status', '/api/health'):
        response.headers['Cache-Control']='no-store'
    return response

if CLOUD:
    app.add_middleware(CORSMiddleware,allow_origins=list(CLOUD_ORIGINS),
        allow_methods=['GET','POST','PUT'],allow_headers=['Content-Type'],expose_headers=['Content-Disposition'])

@app.get('/api/version')
def version(): return VERSION

@app.get('/api/health')
def health():
    return {**VERSION, **RELEASE, 'uptime_s':round(time.monotonic()-STARTED,2),
            'running':state['running'], 'ticks':state['ticks'],
            'last_sample':(state.get('snapshot') or {}).get('timestamp')}

@app.get('/api/records')
def records(start:float=Query(0,ge=0,le=1e11), end:float=Query(1e11,ge=0,le=1e11),
            run:str=Query('',max_length=64), faults:bool=False, limit:int=Query(180,ge=1,le=500)):
    if start>end:
        raise HTTPException(422,'Invalid time range')
    return storage.search(start,end,run,faults,limit)

@app.get('/api/records/backup')
def backup():
    return StreamingResponse(storage.backup(),media_type='application/x-ndjson',
        headers={'Content-Disposition':'attachment; filename=simulation.ndjson','Cache-Control':'no-store'})

@app.get('/api/status')
def status(): return {**RELEASE,**{k:v for k,v in state.items() if not k.startswith('_')},'build':VERSION['build'],'parameters':parameters.model_dump(),'external_samples':len(external)}

@app.get('/api/history')
def history(limit: int=300): return storage.history(max(1,min(limit,500 if CLOUD else 5000)))

@app.post('/api/simulate')
def simulation(p: Parameters):
    try: return simulate(p)
    except ValueError as e: raise HTTPException(422,str(e))

@app.put('/api/config')
async def configure(p: Parameters):
    global parameters
    simulation(p)
    if state.get('_unit',{}).get('stored_kg',0)>p.storage_kg:
        raise HTTPException(409,'Capacity below inventory. Start a new batch.')
    parameters=p
    state.update(thermal_limit=False,_measure={},scenario=True)
    record_event('Parameters applied')
    tick(False)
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
    state.update(_unit=process.initial(parameters),_measure={},run_id=secrets.token_hex(6),batch=new_batch(),ticks=0,speed=body.speed,scenario=True,
                 running=True,thermal_limit=False,fault='none')
    tick(False)
    return status()

class Control(BaseModel):
    running: bool
    fault: Literal['none','compressor','leak','equipment','temperature','production','pump','cooling','water','power','pressure','sensor','missing','saturation','communication','purity','degradation']='none'
    failed_asset: str|None=None

@app.post('/api/demo')
async def demo(body: Control):
    if body.running and state.get('batch',{}).get('water_level_pct')==0 and parameters.makeup_kg_h==0:
        raise HTTPException(409,'Feedwater depleted. Start a new simulation batch.')
    if body.fault=='equipment' and body.failed_asset not in ASSETS:
        raise HTTPException(422,'Select a known equipment ID')
    changed=body.fault!=state['fault'] or body.failed_asset!=state.get('failed_asset')
    state.update(body.model_dump())
    if changed:
        record_event('Fault - '+body.fault)
        tick(False)
    if not changed: tick(False)
    return {'running':state['running'],'fault':state['fault']}

class Operation(BaseModel):
    action: Literal['start','stop','standby','trip','reset','inlet','rates','speed']
    demand_kg_h: float | None=Field(None,ge=0,le=100,allow_inf_nan=False)
    makeup_kg_h: float | None=Field(None,ge=0,le=200,allow_inf_nan=False)
    speed: Literal[1,10,30] | None=None

def record_event(message):
    events=state.setdefault('events',[])
    events.append(dict(timestamp=time.time(),run=state.get('run_id'),message=message))
    del events[:-100]

@app.post('/api/operation')
async def operate(body:Operation):
    global parameters
    if body.action in ('inlet','rates','speed'):
        if body.action=='rates':
            if body.makeup_kg_h is None or body.demand_kg_h is None:
                raise HTTPException(422,'Set both water supply and hydrogen demand.')
            parameters=parameters.model_copy(update=dict(makeup_kg_h=body.makeup_kg_h,demand_kg_h=body.demand_kg_h))
            record_event(f'Raw water {body.makeup_kg_h:g} kg/h, H2 demand {body.demand_kg_h:g} kg/h')
        elif body.action=='inlet':
            if body.makeup_kg_h is None:
                raise HTTPException(422,'Specify untreated water in kg/h.')
            parameters=parameters.model_copy(update={'makeup_kg_h':body.makeup_kg_h})
            record_event(f'Simulation inlet {body.makeup_kg_h:g} kg/h before treatment')
        else:
            if body.speed is None:
                raise HTTPException(422,'Specify simulation speed.')
            state['speed']=body.speed
            record_event(f'Simulation speed {body.speed}x')
        tick(False)
        return status()
    unit=state['_unit']
    if body.action=='reset' and state['fault']!='none':
        raise HTTPException(409,'Clear the training fault before reset.')
    if unit['phase']=='tripped' and body.action not in ('reset','trip'):
        raise HTTPException(409,'Reset the simulated trip first.')
    if body.action=='start' and state['batch']['water_level_pct']<=0 and parameters.makeup_kg_h<=0:
        raise HTTPException(409,'Start a new batch with feedwater.')
    if body.action=='start' and unit['phase'] in ('standby','stopped'):
        unit['cycles']+=1
    unit['phase']={'start':'starting','stop':'stopping','standby':'standby','trip':'tripped','reset':'stopped'}[body.action]
    if body.action in ('reset','trip'):
        unit.update(actuator_a=0,integral=0,previous_error=0)
    state.update(running=True,scenario=True)
    record_event(body.action)
    tick(False)
    return status()

@app.get('/api/reference')
def reference():
    path=Path(__file__).with_name('reference.local.json')
    if not path.is_file():return {'tests':[]}
    return FileResponse(path,headers={'Cache-Control':'no-store'})

@app.get('/api/diagnostics')
def ai():
    model = get_diagnostics()
    return model.evaluate(state['snapshot'] or {},session_history[-120:])

class PropertyRequest(BaseModel):
    fluid: Literal['Water','Hydrogen','Oxygen']
    temperature_c: float=Field(60,ge=20,le=85)
    pressure_bar: float=Field(10,ge=1,le=30)

@app.post('/api/properties')
def properties(p: PropertyRequest):
    from CoolProp.CoolProp import PropsSI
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
        imported=[{**s.model_dump(),'source':'CSV / '+s.source} for s in samples]
        if not CLOUD:
            external.extend(imported)
            del external[:-5000]
        return {'accepted':len(samples),'samples':imported,'notice':'Offline imported data; not live or plant-verified.'}
    except HTTPException: raise
    except Exception as e: raise HTTPException(422,str(e))

@app.get('/api/export')
def export():
    rows=storage.history(500 if CLOUD else 5000); out=io.StringIO()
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
    if not allowed_origin(ws) or not accounts.identify(ws):
        await ws.close(code=1008); return
    await ws.accept()
    try:
        while True:
            if not accounts.identify(ws):
                await ws.close(code=1008)
                return
            await ws.send_json(status()); await asyncio.sleep(2)
    except (WebSocketDisconnect,RuntimeError): pass

DIST=Path(__file__).resolve().parents[1]/'frontend'/'dist'
if DIST.exists():
    app.mount('/assets',StaticFiles(directory=DIST/'assets'),name='assets')
    @app.get('/')
    def index(): return FileResponse(DIST/'index.html')
