import test from 'node:test';
import assert from 'node:assert/strict';
import {nextAirDamage,createBuildingDamage} from '../src/building-damage.js';
import * as THREE from 'three';

test('a jet or helicopter hit leaves most of a building standing',()=>{
 for(const type of ['jet','heli','missile'])assert.ok(nextAirDamage(1,type,1.5)>.8);
});

test('missiles chip away at all selectable powers; lightning also damages',()=>{
 for(const power of [.6,1.5,2.5]){
  let remaining=nextAirDamage(1,'missile',power);assert.ok(remaining>.7&&remaining<1);
  for(let i=0;i<30;i++)remaining=nextAirDamage(remaining,'missile',power);
  assert.equal(remaining,0);
 }
 assert.ok(nextAirDamage(1,'lightning',1.5)<1);
});
test('one pass is gradual, repeated passes eventually collapse',()=>{
 for(const [type,hits] of [['jet',5],['heli',6]]){
  let height=1;for(let i=0;i<hits;i++){const next=nextAirDamage(height,type,1.5);assert.ok(next<height);height=next;}
  assert.ok(height>.4&&height<.7);
  for(let i=0;i<30;i++)height=nextAirDamage(height,type,1.5);
  assert.equal(height,0);
 }
});
test('damage uses actual building height and restores shared materials and click targets',()=>{
 const scene=new THREE.Scene(),shared=new THREE.MeshStandardMaterial(),geometry=new THREE.BoxGeometry(1,1,1),group=new THREE.Group();
 const mesh=new THREE.Mesh(geometry,shared);group.add(mesh);scene.add(group);
 const untouched=new THREE.Mesh(geometry,shared);scene.add(untouched);
 const b={group,mesh,x:0,z:0,w:20,d:20,h:11,down:false},targets=[mesh],fragments=[];
 const damage=createBuildingDamage({renderer:{},scene,buildings:[b],targets,boxGeometry:geometry,concrete:shared,dark:shared,emit:()=>{},addFragment:(type,p)=>fragments.push(p),onCollapse:()=>{b.down=true;},onImpact:()=>{}});
 damage.hit(b,'heli',1.5,0,0);damage.update(.34);
 assert.ok(damage.height(b)>9&&damage.height(b)<11);assert.equal(group.scale.y,1);
 assert.notEqual(mesh.material,shared);assert.equal(untouched.material.clippingPlanes,null);
 assert.ok(fragments.length>0);assert.equal(targets.length,2);
 assert.equal(b.damage.roof.children.length,3);assert.equal(b.damage.rubbleMeshes.reduce((n,m)=>n+m.count,0),16);
 let disposed=0;b.damage.rubbleMeshes.forEach(m=>m.addEventListener('dispose',()=>disposed++));
 damage.reset();assert.equal(disposed,2);assert.equal(targets.length,1);assert.equal(mesh.material,shared);assert.equal(damage.height(b),11);
});
