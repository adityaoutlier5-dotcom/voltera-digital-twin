import * as THREE from 'three';
import type {AssetType} from './plantCatalog';
import type {motion} from './twinMotion';

export function assemblyName(node:THREE.Object3D):string{
 const name=node.userData.part;
 if(name==='Dial'||name==='Needle')return 'Gauge';
 return name||node.name;
}

// Keep the imported geometry shared. Every instance owns its material state.
export function layoutAssembly(source:THREE.Object3D,selected:string,explode:boolean,cutaway:boolean){
 const model=source.clone();
 model.position.set(0,0,0);
 // GLTFLoader caches the plant-space matrix. Measure exploded offsets in local space.
 model.updateMatrixWorld(true);
 const materials=new Map<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();
 const groups=new Map<string,THREE.Object3D[]>();
 for(const node of [...model.children]){
  const name=assemblyName(node);
  if(selected?name!==selected:(!explode&&name==='Gauge')||(cutaway&&(name==='Shell'||(source.name==='TK-101'&&name==='Fittings')))){
   model.remove(node);
   continue;
  }
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name)!.push(node);
 }
 if(explode){
  // Keep paired needles, dials and symmetrical parts together.
  const layers=[...groups.values()].map(parts=>{
   const box=new THREE.Box3();
   for(const part of parts)box.expandByObject(part);
   return {parts,center:box.getCenter(new THREE.Vector3())};
  }).sort((a,b)=>a.center.y-b.center.y);
  layers.forEach(({parts,center},index)=>{
   for(const part of parts){
    part.position.y+=index*.35;
    part.position.z+=center.z*.65;
    part.position.x+=new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3()).x*.35;
   }
  });
 }
 model.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  node.castShadow=node.receiveShadow=true;
  if(!(node.material instanceof THREE.MeshStandardMaterial))return;
  const original=node.material;
  if(!materials.has(original))materials.set(original,original.clone());
  node.material=materials.get(original)!;
 });
 const moving=model.children.map(node=>({node,base:node.position.clone(),kind:node.userData.part as string}));
 return {model,materials,moving,phase:0};
}

export function driveAssembly(rig:ReturnType<typeof layoutAssembly>,state:ReturnType<typeof motion>,
 frame:Record<string,number>,type:AssetType,speed:number,dt:number){
 rig.phase=(rig.phase+speed*dt)%(2*Math.PI);
 for(const {node,kind,base} of rig.moving){
  switch(kind){
   case 'Rotor':case 'Impeller':node.rotation.x=rig.phase;break;
   case 'Piston':node.position.y=base.y+Math.sign(base.x)*.16*Math.sin(rig.phase);break;
   case 'Fan':node.rotation.y+=dt*state.fan;break;
   case 'Turbine':node.rotation.z+=dt*state.turbine;break;
   case 'Flow rotor':node.rotation.x+=dt*Math.min(14,Math.max(0,frame.water_kg_h||0)*1.1);break;
   case 'Wheel':node.rotation.y=state.valve;break;
   case 'Gate':node.position.y=base.y+.23*state.valve/(2*Math.PI);break;
   case 'Needle':{
    const ratio=type==='tank'?frame.water_level_pct/100:type==='storage'?frame.tank_bar/400:
     type==='treatment'?frame.inlet_kg_h/200:frame.pressure_bar/40;
    node.rotation.z=(.5-THREE.MathUtils.clamp(ratio||0,0,1))*1.5*Math.PI;
    break;
   }
  }
 }
}
