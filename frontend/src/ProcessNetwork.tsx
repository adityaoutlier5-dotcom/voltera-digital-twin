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
 {service:'Utilities',points:[[-.6,.6,-.5],[-.6,.35,-2.4],[-5,.35,-2.4],[-5,.35,-4.6]]},
];
function FlowPipe({points,color,running}:{points:Vec[];color:string;running:boolean}){
 const curve=useMemo(()=>{const path=new THREE.CurvePath<THREE.Vector3>();for(let i=1;i<points.length;i++)path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i-1]),new THREE.Vector3(...points[i])));return path;},[points]);
 const particles=useRef<THREE.Group>(null),phase=useRef(0);
 useFrame((_,delta)=>{if(running)phase.current=(phase.current+Math.min(delta,.05)*.1)%1;particles.current?.children.forEach((p,i)=>p.position.copy(curve.getPoint((phase.current+i/4)%1)));});
 return <group><mesh castShadow><tubeGeometry args={[curve,80,.055,10,false]}/><meshStandardMaterial color={color} metalness={.6} roughness={.3}/></mesh>
 {points.slice(1,-1).map((p,i)=><mesh key={i} position={p}><sphereGeometry args={[.066,12,8]}/><meshStandardMaterial color={color} metalness={.6} roughness={.3}/></mesh>)}
 <group ref={particles}>{[0,1,2,3].map(i=><mesh key={i}><sphereGeometry args={[.085,10,8]}/><meshBasicMaterial color={color}/></mesh>)}</group></group>;
}
export default function ProcessNetwork({service,running}:{service:Service|'All';running:boolean}){
 return <>{routes.filter(r=>service==='All'||r.service===service).map((r,i)=><FlowPipe key={i} points={r.points} color={serviceColors[r.service]} running={running}/>)}
 {(service==='All'||service==='Utilities')&&<FlowPipe points={[[1.7,.25,-4],[1.7,.25,-2.7],[-.8,.25,-2.7],[-.8,1.95,0]]} color='#b6935e' running={false}/>}</>;
}
