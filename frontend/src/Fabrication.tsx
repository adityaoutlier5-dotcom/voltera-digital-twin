import {useMemo,useEffect} from 'react';
import {finish,build,brushed,casting} from './hardware';
import type {AssetType} from './plantCatalog';
export {brushed};

export function Hardware({kind,height=0}:{kind:AssetType;height?:number}){
 const parts=useMemo(()=>build(kind,height),[kind,height]);
 useEffect(()=>()=>parts.forEach(p=>p.geometry.dispose()),[parts]);
 return <>{parts.map(({key,geometry})=>{
  const [color,metalness,roughness]=finish[key];
  return <mesh key={key} geometry={geometry} castShadow receiveShadow>
   <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} roughnessMap={key==='enamel'?casting:metalness>.7?brushed:null} bumpMap={key==='enamel'?casting:null} bumpScale={.0018}/>
  </mesh>
 })}</>;
}
