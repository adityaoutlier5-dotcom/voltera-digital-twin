import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {heading,turn,fitDistance} from './src/orbitMath.ts';

test('one complete revolution at all three speeds and frame rates',()=>{
 for(const speed of [.5,1,2])for(const hz of [15,30,60,120]){
  let angle=0;
  for(let n=0;n<36*hz/speed;n++)angle+=turn(1/hz,speed);
  assert.ok(Math.abs(angle-2*Math.PI)<1e-8);
  assert.equal(heading(angle),0);
 }
 assert.equal(heading(-Math.PI/4),315);
});

test('full orbit keeps deck and equipment bounds inside the viewport',()=>{
 for(const aspect of [.56,.85,1.1,1.6,2.4])for(const elevation of [.415,.28,Math.PI/2-.001]){
  for(const [x,y,z] of [[8.75,2.25,5.6],[1.5,.98,1],[1.1,2,.9]]){
   const camera=new PerspectiveCamera(43,aspect,.1,1000);
   const distance=fitDistance(Math.hypot(x,z),y,aspect,elevation);
   for(let i=0;i<360;i+=2){
    camera.position.setFromSphericalCoords(distance,Math.PI/2-elevation,i*Math.PI/180);
    camera.lookAt(0,0,0);camera.updateMatrixWorld();
    for(const a of [-x,x])for(const b of [-y,y])for(const c of [-z,z]){
     const v=new Vector3(a,b,c).project(camera);
     assert.ok(Math.abs(v.x)<=.931 && Math.abs(v.y)<=.751 && Math.abs(v.z)<1);
    }
   }
  }
 }
});

import {stageFit} from './src/orbitMath.ts';
test('overview centres the projected plant and clears overlays on phone and desktop',()=>{
 for(const aspect of [.57,.8,1,1.5,1.9,2.4,3.2]){
  const camera=new PerspectiveCamera(43,aspect,.1,1000);
  const angle=.37;
  const {shift,distance}=stageFit(Math.hypot(8.75,5.6),2.25,aspect,angle);
  let maxX=0;
  for(let i=0;i<360;i++){
   camera.position.setFromSphericalCoords(distance,Math.PI/2-angle,i*Math.PI/180);
   camera.lookAt(0,0,0);camera.updateMatrixWorld();
   for(const x of [-8.75,8.75])for(const y of [-2.25,2.25])for(const z of [-5.6,5.6]){
    const v=new Vector3(x,y+shift,z).project(camera);
    maxX=Math.max(maxX,Math.abs(v.x));
    assert.ok(Math.abs(v.x)<.926 && Math.abs(v.y)<.736);
   }
  }
  if(aspect<=1.9)assert.ok(maxX>.59);
 }
});
