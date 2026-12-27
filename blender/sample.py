"""Bake a reproducible 6 minute simulated batch into the Blender demo."""
import json
from pathlib import Path
from backend.physics import Parameters
from backend.process import initial, step
from backend.research import batch

p = Parameters(makeup_kg_h=180,battery_kwh=8)
state, unit = batch(), initial(p)
unit["battery_kwh"] = 3.2
samples = []
for i in range(181):
    load = min(1., i/30, (180-i)/30)
    p = p.model_copy(update=dict(current_a=230*load, valve_pct=100*load,
                                 pump_pct=75*load, makeup_kg_h=180*load))
    frame, p, dt = step(p, state, unit, 'none', None, 2 if i else 0)
    samples.append([round(v,6) for v in (
        state['water_level_pct'], frame['pump_flow_kg_h'], frame['cooling_l_min'],
        frame['hydrogen_kg_h'], frame['valve_pct'], frame['inlet_kg_h'],
        frame['water_kg_h'], frame['current_a'], frame['stored_kg'],
        frame['tank_bar'], frame['pressure_bar'],frame['return_kg_h'],
        frame['wind_output_kw'],frame['battery_kwh'],frame['battery_capacity_kwh'])])
Path(__file__).with_name('batch.json').write_text(json.dumps(samples,indent=None))
