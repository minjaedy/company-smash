import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCityFire,createFireParticles,burnEnvelope,createHeldBurn,createSootCoating} from '../src/fire-effects.js';
import {nuclearCoverage,createNuclearCloud,nuclearFlashEnvelope,NUCLEAR_TIMING} from '../src/nuclear-scene.js';
import {CITY_MAP,PARCEL_EDGES,BACK_ROWS} from '../src/city-layout.js';
import {TSUNAMI,waveReachesBuilding} from '../src/natural-disasters.js';
import {createRoadDamage} from '../src/road-damage.js';

test('character fire ends with zero soot, including time skipped past the end',()=>{
 assert.equal(burnEnvelope(.5).flame,1);
 assert.equal(burnEnvelope(3.5).flame,0);
 assert.ok(burnEnvelope(4).soot>0);
 assert.deepEqual(burnEnvelope(5.6),{flame:0,soot:0,active:false});
 for(let t=0;t<6;t+=.03){const f=burnEnvelope(t);assert.ok(f.soot>=0&&f.soot<=1);assert.ok(f.flame>=0&&f.flame<=1);}
});
test('holding flame keeps full-body soot; release, water and mode reset restore the toy',()=>{
 const burn=createHeldBurn();burn.start();let state;
 for(let i=0;i<600;i++)state=burn.update(1/60);
 assert.equal(burn.held,true);assert.equal(state.flame,1);assert.equal(state.soot,1);
 burn.stop();assert.equal(burn.held,false);assert.ok(burn.update(.5).active);
 assert.deepEqual(burn.update(6),{flame:0,soot:0,active:false});
 burn.start();burn.update(1);burn.stop();burn.start();assert.equal(burn.update(1).soot,1);
 burn.reset();assert.equal(burn.held,false);assert.equal(burn.active,false);
 const root=new THREE.Group(),seat=new THREE.Group(),coating=createSootCoating();
 const materials=[new THREE.MeshStandardMaterial({color:'#eeeeee',roughness:.3,metalness:.4}),new THREE.MeshBasicMaterial({color:'#ffffff',map:new THREE.Texture()}),new THREE.MeshStandardMaterial({color:'#35435d'})];
 const originals=materials.map(m=>m.color.clone()),map=materials[1].map;
 materials.forEach((m,i)=>(i===2?seat:root).add(new THREE.Mesh(new THREE.BoxGeometry(),m)));
 coating.capture(root,seat);coating.apply(1);coating.capture(root,seat);coating.apply(.5);coating.apply(1);
 assert.ok(materials.every(m=>m.color.toArray().every((v,i)=>Math.abs(v-new THREE.Color('#151719').toArray()[i])<1e-12)));assert.equal(materials[0].metalness,0);
 coating.clear();assert.ok(materials.every((m,i)=>m.color.equals(originals[i])));assert.equal(materials[1].map,map);assert.equal(materials[0].metalness,.4);
});
test('fire release stops the stream immediately; residual flames expire and reset clears all particles',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43),hits=[];
 const b={x:0,z:0,w:30,d:30,h:60},f=createCityFire({scene,camera,damage:{height:b=>b.h,hit:(b,type)=>hits.push(type)}});
 assert.ok(f.aim(b,new THREE.Vector3(0,20,16)));
 for(let i=0;i<60;i++)f.update(1/30);
 assert.equal(f.holding,true);assert.equal(f.burning,1);assert.equal(hits.length,0);assert.ok(f.count<=650);
 f.stop();assert.equal(f.holding,false);assert.equal(f.burning,1);
 for(let i=0;i<360;i++)f.update(1/30);
 assert.equal(f.burning,0);assert.equal(f.count,0);
 f.aim(b,new THREE.Vector3());f.update(.1);f.reset();assert.equal(f.holding,false);assert.equal(f.count,0);assert.equal(f.burning,0);
 assert.equal(f.aim({...b,down:true},new THREE.Vector3()),false);
});
test('many ignitions and particles stay bounded; collapsed targets stop a held stream',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43),damage={height:b=>b.h,hit:()=>{}};
 const f=createCityFire({scene,camera,damage});let b;
 for(let i=0;i<15;i++){b={x:i*10,z:0,h:50,w:30,d:30};f.aim(b,new THREE.Vector3(i*10,20,0));f.update(.1);}
 assert.equal(f.burning,8);b.down=true;f.update(.1);assert.equal(f.holding,false);
 const p=createFireParticles(scene,{capacity:15});for(let i=0;i<100;i++)p.plume(new THREE.Vector3(),2,5);assert.equal(p.count,15);p.clear();assert.equal(p.count,0);
});
test('map is 1.5 times wider and deeper, and tsunami reaches the expanded corners',()=>{
 assert.equal(CITY_MAP.width,710*1.5);assert.equal(CITY_MAP.depth,380*1.5);
 for(const x of [PARCEL_EDGES[0],PARCEL_EDGES.at(-1)])for(const z of [-BACK_ROWS.at(-1),BACK_ROWS.at(-1)]){
  const b={x,z,w:30,d:30};assert.ok(waveReachesBuilding(TSUNAMI.start+TSUNAMI.life*TSUNAMI.speed,TSUNAMI.start,b));
 }
});
test('nuclear front reaches every building from either edge, independently of strength',()=>{
 const buildings=[-480,0,480].flatMap(x=>[-252,0,252].map(z=>({x,z,w:30,d:30})));
 for(const [x,z] of [[0,0],[-532,-285],[532,285]]){
  const plan=nuclearCoverage(buildings,x,z);assert.equal(plan.hits.length,9);assert.ok(plan.radius>=Math.max(...plan.hits.map(h=>h.distance)));
  assert.ok(plan.hits.every(h=>h.delay>=.45&&h.delay<=plan.duration));
 }
 buildings[0].down=true;assert.equal(nuclearCoverage(buildings,0,0).hits.length,8);
});
test('nuclear cloud resets without retaining scene objects; road damage persists until restoration',()=>{
 const scene=new THREE.Scene(),cloud=createNuclearCloud(scene);cloud.start(0,0,1000);cloud.update(4);assert.ok(cloud.active);cloud.reset();assert.equal(scene.children.length,0);
 cloud.start(0,0,1000);cloud.update(21);assert.equal(cloud.active,false);assert.equal(scene.children.length,0);
 const roads=createRoadDamage(scene);roads.impact(0,0,2000);assert.ok(roads.count>50);const first=roads.count;roads.impact(0,0,2000);assert.equal(roads.count,first);
 roads.wave(-400,400);assert.ok(roads.count<=180);roads.reset();assert.equal(scene.children.length,0);assert.equal(roads.count,0);
});
test('the fireball fills the whole coverage before the mushroom cloud grows',()=>{
 const scene=new THREE.Scene(),cloud=createNuclearCloud(scene);cloud.start(0,0,900);
 const group=scene.children[0],mushroom=group.children[0],shock=group.children[1],fireball=group.children[2];
 cloud.update(.18);assert.equal(mushroom.visible,false);assert.equal(shock.visible,false);assert.ok(fireball.scale.x>400);
 cloud.update(.17);assert.equal(mushroom.visible,false);assert.equal(shock.visible,false);assert.equal(fireball.scale.x,900);
 cloud.update(.35);assert.equal(shock.visible,true);assert.ok(fireball.material.uniforms.opacity.value<.5);
 cloud.update(.3);assert.equal(fireball.visible,false);assert.equal(mushroom.visible,false);
 cloud.update(1);assert.equal(mushroom.visible,true);assert.ok(shock.scale.x>400);cloud.reset();assert.equal(scene.children.length,0);
});
test('flash sweeps across the screen rapidly and is gone within 0.4 real seconds',()=>{
 assert.equal(nuclearFlashEnvelope(.04).radius,.5);
 assert.ok(nuclearFlashEnvelope(.06).opacity>.95);
 assert.equal(nuclearFlashEnvelope(.08).radius,1);
 assert.ok(nuclearFlashEnvelope(.3).opacity<.02);
 assert.deepEqual(nuclearFlashEnvelope(.4),{radius:1,opacity:0,active:false});
});
test('successive nuclear attacks coexist, remain bounded and cover already destroyed parcels',()=>{
 const scene=new THREE.Scene(),cloud=createNuclearCloud(scene);
 cloud.start(0,0,900);cloud.update(3);const first=scene.children[0];
 cloud.start(200,0,1000);assert.equal(cloud.count,2);assert.ok(scene.children.includes(first));
 cloud.update(1);assert.equal(first.children[0].visible,true);
 cloud.start(-200,0,1000);cloud.start(0,100,1000);assert.equal(cloud.count,3);assert.equal(scene.children.includes(first),false);
 cloud.reset();assert.equal(cloud.count,0);assert.equal(scene.children.length,0);
 const parcels=[{x:-500,z:-250,w:30,d:30},{x:500,z:250,w:30,d:30}];
 const radius=nuclearCoverage(parcels,-500,-250).radius;parcels.forEach(b=>b.down=true);
 const repeat=nuclearCoverage(parcels,-500,-250);assert.equal(repeat.radius,radius);assert.equal(repeat.hits.length,0);
});
test('mushroom reaches full size then disappears after three seconds without cutting off the distant shockfront',()=>{
 const scene=new THREE.Scene(),cloud=createNuclearCloud(scene);cloud.start(0,0,1500);
 const mushroom=scene.children[0].children[0];cloud.update(NUCLEAR_TIMING.cloudStart+.7);
 assert.equal(mushroom.visible,true);assert.ok(mushroom.material.opacity>.9);
 const matrix=new THREE.Matrix4();mushroom.getMatrixAt(100,matrix);const size=new THREE.Vector3(),position=new THREE.Vector3(),rotation=new THREE.Quaternion();matrix.decompose(position,rotation,size);
 assert.ok(size.x>60);cloud.update(2.31);assert.equal(mushroom.visible,false);assert.equal(cloud.active,true);
 cloud.update(2);assert.equal(cloud.active,false);assert.equal(scene.children.length,0);
});
