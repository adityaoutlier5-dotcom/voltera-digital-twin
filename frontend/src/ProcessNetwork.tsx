import {visualRate,waterState} from './waterMath';
import {brushed} from './hardware';
import type {Frame} from './BatchBar';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {type Service,serviceColors} from './plantCatalog';
type Vec=[number,number,number];
const cable:Vec[]=[[1.7,.25,-4],[1.7,.25,-2.7],[-.8,.25,-2.7],[-.8,.25,-1.1],[-.8,1.95,-1.1],[-.8,1.95,0]];
const feeds:{metric:string;points:Vec[]}[]=[
 {metric:'pv_output_kw',points:[[1.15,.62,3.23],[1.15,.11,3.23],[1.15,.11,1.28],[.38,.11,1.28],[.38,.11,-4],[1.7,.11,-4]]},
 {metric:'wind_output_kw',points:[[6.66,.16,-3.7],[6.66,.16,-4.28],[1.7,.16,-4.28],[1.7,.16,-4]]},
 {metric:'battery_kw',points:[[3.82,.38,3.23],[3.82,.13,3.23],[2.68,.13,3.23],[2.68,.13,-4],[1.7,.13,-4]]},
];
const routes:{service:Service;inlet?:boolean;returning?:boolean;points:Vec[]}[]=[
 {service:'Water',inlet:true,points:[[-6,.45,-1.3],[-6,.45,-.88],[-6,2.98,-.88],[-6,2.98,1.7],[-6,2.54,1.7]]},
 {service:'Water',points:[[-5.58,.65,1.7],[-4.56,.65,1.7]]},
 {service:'Water',points:[[-4.35,1.23,1.7],[-4.35,1.57,1.7],[-3.37,1.57,1.7],[-3.37,1.28,1.7],[-1.6,1.28,1.7],[-1.6,1.28,.5]]},
 {service:'Hydrogen',points:[[-.3,1.6,0],[1.5,1.6,0],[1.5,3.1,0],[2.5,3.1,0],[2.5,1.6,0],[3.7,1.6,0],[3.7,1.6,-1.8],[3.7,.45,-1.8]]},
 {service:'Hydrogen',points:[[3.7,2.9,-2.5],[4.6,2.9,-2.5],[4.6,.95,-2.5],[4.6,.95,.72],[4.5,.95,.72],[4.5,1.57,.72]]},
 {service:'Hydrogen',points:[[4,1.8,.72],[4,2.15,.72],[5.1,2.15,.72],[5.1,3.85,.72],[6.7,3.85,.72],[6.7,3.85,0]]},
 {service:'Oxygen',points:[[-2.9,1.5,0],[-3.4,1.5,0],[-3.4,1.5,-1.3],[-4,1.5,-1.3],[-4,3.1,-1.3],[-7.3,3.1,-1.3],[-7.3,3.1,-3.7]]},
 {service:'Utilities',points:[[-5,.65,-4.5],[-4.16,.65,-4.5]]},
 {service:'Utilities',points:[[-3.95,1.24,-4.5],[-3.95,1.53,-4.5],[-3.95,1.53,-3.6],[-3.95,.65,-3.6],[-2.2,.65,-3.6],[-2.2,1.8,-3.6]]},
 {service:'Utilities',points:[[-1,1.8,-3.6],[-1,1.8,-2.8],[-2.5,1.8,-2.8],[-2.5,.6,-2.8],[-2.5,.6,-.5]]},
 {service:'Utilities',points:[[-.6,.6,-.5],[-.6,.6,-2.4],[-.6,.35,-2.4],[-5,.35,-2.4],[-5,.35,-4.6]]},
 {service:'Water',returning:true,points:[[-4,.51,-1.3],[-4,.51,-.45],[-3.18,.51,-.45],[-3.18,.51,.84],[-.84,.51,.84],[-.84,.51,2.47],[-3.03,.51,2.47],[-3.03,.65,2.47],[-3.03,.65,3.23],[-2.81,.65,3.23]]},
 {service:'Water',returning:true,points:[[-2.6,1.24,3.23],[-2.6,1.54,3.23],[-3.185,1.54,3.23],[-3.185,.65,3.23],[-6,.65,3.23],[-6,.65,2.12]]},
];
function FlowPipe({points,color,running,speed,rate=0,overlay=false,reverse=false}:{reverse?:boolean;speed:number;rate?:number;points:Vec[];color:string;running:boolean;overlay?:boolean}){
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
 const isCable=points===cable||feeds.some(f=>f.points===points);
 const geometry=useMemo(()=>new THREE.TubeGeometry(curve,Math.max(48,Math.ceil(curve.getLength()*22)),.073,32,false),[curve]);
 const bands=useMemo(()=>{
  // A moving enamel-coloured inset follows the UV length of the tube across bends.
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  const cross=ctx.createLinearGradient(0,0,0,128);
  for(const [at,alpha] of [[0,0],[.16,0],[.18,.6],[.24,.9],[.72,.94],[.81,.7],[.84,0],[1,0]]){
   cross.addColorStop(at,'rgba(255,255,255,'+alpha+')');
  }
  ctx.fillStyle=cross;ctx.fillRect(0,0,256,128);
  ctx.globalCompositeOperation='source-in';
  const length=ctx.createLinearGradient(0,0,256,0);
  length.addColorStop(0,color);length.addColorStop(.3,color);length.addColorStop(.85,'#edfdff');length.addColorStop(1,color);
  ctx.fillStyle=length;ctx.fillRect(0,0,256,128);
  ctx.globalCompositeOperation='source-over';
  ctx.lineWidth=13;ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.moveTo(166,32);ctx.lineTo(206,64);ctx.lineTo(166,96);ctx.stroke();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(Math.max(1,curve.getLength()*1.15),3);
  map.anisotropy=8;
  return map;
 },[curve,color]);
 useEffect(()=>()=>{bands.dispose();geometry.dispose()},[bands,geometry]);
 useFrame((_,delta)=>{
  if(running&&rate>0)bands.offset.x=(bands.offset.x-(reverse?-1:1)*Math.min(delta,.09)*visualRate(rate,speed))%1;
 });
 return <group><mesh castShadow receiveShadow geometry={geometry}>
  <meshPhysicalMaterial color={isCable?'#262c31':'#a6b1bc'} metalness={isCable?.13:.985} roughness={isCable?.62:.21} roughnessMap={brushed} envMapIntensity={1.05} bumpMap={isCable?null:brushed} bumpScale={.0006} clearcoat={isCable?0:.23} clearcoatRoughness={.16}/>
 </mesh>
 {overlay&&rate>0&&<mesh geometry={geometry} renderOrder={1}>
  <meshBasicMaterial map={bands} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} toneMapped={false}/>
 </mesh>}
 {points.slice(1).map((pt,i)=>{
   const from=new THREE.Vector3(...points[i]),to=new THREE.Vector3(...pt);
   if(from.distanceTo(to)<1.1||isCable)return null;
   const direction=to.clone().sub(from).normalize();
   return <group key={i} position={from.lerp(to,.48)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction)}>
    <mesh castShadow><cylinderGeometry args={[.089,.089,.22,32]}/><meshStandardMaterial color="#606977" metalness={.88} roughness={.24}/></mesh>
    <mesh><cylinderGeometry args={[.091,.091,.068,32]}/><meshStandardMaterial color={color} roughness={.44}/></mesh>
    {[-1,1].map(k=><group key={k}>
     <mesh castShadow position={[0,k*.102,0]}><cylinderGeometry args={[.115,.115,.065,8]}/><meshStandardMaterial color={color===serviceColors.Utilities?"#df8754":"#b9c4cc"} metalness={.96} roughness={.22}/></mesh>
     <mesh position={[0,k*.144,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.074,.007,6,28]}/><meshStandardMaterial color="#89939b" metalness={.92} roughness={.38}/></mesh>
    </group>)}
   </group>;
 })}
 </group>;
}
const delivery:Vec[]=[[6.7,3.85,0],[6.7,3.85,1.1],[6.7,1.15,1.1],[6.7,1.15,2.74]];
export default function ProcessNetwork({service,running,overlay,frame}:{frame:Frame;overlay:boolean;service:Service|'All';running:boolean}){
 const water=waterState(frame);
 const rates={Hydrogen:frame.hydrogen_kg_h,Oxygen:frame.oxygen_kg_h/8,Water:water.outlet+(frame.return_kg_h||0),Utilities:frame.cooling_l_min/40};
 return <>
 {(service==='All'||service==='Hydrogen')&&<FlowPipe speed={frame.speed} points={delivery} color={serviceColors.Hydrogen} overlay={overlay&&running} rate={frame.delivery_kg_h} running={running}/>}
 {routes.map((r,i)=>(service==='All'||r.service===service)&&<FlowPipe speed={frame.speed} rate={r.inlet?water.inlet:r.returning?frame.return_kg_h:rates[r.service]} key={i} overlay={overlay&&running} points={r.points} color={r.service==='Water'?'#0092ed':serviceColors[r.service]} running={running}/>)}
 {(service==='All'||service==='Utilities')&&feeds.map(f=><FlowPipe key={f.metric} speed={frame.speed} points={f.points} color='#ffbf4b' overlay={overlay&&running} rate={Math.abs(frame[f.metric])/10} reverse={frame[f.metric]<0} running={running}/>)}
 {(service==='All'||service==='Utilities')&&<FlowPipe speed={frame.speed} points={cable} color='#cf7948' overlay={overlay&&running} rate={frame.stack_power_kw/35} running={running}/>}</>;
}
