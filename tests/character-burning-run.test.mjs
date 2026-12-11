import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createToyCharacter} from '../src/toy-character.js';
import {createCharacterPlay} from '../src/character-play.js';

async function fixture(){
 globalThis.innerWidth=1280;globalThis.innerHeight=720;
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{dataset:{},style:{},classList:{add(){},remove(){}},textContent:''});return nodes.get(id);},querySelectorAll(){return [];}};
 const toy=await createToyCharacter({name:'fire test'}),canvas={style:{},hasPointerCapture:()=>false};
 const play=createCharacterPlay({...toy,canvas,embedded:true,sharedCamera:new THREE.PerspectiveCamera(),doc,soundEnabled:()=>false,onMode(){}});play.enter();
 return {play,toy,state:doc.getElementById('viewport').dataset,step(n){for(let i=0;i<n;i++)play.update(1/60);},close(){play.dispose();toy.face.dispose();}};
}

test('an upright burning toy runs in both directions inside its lane, keeps running after release, and settles when flames end',async()=>{
 const f=await fixture();try{
  f.play.select('fire');f.play.perform();let min=Infinity,max=-Infinity,minLeg=Infinity,maxLeg=-Infinity;
  for(let i=0;i<600;i++){
   f.step(1);assert.equal(f.state.characterRunning,'true');
   min=Math.min(min,f.toy.npc.g.position.x);max=Math.max(max,f.toy.npc.g.position.x);
   minLeg=Math.min(minLeg,f.toy.legs[0].rotation.x);maxLeg=Math.max(maxLeg,f.toy.legs[0].rotation.x);
   assert.ok(Math.abs(f.toy.npc.g.position.x)<1.3,'group characters stay in their own lane');
   assert.ok(f.toy.legs.every(leg=>Math.abs(leg.children.find(n=>n.isGroup).rotation.x)<.85),'knee bends must not accumulate between frames');
  }
  assert.ok(min<-.6&&max>.6);assert.ok(minLeg<-.65&&maxLeg>.65);
  assert.ok(Math.abs(f.toy.arms[0].rotation.z)>1.8);
  f.play.stop();f.step(30);assert.equal(f.state.characterFlameHeld,'false');assert.equal(f.state.characterRunning,'true');
  f.step(240);assert.equal(f.state.characterBurn,'false');assert.equal(f.state.characterRunning,'false');
  f.step(120);assert.ok(Math.abs(f.toy.npc.g.position.x)<.03);
 }finally{f.close();}
});

test('chair restraint wins over fire; releasing resumes running and tying again stops it',async()=>{
 const f=await fixture();try{
  f.play.select('hold');f.play.perform();f.play.select('fire');f.play.perform();f.step(90);
  assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterBurn,'true');assert.equal(f.state.characterAnchored,'true');
  assert.ok(f.toy.npc.g.position.distanceTo(new THREE.Vector3(0,.04,0))<.001);assert.ok(f.toy.legs.every(leg=>!leg.visible));
  f.play.select('hold');f.play.perform();f.step(20);assert.equal(f.state.characterRunning,'true');assert.equal(f.state.characterAnchored,'false');
  f.play.perform();f.step(20);assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterAnchored,'true');assert.equal(f.toy.npc.g.position.x,0);
 }finally{f.close();}
});

test('water, reset and pause clear running; fire cannot revive a downed toy',async()=>{
 const f=await fixture();try{
  const ignite=()=>{f.play.select('fire');f.play.perform();f.step(30);};
  ignite();f.play.select('water');f.play.perform();f.step(30);assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterBurn,'false');
  ignite();f.play.reset();assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterBurn,'false');assert.equal(f.toy.npc.g.position.x,0);
  ignite();f.play.pause();assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterBurn,'false');
  f.play.reset();f.play.select('shoot');f.play.perform();f.step(240);ignite();
  assert.equal(f.state.characterDowned,'true');assert.equal(f.state.characterRunning,'false');assert.equal(f.state.characterBurn,'true');
 }finally{f.close();}
});
