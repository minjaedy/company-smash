import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bombDisplayScale,createFallingBomb} from '../src/falling-bomb.js';

test('falling bomb remains readable from the wide city camera on desktop and phone',()=>{
 for(const [height,aspect] of [[720,1280/720],[844,390/844]]){
  const camera=new THREE.PerspectiveCamera(43,aspect);camera.position.set(0,0,2100);
  const scale=bombDisplayScale(camera,new THREE.Vector3(),height),pixels=3.6*scale*height/(2*2100*Math.tan(43*Math.PI/360));
  assert.ok(pixels>=14);assert.ok(scale<=14);
 }
 const camera=new THREE.PerspectiveCamera(62);camera.position.set(0,0,40);assert.equal(bombDisplayScale(camera,new THREE.Vector3(),720),1);
});
test('bomb trail stays bounded and detonation disposes the visual without scene residue',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43),bomb=createFallingBomb(scene);camera.position.set(0,0,1600);
 const geometries=new Set(),materials=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
 let released=0;for(const resource of [...geometries,...materials])resource.addEventListener('dispose',()=>released++);
 for(let i=0;i<200;i++){bomb.group.position.y=300-i;bomb.update(1/30,camera,720);}
 assert.ok(scene.children[1].geometry.drawRange.count<=32);bomb.dispose();assert.equal(scene.children.length,0);
 assert.equal(released,geometries.size+materials.size);
});
