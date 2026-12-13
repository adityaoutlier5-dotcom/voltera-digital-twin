"""Provisional lumped PEM model. Equations and limitations: docs/SCIENTIFIC_MODEL.md."""
import math
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

F, R = 96485.33212, 8.314462618
MH2, MO2, MH2O = .00201588, .0319988, .01801528

class Parameters(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    technology: str = 'PEM'
    current_a: float = Field(180, ge=0, le=500)
    cells: int = Field(60, ge=1, le=300)
    area_cm2: float = Field(250, ge=200, le=2000)
    temperature_c: float = Field(60, ge=20, le=85)
    pressure_bar: float = Field(10, ge=1, le=30)
    faradaic_efficiency: float = Field(.98, ge=.8, le=1)
    asr_ohm_cm2: float = Field(.18, ge=.05, le=.5)
    exchange_current_a_cm2: float = Field(.00001, ge=.000001, le=.01)
    cooling_w_k: float = Field(100, ge=10, le=1000)
    coolant_c: float = Field(25, ge=10, le=40)
    thermal_capacity_j_k: float = Field(150000, ge=10000, le=1000000)
    auxiliary_kw: float = Field(.6, ge=0, le=20)
    electricity_inr_kwh: float = Field(7, ge=0, le=50)
    water_inr_kg: float = Field(.05, ge=0, le=20)
    capex_inr: float = Field(2500000, ge=0, le=1e9)
    annual_hours: float = Field(6000, ge=1, le=8760)
    lifetime_years: int = Field(15, ge=1, le=40)
    discount_rate: float = Field(.08, ge=0, le=.5)
    fixed_opex_fraction: float = Field(.03, ge=0, le=.3)

    # Illustrative balance-of-plant and research settings, in engineering units.
    dt_s: float = Field(2, ge=.25, le=2)
    stacks: int = Field(1, ge=1, le=20)
    pump_pct: float = Field(75, ge=0, le=100)
    valve_pct: float = Field(100, ge=0, le=100)
    cooling_pct: float = Field(100, ge=0, le=100)
    ambient_c: float = Field(25, ge=0, le=50)
    inlet_c: float = Field(25, ge=5, le=50)
    inlet_us_cm: float = Field(40, ge=0, le=1000)
    recovery: float = Field(.85, ge=.1, le=1)
    makeup_kg_h: float = Field(0, ge=0, le=200)
    demand_kg_h: float = Field(0, ge=0, le=100)
    storage_kg: float = Field(10, ge=.01, le=1000)
    tank_volume_m3: float = Field(2, ge=.1, le=100)
    compressor_eff: float = Field(.72, ge=.2, le=1)
    degradation_pct: float = Field(0, ge=0, le=80)
    pv_kw: float = Field(12, ge=0, le=5000)
    wind_kw: float = Field(6, ge=0, le=5000)
    battery_kwh: float = Field(8, ge=0, le=5000)
    start_hour: float = Field(12, ge=0, lt=24)
    season: float = Field(.9, ge=0, le=1)
    grid_co2: float = Field(.6, ge=0, le=3)
    reference_co2: float = Field(10, ge=0, le=100)
    carbon_limit: float = Field(2, ge=0, le=100)
    sale_inr: float = Field(480, ge=0, le=5000)
    oxygen_inr: float = Field(0, ge=0, le=500)
    renewable_inr: float = Field(3, ge=0, le=100)
    replacement_inr: float = Field(250000, ge=0, le=1e9)
    storage_inr: float = Field(100000, ge=0, le=1e9)
    seed: int = Field(42, ge=0, le=2147483647)
    sample_s: float = Field(2, ge=.25, le=600)
    delay_s: float = Field(0, ge=0, le=600)
    noise_pct: float = Field(.25, ge=0, le=20)
    bias_pct: float = Field(0, ge=-50, le=50)
    drift_pct_h: float = Field(0, ge=-10, le=10)
    control: Literal['manual','power','renewable','temperature']='manual'
    target_kw: float = Field(20, ge=0, le=5000)
    target_c: float = Field(60, ge=20, le=85)
    kp: float = Field(.6, ge=0, le=20)
    ki: float = Field(.02, ge=0, le=5)
    kd: float = Field(0, ge=0, le=5)

def simulate(p: Parameters):
    if p.technology not in ('PEM','AWE','AEM'):
        raise ValueError('Select PEM, AWE or AEM for liquid feed. Steam cells have a separate comparison model.')
    t = p.temperature_c + 273.15
    j = p.current_a / p.area_cm2
    # Ideal gas activities relative to 1 bar, liquid-water activity = 1.
    reversible = 1.229 - .0009 * (t - 298.15) + R*t/(2*F)*math.log(p.pressure_bar**1.5)
    activation = R*t/(.5*2*F)*math.asinh(j/(2*p.exchange_current_a_cm2))
    ohmic = j*p.asr_ohm_cm2
    # Distinct illustrative loss terms. No coefficient is a fitted plant parameter.
    if p.technology=='AWE':
        bubble=.35*j/(.3+j)
        ohmic=j*.25*(333.15/t)**2/(1-bubble)**1.5
        activation=R*t/F*math.asinh(j/(4e-6))
    elif p.technology=='AEM':
        hydration=1/(1+.12*j)
        ohmic=j*.21*math.exp(1800*(1/t-1/333.15))/hydration
        activation=R*t/F*math.asinh(j/(1.4e-5))
    ohmic*=1+p.degradation_pct/100+p.inlet_us_cm*.00005
    transport=-R*t/(2*F)*math.log1p(-j/3)
    voltage = reversible + activation + ohmic + transport
    mol_s = p.stacks*p.cells*p.current_a*p.faradaic_efficiency/(2*F)
    h2 = mol_s*MH2*3600
    o2 = mol_s/2*MO2*3600
    water = mol_s*MH2O*3600
    stack = p.stacks*voltage*p.cells*p.current_a/1000
    power = stack+p.auxiliary_kw
    chemical_kw = mol_s*285830/1000
    heat_w = (stack-chemical_kw)*1000
    cooling_w = p.stacks*p.cooling_w_k*p.cooling_pct/100*(p.temperature_c-p.coolant_c)
    loss_w = p.stacks*3*(p.temperature_c-p.ambient_c) if p.current_a else 0
    loss_w += water*4180*(p.temperature_c-p.inlet_c)/3600
    rate = (heat_w-cooling_w-loss_w)/(p.thermal_capacity_j_k*p.stacks)
    crf = (p.discount_rate*(1+p.discount_rate)**p.lifetime_years/((1+p.discount_rate)**p.lifetime_years-1)) if p.discount_rate else 1/p.lifetime_years
    electricity = power*p.electricity_inr_kwh/h2 if h2 else None
    water_cost = water*p.water_inr_kg/h2 if h2 else None
    capital = p.capex_inr*(crf+p.fixed_opex_fraction)/(p.annual_hours*h2) if h2 else None
    return dict(technology=p.technology,stacks=p.stacks,current_density_a_cm2=j,
        faradaic_efficiency=p.faradaic_efficiency,thermal_loss_kw=loss_w/1000,
        thermoneutral_v=285830/(2*F),concentration_v=transport,
        stack_efficiency_pct=h2*33.33/stack*100 if stack else 0,
        hydrogen_kg_h=h2, oxygen_kg_h=o2, water_kg_h=water,
        power_kw=power, stack_power_kw=stack, cell_voltage_v=voltage, stack_voltage_v=voltage*p.cells,
        reversible_voltage_v=reversible, activation_voltage_v=activation, ohmic_voltage_v=ohmic,
        temperature_c=p.temperature_c, pressure_bar=p.pressure_bar, current_a=p.current_a,
        efficiency_lhv_pct=h2*33.33/power*100 if power else 0,
        specific_energy_kwh_kg=power/h2 if h2 else None,
        heat_generated_kw=heat_w/1000, cooling_kw=cooling_w/1000, temperature_rate_c_s=rate,
        chemical_enthalpy_kw=chemical_kw, mass_residual_kg_h=water-h2-o2,
        energy_residual_kw=stack-chemical_kw-cooling_w/1000-loss_w/1000-p.thermal_capacity_j_k*p.stacks*rate/1000,
        electricity_cost_inr_kg=electricity, water_cost_inr_kg=water_cost, capital_cost_inr_kg=capital,
        cost_inr_kg=(electricity+water_cost+capital) if h2 else None,
        model=p.technology+' lumped v2 — provisional parameters, not plant-validated')

def thermal_step(p: Parameters, dt: float):
    """Exact step for frozen heat generation and linear heat removal."""
    r=simulate(p)
    k=p.cooling_w_k*p.cooling_pct/100
    k+=(3 if p.current_a else 0)+r['water_kg_h']*4180/(3600*p.stacks)
    if not k:return p.temperature_c+r['temperature_rate_c_s']*dt
    return p.temperature_c-r['temperature_rate_c_s']*p.thermal_capacity_j_k/k*math.expm1(-k*dt/p.thermal_capacity_j_k)
