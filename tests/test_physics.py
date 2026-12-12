import math
import pytest
from pydantic import ValidationError
from backend.physics import Parameters,simulate,thermal_step,F,MH2

def test_faraday_independent_reference():
    p=Parameters(current_a=100,cells=10,faradaic_efficiency=1)
    assert simulate(p)['hydrogen_kg_h']==pytest.approx(1000/(2*96485.33212)*.00201588*3600)

@pytest.mark.parametrize('current',[0,10,180,500])
@pytest.mark.parametrize('temperature',[20,60,85])
def test_mass_energy_conservation(current,temperature):
    r=simulate(Parameters(current_a=current,temperature_c=temperature))
    assert abs(r['mass_residual_kg_h'])<1e-12
    assert abs(r['energy_residual_kw'])<1e-12
    assert r['hydrogen_kg_h']>=0
    assert 0<=r['efficiency_lhv_pct']<=100

def test_zero_current_has_no_production_or_cost_per_kg():
    r=simulate(Parameters(current_a=0))
    assert r['hydrogen_kg_h']==0 and r['cost_inr_kg'] is None
    assert r['power_kw']==.6

def test_pressure_increases_reversible_voltage():
    assert simulate(Parameters(pressure_bar=30))['reversible_voltage_v']>simulate(Parameters(pressure_bar=1))['reversible_voltage_v']

def test_thermal_cooling_at_zero_load():
    p=Parameters(current_a=0,temperature_c=60,coolant_c=25)
    assert thermal_step(p,2)==pytest.approx(25+35*math.exp(-100*2/150000))

@pytest.mark.parametrize('kwargs',[{'current_a':-1},{'temperature_c':90},{'pressure_bar':0},{'current_a':float('nan')},{'cells':1.5}])
def test_invalid_operating_domain(kwargs):
    with pytest.raises(ValidationError): Parameters(**kwargs)

def test_unsupported_technology():
    with pytest.raises(ValueError): simulate(Parameters(technology='SMR'))
