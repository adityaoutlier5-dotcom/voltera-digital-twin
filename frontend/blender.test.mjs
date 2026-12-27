import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Box3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {assets} from './src/plantCatalog.ts';
import {motion,reading} from './src/twinMotion.ts';

test('Blender parts line up with catalog positions and have valid bounds',async()=>{
 const bytes=readFileSync(new URL('./src/assets/voltera.glb',import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
 for(const asset of assets){
  const model=scene.getObjectByName(asset.id);
  assert.ok(model,asset.id);
  assert.ok(model.position.distanceTo(new Vector3(...asset.pos))<.0001,asset.id);
  const bounds=new Box3().setFromObject(model);
  assert.ok(!bounds.isEmpty()&&bounds.getSize(new Vector3()).length()<6,asset.id);
 }
 for(const [id,part,count] of [['CL-101','Fan',2],['P-101','Rotor',1],['P-102','Rotor',1],['C-101','Rotor',1],['FV-101','Wheel',1],['TK-101','Shell',1],['P-103','Rotor',1],['WG-101','Turbine',1],['Network','Water',5]]){
  assert.equal(scene.getObjectByName(id).children.filter(n=>n.userData.part===part).length,count,id);
 }
});

test('pause freezes rotating parts and preserves valve position',()=>{
 const input={wind_output_kw:3,return_kg_h:38,pump_flow_kg_h:42,cooling_l_min:20,hydrogen_kg_h:.42,valve_pct:50};
 assert.deepEqual(motion(input,false),{turbine:0,recovery:0,feed:0,coolant:0,compressor:0,fan:0,valve:Math.PI});
 for(const v of Object.values(motion(input,true)))assert.ok(v>0);
 for(const v of Object.values(motion({},true)))assert.equal(v,0);
 const fault=motion({...input,cooling_l_min:0},true);
 assert.equal(fault.coolant+fault.fan,0);
 assert.ok(fault.feed>0);
});

test('every selected asset has a reading and handles missing telemetry',()=>{
 for(const a of assets){
  assert.equal(reading(a,{}),'—',a.id);
  assert.match(reading(a,new Proxy({},{get:()=>12})),/^12/,a.id);
 }
});

import {assemblyName,layoutAssembly,driveAssembly} from './src/assembly.ts';

const file=readFileSync(new URL('./src/assets/voltera.glb',import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
const sample={pump_flow_kg_h:30,cooling_l_min:20,return_kg_h:25,water_kg_h:5,
 hydrogen_kg_h:.52,wind_output_kw:4,valve_pct:68,inlet_kg_h:60,water_level_pct:42,tank_bar:56,pressure_bar:8};
const state=motion(sample,true);
test('all Blender assemblies can be isolated and exploded without mutating the source',()=>{
 let count=0;
 for(const {id,type} of assets){
  const source=scene.getObjectByName(id);
  const names=new Set(source.children.map(assemblyName));
  assert.ok(names.size>=2,id);
  count+=names.size;
  const before=source.children.map(child=>child.position.toArray());
  for(const name of [...names,'']){
   const rig=layoutAssembly(source,name,!name,false);
   driveAssembly(rig,state,sample,type,4,.05);
   const bounds=new Box3().setFromObject(rig.model);
   assert.ok(bounds.getSize(new Vector3()).length()>0,id+' '+name);
   for(const child of rig.model.children){
    if(name)assert.equal(assemblyName(child),name);
    assert.ok(child.matrixWorld.elements.every(Number.isFinite));
   }
   const positions=rig.model.children.map(n=>n.matrixWorld.toArray());
   driveAssembly(rig,motion(sample,false),sample,type,0,0);
   rig.model.updateMatrixWorld(true);
   assert.deepEqual(rig.model.children.map(n=>n.matrixWorld.toArray()),positions);
   rig.materials.forEach(m=>m.dispose());
  }
  assert.deepEqual(source.children.map(child=>child.position.toArray()),before);
 }
 console.log('Isolated assemblies tested',count);
});

test('pump drives, opposing pistons, instrument rotor, valve and needles respond to the sample',()=>{
 for(const [id,kind] of [['P-101','Impeller'],['P-102','Impeller'],['P-103','Impeller'],['C-101','Piston'],
   ['FT-101','Flow rotor'],['FV-101','Gate'],['FV-101','Wheel'],['WT-101','Needle'],['WG-101','Turbine'],['CL-101','Fan']]){
  const rig=layoutAssembly(scene.getObjectByName(id),'',true,false);
  const moving=rig.moving.filter(p=>p.kind===kind);
  assert.ok(moving.length,id);
  driveAssembly(rig,state,sample,assets.find(a=>a.id===id).type,5,.05);
  const delta=moving.map(({node,base})=>node.position.y-base.y);
  if(kind==='Piston')assert.ok(delta[0]*delta[1]<0);
  for(const {node,base} of moving)assert.ok(!node.position.equals(base)||node.quaternion.w!==1,id+' '+kind);
 }
});
