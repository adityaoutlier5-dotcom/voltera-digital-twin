import {useEffect,useState,useId,type CSSProperties,type ReactNode} from 'react';
import {Activity,ArrowUpRight,Bell,Box,ChevronDown,ChevronLeft,ChevronRight,CircleGauge,Droplets,Factory,FlaskConical,Grid2X2,Menu,Radio,Search,SlidersHorizontal,Thermometer,Wind,X,Zap,type LucideIcon} from 'lucide-react';
import {assets,serviceColors,type Asset} from './plantCatalog';
import logo from './assets/volterra-logo.png';
import {remote} from './endpoint';

type Row=Record<string,any>;
export const sections=[
 {name:'Operations',items:[0,1,13,2,9,14,15]},
 {name:'Engineering',items:[3,4,16,17,18,22]},
 {name:'Performance',items:[5,6,7,8,19,20]},
 {name:'Records',items:[10,21,11,23,24]},
 {name:'Settings',items:[12,25]}
];
const topLinks:[[number,string],...[number,string][]]=[[0,'Overview'],[1,'Digital twin'],[13,'Control room'],[2,'Sensors'],[16,'Experiments']];
export function Navigation({page,pages,icons,go,connection,count,sound,search}:{page:number;pages:string[];icons:LucideIcon[];go:(p:number)=>void;connection:string;count:number;sound:ReactNode;search:()=>void}){
 const [open,toggle]=useState(false);
 useEffect(()=>{
  function close(e:KeyboardEvent){if(e.key==='Escape'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))toggle(false)}
  document.addEventListener('keydown',close);
  return ()=>document.removeEventListener('keydown',close)
 },[]);
 function jump(p:number){toggle(false);go(p)}
 const live=connection==='STREAM CONNECTED';
 return <div className="ops-nav" role="navigation" aria-label="Plant navigation">
 <div className="ops-bar">
  <button className="wordmark" aria-label="VOLTERA overview" onClick={()=>jump(0)}><span><img src={logo} alt=""/></span>VOLTERA</button>
  <div className="ops-tabs">{topLinks.map(([p,title])=><button key={p} aria-current={page===p?'page':undefined} onClick={()=>jump(p)}>{title}</button>)}</div>
  <button className="ops-more" aria-expanded={open} aria-label="All workspaces" onClick={()=>toggle(!open)}>{open?<X size={17}/>:<Menu size={17}/>}<span>Workspaces</span><ChevronDown size={12}/></button>
  <div className="ops-tools">
   <div className={'connection '+(live?'online':'')} title={connection}><i/>{live?'Connected':connection.toLowerCase()}</div>
   <button aria-label="Search equipment and pages" title="Search (Ctrl K)" onClick={()=>{toggle(false);search()}}><Search size={17}/><kbd>Ctrl K</kbd></button>
   {sound}
   <button aria-label={'Safety monitoring, '+count+' active alerts'} className={count?'ops-red':''} title="Safety monitoring" onClick={()=>jump(9)}><Bell size={17}/><b>{count}</b></button>
  </div>
 </div>
 {open&&<><button className="ops-cover" aria-label="Close workspaces" onClick={()=>toggle(false)}/><div className="ops-menu">
 {sections.map(section=><section key={section.name}><h3>{section.name}</h3>{section.items.map(i=>{
  const Icon=icons[i];
  return <button key={i} aria-current={page===i?'page':undefined} onClick={()=>jump(i)}><Icon size={16}/>{pages[i]}</button>
 })}</section>)}</div></>}
 </div>
}
export function PlantTitle({page,pages,s,status,live,children}:{page:number;pages:string[];s:Row;status:Row|null;live:boolean;children:ReactNode}){
 const group=sections.find(v=>v.items.includes(page));
 return <div className="ops-heading"><div>
  <div className="ops-site"><Factory size={14}/> <span className="site-name">RVCE Research Plant</span> <span>/</span> <em>{group?.name}</em><b>{remote?'Shared simulation':'Simulation'}</b></div>
  <h1>{page===0?'Plant overview':pages[page]}</h1>
 </div><div className="ops-actions">
 <div className="ops-time"><strong>{live?(status?.running?'Running':'Paused'):'Stream offline'}</strong><span>{s.timestamp?new Date(s.timestamp*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'})+' IST':'Waiting for data'}</span></div>
 {children}</div></div>
}
const format=(n:number,d=2)=>Number.isFinite(n)?n.toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
function Trace({rows,metric,color}:{rows:Row[];metric:string;color:string}){
 const id=useId().replaceAll(':','');
 const v=rows.slice(-72).map(r=>r[metric]).filter(Number.isFinite);
 if(v.length<2)return <span className="ops-wait">Sampling…</span>;
 const lo=Math.min(...v),hi=Math.max(...v),span=Math.max(hi-lo,Math.abs(hi)*.001,1e-7);
 const curve=v.map((n,i)=>(i?'L':'M')+(i*126/(v.length-1)).toFixed(2)+' '+(20-(n-(hi+lo)/2)/span*30).toFixed(2)).join('');
 return <svg className="ops-trace" aria-hidden="true" viewBox="0 0 130 42" preserveAspectRatio="none">
  <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={color} stopOpacity=".29"/><stop offset="1" stopColor={color} stopOpacity="0"/></linearGradient></defs>
  <path fill={'url(#'+id+')'} d={curve+'L126 42H0Z'}/><path d={curve} fill="none" stroke={color} strokeWidth="1.7" vectorEffect="non-scaling-stroke"/>
  <circle cx="126" cy={20-(v.at(-1)!-(hi+lo)/2)/span*30} r="2.6" fill={color}/>
 </svg>
}
export const indicators:[string,string,string,number,string,LucideIcon][]=[
 ['hydrogen_kg_h','Hydrogen output','kg/h',3,'#b2ed73',Wind],
 ['plant_kw','Plant power','kW',2,'#f6bf65',Zap],
 ['water_kg_h','Water demand','kg/h',2,'#70c4ff',Droplets],
 ['temperature_c','Stack temperature','°C',1,'#ff9069',Thermometer],
 ['efficiency_lhv_pct','LHV efficiency','%',1,'#bda2ff',CircleGauge]
];
export function Instruments({s,history,select}:{s:Row;history:Row[];select:(metric:string)=>void}){
 return <div className="ops-metrics">{indicators.map(([key,label,u,d,color,Icon])=>
 <button key={key} onClick={()=>select(key)} style={{'--signal':color} as CSSProperties} title={'View '+label.toLowerCase()+' trend'}>
  <span><Icon size={16}/>{label}<ArrowUpRight size={13}/></span>
  <div><strong>{format(s[key],d)} <small>{u}</small></strong><Trace rows={history} metric={key} color={color}/></div>
 </button>)}</div>
}
type Signal=[string,string,string,number?];
const groups:Partial<Record<Asset['type'],Signal[]>>={
 stack:[['current_a','Current','A'],['temperature_c','Stack temperature','°C'],['pressure_bar','Gas pressure','bar'],['hydrogen_kg_h','Hydrogen output','kg/h',3]],
 tank:[['water_level_pct','Level','%'],['inlet_kg_h','Treated inlet','kg/h'],['water_kg_h','To stack','kg/h'],['water_net_kg_h','Net rate','kg/h']],
 storage:[['tank_bar','Tank pressure','bar'],['tank_c','Temperature','°C'],['available_kg','Free capacity','kg'],['delivered_kg','Delivered','kg',3]],
 pump:[['pump_flow_kg_h','Pump flow','kg/h'],['head_m','Pump head','m'],['pump_kw','Pump power','kW',5],['pump_vibration','Vibration','mm/s']],
 compressor:[['compressor_kw','Power','kW',3],['compression_ratio','Pressure ratio','×'],['compressor_out_bar','Outlet pressure','bar']],
 treatment:[['outlet_us_cm','Outlet conductivity','µS/cm'],['recovery_pct','Recovery','%']],
 purifier:[['purity_pct','Product purity','%',3],['pressure_bar','Stack pressure','bar']],
 cabinet:[['stack_voltage_v','Stack voltage','V'],['current_a','Current','A'],['plant_kw','Plant demand','kW']],
 valve:[['valve_pct','Valve position','%'],['pump_flow_kg_h','Pump flow','kg/h']],
 cooler:[['coolant_c','Coolant','°C'],['cooling_kw','Heat rejection','kW'],['cooling_l_min','Circulation','L/min']]
};
export function Inspector({s,asset,history,alarm,select,open,inspect,detailed}:{s:Row;asset:Asset;history:Row[];alarm:boolean;select:(id:string)=>void;open:(i:number)=>void;inspect:(id:string)=>void;detailed:boolean}){
 const i=assets.indexOf(asset),color=serviceColors[asset.service];
 const related:Record<string,Signal[]>={
  'PV-101':[['pv_output_kw','Solar','kW'],['curtailed_kw','Unused generation','kW']],
  'WG-101':[['wind_output_kw','Wind','kW'],['grid_kw','Grid import','kW']],
  'BAT-101':[['battery_kw','Discharge (+) / charge (−)','kW'],['battery_capacity_kwh','Capacity','kWh']],
  'P-103':[['pump_flow_kg_h','Feed capacity','kg/h'],['water_kg_h','Consumed','kg/h'],['return_kg_h','Recovered','kg/h']],
  'FL-101':[['return_kg_h','Filter throughput','kg/h']],
  'EC-101':[['conductivity_online','Transmitter online',''],['outlet_us_cm','Treatment estimate','µS/cm']],
  'VS-101':[['oxygen_kg_h','Oxygen outlet','kg/h'],['oxygen_pct','Estimated oxygen','%']],
  'GS-101':[['hydrogen_kg_h','Hydrogen','kg/h',3],['pressure_bar','Gas pressure','bar']],
  'O2-101':[['oxygen_kg_h','Oxygen','kg/h'],['return_kg_h','Water recovery','kg/h']],
 };
 const list:Signal[]=related[asset.id]??(asset.id==='P-102'||asset.type==='exchanger'?groups.cooler!:groups[asset.type]||[]);
 const signals:Row[]=(s.sensors||[]).filter((r:Row)=>r.asset===asset.id);
 const [tab,setTab]=useState(0);
 const data=list.length?list:signals.map((r:Row):Signal=>[r.metric,r.tag,r.unit,3]);
 return <section className="ops-asset" style={{'--signal':color} as CSSProperties}>
  <div className="ops-inspector"><span><Box size={16}/>Equipment</span><span>{i+1} / {assets.length}
   <button aria-label="Previous equipment" onClick={()=>select(assets[(i+assets.length-1)%assets.length].id)}><ChevronLeft size={16}/></button>
   <button aria-label="Next equipment" onClick={()=>select(assets[(i+1)%assets.length].id)}><ChevronRight size={16}/></button>
  </span></div>
  <div className="ops-inset">
   <div className="ops-tag"><code>{asset.id}</code><span>{asset.service}</span>{alarm&&<b>ALERT</b>}</div>
   <label className="ops-picker"><select aria-label="Select equipment" value={asset.id} onChange={e=>select(e.target.value)}>{assets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><ChevronDown size={16}/></label>
   <div className="ops-output"><div><strong>{asset.id==='EC-101'&&s.conductivity_online===0?'OFFLINE':format(s[asset.metric],asset.metric.includes('kg')?3:2)}</strong><small>{asset.unit}</small></div><Trace metric={asset.metric} rows={history} color={color}/></div>
  </div>
  <div className="ops-subtabs">{['Readings','Sensors','Details'].map((name,n)=><button aria-pressed={tab===n} key={name} onClick={()=>setTab(n)}>{name}</button>)}</div>
  <div className="ops-readings">
  {tab===0&&data.map(([k,name,unit,d])=><div key={k}><span>{name}</span><b>{format(s[k],d)} <small>{unit}</small></b></div>)}
  {tab===0&&!data.length&&<p>{asset.description}</p>}
  {tab===1&&(signals.length?signals.map((r:Row)=><div key={r.tag}><span>{r.tag} · {r.quality}</span><b>{format(r.reading,3)} <small>{r.unit}</small></b></div>):<p>No dedicated virtual sensor on this equipment.</p>)}
  {tab===2&&<><p>{asset.description}</p><ul>{asset.parts.map(part=><li key={part}>{part}</li>)}</ul></>}
  </div>
  <div className="ops-shortcuts"><button onClick={()=>detailed?open(13):inspect(asset.id)}>{detailed?<SlidersHorizontal size={15}/>:<Box size={15}/>}{detailed?'Control room':'Inspect in 3D'}<ArrowUpRight size={15}/></button><button title="All sensors" aria-label="All sensors" onClick={()=>open(2)}><Radio size={16}/></button></div>
 </section>
}
export function Shortcuts({open}:{open:(p:number)=>void}){
 return <div className="ops-links">{([[14,'Process flow',Activity],[15,'Instruments',Grid2X2],[3,'Simulation',SlidersHorizontal],[16,'Experiments',FlaskConical]] as [number,string,LucideIcon][]).map(([i,n,Icon])=><button key={n} onClick={()=>open(i)}><Icon size={14}/>{n}</button>)}</div>
}
