import test from 'node:test';
import assert from 'node:assert/strict';
import {build,finish,brushed} from './src/hardware.ts';
import {assets} from './src/plantCatalog.ts';

test('all catalogue equipment has bounded, finite hardware batched by finish',()=>{
 const heights={tank:2,storage:3.2,purifier:2.35,separator:2.5,treatment:1.7};
 let triangles=0,draws=0;
 for(const asset of assets){
  const copies=['purifier','storage','treatment'].includes(asset.type)?2:1;
  const parts=build(asset.type,heights[asset.type]||0);
  assert.ok(parts.length>0,asset.id);
  assert.equal(new Set(parts.map(v=>v.key)).size,parts.length);
  for(const {key,geometry:g} of parts){
   assert.ok(finish[key]);
   for(const name of ['normal','position','uv'])assert.ok(g.attributes[name].array.every(Number.isFinite),asset.id);
   g.computeBoundingBox();
   assert.ok(g.boundingBox.min.y>=-.2 && g.boundingBox.max.y<=4,asset.id);
   triangles+=copies*g.attributes.position.count/3;
   draws+=copies;
   g.dispose();
  }
 }
 console.log({triangles,draws});
 assert.ok(triangles<300000 && draws<120);
 assert.equal(brushed.image.data.length,256*256*4);
});
