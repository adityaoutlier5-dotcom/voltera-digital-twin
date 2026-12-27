import {useEffect,useRef,useState} from 'react';
import {Headphones,Pause,Play,Volume2,VolumeX} from 'lucide-react';
import type {Frame} from './BatchBar';
import {assets,type Asset} from './plantCatalog';
import {createPlantMixer,plantLevels,createDevicePlayer,deviceLevel,voices} from './deviceSound';
import './deviceAudio.css';

import type {AlarmTone} from './sound';
export type AudioControls={alarmVolume:number;setAlarmVolume:(value:number)=>void;previewAlarm:(tone:AlarmTone)=>void;whole:boolean;setWhole:(value:boolean)=>void;busy:boolean;startWhole:()=>Promise<void>;pause:()=>Promise<void>;context:AudioContext|null;toggle:()=>Promise<void>;ringing:boolean;audioError:boolean};

export default function DeviceAudio({asset,frame,running,audio,connected,showPlant}:{connected:boolean;showPlant:()=>void;asset:Asset;frame:Frame;running:boolean;audio:AudioControls}){
 const {whole,setWhole}=audio;
 const id=asset.id;
 const [name,texture]=voices[id];
 const [volume,setVolume]=useState(.45);
 const [muted,setMuted]=useState(false);
 const [hidden,setHidden]=useState(document.hidden);
 const [preview,setPreview]=useState('');
 const player=useRef<ReturnType<typeof createDevicePlayer>|null>(null);
 const ctx=audio.context;
 const enabled=!!ctx&&!muted;
 const testing=preview===id&&enabled&&!hidden;
 const level=testing?1:running?deviceLevel(id,frame):0;
 const active=!whole&&enabled&&!hidden&&level>0;
 const mixing=whole&&enabled&&running&&!hidden;
 const mixer=useRef<ReturnType<typeof createPlantMixer>|null>(null);
 const levels=whole?plantLevels(frame):[];
 useEffect(()=>{
  if(!mixing||!ctx)return;
  const live=createPlantMixer(ctx,assets);
  mixer.current=live;
  return ()=>{live.stop();mixer.current=null};
 },[ctx,mixing]);
 useEffect(()=>{mixer.current?.update(levels,volume,audio.ringing)},[levels,volume,audio.ringing]);
 const cue=texture==='click';
 const [sample,setSample]=useState(0);
 const trigger=cue?sample:testing;
 const change=id==='FV-101'?frame.valve_pct:0;
 useEffect(()=>{
  const visibility=()=>setHidden(document.hidden);
  document.addEventListener('visibilitychange',visibility);
  return ()=>document.removeEventListener('visibilitychange',visibility);
 },[]);
 useEffect(()=>{setPreview('')},[id,hidden,running,enabled,whole]);
 useEffect(()=>{
  if(!testing)return;
  const timer=window.setTimeout(()=>setPreview(''),cue?650:2400);
  return ()=>window.clearTimeout(timer);
 },[testing,cue]);
 useEffect(()=>{
  if(!active||!ctx)return;
  const current=createDevicePlayer(ctx,id);
  player.current=current;
  return ()=>{current.stop();player.current=null};
 },[ctx,id,active,change,trigger]);
 useEffect(()=>{
  player.current?.update(level,volume,audio.ringing);
 },[ctx,id,active,level,volume,audio.ringing,change,testing,trigger]);
 const fullRun=whole&&running&&!['standby','stopping','stopped'].includes(String(frame.phase));
 const status=!connected?'Offline':audio.audioError?'Check audio':!enabled||!volume?'Muted':testing?'Preview':!running?'Paused':audio.ringing?'Alarm priority':whole?levels.length+' sounds active':!active?'Idle':cue?'Selection cue':'Following load';
 return <section className="device-audio" aria-label="Simulated equipment sound">
  <button className="plant-start" disabled={!connected||audio.busy} onClick={()=>{
   if(fullRun){void audio.pause();return}
   setMuted(false);if(!volume)setVolume(.45);showPlant();void audio.startWhole();
  }} title="Run the current simulation with all active equipment sounds. Keeps existing inventory.">
   {fullRun?<><Pause size={16}/>Pause plant</>:<><Play size={16}/>Start whole plant</>}
  </button>
  <Headphones size={19}/>
  <div><small>{whole?'ALL SYSTEMS':id} · SIMULATED AUDIO</small><strong>{whole?'Plant mix':name} · {status}</strong></div>
  <button aria-pressed={enabled} onClick={()=>{
   if(!ctx){setMuted(false);void audio.toggle()}else setMuted(v=>!v);
  }} title={ctx?'Toggle machine audio only. Alarm settings stay unchanged.':'Enable machine audio and alarm chimes'}>
   {enabled?<Volume2 size={15}/>:<VolumeX size={15}/>}{enabled?'Mute':ctx?'Unmute':'Enable audio'}
  </button>
  <input type="range" min="0" max="100" value={Math.round(volume*100)}
   aria-label="Device volume" title={'Device volume '+Math.round(volume*100)+'%'}
   onChange={e=>setVolume(+e.target.value/100)}/>
  {whole?<button onClick={()=>setWhole(false)}>Solo {id}</button>:<button disabled={!enabled||!volume} onClick={()=>{if(testing&&cue)player.current?.stop();if(!testing)setSample(n=>n+1);setPreview(testing?'':id)}}
   title="Play a short simulated sample without changing the plant"><Play size={14}/>{testing?'End preview':'Preview'}</button>}
 </section>;
}
