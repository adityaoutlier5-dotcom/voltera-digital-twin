"""Isolated model experiments and explicitly provisional decision support."""
import math
import random
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from .physics import Parameters, F, MH2, R, simulate
from .process import step, initial, dispatch

router=APIRouter(prefix='/api/research',tags=['Simulation research'])
AXES={'current_a','pressure_bar','temperature_c','electricity_inr_kwh','cooling_w_k','inlet_us_cm',
      'pv_kw','degradation_pct','pump_pct','ambient_c','valve_pct','wind_kw','storage_kg',
      'demand_kg_h','faradaic_efficiency','cooling_pct','start_hour','stacks','makeup_kg_h'}

def batch():
    return dict(elapsed_s=0., water_level_pct=65., hydrogen_total_kg=0.,
                oxygen_total_kg=0.,electricity_kwh=0.)

def run(p,seconds=0,trace=False):
    unit=initial(p)
    b=batch()
    rows=[]
    left=seconds
    while True:
        try:
            r,p,dt=step(p,b,unit,'none',None,min(left,p.dt_s))
        except ArithmeticError:
            return dict(feasible=False,reason='temperature domain',**b)
        left-=dt
        if trace:rows.append(dict(time_s=b['elapsed_s'],temperature_c=r['temperature_c'],
                                   plant_kw=r['plant_kw'],current_a=r['current_a'],cooling_pct=r['cooling_pct']))
        if left<=1e-8:break
        if dt==0 or b['water_level_pct']<1e-9 or r['available_kg']<1e-9:
            return dict(feasible=False,reason='inventory boundary',**b)
    r.update(**b,feasible=True,trace=rows)
    return r

def annual(p,r):
    from scipy.optimize import brentq
    # Instantaneous plant demand and output held constant over a synthetic day.
    load=r['plant_kw']
    soc=0
    profile=[]
    for hour in range(24):
        row=dispatch(p,load,hour,soc,1)
        soc=row['battery_kwh']
        row['hour']=hour
        row['tariff']=p.electricity_inr_kwh*(1.3 if 17<=hour<21 else .94)
        profile.append(row)
    avg=lambda key:sum(x[key] for x in profile)/24
    grid=avg('grid_kw')
    cost=sum(x['grid_kw']*x['tariff']+(load-x['grid_kw'])*p.renewable_inr for x in profile)/24
    h2=r['hydrogen_kg_h']
    water=r['water_kg_h']/p.recovery
    carbon=grid*p.grid_co2
    capex=p.capex_inr*p.stacks+p.storage_inr
    annual_kg=h2*p.annual_hours
    upkeep=capex*p.fixed_opex_fraction
    revenue=(h2*p.sale_inr+r['oxygen_kg_h']*p.oxygen_inr)*p.annual_hours
    opex=(cost+water*p.water_inr_kg)*p.annual_hours+upkeep
    years=range(1,p.lifetime_years+1)
    replace=[p.replacement_inr*p.stacks if yr%7==0 and yr<p.lifetime_years else 0 for yr in years]
    cash=[revenue-opex-x for x in replace]
    def npv(rate):
        return sum(net/(1+rate)**i for i,net in enumerate(cash,1))-capex
    weights=[(1+p.discount_rate)**(-i) for i in years]
    discounted=sum(weights)*annual_kg
    lcoh=(capex+sum((opex+rep)*w for rep,w in zip(replace,weights)))/discounted if discounted else None
    running=-capex
    payback=None
    for i,net in enumerate(cash,1):
        running+=net
        if running>=0 and payback is None:payback=i
    ci=carbon/h2 if h2 else None
    return dict(profile=profile,grid_share_pct=100*grid/load if load else 0,
                renewable_share_pct=avg('renewable_pct'),curtailment_kwh_day=24*avg('curtailed_kw'),
                co2_kg_per_kg=ci,avoided_co2_kg_h=p.reference_co2*h2-carbon,water_per_kg=water/h2 if h2 else None,
                meets_carbon_screen=ci<=p.carbon_limit if h2 else None,
                potential_heat_kw=max(0,r['cooling_kw']),oxygen_kg_h=r['oxygen_kg_h'],
                capex=capex,maintenance_year=upkeep,annual_kg=annual_kg,annual_revenue=revenue,
                annual_opex=opex,electricity_year=cost*p.annual_hours,water_year=water*p.water_inr_kg*p.annual_hours,
                replacement_total=sum(replace),lcoh=lcoh,net_present_value=npv(p.discount_rate),
                break_even=lcoh-p.oxygen_inr*r['oxygen_kg_h']/h2 if h2 else None,
                payback_year=payback,capacity_factor_pct=100*p.annual_hours/8760,
                irr_pct=100*brentq(npv,-.5,10) if capex and npv(-.5)*npv(10)<=0 else None)

def point(p,seconds):
    r=run(p,seconds)
    if not r['feasible']:return r
    a=annual(p,r)
    h=r['hydrogen_kg_h']
    return {**{k:r[k] for k in ['feasible','current_a','current_density_a_cm2','cell_voltage_v','temperature_c',
            'hydrogen_kg_h','hydrogen_total_kg','water_kg_h','oxygen_kg_h','plant_kw','stored_kg',
            'electricity_kwh','health_pct','bottleneck','cooling_kw','pump_flow_kg_h','pressure_bar']},
            'specific_kwh_kg':r['plant_kw']/h if h else None,
            'efficiency_pct':h*3333/r['plant_kw'] if r['plant_kw'] else 0,
            'stress_index':r['current_density_a_cm2']**2+max(0,r['temperature_c']-65)/10,
            **{k:a[k] for k in ['lcoh','co2_kg_per_kg','renewable_share_pct','net_present_value']}}

class Study(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    parameters:Parameters
    kind:Literal['grid','random','optimization','compare','controller','validation','fleet','technology','energy']
    axis:str='current_a'
    axis2:str=''
    low:float=50
    high:float=350
    low2:float=30
    high2:float=70
    n:int=Field(6,ge=2,le=25)
    seconds:float=Field(0,ge=0,le=3600)
    alternative:Parameters|None=None
    objective:Literal['hydrogen_kg_h','lcoh','specific_kwh_kg','plant_kw','water_kg_h','efficiency_pct','renewable_share_pct','stress_index','co2_kg_per_kg']='lcoh'
    min_output:float=Field(0,ge=0)
    max_power:float=Field(5000,ge=0)

def compare_technology(p):
    rows=[]
    for tech in ['PEM','AWE','AEM']:
        q=p.model_copy(update={'technology':tech})
        r=simulate(q)
        rows.append(dict(technology=tech,temperature_c=q.temperature_c,pressure_bar=q.pressure_bar,
                         hydrogen_kg_h=r['hydrogen_kg_h'],cell_v=r['cell_voltage_v'],
                         electric_kw=r['power_kw'],heat_input_kw=max(0,-r['heat_generated_kw']),
                         specific_kwh_kg=r['specific_energy_kwh_kg'],heat_rate_c_s=r['temperature_rate_c_s']))
    # Steam-only screening point, idealized inlet mole fractions at 750 C.
    t=1023.15
    j=p.current_a/p.area_cm2
    e=.99+R*t/(2*F)*math.log(.2*math.sqrt(.21*p.pressure_bar)/.8)
    voltage=e+R*t/F*math.asinh(j/.45)+.28*j
    mol=p.current_a*p.stacks*p.cells*p.faradaic_efficiency/(2*F)
    h=mol*MH2*3600
    stack=p.current_a*p.stacks*p.cells*voltage/1000
    power=stack+p.auxiliary_kw
    rows.append(dict(technology='SOEC screening',temperature_c=750,pressure_bar=p.pressure_bar,
                     hydrogen_kg_h=h,cell_v=voltage,electric_kw=power,heat_input_kw=max(0,mol*248-stack),
                     specific_kwh_kg=power/h if h else None,heat_rate_c_s=None))
    return rows

def grid(s):
    if s.axis not in AXES or s.axis2 and (s.axis2 not in AXES or s.axis2==s.axis):
        raise ValueError('Select distinct supported variables.')
    if s.low>=s.high or s.axis2 and s.low2>=s.high2:raise ValueError('Each minimum must be below its maximum.')
    p=s.parameters
    rng=random.Random(p.seed)
    samples=s.n**2 if s.axis2 or s.kind=='random' else s.n
    if samples*s.seconds/p.dt_s>60000:raise ValueError('Use fewer samples or a shorter duration (60,000 step budget).')
    rows=[]
    for i in range(samples):
        x=rng.uniform(s.low,s.high) if s.kind=='random' else s.low+(s.high-s.low)*(i%s.n)/(s.n-1)
        settings={s.axis:x}
        if s.axis2:
            settings[s.axis2]=rng.uniform(s.low2,s.high2) if s.kind=='random' else s.low2+(s.high2-s.low2)*(i//s.n)/(s.n-1)
        if 'stacks' in settings:settings['stacks']=round(settings['stacks'])
        params=Parameters(**{**p.model_dump(),**settings})
        row=point(params,s.seconds)
        rows.append({**row,'trial':i+1,'x':settings[s.axis],'y':settings.get(s.axis2)})
    valid=[r for r in rows if r['feasible'] and r['hydrogen_kg_h']>0 and
           r['hydrogen_kg_h']>=s.min_output and r['plant_kw']<=s.max_power]
    if not valid:return dict(rows=rows,eligible=0)
    sign=-1 if s.objective in ('hydrogen_kg_h','efficiency_pct','renewable_share_pct') else 1
    best=None
    frontier=[]
    for row in valid:
        if not best or sign*row[s.objective]<sign*best[s.objective]:best=row
        row['best_so_far']=best[s.objective]
    for row in sorted(valid,key=lambda r:(-r['hydrogen_kg_h'],r['specific_kwh_kg'])):
        if not frontier or row['specific_kwh_kg']<frontier[-1]['specific_kwh_kg']:
            frontier.append(row)
    fields=['x','plant_kw','hydrogen_kg_h','efficiency_pct','specific_kwh_kg','lcoh','co2_kg_per_kg']
    import numpy as np
    stats=[]
    for k in fields:
        a=np.array([r[k] for r in valid])
        x=np.array([r['x'] for r in valid])
        corr=float(np.corrcoef(a,x)[0,1]) if np.ptp(a)>1e-10 and np.ptp(x)>1e-10 else None
        stats.append(dict(metric=k,mean=float(a.mean()),sd=float(a.std()),r_with_x=corr,
                          **dict(zip(['p05','p25','median','p75','p95'],map(float,np.percentile(a,[5,25,50,75,95]))))))
    return dict(rows=rows,eligible=len(valid),best=best,frontier=frontier,stats=stats)

def controller(p,seconds):
    r=run(p,seconds,True)
    if not r['feasible']:raise ValueError(r['reason'])
    key='temperature_c' if p.control=='temperature' else 'plant_kw'
    goal=p.target_c if p.control=='temperature' else p.target_kw
    errors=[v[key]-goal for v in r['trace']]
    last=max((i for i,e in enumerate(errors) if abs(e)>.02*max(1,goal)),default=-1)
    return dict(mode=p.control,metric=key,goal=goal,overshoot=max(0,max(errors)),end_error=errors[-1],
                settling_s=r['trace'][last+1]['time_s'] if last+1<len(errors) else None,rows=r['trace'])

@router.post('/study')
def study(s:Study):
    p=s.parameters
    alt=s.alternative or p
    try:
        simulate(p)
        if s.kind=='technology':return dict(rows=compare_technology(p))
        if s.kind=='energy':return annual(p,run(p))
        if s.kind=='controller':
            return dict(results=[controller(v,s.seconds or 120) for v in (p,alt)])
        if s.kind=='validation':
            rows=[]
            for dt in [2,1,.5,.25]:
                r=run(p.model_copy(update={'dt_s':dt}),s.seconds or 60)
                if not r['feasible']:raise ValueError(r['reason'])
                rows.append(dict(dt_s=dt,temperature_c=r['temperature_c'],mass_error=r['mass_residual_kg_h'],
                                 energy_error=r['energy_residual_kw'],inventory_error=r['water_residual_kg']))
            for r in rows:r['delta_c']=abs(r['temperature_c']-rows[-1]['temperature_c'])
            return dict(rows=rows)
        base=point(p,s.seconds)
        if s.kind in ('compare','fleet'):
            modified=point(alt,s.seconds)
            return dict(baseline=base,modified=modified,delta={k:modified[k]-v for k,v in base.items()
                if type(v) in (float,int) and type(modified.get(k)) in (float,int)})
        return dict(baseline=base,**grid(s))
    except (ValueError,ArithmeticError) as exc:
        raise HTTPException(422,str(exc)[:400])


class Observation(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    current_a:float=Field(gt=0,le=500)
    temperature_c:float=Field(ge=20,le=85)
    pressure_bar:float=Field(ge=1,le=30)
    cell_v:float=Field(gt=0,le=5)
    split:Literal['train','test']


class Calibration(BaseModel):
    parameters:Parameters
    rows:list[Observation]=Field(min_length=6,max_length=2000)


@router.post('/calibrate')
def calibrate(body:Calibration):
    """Fit PEM ASR only. Never apply a candidate to the running plant."""
    import numpy as np
    p=body.parameters
    if p.technology!='PEM':
        raise HTTPException(422,'Only PEM uses the fitted ASR parameter.')
    train=[r for r in body.rows if r.split=='train']
    test=[r for r in body.rows if r.split=='test']
    if len({r.current_a for r in train})<3 or len(test)<3:
        raise HTTPException(422,'Need three different training currents and at least three held-out readings.')
    def predicted(row,asr):
        return simulate(p.model_copy(update={**row.model_dump(exclude={'split','cell_v'}),
            'asr_ohm_cm2':asr}))['cell_voltage_v']
    def slope(row):
        return row.current_a/p.area_cm2*(1+p.degradation_pct/100+p.inlet_us_cm*.00005)
    delta=sum(slope(r)*(r.cell_v-predicted(r,p.asr_ohm_cm2)) for r in train)/sum(slope(r)**2 for r in train)
    candidate=p.asr_ohm_cm2+delta
    if not .05<=candidate<=.5:
        raise HTTPException(422,'Fit outside ASR domain. Check units, geometry and chemistry.')
    rows=[dict(current_a=r.current_a,temperature_c=r.temperature_c,pressure_bar=r.pressure_bar,
               measured_v=r.cell_v,baseline_v=predicted(r,p.asr_ohm_cm2),candidate_v=predicted(r,candidate)) for r in test]
    def metrics(key):
        errors=np.array([r[key]-r['measured_v'] for r in rows])
        return dict(model=key,mae_v=float(np.mean(abs(errors))),rmse_v=float(np.sqrt(np.mean(errors**2))),
                    bias_v=float(np.mean(errors)))
    return dict(asr_ohm_cm2=candidate,train_count=len(train),test_count=len(test),
                errors=[metrics('baseline_v'),metrics('candidate_v')],rows=rows)
