import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createElectricEffect,createElectricJitter,createElectricVoice} from '../src/electric-effects.js';

test('arcs stay on their own actor when stages are offset and rotated in a group scene',()=>{
 const root=new THREE.Scene(),stage=new THREE.Scene(),body=new THREE.Group();root.add(stage);stage.add(body);
 stage.position.set(11,0,-7);stage.rotation.y=.3;body.position.set(-2,1,0);body.rotation.z=.4;
 const effect=createElectricEffect(stage,body),group=stage.children[1];effect.start();effect.update(.02);root.updateMatrixWorld(true);
 assert.ok(group.matrixWorld.elements.every((v,i)=>Math.abs(v-body.matrixWorld.elements[i])<1e-10));effect.dispose();
});

test('electric arcs follow a moving or tilted character and stay bounded during a long hold',()=>{
 const scene=new THREE.Scene(),body=new THREE.Group();scene.add(body);
 const effect=createElectricEffect(scene,body,()=>.3),group=scene.children[1];
 assert.equal(group.visible,false);effect.start();effect.start();
 const children=scene.children.length;
 for(let i=0;i<900;i++){
  body.position.set(Math.sin(i*.1)*8,i%3,0);body.rotation.z=i*.01;effect.update(1/60);
  assert.ok(effect.count>0&&effect.count<=144);
  assert.deepEqual(group.matrix.toArray(),body.matrixWorld.toArray());
 }
 assert.equal(scene.children.length,children);assert.ok(group.children[1].instanceMatrix.array.every(Number.isFinite));
 effect.stop();effect.update(10);assert.equal(group.visible,false);assert.equal(effect.count,0);assert.equal(effect.held,false);
 effect.start();effect.update(.1);assert.ok(effect.count>0);effect.dispose();assert.equal(scene.children.length,1);
});

test('electrical tremor leaves no drift and restores the exact ragdoll pose on release',()=>{
 const body=new THREE.Group(),head=new THREE.Group(),limbs=Array.from({length:4},()=>new THREE.Group());
 body.position.set(3,7,0);body.rotation.z=1.3;head.rotation.z=-.1;limbs.forEach((limb,i)=>limb.rotation.z=i*.25);
 const baseline={position:body.position.clone(),angle:body.rotation.z,head:head.rotation.z,limbs:limbs.map(l=>l.rotation.z)};
 const jitter=createElectricJitter(body,limbs,head);
 for(let i=0;i<900;i++){
  jitter.apply(i/60);assert.ok(Math.abs(body.position.x-baseline.position.x)<=.091);assert.ok(Math.abs(body.rotation.z-baseline.angle)<=.027);
 }
 jitter.reset();jitter.reset();assert.deepEqual(body.position,baseline.position);assert.equal(body.rotation.z,baseline.angle);assert.equal(head.rotation.z,baseline.head);
 assert.deepEqual(limbs.map(l=>l.rotation.z),baseline.limbs);
 body.position.set(-4,2,0);jitter.apply(3);jitter.reset();assert.equal(body.position.x,-4);
});

test('electric crackle loops only until release or mute and disconnects every audio node',()=>{
 const nodes=[],param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}});
 const node=()=>{const n={connect(other){return other;},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 const source=Object.assign(node(),{start(){this.started=true;},stop(){this.stops=(this.stops||0)+1;}});
 const context={currentTime:2,sampleRate:1000,destination:{},createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)}),createBufferSource:()=>source,createGain:()=>Object.assign(node(),{gain:param()}),createBiquadFilter:()=>Object.assign(node(),{frequency:param(),Q:param()})};
 const voice=createElectricVoice(context);assert.equal(source.loop,true);assert.equal(source.started,true);
 voice.stop();voice.stop();assert.equal(source.stops,1);source.onended();assert.ok(nodes.every(n=>n.disconnected));
});
