export function chime(ctx:AudioContext){
 for(const delay of [0,.28]){
  const o=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+delay;
  o.frequency.value=delay?680:880;
  gain.gain.setValueAtTime(0,start);
  gain.gain.linearRampToValueAtTime(.07,start+.025);
  gain.gain.linearRampToValueAtTime(0,start+.21);
  o.connect(gain).connect(ctx.destination);
  o.start(start);o.stop(start+.22);
 }
}

export function repeatAlarm(ctx:AudioContext,unavailable:()=>void,clock=window){
 const play=()=>{if(ctx.state==='running')chime(ctx);else unavailable();};
 play();
 const timer=clock.setInterval(play,4200);
 return ()=>clock.clearInterval(timer);
}
