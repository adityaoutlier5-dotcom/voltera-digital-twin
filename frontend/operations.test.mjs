import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {fileURLToPath} from 'node:url';

globalThis.location={origin:'http://127.0.0.1:8000'};
const server=await createServer({
 root:fileURLToPath(new URL('.',import.meta.url)),configFile:false,appType:'custom',
 server:{middlewareMode:true,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true},esbuild:{jsx:'automatic'}
});
after(()=>server.close());
const {Inspector,Instruments,Navigation,sections,indicators}=await server.ssrLoadModule('/src/Operations.tsx');
const {assets}=await server.ssrLoadModule('/src/plantCatalog.ts');
const {advanceLevel,visualRate,waterState}=await server.ssrLoadModule('/src/waterMath.ts');
const {default:Feedwater}=await server.ssrLoadModule('/src/Feedwater.tsx');
test('workspace menu maps each page once and shows the latest alarm count',()=>{
 assert.deepEqual(sections.flatMap(s=>s.items).sort((a,b)=>a-b),Array.from({length:26},(_,i)=>i));
 const html=render(h(Navigation,{page:0,connection:'STREAM CONNECTED',count:3}));
 assert.match(html,/3 active alerts/);
 assert.match(html,/aria-current="page">Overview/);
 assert.match(html,/Connected/);
});
test('overview metrics use supplied values, preserve gaps and handle constant data',()=>{
 const s=Object.fromEntries(indicators.map(([k])=>[k,12.345]));
 const html=render(h(Instruments,{s,history:[s,{},s]}));
 assert.equal((html.match(/<button/g)||[]).length,5);
 assert.equal((html.match(/<svg class="ops-trace"/g)||[]).length,5);
 assert.match(html,/12\.345/);
 assert.doesNotMatch(html,/NaN|Infinity/);
 const empty=render(h(Instruments,{s:{},history:[]}));
 assert.match(empty,/Sampling/);
 assert.doesNotMatch(empty,/NaN|Infinity/);
});
test('all equipment selections show the catalogued asset and its current model value',()=>{
 for(const asset of assets){
  const s={[asset.metric]:12.25};
  const html=render(h(Inspector,{s,history:[s,s],asset,alarm:true,detailed:false}));
  assert.ok(html.includes(asset.id));
  assert.ok(html.includes('selected="">'+asset.name));
  assert.match(html,/12\.25/);
  assert.match(html,/ALERT/);
  assert.doesNotMatch(html,/NaN|undefined/);
 }
});

test('tank follows measured samples, stops zero flow and shows offline status',()=>{
 const frame={water_level_pct:65,inlet_kg_h:102,water_kg_h:4,feed_setting_kg_h:120};
 assert.equal(waterState(frame).net,98);
 assert.equal(waterState({...frame,inlet_kg_h:0}).status,'Draining');
 assert.equal(waterState({...frame,inlet_kg_h:4,water_level_pct:100}).status,'Full');
 assert.equal(advanceLevel(.25,.75,.5,1),.5);
 assert.equal(advanceLevel(.75,.25,2,1),.25);
 assert.equal(visualRate(0,30),0);
 const ui=connected=>render(h(Feedwater,{frame,connected,running:true,controls:{busy:false}}));
 assert.match(ui(true),/Filling/);
 assert.match(ui(true),/Close inlet/);
 assert.match(ui(false),/Offline/);
 assert.match(ui(false),/disabled/);
});
test('each asset opens its hydrogen technology stage with its own tag and no missing numbers',async()=>{
 const {default:Guide}=await server.ssrLoadModule('/src/HydrogenGuide.tsx');
 const frame=new Proxy({},{get:()=>12});
 for(const asset of assets){
  const html=render(h(Guide,{frame,selected:asset.id,inspect:()=>{}}));
  assert.ok(html.includes(asset.id),asset.id);
  assert.doesNotMatch(html,/NaN|undefined/);
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,2);
 }
});

test('water only, electrolysis, gas delivery and stop are distinct live states',async()=>{
 const {processState}=await server.ssrLoadModule('/src/waterMath.ts');
 const f={inlet_kg_h:102,water_kg_h:0,water_level_pct:65,hydrogen_kg_h:0,stored_kg:.5,available_kg:9.5,delivery_kg_h:0};
 const fill=processState(f,true,true);
 assert.equal(fill.production,'Water only');
 assert.equal(fill.storage,'Holding');
 assert.equal(fill.fraction,.05);
 const on={...f,water_kg_h:3.6,hydrogen_kg_h:.4,oxygen_kg_h:3.2};
 assert.equal(processState(on,true,true).storage,'Storing');
 assert.equal(processState({...on,delivery_kg_h:.7},true,true).storage,'Delivering');
 assert.equal(processState({...on,inlet_kg_h:0},true,true).waterStatus,'Draining');
 assert.equal(processState({...on,inlet_kg_h:3.6,water_level_pct:100},true,true).waterStatus,'Full · replacing');
 for(const pause of [processState(on,false,true),processState(on,true,false)]){
  assert.equal(pause.inlet+pause.gas+pause.consumed+pause.oxygen+pause.delivered,0);
  assert.equal(pause.stored,.5);
  assert.equal(pause.level,.65);
 }
 const {default:Live}=await server.ssrLoadModule('/src/LiveProcess.tsx');
 const view=frame=>render(h(Live,{frame,running:true,connected:true,inspect(){}}));
 assert.match(view(f),/Water only/);
 assert.doesNotMatch(view(f),/lp-rise/);
 assert.match(view(on),/Producing H₂/);
 assert.match(view(on),/lp-rise/);
 assert.doesNotMatch(view({...on,water_level_pct:100}),/lp-jet/);
});
