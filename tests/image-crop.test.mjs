import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {normalizeCrop,zoomCrop,CROP_SIZE} from '../src/image-crop.js';
import {createFaceTexture} from '../src/face-texture.js';

test('wide, tall and rotated images always cover the crop without empty borders',()=>{
 for(const [width,height] of [[1600,600],[400,1600],[512,512]])for(const rotation of [0,90,180,270])for(const zoom of [1,2,4]){
  const c=normalizeCrop(width,height,{rotation,zoom,x:9000,y:-9000});
  const [w,h]=rotation%180?[height,width]:[width,height];
  assert.ok(w*c.scale>=CROP_SIZE&&h*c.scale>=CROP_SIZE);
  assert.ok(Math.abs(c.x)<=Math.max(0,(w*c.scale-CROP_SIZE)/2));
  assert.ok(Math.abs(c.y)<=Math.max(0,(h*c.scale-CROP_SIZE)/2));
 }
});
test('pinch or wheel keeps the image point under the zoom anchor',()=>{
 const state=normalizeCrop(1000,1000,{zoom:2,x:20,y:35}),anchor={x:160,y:300};
 const next=zoomCrop(1000,1000,state,3,anchor);
 for(const axis of ['x','y'])assert.ok(Math.abs((anchor[axis]-256-state[axis])/state.scale-(anchor[axis]-256-next[axis])/next.scale)<1e-8);
 assert.equal(zoomCrop(1000,1000,state,100).zoom,4);
 assert.equal(zoomCrop(1000,1000,state,.01).zoom,1);
});
test('rotation wraps through four turns and uses the rotated aspect ratio',()=>{
 assert.equal(normalizeCrop(1000,500,{rotation:450}).rotation,90);
 assert.equal(normalizeCrop(1000,500,{rotation:-90}).rotation,270);
 const c=normalizeCrop(1000,500,{rotation:90,x:100,y:100});assert.equal(c.x,0);assert.equal(c.y,100);
});
test('face image follows the head, hides default features and releases replaced textures',()=>{
 const rig=new THREE.Group(),head=new THREE.Mesh(new THREE.SphereGeometry(1.55),new THREE.MeshBasicMaterial());head.position.y=6.8;rig.add(head);
 const eyes=[new THREE.Mesh(),new THREE.Mesh()],mouth=new THREE.Mesh();rig.add(...eyes,mouth);
 const face=createFaceTexture(head,[...eyes,mouth]);
 assert.equal(face.active,false);assert.equal(face.mesh.parent,rig);assert.equal(face.mesh.position.y,6.8);
 face.apply({width:512,height:512});const old=face.mesh.material.map;let disposed=0;old.addEventListener('dispose',()=>disposed++);
 assert.equal(face.active,true);assert.ok(eyes.every(e=>!e.visible));assert.equal(mouth.visible,false);
 rig.rotation.z=.4;rig.position.x=2;rig.updateMatrixWorld(true);
 assert.ok(face.mesh.getWorldPosition(new THREE.Vector3()).distanceTo(head.getWorldPosition(new THREE.Vector3()))<1e-10);
 face.apply({width:512,height:512});assert.equal(disposed,1);
 const current=face.mesh.material.map;current.addEventListener('dispose',()=>disposed++);
 face.clear();assert.equal(disposed,2);assert.equal(face.active,false);assert.equal(face.mesh.visible,false);assert.ok(eyes.every(e=>e.visible));assert.equal(mouth.visible,true);
 const uv=face.mesh.geometry.attributes.uv;for(let i=0;i<uv.count;i++){assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1);assert.ok(uv.getY(i)>=0&&uv.getY(i)<=1);}
 face.dispose();assert.equal(face.mesh.parent,null);
});
