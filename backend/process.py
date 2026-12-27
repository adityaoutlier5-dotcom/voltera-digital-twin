"""Single liquid-feed simulation path for online batches and isolated studies."""
import math
import random
from .physics import simulate, thermal_step, MH2, MH2O, F, R

FAULTS={'pump':'P-101','cooling':'CL-101','power':'PS-101','water':'WT-101',
        'sensor':'EL-101','communication':'FT-101','degradation':'EL-101',
        'purity':'PU-101','pressure':'PT-101','saturation':'EL-101','missing':'FT-101'}
SIGNALS=[
 ('TT-101','EL-101','temperature_c','°C'),('PT-101','PT-101','pressure_bar','bar'),
 ('FT-H2','GS-101','hydrogen_kg_h','kg/h'),('FT-WATER','FT-101','water_kg_h','kg/h'),
 ('AT-101','PU-101','purity_pct','%'),('GD-101','GD-101','hydrogen_concentration_pct','%'),
 ('AT-O2','O2-101','oxygen_pct','%'),('VT-101','EL-101','stack_voltage_v','V'),
 ('IT-101','EL-101','current_a','A'),('PWR-101','PS-101','power_kw','kW'),
 ('EC-101','EC-101','outlet_us_cm','µS/cm'),('LT-101','TK-101','water_level_pct','%'),
 ('VT-C101','C-101','vibration_mm_s','mm/s'),('VT-P101','P-101','pump_vibration','mm/s'),
 ('TT-AMB','CL-101','ambient_c','°C'),('PT-STORAGE','H2-101','tank_bar','bar'),
 ('TT-COOL','CL-101','coolant_c','°C')]

def supply(p,hour):
    solar=p.pv_kw*p.season*max(0,math.sin(math.pi*(hour-6)/12))
    wind=p.wind_kw*(.58+.26*math.cos(hour*math.pi/4)+.12*math.sin(hour*math.pi/2))
    return solar,wind

def dispatch(p,load,hour,soc,dt,battery_online=True):
    solar,wind=supply(p,hour)
    net=solar+wind-load
    interval=max(dt,1e-6)
    charge=min(max(net,0),max(0,p.battery_kwh-soc)/(.95*interval),p.battery_kwh*.5)
    discharge=min(max(-net,0),soc*.95/interval,p.battery_kwh*.5)
    if not battery_online: charge=discharge=0.
    grid=max(0,-net-discharge)
    return dict(pv_output_kw=solar,wind_output_kw=wind,grid_kw=grid,
                battery_kw=discharge-charge,battery_kwh=soc+(charge*.95-discharge/.95)*dt,
                curtailed_kw=max(0,net-charge),renewable_pct=(1-grid/load)*100 if load else 0,
                co2_kg_h=grid*p.grid_co2)

def initial(p):
    return dict(stored_kg=0.,delivered_kg=0.,battery_kwh=0.,hours=0.,cycles=1,
                actuator_a=p.current_a,phase='running',integral=0.,previous_error=0.,
                cooling_command=p.cooling_pct,stress_h=0.,makeup_total_kg=0.)

def clamp(x,lo,hi):
    return min(hi,max(lo,x))

def step(p,b,unit,fault,failed,dt):
    """Advance at most dt seconds, returning model state, inputs and accepted time."""
    # A failed generator has zero available capacity. Keep the configured
    # parameters and battery inventory intact for recovery.
    supply_params = p
    if failed in ('PV-101','WG-101'):
        supply_params = p.model_copy(update={'pv_kw' if failed=='PV-101' else 'wind_kw':0.})
    hour=(p.start_hour+b['elapsed_s']/3600)%24
    renewable=sum(supply(supply_params,hour))
    trip=fault in ('pressure','power','pump','leak') or failed in ('EL-101','PS-101','P-101','FV-101','C-101','P-103','FL-101')
    if trip:unit['phase']='tripped'
    phase=unit['phase']
    command=p.current_a
    cooling=unit['cooling_command'] if p.control=='temperature' else p.cooling_pct
    if p.control!='manual' and phase=='running' and dt>0:
        if p.control=='temperature':
            error=p.temperature_c-p.target_c
        else:
            goal=renewable if p.control=='renewable' else p.target_kw
            error=goal-unit.get('last_kw',simulate(p)['power_kw'])
        unit['integral']=clamp(unit['integral']+error*dt,-1000,1000)
        delta=p.kp*error+p.ki*unit['integral']+p.kd*(error-unit['previous_error'])/max(dt,.25)
        unit['previous_error']=error
        if p.control=='temperature':cooling=clamp(p.cooling_pct+delta,0,100)
        else:command=clamp(unit['actuator_a']+delta,0,500)
    if phase in ('starting','stopping','standby'):
        target=command if phase=='starting' else 0.
        command=unit['actuator_a']+clamp(target-unit['actuator_a'],-10*dt,10*dt)
        if command==target and phase!='standby':unit['phase']='running' if phase=='starting' else 'stopped'
    if phase in ('tripped','stopped'):command=0.
    if dt==0 and p.control!='manual' and phase=='running':command=unit['actuator_a']
    if fault=='cooling' or failed in ('CL-101','HX-101','P-102'):cooling=0.
    unit.update(actuator_a=command,cooling_command=cooling)
    speed=0 if trip or phase in ('stopped','tripped') else p.pump_pct/100
    valve=0 if failed=='FV-101' or trip else p.valve_pct/100
    # Pump head 20 n² - .001 Q², system head (.001 + .002/u²) Q².
    capacity=speed*math.sqrt(20/(.002+.002/valve**2)) if valve else 0
    limit=capacity*2*F/(p.cells*p.stacks*MH2O*3600*p.faradaic_efficiency)
    current=min(command,limit)
    if b['water_level_pct']<=0:current=0.
    if unit['stored_kg']>=p.storage_kg:
        current=min(current,p.demand_kg_h*2*F/(p.cells*p.stacks*MH2*3600*p.faradaic_efficiency))
    wear=min(80,p.degradation_pct+unit['hours']*.001+unit['stress_h']*.005+(30 if fault=='degradation' else 0))
    actual=p.model_copy(update=dict(current_a=current,cooling_pct=cooling,degradation_pct=wear))
    rates=simulate(actual)
    makeup=0 if fault=='water' or failed=='WT-101' else p.makeup_kg_h*p.recovery
    water=rates['water_kg_h']
    gas=rates['hydrogen_kg_h']
    if water>makeup:dt=min(dt,b['water_level_pct']*3600/(water-makeup))
    if gas>p.demand_kg_h:dt=min(dt,max(0,p.storage_kg-unit['stored_kg'])*3600/(gas-p.demand_kg_h))
    t=thermal_step(actual,dt)
    if not 20<=t<=85:
        raise ArithmeticError('Temperature boundary')
    h=dt/3600
    added=min(makeup*h,100-b['water_level_pct']+water*h)
    # Instantaneous inlet at the end of the step. A full tank accepts only replacement water.
    inlet=min(makeup,water) if b['water_level_pct']+added-water*h>=100-1e-9 else makeup
    delivered=min(unit['stored_kg']+gas*h,p.demand_kg_h*h)
    unit['stored_kg']=clamp(unit['stored_kg']+gas*h-delivered,0,p.storage_kg)
    unit['delivered_kg']+=delivered
    unit['makeup_total_kg']+=added
    b['water_level_pct']=max(0,b['water_level_pct']+added-water*h)
    b['elapsed_s']+=dt
    b['hydrogen_total_kg']+=gas*h
    b['oxygen_total_kg']+=rates['oxygen_kg_h']*h
    unit['hours']+=h if current>0 else 0
    unit['stress_h']+=h*max(0,(t-65)/10)
    temp=p.ambient_c+273.15
    tank=unit['stored_kg']*R*temp/(MH2*p.tank_volume_m3*1e5)
    ratio=max(1,tank/p.pressure_bar)
    work=R*temp*math.log(ratio)/MH2/p.compressor_eff/3.6e6
    head=20*speed**2-.001*capacity**2
    pump=head*9.81*capacity/3600000/.7
    compressor=gas*work
    output=simulate(actual.model_copy(update={'temperature_c':t}))
    total=output['power_kw']+pump+compressor
    b['electricity_kwh']+=total*h
    flow=dispatch(supply_params,total,hour,unit['battery_kwh'],h,failed!='BAT-101')
    unit.update(battery_kwh=flow['battery_kwh'],last_kw=total)
    output.update(**flow,**{k:unit[k] for k in ('stored_kg','delivered_kg','hours','cycles','phase','stress_h','makeup_total_kg')},
        return_kg_h=max(0.,capacity-water) if b['water_level_pct']>0 else 0.,
        battery_capacity_kwh=p.battery_kwh,conductivity_online=int(failed!='EC-101'),
        inlet_kg_h=inlet,water_net_kg_h=inlet-water,feed_setting_kg_h=p.makeup_kg_h,
        plant_kw=total,tank_bar=tank,tank_c=p.ambient_c,available_kg=p.storage_kg-unit['stored_kg'],
        demand_setting_kg_h=p.demand_kg_h,
        delivery_kg_h=p.demand_kg_h if unit['stored_kg']>1e-10 else min(gas,p.demand_kg_h),compression_ratio=ratio,compressor_kw=compressor,
        compressor_out_bar=max(tank,p.pressure_bar),compressor_c=p.ambient_c,
        head_m=head,pump_eff_pct=70 if capacity else 0,pump_kw=pump,pump_flow_kg_h=capacity,
        drop_bar=head*9.81*.01,valve_pct=valve*100,pump_vibration=speed*1.4,
        ambient_c=p.ambient_c,coolant_c=p.coolant_c,cooling_pct=cooling,cooling_l_min=20*cooling/100*p.stacks,
        outlet_us_cm=p.inlet_us_cm*.02,recovery_pct=p.recovery*100,
        purity_pct=0 if not gas else 100-(2 if fault=='purity' else .01+.0001*p.inlet_us_cm),
        oxygen_pct=99.9 if gas else 0,wear_pct=wear,health_pct=max(0,100-wear),
        rul_h=max(0,80-wear)/(.001+.005*max(0,(t-65)/10)),
        bottleneck='interlock' if trip else 'feed pump' if limit<command else 'storage' if unit['stored_kg']>=p.storage_kg else 'none',
        water_residual_kg=65+unit['makeup_total_kg']-b['water_level_pct']-b['oxygen_total_kg']-b['hydrogen_total_kg'],
        gas_residual_kg=b['hydrogen_total_kg']-unit['delivered_kg']-unit['stored_kg'])
    return output,p.model_copy(update={'temperature_c':t}),dt

def sample(p,values,memory,fault):
    now=values['elapsed_s']
    slot=int(now/p.sample_s)
    if memory.get('key')!=(slot,fault,values.get('conductivity_online',1)):
        rng=random.Random(p.seed+slot)
        rows=[]
        for tag,asset,key,unit in SIGNALS:
            truth=values[key]
            sigma=max(abs(truth),.01)*p.noise_pct/100
            reading=truth*(1+(p.bias_pct+p.drift_pct_h*now/3600)/100)+rng.gauss(0,sigma)
            quality='good'
            if fault=='communication' or fault=='missing' and tag=='FT-WATER' or fault=='sensor' and tag=='TT-101':
                quality={'sensor':'failed','communication':'offline','missing':'missing'}[fault]
                reading=None
            elif tag=='EC-101' and not values.get('conductivity_online',1):
                quality='offline'
                reading=None
            elif fault=='saturation' and tag=='TT-101':
                quality='saturated'
                reading=85.
            rows.append(dict(tag=tag,asset=asset,metric=key,truth=truth,reading=reading,unit=unit,
                             sigma=sigma,quality=quality,time_s=now,source='SYNTHETIC SENSOR'))
        memory.update(key=(slot,fault,values.get('conductivity_online',1)))
        memory.setdefault('queue',[]).append((now,rows))
    queue=memory['queue']
    while len(queue)>1 and queue[1][0]<=now-p.delay_s:queue.pop(0)
    if queue[0][0]<=now-p.delay_s:return queue[0][1]
    return [{**r,'quality':'pending','reading':None} for r in queue[0][1]]

