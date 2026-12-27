import type {Asset} from './plantCatalog';

type Sample=Record<string,number>;

// Visual angular speeds keep the motion legible and are not measured RPM.
export function motion(frame:Sample,running:boolean){
 const positive=(n:number)=>Number.isFinite(n)?Math.max(0,n):0;
 const rate=(n:number)=>running?Math.min(14,positive(n)):0;
 return {
  turbine:rate(frame.wind_output_kw*.55),
  recovery:rate(frame.return_kg_h*.12),
  feed:rate(frame.pump_flow_kg_h*.12),
  coolant:rate(frame.cooling_l_min*.5),
  compressor:rate(frame.hydrogen_kg_h*12),
  fan:rate(frame.cooling_l_min*.5),
  valve:Math.min(100,positive(frame.valve_pct))*Math.PI/50,
 };
}

export function reading(asset:Asset,f:Sample){
 const show=(n:number,unit:string,digits=2)=>Number.isFinite(n)?n.toFixed(digits)+' '+unit:'—';
 switch(asset.id){
  case 'EC-101':return f.conductivity_online===0?'OFFLINE':show(f.outlet_us_cm,'µS/cm');
  case 'BAT-101':return show(f.battery_kwh,'kWh',3);
  case 'H2-101':return show(f.stored_kg*1000,'g',1);
  case 'EL-101':return show(f.temperature_c,'°C',1);
  case 'P-101':return show(f.pump_flow_kg_h,'kg/h');
  case 'P-102':case 'CL-101':return show(f.cooling_l_min,'L/min',1);
  case 'FV-101':return show(f.valve_pct,'% open',1);
  case 'PU-101':return show(f.purity_pct,'%');
  case 'PT-101':return show(f.pressure_bar,'bar');
  default:return show(f[asset.metric],asset.unit.split(' · ')[0]);
 }
}
