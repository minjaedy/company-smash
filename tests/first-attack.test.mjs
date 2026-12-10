import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFirstAttack} from '../src/first-attack.js';

for(const aspect of [429/846,16/9])test(`first reaction frames face and incoming object from below at ${aspect}`,()=>{
 const camera=new THREE.PerspectiveCamera(43,aspect,.3,1800);camera.position.set(100,160,180);
 const controls={enabled:true,autoRotate:true,target:new THREE.Vector3(),update:()=>{}};
 const npc={g:new THREE.Group(),enabled:true};npc.g.position.y=74;
 const mouth={scale:{}},arms=[{rotation:{}},{rotation:{}}],label={visible:true},bubble={visible:false};
 const viewport={dataset:{}},overlay={hidden:true},dialogue={hidden:true},body={classList:{add:()=>{},remove:()=>{}}};
 const intro=createFirstAttack({camera,controls,npc,mouth,arms,bubble:()=>bubble,label:()=>label,overlay,dialogue,viewport,body});
 const threat=new THREE.Vector3(-8,119,-12),exit=camera.position.clone(),exitTarget=controls.target.clone();
 assert.equal(intro.start(()=>threat,exit,exitTarget),true);intro.update(1.3);camera.updateMatrixWorld();
 assert.ok(camera.position.y<74+12,'camera below face');
 for(const point of [new THREE.Vector3(0,86,0),threat]){const projected=point.clone().project(camera);assert.ok(Math.abs(projected.x)<.9,`horizontal frame ${projected.x}`);assert.ok(Math.abs(projected.y)<.85,`vertical frame ${projected.y}`);}
 assert.equal(dialogue.hidden,false);assert.equal(viewport.dataset.introGaze,'incoming');
 intro.update(3);assert.equal(intro.active,false);assert.equal(controls.enabled,true);assert.equal(controls.autoRotate,true);assert.equal(camera.fov,43);
 assert.equal(intro.start(()=>threat,exit,exitTarget),false,'second attack skips introduction');
 intro.reset();assert.equal(intro.played,false);assert.equal(intro.start(()=>threat,exit,exitTarget),true,'city restore re-arms first attack');
 intro.update(1);intro.reset();assert.equal(intro.active,false);assert.equal(controls.enabled,true);assert.equal(overlay.hidden,true);
});
