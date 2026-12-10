import test from 'node:test';
import assert from 'node:assert/strict';
import {stepGrip} from '../src/character-physics.js';
function simulate(pivot,angle=.08,seconds=18){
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
  assert.ok(Number.isFinite(state.angle));assert.ok(Math.abs(state.omega)<=9);
 }
});
