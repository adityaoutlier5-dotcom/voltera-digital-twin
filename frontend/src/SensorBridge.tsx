import {useEffect,useState} from 'react';
type Channel={id:string;label:string;asset_id:string;quality:string;value:number|null;unit:string;origin:string|null;age_s:number|null;source:string|null};
export default function SensorBridge({selected,onSelect,session,setSession}:{session:string;setSession:(s:string)=>void;selected?:string;onSelect:(id:string)=>void}){
 const [token,setToken]=useState(''),[channels,setChannels]=useState<Channel[]>([]);
 const [info,setInfo]=useState('Checking bridge…'),[error,setError]=useState(''),[enabled,setEnabled]=useState(false);
 useEffect(()=>{
  fetch('/api/integration/status').then(async r=>{
   if(!r.ok)throw Error('Bridge unavailable. Restart the updated server.');
   const data=await r.json();setEnabled(data.enabled);
   setInfo(data.configured_tags+' mapped tags · '+(data.enabled?'Authentication required':'Locked · configure VOLTERA_INGEST_TOKEN and restart'));
  }).catch(e=>setError(e.message));
 },[]);
 useEffect(()=>{
  if(!session)return;
  let closed=false,timer:number;
  const poll=async()=>{
   try{
    const r=await fetch('/api/integration/snapshot',{headers:{'X-Ingest-Token':session},cache:'no-store',signal:AbortSignal.timeout(4500)});
    const data=await r.json();
    if(closed)return;
    if(!r.ok){setSession('');throw Error(data.detail||'Authentication failed');}
    setChannels(data.channels);setError('');setInfo('Read-only · checked '+new Date(data.checked_at*1000).toLocaleTimeString());
   }catch(e){if(!closed){setChannels([]);setError(String(e));setInfo('No current readings');}}
   if(!closed)timer=window.setTimeout(poll,2000);
  };
  void poll();return()=>{closed=true;clearTimeout(timer);};
 },[session]);
 const shown=channels.filter(c=>!selected||selected===c.asset_id);
 return <section className="panel bridge"><div className="panel-heading"><div><span className="eyebrow">EXTERNAL DATA · READ ONLY</span><h3>{selected?'Sensor links · '+selected:'Sensor connections'}</h3><p>{info}</p></div>
 {session&&<button onClick={()=>{setSession('');setChannels([]);setInfo('Disconnected');}}>Disconnect</button>}</div>
 {error&&<p role="alert" className="message error">{error}</p>}
 {!session&&enabled&&<form className="actions" onSubmit={e=>{e.preventDefault();setSession(token);setToken('');}}><input required type="password" autoComplete="off" placeholder="Local bridge token" aria-label="Local bridge token" value={token} onChange={e=>setToken(e.target.value)}/><button>Read sensors</button></form>}
 {session&&<><p>Device calibration unverified. Test samples are marked commissioning. Simulation runs separately.</p>
 {!shown.length?<p>No readings mapped to this selection.</p>:<div className="table-wrap"><table><thead><tr>{['Asset','Tag','Signal','Reading','Quality','Age','Origin','Source'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{shown.map(c=><tr key={c.id}><td><button onClick={()=>onSelect(c.asset_id)}>{c.asset_id}</button></td><td>{c.id}</td><td>{c.label}</td><td>{c.value===null?'—':c.value.toLocaleString(undefined,{maximumSignificantDigits:6})+' '+c.unit}</td><td style={{color:c.value===null?'#efb077':'#78e0b0'}}>{c.quality}</td><td>{c.age_s===null?'—':Math.floor(c.age_s)+' s'}</td><td>{c.origin||'—'}</td><td>{c.source||'—'}</td></tr>)}</tbody></table></div>}</>}
 </section>;
}
