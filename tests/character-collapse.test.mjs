import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createToyCharacter} from '../src/toy-character.js';
import {createCharacterPlay} from '../src/character-play.js';

function fixture(){
 globalThis.innerWidth=1280;globalThis.innerHeight=720;
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{dataset:{},style:{},classList:{add(){},remove(){}},textContent:''});return nodes.get(id);},querySelectorAll(){return [];}};
 const canvas={style:{},getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720}),setPointerCapture(){},hasPointerCapture:()=>false};
 const camera=new THREE.PerspectiveCamera(36,1280/720,.1,500);camera.position.set(0,5,28);camera.lookAt(0,4,0);camera.updateMatrixWorld(true);
 return {doc,canvas,camera};
}
test('shots collapse the toy, a fallen toy remains raycastable, further shots react, and reset heals it',async()=>{
 const {doc,canvas,camera}=fixture(),toy=await createToyCharacter({name:'test'}),play=createCharacterPlay({...toy,doc,canvas,sharedCamera:camera,embedded:true,onMode(){},soundEnabled:()=>false});play.enter();
 const state=doc.getElementById('viewport').dataset,step=n=>{for(let i=0;i<n;i++)play.update(1/60);};
 play.select('shoot');play.perform();assert.equal(state.characterDowned,'true');assert.equal(state.characterBleeding,'1');step(480);
 assert.ok(Math.abs(Math.cos(toy.npc.g.rotation.z))<.65,`body should be lying down, angle=${toy.npc.g.rotation.z}`);
 assert.ok(toy.head.getWorldPosition(new THREE.Vector3()).y<2.7,'the toy rests on the floor instead of balancing on its hands');
 const point=toy.head.getWorldPosition(new THREE.Vector3()).project(camera),e={clientX:(point.x*.5+.5)*1280,clientY:(-point.y*.5+.5)*720,pointerId:1,button:0,preventDefault(){}};
 assert.ok(play.hit(e),'the fallen head can still be clicked');const before=Number(state.characterActions);play.pointerDown(e);step(15);assert.equal(Number(state.characterActions),before+1);assert.equal(state.characterDowned,'true');assert.equal(state.characterBleeding,'2');
 step(300);assert.ok(Number.isFinite(toy.npc.g.position.x));play.reset();assert.equal(state.characterDowned,'false');assert.equal(state.characterBleeding,'0');assert.equal(state.characterLegInjuries,'0,0');assert.equal(toy.npc.g.rotation.z,0);
 play.dispose();toy.face.dispose();
});

test('repeated impacts bend both knees independently and reset restores the healthy pose',async()=>{
 const {doc,canvas,camera}=fixture(),toy=await createToyCharacter({name:'legs'}),play=createCharacterPlay({...toy,doc,canvas,sharedCamera:camera,embedded:true,onMode(){},soundEnabled:()=>false});play.enter();
 for(let i=0;i<16;i++)play.perform({restart:true});for(let i=0;i<180;i++)play.update(1/60);
 assert.equal(doc.getElementById('viewport').dataset.characterLegInjuries,'1,1');
 const knees=toy.legs.map(leg=>leg.children.find(n=>n.isGroup));assert.ok(knees.every(k=>Math.abs(k.rotation.z)>.5));
 play.reset();assert.ok(knees.every(k=>k.rotation.z===0));play.dispose();toy.face.dispose();
});
