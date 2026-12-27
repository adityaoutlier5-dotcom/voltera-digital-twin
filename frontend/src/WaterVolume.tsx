import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {waterState,advanceLevel} from './waterMath';
import {Particles} from './GasVolume';
import {visualRate} from './waterMath';
import {brushed} from './hardware';
import type {Frame} from './BatchBar';

const blue='#087ec2';
// A cutaway, with one scaled inventory mesh and a separate free surface.
export default function WaterVolume({frame,height,running}:{frame:Frame;height:number;running:boolean}){
 const {level,inlet:feed,outlet}=waterState(frame);
 const inlet=running?feed:0;
 const splash=useRef<T.Group>(null);
 const drops=useRef<T.Group>(null);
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
  if(sleeve.current){sleeve.current.scale.y=Math.max(.0001,height*a.level);sleeve.current.position.y=height*.5*a.level;sleeve.current.visible=a.level>0}
  if(splash.current)splash.current.scale.y=Math.min(1,gap*5);
  if(drops.current){
   drops.current.visible=inlet>0&&gap>.03;
   drops.current.children.forEach((drop,i)=>{
    const distance=((uniforms.uClock.value*1.65+i/10)%1)**1.6;
    drop.position.y=.3+height-gap*distance;
    drop.scale.y=Math.min(.093,gap*.12)*(.5+distance);
   });
  }
  if(jet.current){
   jet.current.visible=inlet>0&&gap>.005;
   jet.current.scale.setScalar(Math.min(.057,.009+.0046*Math.sqrt(inlet)));
   jet.current.scale.y=Math.max(.001,gap+.015);
   jet.current.position.y=.3+depth+gap/2;
  }
  if(running)uniforms.uClock.value+=Math.min(dt,.1);
  uniforms.uRipple.value=running?Math.min(1,depth*25,gap*30,Math.sqrt(inlet/80)+Math.min(.16,outlet*.025)):0;
 });
 return <>
  <mesh position={[0,height/2+.3,0]} renderOrder={5}>
   <cylinderGeometry args={[.48,.48,height,80,1,true]}/>
   <meshPhysicalMaterial color="#b5e7f7" transparent opacity={.125} metalness={.12} roughness={.085} clearcoat={1} depthWrite={false} side={T.DoubleSide}/>
  </mesh>
  {/* Outward-facing heads leave the full calibrated water column visible. */}
  {[false,true].map(top=><mesh key={String(top)} position={[0,top?height+.3:.3,0]} scale={[1,.41,1]} castShadow>
   <sphereGeometry args={[.48,48,16,0,Math.PI*2,top?0:Math.PI/2,Math.PI/2]}/>
   <meshStandardMaterial color="#9aafb9" metalness={.72} roughness={.24}/>
  </mesh>)}
  <mesh position={[0,height+.56,0]} castShadow><cylinderGeometry args={[.078,.078,.23,24]}/><meshStandardMaterial color="#8ca3b2" metalness={.72}/></mesh>
  <mesh position={[0,height+.54,0]}><cylinderGeometry args={[.148,.148,.044,32]}/><meshStandardMaterial color="#284d5b"/></mesh>
  <mesh position={[.26,height*.72,.33]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.032,.032,.31,16]}/><meshStandardMaterial color="#9aaeb5"/></mesh>
  {[.3,height+.3].map(y=><mesh key={y} position={[0,y,0]} castShadow>
   <cylinderGeometry args={[.49,.49,.054,64]}/><meshStandardMaterial color="#c3d2d9" metalness={.94} roughness={.24} roughnessMap={brushed}/>
  </mesh>)}
  <group ref={volume} position={[0,.3,0]}>
   <mesh position={[0,.5,0]} renderOrder={2}>
    <cylinderGeometry args={[.466,.466,1,80,1,false]}/>
    <meshPhysicalMaterial transparent opacity={.91} color={blue} emissive="#004876" roughness={.18} metalness={.18} clearcoat={.85} side={T.DoubleSide} depthWrite={false}/>
   </mesh>
  </group>
  <group ref={surface}>
   <mesh><cylinderGeometry args={[.469,.469,.016,64,1,true]}/><meshBasicMaterial color="#99f2ff" side={T.DoubleSide}/></mesh>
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
   {inlet>0&&<group ref={splash}>
    <RippleRings running={running}/>
    <Particles count={24} radius={.186} height={.082} speed={visualRate(inlet,frame.speed)} mode="spray" color="#d6fbff"/>
   </group>}
  </group>
  <group ref={drops}>{Array.from({length:10},(_,i)=><mesh key={i} position={[.036*Math.cos(i*2.4),0,.036*Math.sin(i*2.4)]} scale={[.012,.06,.012]} renderOrder={4}>
   <sphereGeometry args={[1,8,5]}/><meshBasicMaterial color="#c0f4ff" transparent opacity={.84} depthWrite={false}/>
  </mesh>)}</group>
  <mesh ref={jet} renderOrder={3}><cylinderGeometry args={[1,.64,1,24]}/><meshPhysicalMaterial color="#6be0ff" emissive="#0d7ab2" roughness={.08} transparent opacity={.88} depthWrite={false}/></mesh>
  <group position={[-.31,.3,.54]}><mesh ref={sleeve} position={[0,0,0]}>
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
