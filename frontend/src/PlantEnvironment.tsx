import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Environment, Lightformer} from '@react-three/drei';
import * as THREE from 'three';

function Beam({position,size,color='#405866'}:{position:[number,number,number],size:[number,number,number],color?:string}){
 return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} metalness={.55} roughness={.48}/></mesh>;
}

export function CoolingFan({position,running}:{position:[number,number,number],running:boolean}){
 const rotor=useRef<THREE.Group>(null);
 useFrame((_,delta)=>{if(rotor.current&&running)rotor.current.rotation.y+=Math.min(delta,.05)*4;});
 return <group position={position}><group ref={rotor}>{[0,1,2,3].map(i=><mesh key={i} rotation={[0,i*Math.PI/2,0]}><boxGeometry args={[.58,.025,.1]}/><meshStandardMaterial color='#203844' metalness={.65} roughness={.4}/></mesh>)}</group><mesh><sphereGeometry args={[.09,12,8]}/><meshStandardMaterial color='#d0dbdc' metalness={.8} roughness={.25}/></mesh></group>;
}

export default function PlantEnvironment(){
 return <>
  <Environment resolution={128} frames={1}>
   <Lightformer position={[0,8,0]} rotation={[Math.PI/2,0,0]} scale={[18,14,1]} intensity={2} color='#dbeef5'/>
   <Lightformer position={[-10,4,0]} rotation={[0,Math.PI/2,0]} scale={[14,5,1]} intensity={2} color='#719cad'/>
   <Lightformer position={[10,3,-8]} scale={[12,3,1]} intensity={1.6} color='#b0efa2'/>
  </Environment>
  <Beam position={[0,-.31,-.7]} size={[17.5,.4,11.2]} color='#192d37'/>
  <Beam position={[0,-.08,4.7]} size={[17.5,.12,.16]} color='#62717b'/>
  <Beam position={[0,-.08,-6.1]} size={[17.5,.12,.16]} color='#62717b'/>
  {[-8.65,8.65].map(x=><Beam key={x} position={[x,-.08,-.7]} size={[.16,.12,10.9]} color='#62717b'/>)}
  {/* Pedestrian aisle and visual process zones, not an as-built floor plan. */}
  <Beam position={[0,-.025,3.15]} size={[16.8,.025,.85]} color='#233d47'/>
  {[2.68,3.63].map(z=><Beam key={z} position={[0,0,z]} size={[16.8,.018,.035]} color='#d4ad57'/>)}
  {Array.from({length:32},(_,i)=><Beam key={i} position={[-8+i*.52,.01,4.57]} size={[.25,.02,.1]} color={i%2?'#d9b657':'#142530'}/>)}
  {[-7.9,-5.3,-2.7,-.1,2.5,5.1,7.7].map(x=><group key={x}><Beam position={[x,.48,-5.87]} size={[.055,1,.055]} color='#8098a0'/></group>)}
  {[.45,.95].map(y=><Beam key={y} position={[0,y,-5.87]} size={[16,.045,.045]} color='#82979b'/>)}
  {[-8.35,8.35].map(x=><group key={x}>{[-5.7,-3.2,-.7,1.8].map(z=><Beam key={z} position={[x,.48,z]} size={[.05,1,.05]} color='#82979b'/>)}{[.45,.95].map(y=><Beam key={y} position={[x,y,-1.95]} size={[.045,.045,7.6]} color='#82979b'/>)}</group>)}
  {/* Elevated utility rack across the rear of the process skid. */}
  {[-3.2,.5,4.9].map(x=><group key={x}><Beam position={[x,1.45,-4.9]} size={[.1,2.9,.1]}/><Beam position={[x,2.85,-4.65]} size={[.12,.1,1]}/></group>)}
  {[-4.9,-4.65].map((z,i)=><mesh key={z} position={[.85,2.97,z]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.055,.055,8.5,12]}/><meshStandardMaterial color={i?'#b4a7db':'#6bafc3'} metalness={.7} roughness={.3}/></mesh>)}
  {/* Power electronics enclosure. */}
  <Beam position={[1.7,.85,-4]} size={[1.35,1.7,.65]} color='#718d98'/>
  {[-.36,.36].map(x=><group key={x}><Beam position={[1.7+x,.9,-3.66]} size={[.62,1.5,.025]} color='#b2c3c7'/><Beam position={[1.9+x,.92,-3.63]} size={[.035,.22,.035]} color='#243c46'/></group>)}
  <Beam position={[1.4,1.36,-3.62]} size={[.34,.23,.025]} color='#183b43'/>
  <Beam position={[1.4,1.36,-3.60]} size={[.24,.04,.01]} color='#a5e952'/>
  {[-7.5,7.5].map(x=><group key={x}><Beam position={[x,1.7,-5.2]} size={[.06,3.4,.06]}/><Beam position={[x,3.4,-5.2]} size={[.5,.08,.24]} color='#bdcbd0'/><mesh position={[x,3.35,-5.2]} rotation={[Math.PI/2,0,0]}><planeGeometry args={[.42,.18]}/><meshBasicMaterial color='#d8ffe4'/></mesh></group>)}
 </>;
}
