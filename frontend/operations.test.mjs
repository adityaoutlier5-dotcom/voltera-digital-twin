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
