export type AlarmTone='water'|'hydrogen'|'critical'|'general';
type Pulse=[delay:number,startHz:number,endHz:number,length:number];
const patterns:Record<AlarmTone,Pulse[]>={
 water:[[0,820,490,.31],[.4,820,490,.31]],
 hydrogen:[[0,690,1080,.15],[.22,690,1080,.15],[.44,690,1080,.15]],
 critical:[[0,1120,790,.18],[.22,790,1120,.18],[.44,1120,790,.18],[.66,790,1120,.18]],
 general:[[0,880,840,.21],[.28,680,640,.21]]
};
export function alarmQueue(items:{ack:boolean;asset:string;severity?:string}[]):AlarmTone[]{
 const pending=items.filter(i=>!i.ack);
 if(pending.some(i=>i.severity==='critical'))return ['critical'];
 return [...new Set(pending.map((i):AlarmTone=>i.asset==='TK-101'?'water':i.asset==='H2-101'?'hydrogen':'general'))];
}

// Use the audio clock for precise pulse spacing, including on slow 3D frames.
export function chime(ctx:AudioContext,tone:AlarmTone='general',volume=.6,offset=0){
 const start=ctx.currentTime+offset;
 const peak=Math.min(1,Math.max(0,volume))*(tone==='critical'?.19:.14);
 const voices=patterns[tone].map(([delay,hz,endHz,length])=>{
  const o=ctx.createOscillator(),gain=ctx.createGain(),t=start+delay;
  o.type=tone==='critical'||tone==='hydrogen'?'triangle':'sine';
  o.frequency.value=hz;
  o.frequency.setValueAtTime?.(hz,t);
  o.frequency.exponentialRampToValueAtTime?.(endHz,t+length);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(peak,t+.014);
  gain.gain.linearRampToValueAtTime(peak*.82,t+length-.045);
  gain.gain.linearRampToValueAtTime(0,t+length);
  o.connect(gain).connect(ctx.destination);
  o.onended=()=>{o.disconnect();gain.disconnect()};
  o.start(t);o.stop(t+length+.01);
  return {o,gain};
 });
 return ()=>{
  for(const {o,gain} of voices){
   const t=ctx.currentTime;
   gain.gain.cancelAndHoldAtTime?.(t);
   gain.gain.linearRampToValueAtTime(0,t+.014);
   o.stop(t+.018);
  }
 };
}

export function repeatAlarm(ctx:AudioContext,unavailable:()=>void,clock=window,tones:AlarmTone[]=['general'],volume=.6){
 let stops:Array<()=>void>=[];
 const play=()=>{
  if(ctx.state!=='running'){unavailable();return}
  stops=tones.map((tone,i)=>chime(ctx,tone,volume,i*.95));
 };
 play();
 const timer=clock.setInterval(play,tones.includes('critical')?2200:4200);
 return ()=>{clock.clearInterval(timer);stops.forEach(stop=>stop())};
}
