import {apiFetch, backend, remote} from './endpoint';
import {Account} from "./Gate";
import {useContext,useEffect,useState,useRef} from 'react';
import {ResponsiveContainer,LineChart,Line,XAxis,YAxis,Tooltip,CartesianGrid,Brush,ScatterChart,Scatter} from 'recharts';
import {assets,serviceColors} from './plantCatalog';
import Distributions from './Distributions';
import Plant from './PlantView';
import './engineering.css';

type Row=Record<string,any>;
export const studios=['Control room','Process flow','Instrumentation','Experiments','What-if & fleet','Optimization','Energy dispatch','Carbon & cost','Timeline replay','Model verification','Plant assistant','Guided demo','System'];
export function fmt(v:any):string{return v==null?'—':typeof v==='number'?Number(v.toPrecision(5)).toLocaleString('en-IN',{maximumFractionDigits:7}):String(v)}
function label(k:string){return k.replaceAll('_',' ').replace(/\b(kw|kwh|co2|h2|inr|pct)\b/g,v=>({kw:'kW',kwh:'kWh',co2:'CO₂',h2:'H₂',inr:'INR',pct:'%'}[v]||v))}
function save(content:string,name:string){
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function json(data:any,name:string){save(JSON.stringify(data,null,2),name+'.json')}
function Data({rows,keys}:{rows:Row[];keys?:string[]}){
 const cols=keys||Object.keys(rows[0]||{});
 if(!rows.length)return <p>No records in this selection.</p>;
 return <div className="table-wrap"><table><thead><tr>{cols.map(k=><th key={k}>{label(k)}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{cols.map(k=><td key={k}>{fmt(r[k])}</td>)}</tr>)}</tbody></table></div>
}
function Readings({row,keys}:{row:Row;keys?:string[]}){
 return <div className="eng-read">{(keys||Object.keys(row).filter(k=>typeof row[k]!=='object')).map(k=><div key={k}><small>{label(k)}</small><strong>{fmt(row[k])}</strong></div>)}</div>
}
function Plot({rows,x,y,scatter=false}:{rows:Row[];x:string;y:string;scatter?:boolean}){
 const area=useRef<HTMLDivElement>(null);
 const points=rows.filter(r=>Number.isFinite(r[x])&&Number.isFinite(r[y]));
 function exportPlot(){
  const svg=area.current?.querySelector('svg');if(!svg)return;
  const clone=svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.style.background='#10202a';
  save(new XMLSerializer().serializeToString(clone),y+'.svg');
 }
 if(points.length<2)return <p>Collect two valid samples for this plot.</p>;
 const Chart=scatter?ScatterChart:LineChart;
 return <section className="eng-plot"><div className="actions"><strong>{label(y)} / {label(x)}</strong><button onClick={exportPlot}>Export SVG</button></div>
 <div ref={area} style={{height:260}}><ResponsiveContainer><Chart data={points} margin={{left:18,top:12,right:16}}>
 <CartesianGrid stroke="#274251" strokeDasharray="2 5"/><XAxis dataKey={x} type="number" domain={['auto','auto']} tickFormatter={fmt}/><YAxis dataKey={y} type="number" domain={['auto','auto']} tickFormatter={fmt}/>
 <Tooltip contentStyle={{background:'#132532',border:'1px solid #476170'}}/>
 {scatter?<Scatter data={points} fill="#b3df78" isAnimationActive={false}/>:<Line dataKey={y} dot={points.length<25} stroke="#51ddbd" strokeWidth={2} isAnimationActive={false}/>}
 {!scatter&&points.length>10&&<Brush height={18} dataKey={x} stroke="#6da7a6" fill="#162932"/>}
 </Chart></ResponsiveContainer></div></section>
}

const nodes:[string,number,number,string,string][]=[
 ['PV-101',80,-65,'pv_output_kw','kW'],['WG-101',258,-65,'wind_output_kw','kW'],['BAT-101',436,-65,'battery_kwh','kWh'],
 ['EC-101',169,176,'outlet_us_cm','µS/cm'],['P-103',614,715,'return_kg_h','kg/h'],['FL-101',258,715,'return_kg_h','kg/h'],
 ['WT-101',80,95,'outlet_us_cm','µS/cm'],['TK-101',258,95,'water_level_pct','%'],['P-101',436,95,'head_m','m'],
 ['FT-101',614,95,'water_kg_h','kg/h'],['FV-101',792,95,'valve_pct','%'],
 ['PS-101',80,254,'stack_power_kw','kW'],['EL-101',436,254,'temperature_c','°C'],
 ['O2-101',614,254,'oxygen_kg_h','kg/h'],['VS-101',792,254,'oxygen_kg_h','kg/h'],
 ['CL-101',80,408,'coolant_c','°C'],['HX-101',258,408,'cooling_kw','kW'],
 ['GS-101',436,408,'hydrogen_kg_h','kg/h'],['PT-101',614,408,'pressure_bar','bar'],['PU-101',792,408,'purity_pct','%'],
 ['P-102',80,562,'cooling_l_min','L/min'],['GD-101',436,562,'hydrogen_concentration_pct','%'],
 ['H2-101',614,562,'stored_kg','kg'],['C-101',792,562,'compressor_kw','kW']];
const paths=[
 ['#56c9ef','M80 95V176H225V95H792V170H436V254','Water · kg/h',560,162],
 ['#efb15d','M436 254H792','O₂',686,242],
 ['#c6a1ff','M80 254H436','DC power',182,242],
 ['#aadb73','M436 254V408H792V562H614','Hydrogen',448,333],
 ['#56d8c4','M80 408V562H258V408V254','Coolant',145,550],
 ['#fd9479','M436 254V330H191V408H80','Heat',212,321],
 ['#c6a1ff','M436 -65H0V254H80','Supply',12,-11],
 ['#56c9ef','M614 254V312H872V715H-8V131H258V95','Water recovery',350,701]
] as const;
export function Diagram({s,selected,select,inspect,pid,alarms}:{s:Row;selected:string;select:(id:string)=>void;inspect:(id:string)=>void;pid:boolean;alarms:string[]}){
 const asset=assets.find(a=>a.id===selected)!;
 return <div className="eng"><section className="panel">
 <div className="actions"><h3>{pid?'Instrumentation · training schematic':'Material & energy routes'}</h3><button onClick={()=>inspect(selected)}>Inspect {selected} in 3D</button></div>
 <p>SIMULATED · {asset.name} · {asset.description}</p>
 <div className="eng-drawing"><svg viewBox="-18 -120 918 900" aria-label={pid?'Training instrumentation diagram':'Process flow diagram'}>
 <defs>{paths.map(([color],i)=><marker key={i} id={'end'+i} orient="auto" markerWidth="8" markerHeight="8" refX="5" refY="3"><path d="M0 0L6 3L0 6Z" fill={color}/></marker>)}</defs>
 {paths.map(([color,d,title,x,y],i)=><g key={i}><path d={d} fill="none" stroke={color} strokeWidth="2.5"/><text x={x} y={y} fill={color}>{title}</text></g>)}
 {[[80,139,0,90],[339,95,0,0],[517,95,0,0],[695,95,0,0],[614,170,0,180],[436,213,0,90],[527,254,1,0],[705,254,1,0],[350,254,2,0],[436,361,3,90],[526,408,3,0],[704,408,3,0],[792,506,3,90],[705,562,3,180],[80,501,4,90],[258,482,4,-90],[330,330,5,180],[176,-65,6,180],[446,715,7,180]].map(([x,y,i,a],n)=><path key={n} transform={`translate(${x} ${y}) rotate(${a})`} d="M-10 0H5" stroke={paths[i][0]} strokeWidth={2} markerEnd={`url(#end${i})`}/>)}
 {pid&&<g><path strokeDasharray="5 4" fill="none" stroke="#ded3ff" d="M436 196H258V362M436 196H80V217M614 508H436V530"/><text x={269} y={187} fill="#e1d4fa">{s.parameters.control} · PID</text></g>}
 {nodes.map(([id,x,y,k,u])=>{
  const a=assets.find(v=>v.id===id)!,sensor=s.sensors?.find((v:Row)=>v.asset===id);
  const color=alarms.includes(id)?'#ff5d6d':selected===id?'#fff':serviceColors[a.service];
  return <g key={id} role="button" aria-label={a.name} tabIndex={0} onClick={()=>select(id)} onKeyDown={e=>{if(e.key==='Enter')select(id)}} transform={`translate(${x} ${y})`} style={{cursor:'pointer'}}>
   <title>{a.name} · {id}</title>
   {pid&&sensor&&<><path d="M0 -31V-39" stroke={color} strokeDasharray="3 2"/><circle cy="-58" r="23" fill="#101e29" stroke={sensor.quality==='good'?color:'#ff8e74'}/><text y="-55" fontSize="9" textAnchor="middle" fill={color}>{sensor.tag}</text></>}
   <rect x="-68" y="-30" width="136" height="60" rx={a.type==='pump'?28:8} stroke={color} strokeWidth={selected===id?3:1} fill={alarms.includes(id)?'#552435':selected===id?'#2d4b51':'#112735'}/>
   <text textAnchor="middle" y="-9" fill={color}>{id}</text>
   <text textAnchor="middle" y="14" fill="#f6fbff">{pid&&sensor?sensor.quality==='good'?fmt(sensor.reading)+' '+sensor.unit:sensor.quality:id==='EC-101'&&s.conductivity_online===0?'offline':fmt(s[k])+' '+u}</text>
  </g>})}
 </svg></div>
 <Readings row={s} keys={['phase','bottleneck','purity_pct','oxygen_pct','mass_residual_kg_h','energy_residual_kw','water_residual_kg','gas_residual_kg']}/>
 <p>{pid?'Dashed lines indicate conceptual signal routes. Only power and temperature feedback use PID. Experimental trips are simulation-only.':'Water is net consumption. Product composition is an illustrative estimate. Stack balance excludes auxiliaries.'}</p>
 </section></div>;
}
const axes=['current_a','temperature_c','pressure_bar','cooling_w_k','inlet_us_cm','pv_kw','degradation_pct','pump_pct','valve_pct','ambient_c','electricity_inr_kwh','wind_kw','storage_kg','demand_kg_h','faradaic_efficiency','cooling_pct','start_hour','stacks','makeup_kg_h'];
const objectives=['lcoh','specific_kwh_kg','hydrogen_kg_h','plant_kw','water_kg_h','efficiency_pct','renewable_share_pct','stress_index','co2_kg_per_kg'];
const inputs=['current_a','cells','area_cm2','stacks','temperature_c','pressure_bar','pump_pct','valve_pct','cooling_pct','cooling_w_k','coolant_c','inlet_c','ambient_c','makeup_kg_h','inlet_us_cm','recovery','storage_kg','tank_volume_m3','compressor_eff','demand_kg_h','degradation_pct','dt_s','target_kw','target_c','kp','ki','kd','sample_s','delay_s','seed','noise_pct','bias_pct','drift_pct_h'];
function Options({values}:{values:string[]}){return <>{values.map(k=><option key={k} value={k}>{label(k)||'None'}</option>)}</>}
function Editor({p,set,all=false}:{p:Row;set:(p:Row)=>void;all?:boolean}){
 const update=(k:string,v:any)=>set({...p,[k]:v});
 return <div className="eng-fields">{Object.keys(p).filter(k=>all||inputs.includes(k)||['control','technology'].includes(k)).map(k=><label key={k}>{label(k)}
 {typeof p[k]==='string'&&['control','technology'].includes(k)?<select value={p[k]} onChange={e=>update(k,e.target.value)}><Options values={k==='control'?['manual','power','temperature','renewable']:['PEM','AWE','AEM']}/></select>:<input type="number" step="any" value={p[k]??''} onChange={e=>update(k,e.target.value===''?null:+e.target.value)}/>}</label>)}</div>
}
function archive(key:string):Row[]{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}}
export function Sensors({s}:{s:Row}){
 return <section className="panel eng"><h3>Synthetic instruments · {fmt(s.elapsed_s)} s</h3><p>Truth and reading refer to the same sample time. Sigma is injected noise in the displayed unit. Data source · SYNTHETIC SENSOR</p>
 <Data rows={s.sensors||[]} keys={['tag','asset','metric','truth','reading','unit','sigma','time_s','quality']}/></section>
}
type Props={status:Row;page:number;setPage:(i:number)=>void;history:Row[];apply:(p:Row)=>void;operate:(action:string)=>void;fault:(f:string)=>void;batch:(p:Row,speed:number)=>void;selected:string;select:(id:string)=>void;inspect:(id:string)=>void;alarms:string[]};
export function Engineering({status,page,setPage,history,apply,operate,fault,batch,selected,select,inspect,alarms}:Props){
 const s=status.snapshot;
 const [p,set]=useState<Row>(status.parameters);
 const user=useContext(Account);
 const [runs,setRuns]=useState<Row[]>(()=>user.protected?[]:archive('voltera.studies'));
 async function refresh(){
  const res=await apiFetch('/api/accounts/studies');
  if(res.ok)setRuns(await res.json());else note('Sign in again to access studies.');
 }
 useEffect(()=>{if(user.protected)void refresh()},[user.protected]);
 async function publish(shared:boolean){
  try{
   const res=await apiFetch('/api/accounts/studies',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,p,baseline,form:{...form,parameters:p},shared})});
   if(!res.ok)throw Error('Could not save. Check permissions and study inputs.');
   await refresh();note('Study saved.');
  }catch(e){note(String(e))}
 }
 const [form,edit]=useState<Row>({kind:'grid',axis:'current_a',axis2:'',low:50,high:350,low2:30,high2:70,n:6,seconds:0,objective:'lcoh',min_output:0,max_power:5000});
 const [result,show]=useState<Row>(),[busy,pending]=useState(false),[message,note]=useState(''),[metric,plot]=useState('hydrogen_kg_h');
 const [baseline,freeze]=useState<Row>(status.parameters);
 const [name,title]=useState('Study'),[query,ask]=useState('Why is temperature changing?');
 const [last,previous]=useState<Row>();
 const kind=({17:'compare',18:'optimization',19:'energy',20:'energy',22:'validation'} as Row)[page]||form.kind;
 const request={...form,kind,parameters:['compare','fleet'].includes(kind)?baseline:p,alternative:['compare','fleet'].includes(kind)?p:baseline};
 async function run(input:Row=request){
  pending(true);note('');
  try{
   const res=await apiFetch('/api/research/study',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   const data=await res.json();
   if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:JSON.stringify(data.detail));
   if(data.rows?.length&&!data.rows.some((r:Row)=>Number.isFinite(r[metric])))plot(input.kind==='validation'?'temperature_c':'hydrogen_kg_h');
   previous(result);show({input,data,at:new Date().toISOString()});
  }catch(e){note(String(e));}finally{pending(false)}
 }
 function store(){
  const next=[{name,at:new Date().toISOString(),form,p,baseline,build:status.build},...runs].slice(0,60);
  localStorage.setItem('voltera.studies',JSON.stringify(next));setRuns(next);note('Saved a local revision.');
 }
 function load(r:Row){
  if(!r?.p||!r.form||!r.baseline||!Object.keys(status.parameters).every(k=>k in r.p))throw Error('Invalid study file');
  set(r.p);edit(r.form);freeze(r.baseline);title(r.name||'Study');show(undefined);note('Revision loaded. Review inputs before running.');
 }
 const data=result?.data;
 const setField=(key:string,v:any)=>edit({...form,[key]:v});
 const trend=history.filter(h=>h.run_id===s.run_id);
 const presets:Record<string,number[]>={current_a:[30,480],temperature_c:[25,80],pressure_bar:[1,30],inlet_us_cm:[10,800],pv_kw:[0,50],cooling_w_k:[20,500],degradation_pct:[0,50],electricity_inr_kwh:[1,18],stacks:[1,8],faradaic_efficiency:[.8,1],start_hour:[0,23]};
 const editor=<details className="panel" open={page===13||page===17}><summary>Plant inputs · {p.technology} · {p.stacks} stack(s)</summary>
 <p>USER INPUT · per-stack current and cell count. Editing a draft leaves the running simulation unchanged. All values are illustrative.</p>
 <Editor p={p} set={set} all/>
 <div className="actions"><button onClick={()=>set(status.parameters)}>Load current state</button><button onClick={()=>apply(p)}>Apply to simulation</button><button onClick={()=>batch(p,1)}>New 3D batch</button></div></details>;
 const library=<details className="panel"><summary>Study library · {runs.length} revisions</summary><p>{user.protected?"Account storage":"Browser storage"} · most recent 60 revisions. Save under a different name to duplicate.</p>
 <div className="actions"><input aria-label="Study name" value={name} onChange={e=>title(e.target.value)}/><button disabled={user.role==='viewer'} onClick={()=>user.protected?void publish(false):store()}>Save revision</button>
 {user.protected&&<><button onClick={()=>void refresh()}>Refresh</button>{['administrator','researcher'].includes(user.role)&&<button onClick={()=>void publish(true)}>Share revision with all accounts</button>}</>}<button onClick={()=>json({name,form,p,baseline},'plant')}>Export configuration</button>
 <label className="button">Import JSON<input hidden type="file" accept=".json" onChange={async e=>{try{const file=e.target.files?.[0];if(file&&file.size<100000)load(JSON.parse(await file.text()));else note('Choose a file under 100 KB.')}catch{note('Invalid study configuration.')}}}/></label></div>
 {runs.map((r,i)=><button key={i} onClick={()=>load(r)}>{r.name} / {r.at||new Date(r.ts*1000).toLocaleString()} / {r.build||r.owner} {r.shared?'· shared':''}</button>)}</details>;
 if(page===14||page===15)return <Diagram s={s} select={select} inspect={inspect} selected={selected} pid={page===15} alarms={alarms}/>;
 if(page===21)return <Replay history={history} selected={selected} select={select} batch={batch}/>;
 if(page===13)return <div className="eng">
 <section className="panel"><span className="eyebrow">SIMULATION ONLY · {s.phase} · {s.parameters.control}</span>
 <Readings row={s} keys={['current_a','plant_kw','temperature_c','pressure_bar','hydrogen_kg_h','purity_pct','hydrogen_total_kg','stored_kg','tank_bar','available_kg','water_level_pct','renewable_pct','head_m','pump_kw','pump_flow_kg_h','valve_pct','compression_ratio','compressor_kw','cooling_l_min','cooling_kw','health_pct','hours','cycles','bottleneck']}/>
 <div className="actions">{['start','standby','stop','trip','reset'].map(a=><button className={a==='trip'?'trip':''} key={a} onClick={()=>operate(a)}>{a.toUpperCase()}</button>)}</div>
 <p>Stop ramps the simulated current down. Trip latches zero current. Clear faults, reset and start to recover. No physical equipment is controlled.</p>
 <div className="actions"><label>Training fault<select value={status.fault} onChange={e=>fault(e.target.value)}><Options values={['none','pump','cooling','compressor','power','water','pressure','sensor','missing','saturation','communication','degradation','purity','leak','temperature','production',...(status.fault==='equipment'?['equipment']:[])]}/></select></label><button onClick={()=>setPage(14)}>Inspect process</button><button onClick={()=>setPage(15)}>View instruments</button></div>
 <Plot rows={trend} x="elapsed_s" y="plant_kw"/></section>
 {editor}{library}<Sensors s={s}/><section className="panel"><h3>Operator events · this session</h3><Data rows={(status.events||[]).slice().reverse().map((e:Row)=>({...e,timestamp:new Date(e.timestamp*1000).toLocaleString()}))}/></section></div>;
 if(page===23)return <div className="eng"><section className="panel"><h3>Plant assistant · local rules</h3><p>Read-only explanations from the latest simulated samples and study outputs. Limited to the topics below.</p>
 <input aria-label="Question" value={query} onChange={e=>ask(e.target.value)}/>
 <div className="actions">{['Why is temperature changing?','Hydrogen production change','Power consumption','Active alarms','Sensor errors','Latest study','Equation for hydrogen','Optimal setpoint'].map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
 <p className="answer">{answer(query,s,trend.at(-2),result,last)}</p>
 <button onClick={()=>{edit({...form,kind:'grid',axis:'current_a',axis2:'',low:50,high:350});setPage(16)}}>Prepare current sweep</button></section></div>;
 if(page===25)return <div className="eng"><section className="panel"><h3>Runtime identification</h3><Readings row={{build:status.build,commit:status.commit,version:status.version,built:status.built,model:s.model,source:s.source,ticks:status.ticks,run:s.run_id}}/><a href={backend+'/api/health'} target="_blank">Service health</a><p>{user.name} · {user.role} · {user.protected?'Local accounts':remote?'Public demo':'Single-user demo'}</p>
 {user.protected&&user.role==='administrator'&&<a href={backend+'/api/accounts/audit'} target="_blank">Activity log</a>}</section>{library}</div>;
 if(page===24)return <div className="eng"><section className="panel"><h3>Guided research session</h3><p>Follow the links in order. Return to Guided demo after each action. These exercises share the current simulation.</p>
 {['Open the plant and try the 360° tour','Select and isolate the electrolyzer','Start a new batch in Control room','Enable Flow and follow both product streams','Compare truth and synthetic measurements','Edit target kW and select power control','Check the measured load response','Choose renewable control and change the start hour','Inject a pump fault','Inspect the trip and clear the fault, reset and start','Ask about active alarms','Check stack wear and operating hours','Run a current sweep','Run the constrained search','Inspect the Pareto frontier','Review annual cash flows','Review carbon intensity','Export a simulation report'].map((v,i)=><button className="guide-step" key={i} onClick={()=>setPage([1,1,13,1,2,13,13,19,13,13,23,6,16,18,18,20,20,11][i])}>{i+1}. {v}</button>)}</section></div>;

 if(page<13)return null;
 return <div className="eng">
 {page===22&&<Calibration key={JSON.stringify(p)} p={p} set={set}/>}
 {page===22&&<section className="panel"><h3>Verification vs validation</h3><p>Software checks cover charge yield, mass and energy closure, domain limits, battery balance and gas inventory. Run a step refinement study below. Delta uses the 0.25 s result as a numerical reference.</p>
 <p>The NORCE experiment in AI Diagnostics evaluates a separate voltage regression. These plant models still need independent polarization, transient, flow and fault measurements. No plant-level accuracy or safety claim is made.</p>
 <details><summary>Equations and model limits</summary><p>H₂ mol/s = stacks × cells × current × Faradaic efficiency / (2F). Cell voltage sums reversible voltage, activation, ohmic and transport losses. The thermal balance subtracts coolant duty and inlet and ambient losses from stack heating. Liquid model domain 20–85 °C and 1–30 bar, 0–500 A per stack. Component coefficients are provisional.</p><button onClick={()=>save('\\dot n_{H_2}=N_s N_c I \\eta_F/(2F)\nV=E_{rev}+\\eta_{act}+\\eta_{ohm}+\\eta_{conc}','equations.tex')}>Export LaTeX</button></details></section>}
 {editor}
 <section className="panel"><h3>{studios[page-13]} · {kind}</h3>
 {page===16&&<div className="actions">{['grid','random','controller','technology'].map(k=><button key={k} aria-pressed={kind===k} onClick={()=>setField('kind',k)}>{({grid:'Factorial sweep',random:'Monte Carlo',controller:'PID response',technology:'Technologies'} as Row)[k]}</button>)}</div>}
 {['grid','random','optimization'].includes(kind)&&<>
 <p>Choose one or two variables. Two axes use N² trials. Monte Carlo uses independent uniform draws and the plant seed. Set duration above zero for thermal and inventory effects.</p>
 <div className="eng-fields">{['axis','axis2'].map((k,i)=><label key={k}>{i?'Y input':'X input'}<select value={form[k]} onChange={e=>{const v=e.target.value;const [lo,hi]=presets[v]||[0,100];edit({...form,[k]:v,[i?'low2':'low']:lo,[i?'high2':'high']:hi});}}><Options values={i?['',...axes]:axes}/></select></label>)}
 {['low','high',...(form.axis2?['low2','high2']:[]),'n','min_output','max_power'].map(k=><label key={k}>{k==='min_output'?'Min H₂ kg/h':k==='max_power'?'Max power kW':label(k)}<input type="number" step="any" value={form[k]} onChange={e=>setField(k,+e.target.value)}/></label>)}
 <label>Objective<select value={form.objective} onChange={e=>setField('objective',e.target.value)}><Options values={objectives}/></select></label></div></>}
 {page===17&&<><p>Baseline · {baseline.technology} / {baseline.stacks} stack(s) / {baseline.current_a} A. Edit the draft above for a second virtual plant. Identical stacks share equal current. No physical command is sent.</p>
 <div className="actions"><button onClick={()=>freeze(p)}>Use draft as baseline</button><button onClick={()=>set(baseline)}>Restore baseline</button></div>
 <div className="actions">{Object.entries({pv_kw:.5,electricity_inr_kwh:1.2,faradaic_efficiency:.9,cooling_pct:.5,pump_pct:.05,demand_kg_h:1,ambient_c:1.3,storage_kg:.5,stacks:2}).map(([k,v])=><button key={k} onClick={()=>set({...baseline,[k]:k==='demand_kg_h'?baseline[k]+1:baseline[k]*v})}>{label(k)} {k==='demand_kg_h'?'+1':'×'+v}</button>)}</div></>}
 {kind==='controller'&&<p>Compares the draft controller against the frozen baseline. Select power or temperature control in the draft. Settling uses the last crossing of a 2% band. End error is the final sample.</p>}
 {kind==='energy'&&<p>24-hour synthetic supply profile with constant plant demand, empty battery at midnight and grid backup. Costs in INR. Operational electricity boundary only. The carbon screen is not a certification. Configure assumptions above.</p>}
 {kind==='technology'&&<p>Three provisional liquid models and a steam screening calculation at 750 °C. External steam preparation and balance-of-plant efficiencies are excluded.</p>}
 <div className="actions">{!['technology','energy'].includes(kind)&&<label>Duration · s<input type="number" min={0} max={3600} value={form.seconds} onChange={e=>setField('seconds',+e.target.value)}/></label>}
 <button className="primary" disabled={busy} onClick={()=>void run()}>{busy?'Calculating…':'Run '+kind}</button>
 {result&&<><button onClick={()=>json(result,'research-run')}>Export run</button><button onClick={()=>window.print()}>Print / PDF</button><button onClick={()=>void run(result.input)}>Repeat saved inputs</button></>}</div>
 {message&&<p role="status">{message}</p>}
 </section>{library}
 {data&&<section className="panel"><h3>Last result · {result?.input.kind} · {result?.at}</h3><p>MODEL ESTIMATE · {result?.input.parameters.technology} · seed {result?.input.parameters.seed} · computed inputs frozen until next run</p>
 {data.profile&&<><Readings row={data}/><Plot rows={data.profile} x="hour" y="grid_kw"/><Data rows={data.profile}/></>}
 {data.results?.map((r:Row,i:number)=><div key={i}><h3>{i?'Baseline':'Draft'} · {r.mode}</h3><Readings row={r} keys={['goal','overshoot','end_error','settling_s']}/><Plot rows={r.rows} x="time_s" y={r.metric}/></div>)}
 {data.modified&&<Data rows={Object.keys({...data.baseline,...data.modified}).map(metric=>({metric,baseline:data.baseline[metric],modified:data.modified[metric],difference:data.delta[metric]}))}/>}
 {data.eligible===0&&<p>No feasible positive-production points meet the filters.</p>}
 {data.best&&<><h3>Best sampled point · {data.eligible} eligible</h3>
 <p>{['hydrogen_kg_h','efficiency_pct','renewable_share_pct'].includes(result?.input.objective)?'Maximum':'Minimum'} {label(result?.input.objective)} within the sampled constraints. This is a finite search. Stress is a proxy.</p>
 <Readings row={data.best} keys={['x','y','hydrogen_kg_h','plant_kw','specific_kwh_kg','lcoh','efficiency_pct','co2_kg_per_kg','bottleneck']}/>
 <Data rows={[{point:'Baseline',...data.baseline},{point:'Selected',...data.best}]} keys={['point','current_a','temperature_c','plant_kw','hydrogen_kg_h','specific_kwh_kg','lcoh','renewable_share_pct']}/>
 <h3>Pareto frontier · more product vs lower specific energy</h3>
 {data.frontier.length===1?<Readings row={data.frontier[0]} keys={['hydrogen_kg_h','specific_kwh_kg']}/>:<Plot rows={data.frontier} x="hydrogen_kg_h" y="specific_kwh_kg" scatter/>}
 <Plot rows={data.rows} x="trial" y="best_so_far"/>
 <Data rows={data.stats}/></>}
 {data.rows&&<><div className="actions"><label>Plot output<select value={metric} onChange={e=>plot(e.target.value)}><Options values={Object.keys(data.rows.find((v:Row)=>v.feasible!==false)||{}).filter(k=>typeof data.rows.find((v:Row)=>v.feasible!==false)[k]==='number')}/></select></label>
 <button onClick={()=>{const keys=Array.from(new Set<string>(data.rows.flatMap((r:Row)=>Object.keys(r))));save([keys.join(','),...data.rows.map((r:Row)=>keys.map(k=>JSON.stringify(r[k]??'')).join(','))].join('\n'),'results.csv')}}>CSV</button></div>
 <Plot rows={data.rows.map((r:Row,i:number)=>({...r,index:i+1}))} x={data.rows[0].x!=null?'x':'index'} y={metric} scatter={!!result?.input.axis2||result?.input.kind==='random'}/>
 {data.rows[0].x!=null&&<Distributions rows={data.rows} metric={metric} x={result?.input.axis} y={result?.input.kind==='random'?undefined:result?.input.axis2}/>}
 <Data rows={data.rows} keys={Array.from(new Set<string>(data.rows.flatMap((r:Row)=>Object.keys(r))))}/></>}
 </section>}
 </div>
}
function answer(q:string,s:Row,prev?:Row,result?:Row,last?:Row){
 q=q.toLowerCase();
 if(/alarm|fault|alert/.test(q))return s.alerts.map((a:Row)=>a.asset+' · '+a.message).join(' / ')||'No simulation alarms in this frame.';
 if(/sensor|reading/.test(q))return s.sensors.filter((r:Row)=>r.quality!=='good').map((r:Row)=>r.tag+' · '+r.quality).join(' / ')||'No synthetic sensor quality flags. Real bridge status is separate.';
 if(/temp|heat|cool/.test(q))return 'Stack heating '+fmt(s.heat_generated_kw)+' kW, cooling '+fmt(s.cooling_kw)+' kW and other thermal losses '+fmt(s.thermal_loss_kw)+' kW give '+fmt(s.temperature_rate_c_s)+' °C/s.';
 if(/optim|minim|best/.test(q))return result?.data.best?'Best tested '+result.input.objective+' = '+fmt(result.data.best[result.input.objective])+' at '+result.input.axis+' = '+fmt(result.data.best.x):'Run a constrained sweep in Optimization first.';
 if(/experiment|study|compare/.test(q))return result?'Last study '+result.input.kind+' at '+result.at+'. '+(last?'Previous '+last.input.kind+' at '+last.at:'No earlier study in this session.'):'No study yet.';
 if(/efficien|loss/.test(q))return 'Voltage losses per cell · activation '+fmt(s.activation_voltage_v)+' V, ohmic '+fmt(s.ohmic_voltage_v)+' V, transport '+fmt(s.concentration_v)+' V.';
 if(/energy|power|electric/.test(q))return 'Stack '+fmt(s.stack_power_kw)+' kW, auxiliaries '+fmt(s.parameters.auxiliary_kw)+' kW, pump '+fmt(s.pump_kw)+' kW, compressor '+fmt(s.compressor_kw)+' kW.';
 if(/hydrogen|h2|production|equation/.test(q))return 'Faraday yield scales with stack count, cells, current and Faradaic efficiency. Current '+fmt(s.current_a)+' A at '+s.stacks+' stack(s). '+(prev?'Output change '+fmt(s.hydrogen_kg_h-prev.hydrogen_kg_h)+' kg/h since previous sample.':'No previous sample.')+' Constraint · '+s.bottleneck;
 return 'Choose one of the supported topics. No external AI service is connected.';
}
function Replay({history,selected,select,batch}:Pick<Props,'history'|'selected'|'select'|'batch'>){
 const [rows,load]=useState<Row[]>(history),[i,seek]=useState(Math.max(0,history.length-1)),[j,mark]=useState(0),[play,toggle]=useState(false);
 const [msg,info]=useState('');
 async function find(fields:FormData){
  const q=new URLSearchParams({run:String(fields.get('run')).trim(),faults:String(fields.has('faults')),limit:'500'});
  for(const k of ['start','end'])if(fields.get(k))q.set(k,String(new Date(String(fields.get(k))).getTime()/1000));
  try{
   const response=await apiFetch('/api/records?'+q,{cache:'no-store'});
   if(!response.ok)throw Error('Check time range and server version.');
   const data=await response.json();
   if(!data.length){info('No matches. Current recording retained.');return}
   toggle(false);load(data);seek(0);mark(0);info(data.length+' frames loaded (latest 500 maximum).');
  }catch(e){info(String(e))}
 }
 const r=rows[i],a=rows[j];
 useEffect(()=>{if(!play)return;if(i>=rows.length-1){toggle(false);return;}const timer=setTimeout(()=>seek(i+1),900);return()=>clearTimeout(timer)},[play,i,rows.length]);
 if(!r)return <p>Waiting for the first recorded sample.</p>;
 return <div className="eng"><section className="panel"><h3>Recorded simulation · {new Date(r.timestamp*1000).toLocaleString()}</h3>
 <form className="actions" onSubmit={e=>{e.preventDefault();void find(new FormData(e.currentTarget))}}>
 <label>From (local)<input type="datetime-local" name="start"/></label><label>Until<input type="datetime-local" name="end"/></label>
 <input name="run" aria-label="Run ID" placeholder={r.run_id||'Run ID'}/><label><input type="checkbox" name="faults"/> Faults only</label>
 <button>Search recordings</button><button type="button" onClick={()=>json(rows,'recording')}>Export window</button>
 {!remote&&<a href={backend+'/api/records/backup'}>Download all simulation records</a>}</form><p role="status">{msg}</p>
 <p>Playback uses one saved frame per 0.9 seconds. Branch starts a new inventory with these parameters. Live simulation continues separately.</p>
 <input type="range" aria-label="History frame" min={0} max={rows.length-1} value={i} onChange={e=>{toggle(false);seek(+e.target.value)}}/>
 <div className="actions"><button onClick={()=>{if(i===rows.length-1)seek(0);toggle(!play)}}>{play?'Pause replay':'Play recording'}</button><button onClick={()=>mark(i)}>Pin comparison</button><button onClick={()=>{toggle(false);load(history);seek(history.length-1);mark(0)}}>Refresh window</button><button onClick={()=>json(r,'snapshot')}>Save snapshot</button><button disabled={!r.parameters} onClick={()=>batch(r.parameters,1)}>Branch batch</button></div>
 <Data rows={['hydrogen_kg_h','power_kw','temperature_c','stored_kg','fault'].map(k=>({metric:k,pinned:a[k],selected:r[k],delta:typeof a[k]==='number'&&typeof r[k]==='number'?r[k]-a[k]:null}))}/></section>
 {r.parameters?<><Plant frame={r} alarmIds={r.alerts.map((v:Row)=>v.asset)} selected={selected} onSelect={select} connected running={play} fault={r.fault} replay/><Sensors s={r}/></>:<p>Legacy record · 3D and virtual sensor fields were not stored.</p>}</div>
}

function Calibration({p,set}:{p:Row;set:(p:Row)=>void}){
 const [fit,show]=useState<Row>(),[message,note]=useState('');
 const header='current_a,temperature_c,pressure_bar,cell_v,split';
 async function upload(file:File){
  note('Checking reference data…');show(undefined);
  try{
   if(file.size>300000)throw Error('Maximum 300 kB.');
   const [head,...lines]=(await file.text()).trim().split(/\r?\n/);
   if(head.trim()!==header)throw Error('Use the exact CSV header shown.');
   const rows=lines.map((line,i)=>{
    const cells=line.split(',').map(v=>v.trim());
    if(cells.length!==5||cells.some(v=>!v))throw Error('Check CSV row '+(i+2));
    return Object.fromEntries(header.split(',').map((k,j)=>[k,cells[j]]));
   });
   const response=await apiFetch('/api/research/calibrate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({parameters:p,rows})});
   const result=await response.json();
   if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'Check CSV units, splits and numerical limits.');
   show({...result,filename:file.name,parameters:p});note('Fit complete. No change to live simulation.');
  }catch(e){note(String(e))}
 }
 return <details className="panel"><summary>PEM calibration · fit area-specific resistance</summary>
 <p>Use independent train and test series. Provide 3 or more distinct training currents and at least 3 test points. Keep geometry, degradation and chemistry consistent with the draft below. Upload individual cell voltage, absolute pressure and stack current. All other coefficients stay fixed.</p>
 <code>{header}</code><p>Last column must be train or test. Numeric CSV only, up to 2,000 observations. Processed locally in memory.</p>
 <input aria-label="PEM reference CSV" type="file" accept=".csv" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=''}}/>
 <p role="status">{message}</p>{fit&&<><Readings row={fit} keys={['filename','train_count','test_count','asr_ohm_cm2']}/>
 <h4>Held-out voltage errors</h4><Data rows={fit.errors}/><Data rows={fit.rows}/>
 <button onClick={()=>json(fit,'pem-fit')}>Export fit and predictions</button><button onClick={()=>set({...p,asr_ohm_cm2:fit.asr_ohm_cm2})}>Copy candidate to draft</button></>}
 </details>
}
