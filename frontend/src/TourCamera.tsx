import {useLayoutEffect,useRef,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import type {OrbitControls as Controls} from 'three-stdlib';
import * as THREE from 'three';
import {fitDistance,heading,turn} from './orbitMath';
import type {Asset} from './plantCatalog';

export type CameraTools={rotate:(degrees:number)=>void;zoom:(scale:number)=>void};
type Props={
 asset?:Asset;model:THREE.Group|null;plan:boolean;speed:number;home:number;
 tools:RefObject<CameraTools|null>;dial:RefObject<HTMLOutputElement|null>;stop:()=>void;
};
const up=new THREE.Vector3(0,1,0);
export function TourCamera({asset,model,plan,speed,home,tools,dial,stop}:Props){
 const controls=useRef<Controls>(null);
 const {camera,size,scene}=useThree();
 const last=useRef<{key:string;fit:number;model:THREE.Group|null}|null>(null);
 const remaining=useRef(0);
 useLayoutEffect(()=>{
  const c=controls.current!;
  const obj=model|| (asset&&scene.getObjectByName('equipment-'+asset.id));
  const bounds=obj?new THREE.Box3().setFromObject(obj):new THREE.Box3(new THREE.Vector3(-8.75,-.5,-6.3),new THREE.Vector3(8.75,4,4.9));
  const center=bounds.getCenter(new THREE.Vector3()),extent=bounds.getSize(new THREE.Vector3());
  const pitch=plan?Math.PI/2-.001:asset?.28:.415;
  const radius=Math.hypot(extent.x,extent.z)/2;
  const fit=fitDistance(radius,extent.y/2,size.width/Math.max(1,size.height),pitch);
  const key=[asset?.id,plan,home].join('/');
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
 },[asset,model,plan,home,size.width,size.height,camera,scene,tools]);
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
