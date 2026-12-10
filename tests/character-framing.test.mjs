import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {fitCharacterCamera} from '../src/character-framing.js';

for(const [width,height,headerBottom,controlsTop] of [[1280,720,102,463],[1920,1080,102,823],[390,844,62,575],[844,390,86,329]]){
 test(`character remains visible between header and controls at ${width}x${height}`,()=>{
  const doc={querySelector(selector){
   if(selector==='header')return {getBoundingClientRect:()=>({height:headerBottom,bottom:headerBottom})};
   // Reproduces the hidden cinematic bar that used to match querySelector('.bottom').
   return {getBoundingClientRect:()=>({top:0,height:0})};
  },getElementById(id){assert.equal(id,'gameControls');return {getBoundingClientRect:()=>({top:controlsTop,height:height-controlsTop-24})};}};
  const camera=new THREE.PerspectiveCamera(36,width/height,.1,500);
  const frame=fitCharacterCamera(camera,doc,width,height);
  const pixelY=y=>(.5-new THREE.Vector3(0,y,0).project(camera).y*.5)*height;
  const head=pixelY(8.6),feet=pixelY(0);
  assert.ok(head>=frame.top,`head ${head} above ${frame.top}`);
  assert.ok(feet<=frame.bottom,`feet ${feet} below ${frame.bottom}`);
  assert.ok(feet-head>(frame.bottom-frame.top)*.6,'character fills the playable region');
  assert.ok(camera.position.z<45,'camera stays in front of stage fog');
  for(const x of [-2.2,2.2])assert.ok(Math.abs(new THREE.Vector3(x,4.5,0).project(camera).x)<.9);
 });
}
test('cinema controls can hide and return without moving the character offscreen',()=>{
 const camera=new THREE.PerspectiveCamera(36,390/844,.1,500);
 let hidden=true;
 const doc={querySelector:()=>({getBoundingClientRect:()=>hidden?{height:0,bottom:0}:{height:62,bottom:62}}),getElementById:()=>({getBoundingClientRect:()=>hidden?{height:0,top:0}:{height:257,top:575}})};
 fitCharacterCamera(camera,doc,390,844);
 const center=new THREE.Vector3(0,4.5,0).project(camera);assert.ok(Math.abs(center.y)<.01);
 hidden=false;fitCharacterCamera(camera,doc,390,844);
 const feet=new THREE.Vector3(0,0,0).project(camera);assert.ok((.5-feet.y*.5)*844<575);
});
test('cinematic bars cannot share the game control layout class',()=>{
 const html=readFileSync(new URL('../src/shell.html',import.meta.url),'utf8');
 const bars=[...html.matchAll(/class="([^"]*shot-bar[^"]*)"/g)];
 assert.equal(bars.length,2);
 for(const [,classes] of bars)assert.ok(!classes.split(/\s+/).includes('bottom'));
 assert.match(html,/id="gameControls" class="bottom hud"/);
});
