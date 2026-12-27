import {alarmQueue,chime,repeatAlarm,type AlarmTone} from './sound';
import {useEffect,useRef,useState} from 'react';
import {BellRing,Volume2,VolumeX} from 'lucide-react';
import type {useBridge} from './SensorBridge';
import {assets} from './plantCatalog';

type Alert={severity?:string;asset:string;message:string;code?:string};
type Item=Alert & {key:string;source:string;ack:boolean;ended:boolean;eventId?:number};
export function useAlarms(alerts:Alert[],bridge:ReturnType<typeof useBridge>,connection:string,referenceHot:boolean){
 const [silenced,setSilenced]=useState<string[]>([]);
 const [audio,setAudio]=useState(false),[audioError,setAudioError]=useState(false);
 const [alarmVolume,setAlarmVolume]=useState(.6);
 const previewStop=useRef<(()=>void)|null>(null);
 const context=useRef<AudioContext|null>(null);
 const items:Item[]=bridge.events.filter(e=>!e.cleared||!e.acknowledged).map(e=>({
  key:'external-'+e.id,eventId:e.id,asset:e.asset,message:e.tag+' · '+e.message,
  source:e.origin.toUpperCase(),ack:!!e.acknowledged,ended:!!e.cleared
 }));
 function add(key:string,source:string,a:Alert){
  items.push({...a,key,source,ack:silenced.includes(key),ended:false});
 }
 if(referenceHot)add('reference','NORCE REPLAY',{asset:'EL-101',message:'Temperature above test 4 operating sample P95. Historical replay only.'});
 if(bridge.error&&(bridge.session||bridge.info==='No current readings'))add('bridge','BRIDGE',{asset:'',message:'External readings unavailable. Last status unverified.'});
 if(['STALE STREAM','DISCONNECTED'].includes(connection))add('stream','SIMULATION',{asset:'',message:connection});
 alerts.forEach(a=>add(a.code||a.message,'SIMULATION',a));
 const signature=JSON.stringify(items.map(a=>a.key));
 useEffect(()=>{setSilenced(old=>old.filter(key=>items.some(i=>i.key===key)));},[signature]);
 const tones=alarmQueue(items);
 const ringing=items.filter(i=>!i.ack).map(i=>i.key).join('|');
 useEffect(()=>{
  if(audio&&!ringing)return;
  previewStop.current?.();
  previewStop.current=null;
  if(!audio||!ringing||!context.current)return;
  return repeatAlarm(context.current,()=>setAudioError(true),window,tones,alarmVolume);
 },[audio,ringing,alarmVolume]);
 useEffect(()=>()=>{void context.current?.close();context.current=null;},[]);
 async function toggle(){
  if(audio){setAudio(false);setAudioError(false);return;}
  try{
   const ctx=context.current??=new AudioContext();
   await ctx.resume();
   if(ctx.state!=='running')throw Error();
   if(!ringing)previewStop.current=chime(ctx,"general",alarmVolume);
   setAudio(true);setAudioError(false);
  }catch{setAudioError(true);}
 }
 function ack(item:Item){
  if(item.eventId)void bridge.acknowledge(item.eventId);
  else setSilenced(old=>[...old,item.key]);
 }
 function previewAlarm(tone:AlarmTone){
  if(!audio||!context.current||ringing)return;
  previewStop.current?.();
  previewStop.current=chime(context.current,tone,alarmVolume);
 }
 return {items,audio,toggle,ack,audioError,deviceAudio:{alarmVolume,setAlarmVolume,previewAlarm,context:audio?context.current:null,toggle,ringing:!!ringing,audioError},assets:items.filter(a=>!a.ended&&a.asset).map(a=>a.asset)};
}
type Monitor=ReturnType<typeof useAlarms>;
export function SoundButton({monitor:m}:{monitor:Monitor}){
 return <button className="sound-switch" aria-pressed={m.audio} onClick={()=>void m.toggle()} title="Toggle alarm chimes and selected equipment sound">
 {m.audio?<Volume2 size={16}/>:<VolumeX size={16}/>}{m.audioError?'Check audio':m.audio?'Sound on':'Enable sound'}</button>;
}
export function AlarmBanner({monitor:m,inspect}:{monitor:Monitor;inspect:(id:string)=>void}){
 if(!m.items.length)return null;
 return <div className="alarm-tray" role="alert">{m.items.map(a=><div className={'alarm-line'+(a.ended?' ended':'')} key={a.key}>
 <BellRing size={18}/><div><strong>{a.source} · {a.ended?'ENDED / REVIEW':a.ack?'ACTIVE · ACKNOWLEDGED':a.severity==='critical'?'CRITICAL':'ALERT'} {a.asset}</strong><span>{a.message}</span></div>
 {a.asset&&<button onClick={()=>inspect(a.asset)}>Locate</button>}
 {!a.ack&&<button onClick={()=>m.ack(a)}>Acknowledge</button>}
 </div>)}</div>;
}
export function AlarmTests({run,selected}:{run:(fault:string,id?:string)=>void;selected:string}){
 const [id,setId]=useState(selected);
 return <section className="panel alarm-tests"><h3>Alarm drill · simulation only</h3>
 <p>Enable sound first. Tests change the simulated signal or fault flag. Equipment remains read-only.</p>
 <div className="actions">
 <button onClick={()=>run('temperature')}>High temperature</button>
 <button onClick={()=>run('production')}>High H₂ output</button>
 <button onClick={()=>run('compressor')}>High vibration</button>
 <button onClick={()=>run('leak')}>Detector excursion</button>
 <select aria-label="Equipment to test" value={id} onChange={e=>setId(e.target.value)}>{assets.map(a=><option key={a.id} value={a.id}>{a.id} · {a.name}</option>)}</select>
 <button onClick={()=>run('equipment',id)}>Test equipment fault</button>
 <button onClick={()=>run('none')}>Clear demo faults</button>
 </div></section>;
}
