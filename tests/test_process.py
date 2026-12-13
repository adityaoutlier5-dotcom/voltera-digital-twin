import pytest
from fastapi.testclient import TestClient
from backend import research, process, main
from backend.physics import Parameters,simulate

def test_energy_and_gas_inventory():
    p=Parameters(stacks=3,demand_kg_h=.3,makeup_kg_h=3)
    r=research.run(p,600)
    assert abs(r['water_residual_kg'])<1e-9
    assert abs(r['gas_residual_kg'])<1e-9
    assert r['delivered_kg']==pytest.approx(.05)
    assert r['tank_bar']>0
    for h in research.annual(p,r)['profile']:
        assert h['grid_kw']+h['pv_output_kw']+h['wind_output_kw']+h['battery_kw']-h['curtailed_kw']==pytest.approx(r['plant_kw'])
        assert 0<=h['battery_kwh']<=p.battery_kwh+1e-9

def test_effects():
    assert research.run(Parameters(valve_pct=0))['hydrogen_kg_h']==0
    assert research.run(Parameters(pump_pct=0))['hydrogen_kg_h']==0
    volts={simulate(Parameters(technology=t))['cell_voltage_v'] for t in ('AWE','PEM','AEM')}
    assert len(volts)==3
    assert research.run(Parameters(cooling_pct=0),30)['temperature_c']>research.run(Parameters(),30)['temperature_c']
    assert research.run(Parameters(storage_kg=.01),600)['feasible'] is False

def test_pid_and_trip():
    p=Parameters(control='power',target_kw=15)
    assert abs(research.run(p,300)['plant_kw']-15)<1
    u=process.initial(p)
    r,_,_=process.step(p,research.batch(),u,'pump',None,2)
    assert r['phase']=='tripped' and r['current_a']==0

def test_sensor_delay_and_repeatability():
    p=Parameters(delay_s=2)
    s=research.run(p)
    s.update(vibration_mm_s=1,hydrogen_concentration_pct=0)
    mem={}
    assert process.sample(p,s,mem,'sensor')[0]['quality']=='pending'
    s['elapsed_s']=2
    assert process.sample(p,s,mem,'sensor')[0]['reading'] is None
    s['elapsed_s']=0
    assert process.sample(p,s,{},'none')==process.sample(p,s,{},'none')

@pytest.mark.parametrize('kind',['grid','random','optimization','compare','controller','validation','fleet','energy','technology'])
def test_study_api(kind):
    api=TestClient(main.app)
    r=api.post('/api/research/study',json=dict(kind=kind,parameters={},axis2='temperature_c',seconds=20))
    assert r.status_code==200,r.text
    result=r.json()
    if kind in ('grid','optimization','random'):
        assert result['eligible']>0
        assert result['best']['lcoh']==min(row['lcoh'] for row in result['rows'])
        assert result==api.post('/api/research/study',json=dict(kind=kind,parameters={},axis2='temperature_c',seconds=20)).json()
    if kind=='technology':assert len(result['rows'])==4
    if kind=='validation':assert result['rows'][0]['delta_c']<.01


def test_zero_time_inspection_and_power_boundary():
    p=Parameters(pv_kw=100,battery_kwh=50,start_hour=12)
    u=process.initial(p)
    b=research.batch()
    for _ in range(10):
        r,_,_=process.step(p,b,u,'none',None,0)
    assert u['battery_kwh']==0
    r,_,_=process.step(p,b,u,'none',None,2)
    assert r['plant_kw']==pytest.approx(r['power_kw']+r['pump_kw']+r['compressor_kw'])
    assert b['electricity_kwh']==pytest.approx(r['plant_kw']/1800)

def test_heldout_calibration():
    api=TestClient(main.app)
    rows=[dict(current_a=i,temperature_c=55,pressure_bar=10,
               cell_v=simulate(Parameters(current_a=i,temperature_c=55,asr_ohm_cm2=.23))['cell_voltage_v'],
               split='train' if i%100==0 else 'test') for i in range(50,351,50)]
    def fit():
        return api.post('/api/research/calibrate',json=dict(parameters={},rows=rows))
    result=fit().json()
    assert result['asr_ohm_cm2']==pytest.approx(.23)
    assert result['errors'][1]['rmse_v']<1e-10
    rows[0]['cell_v']+=.1
    assert fit().json()['asr_ohm_cm2']==result['asr_ohm_cm2']
    for row in rows:row['split']='train'
    assert fit().status_code==422
