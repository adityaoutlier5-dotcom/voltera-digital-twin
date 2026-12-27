import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {processState,visualRate} from './waterMath';
import type {Frame} from './BatchBar';

// Gas occupies the vessel. Dots encode presence and relative inventory, never
// a liquid height. Colours identify services and are not physical gas colours.
export function GasVolume({frame,running,storage,oxygen=false}:{frame:Frame;running:boolean;storage:boolean;oxygen?:boolean}){
 const {fraction,stored,gas,delivered,oxygen:o2}=processState(frame,running,true);
 const rate=storage?gas+delivered:oxygen?o2/8:gas;
 const height=storage?3.2:2.5,radius=storage?.414:.473;
 const color=oxygen?'#ffad61':'#b3fa65';
 const count=storage?(stored>0?Math.ceil(20+106*Math.sqrt(fraction)):0):rate>0?Math.ceil(18+42*Math.min(1,rate)):0;
 return <>
  <mesh position={[0,.3+height/2,0]} renderOrder={2}>
   <cylinderGeometry args={[radius*.984,radius*.984,height,48,1,true]}/>
   <meshBasicMaterial color="#102735" side={T.BackSide} transparent opacity={.76} depthWrite={false}/>
  </mesh>
  <mesh position={[0,.3+height/2,0]} renderOrder={4}>
   <cylinderGeometry args={[radius,radius,height,48,1,true]}/>
   <meshPhysicalMaterial color={color} transparent opacity={.12+(storage?.27*Math.sqrt(fraction):rate>0?.12:0)} side={T.DoubleSide} depthWrite={false} roughness={.12} clearcoat={1}/>
  </mesh>
  <Particles {...{count,color,height,radius}} speed={visualRate(rate,frame.speed)} mode={storage?'gas':'rise'}/>
 </>;
}

export function Particles({count,color,height,radius,speed,mode}:{count:number;color:string;height:number;radius:number;speed:number;mode:'gas'|'rise'|'stack'|'spray'}){
 const dots=useRef<T.InstancedMesh>(null),time=useRef(0);
 const matrix=useMemo(()=>new T.Matrix4(),[]);
 useFrame((_,dt)=>{
  const mesh=dots.current;if(!mesh)return;
  time.current+=Math.min(dt,.09)*speed;
  mesh.count=count;
  for(let i=0;i<count;i++){
   const t=time.current,seed=i*2.39996;
   const phase=(i*.618034+t*(.31+(i%5)*.037))%1;
   const angle=seed+t*.63;
   const r=radius*(.12+.77*((i*.754878)%1));
   let x=Math.cos(angle)*r,z=Math.sin(angle)*r,y=.3+phase*height;
   let size=.019+.019*((i*.579)%1);
   if(mode==='gas')y=.3+height*(.5+.475*Math.sin(seed+t*(.52+i%7*.09)));
   if(mode==='stack'){x=radius*Math.sin(seed)+.012*Math.cos(angle);z=.018*Math.sin(angle);y=phase*height;size*=.77}
   if(mode==='spray'){
    x=Math.cos(seed)*radius*phase;z=Math.sin(seed)*radius*phase;
    y=height*4*phase*(1-phase);size*=.55*(1-phase);
   }
   matrix.makeScale(size,size,size).setPosition(x,y,z);
   mesh.setMatrixAt(i,matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
 });
 return <instancedMesh ref={dots} args={[undefined,undefined,128]} frustumCulled={false} renderOrder={3} raycast={()=>{}}>
  <icosahedronGeometry args={[1,0]}/><meshBasicMaterial color={color} toneMapped={false}/>
 </instancedMesh>;
}
