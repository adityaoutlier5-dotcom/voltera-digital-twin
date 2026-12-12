"""Provisional lumped PEM model. Equations and limitations: docs/SCIENTIFIC_MODEL.md."""
import math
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

def simulate(p: Parameters):
    if p.technology != 'PEM':
        raise ValueError('Only PEM water electrolysis is implemented; other technologies require a validated model plugin.')
    t = p.temperature_c + 273.15
    j = p.current_a / p.area_cm2
    # Ideal gas activities relative to 1 bar, liquid-water activity = 1.
    reversible = 1.229 - .0009 * (t - 298.15) + R*t/(2*F)*math.log(p.pressure_bar**1.5)
    activation = R*t/(.5*2*F)*math.asinh(j/(2*p.exchange_current_a_cm2))
    ohmic = j*p.asr_ohm_cm2
    voltage = reversible + activation + ohmic
    mol_s = p.cells*p.current_a*p.faradaic_efficiency/(2*F)
    h2 = mol_s*MH2*3600
    o2 = mol_s/2*MO2*3600
    water = mol_s*MH2O*3600
    stack = voltage*p.cells*p.current_a/1000
    power = stack+p.auxiliary_kw
    chemical_kw = mol_s*285830/1000
    heat_w = (stack-chemical_kw)*1000
    cooling_w = p.cooling_w_k*(p.temperature_c-p.coolant_c)
    rate = (heat_w-cooling_w)/p.thermal_capacity_j_k
    crf = (p.discount_rate*(1+p.discount_rate)**p.lifetime_years/((1+p.discount_rate)**p.lifetime_years-1)) if p.discount_rate else 1/p.lifetime_years
    electricity = power*p.electricity_inr_kwh/h2 if h2 else None
    water_cost = water*p.water_inr_kg/h2 if h2 else None
    capital = p.capex_inr*(crf+p.fixed_opex_fraction)/(p.annual_hours*h2) if h2 else None
    return dict(hydrogen_kg_h=h2, oxygen_kg_h=o2, water_kg_h=water,
        power_kw=power, stack_power_kw=stack, cell_voltage_v=voltage, stack_voltage_v=voltage*p.cells,
        reversible_voltage_v=reversible, activation_voltage_v=activation, ohmic_voltage_v=ohmic,
        temperature_c=p.temperature_c, pressure_bar=p.pressure_bar, current_a=p.current_a,
        efficiency_lhv_pct=h2*33.33/power*100 if power else 0,
        specific_energy_kwh_kg=power/h2 if h2 else None,
        heat_generated_kw=heat_w/1000, cooling_kw=cooling_w/1000, temperature_rate_c_s=rate,
        chemical_enthalpy_kw=chemical_kw, mass_residual_kg_h=water-h2-o2,
        energy_residual_kw=stack-chemical_kw-cooling_w/1000-p.thermal_capacity_j_k*rate/1000,
        electricity_cost_inr_kg=electricity, water_cost_inr_kg=water_cost, capital_cost_inr_kg=capital,
        cost_inr_kg=(electricity+water_cost+capital) if h2 else None,
        model='PEM lumped v1 — provisional parameters, not plant-validated')

def thermal_step(p: Parameters, dt: float):
    """Exact step for frozen heat generation and linear heat removal."""
    q = simulate(p)['heat_generated_kw']*1000
    equilibrium = p.coolant_c+q/p.cooling_w_k
    return equilibrium+(p.temperature_c-equilibrium)*math.exp(-p.cooling_w_k*dt/p.thermal_capacity_j_k)
