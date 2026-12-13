import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {waterState,advanceLevel} from './waterMath';
import {brushed} from './hardware';
import type {Frame} from './BatchBar';

const blue='#087ec2';
// A cutaway, with one scaled inventory mesh and a separate free surface.
export default function WaterVolume({frame,height,running}:{frame:Frame;height:number;running:boolean}){
 const {level,inlet,outlet}=waterState(frame);
 const volume=useRef<T.Group>(null),surface=useRef<T.Group>(null),jet=useRef<T.Mesh>(null);
 const sleeve=useRef<T.Mesh>(null);
 const animation=useRef({level,remaining:0,run:frame.run_id});
 const uniforms=useMemo(()=>({uClock:{value:0},uRipple:{value:0}}),[]);
 useLayoutEffect(()=>{
  const a=animation.current;
  if(!running||a.run!==frame.run_id){a.level=level;a.remaining=0}
  else a.remaining=1.85;
  a.run=frame.run_id;
 },[level,frame.run_id,running]);
 useFrame((_,dt)=>{
  const a=animation.current;
  a.level=advanceLevel(a.level,level,dt,a.remaining);
  a.remaining=Math.max(0,a.remaining-dt);
  const depth=height*a.level,gap=height-depth;
  if(volume.current){volume.current.scale.y=Math.max(.0001,depth);volume.current.visible=depth>.0001}
  if(surface.current){surface.current.position.y=.3+depth;surface.current.visible=depth>.0001}
  if(sleeve.current){sleeve.current.scale.y=Math.max(.0001,height*.8*a.level);sleeve.current.position.y=height*.4*a.level;sleeve.current.visible=a.level>0}
  if(jet.current){
   jet.current.visible=inlet>0&&gap>.005;
   jet.current.scale.setScalar(Math.min(.045,.006+.0038*Math.sqrt(inlet)));
   jet.current.scale.y=Math.max(.001,gap+.015);
   jet.current.position.y=.3+depth+gap/2;
  }
  if(running)uniforms.uClock.value+=Math.min(dt,.1);
  uniforms.uRipple.value=Math.min(1,depth*25,gap*30,Math.sqrt(inlet/80)+Math.min(.16,outlet*.025));
 });
 return <>
  <mesh position={[0,height/2+.3,0]} renderOrder={5}>
   <cylinderGeometry args={[.48,.48,height,80,1,true]}/>
   <meshPhysicalMaterial color="#b5e7f7" transparent opacity={.125} metalness={.12} roughness={.085} clearcoat={1} depthWrite={false} side={T.DoubleSide}/>
  </mesh>
  {[.31,height+.29].map(y=><mesh key={y} position={[0,y,0]} castShadow>
   <cylinderGeometry args={[.49,.49,.105,64]}/><meshStandardMaterial color="#c3d2d9" metalness={.94} roughness={.24} roughnessMap={brushed}/>
  </mesh>)}
  <group ref={volume} position={[0,.3,0]}>
   <mesh position={[0,.5,0]} renderOrder={2}>
    <cylinderGeometry args={[.466,.466,1,80,1,true]}/>
    <meshPhysicalMaterial transparent opacity={.88} color={blue} emissive="#00375c" roughness={.18} metalness={.18} clearcoat={.85} side={T.DoubleSide} depthWrite={false}/>
   </mesh>
  </group>
  <group ref={surface}>
   <mesh rotation={[-Math.PI/2,0,0]}>
    <ringGeometry args={[0,.466,80,32]}/>
    <meshPhysicalMaterial color="#28bcf2" emissive="#084e6b" side={T.DoubleSide} roughness={.16} clearcoat={1} onBeforeCompile={shader=>{
     Object.assign(shader.uniforms,uniforms);
     shader.vertexShader='uniform float uClock,uRipple;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float d=length(position.xy);
      transformed.z+=uRipple*(.012*sin(52.*d-uClock*7.)+.006*sin(position.x*26.+uClock*3.))*smoothstep(0.,.07,d);
     `);
     shader.fragmentShader='uniform float uClock,uRipple;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec2 p=vViewPosition.xy;
       normal=normalize(normal+.095*uRipple*vec3(sin(34.*p.x+uClock*5.),cos(41.*p.y-uClock*6.),0.));
     `);
    }}/>
   </mesh>
   <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[.463,.009,8,72]}/><meshBasicMaterial color="#91e8ff"/></mesh>
   {inlet>0&&<RippleRings running={running}/>}
  </group>
  <mesh ref={jet} renderOrder={3}><cylinderGeometry args={[1,.64,1,24]}/><meshPhysicalMaterial color="#6be0ff" emissive="#0d7ab2" roughness={.08} transparent opacity={.88} depthWrite={false}/></mesh>
  <group position={[-.31,height*.1,.54]}><mesh ref={sleeve} position={[0,0,0]}>
   <boxGeometry args={[.075,1,.03]}/><meshBasicMaterial color="#5fdfff"/>
  </mesh></group>
 </>
}
function RippleRings({running}:{running:boolean}){
 const group=useRef<T.Group>(null),clock=useRef(0);
 useFrame((_,dt)=>{
  if(running)clock.current+=Math.min(.1,dt);
  group.current?.children.forEach((child,i)=>{
   const t=(clock.current*.82+i/3)%1;
   child.scale.setScalar(.045+t*.38);
   ((child as T.Mesh).material as T.MeshBasicMaterial).opacity=(1-t)*.72;
  });
 });
 return <group ref={group} position={[0,.014,0]}>{[0,1,2].map(i=><mesh key={i} rotation={[-Math.PI/2,0,0]}>
  <ringGeometry args={[.965,1,64]}/><meshBasicMaterial color="#ccf8ff" transparent depthWrite={false} side={T.DoubleSide}/>
 </mesh>)}</group>
}
