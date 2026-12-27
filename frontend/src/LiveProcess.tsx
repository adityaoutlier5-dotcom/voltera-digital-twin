import {useRef,useId,type CSSProperties} from 'react';
import {processState,visualRate} from './waterMath';
import type {FeedControls} from './Feedwater';
import type {Frame} from './BatchBar';
import './liveProcess.css';

function Vessel({level,water,stream,speed}:{level:number;water:boolean;stream:boolean;speed:number}){
 const id=useId().replace(/:/g,'');
 const h=Math.min(1,Math.max(0,level))*80;
 return <svg aria-hidden="true" viewBox="0 0 70 108" className="lp-tank">
  <defs>
   <clipPath id={id}><rect x="12" y="14" width="46" height="80" rx="10"/></clipPath>
   <linearGradient id={id+'glass'}>
    <stop stopColor="#afd8ee" stopOpacity=".32"/><stop offset=".25" stopColor="#cdedff" stopOpacity=".03"/>
    <stop offset=".77" stopColor="#90bed3" stopOpacity=".1"/><stop offset="1" stopColor="#708f9c" stopOpacity=".42"/>
   </linearGradient>
   <linearGradient id={id+'fill'} x2="0" y2="1"><stop stopColor="#43d9ff"/><stop offset="1" stopColor="#0075c2"/></linearGradient>
  </defs>
  <path d="M24 94v7m22-7v7M35 3v11" stroke="#7896a4" strokeWidth="6"/>
  <rect x="11" y="13" width="48" height="82" rx="11" stroke="#b2cedb" strokeWidth="1.5" fill="#0b1a23"/>
  <g clipPath={'url(#'+id+')'}>
   {water?<g style={{transform:'translateY('+(94-h)+'px)',transition:speed?'transform 1.8s linear':'none'}}>
    <rect width="47" x="12" height="82" fill={'url(#'+id+'fill)'}/>
    {h>0&&<path d="M-36 0q6 -3 12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0v5h-108Z" className={speed?'lp-wave':''} fill="#63e0ff" stroke="#bcf6ff"/>}
   </g>:<>
    <rect x="12" y="14" width="46" height="80" fill="#98e15e" opacity={Math.sqrt(level)*.42}/>
    {Array.from({length:level?Math.ceil(14+level*50):0},(_,i)=><circle key={i} cx={16+(i*23)%38} cy={18+(i*31)%72} r={1.1+i%3*.28}
     className={stream?'lp-gas':''} fill="#c3ff87" style={{animationDelay:-i*.79+'s'}}/>)}
   </>}
   {water&&stream&&level<1&&<path d={'M35 14V'+(94-h)} className="lp-jet" strokeWidth="4" stroke="#81edff" strokeLinecap="round"/>}
   <rect x="12" y="14" width="46" height="80" fill={'url(#'+id+'glass)'}/>
   <path d="M18 25V83" stroke="#fff" opacity=".34" strokeWidth="2"/>
  </g>
  {[17,90].map(y=><rect key={y} x="9" y={y} width="52" height="4" rx="2" fill="#8da7b3"/>)}
  {water&&Array.from({length:9},(_,i)=><path key={i} d={'M56 '+(22+i*8)+'h-'+(i%2?4:8)} stroke="#deeff9" strokeWidth="1.2"/>)}
 </svg>;
}

function Stack({rate}:{rate:number}){
 return <svg aria-hidden="true" viewBox="0 0 80 108" className="lp-tank">
  <path d="M19 24V10H6M61 24V10H74" fill="none" stroke="#8da7b3" strokeWidth="5"/>
  <rect x="6" y="20" width="68" height="74" rx="7" stroke="#74929f" fill="#0b1924" strokeWidth="2"/>
  {[0,1].map(k=><g key={k} transform={'translate('+(k?47:10)+' 0)'} fill={k?'#b7eb73':'#ffad71'}>
   <rect y="25" width="23" height="62" rx="4" opacity={rate?.15:.045}/>
   {rate>0&&Array.from({length:k?16:8},(_,i)=><circle key={i} cx={4+i*7%16} cy="84" r={1.3+(i%3)*.55} className="lp-rise" style={{animationDuration:(1.38/rate)+'s',animationDelay:-i*1.753+'s'}}/>)}
   <text x="11" y="104" textAnchor="middle" fontSize="11">{k?'H₂':'O₂'}</text>
  </g>)}
  {[36,40,44].map(x=><path key={x} d={'M'+x+' 19v76'} stroke="#b7d5dd" strokeWidth="2"/>)}
 </svg>;
}

export default function LiveProcess({frame:f,running,connected,inspect,controls}:{controls?:FeedControls;frame:Frame;running:boolean;connected:boolean;inspect:(id:string)=>void}){
 const s=processState(f,running,connected);
 const speed=(v:number)=>visualRate(v,f.speed);
 const line=(rate:number)=> <span aria-hidden="true" className="lp-pipe" style={{'--travel':rate?1/speed(rate)+'s':'0s'} as CSSProperties}>{rate>0&&<i/>}</span>;
 const grams=(n:number)=>Number.isFinite(n)?(n*1000).toFixed(2)+' g':'—';
 const lastFeed=useRef(120);
 const netGas=s.gas-s.delivered;
 const reserve=(kg:number,loss:number)=>{
  if(loss<=1e-8||kg<=0)return '';
  const minutes=Math.ceil(60*kg/loss);
  return ' · ~'+Math.floor(minutes/60)+'h '+minutes%60+'m left (sim)';
 };
 const standby=controls?.phase==='standby';
 return <><section className="live-process"  aria-label="Simulated water and hydrogen flow">
  <button onClick={()=>inspect('TK-101')} title="Watch the water inlet and surface in 3D">
   <Vessel key={f.run_id} water level={s.level} stream={s.inlet>0} speed={s.live?Math.abs(s.inlet-s.consumed):0}/>
   <span><small>TK-101 · WATER</small><strong>{s.hasWater?(s.level*100).toFixed(2)+'%':'—'}</strong>
    <b>{s.waterStatus}</b><em>{s.live&&s.hasWater&&Number.isFinite(f.inlet_kg_h)?(s.inlet-s.consumed>=0?'+':'')+(s.inlet-s.consumed).toFixed(2)+' kg/h net':'Last level'}</em></span>
  </button>
  {line(s.consumed)}
  <button onClick={()=>inspect('EL-101')} title="Watch the electrolyzer in 3D">
   <Stack rate={speed(s.gas)}/>
   <span><small>EL-101 · STACK</small><strong>{s.live&&Number.isFinite(f.hydrogen_kg_h)?s.gas.toFixed(3)+' kg/h':'—'}</strong>
    <b>{s.production}</b><em>{grams(f.hydrogen_total_kg)} made</em></span>
  </button>
  {line(s.gas)}
  <button onClick={()=>inspect('H2-101')} title="Gas fills the entire vessel. Particle density illustrates stored mass.">
   <Vessel water={false} level={s.fraction} stream={s.gas+s.delivered>0} speed={speed(s.gas+s.delivered)}/>
   <span><small>H₂-101 · STORAGE</small><strong>{grams(f.stored_kg)}</strong>
    <b>{s.storage} · {(100*s.fraction).toFixed(2)}%</b>
    {s.live&&<em>{netGas>=0?'+':''}{netGas.toFixed(3)} kg/h net</em>}<em>{Number.isFinite(f.tank_bar)?f.tank_bar.toFixed(3)+' bar':'—'}</em></span>
  </button>
 </section>
 {controls?.mode&&<div className="lp-controls">
  <span>Simulation · {running&&connected?controls.phase:'on hold'} · {f.speed||1}×</span>
  <button disabled={!connected||controls.busy||controls.phase==='tripped'} onClick={()=>controls.mode?.(standby?'start':'standby')}
   title={standby?'Resume electrolysis at the configured load':'Open the simulated inlet and ramp stack current down to zero'}>
    {standby?'Start H₂':'Water only'}
  </button>
  <button disabled={!connected||controls.busy} onClick={()=>{if(f.feed_setting_kg_h>0)lastFeed.current=f.feed_setting_kg_h;controls.change({action:'inlet',makeup_kg_h:f.feed_setting_kg_h>0?0:lastFeed.current});}}>
   {f.feed_setting_kg_h>0?'Close water inlet':'Open water inlet'}
  </button>
  <select aria-label="Process animation speed" disabled={!connected||controls.busy} value={f.speed||1} onChange={e=>controls.change({action:'speed',speed:+e.target.value})}>
   {[1,10,30].map(n=><option key={n} value={n}>{n}×</option>)}
  </select>
 </div>}
 {controls?.mode&&<form className="mass-rates" key={[f.run_id,f.feed_setting_kg_h,f.demand_setting_kg_h].join('/')} onSubmit={e=>{
  e.preventDefault();
  const fields=new FormData(e.currentTarget);
  controls.change({action:'rates',makeup_kg_h:Number(fields.get('water')),demand_kg_h:Number(fields.get('gas'))});
 }}>
  <label>Raw water in · kg/h<input name="water" type="number" min="0" max="200" step="any" required defaultValue={f.feed_setting_kg_h}/></label>
  <label>H₂ demand · kg/h<input name="gas" type="number" min="0" max="100" step="any" required defaultValue={f.demand_setting_kg_h??0}/></label>
  <button disabled={!connected||controls.busy}>Apply rates</button>
  {s.live&&<div>
   <span data-loss={s.consumed>s.inlet}>Water · {s.inlet.toFixed(2)} in − {s.consumed.toFixed(2)} used{reserve(s.level*100,s.consumed-s.inlet)}</span>
   <span data-loss={netGas<0}>H₂ · {s.gas.toFixed(3)} made − {s.delivered.toFixed(3)} delivered{reserve(s.stored,-netGas)}</span>
  </div>}
 </form>}</>;
}
