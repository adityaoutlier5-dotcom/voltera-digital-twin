import {Droplets,Focus} from 'lucide-react';
import {waterState} from './waterMath';
import type {Frame} from './BatchBar';

export type FeedControls={busy:boolean;phase?:string;mode?:(action:'standby'|'start')=>void;change:(request:{action:'rates';makeup_kg_h:number;demand_kg_h:number}|{action:'inlet';makeup_kg_h:number}|{action:'speed';speed:number})=>void};
export default function Feedwater({frame,running,connected,controls,watch}:{frame:Frame;running:boolean;connected:boolean;controls?:FeedControls;watch:()=>void}){
 const {level,inlet,outlet,net,status}=waterState(frame);
 const known=Number.isFinite(frame.inlet_kg_h);
 const open=frame.feed_setting_kg_h>0;
 const busy=controls?.busy||!connected;
 return <section className="feed-row" aria-label="Simulated water balance">
  <button className="feed-watch" onClick={watch} title="Focus on the TK-101 cutaway">
   <Droplets size={19}/><span>TK-101 · Water<b>{(level*100).toFixed(2)}%</b></span><Focus size={14}/>
  </button>
  <div className="feed-meter">
   <span>{!connected?'Offline':!running?'Paused':!known?'Recorded':status}</span>
   <progress max={1} value={level} aria-label="Water tank level"/>
  </div>
  <div className="feed-stats">
   <span>Treated inlet<b>{known?inlet.toFixed(2):'—'}</b></span>
   <span>To stack<b>{outlet.toFixed(2)}</b></span>
   <span>Net kg/h<b>{known?(net>0?'+':'')+net.toFixed(2):'—'}</b></span>
  </div>
  {controls&&<div className="feed-options">
   <button disabled={busy} title="Simulated raw inlet before treatment · 120 kg/h when opened" onClick={()=>controls.change({action:'inlet',makeup_kg_h:open?0:120})}>{open?'Close inlet':'Open inlet'}</button>
   <select aria-label="Simulation speed without resetting batch" title="Simulation speed · preserves current inventory" value={frame.speed||1} disabled={busy} onChange={e=>controls.change({action:'speed',speed:+e.target.value})}>
    {[1,10,30].map(k=><option key={k} value={k}>{k}×</option>)}
   </select>
  </div>}
 </section>
}
