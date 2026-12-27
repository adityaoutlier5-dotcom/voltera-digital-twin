import {layoutAssembly,driveAssembly} from './assembly';
import {motion,reading} from './twinMotion';
import {Hardware,brushed} from './Fabrication';
import {GasVolume,Particles} from './GasVolume';
import {visualRate} from './waterMath';
import WaterVolume from './WaterVolume';
import type {Frame} from './BatchBar';
import {useFrame} from '@react-three/fiber';
import {useEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import {CoolingFan} from './PlantEnvironment';
import {type Asset,assetInFault,serviceColors} from './plantCatalog';
// Soft footprint supplements the directional shadow beneath each skid.
const contact=new THREE.DataTexture(new Uint8Array(64*64*4),64,64);
for(let i=0;i<4096;i++){
 const radius=Math.pow(Math.abs((i%64-31.5)/32),4)+Math.pow(Math.abs((Math.floor(i/64)-31.5)/32),4);
 contact.image.data.set([255,255,255,Math.round(200*Math.max(0,1-radius)**2)],4*i);
}
contact.magFilter=THREE.LinearFilter;contact.needsUpdate=true;
type Vec=[number,number,number];
export function Box({pos=[0,0,0],size=[1,1,1],color='#8099a7',metal=.6}:{pos?:Vec,size?:Vec,color?:string,metal?:number}){
 return <mesh position={pos} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} metalness={color==='#eeede6'?.1:metal} roughness={.39}/></mesh>;
}
function Cylinder({pos=[0,0,0],radius=.5,height=2,color='#a5bdc7',horizontal=false}:{pos?:Vec,radius?:number,height?:number,color?:string,horizontal?:boolean}){
 return <mesh position={pos} rotation={horizontal?[0,0,Math.PI/2]:[0,0,0]} castShadow receiveShadow><cylinderGeometry args={[radius,radius,height,radius>.3?64:20]}/><meshStandardMaterial color={color} metalness={color==='#d4d6d5'||color==='#a5bdc7'?.86:.24} roughnessMap={brushed} roughness={.34}/></mesh>;
}
function Ring({pos,radius,color='#556f7b',rotation=[Math.PI/2,0,0]}:{pos:Vec,radius:number,color?:string,rotation?:Vec}){
 return <mesh position={pos} rotation={rotation} castShadow><torusGeometry args={[radius,.028,8,32]}/><meshStandardMaterial color={color} metalness={.75} roughness={.3}/></mesh>;
}
function Flange({x,y=1,radius=.47}:{x:number,y?:number,radius?:number}){
 return <group><Cylinder pos={[x,y,0]} radius={radius} height={.09} horizontal/>{Array.from({length:8},(_,i)=>{const angle=i*Math.PI/4;return <Cylinder key={i} pos={[x,y+Math.cos(angle)*radius*.8,Math.sin(angle)*radius*.8]} radius={.035} height={.14} color='#263f4d' horizontal/>;})}</group>;
}
function Face({id,pos,width,display,scale=100,unit="%"}:{scale?:number;unit?:string;display?:string,id?:string,pos:Vec,width:number}){
 const texture=useMemo(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=id?128:256;
  const ctx=canvas.getContext('2d')!;
  if(id){
   ctx.fillStyle='#142635';ctx.fillRect(0,0,256,128);
   ctx.strokeStyle='#c0c9cb';ctx.lineWidth=4;ctx.strokeRect(4,4,248,120);
   ctx.textAlign='center';ctx.fillStyle='#cbd6d9';ctx.font='bold 22px Arial';ctx.fillText(display?'SIM  /  '+id:'V O L T E R A',128,40);
   ctx.fillStyle='white';ctx.font='bold 46px Arial';if(display)ctx.fillStyle='#a3f6ca';ctx.fillText(display||id,128,95,224);
  }else{
   ctx.translate(128,128);ctx.fillStyle='#f2f1e9';ctx.fillRect(-128,-128,256,256);
   ctx.fillStyle='#152937';
   for(let i=0;i<=40;i++){
    ctx.save();ctx.rotate((i-20)*Math.PI/26);
    ctx.fillRect(-2,-116,4,i%5?10:24);ctx.restore();
   }
   ctx.font='bold 17px Arial';ctx.textAlign='center';
   for(let i=0;i<=4;i++){
    const angle=(i-2)*10*Math.PI/26;
    ctx.fillText(String(i*scale/4),76*Math.sin(angle),-76*Math.cos(angle)+6);
   }
   ctx.font='bold 19px Arial';ctx.fillText(unit,0,38);
   ctx.font='bold 15px Arial';ctx.fillText('SIM',0,72);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;return map;
 },[id,display,scale,unit]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 return <mesh position={pos}>{id?<planeGeometry args={[width,width/2]}/>:<circleGeometry args={[width/2,40]}/>}<meshBasicMaterial map={texture} toneMapped={false}/></mesh>;
}
function Beacon({height}:{height:number}){
 const glow=useRef<THREE.MeshBasicMaterial>(null);
 useFrame(({clock})=>{if(glow.current)glow.current.opacity=.42+.24*Math.sin(clock.elapsedTime*4);});
 return <group>
  <mesh position={[0,.16,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.96,1.04,60]}/><meshBasicMaterial color="#ff233a" side={THREE.DoubleSide} toneMapped={false}/></mesh>
  <group position={[.64,height,0]}>
   <mesh renderOrder={71}><sphereGeometry args={[.22,24,16]}/><meshBasicMaterial color="#ff1734" depthTest={false} depthWrite={false} transparent toneMapped={false}/></mesh>
   <mesh renderOrder={72}><sphereGeometry args={[.35,24,16]}/><meshBasicMaterial ref={glow} color="#ff1734" depthTest={false} depthWrite={false} transparent toneMapped={false}/></mesh>
   {[.065,-.095].map(y=><mesh key={y} position={[0,y,0]} scale={[1,y>0?2.7:1,1]} renderOrder={73}><sphereGeometry args={[.029,12,10]}/><meshBasicMaterial color="white" transparent depthTest={false} toneMapped={false}/></mesh>)}
  </group>
 </group>;
}
function Gauge({pos,value,unit='bar',scale=40}:{pos:Vec;value:number;unit?:string;scale?:number}){
 const theta=(.5-THREE.MathUtils.clamp(value/scale,0,1))*40*Math.PI/26;
 return <group position={pos}>
  <Cylinder height={.25} radius={.025} color="#b58a46"/>
  <mesh position={[0,.18,.02]} rotation={[Math.PI/2,0,0]} castShadow><cylinderGeometry args={[.13,.13,.072,40]}/><meshStandardMaterial color='#41464a' metalness={.75} roughness={.24}/></mesh>
  <Face pos={[0,.18,.057]} width={.226} unit={unit} scale={scale}/>
  <mesh position={[0,.18,.057]}><torusGeometry args={[.119,.011,8,48]}/><meshStandardMaterial color="#e5e6e5" metalness={.94} roughness={.19}/></mesh>
  {Number.isFinite(value)&&<group position={[0,.18,.061]} rotation={[0,0,theta]}>
   <mesh position={[0,.036,0]}><boxGeometry args={[.005,.119,.002]}/><meshBasicMaterial color="#af2620"/></mesh>
   <mesh><circleGeometry args={[.011,20]}/><meshBasicMaterial color="#202328"/></mesh>
  </group>}
 </group>;
}
function Vessel({id,frame,kind,running=false,cutaway=false,level=0,x=0,color,height=2.5,ladder=false}:{running?:boolean;cutaway?:boolean;frame:Frame;kind:Asset['type'];id:string,level?:number,x?:number,color:string,height?:number,ladder?:boolean}){
 const gauge=kind==='tank'?{value:frame.water_level_pct,unit:'%',scale:100}
  :kind==='storage'?{value:frame.tank_bar,unit:'bar',scale:400}
  :kind==='treatment'?{value:frame.inlet_kg_h,unit:'kg/h',scale:200}
  :{value:frame.pressure_bar,unit:'bar',scale:40};
 return <group position={[x,0,0]}><Hardware kind={kind} height={height}/>
 {cutaway?<WaterVolume frame={frame} height={height} running={running}/>:<Cylinder pos={[0,height/2+.3,0]} height={height} radius={.48} color={color}/>}
 {[.3,height+.3].map(y=><mesh key={y} position={[0,y,0]} scale={[1,.45,1]} castShadow><sphereGeometry args={[.48,56,24,0,Math.PI*2,y===.3?Math.PI/2:0,Math.PI/2]}/><meshStandardMaterial color={color} metalness={color==='#d4d6d5'?.86:.24} roughnessMap={brushed} roughness={.34}/></mesh>)}<Cylinder pos={[0,height+.55,0]} height={.3} radius={.09}/><Gauge {...gauge} pos={[.32,height*.72,.44]}/><Box pos={[0,height*.5,.493]} size={[.36,.2,.02]} color='#264759'/><Face id={id} pos={[0,height*.5,.505]} width={.35}/>
 <Cylinder pos={[0,height+.42,0]} height={.046} radius={.173} color="#65737c"/>
 <Cylinder pos={[0,height+.48,0]} height={.032} radius={.158} color="#a4afb4"/>
 {[-1,1].map(k=><group key={k}>
  <mesh position={[k*.24,height+.53,0]}><torusGeometry args={[.063,.017,8,20]}/><meshStandardMaterial color="#858f97" roughness={.3} metalness={.72}/></mesh>
  <Cylinder pos={[k*.41,.32,.31]} radius={.032} height={.35} color="#586b76"/>
  <Cylinder pos={[k*.41,.16,.31]} radius={.068} height={.045} color="#adb5ba"/>
 </group>)}
 {ladder&&<>
 {[-1.14,-.59].map(x=><group key={x}>
  <Box pos={[x,1.6,.58]} size={[.05,3.16,.05]} color="#c9d2d3"/>
  <Box pos={[x,1.6,-.37]} size={[.05,3.16,.05]} color="#c9d2d3"/>
  <Box pos={[x,3.18,.1]} size={[.05,.05,1]} color="#ffbd32"/>
 </group>)}
 <Box pos={[-.865,2.22,0]} size={[.6,.08,.8]} color="#657887"/>
 {Array.from({length:8},(_,i)=><Box key={i} pos={[-.865,.355+i*.27,.58]} size={[.55,.04,.085]} color="#ffbd32"/>)}
 <Box pos={[-.31,.3+height/2,.5]} size={[.108,height,.06]} color="#142634"/>
 {!cutaway&&level>0&&<mesh position={[-.31,.3+height*.5*level,.54]}><boxGeometry args={[.075,height*level,.03]}/><meshBasicMaterial color="#3bcaff"/></mesh>}
 {Array.from({length:11},(_,i)=><Box key={i} pos={[-.405,.3+height*.1*i,.52]} size={[i%5?.045:.09,.014,.02]} color="#20313c"/>)}
 </>}
 </group>;
}
const blade=new THREE.Shape();
blade.moveTo(.038,-.024);
blade.bezierCurveTo(.117,-.076,.218,-.092,.279,-.035);
blade.quadraticCurveTo(.285,.015,.26,.081);
blade.bezierCurveTo(.204,.024,.117,.008,.038,.026);
blade.closePath();
const bladeOptions={depth:.019,bevelSegments:2,bevelSize:.003,bevelThickness:.002};
function Motor({color,speed,id}:{color:string;speed:number;id:string}){
 const rotor=useRef<THREE.Group>(null);
 useFrame((_,dt)=>{if(rotor.current)rotor.current.rotation.x+=Math.min(dt,.05)*speed;});
 return <>
 <group position={[.76,.65,0]}>
  <Cylinder horizontal height={.06} radius={.307} color="#142737"/>
  <group ref={rotor}>
   {Array.from({length:7},(_,i)=><group key={i} rotation={[i*Math.PI*2/7,0,0]}><mesh position={[.046,0,0]} rotation={[0,Math.PI/2,0]}><extrudeGeometry args={[blade,bladeOptions]}/><meshStandardMaterial color="#b2bdc5" metalness={.75} roughness={.32}/></mesh></group>)}
  </group>
  <Cylinder horizontal pos={[.09,0,0]} height={.044} radius={.085} color="#40576a"/>
  <Cylinder horizontal pos={[.126,0,0]} height={.018} radius={.074} color="#173753"/>
 </group><Cylinder pos={[.25,.65,0]} radius={.32} height={.95} horizontal color={color}/><Box pos={[.4,1,0]} size={[.34,.18,.28]} color='#314f60'/><Face id={id} pos={[.196,.65,.379]} width={.307}/><Flange x={-.76} y={.65} radius={.27}/><Cylinder pos={[-.55,1.03,0]} radius={.12} height={.48} color={color}/><Box pos={[0,.22,0]} size={[1.5,.27,.95]} color='#345361'/></>;}
function BlenderEquipment({source,partName,explode,tint,asset,frame,running,speed,telemetry}:{
 source:THREE.Object3D;partName:string;explode:boolean;tint?:string;asset:Asset;frame:Frame;running:boolean;speed:number;telemetry:boolean
}){
 const {id,type}=asset;
 const cutaway=telemetry&&!partName&&!explode&&['tank','storage','separator'].includes(type);
 const gasSpeed=running?visualRate(frame.hydrogen_kg_h,frame.speed):0;
 const oxygenSpeed=running?visualRate(frame.oxygen_kg_h/8,frame.speed):0;
 const state=motion(frame,running);
 const rig=useMemo(()=>layoutAssembly(source,partName,explode,cutaway),[source,partName,explode,cutaway]);
 const {model,materials}=rig;
 useEffect(()=>()=>materials.forEach(m=>m.dispose()),[materials]);
 useEffect(()=>{
  materials.forEach((m,base)=>{
   m.color.copy(base.color);
   if(tint)m.color.lerp(new THREE.Color(tint),.74);
  });
 },[materials,tint]);
 useFrame((_,dt)=>driveAssembly(rig,state,frame,type,speed,running?Math.min(dt,.05):0));
 const height=({tank:2,storage:3.2,separator:2.5,purifier:2.35,treatment:1.7} as Partial<Record<Asset['type'],number>>)[type];
 const pair=type==='purifier'||type==='treatment';
 const offsets=type==='storage'?[-.57,.57]:pair?[-.48,.48]:[0];
 const level=THREE.MathUtils.clamp(frame.water_level_pct/100,0,1);
 const current=THREE.MathUtils.clamp(frame.current_a/500,0,1);
 return <>
  <primitive object={model} dispose={null}/>
  {!explode&&!partName&&<>
  {type==='battery'&&<>
   <Face id={id} pos={[0,1.51,.55]} display={reading(asset,frame)} width={.46}/>
   <Box pos={[0,1.34,.54]} size={[1,.048,.014]} color='#132233'/>
   {frame.battery_capacity_kwh>0&&frame.battery_kwh>0&&<group position={[-.5,1.34,.558]} scale={[Math.min(1,frame.battery_kwh/frame.battery_capacity_kwh),1,1]}>
    <Box pos={[.5,0,0]} size={[1,.048,.015]} color='#a6ef55'/>
   </group>}
  </>}
  {type==='solar'&&<Face id={id} pos={[0,.54,.27]} display={reading(asset,frame)} width={.44}/>}
  {type==='filter'&&<Face id={id} pos={[0,.65,.398]} display={reading(asset,frame)} width={.35}/>}
  {id==='EC-101'&&<Face id={id} pos={[.45,0,.216]} display={reading(asset,frame)} width={.36}/>}
  {cutaway&&type==='storage'&&[-.57,.57].map(x=><group key={x} position={[x,0,0]}><GasVolume frame={frame} running={running} storage/></group>)}
  {cutaway&&type==='separator'&&<GasVolume frame={frame} running={running} storage={false} oxygen={id==='O2-101'}/>}
  {cutaway&&type==='tank'&&<WaterVolume frame={frame} height={2} running={running}/>}
  {!cutaway&&type==='tank'&&level>0&&<Box pos={[-.31,.2+.8*level,.5]} size={[.072,1.6*level,.02]} color="#3bcaff"/>}
  {height&&offsets.map(x=><group key={x} position={[x,0,0]}>
   <Gauge pos={[.26,height*.72,.44]} {...(type==='tank'?{value:frame.water_level_pct,unit:'%',scale:100}
    :type==='storage'?{value:frame.tank_bar,scale:400}
    :type==='treatment'?{value:frame.inlet_kg_h,unit:'kg/h',scale:200}
    :{value:frame.pressure_bar})}/>
   <Face id={id} pos={[0,height*.5,offsets.length===2?.455:.515]} width={.35}/>
  </group>)}
  {pair&&<Face id={id} pos={[0,1.12,.76]} width={.42} display={type==='purifier'?(frame.purity_pct?.toFixed(2)??'—')+' %':(frame.outlet_us_cm?.toFixed(2)??'—')+' µS/cm'}/>}
  {type==='stack'&&<>
   {telemetry&&[-1,1].map(side=>{
    const rate=side>0?gasSpeed:oxygenSpeed;
    const color=side>0?'#b3fa65':'#ffad61';
    return <group key={side} position={[side*.94,.86,.624]}>
     <Box color="#122637" pos={[0,.354,0]} size={[.28,.739,.032]}/>
     <mesh position={[0,.354,.024]}><boxGeometry args={[.23,.688,.012]}/><meshStandardMaterial color={color} transparent opacity={rate>0?.23:.055} depthWrite={false}/></mesh>
     {rate>0&&<group position={[0,.014,.053]}><Particles count={22} radius={.098} height={.67} speed={rate*1.9} mode="stack" color={color}/></group>}
    </group>
   })}
   <Face id={id} display={frame.stack_voltage_v.toFixed(1)+' V'} pos={[.57,1.28,.65]} width={.59}/>
   {current>0&&<Box pos={[-1.3+1.3*current,.41,.79]} size={[2.6*current,.04,.02]} color="#adf466"/>}
  </>}
  {type==='exchanger'&&<Gauge value={frame.coolant_c} unit="°C" scale={100} pos={[0,1.5,0]}/>}
  {(type==='pump'||type==='compressor')&&<Face id={id} display={reading(asset,frame)} pos={[.28,1,.164]} width={.3}/>}
  {type==='compressor'&&[-.5,.5].map(x=><Gauge key={x} value={x<0?frame.pressure_bar:frame.compressor_out_bar} scale={x<0?40:400} pos={[x,1.75,-.28]}/>)}
  {type==='cabinet'&&<Face id={id} display={frame.stack_power_kw.toFixed(2)+' kW'} pos={[-.35,1.4,.52]} width={.4}/>}
  {type==='meter'&&id!=='EC-101'&&<Face id={id} display={reading(asset,frame)} pos={[0,.48,.12]} width={.35}/>}
  {type==='detector'&&<Face id={id} display={frame.hydrogen_concentration_pct.toFixed(2)+' %'} pos={[0,1.8,.2]} width={.31}/>}
  </>}
 </>;
}

export default function EquipmentModel({source,isolated=false,partName="",explode,xray,heat,alarming,frame,telemetry,asset,selected,onSelect,fault,labels,running}:{source?:THREE.Object3D;isolated?:boolean;partName?:string;explode:boolean;xray:boolean;heat:boolean;alarming:boolean;frame:Frame;telemetry:boolean;asset:Asset,selected:string,onSelect:(id:string)=>void,fault:string,labels:boolean,running:boolean}){
 const root=useRef<THREE.Group>(null);
 useEffect(()=>{
  if(!root.current)return;
  const restore:(()=>void)[]=[];
  root.current.traverse(obj=>{
   if(!(obj instanceof THREE.Mesh)||!(obj.material instanceof THREE.MeshStandardMaterial))return;
   const mat=obj.material;
   if(xray){
    const opacity=mat.opacity,transparent=mat.transparent,depth=mat.depthWrite;
    mat.transparent=true;mat.opacity=.32;mat.depthWrite=false;mat.needsUpdate=true;
    restore.push(()=>{mat.opacity=opacity;mat.transparent=transparent;mat.depthWrite=depth;mat.needsUpdate=true});
   }
  });
  if(explode&&!source)for(const part of root.current.children){
   if(part instanceof THREE.Sprite)continue;
   const pos=part.position.clone();
   part.position.x*=1.48;part.position.z*=1.55;part.position.y*=1.36;
   restore.push(()=>{part.position.copy(pos)});
  }
  return()=>restore.forEach(fn=>fn());
 },[xray,explode,asset,source,telemetry,partName]);
 const thermal=heat&&['stack','cooler','exchanger','storage'].includes(asset.type);
 const tc=asset.type==='stack'?frame.temperature_c:asset.type==='storage'?frame.tank_c:frame.coolant_c;
 const active=asset.id===selected,bad=alarming||assetInFault(asset,fault),c=bad?'#e83038':thermal?'#'+new THREE.Color().setHSL(.6*(1-THREE.MathUtils.clamp((tc-20)/65,0,1)),.78,.55).getHexString():asset.type==='storage'?'#f2f1e9':asset.type==='treatment'?'#215889':asset.type==='stack'?'#455362':asset.type==='cooler'?'#bfc6c6':'#d4d6d5';
 const state=motion(frame,running);
 const speed=asset.id==='P-103'?state.recovery:asset.id==='P-102'?state.coolant:asset.id==='P-101'?state.feed:state.compressor;
 const small=['valve','meter','detector','vent'].includes(asset.type);
 return <group ref={root} name={'equipment-'+asset.id} position={asset.pos} onClick={e=>{e.stopPropagation();onSelect(asset.id);}} onPointerOver={e=>{e.stopPropagation();document.body.style.cursor='pointer';}} onPointerOut={()=>document.body.style.cursor='auto'}>
 {!partName&&bad&&<Beacon height={small?1.3:asset.type==='storage'?4.3:2.6}/>}
 {!isolated&&!partName&&!small&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,-.034,0]} raycast={()=>{}}>
  <planeGeometry args={asset.type==='stack'?[4.35,3.16]:[3,2.57]}/>
  <meshBasicMaterial transparent color="#181c20" map={contact} depthWrite={false} toneMapped={false}/>
 </mesh>}
 {source
  ? <BlenderEquipment partName={partName} explode={explode} tint={thermal||bad?c:undefined} source={source} asset={asset} frame={frame} running={running} speed={speed} telemetry={telemetry}/>
  : <>
 {!['storage','separator','treatment','purifier','tank'].includes(asset.type)&&<Hardware kind={asset.type}/>}
 {!small&&<Box pos={[0,.06,0]} size={asset.type==='stack'?[3,.12,2]:[1.9,.12,1.6]} color={active?'#3e4b4c':'#263e4b'}/>}
 {asset.type==='stack'&&<>
 <mesh position={[0,.41,.78]}><boxGeometry args={[2.6,.04,.02]}/><meshBasicMaterial color="#192b38"/></mesh>
 {frame.current_a>0&&<mesh position={[-1.3+1.3*frame.current_a/500,.41,.8]}><boxGeometry args={[2.6*frame.current_a/500,.04,.02]}/><meshBasicMaterial color="#adf466"/></mesh>}
 <Box pos={[0,.34,0]} size={[2.9,.5,1.55]} color='#253346'/>
 {[-1.35,1.35].map(x=><Box key={x} pos={[x,1.12,0]} size={[.18,1.3,1.35]} color={c}/>)}
 {[-.8,.8].map((x,i)=><group key={x}><Cylinder pos={[x,1.83,0]} radius={.1} height={.3} color={i?'#cc705c':'#476573'}/><Box pos={[x,2,0]} size={[.36,.07,.2]} color='#d4b477'/></group>)}<Box pos={[0,1.2,.57]} size={[.65,.3,.025]} color='#233f4d'/><Face id={asset.id} pos={[0,1.2,.585]} width={.59}/></>}
 {asset.type==='storage'&&<><Vessel kind={asset.type} frame={frame} id={asset.id} x={-.57} color={c} height={3.2}/><Vessel kind={asset.type} frame={frame} id={asset.id} x={.57} color={c} height={3.2}/>{[.5,2.6].map(y=><Box key={y} pos={[0,y,.5]} size={[1.9,.08,.08]} color='#63808b'/>)}<Cylinder pos={[0,3.85,0]} radius={.06} height={1.15} horizontal color='#bac1c6'/></>}
 {(asset.type==='tank'||asset.type==='separator')&&<Vessel running={running} cutaway={telemetry&&asset.type==='tank'} kind={asset.type} frame={frame} level={frame.water_level_pct/100} id={asset.id} color={c} height={asset.type==='tank'?2:2.5} ladder={asset.type==='tank'}/>}
 {(asset.type==='treatment'||asset.type==='purifier')&&<><Vessel kind={asset.type} frame={frame} id={asset.id} x={-.48} color={c} height={asset.type==='purifier'?2.35:1.7}/><Vessel kind={asset.type} frame={frame} id={asset.id} x={.48} color={c} height={asset.type==='purifier'?2.35:1.7}/><Box pos={[0,1.05,.65]} size={[.7,.65,.12]} color='#274452'/><Box pos={[0,1.15,.72]} size={[.45,.18,.02]} color='#20282e'/><Face id={asset.id} display={asset.type==='purifier'?(frame.purity_pct?.toFixed(2)??'—')+' %':(frame.outlet_us_cm?.toFixed(2)??'—')+' µS/cm'} pos={[0,1.15,.732]} width={.36}/><Cylinder pos={[0,.45,.7]} radius={.065} height={1.2} horizontal/></>}
 {asset.type==='exchanger'&&<><Cylinder pos={[0,1,0]} radius={.43} height={1.8} horizontal color={c}/>{[-.95,.95].map(x=><Flange key={x} x={x} radius={.53}/>)}{[-.6,.6].map(x=><group key={x}><Box pos={[x,.4,0]} size={[.18,.65,.9]} color='#466576'/><Cylinder pos={[x,1.55,0]} radius={.11} height={.48}/></group>)}<Gauge value={frame.coolant_c} unit="°C" scale={100} pos={[0,1.5,0]}/></>}
 {asset.type==='cooler'&&<><Box pos={[0,.9,0]} size={[1.8,1.4,1.2]} color={c}/>{[-.45,.45].map(x=><group key={x}><CoolingFan speed={Math.min(12,Math.abs(frame.cooling_kw)*1.5)} position={[x,1.63,0]} running={running}/><Ring pos={[x,1.65,0]} radius={.34}/></group>)}{Array.from({length:8},(_,i)=><Box key={i} pos={[0,.35+i*.16,.62]} size={[1.65,.05,.03]} color='#324f5f'/>)}</>}
 {asset.type==='pump'&&<Motor id={asset.id} speed={speed} color='#205694'/>}
 {asset.type==='compressor'&&<><Motor id={asset.id} speed={speed} color='#385b81'/>{[-.5,.5].map(x=><group key={x}><Cylinder pos={[x,1.25,-.28]} height={.75} radius={.24} color={c}/>{[1.1,1.3,1.5].map(y=><Ring key={y} pos={[x,y,-.28]} radius={.25}/>)}<Gauge value={x<0?frame.pressure_bar:frame.compressor_out_bar} scale={x<0?40:400} pos={[x,1.75,-.28]}/></group>)}<Cylinder pos={[0,1.8,-.28]} height={1.35} radius={.065} horizontal color='#bcc6ca'/></>}
 {asset.type==='cabinet'&&<><Box pos={[0,.9,0]} size={[1.35,1.8,.7]} color={c}/>{[-.35,.35].map(x=><group key={x}><Box pos={[x,.92,.36]} size={[.62,1.55,.025]} color='#eeede6'/><Box pos={[x+.2,.9,.39]} size={[.03,.24,.025]} color='#263f4d'/>{[.3,.4,.5].map(y=><Box key={y} pos={[x,y,.39]} size={[.42,.035,.015]} color='#284250'/>)}</group>)}<Box pos={[-.35,1.4,.39]} size={[.38,.25,.025]} color='#173842'/><Face id={asset.id} display={frame.stack_power_kw.toFixed(2)+' kW'} pos={[-.35,1.4,.406]} width={.36}/></>}
 {asset.type==='valve'&&<><Cylinder radius={.16} height={.52} horizontal color={c}/>{[-.3,.3].map(x=><Flange key={x} x={x} y={0} radius={.2}/>)}<Cylinder pos={[0,.25,0]} radius={.035} height={.5}/><group rotation={[0,frame.valve_pct*Math.PI/200,0]}><Ring pos={[0,.52,0]} radius={.22} color='#eab35a'/><Box pos={[0,.52,0]} size={[.42,.025,.035]} color='#eab35a'/><Box pos={[0,.52,0]} size={[.035,.025,.42]} color='#eab35a'/><Cylinder pos={[0,.53,0]} radius={.06} height={.06} color="#706347"/></group></>}
 {asset.type==='meter'&&asset.id!=='EC-101'&&<><Cylinder radius={.1} height={.55} horizontal/>{[-.3,.3].map(x=><Flange key={x} x={x} y={0} radius={.16}/>)}<Cylinder pos={[0,.2,0]} radius={.035} height={.4}/><Box pos={[0,.48,0]} size={[.34,.28,.2]} color={c}/><Face id={asset.id} display={asset.id==='FT-101'?frame.water_kg_h.toFixed(2)+' kg/h':frame.pressure_bar.toFixed(1)+' bar'} pos={[0,.48,.104]} width={.31}/></>}
 {asset.type==='detector'&&<><Cylinder pos={[0,.9,0]} radius={.045} height={1.8}/><Box pos={[0,.1,0]} size={[.36,.2,.36]}/><Box pos={[0,1.8,0]} size={[.33,.42,.23]} color={c}/><Cylinder pos={[0,2.12,0]} radius={.11} height={.2} color={bad?'#fb745a':'#b9e975'}/><Face id={asset.id} display={frame.hydrogen_concentration_pct.toFixed(2)+' %'} pos={[0,1.8,.12]} width={.29}/></>}
 {asset.id==='EC-101'&&<Face id={asset.id} pos={[.45,0,.22]} display={reading(asset,frame)} width={.36}/>}
 {asset.type==='vent'&&<><Cylinder pos={[0,1.7,0]} radius={.1} height={3.4} color={c}/><Cylinder pos={[.2,3.35,0]} radius={.1} height={.42} horizontal color={c}/><Box pos={[0,.08,0]} size={[.65,.16,.65]} color='#496372'/></>}
 </>}
 {!isolated&&!partName&&active&&<mesh position={[0,small?-.1:.14,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[small?.45:1.15,small?.49:1.2,48]}/><meshBasicMaterial color={bad?'#ff8466':'#b4e875'} transparent opacity={.85}/></mesh>}
 {!isolated&&!partName&&telemetry&&!labels&&active&&
  <AssetLabel asset={asset} active bad={bad} reading={reading(asset,frame)}
   position={[0,asset.type==='wind'?5:asset.type==='vent'?3.9:asset.type==='storage'?4.45:asset.type==='detector'?2.7:small?1:asset.type==='separator'||asset.type==='purifier'?3.55:asset.type==='tank'?3.35:2.8,0]}/>}
 {!partName&&labels&&<AssetLabel asset={asset} active={active} bad={bad} position={[0,small?.8:.2,small?.45:1.05]}/>}
 </group>;
}


// Render labels inside WebGL so scene teardown never reparents React DOM nodes.
function AssetLabel({asset,active,bad,position,reading}:{reading?:string;asset:Asset;active:boolean;bad:boolean;position:Vec}){
 const texture=useMemo(()=>{
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=active?180:112;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle=reading?'#0c202deb':active?'#263e30':'#10232e';ctx.strokeStyle=reading&&!bad?serviceColors[asset.service]:bad?'#f38b70':active?'#b2d980':'#526d79';ctx.lineWidth=5;
  ctx.beginPath();ctx.roundRect(4,4,504,canvas.height-8,16);ctx.fill();ctx.stroke();
  ctx.fillStyle=bad?'#f38b70':serviceColors[asset.service];ctx.beginPath();ctx.arc(38,active?58:56,9,0,Math.PI*2);ctx.fill();
  ctx.font='600 44px Segoe UI, sans-serif';ctx.fillStyle=reading?serviceColors[asset.service]:active?'#d5edb3':'#d6e3e9';const caption=asset.id==='H2-101'?'STORED':asset.id==='EL-101'?'STACK':asset.id==='P-101'?'CAPACITY':'SIM';
  ctx.fillText(reading?caption+'  /  '+asset.id:asset.id,65,active?74:72,420);
  if(active){ctx.font=reading?'bold 58px Segoe UI':'28px Segoe UI';ctx.fillStyle='#e6faff';ctx.fillText(reading||asset.name,reading?64:26,148,430);}
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return map;
 },[asset,active,bad,reading]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 return <sprite position={position} scale={reading?[.143,.051,1]:[active?.14:.085,active?.049:.019,1]} renderOrder={50}><spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} sizeAttenuation={false}/></sprite>;
}
