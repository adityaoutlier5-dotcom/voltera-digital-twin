import {useMemo,useEffect} from 'react';
import * as T from 'three';
import {Box} from './EquipmentModel';

export function IndustrialDeck({bare}:{bare:boolean}){
 const concrete=useMemo(()=>{
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d')!, pixels=ctx.createImageData(512,512);
  let seed=83;
  for(let i=0;i<pixels.data.length;i+=4){
   seed=(1664525*seed+1013904223)>>>0;
   const x=i/4%512,y=Math.floor(i/2048);
   const v=123+seed/4294967296*33+3*Math.sin(x*.062+y*.03)+2*Math.sin(y*.14);
   pixels.data.set([v,v+1,v-2,255],i);
  }
  ctx.putImageData(pixels,0,0);
  ctx.strokeStyle='#64686a';ctx.lineWidth=3;ctx.strokeRect(0,0,512,512);
  ctx.strokeStyle='#adb2b0';ctx.lineWidth=1;ctx.strokeRect(2,2,508,508);
  for(const x of [13,499])for(const y of [13,499]){
   ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle='#535a5f';ctx.fill();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(7,4);map.anisotropy=4;return map;
 },[]);
 useEffect(()=>()=>concrete.dispose(),[concrete]);
 return <>
  <mesh position={[0,-.045,-.7]} rotation={[-Math.PI/2,0,0]} receiveShadow>
   <planeGeometry args={[17.2,10.8]}/><meshStandardMaterial map={concrete} bumpMap={concrete} bumpScale={.012} roughness={.87}/>
  </mesh>
  {!bare&&<>
   {[-7.7,-3.2,.5,4.9,7.7].map(x=><group key={x}>
    <Box pos={[x,1.72,-5.55]} size={[.1,3.5,.14]} color="#626972"/>
    <Box pos={[x,.1,-5.55]} size={[.38,.25,.42]} color="#989995"/>
   </group>)}
   {[-5.65,-5.37].map(z=><Box key={z} pos={[0,3.43,z]} size={[15.7,.14,.045]} color="#a0a3a5"/>)}
   {Array.from({length:42},(_,i)=><Box key={i} pos={[-7.7+i*.375,3.38,-5.51]} size={[.06,.04,.32]} color="#878c91"/>)}
   {[-5.59,-5.50,-5.41].map(z=><Box key={z} pos={[0,3.44,z]} size={[15.5,.05,.055]} color="#303135"/>)}
   {[-6,-1.6,4,6.7].map(x=><group key={x}>
    <Box pos={[x,-.008,4.05]} size={[1.7,.055,.34]} color="#353c40"/>
    {Array.from({length:19},(_,i)=><Box key={i} pos={[x-.8+i*.089,.023,4.05]} size={[.048,.03,.34]} color="#82898a"/>)}
   </group>)}
   {[-7.9,7.9].flatMap(x=>[2.3,4].map(z=><group position={[x,0,z]} key={x+'-'+z}>
    <mesh position={[0,.41,0]} castShadow><cylinderGeometry args={[.08,.08,.88,16]}/><meshStandardMaterial color="#eda929"/></mesh>
    <mesh position={[0,.64,0]}><cylinderGeometry args={[.082,.082,.12,16]}/><meshStandardMaterial color="#262626"/></mesh>
   </group>))}
  </>}
 </>;
}
