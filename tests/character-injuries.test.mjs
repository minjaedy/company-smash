import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInjuryState,createCharacterInjuries} from '../src/character-injuries.js';

test('bruises accumulate per actor, direct arm hits affect the selected arm and reset heals everything',()=>{
 const a=createInjuryState(),b=createInjuryState();
 assert.equal(a.hit('rightArm'),false);assert.equal(a.hit('rightArm'),false);assert.equal(a.hit('rightArm'),true);
 assert.deepEqual(a.snapshot.arms,[0,1]);assert.equal(a.snapshot.total,3);assert.equal(a.snapshot.bruise,.5);
 assert.deepEqual(b.snapshot,{total:0,head:0,bruise:0,arms:[0,0],legs:[0,0],eyes:[0,0],bleeding:0});
 a.reset();assert.deepEqual(a.snapshot,b.snapshot);
});

test('repeated general impacts progress to one then two injured arms and stay bounded',()=>{
 const state=createInjuryState();
 for(let i=0;i<5;i++)state.hit('body');assert.deepEqual(state.snapshot.arms,[0,0]);
 assert.equal(state.hit('body'),true);assert.deepEqual(state.snapshot.arms,[1,0]);
 for(let i=0;i<4;i++)state.hit('body');assert.deepEqual(state.snapshot.arms,[1,1]);
 for(let i=0;i<1000;i++)state.hit('head');assert.equal(state.snapshot.total,20);assert.equal(state.snapshot.head,6);assert.equal(state.snapshot.bruise,1);
 const copy=state.snapshot;copy.arms[0]=0;assert.equal(state.snapshot.arms[0],1);
});

test('direct leg hits, swollen eyes and impact bleeding remain independent and reset together',()=>{
 const state=createInjuryState(),other=createInjuryState();
 for(let i=0;i<3;i++)state.hit('rightLeg');assert.deepEqual(state.snapshot.legs,[0,1]);assert.deepEqual(state.snapshot.arms,[0,0]);assert.equal(state.snapshot.bleeding,0);
 state.hit('head',{bleed:true});assert.equal(state.snapshot.bleeding,1);
 for(let i=0;i<5;i++)state.hit('head',{bleed:true});assert.equal(state.snapshot.eyes[0],1);assert.equal(state.snapshot.eyes[1],1);assert.equal(state.snapshot.bleeding,2);
 state.reset();assert.deepEqual(state.snapshot,other.snapshot);
 for(let i=0;i<12;i++)state.hit('body');assert.deepEqual(state.snapshot.legs,[1,0]);
 for(let i=0;i<4;i++)state.hit('body');assert.deepEqual(state.snapshot.legs,[1,1]);
});

test('bruise decals and bandages remain bounded, follow their rigs and release their resources',()=>{
 const head=new THREE.Group(),arms=[new THREE.Group(),new THREE.Group()],legs=[new THREE.Group(),new THREE.Group()],original=new THREE.Mesh();head.add(original);
 const visuals=createCharacterInjuries({head,armJoints:arms,legJoints:legs});
 const count=()=>{let n=0;for(const root of [head,...arms,...legs])root.traverse(()=>n++);return n;};
 const baseline=count();assert.ok(head.children.slice(1).every(x=>!x.visible));
 const geometry=head.children[1].geometry,positions=geometry.attributes.position,indices=geometry.index.array;
 const vertices=Array.from(indices.slice(0,3),index=>new THREE.Vector3().fromBufferAttribute(positions,index));
 assert.ok(vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).z>0,'bruise triangles face the camera, not into the head');
 visuals.hit('body');const first=head.children[1].material.uniforms.opacity.value;assert.ok(first>0);
 for(let i=0;i<100;i++){visuals.hit('head',{bleed:true});visuals.update(.016,{downed:true});assert.equal(count(),baseline);}
 assert.ok(head.children[1].material.uniforms.opacity.value>first);assert.ok([...arms,...legs].every(a=>a.children[0].visible));
 const streaks=head.children.filter(g=>g.isGroup&&g.children.some(m=>m.geometry?.type==='TubeGeometry'));assert.equal(streaks.length,2);assert.ok(streaks.every(g=>g.visible&&g.children[0].geometry.drawRange.count>0),'repeated fire does not restart and hide flowing marks');
 visuals.reset();assert.ok(head.children.slice(1).every(x=>!x.visible));assert.ok([...arms,...legs].every(a=>!a.children[0].visible));
 const geometries=new Set(),materials=new Set();for(const root of [head,...arms,...legs])root.traverse(o=>{if(o===original)return;if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
 let disposed=0;for(const r of [...geometries,...materials])r.addEventListener('dispose',()=>disposed++);
 visuals.dispose();assert.equal(disposed,geometries.size+materials.size);assert.deepEqual(head.children,[original]);assert.ok([...arms,...legs].every(a=>!a.children.length));
});
