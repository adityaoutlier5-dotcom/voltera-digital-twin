import {Clock,type Frame} from './BatchBar';
import {Component,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls,Grid} from '@react-three/drei';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Maximize2,RotateCcw,Upload,Orbit,Tags,Scan,Box as CubeIcon,Focus,Layers,Search,ChevronRight,ChevronLeft,X} from 'lucide-react';
import PlantEnvironment from './PlantEnvironment';
import {IndustrialDeck} from './IndustrialDeck';
import EquipmentModel from './EquipmentModel';
import ProcessNetwork from './ProcessNetwork';
import {assets,serviceColors,assetInFault,type Service} from './plantCatalog';
export {assets} from './plantCatalog';

function SceneFraming({position,target,focus}:{position:[number,number,number];target:[number,number,number];focus:boolean}){
 const {camera,size}=useThree();
 const [px,py,pz]=position,[tx,ty,tz]=target;
 useEffect(()=>{
  const factor=focus?1:Math.max(1,1.25*size.height/size.width);
  camera.position.set(tx+(px-tx)*factor,ty+(py-ty)*factor,tz+(pz-tz)*factor);
  camera.lookAt(tx,ty,tz);camera.updateProjectionMatrix();
 },[camera,size.width,size.height,px,py,pz,tx,ty,tz,focus]);
 return null;
}

class Boundary extends Component<{children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return {error:true};}render(){return this.state.error?<div className="empty">3D rendering failed. Use Reset scene to retry; telemetry remains available.</div>:this.props.children;}}
export default function Plant({alarmIds,frame,connected,selected,onSelect,fault,running,detailed=false}:{alarmIds:string[];frame:Frame;connected:boolean;selected:string;onSelect:(id:string)=>void;fault:string;running:boolean;detailed?:boolean}){
 const [flow,setFlow]=useState(detailed);
 const [reset,setReset]=useState(0),[view,setView]=useState<'perspective'|'plan'|'focus'>('perspective'),[labels,setLabels]=useState(false),[orbit,setOrbit]=useState(false),[isolate,setIsolate]=useState(false),[service,setService]=useState<Service|'All'>('All'),[query,setQuery]=useState(''),[model,setModel]=useState<THREE.Group|null>(null),[error,setError]=useState('');
 const container=useRef<HTMLDivElement>(null);
 const current=assets.find(a=>a.id===selected)||assets[0];
 const visible=assets.filter(a=>(service==='All'||a.service===service)&&(!isolate||a.id===selected));
 const matches=useMemo(()=>assets.filter(a=>(service==='All'||a.service===service)&&`${a.id} ${a.name} ${a.parts.join(' ')}`.toLowerCase().includes(query.toLowerCase())),[query,service]);
 function choose(id:string){const asset=assets.find(a=>a.id===id)!;if(service!=='All'&&service!==asset.service)setService('All');onSelect(id);}
 function filter(value:Service|'All'){setService(value);setIsolate(false);if(value!=='All'&&current.service!==value)onSelect(assets.find(a=>a.service===value)!.id);}
 function focus(){setView('focus');setOrbit(false);setReset(n=>n+1);}
 function resetScene(){setModel(null);setView('perspective');setOrbit(false);setIsolate(false);setService('All');setError('');setReset(n=>n+1);}
 async function upload(file:File){try{setError('');if(file.size>50e6)throw Error('Model exceeds 50 MB');const data=await file.arrayBuffer();const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('data:')&&!url.startsWith('blob:'))throw Error('Use a self-contained GLB/glTF: external resources are not supported.');return url;});const loader=new GLTFLoader(manager);const gltf=await loader.parseAsync(data,'');const scene=gltf.scene;const bounds=new THREE.Box3().setFromObject(scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const extent=Math.max(size.x,size.y,size.z);if(!Number.isFinite(extent)||extent<=0)throw Error('Model has no visible geometry.');scene.position.sub(center);const group=new THREE.Group();group.add(scene);group.scale.setScalar(12/extent);group.position.y=size.y/2*group.scale.x;setModel(group);setView('perspective');setIsolate(false);setService('All');setOrbit(false);setReset(n=>n+1);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 const target:[number,number,number]=view==='focus'?[current.pos[0],current.pos[1]+1,current.pos[2]]:[0,.6,-.7];
 const camera:[number,number,number]=view==='plan'?[0,23,.01]:view==='focus'?[target[0]+4,target[1]+3,target[2]+5]:[8,9.8,18];
 return <div className={'twin-workspace '+(detailed?'detailed':'')}>
  <div className="process-tabs" role="group" aria-label="Visible process systems"><span className="process-tabs-label"><Layers size={13}/>SYSTEMS</span>{(['All',...Object.keys(serviceColors)] as (Service|'All')[]).map(value=><button key={value} disabled={Boolean(model)} aria-pressed={service===value} onClick={()=>filter(value)}>{value!=='All'&&<i style={{background:serviceColors[value]}}/>}{value==='All'?'Complete plant':value}<small>{value==='All'?assets.length:assets.filter(a=>a.service===value).length}</small></button>)}</div>
  <div className="plant enhanced-plant" ref={container}>
   {alarmIds.length>0&&<div className="scene-alarm">ALERT · {[...new Set(alarmIds)].join(' / ')}</div>}
   <div className="plant-top"><div className="scene-title"><span className="scene-kicker">VOLTERRA / SPATIAL WORKSPACE</span><strong>{model?'Imported plant geometry':isolate?current.name:'Hydrogen process island'}</strong><span className="scene-status"><i className={running?'running':''}/>{!connected?'STREAM OFFLINE':running?'SIMULATING':'PAUSED'} · <Clock s={frame}/></span></div><div className="tools"><button disabled={!!model} aria-pressed={flow} onClick={()=>setFlow(!flow)}>Flow</button><button title="Toggle equipment labels" aria-pressed={labels} disabled={Boolean(model)} onClick={()=>setLabels(!labels)}><Tags size={15}/></button><button title="Toggle automatic orbit" aria-pressed={orbit} onClick={()=>{if(view==='plan')setView('perspective');setOrbit(!orbit);}}><Orbit size={15}/></button><label title="Import a self-contained GLB or glTF" className="icon-button"><Upload size={15}/><input type="file" accept=".glb,.gltf" hidden onChange={e=>{if(e.target.files?.[0])void upload(e.target.files[0]);e.target.value='';}}/></label><button title="Reset scene and camera" onClick={resetScene}><RotateCcw size={15}/></button><button title="Fullscreen plant" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void container.current?.requestFullscreen().catch(e=>setError(String(e)));}}><Maximize2 size={15}/></button></div></div>
   <Boundary key={reset}><Canvas key={`${reset}-${view}-${view==='focus'?selected:''}`} shadows camera={{position:camera,fov:43}} dpr={[1,1.7]}><color attach="background" args={['#0d1b24']}/><fog attach="fog" args={['#0d1b24',30,65]}/><ambientLight intensity={.38}/><hemisphereLight args={['#c8e4ef','#162b30',1.1]}/><directionalLight position={[5,14,8]} intensity={2.2} color="#fff6e7" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-bias={-.0005}/><directionalLight position={[-8,5,-4]} color='#fff2dc' intensity={1.1}/><Grid position={[0,-.55,0]} args={[60,60]} cellSize={1} cellThickness={.5} cellColor='#203b4b' sectionSize={5} sectionColor='#2c4c5b' fadeDistance={40} infiniteGrid/>
    <PlantEnvironment simplified={isolate||Boolean(model)}/><IndustrialDeck bare={isolate||!!model}/>
    {model?<primitive object={model}/>:<>{visible.map(a=><EquipmentModel alarming={alarmIds.includes(a.id)} frame={frame} telemetry={flow&&!model} key={a.id} asset={a} selected={selected} onSelect={choose} fault={fault} labels={labels} running={running}/>)}{!isolate&&<ProcessNetwork frame={frame} overlay={flow} service={service} running={running}/>}</>}
    <SceneFraming position={camera} target={target} focus={view==='focus'}/><OrbitControls autoRotate={orbit&&view!=='plan'} autoRotateSpeed={.55} enableDamping dampingFactor={.07} makeDefault minDistance={2} maxDistance={85} maxPolarAngle={Math.PI/2.1} target={target}/>
   </Canvas></Boundary>
   {!model&&flow&&<div className="sim-strip">
    <span>{frame.current_a.toFixed(1)} A</span><span>{frame.temperature_c.toFixed(1)} °C</span>
    <span>{frame.power_kw.toFixed(2)} kW</span><span>H₂ {frame.hydrogen_kg_h.toFixed(3)} kg/h</span>
   </div>}
   {!model&&<div className="scene-selection"><span style={{color:serviceColors[current.service]}}>{current.id} / {current.service}</span><strong>{current.name}</strong><div><button onClick={focus}><Focus size={13}/>Focus</button><button aria-pressed={isolate} onClick={()=>{setIsolate(!isolate);if(!isolate)focus();}}><Layers size={13}/>{isolate?'Show plant':'Isolate'}</button></div></div>}
   <div className="scene-view-switch" role="group" aria-label="Camera view"><button aria-pressed={view==='perspective'} onClick={()=>{setView('perspective');setIsolate(false);}}><CubeIcon size={14}/>Perspective</button><button aria-pressed={view==='plan'} onClick={()=>{setView('plan');setOrbit(false);}}><Scan size={14}/>Plan view</button></div>
   <div className="plant-bottom"><div className="legend">{Object.entries(serviceColors).map(([name,color])=><span key={name}><i style={{background:color}}/>{name==='Utilities'?'Cooling / utilities':name}</span>)}</div><span>{model?'Imported geometry · unmapped assets':`${visible.length} / ${assets.length} parts · drag to orbit · scroll to zoom`}</span></div>
   {error&&<div role="alert" className="model-error">{error}<button aria-label="Dismiss model error" onClick={()=>setError('')}><X size={13}/></button></div>}
  </div>
  {detailed&&<div className="parts-browser"><div className="parts-browser-head"><div><span className="eyebrow">EQUIPMENT EXPLORER</span><h3>Every part, in context <small>{matches.length} components</small></h3></div><label className="parts-search"><Search size={15}/><input aria-label="Search plant parts" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a part, tag or component…"/></label></div><div className="parts-grid">{matches.map(a=><button key={a.id} aria-pressed={a.id===selected} className={a.id===selected?'chosen':''} onClick={()=>choose(a.id)}><i style={{background:(alarmIds.includes(a.id)||assetInFault(a,fault))?'#f97b5f':serviceColors[a.service]}}/><div><small>{a.id} · {a.service}</small><strong>{a.name}</strong><span>{a.parts.length} illustrated components</span></div><ChevronRight size={14}/></button>)}</div>{!matches.length&&<p className="footnote">No matching parts. Try a different name or system.</p>}<div className="part-story"><div><span className="eyebrow">{current.id} / FUNCTION</span><h3>{current.name}</h3><p>{current.description}</p></div><div><span className="eyebrow">ILLUSTRATED COMPONENTS</span><ul>{current.parts.map(p=><li key={p}>{p}</li>)}</ul></div><div className="part-navigation"><button title="Previous part" onClick={()=>choose(assets[(assets.indexOf(current)+assets.length-1)%assets.length].id)}><ChevronLeft size={15}/></button><button onClick={focus}><Focus size={15}/>Inspect in 3D</button><button title="Next part" onClick={()=>choose(assets[(assets.indexOf(current)+1)%assets.length].id)}><ChevronRight size={15}/></button></div></div><p className="footnote">Illustrative equipment catalogue · no physical actuation · geometry is not an approved plant layout.</p></div>}
 </div>;
}
