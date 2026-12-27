import {useLayoutEffect,useRef,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import type {OrbitControls as Controls} from 'three-stdlib';
import * as THREE from 'three';
import {fitDistance,heading,turn,stageFit} from './orbitMath';
import type {Asset} from './plantCatalog';

export type CameraTools={rotate:(degrees:number)=>void;zoom:(scale:number)=>void};
type Props={
 isolated?:boolean;asset?:Asset;model:THREE.Group|null;plan:boolean;speed:number;home:number;
 tools:RefObject<CameraTools|null>;dial:RefObject<HTMLOutputElement|null>;stop:()=>void;
};
const up=new THREE.Vector3(0,1,0);
export function TourCamera({asset,isolated,model,plan,speed,home,tools,dial,stop}:Props){
 const controls=useRef<Controls>(null);
 const {camera,size,scene}=useThree();
 const last=useRef<{key:string;fit:number;model:THREE.Group|null}|null>(null);
 const remaining=useRef(0);
 useLayoutEffect(()=>{
  const c=controls.current!;
  const obj=model|| (asset&&scene.getObjectByName('equipment-'+asset.id));
  const bounds=obj?new THREE.Box3().setFromObject(obj):new THREE.Box3(new THREE.Vector3(-8.75,-.5,-6.3),new THREE.Vector3(8.75,4.85,4.9));
  const center=bounds.getCenter(new THREE.Vector3()),extent=bounds.getSize(new THREE.Vector3());
  const vessel=isolated&&asset&&['tank','separator','storage'].includes(asset.type);
  const pitch=plan?Math.PI/2-.001:vessel?.095:asset?.28:.37;
  const radius=Math.hypot(extent.x,extent.z)/2;
  const aspect=size.width/Math.max(1,size.height);
  const stage=!plan&&!obj?stageFit(radius,extent.y/2,aspect,pitch):null;
  const fit=stage?.distance??fitDistance(radius,extent.y/2,aspect,pitch)*(vessel&&!plan?.87:1);
  if(stage)center.y-=stage.shift;
  const key=[asset?.id,plan,home,isolated].join('/');
  const prev=last.current;
  c.minDistance=asset?.38:1.5;
  c.maxDistance=Math.max(fit*2,65);
  if(prev?.key===key&&prev.model===model){
   // Keep the current heading and relative zoom through fullscreen and resizes.
   camera.position.sub(c.target).multiplyScalar(fit/prev.fit).add(c.target);
  }else{
   remaining.current=0;
   c.target.copy(center);
   camera.position.setFromSphericalCoords(fit,Math.PI/2-pitch,plan?0:.40).add(center);
  }
  last.current={key,fit,model};
  c.update();
  tools.current={
   rotate(degrees){remaining.current+=THREE.MathUtils.degToRad(degrees);},
   zoom(scale){camera.position.sub(c.target).multiplyScalar(scale).add(c.target);c.update();}
  };
  return()=>{tools.current=null;};
 },[asset,isolated,model,plan,home,size.width,size.height,camera,scene,tools]);
 useFrame((_,dt)=>{
  const c=controls.current!;
  const step=THREE.MathUtils.clamp(remaining.current,-dt*3,dt*3);
  remaining.current-=step;
  const angle=step+turn(dt,speed);
  if(angle){
   camera.position.sub(c.target).applyAxisAngle(up,angle).add(c.target);
   c.update();
  }
  const label=heading(c.getAzimuthalAngle())+'°';
  if(dial.current&&dial.current.value!==label)dial.current.value=label;
 });
 return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.11}
  onStart={()=>{remaining.current=0;stop();}} maxPolarAngle={Math.PI/2-.025}/>;
}

export function WalkCamera(){
 const {camera,gl}=useThree();
 const keys=useRef(new Set<string>());
 const yaw=useRef(0),pitch=useRef(0);
 useLayoutEffect(()=>{
  const el=gl.domElement;
  camera.position.set(0,1.65,3.6);
  const down=(e:KeyboardEvent)=>{
   if((e.target as HTMLElement)?.closest('input,select,textarea')||e.ctrlKey||e.metaKey)return;
   if(['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault();keys.current.add(e.code);
   }
  };
  const up=(e:KeyboardEvent)=>keys.current.delete(e.code);
  const reset=()=>keys.current.clear();
  const look=(e:PointerEvent)=>{if(e.buttons===1){yaw.current-=e.movementX*.005;pitch.current=THREE.MathUtils.clamp(pitch.current-e.movementY*.004,-1.2,1.2);}};
  el.addEventListener('pointermove',look);
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',reset);
  return()=>{el.removeEventListener('pointermove',look);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',reset);};
 },[camera,gl]);
 useFrame((_,dt)=>{
  const held=(k:string)=>Number(keys.current.has(k)),d=Math.min(.1,dt);
  yaw.current+=1.5*d*(held('ArrowLeft')-held('ArrowRight'));
  camera.rotation.set(pitch.current,yaw.current,0,'YXZ');
  const forward=(held('KeyW')+held('ArrowUp')-held('KeyS')-held('ArrowDown'))*d*2;
  const side=(held('KeyD')-held('KeyA'))*d*2;
  const c=Math.cos(yaw.current),s=Math.sin(yaw.current);
  camera.position.x=THREE.MathUtils.clamp(camera.position.x+c*side-s*forward,-8.2,8.2);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z-s*side-c*forward,-5.8,4.3);
 });
 return null;
}
