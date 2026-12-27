import * as T from 'three';

import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {AssetType} from './plantCatalog';

type V=[number,number,number];
const X:V=[0,0,Math.PI/2],Z:V=[Math.PI/2,0,0],Y:V=[0,0,0];
export const finish={
 steel:['#c6cbcd',.87,.29], bright:['#e4e7e7',.94,.19], iron:['#46515b',.75,.38],
 rubber:['#191f24',.07,.71], enamel:['#174e83',.24,.32], copper:['#d88854',.93,.26],
 brass:['#c89348',.79,.29], amber:['#ed9b20',.18,.35], white:['#e6e7e2',.14,.39]
} as const;
type Surface=keyof typeof finish;

// Seeded, fine horizontal variations in the tooling finish. No network assets.
function grain(cast=false){
 const size=256, data=new Uint8Array(size*size*4);
 let seed=39;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 for(let y=0;y<size;y++){
  const line=166+random()*65;
  for(let x=0;x<size;x++){
   const grey=cast?120+random()*135:line+random()*22;
   data.set([grey,grey,grey,255],4*(y*size+x));
  }
 }
 const t=new T.DataTexture(data,size,size);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,5);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
 t.anisotropy=4;t.needsUpdate=true;return t;
}
export const brushed=grain(),casting=grain(true);

// Batch stationary hardware by finish so repeated fasteners and ribs share draw calls.
export function build(kind:AssetType,h:number){
 const bins=new Map<Surface,T.BufferGeometry[]>();
 function add(f:Surface,g:T.BufferGeometry,p:V,r:V){
  g.rotateX(r[0]);g.rotateY(r[1]);g.rotateZ(r[2]);g.translate(...p);
  if(!bins.has(f))bins.set(f,[]);
  bins.get(f)!.push(g.index?g.toNonIndexed():g);
 }
 const box=(f:Surface,p:V,s:V,r:V=Y,edge=0)=>add(f,edge?new RoundedBoxGeometry(...s,1,edge):new T.BoxGeometry(...s),p,r);
 const rod=(f:Surface,p:V,rad:number,len:number,r:V=Y,n=24)=>add(f,new T.CylinderGeometry(rad,rad,len,n),p,r);
 const hoop=(f:Surface,p:V,rad:number,tube:number,r:V=Z)=>add(f,new T.TorusGeometry(rad,tube,6,48),p,r);
 function tube(f:Surface,pts:V[],radius:number){
  const path=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
  add(f,new T.TubeGeometry(path,36,radius,10,false),[0,0,0],Y);
 }
 function nut(p:V,r:V,size=.036){
  rod('iron',p,size*1.22,size*.38,r,12);
  rod('bright',p,size,size*1.35,r,6);
  rod('iron',p,size*.52,size*1.72,r,12);
 }
 const sides=[-1,1];
 if(h){
  for(const y of [.305,h+.292]){
   hoop('steel',[0,y,0],.479,.009);
   hoop('iron',[0,y-.012,0],.479,.003);
  }
  for(const y of [.62,h*.8]){
   rod('steel',[0,y,0],.489,.057,Y,56);
   box('iron',[.23,y,.44],[.13,.08,.04],[0,.48,0]);
   nut([.23,y,.47],Z,.024);
  }
  rod(kind==='storage'?'enamel':kind==='treatment'?'white':'iron',[0,h+.155,0],.482,.085,Y,64);
  rod('iron',[0,.175,0],.515,.115,Y,48);
  rod('steel',[0,.13,0],.529,.035,Y,48);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   nut([.139*Math.sin(a),h+.512,.139*Math.cos(a)],Y,.021);
  }
  // Gauge stand and take-off with compression fittings.
  rod('steel',[.32,h*.72-.117,.35],.026,.24,Z);
  rod('brass',[.32,h*.72-.117,.44],.048,.063,Y,6);
  rod('bright',[.32,h*.72-.117,.367],.055,.035,Z,6);
  rod('iron',[.32,h*.72-.117,.3],.093,.057,Z);
  for(const y of [.46,h+.07]){
   rod('steel',[-.28,y,-.49],.046,.31,Z);
   rod('bright',[-.28,y,-.62],.069,.075,Z,6);
  }
  rod('steel',[-.28,(h+.53)/2,-.64],.032,h-.39);
  for(const y of [.5,h+.035])rod('brass',[-.28,y,-.64],.052,.08,Y,6);
  for(const i of sides)for(const j of sides)nut([.151*i,h*.5+.074*j,.511],Z,.009);
  if(kind==='storage'){
   for(const y of [.84,2.38]){
    rod('iron',[0,y,0],.49,.068,Y,56);
    rod('steel',[0,y,0],.493,.037,Y,56);
   }
   rod('steel',[0,h+.66,0],.119,.066,Y,6);
  }
 }else if(kind==='stack'){
  // Laminated cell pack with elastomer spacers, current collectors and through studs.
  for(let i=0;i<41;i++){
   const x=(i-20)*.06;
   box('rubber',[x,1.12,0],[.06,1.012,1.034]);
   box('steel',[x,1.12,0],[.036,1.064,1.102],Y,.013);
   box('iron',[x,1.12,0],[.018,1.069,1.106]);
  }
  for(const k of sides){
   box('copper',[1.244*k,1.12,0],[.027,1.135,1.185],Y,.01);
   box('copper',[1.244*k,1.785,0],[.032,.28,.21]);
   box('copper',[1.04*k,1.911,0],[.426,.036,.21]);
   nut([k*.94,1.94,0],Y,.042);
   box('iron',[0,.23,k*.76],[2.85,.135,.065]);
   for(const x of [-1.28,-.86,.86,1.28])nut([x,.24,k*.801],Z);
   for(const z of [-.6,0,.6])for(const y of [.59,1.65]){
    rod('bright',[0,y,z],.027,3.118,X);
    rod('iron',[k*1.454,y,z],.081,.035,X);
    nut([k*1.507,y,z],X,.059);
   }
   for(const y of [.88,1.36]){
    rod('iron',[1.456*k,y,0],.174,.05,X);
    rod('steel',[1.535*k,y,0],.101,.139,X);
    rod('bright',[1.611*k,y,0],.147,.045,X);
    rod('rubber',[1.637*k,y,0],.079,.009,X);
    for(let n=0;n<6;n++){
     const a=n*Math.PI/3;
     nut([1.64*k,y+.115*Math.sin(a),.115*Math.cos(a)],X,.017);
    }
   }
   tube('rubber',[[k*.8,2,0],[k*.8,2,-.42],[k*.8,1.85,-.81],[k*.8,.62,-.88],[k*.57,.32,-.88]],.048);
  }
 }else if(kind==='pump'||kind==='compressor'){
  // Revolved cast housing, drive-end bearing seat and rolled fan cowling.
  function turn(f:Surface,profile:number[][]){
   const points=profile.map(([x,r])=>new T.Vector2(r,x));
   add(f,new T.LatheGeometry(points,64),[0,.65,0],[0,0,-Math.PI/2]);
  }
  turn('enamel',[[-.772,0],[-.772,.162],[-.738,.184],[-.719,.26],[-.713,.365],[-.69,.39],[-.63,.42],[-.56,.433],[-.485,.42],[-.433,.388],[-.41,.331],[-.39,.18],[-.39,0]]);
  turn('enamel',[[.68,.331],[.694,.366],[.724,.369],[.834,.352],[.87,.336],[.88,.312],[.88,.298],[.859,.298],[.838,.324],[.68,.331]]);
  turn('iron',[[-.225,.1],[-.22,.24],[-.19,.31],[-.156,.32]]);
  const axial:V=[0,Math.PI/2,0];
  hoop('iron',[-.638,.65,0],.419,.009,axial);
  hoop('enamel',[-.702,.65,0],.371,.014,axial);
  for(let j=1;j<=8;j++)hoop('iron',[.884,.65,0],.056+.032*j,.0045,axial);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
   box('iron',[.89,.65+.185*c,.185*s],[.009,.262,.01],[a,0,0]);
   if(j%3===0)nut([.875,.65+.321*c,.321*s],X,.016);
   box('iron',[-.31,.65+.195*c,.195*s],[.16,.004,.008],[a,0,0]);
  }
  box('steel',[.196,.65,.369],[.391,.192,.014],Y,.005);
  for(const k of sides){
   box('enamel',[-.55,.372,k*.245],[.224,.097,.185],Y,.018);
   for(const m of sides){
    nut([.4+k*.143,1.123,m*.118],Y,.015);
    rod('bright',[.196+k*.172,.65+m*.074,.38],.01,.011,Z,10);
   }
  }
  rod('brass',[.596,1,.065],.054,.082,X,6);
  rod('rubber',[.64,1,.065],.039,.044,X);
  for(let i=0;i<30;i++){
   const a=i*Math.PI/15;
   box('enamel',[.235,.65+.331*Math.cos(a),.331*Math.sin(a)],[.79,.069,.016],[a,0,0]);
  }
  for(const x of [-.185,.656,.736])rod('enamel',[x,.65,0],.354,.048,X,40);
  rod('iron',[-.315,.65,0],.106,.25,X);
  rod('amber',[-.309,.65,0],.193,.166,X);
  for(let i=0;i<8;i++)hoop('iron',[-.38+i*.02,.65,0],.194,.004,[0,Math.PI/2,0]);
  for(const k of sides){
   box('enamel',[.26,.393,k*.26],[.72,.119,.116],Y,.015);
   for(const x of [.007,.514])nut([x,.456,k*.28],Y);
   rod('steel',[-.55,1.21+k*.034,0],.204,.044);
  }
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   nut([-.55+.164*Math.cos(a),1.256,.164*Math.sin(a)],Y,.024);
   nut([-.718,.65+.346*Math.sin(a),.346*Math.cos(a)],X);
  }
  rod('iron',[-.815,.65,0],.125,.023,X);
  box('enamel',[.4,1.096,0],[.372,.04,.319],Y,.014);
  tube('rubber',[[.56,1,.065],[.746,.97,.21],[.759,.79,.402],[.67,.31,.43],[.49,.22,.44]],.024);
  if(kind==='compressor')for(const k of sides){
   for(let n=0;n<10;n++)rod('iron',[k*.5,.945+n*.061,-.28],.267,.018);
   rod('steel',[k*.5,1.61,-.28],.274,.068);
   rod('steel',[k*.5,1.72,-.28],.08,.17);
   tube('copper',[[k*.5,1.54,-.07],[k*.52,1.52,.18],[k*.43,1.38,.32],[k*.22,1.37,.32],[k*.21,.8,.32]],.023);
  }
 }else if(kind==='cooler'){
  for(const k of sides){
   rod('rubber',[k*.45,1.603,0],.352,.009);
   for(let n=1;n<=7;n++)hoop('steel',[k*.45,1.736,0],n*.047,.006);
   for(let i=0;i<4;i++)box('iron',[k*.45,1.739,0],[.694,.014,.014],[0,i*Math.PI/4,0]);
   box('iron',[0,.895,k*.606],[1.69,1.27,.018]);
   for(let n=0;n<49;n++)box('steel',[(n-24)*.033,.895,k*.619],[.009,1.22,.014]);
   box('iron',[k*.71,.173,0],[.135,.11,1.23]);
  }
 }else if(kind==='cabinet'){
  for(const k of sides){
   for(const y of [.36,1.31,1.606])box('iron',[k*.643,y,.384],[.028,.115,.031]);
   for(let n=0;n<10;n++)box('iron',[k*.682,.483+n*.044,0],[.019,.019,.44]);
  }
  for(let i=0;i<3;i++){
   const x=.179+i*.137;
   rod('iron',[x,1.37,.39],.055,.05,Z);
   rod(i===0?'amber':i===1?'white':'enamel',[x,1.37,.427],.04,.035,Z);
  }
 }else if(kind==='exchanger'){
  for(const k of sides){
   rod('iron',[k*.887,1,0],.498,.032,X);
   rod('steel',[k*.6,1.737,0],.193,.067);
   rod('rubber',[k*.6,1.775,0],.082,.01);
   box('iron',[k*.6,.176,0],[.36,.105,1.123]);
   for(const s of sides)nut([k*.6,.24,s*.48],Y);
  }
 }else if(kind==='meter'){
  for(const k of sides){
   rod('iron',[k*.177,.478,0],.064,.04,X);
   rod('steel',[k*.206,.478,0],.046,.055,X,6);
   nut([.14*k,.59,.104],Z,.013);
   nut([.14*k,.37,.104],Z,.013);
  }
  rod('iron',[0,.32,0],.068,.06,Y,6);
  rod('bright',[0,.154,0],.053,.125);
  rod('enamel',[0,0,0],.11,.365,X);
 }else if(kind==='detector'){
  for(const k of sides){
   for(const j of sides){
    nut([k*.123,.203,j*.123],Y,.026);
    nut([k*.133,1.8+j*.173,.118],Z,.014);
   }
   rod('iron',[k*.18,1.76,0],.058,.063,X,6);
  }
  for(let i=0;i<6;i++)rod('iron',[0,2.02+i*.036,0],.114,.007);
  rod('iron',[0,2.222,0],.117,.022);
  rod('amber',[0,1.52,0],.084,.131,Y,6);
  rod('iron',[0,1.418,0],.062,.076);
  tube('rubber',[[.203,1.76,0],[.262,1.73,0],[.255,1.35,0],[.075,1.12,0],[.05,.21,0]],.015);
 }else if(kind==='solar'){
  box('enamel',[0,1.12,0],[2.8,.1,1.55],[-.47,0,0]);
  for(const x of sides)box('steel',[x,.62,0],[.1,1,.1]);
 }else if(kind==='wind'){
  rod('white',[0,1.72,0],.12,3.1);
  box('steel',[0,3.25,0],[.44,.44,.7]);
 }else if(kind==='battery'){
  box('iron',[0,.9,0],[1.32,1.56,.85]);
  for(let i=0;i<6;i++)box('steel',[0,.36+.19*i,.43],[1.18,.16,.12]);
 }else if(kind==='filter'){
  rod('white',[0,.97,0],.27,1.48);
  for(const y of [.5,1.63])rod('iron',[0,y,0],.32,.08);
 }else if(kind==='vent'){
  for(const k of sides)for(const j of sides)nut([k*.23,.171,j*.23],Y,.044);
  for(const y of [.23,.78,2.92])rod('steel',[0,y,0],.161,.063);
  for(const y of [.73,.835,2.97])rod('iron',[0,y,0],.132,.029);
  rod('iron',[.416,3.35,0],.079,.018,X);
  rod('steel',[.37,3.35,0],.118,.042,X);
 }else if(kind==='valve'){
  rod('iron',[0,.19,0],.117,.089);
  rod('brass',[0,.285,0],.074,.106,Y,6);
  rod('steel',[0,.42,0],.046,.144);
 }
 return Array.from(bins,([key,objects])=>({key,geometry:mergeGeometries(objects)}));
}

