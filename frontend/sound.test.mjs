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
