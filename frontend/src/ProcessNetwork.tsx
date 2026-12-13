import {brushed} from './hardware';
import type {Frame} from './BatchBar';
import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {type Service,serviceColors} from './plantCatalog';
type Vec=[number,number,number];
const routes:{service:Service;points:Vec[]}[]=[
 {service:'Water',points:[[-6,1,-2],[-6,.55,-2],[-6,.55,1.7],[-3.8,.55,1.7],[-1.6,.55,1.7],[-1.6,.55,.5]]},
 {service:'Hydrogen',points:[[-.3,1.6,0],[1.5,1.6,0],[1.5,3.1,0],[2.5,3.1,0],[2.5,1.6,0],[3.7,1.6,0],[3.7,1.6,-2.5]]},
 {service:'Hydrogen',points:[[3.7,2.9,-2.5],[4.6,2.9,-2.5],[4.6,.95,-2.5],[4.6,.95,1],[4,.95,1]]},
 {service:'Hydrogen',points:[[4,1.8,.72],[5.1,1.8,.72],[5.1,3.85,.72],[6.7,3.85,.72],[6.7,3.85,0]]},
 {service:'Oxygen',points:[[-2.9,1.5,0],[-3.4,1.5,0],[-3.4,1.5,-1.3],[-4,1.5,-1.3],[-4,3.1,-1.3],[-7.3,3.1,-1.3],[-7.3,3.1,-3.7]]},
 {service:'Utilities',points:[[-5,.65,-4.6],[-3.4,.65,-4.6],[-3.4,.65,-3.6],[-2.2,.65,-3.6],[-2.2,1.8,-3.6]]},
 {service:'Utilities',points:[[-1,1.8,-3.6],[-1,1.8,-2.8],[-2.5,1.8,-2.8],[-2.5,.6,-2.8],[-2.5,.6,-.5]]},
 {service:'Utilities',points:[[-.6,.6,-.5],[-.6,.6,-2.4],[-.6,.35,-2.4],[-5,.35,-2.4],[-5,.35,-4.6]]},
];
function FlowPipe({points,color,running,rate=0,overlay=false}:{rate?:number;points:Vec[];color:string;running:boolean;overlay?:boolean}){
 const curve=useMemo(()=>{
  const path=new THREE.CurvePath<THREE.Vector3>();
  const v=points.map(p=>new THREE.Vector3(...p));
  let start=v[0];
  for(let i=1;i<v.length-1;i++){
   const radius=Math.min(.18,v[i].distanceTo(v[i-1])*.3,v[i].distanceTo(v[i+1])*.3);
   const approach=v[i].clone().lerp(v[i-1],radius/v[i].distanceTo(v[i-1]));
   const exit=v[i].clone().lerp(v[i+1],radius/v[i].distanceTo(v[i+1]));
   path.add(new THREE.LineCurve3(start,approach));
   path.add(new THREE.QuadraticBezierCurve3(approach,v[i],exit));
   start=exit;
  }
  path.add(new THREE.LineCurve3(start,v[v.length-1]));
  return path;
 },[points]);
 const particles=useRef<THREE.Group>(null),phase=useRef(0);
 useFrame((_,delta)=>{if(running&&rate>0)phase.current=(phase.current+Math.min(delta,.08)*(3*rate)/curve.getLength())%1;particles.current?.children.forEach((p,i)=>p.position.copy(curve.getPoint((phase.current+i/4)%1)));});
 return <group><mesh castShadow><tubeGeometry args={[curve,160,.067,14,false]}/><meshStandardMaterial color={overlay?color:color==='#b6935e'?'#313133':'#d7d9d8'} metalness={overlay?.38:.89} roughnessMap={brushed} roughness={.31}/></mesh>
 {points.slice(1).map((pt,i)=>{
   const from=new THREE.Vector3(...points[i]),to=new THREE.Vector3(...pt);
   if(from.distanceTo(to)<1.1)return null;
   const direction=to.clone().sub(from).normalize();
   return <group key={i} position={from.lerp(to,.48)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction)}>
    <mesh><cylinderGeometry args={[.072,.072,.22,16]}/><meshStandardMaterial color={color}/></mesh>
    {[-.14,.14].map(y=><mesh key={y} position={[0,y,0]}><cylinderGeometry args={[.092,.092,.04,16]}/><meshStandardMaterial color={color===serviceColors.Utilities?"#d98f58":"#858b92"} metalness={.88} roughness={.27}/></mesh>)}
   </group>;
 })}
 <group ref={particles} visible={overlay&&rate>0}>{[0,1,2,3].map(i=><mesh key={i}><sphereGeometry args={[.099,12,10]}/><meshBasicMaterial color="#f6fff9"/></mesh>)}</group></group>;
}
export default function ProcessNetwork({service,running,overlay,frame}:{frame:Frame;overlay:boolean;service:Service|'All';running:boolean}){
 // Particle travel is a visual scale, not computed pipe velocity.
 const rates={Hydrogen:frame.hydrogen_kg_h,Oxygen:frame.oxygen_kg_h/8,Water:frame.water_kg_h/9,Utilities:frame.cooling_l_min/40};
 return <>{routes.filter(r=>service==='All'||r.service===service).map((r,i)=><FlowPipe rate={rates[r.service]} key={i} overlay={overlay} points={r.points} color={serviceColors[r.service]} running={running}/>)}
 {(service==='All'||service==='Utilities')&&<FlowPipe points={[[1.7,.25,-4],[1.7,.25,-2.7],[-.8,.25,-2.7],[-.8,.25,-1.1],[-.8,1.95,-1.1],[-.8,1.95,0]]} color='#b6935e' overlay={overlay} rate={frame.stack_power_kw/35} running={running}/>}</>;
}
