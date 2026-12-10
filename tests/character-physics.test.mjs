import test from 'node:test';
import assert from 'node:assert/strict';
import {stepGrip,stepLimb,stepFlex,stepFlight} from '../src/character-physics.js';
function simulate(pivot,angle=.08,seconds=55){
 let state={angle,omega:0};
 for(let i=0;i<seconds*120;i++)state=stepGrip(state.angle,state.omega,pivot,{x:0,y:0},1/120);
 return state;
}
test('holding the head settles with the center of mass below the grip',()=>{
 const state=simulate({x:0,y:7.5},.7);
 assert.ok(Math.abs(state.angle)<.02);assert.ok(Math.abs(state.omega)<.02);
});
test('holding a foot turns the body upside down',()=>{
 const state=simulate({x:0,y:.3});
 assert.ok(Math.abs(Math.cos(state.angle)+1)<.02);
});
test('left and right arm grips tilt in opposite directions',()=>{
 const left=simulate({x:-1.6,y:6.5}),right=simulate({x:1.6,y:6.5});
 assert.ok(left.angle<-.3);assert.ok(right.angle>.3);
 assert.ok(Math.abs(left.angle+right.angle)<.05);
});
test('rapid shaking remains finite and angular speed is bounded',()=>{
 let state={angle:0,omega:0};
 for(let i=0;i<3000;i++){
  state=stepGrip(state.angle,state.omega,{x:1.3,y:4.4},{x:Math.sin(i*.3)*80,y:Math.cos(i*.4)*60},.035);
  assert.ok(Number.isFinite(state.angle));assert.ok(Math.abs(state.omega)<=16);
 }
});
test('a fast drag swings the body more than a gentle drag',()=>{
 const simulateDrag=acceleration=>{let state={angle:0,omega:0};for(let i=0;i<24;i++)state=stepGrip(state.angle,state.omega,{x:0,y:7},{x:acceleration,y:0},1/120);return Math.abs(state.omega);};
 assert.ok(simulateDrag(160)>simulateDrag(15)*3);
});
test('release preserves spin and travels in its existing direction',()=>{
 const result=stepFlight({x:4,y:12,vx:9,vy:2,angle:2,omega:7},.1);
 assert.ok(result.x>4.8);assert.ok(result.angle>2.6);assert.ok(result.omega>6.5);
});
test('free flight has no force pulling the character to the stage center',()=>{
 const result=stepFlight({x:6,y:12,vx:0,vy:0,angle:1,omega:0},.1);
 assert.equal(result.x,6);assert.equal(result.angle,1);assert.ok(result.vy<0);
});
test('elbow flex overshoots then settles instead of snapping to its target',()=>{
 let state={angle:0,omega:0},max=0;
 for(let i=0;i<1200;i++){state=stepFlex(state.angle,state.omega,1,1/120);max=Math.max(max,state.angle);}
 assert.ok(max>1.1);assert.ok(Math.abs(state.angle-1)<.02);
});
test('limbs respond independently to directional acceleration',()=>{
 const arm=stepLimb(0,0,{x:120,y:0},2.2,.1),leg=stepLimb(0,0,{x:120,y:0},2.4,.1);
 assert.ok(arm.angle<0&&leg.angle<0);assert.notEqual(arm.angle,leg.angle);
});
test('grip behavior stays consistent between 30 and 120 fps',()=>{
 function atFps(fps){let state={angle:.5,omega:0};for(let i=0;i<fps*2;i++)state=stepGrip(state.angle,state.omega,{x:1,y:6.5},{x:35,y:0},1/fps);return state;}
 const a=atFps(30),b=atFps(120);assert.ok(Math.abs(a.angle-b.angle)<.05);assert.ok(Math.abs(a.omega-b.omega)<.1);
});
