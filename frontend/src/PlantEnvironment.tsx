import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Environment, Lightformer} from '@react-three/drei';
import * as THREE from 'three';

function Beam({position,size,color='#405866'}:{position:[number,number,number],size:[number,number,number],color?:string}){
 return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} metalness={.55} roughness={.48}/></mesh>;
}

export function CoolingFan({position,running,speed}:{speed:number;position:[number,number,number],running:boolean}){
 const rotor=useRef<THREE.Group>(null);
 useFrame((_,delta)=>{if(rotor.current&&running)rotor.current.rotation.y+=Math.min(delta,.05)*speed;});
 return <group position={position}><group ref={rotor}>{[0,1,2,3].map(i=><mesh key={i} rotation={[0,i*Math.PI/2,0]}><boxGeometry args={[.58,.025,.1]}/><meshStandardMaterial color='#203844' metalness={.65} roughness={.4}/></mesh>)}</group><mesh><sphereGeometry args={[.09,12,8]}/><meshStandardMaterial color='#d0dbdc' metalness={.8} roughness={.25}/></mesh></group>;
}

export default function PlantEnvironment({simplified=false}:{simplified?:boolean}){
 return <>
  <Environment resolution={512} frames={1}>
   <Lightformer position={[0,8,0]} rotation={[Math.PI/2,0,0]} scale={[30,24,1]} intensity={.62} color='#dbeef5'/>
   {[-6,-2,2,6].map(z=><Lightformer key={z} position={[0,7,z]} rotation={[Math.PI/2,0,0]} scale={[18,.86,1]} intensity={4.3} color="#fffaf3"/>)}
   <Lightformer position={[-10,4,0]} rotation={[0,Math.PI/2,0]} scale={[14,5,1]} intensity={1.6} color='#edf2ff'/>
   <Lightformer position={[10,3,-8]} scale={[12,3,1]} intensity={1.6} color='#ffe9c9'/>
   {[-1,1].map(side=><group key={side}>
    <Lightformer position={[0,-.8,side*8]} rotation={[0,side<0?0:Math.PI,0]} scale={[24,2,1]} intensity={.08} color="#253444"/>
    <Lightformer position={[0,1,side*8]} rotation={[0,side<0?0:Math.PI,0]} scale={[23,.21,1]} intensity={4.2} color="#e6f6ff"/>
    <Lightformer position={[side*8,-1,0]} rotation={[0,-side*Math.PI/2,0]} scale={[19,2,1]} intensity={.09} color="#24303c"/>
    <Lightformer position={[side*9,2,0]} rotation={[0,-side*Math.PI/2,0]} scale={[14,.55,1]} intensity={2.6} color="#ffe9bc"/>
    <Lightformer position={[0,4,side*12]} rotation={[0,side<0?0:Math.PI,0]} scale={[32,10,1]} intensity={.23} color='#d0e1f0'/>
    {[-8,-4,0,4,8].map(x=><Lightformer key={x} position={[x,3,side*10]} rotation={[0,side<0?0:Math.PI,0]} scale={[1.45,7,1]} intensity={2.95}/>)}
   </group>)}
   <Lightformer position={[0,-4,0]} rotation={[-Math.PI/2,0,0]} scale={[30,30,1]} intensity={.39} color='#c9c7c1'/>
  </Environment>
  {!simplified&&<>
  <Beam position={[0,-.31,-.7]} size={[17.5,.4,11.2]} color='#70777a'/>
  <Beam position={[0,-.08,4.7]} size={[17.5,.12,.16]} color='#62717b'/>
  <Beam position={[0,-.08,-6.1]} size={[17.5,.12,.16]} color='#62717b'/>
  {[-8.65,8.65].map(x=><Beam key={x} position={[x,-.08,-.7]} size={[.16,.12,10.9]} color='#62717b'/>)}
  {/* Pedestrian aisle and visual process zones, not an as-built floor plan. */}
  <Beam position={[0,-.025,3.15]} size={[16.8,.025,.85]} color='#52796e'/>
  {[2.68,3.63].map(z=><Beam key={z} position={[0,0,z]} size={[16.8,.018,.035]} color='#d4ad57'/>)}
  {Array.from({length:32},(_,i)=><Beam key={i} position={[-8+i*.52,.01,4.57]} size={[.25,.02,.1]} color={i%2?'#d9b657':'#142530'}/>)}
  {[-7.9,-5.3,-2.7,-.1,2.5,5.1,7.7].map(x=><group key={x}><Beam position={[x,.48,-5.87]} size={[.055,1,.055]} color='#efad28'/></group>)}
  {[.45,.95].map(y=><Beam key={y} position={[0,y,-5.87]} size={[16,.045,.045]} color='#efad28'/>)}
  {[-8.35,8.35].map(x=><group key={x}>{[-5.7,-3.2,-.7,1.8].map(z=><Beam key={z} position={[x,.48,z]} size={[.05,1,.05]} color='#efad28'/>)}{[.45,.95].map(y=><Beam key={y} position={[x,y,-1.95]} size={[.045,.045,7.6]} color='#efad28'/>)}</group>)}
  {/* Elevated utility rack across the rear of the process skid. */}
  {[-3.2,.5,4.9].map(x=><group key={x}><Beam position={[x,1.45,-4.9]} size={[.1,2.9,.1]}/><Beam position={[x,2.85,-4.65]} size={[.12,.1,1]}/></group>)}
  {[-4.9,-4.65].map((z,i)=><mesh key={z} position={[.85,2.97,z]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.055,.055,8.5,12]}/><meshStandardMaterial color={i?'#b4a7db':'#6bafc3'} metalness={.7} roughness={.3}/></mesh>)}
  {[-7.5,7.5].map(x=><group key={x}><Beam position={[x,1.7,-5.2]} size={[.06,3.4,.06]}/><Beam position={[x,3.4,-5.2]} size={[.5,.08,.24]} color='#bdcbd0'/><mesh position={[x,3.35,-5.2]} rotation={[Math.PI/2,0,0]}><planeGeometry args={[.42,.18]}/><meshBasicMaterial color='#d8ffe4'/></mesh></group>)}
 </>}
 </>;
}
