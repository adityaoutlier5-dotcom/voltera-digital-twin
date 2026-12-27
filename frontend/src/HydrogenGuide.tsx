import {assets,serviceColors} from './plantCatalog';
import {reading} from './twinMotion';
import type {Frame} from './BatchBar';
import './hydrogenGuide.css';

const stages=[
 ['Power','PV-101 WG-101 BAT-101 PS-101','Solar and wind generation feed the plant. Storage buffers a shortfall. Check grid imports before attributing hydrogen production to renewable energy.'],
 ['Water','WT-101 EC-101 TK-101 P-101 FT-101 FV-101','Treatment reduces dissolved ions. The pump circulates water through the stack. FT-101 shows net reaction demand, which is smaller than circulation when water returns.'],
 ['Electrolysis','EL-101 GS-101 O2-101 VS-101','2 H₂O → 2 H₂ + O₂. Electricity splits water. The two gas streams pass through separate vessels. The molar ratio is 2 to 1, while the oxygen mass is about eight times the hydrogen mass.'],
 ['Recovery','P-103 FL-101','The model returns excess liquid from the oxygen separator through a filter. This internal flow is excluded from fresh water demand.'],
 ['Cooling','HX-101 P-102 CL-101','The coolant loop carries heat away from the stack. Heat removal depends on the modeled temperature difference and cooling command.'],
 ['Storage','PT-101 PU-101 C-101 H2-101 GD-101','The pressure transmitter shows the stack boundary pressure. The compressor serves the storage bank. Stored mass changes with production and delivery. The ambient detector uses a synthetic signal.']
].map(([name,ids,note])=>({name,ids:ids.split(' '),note}));

export default function HydrogenGuide({frame:f,selected,inspect}:{frame:Frame;selected:string;inspect:(id:string)=>void}){
 const stage=stages.find(step=>step.ids.includes(selected))??stages[0];
 const n=(v:number,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
 const values=[
  [['Solar + wind',n(f.pv_output_kw+f.wind_output_kw)+' kW'],['Grid import',n(f.grid_kw)+' kW'],['Plant load',n(f.plant_kw)+' kW']],
  [['Fresh inlet',n(f.inlet_kg_h)+' kg/h'],['Consumed',n(f.water_kg_h)+' kg/h'],['Tank level',n(f.water_level_pct)+' %']],
  [['Stack current',n(f.current_a,1)+' A'],['Hydrogen',n(f.hydrogen_kg_h,3)+' kg/h'],['Oxygen',n(f.oxygen_kg_h,3)+' kg/h']],
  [['Feed',n(f.water_kg_h+f.return_kg_h)+' kg/h'],['Consumed',n(f.water_kg_h)+' kg/h'],['Returned',n(f.return_kg_h)+' kg/h']],
  [['Stack',n(f.temperature_c,1)+' °C'],['Coolant',n(f.coolant_c,1)+' °C'],['Heat removed',n(f.cooling_kw)+' kW']],
  [['Stored',n(f.stored_kg,3)+' kg'],['Tank pressure',n(f.tank_bar)+' bar'],['Delivered',n(f.delivered_kg,3)+' kg']]
 ][stages.indexOf(stage)];
 return <section className="h2-guide" aria-label="Hydrogen technology walkthrough">
  <header><strong>Hydrogen technology</strong><small>CHAPTER 4 · SIMULATION</small></header>
  <nav aria-label="Process stages">{stages.map((step,i)=><button key={step.name} aria-pressed={step===stage} onClick={()=>inspect(step.ids[0])}>{i+1}　{step.name}</button>)}</nav>
  <div className="h2-balance"><p>{stage.note}</p>
   {values.map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}
  </div>
  <div className="h2-parts">{stage.ids.map(id=>{
   const asset=assets.find(a=>a.id===id)!;
   return <button key={id} aria-pressed={id===selected} onClick={()=>inspect(id)}>
    <small style={{color:serviceColors[asset.service]}}>{id}</small>{asset.name}<b>{reading(asset,f)}</b>
   </button>;
  })}</div>
 </section>;
}
