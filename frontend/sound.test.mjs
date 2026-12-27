import {test} from 'node:test';
import assert from 'node:assert/strict';
import {repeatAlarm} from './src/sound.ts';

test('two notes, repeat every 4.2 s, cleanup on mute or acknowledgement',()=>{
 const notes=[];
 const ctx={state:'running',currentTime:5,destination:{},
  createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}},
  createOscillator(){return {frequency:{value:0},connect(gain){return gain},
    start(t){notes.push([this.frequency.value,t])},stop(t){notes.at(-1).push(t)}}}};
 let pending;
 const clock={setInterval(fn,ms){assert.equal(ms,4200);pending=fn;return 42},
  clearInterval(id){assert.equal(id,42);pending=null}};
 const stop=repeatAlarm(ctx,()=>assert.fail('audio unavailable'),clock);
 assert.deepEqual(notes.map(n=>n[0]),[880,680]);
 assert.ok(notes[1][1]>notes[0][2]);
 pending();
 assert.equal(notes.length,4);
 stop();
 assert.equal(pending,null);
});
test('suspended audio context signals unavailable output',()=>{
 let blocked=false;
 const stop=repeatAlarm({state:'suspended'},()=>blocked=true,{setInterval(){},clearInterval(){}});
 assert.ok(blocked);
 stop();
});

import {assets} from './src/plantCatalog.ts';
import {voices,renderDevice,createDevicePlayer,deviceLevel} from './src/deviceSound.ts';

test('every catalog device has a distinct bounded audio signal',()=>{
 const signatures=new Set();
 assert.equal(Object.keys(voices).length,assets.length);
 for(const {id} of assets){
  const data=renderDevice(id);
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<.8),id);
  assert.ok(data.some(x=>Math.abs(x)>.1),id);
  signatures.add(data.slice(0,64).join(','));
  if(voices[id][1]!=='click')assert.equal(deviceLevel(id,{}),0,id);
 }
 assert.equal(signatures.size,24);
});
test('water recovery, cooling, battery and storage respond to independent signals',()=>{
 assert.ok(deviceLevel('P-103',{return_kg_h:1})<deviceLevel('P-103',{return_kg_h:50}));
 assert.equal(deviceLevel('P-102',{cooling_l_min:0,return_kg_h:50}),0);
 assert.equal(deviceLevel('BAT-101',{battery_kw:-4}),1);
 assert.equal(deviceLevel('EC-101',{conductivity_online:0}),0);
 assert.ok(deviceLevel('H2-101',{hydrogen_kg_h:0,delivery_kg_h:.2})>0);
 assert.equal(deviceLevel('EL-101',{current_a:NaN}),0);
});
test('one voice tracks load, ducks under alarms and releases nodes on stop',()=>{
 let starts=0,disconnected=0;
 const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
 const source={playbackRate:param(),connect(g){return g},start(){starts++},stop(){this.onended()},disconnect(){disconnected++}};
 const gain={gain:param(),connect(){},disconnect(){disconnected++}};
 const ctx={createBufferSource:()=>source,createGain:()=>gain,currentTime:1,
  createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)})};
 const voice=createDevicePlayer(ctx,'P-101');
 voice.update(.4,1,false);
 const low=source.playbackRate.value;
 voice.update(1,1,false);
 const full=gain.gain.value;
 assert.ok(source.loop&&source.playbackRate.value>low);
 voice.update(1,1,true);
 assert.ok(gain.gain.value<full/5);
 voice.update(1,0,false);
 assert.equal(gain.gain.value,0);
 assert.equal(starts,1);
 voice.stop();
 assert.equal(disconnected,2);
 const click=createDevicePlayer(ctx,'PT-101');
 click.update(1,.5,false);
 assert.equal(source.loop,false);
 click.stop();
});

import {plantLevels,createPlantMixer} from './src/deviceSound.ts';
test('plant mix follows active loads, keeps steady voices and releases every source',()=>{
 const started=[],stopped=[],pans=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
 const ctx={currentTime:0,createBufferSource(){return {
  playbackRate:param(),connect(){},disconnect(){},
  start(){started.push(this)},stop(){stopped.push(this);this.onended()}
 }},createGain(){return {gain:param(),connect(p){return p},disconnect(){}}},
 createStereoPanner(){const pan=param();pans.push(pan);return {pan,connect(){},disconnect(){}}},
 createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})};
 assert.deepEqual(plantLevels({}),[]);
 const frame={pump_flow_kg_h:24,wind_output_kw:2,current_a:180,valve_pct:50,pressure_bar:12};
 const mix=createPlantMixer(ctx,assets);
 const levels=plantLevels(frame);
 assert.deepEqual(levels.map(v=>v.id).sort(),['EL-101','P-101','WG-101']);
 mix.update(levels,.4,false);
 assert.equal(started.length,3);
 assert.ok(pans.some(p=>p.value<0)&&pans.some(p=>p.value>0));
 mix.update(plantLevels({...frame,current_a:0}),.3,true);
 assert.equal(stopped.length,1);
 assert.equal(started.length,3);
 mix.stop();
 assert.equal(new Set(stopped).size,3);
});

import {alarmQueue} from './src/sound.ts';
test('reserve tones play separately, critical takes priority until acknowledged',()=>{
 const alarms=['TK-101','H2-101','TK-101'].map(asset=>({asset,ack:false}));
 assert.deepEqual(alarmQueue(alarms),['water','hydrogen']);
 alarms[2].severity='critical';
 assert.deepEqual(alarmQueue(alarms),['critical']);
 alarms[2].ack=true;
 assert.deepEqual(alarmQueue(alarms),['water','hydrogen']);
 const starts=[],stops=[];
 const ctx={state:'running',currentTime:0,destination:{},
  createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}},
  createOscillator(){return {frequency:{},connect(g){return g},start(t){starts.push(t)},stop(t){stops.push(t)}}}};
 const clock={setInterval(fn,ms){this.delay=ms},clearInterval(){}};
 const stop=repeatAlarm(ctx,assert.fail,clock,alarmQueue(alarms));
 assert.equal(starts.length,5);
 assert.ok(starts[2]>stops[1]);
 stop();
 assert.ok(stops.slice(-5).every(t=>t<.02));
 repeatAlarm(ctx,assert.fail,clock,['critical'])();
 assert.equal(clock.delay,2200);
 assert.equal(starts.length,9);
});
