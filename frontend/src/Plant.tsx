import {Component, useMemo, useRef, useState, type ReactNode} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import {OrbitControls, Html, Grid} from '@react-three/drei';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Maximize2, RotateCcw, Upload, Orbit, Tags, Scan, Box as CubeIcon} from 'lucide-react';
import PlantEnvironment, {CoolingFan} from './PlantEnvironment';

export const assets=[
 {id:'WT-101',name:'Water treatment',type:'treatment',pos:[-6,0,-2],metric:'water_kg_h',unit:'kg/h'},
 {id:'TK-101',name:'Feedwater tank',type:'tank',pos:[-6,0,1.7],metric:'water_level_pct',unit:'% · synthetic'},
 {id:'P-101',name:'Feedwater pump',type:'pump',pos:[-3.8,0,1.7],metric:'water_kg_h',unit:'kg/h'},
 {id:'EL-101',name:'PEM electrolyzer',type:'stack',pos:[-1.6,0,0],metric:'stack_voltage_v',unit:'V'},
 {id:'HX-101',name:'Heat exchanger',type:'cooler',pos:[-1.6,0,-3.6],metric:'cooling_kw',unit:'kW'},
 {id:'GS-101',name:'Gas–liquid separator',type:'separator',pos:[1.5,0,0],metric:'hydrogen_kg_h',unit:'kg/h'},
 {id:'PU-101',name:'Hydrogen purification',type:'treatment',pos:[3.7,0,-2.5],metric:'hydrogen_kg_h',unit:'kg/h · inlet'},
 {id:'C-101',name:'Hydrogen compressor',type:'pump',pos:[4,0,1],metric:'vibration_mm_s',unit:'mm/s · synthetic'},
 {id:'H2-101',name:'Hydrogen storage',type:'storage',pos:[6.7,0,0],metric:'hydrogen_concentration_pct',unit:'% · synthetic detector'},
 {id:'CL-101',name:'Cooling system',type:'cooler',pos:[-5,0,-4.6],metric:'temperature_c',unit:'°C · stack'}
];
type Asset=typeof assets[number];
function Box({pos=[0,0,0],size=[1,1,1],color='#8099a7',metal=.6}:{pos?:number[],size?:number[],color?:string,metal?:number}){
 return <mesh position={pos as [number,number,number]} castShadow receiveShadow><boxGeometry args={size as [number,number,number]}/><meshStandardMaterial color={color} metalness={metal} roughness={.35}/></mesh>;
}
function Cylinder({pos=[0,0,0],radius=.5,height=2,color='#a5bdc7',rotate=false}:{pos?:number[],radius?:number,height?:number,color?:string,rotate?:boolean}){
 return <mesh position={pos as [number,number,number]} rotation={rotate?[0,0,Math.PI/2]:[0,0,0]} castShadow><cylinderGeometry args={[radius,radius,height,32]}/><meshStandardMaterial color={color} metalness={.7} roughness={.3}/></mesh>;
}
function Vessel({x=0,color='#9eafb7',height=2.5}:{x?:number,color?:string,height?:number}){
 return <group position={[x,0,0]}><Cylinder pos={[0,height/2+.3,0]} height={height} radius={.48} color={color}/>{[.3,height+.3].map(y=><mesh key={y} position={[0,y,0]} scale={[1,.45,1]} castShadow><sphereGeometry args={[.48,24,16]}/><meshStandardMaterial color={color} metalness={.7} roughness={.3}/></mesh>)}{[.6,height*.8].map(y=><mesh key={y} position={[0,y,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.485,.035,8,32]}/><meshStandardMaterial color='#4d6974' metalness={.8} roughness={.3}/></mesh>)}<Cylinder pos={[0,.16,0]} height={.3} radius={.58} color='#344b59'/><Cylinder pos={[0,height+.55,0]} height={.3} radius={.12} color='#2de2ba'/></group>;
}
function Equipment({asset,selected,onSelect,fault,labels,running}:{asset:Asset,selected:string,onSelect:(id:string)=>void,fault:string,labels:boolean,running:boolean}){
 const active=asset.id===selected; const bad=(fault==='compressor'&&asset.id==='C-101')||(fault==='leak'&&asset.id==='H2-101');
 const c=bad?'#f27556':active?'#b9dc9a':'#b2c1c7';
 return <group position={asset.pos as [number,number,number]} onClick={e=>{e.stopPropagation();onSelect(asset.id)}} onPointerOver={()=>document.body.style.cursor='pointer'} onPointerOut={()=>document.body.style.cursor='auto'}>
  <Box pos={[0,.08,0]} size={asset.type==='stack'?[3,.16,2]:[1.9,.16,1.6]} color={active?'#276d68':'#243b4a'}/>
  {asset.type==='stack'?<><Box pos={[0,.4,0]} size={[2.8,.6,1.5]} color='#274650'/>{Array.from({length:19},(_,i)=><Box key={i} pos={[-1.15+i*.128,1.15,0]} size={[.08,1.05,1.1]} color={i%2?c:'#324e60'}/>)}{[-1.35,1.35].map(x=><Box key={x} pos={[x,1.15,0]} size={[.18,1.3,1.35]} color={c}/>)}<Box pos={[0,1.85,0]} size={[1,.18,.7]} color='#d1e3e6'/></>:
   asset.type==='storage'?<><Vessel x={-.57} color={c} height={3.2}/><Vessel x={.57} color={c} height={3.2}/></>:
   asset.type==='tank'||asset.type==='separator'?<Vessel color={c} height={asset.type==='tank'?2:2.7}/>:
   asset.type==='treatment'?<><Vessel x={-.45} color={c} height={1.7}/><Vessel x={.45} color={c} height={1.7}/><Box pos={[0,1.15,.65]} size={[.7,.8,.15]} color='#1d3b4c'/></>:
   asset.type==='cooler'?<><Box pos={[0,.9,0]} size={[1.8,1.4,1.2]} color={c}/>{[-.45,.45].map(x=><CoolingFan key={x} position={[x,1.63,0]} running={running}/>)}{[-.45,.45].map(x=><mesh key={x} position={[x,1.62,0]} rotation={[-Math.PI/2,0,0]}><torusGeometry args={[.33,.07,8,24]}/><meshStandardMaterial color='#243f50'/></mesh>)}{Array.from({length:7},(_,i)=><Box key={i} pos={[0,.4+i*.16,.62]} size={[1.65,.05,.03]} color='#324f5f'/>)}</>:
   <><Cylinder pos={[0,.65,0]} radius={.4} height={1.3} color={c} rotate/><Box pos={[.55,.65,0]} size={[.55,.75,.75]} color='#258b8c'/><Box pos={[0,.23,0]} size={[1.5,.3,1]} color='#355263'/></>}
  <mesh position={[0,.22,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.05,1.09,48]}/><meshBasicMaterial color={bad?'#ff7955':active?'#48edcb':'#2b5263'} transparent opacity={active||bad?1:.3}/></mesh>
  {labels&&<Html position={[0,-.03,1.05]} center distanceFactor={19}><div className={'asset-tag '+(active?'selected':'')}><i style={{background:bad?'#ff7955':'#4de4ba'}}/>{asset.id}<span>{asset.name}</span></div></Html>}
 </group>;
}
function Pipe({points,color,running}:{points:number[][],color:string,running:boolean}){
 const curve=useMemo(()=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p as [number,number,number])),false,'catmullrom',.08),[points]);
 const dot=useRef<THREE.Mesh>(null); const phase=useRef(0);
 useFrame((_,dt)=>{if(running)phase.current=(phase.current+dt*.16)%1; if(dot.current)dot.current.position.copy(curve.getPoint(phase.current));});
 return <><mesh castShadow><tubeGeometry args={[curve,64,.055,8,false]}/><meshStandardMaterial color={color} metalness={.65} roughness={.3}/></mesh><mesh ref={dot}><sphereGeometry args={[.105,12,12]}/><meshBasicMaterial color={color}/></mesh></>;
}
class Boundary extends Component<{children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return {error:true};}render(){return this.state.error?<div className="empty">3D rendering failed. Check WebGL support and reload; telemetry remains available.</div>:this.props.children;}}
export default function Plant({selected,onSelect,fault,running}:{selected:string,onSelect:(id:string)=>void,fault:string,running:boolean}){
 const [reset,setReset]=useState(0); const [view,setView]=useState<'perspective'|'plan'>('perspective'); const [labels,setLabels]=useState(true); const [orbit,setOrbit]=useState(false); const [model,setModel]=useState<THREE.Group|null>(null);const [error,setError]=useState('');const container=useRef<HTMLDivElement>(null);
 async function upload(file:File){try{setError('');if(file.size>50e6)throw Error('Model exceeds 50 MB');const data=await file.arrayBuffer();const loader=new GLTFLoader();loader.setResourcePath(''); const gltf=await new Promise<any>((resolve,reject)=>loader.parse(data,'',resolve,reject));const scene=gltf.scene as THREE.Group;const bounds=new THREE.Box3().setFromObject(scene);const size=bounds.getSize(new THREE.Vector3());const center=bounds.getCenter(new THREE.Vector3());scene.position.sub(center);const group=new THREE.Group();group.add(scene);group.scale.setScalar(12/Math.max(size.x,size.y,size.z));group.position.y=size.y/2*group.scale.x;setModel(group);}catch(e){setError(String(e));}}
 return <div className="plant enhanced-plant" ref={container}><div className="plant-top"><div className="scene-title"><span className="scene-kicker">VOLTERRA / SPATIAL WORKSPACE</span><strong>Hydrogen process island</strong><span className="scene-status"><i className={running?'running':''}/>{running?'SIMULATED FLOW ACTIVE':'SIMULATION PAUSED'} · ILLUSTRATIVE MODEL</span></div><div className="tools"><button title="Toggle equipment labels" aria-pressed={labels} onClick={()=>setLabels(!labels)}><Tags size={15}/></button><button title="Toggle automatic orbit" aria-pressed={orbit} onClick={()=>setOrbit(!orbit)}><Orbit size={15}/></button><label title="Import a self-contained GLB or glTF" className="icon-button"><Upload size={15}/><input type="file" accept=".glb,.gltf" hidden onChange={e=>{if(e.target.files?.[0])void upload(e.target.files[0]);}}/></label><button title="Reset scene and camera" onClick={()=>{setModel(null);setView('perspective');setOrbit(false);setReset(reset+1);}}><RotateCcw size={15}/></button><button title="Fullscreen plant" onClick={()=>{void container.current?.requestFullscreen().catch(e=>setError(String(e)));}}><Maximize2 size={15}/></button></div></div>
 <Boundary><Canvas key={`${reset}-${view}`} shadows camera={{position:view==='plan'?[0,22,.01]:[12,11,15],fov:43}} dpr={[1,1.7]}><color attach="background" args={['#0d1b24']}/><fog attach="fog" args={['#0d1b24',30,65]}/><ambientLight intensity={.7}/><hemisphereLight args={['#c8e4ef','#162b30',1.1]}/><directionalLight position={[5,14,8]} intensity={3} castShadow shadow-mapSize={[2048,2048]}/><directionalLight position={[-8,5,-4]} color='#42b2d4' intensity={2}/><Grid position={[0,-.12,0]} args={[60,60]} cellSize={1} cellThickness={.5} cellColor='#203b4b' sectionSize={5} sectionColor='#2c4c5b' fadeDistance={40} infiniteGrid/>
 <PlantEnvironment/><Box pos={[0,-.14,-.7]} size={[17,.2,10.8]} color='#102936' metal={.1}/>
 {model?<primitive object={model}/>:<><group>{assets.map(a=><Equipment key={a.id} asset={a} selected={selected} onSelect={onSelect} fault={fault} labels={labels} running={running}/>)}</group>
 <Pipe points={[[-6,1.2,-2],[-6,.55,-.5],[-6,.55,1.7],[-3.8,.55,1.7],[-1.6,.55,1.7],[-1.6,1,0]]} color='#4bc0e9' running={running}/>
 <Pipe points={[[-1.6,1.6,0],[.4,1.6,0],[1.5,2,0],[1.5,2,-2.5],[3.7,2,-2.5],[4,1,-1],[4,1,1],[6.7,1,1],[6.7,3.5,0]]} color='#41e0b2' running={running}/>
 <Pipe points={[[-5,1,-4.6],[-1.6,1,-4.6],[-1.6,1,-3.6],[-2.8,.5,-3.6],[-2.8,.5,0]]} color='#ad9cff' running={running}/>
 {[-3,0,2.8,5.3].map(x=><group key={x} position={[x,.7,1.7]}><Cylinder radius={.1} height={.4} color='#f5b860'/><mesh position={[0,.25,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.16,.035,8,20]}/><meshStandardMaterial color='#f5b860'/></mesh></group>)}
 {[[-1.2,2.2,0],[1.5,3.3,0],[6.7,4,0]].map((p,i)=><group key={i} position={p as [number,number,number]}><Cylinder height={.3} radius={.04}/><mesh position={[0,.2,0]}><sphereGeometry args={[.09,12,12]}/><meshBasicMaterial color='#f5c771'/></mesh></group>)}</>}
 <OrbitControls autoRotate={orbit&&view==='perspective'} autoRotateSpeed={.6} enableDamping dampingFactor={.07} makeDefault minDistance={5} maxDistance={35} maxPolarAngle={Math.PI/2.1} target={[0,.4,-.5]}/></Canvas></Boundary>
 <div className="scene-view-switch" role="group" aria-label="Camera view"><button aria-pressed={view==='perspective'} onClick={()=>setView('perspective')}><CubeIcon size={14}/>Perspective</button><button aria-pressed={view==='plan'} onClick={()=>{setView('plan');setOrbit(false);}}><Scan size={14}/>Plan view</button></div><div className="plant-bottom"><div className="legend"><span><i style={{background:'#4bc0e9'}}/>Water</span><span><i style={{background:'#41e0b2'}}/>Hydrogen</span><span><i style={{background:'#ad9cff'}}/>Cooling</span></div><span>{model?'Imported geometry · no automatic asset mapping':'Drag to orbit · scroll to zoom · click equipment'}</span></div>{error&&<div className="model-error">{error}</div>}</div>;
}
