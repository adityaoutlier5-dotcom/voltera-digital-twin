import {assemblyName} from './assembly';
import {reading} from './twinMotion';
import LiveProcess from './LiveProcess';
import DeviceAudio,{type AudioControls} from './DeviceAudio';
import HydrogenGuide from './HydrogenGuide';
import plantUrl from './assets/voltera.glb?url';
import Feedwater,{type FeedControls} from './Feedwater';
import {Clock,type Frame} from './BatchBar';
import {Component,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Canvas} from '@react-three/fiber';
import {Grid} from '@react-three/drei';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Minus,Plus,Pause,Maximize2,RotateCcw,Upload,Orbit,Tags,Scan,Box as CubeIcon,Focus,Layers,Search,ChevronRight,ChevronLeft,X} from 'lucide-react';
import PlantEnvironment from './PlantEnvironment';
import {IndustrialDeck} from './IndustrialDeck';
import EquipmentModel from './EquipmentModel';
import ProcessNetwork from './ProcessNetwork';
import {assets,serviceColors,assetInFault,type Service} from './plantCatalog';
export {assets} from './plantCatalog';

import {TourCamera,WalkCamera,type CameraTools} from './TourCamera';

class Boundary extends Component<{children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return {error:true};}render(){return this.state.error?<div className="empty">3D rendering failed. Use Reset scene to retry; telemetry remains available.</div>:this.props.children;}}
// One shared asset library. EquipmentModel clones transforms for each canvas.
let library:Promise<THREE.Group>|undefined;
function useEquipmentLibrary(){
 const [scene,setScene]=useState<THREE.Group>();
 useEffect(()=>{
  let mounted=true;
  library ??= new GLTFLoader().loadAsync(plantUrl).then(file=>file.scene);
  library.then(value=>{if(mounted)setScene(value)}).catch(error=>{
   library=undefined;
   console.warn('Using procedural equipment because the Blender library failed to load',error);
  });
  return ()=>{mounted=false};
 },[]);
 return scene;
}

export default function Plant({audio,feed,initialFocus=false,replay=false,alarmIds,frame,connected,selected,onSelect,fault,running,detailed=false }:{audio?:AudioControls;feed?:FeedControls;initialFocus?:boolean;replay?:boolean;alarmIds:string[];frame:Frame;connected:boolean;selected:string;onSelect:(id:string)=>void;fault:string;running:boolean;detailed?:boolean}){
 const [flow,setFlow]=useState(true);
 const [reset,setReset]=useState(0),[view,setView]=useState<'perspective'|'plan'|'focus'>(initialFocus?'focus':'perspective'),[labels,setLabels]=useState(false),[orbit,setOrbit]=useState(false),[isolate,setIsolate]=useState(false),[service,setService]=useState<Service|'All'>('All'),[query,setQuery]=useState(''),[model,setModel]=useState<THREE.Group|null>(null),[error,setError]=useState('');
 const tools=useRef<CameraTools>(null),dial=useRef<HTMLOutputElement>(null);
 const [speed,setSpeed]=useState(1),[home,setHome]=useState(0);
 function turnBy(degrees:number){
  setOrbit(false);
  tools.current?.rotate(degrees);
 }
 function changeView(next:typeof view){
  setWalk(false);setOrbit(false);setView(next);setHome(n=>n+1);
 }
 function watchTank(){
  setService('Water');setFlow(true);setIsolate(true);setInspected({id:'',part:''});setExplode(false);
  choose('TK-101');changeView('focus');
 }
 function toggleTour(){
  if(view==='plan')setView(isolate?'focus':'perspective');
  setOrbit(!orbit);
 }
 const [walk,setWalk]=useState(false),[xray,setXray]=useState(false),[explode,setExplode]=useState(false),[heat,setHeat]=useState(false);
 const container=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const picked=assets.find(a=>a.id===selected);
  if(picked&&service!=='All'&&picked.service!==service)setService('All');
 },[selected,service]);
 const current=assets.find(a=>a.id===selected)||assets[0];
 const libraryScene=useEquipmentLibrary();
 const site=useMemo(()=>{
  const group=libraryScene?.getObjectByName('Infrastructure')?.clone();
  // The web scene replaces this static run with the animated flow pipe.
  group?.traverse(node=>{if(node.userData.part==='Delivery pipe')node.visible=false;});
  return group;
 },[libraryScene]);
 const [inspected,setInspected]=useState({id:'',part:''});
 const assemblies=useMemo(()=>Array.from(new Set(libraryScene?.getObjectByName(current.id)?.children.map(assemblyName)??[])),[libraryScene,current.id]);
 const partName=detailed&&isolate&&!explode&&inspected.id===current.id?inspected.part:'';
 function inspectPart(part:string){
  setInspected({id:current.id,part});setIsolate(true);setExplode(false);setXray(false);focus();
 }
 const visible=assets.filter(a=>(service==='All'||a.service===service)&&(!isolate||a.id===selected));
 const matches=useMemo(()=>assets.filter(a=>(service==='All'||a.service===service)&&`${a.id} ${a.name} ${a.parts.join(' ')}`.toLowerCase().includes(query.toLowerCase())),[query,service]);
 function choose(id:string){if(id!==current.id)setInspected({id:'',part:''});const asset=assets.find(a=>a.id===id)!;if(service!=='All'&&service!==asset.service)setService('All');onSelect(id);}
 function filter(value:Service|'All'){setService(value);setIsolate(false);if(value!=='All'&&current.service!==value)onSelect(assets.find(a=>a.service===value)!.id);}
 function focus(){changeView('focus');container.current?.scrollIntoView({block:'center'});}
 function resetScene(){setInspected({id:"",part:""});setLabels(false);setFlow(true);setXray(false);setExplode(false);setWalk(false);setHeat(false);setModel(null);setView('perspective');setOrbit(false);setIsolate(false);setService('All');setSpeed(1);setError('');setReset(n=>n+1);}
 async function upload(file:File){try{setError('');if(file.size>50e6)throw Error('Model exceeds 50 MB');const data=await file.arrayBuffer();const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('data:')&&!url.startsWith('blob:'))throw Error('Use a self-contained GLB/glTF: external resources are not supported.');return url;});const loader=new GLTFLoader(manager);const gltf=await loader.parseAsync(data,'');const scene=gltf.scene;const bounds=new THREE.Box3().setFromObject(scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const extent=Math.max(size.x,size.y,size.z);if(!Number.isFinite(extent)||extent<=0)throw Error('Model has no visible geometry.');scene.position.sub(center);const group=new THREE.Group();group.add(scene);group.scale.setScalar(12/extent);group.position.y=size.y/2*group.scale.x;setWalk(false);setModel(group);setView('perspective');setIsolate(false);setService('All');setOrbit(false);setReset(n=>n+1);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 return <div className={'twin-workspace '+(detailed?'detailed':'')}>
  {!model&&audio&&<DeviceAudio asset={current} frame={frame} running={running&&connected} connected={connected} audio={audio}
   showPlant={()=>{setService('All');setIsolate(false);setExplode(false);setXray(false);setFlow(true);changeView('perspective')}}/>}
  {!model&&<LiveProcess frame={frame} connected={connected} running={running} controls={feed} inspect={id=>{
   setService('All');setIsolate(true);setInspected({id:'',part:''});setFlow(true);setExplode(false);setXray(false);
   choose(id);focus();
  }}/>}
   {!model&&audio&&<details className="alarm-audio">
    <summary>Alarm sounds · {audio.context?Math.round(audio.alarmVolume*100)+'%':'Off'}</summary>
    <div className="lp-controls">
     <label>Alarm volume <input aria-label="Alarm volume" type="range" min="10" max="100" step="5" value={Math.round(audio.alarmVolume*100)} onChange={e=>audio.setAlarmVolume(+e.target.value/100)}/></label>
     {!audio.context?<button onClick={()=>void audio.toggle()}>Enable sound</button>:audio.ringing?<span>Active alarms take priority</span>:
      (['water','hydrogen','critical'] as const).map(t=><button key={t} onClick={()=>audio.previewAlarm(t)}>▶ {t==='water'?'Water':t==='hydrogen'?'H₂':'Critical'}</button>)}
    </div>
   </details>}
   <div className="process-tabs"   role="group" aria-label="Visible process systems"><span className="process-tabs-label"><CubeIcon size={16}/>Digital twin</span>{(['All',...Object.keys(serviceColors)] as (Service|'All')[]).map(value=><button key={value} disabled={Boolean(model)} aria-pressed={service===value} onClick={()=>filter(value)}>{value!=='All'&&<i style={{background:serviceColors[value]}}/>}{value==='All'?'All systems':value}<small>{value==='All'?assets.length:assets.filter(a=>a.service===value).length}</small></button>)}</div>
  <div className="plant enhanced-plant" ref={container}>
   {alarmIds.length>0&&<div className="scene-alarm">ALERT · {[...new Set(alarmIds)].join(' / ')}</div>}
   <div className="plant-top"><div className="scene-title"><span className="scene-kicker">DIGITAL TWIN</span><strong>{model?'Imported plant geometry':isolate||view==='focus'?current.name:'Hydrogen plant'}</strong><span className="scene-status"><i className={running?'running':''}/>{replay?'RECORDED SIMULATION':!connected?'STREAM OFFLINE':running?'SIMULATING':'PAUSED'} · <Clock s={frame}/></span></div><div className="tools"><button title="Flow overlay and tank cutaway · animated direction, visual speed" disabled={!!model} aria-pressed={flow} onClick={()=>setFlow(!flow)}>Flow</button><button title="Toggle equipment labels" aria-pressed={labels} disabled={Boolean(model)} onClick={()=>setLabels(!labels)}><Tags size={15}/></button><button title={view==='plan'?'Perspective':'Plan view'} aria-pressed={view==='plan'} onClick={()=>changeView(view==='plan'?(isolate?'focus':'perspective'):'plan')}>{view==='plan'?<CubeIcon size={15}/>:<Scan size={15}/>}</button><label title="Import a self-contained GLB or glTF" className="icon-button"><Upload size={15}/><input type="file" accept=".glb,.gltf" hidden onChange={e=>{if(e.target.files?.[0])void upload(e.target.files[0]);e.target.value='';}}/></label><button title="Reset scene and camera" onClick={resetScene}><RotateCcw size={15}/></button><button title="Fullscreen plant" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void container.current?.requestFullscreen().catch(e=>setError(String(e)));}}><Maximize2 size={15}/></button></div></div>
   <Boundary key={reset}><Canvas shadows camera={{position:[8,9.8,18],fov:43}} dpr={[1,1.7]}><color attach="background" args={['#131e28']}/><ambientLight intensity={.18}/><hemisphereLight args={['#c8e4ef','#263244',.72]}/><directionalLight position={[-6,12,7]} intensity={2.08} color="#fff6e7" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-normalBias={.012} shadow-bias={-.00018} shadow-radius={3}/><directionalLight position={[9,6,-6]} color='#c7ddff' intensity={1.35}/><Grid position={[0,-.55,0]} args={[60,60]} cellSize={1} cellThickness={.5} cellColor='#273947' sectionSize={5} sectionColor='#385261' fadeDistance={40} infiniteGrid/>
    <PlantEnvironment simplified={isolate||Boolean(model)}/>{!isolate&&<IndustrialDeck bare={!!model}/>}
    {model?<primitive object={model}/>:<>{!isolate&&site&&<>
      <primitive object={site} dispose={null}/>
      <mesh position={[6.7,1.48,3.17]} onClick={()=>choose('H2-101')}>
        <boxGeometry args={[.71,.045,.03]}/>
        <meshBasicMaterial color={running&&frame.delivery_kg_h>0?'#bcff64':'#354451'}/>
      </mesh>
    </>}{visible.map(a=><EquipmentModel isolated={isolate} partName={partName} source={libraryScene?.getObjectByName(a.id)} xray={xray&&a.id===selected} explode={explode&&isolate} heat={heat} alarming={alarmIds.includes(a.id)} frame={frame} telemetry={flow&&!model} key={a.id} asset={a} selected={selected} onSelect={choose} fault={fault} labels={labels} running={running}/>)}{!isolate&&<ProcessNetwork frame={frame} overlay={flow} service={service} running={running}/>}</>}
    {walk?<WalkCamera/>:<TourCamera isolated={isolate&&!explode&&!partName} tools={tools} dial={dial} model={model} home={home} asset={isolate||view==='focus'?current:undefined} plan={view==='plan'} speed={orbit?speed:0} stop={()=>setOrbit(false)}/>}
   </Canvas></Boundary>
   {!model&&flow&&detailed&&<div className="sim-strip">
    <span>{frame.current_a.toFixed(1)} A</span><span>{frame.temperature_c.toFixed(1)} °C</span>
    <span>{frame.power_kw.toFixed(2)} kW</span><span>H₂ {frame.hydrogen_kg_h.toFixed(3)} kg/h</span>
   </div>}
   {!model&&<div className="scene-selection"><span style={{color:serviceColors[current.service]}}>{current.id}</span><strong>{partName||current.name}</strong><div><button onClick={focus}><Focus size={13}/>Focus</button><button aria-pressed={isolate} onClick={()=>{setInspected({id:'',part:''});setExplode(false);setIsolate(!isolate);changeView(isolate?'perspective':'focus');}}><Layers size={13}/>{isolate?'Show plant':'Isolate'}</button></div></div>}
   {!model&&detailed&&<div className="inspect-tools">
    <button aria-pressed={walk} onClick={()=>{setOrbit(false);setIsolate(false);setView('perspective');setWalk(!walk)}}>{walk?'Exit walk':'Walk'}</button>
    <button aria-pressed={heat} onClick={()=>setHeat(!heat)}>Thermal</button>
    <button aria-pressed={xray} onClick={()=>setXray(!xray)}>X-ray</button>
    <button aria-pressed={explode&&isolate} onClick={()=>{setInspected({id:'',part:''});setExplode(!(explode&&isolate));setIsolate(true);focus()}}>Explode</button>
   </div>}
   {walk?<div className="tour-controls">WASD to move · drag to look · inspection only</div>:<div className="tour-controls" role="group" aria-label="360 degree camera">
    <button className="tour-toggle" aria-pressed={orbit} onClick={toggleTour}>{orbit?<Pause size={15}/>:<Orbit size={16}/>}{orbit?'Pause':'360° Tour'}</button>
    <button title="Rotate left 45 degrees" onClick={()=>turnBy(-45)}><ChevronLeft size={16}/></button>
    <output aria-label="Camera angle" aria-live="off" ref={dial}/>
    <button title="Rotate right 45 degrees" onClick={()=>turnBy(45)}><ChevronRight size={16}/></button>
    <button title="Change tour speed" onClick={()=>setSpeed(speed===1?2:speed===2?.5:1)}>{speed}×</button>
    <button title="Zoom out" onClick={()=>tools.current?.zoom(1.2)}><Minus size={15}/></button>
    <button title="Zoom in" onClick={()=>tools.current?.zoom(1/1.2)}><Plus size={15}/></button>
    <button title="Fit view" onClick={()=>{if(!isolate)setView('perspective');setHome(n=>n+1);}}><CubeIcon size={15}/></button>
   </div>}
   <div className="plant-bottom"><div className="legend">{Object.entries(serviceColors).map(([name,color])=><span key={name}><i style={{background:color}}/>{name==='Utilities'?'Cooling / utilities':name}</span>)}</div><span>{model?'Imported geometry · unmapped assets':`${visible.length} / ${assets.length} parts · drag to orbit · scroll to zoom`}</span></div>
   {error&&<div role="alert" className="model-error">{error}<button aria-label="Dismiss model error" onClick={()=>setError('')}><X size={13}/></button></div>}
  </div>

  {!model&&detailed&&assemblies.length>0&&<section className="assembly-picker" aria-label="Inspect individual components">
   <div><small>{current.id} · {assemblies.length} ASSEMBLIES</small><strong>{current.name}</strong></div>
   <label>Inspect in 3D
    <select value={partName} onChange={e=>inspectPart(e.target.value)}>
     <option value="">Complete machine</option>
     {assemblies.map(name=><option key={name} value={name}>{name}</option>)}
    </select>
   </label>
   <div className="assembly-switch">
    {[-1,1].map(step=><button key={step} aria-label={step<0?'Previous assembly':'Next assembly'} onClick={()=>{
     const at=partName?assemblies.indexOf(partName):step<0?0:-1;
     inspectPart(assemblies[(at+step+assemblies.length)%assemblies.length]);
    }}>{step<0?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}</button>)}
   </div>
   <div><small>{running?'SIMULATING':'HOLD'} · EQUIPMENT</small><strong>{reading(current,frame)}</strong></div>
   {partName&&<button onClick={()=>inspectPart('')}>Reassemble</button>}
  </section>}
  {!model&&(service==='All'||service==='Water')&&<Feedwater frame={frame} running={running} connected={connected} watch={watchTank}/>}
  {detailed&&!model&&<HydrogenGuide frame={frame} selected={current.id} inspect={id=>{
   setService('All');setFlow(true);setIsolate(false);setExplode(false);setXray(false);choose(id);changeView('focus');container.current?.scrollIntoView({block:'nearest'});
  }}/>}
  {detailed&&<div className="parts-browser"><div className="parts-browser-head"><div><span className="eyebrow">EQUIPMENT EXPLORER</span><h3>Every part, in context <small>{matches.length} components</small></h3></div><label className="parts-search"><Search size={15}/><input aria-label="Search plant parts" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a part, tag or component…"/></label></div><div className="parts-grid">{matches.map(a=><button key={a.id} aria-pressed={a.id===selected} className={a.id===selected?'chosen':''} onClick={()=>{choose(a.id);focus()}}><i style={{background:(alarmIds.includes(a.id)||assetInFault(a,fault))?'#f97b5f':serviceColors[a.service]}}/><div><small>{a.id} · {a.service}</small><strong>{a.name}</strong><span>{a.parts.length} illustrated components</span></div><ChevronRight size={14}/></button>)}</div>{!matches.length&&<p className="footnote">No matching parts. Try a different name or system.</p>}<div className="part-story"><div><span className="eyebrow">{current.id} / FUNCTION</span><h3>{current.name}</h3><p>{current.description}</p></div><div><span className="eyebrow">ILLUSTRATED COMPONENTS</span><ul>{current.parts.map(p=><li key={p}>{p}</li>)}</ul></div><div className="part-navigation"><button title="Previous part" onClick={()=>choose(assets[(assets.indexOf(current)+assets.length-1)%assets.length].id)}><ChevronLeft size={15}/></button><button onClick={focus}><Focus size={15}/>Inspect in 3D</button><button title="Next part" onClick={()=>choose(assets[(assets.indexOf(current)+1)%assets.length].id)}><ChevronRight size={15}/></button></div></div><p className="footnote">Illustrative equipment catalogue · no physical actuation · geometry is not an approved plant layout.</p></div>}
 </div>;
}
