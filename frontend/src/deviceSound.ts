type Frame=Record<string,number>;
type Texture='motor'|'piston'|'fan'|'water'|'bubbles'|'air'|'electric'|'click';
// Texture, pulse rate, body frequency, noise band, model signal, reference level.
type Voice=[string,Texture,number,number,number,string,number];
export const voices:Record<string,Voice>={
 'WT-101':['Filter wash','water',5,164,1550,'inlet_kg_h',100],
 'TK-101':['Tank splash','water',2.5,105,830,'water_net_kg_h',75],
 'P-101':['Feed motor','motor',24,96,930,'pump_flow_kg_h',55],
 'EL-101':['Electrolysis bubbles','bubbles',38,120,1750,'current_a',270],
 'HX-101':['Tube circulation','water',8,186,670,'cooling_l_min',28],
 'GS-101':['Gas separation','bubbles',17,182,2680,'hydrogen_kg_h',.6],
 'PU-101':['Dryer airflow','air',1,325,3300,'hydrogen_kg_h',.6],
 'C-101':['Compressor stroke','piston',7,63,580,'hydrogen_kg_h',.6],
 'H2-101':['Gas transfer','air',.5,142,1440,'hydrogen_kg_h',.6],
 'CL-101':['Twin fans','fan',16,80,475,'cooling_l_min',25],
 'PS-101':['Rectifier hum','electric',50,100,590,'stack_power_kw',30],
 'O2-101':['Oxygen separation','bubbles',11,124,1050,'oxygen_kg_h',4],
 'VS-101':['Outlet airflow','air',2,263,2360,'oxygen_kg_h',4],
 'FV-101':['Valve travel','click',14,191,1260,'valve_pct',100],
 'FT-101':['Flow rotor','motor',13,156,1840,'water_kg_h',6],
 'PT-101':['Pressure readout','click',4,442,1630,'pressure_bar',30],
 'GD-101':['Detector readout','click',6,291,2350,'hydrogen_concentration_pct',1],
 'P-102':['Coolant motor','motor',29,116,1240,'cooling_l_min',24],
 'PV-101':['Solar output cue','click',3,534,2880,'pv_output_kw',12],
 'WG-101':['Blade sweep','fan',1.5,47,280,'wind_output_kw',5],
 'BAT-101':['Power converter','electric',60,180,960,'battery_kw',4],
 'P-103':['Return motor','motor',19,76,775,'return_kg_h',52],
 'FL-101':['Cartridge flow','water',4,135,2240,'return_kg_h',52],
 'EC-101':['Conductivity readout','click',5,375,1950,'outlet_us_cm',10],
};

export function deviceLevel(id:string,f:Frame){
 const voice=voices[id];
 if(!voice||id==='EC-101'&&f.conductivity_online===0)return 0;
 const value=(key:string)=>Number.isFinite(f[key])?Math.abs(f[key]):0;
 if(voice[1]==='click')return 1;
 const load=id==='TK-101'?value('inlet_kg_h')+value('water_kg_h'):
  id==='H2-101'?value('hydrogen_kg_h')+value('delivery_kg_h'):value(voice[5]);
 return Math.min(1,Math.sqrt(load/voice[6]));
}

// Seeded noise, mechanical harmonics and shaped transients. Frequencies are
// illustrative. These signals do not estimate real sound pressure or RPM.
export function renderDevice(id:string,rate=24000){
 const [,texture,pulses,body,band]=voices[id];
 const seconds=texture==='click'?(id==='FV-101'?.55:.36):4;
 const out=new Float32Array(Math.round(seconds*rate));
 let seed=band*113+body,lo=0,hi=0,drift=0,ring=0,bubble=0,phase=0,peak=0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*2-1;
 const tau=2*Math.PI;
 const a=1-Math.exp(-tau*band/rate),b=1-Math.exp(-tau*band*.25/rate);
 for(let i=0;i<out.length;i++){
  const t=i/rate,x=t*tau,n=random();
  lo+=a*(n-lo);hi+=b*(n-hi);drift+=.001*(n-drift);
  const noise=lo-hi,cycle=t*pulses%1;
  const hum=Math.sin(body*x+.08*Math.sin(2*x))+.32*Math.sin(2*body*x);
  const pulse=Math.cos(pulses*x);
  let v=0;
  switch(texture){
   case 'motor':v=.19*hum+(.48+.17*pulse)*noise+.059*Math.sin(5*body*x);break;
   case 'electric':v=.14*hum+.064*Math.sin(4*body*x)+.06*Math.sin(pulses*x)+.16*noise;break;
   case 'fan':v=(.83+.35*pulse+.11*Math.sin(3*x))*noise+.056*hum;break;
   case 'air':v=noise*(.78+.13*pulse+drift*2);break;
   case 'water':case 'bubbles':{
    if(random()<2*pulses/rate-1){bubble=band*(.42+.26*random());ring=1;phase=0}
    phase+=tau*bubble*(1.28-.28*ring)/rate;
    ring*=.998;
    const pop=ring*Math.sin(phase)*(1-ring);
    v=texture==='water'?noise*(.62+drift*3)+pop*.39:noise*.19+pop+.024*hum;
    break;
   }
   case 'piston':v=.14*hum+Math.exp(-cycle*9)*(.48*Math.sin(body*x)+noise*.85)+.21*noise;break;
   case 'click':v=(noise+.34*hum)*Math.exp(-cycle*145/pulses);break;
  }
  out[i]=v;peak=Math.max(peak,Math.abs(v));
 }
 // Blend the end into the opening segment so the loop crosses smoothly.
 const overlap=texture==='click'?0:Math.floor(rate*.04);
 for(let i=0;i<overlap;i++){
  const j=out.length-overlap+i;
  out[j]+=(out[i]-out[j])*i/overlap;
 }
 for(let i=0;i<out.length;i++){
  const fade=overlap?1:Math.min(1,i/12,(out.length-1-i)/180);
  const limit=texture==='electric'?.43:texture==='piston'?.78:.68;
  out[i]*=limit*fade/Math.max(.01,peak);
 }
 return out.slice(overlap);
}

const cache=new Map<string,AudioBuffer>();
export function createDevicePlayer(ctx:AudioContext,id:string,pan=0){
 const source=ctx.createBufferSource(),gain=ctx.createGain();
 let buffer=cache.get(id);
 if(!buffer){
  const samples=renderDevice(id);
  buffer=ctx.createBuffer(1,samples.length,24000);
  buffer.getChannelData(0).set(samples);
  cache.set(id,buffer);
 }
 source.buffer=buffer;
 source.loop=voices[id][1]!=='click';
 gain.gain.value=0;
 const panner=pan&&ctx.createStereoPanner?ctx.createStereoPanner():null;
 source.connect(gain);
 if(panner){
  panner.pan.value=pan;
  gain.connect(panner).connect(ctx.destination);
 }else gain.connect(ctx.destination);
 source.onended=()=>{source.disconnect();gain.disconnect();panner?.disconnect()};
 let started=false;
 return {
  update(level:number,volume:number,duck:boolean){
   const now=ctx.currentTime;
   const rate=.72+level*.46;
   if(!started)source.playbackRate.value=rate;
   else source.playbackRate.setTargetAtTime(rate,now,.12);
   gain.gain.setTargetAtTime(level*volume*(duck?.045:.38),now,source.loop?.045:.002);
   if(!started){source.start();started=true}
  },
  stop(){
   gain.gain.setTargetAtTime(0,ctx.currentTime,.009);
   source.stop(ctx.currentTime+.06);
  }
 };
}

// Continuous machinery follows the simulated load. Readout cues stay in solo mode.
export function plantLevels(frame:Frame){
 return Object.keys(voices).filter(id=>voices[id][1]!=='click')
  .map(id=>({id,level:deviceLevel(id,frame)})).filter(v=>v.level>0);
}

export function createPlantMixer(ctx:AudioContext,assets:ReadonlyArray<{id:string;pos:number[]}>){
 const pan=new Map(assets.map(asset=>[asset.id,Math.max(-.8,Math.min(.8,asset.pos[0]/10))]));
 const players=new Map<string,ReturnType<typeof createDevicePlayer>>();
 return {
  update(levels:ReturnType<typeof plantLevels>,volume:number,duck:boolean){
   const active=new Set(levels.map(v=>v.id));
   for(const [id,voice] of players){
    if(!active.has(id)){voice.stop();players.delete(id)}
   }
   // Limit the combined output even when several pumps accelerate together.
   const trim=volume/Math.max(1,Math.sqrt(levels.length)*1.3);
   for(const {id,level} of levels){
    let voice=players.get(id);
    if(!voice){
     voice=createDevicePlayer(ctx,id,pan.get(id));
     players.set(id,voice);
    }
    voice.update(level,trim,duck);
   }
  },
  stop(){players.forEach(player=>player.stop());players.clear()}
 };
}
