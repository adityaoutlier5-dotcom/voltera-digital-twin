import {useEffect,useState} from 'react';
import {Play} from 'lucide-react';

export type Frame=Record<string,number>;
export function Clock({s}:{s:Frame}){
 const seconds=Math.floor(s.elapsed_s||0);
 return <>{[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')} · {s.speed||1}×</>;
}
export default function BatchBar({s,busy,start,current}:{s:Frame;busy:boolean;current:number;start:(load:number,speed:number)=>void}){
 const [load,setLoad]=useState(current),[speed,setSpeed]=useState(s.speed||1);
 useEffect(()=>setSpeed(s.speed||1),[s.speed]);
 return <section className="batch-bar" aria-label="Simulation batch">
  <div><small>SIMULATED TIME</small><strong><Clock s={s}/></strong></div>
  <div><small>H₂ PRODUCED</small><strong>{(1000*s.hydrogen_total_kg).toFixed(1)} g</strong></div>
  <div><small>O₂ PRODUCED</small><strong>{(1000*s.oxygen_total_kg).toFixed(1)} g</strong></div>
  <div><small>ENERGY USED</small><strong>{s.electricity_kwh.toFixed(3)} kWh</strong></div>
  <label>New load · {load} A<input type="range" min="0" max="500" step="1" value={load} onChange={e=>setLoad(+e.target.value)}/></label>
  <select aria-label="New batch speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[1,10,30].map(n=><option key={n} value={n}>{n}×</option>)}</select>
  <button className="primary" disabled={busy} title="Restart with 65 kg water, zero totals and cleared demo faults" onClick={()=>start(load,speed)}><Play size={14}/>New batch</button>
 </section>;
}
