import {apiFetch} from './endpoint';
import {useEffect,useState} from 'react';
export type SensorEvent={id:number;tag:string;asset:string;origin:string;message:string;opened:number;cleared:number|null;acknowledged:number|null};
type Channel={timestamp:number|null;minimum:number;maximum:number;stale_after_s:number;monitored?:boolean;alarm_high?:number;alarm_low?:number;id:string;label:string;asset_id:string;quality:string;value:number|null;unit:string;origin:string|null;age_s:number|null;source:string|null};
export function useBridge(){
 const [session,setSession]=useState(''),[events,setEvents]=useState<SensorEvent[]>([]);
 const [channels,setChannels]=useState<Channel[]>([]);
 const [info,setInfo]=useState('Checking bridge…'),[error,setError]=useState(''),[enabled,setEnabled]=useState(false);
 useEffect(()=>{
  apiFetch('/api/integration/status').then(async r=>{
   if(!r.ok)throw Error('Bridge unavailable. Restart the updated server.');
   const data=await r.json();setEnabled(data.enabled);
   setInfo(data.configured_tags+' mapped tags · '+(data.enabled?'Authentication required':'Locked · configure VOLTERA_INGEST_TOKEN and restart'));
  }).catch(e=>setError(e.message));
 },[]);
 useEffect(()=>{
  if(!session){setChannels([]);setEvents([]);return;}
  let closed=false,timer:number;
  const poll=async()=>{
   try{
    const r=await apiFetch('/api/integration/snapshot',{headers:{'X-Ingest-Token':session},cache:'no-store',signal:AbortSignal.timeout(4500)});
    const data=await r.json();
    if(closed)return;
    if(!r.ok){setSession('');throw Error(data.detail||'Authentication failed');}
    setEvents(data.events||[]);setChannels(data.channels);setError('');setInfo('Read-only · checked '+new Date(data.checked_at*1000).toLocaleTimeString());
   }catch(e){if(!closed){setChannels([]);setError(String(e));setInfo('No current readings');}}
   if(!closed)timer=window.setTimeout(poll,1000);
  };
  void poll();return()=>{closed=true;clearTimeout(timer);};
 },[session]);
 async function acknowledge(id:number){
  try{
   const r=await apiFetch('/api/integration/events/'+id+'/ack',{method:'POST',headers:{'X-Ingest-Token':session}});
   if(!r.ok)throw Error('Acknowledgement failed');
   setEvents(old=>old.map(e=>e.id===id?{...e,acknowledged:Date.now()/1000}:e));
  }catch(e){setError(String(e));}
 }
 return {session,setSession,events,channels,info,setInfo,error,enabled,acknowledge};
}
export default function SensorBridge({frame,bridge,selected,onSelect}:{frame:Record<string,any>;bridge:ReturnType<typeof useBridge>;selected?:string;onSelect:(id:string)=>void}){
 const {session,setSession,channels,info,setInfo,error,enabled}=bridge;
 const [token,setToken]=useState('');
 function residual(c:Channel){
  const m=frame.sensors?.find((v:any)=>v.tag===c.id&&v.asset===c.asset_id&&v.unit===c.unit);
  const value=m&&frame[m.metric];
  if(!c.timestamp||c.value===null||c.quality!=='good'||!Number.isFinite(value)||Math.abs(c.timestamp-frame.timestamp)>3)return '—';
  return +(c.value-value).toPrecision(5)+' '+c.unit;
 }
 const shown=channels.filter(c=>!selected||selected===c.asset_id);
 return <section className="panel bridge"><div className="panel-heading"><div><span className="eyebrow">EXTERNAL DATA · READ ONLY</span><h3>{selected?'Sensor links · '+selected:'Sensor connections'}</h3><p>{info}</p></div>
 {session&&<button onClick={()=>{setSession('');setInfo('Disconnected');}}>Disconnect</button>}</div>
 {error&&<p role="alert" className="message error">{error}</p>}
 {!session&&enabled&&<form className="actions" onSubmit={e=>{e.preventDefault();setSession(token);setToken('');}}><input required type="password" autoComplete="off" placeholder="Local bridge token" aria-label="Local bridge token" value={token} onChange={e=>setToken(e.target.value)}/><button>Read sensors</button></form>}
 {session&&<><p>Device calibration unverified. Test samples are marked commissioning. Δ shows external minus simulated truth for matching tags, assets and units within 3 s of wall time. Independent simulation clocks may differ.</p>
 {!!shown.length&&<LimitEditor key={selected||"all"} rows={shown} session={session}/>}
 {!shown.length?<p>No readings mapped to this selection.</p>:<div className="table-wrap"><table><thead><tr>{['Asset','Tag','Signal','Reading','Δ vs model','Quality','Alarm limits','Age','Origin','Source'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{shown.map(c=><tr key={c.id}><td><button onClick={()=>onSelect(c.asset_id)}>{c.asset_id}</button></td><td>{c.id}</td><td>{c.label}</td><td>{c.value===null?'—':c.value.toLocaleString(undefined,{maximumSignificantDigits:6})+' '+c.unit}</td><td>{residual(c)}</td><td style={{color:c.value===null?'#efb077':'#78e0b0'}}>{c.quality}</td><td>{c.monitored?[(c.alarm_low??"—"),(c.alarm_high??"—")].join(" / "):"Off"}</td><td>{c.age_s===null?'—':Math.floor(c.age_s)+' s'}</td><td>{c.origin||'—'}</td><td>{c.source||'—'}</td></tr>)}</tbody></table></div>}</>}
 </section>;
}

function LimitEditor({rows,session}:{rows:Channel[];session:string}){
 const [id,choose]=useState(rows[0].id),[message,setMessage]=useState('');
 const tag=rows.find(c=>c.id===id)||rows[0];
 async function save(form:HTMLFormElement){
  const fields=new FormData(form);
  const number=(key:string)=>fields.get(key)===''?null:Number(fields.get(key));
  setMessage('Saving...');
  try{
   const response=await apiFetch('/api/integration/tags/'+tag.id+'/limits',{
    method:'PUT',headers:{'Content-Type':'application/json','X-Ingest-Token':session},
    body:JSON.stringify({monitored:fields.has('monitor'),alarm_low:number('low'),alarm_high:number('high'),stale_after_s:number('age')})
   });
   const result=await response.json();
   setMessage(response.ok?'Saved settings for '+tag.id:typeof result.detail==='string'?result.detail:'Invalid settings');
  }catch{setMessage('Could not save. Check bridge connection.');}
 }
 return <details className="limit-editor"><summary>Configure sensor alarms</summary>
 <p>Use reviewed instrument limits. Blank limits disable that direction. Monitoring also checks missing, stale and invalid data. Changes apply to the shared local dashboard.</p>
 <form key={tag.id} onSubmit={e=>{e.preventDefault();void save(e.currentTarget);}}>
 <label>Tag<select value={tag.id} onChange={e=>{choose(e.target.value);setMessage('');}}>{rows.map(c=><option key={c.id} value={c.id}>{c.id} / {c.unit}</option>)}</select></label>
 <label>Monitor<input name="monitor" type="checkbox" defaultChecked={tag.monitored}/></label>
 <label>Low<input type="number" name="low" step="any" min={tag.minimum} max={tag.maximum} defaultValue={tag.alarm_low??''}/></label>
 <label>High<input type="number" name="high" step="any" min={tag.minimum} max={tag.maximum} defaultValue={tag.alarm_high??''}/></label>
 <label>Stale after (s)<input type="number" name="age" step="any" min={2} max={3600} required defaultValue={tag.stale_after_s}/></label>
 <button>Save limits</button>
 </form><span role="status">{message}</span></details>;
}
