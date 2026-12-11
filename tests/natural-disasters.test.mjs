import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNaturalDisasters,waveReachesBuilding,TSUNAMI} from '../src/natural-disasters.js';

test('tsunami contact is spatial, including a skipped frame and width bounds',()=>{
 const b={x:0,z:0,w:25,d:25};
 assert.equal(waveReachesBuilding(-20,-25,b),false);
 assert.equal(waveReachesBuilding(20,-20,b),true);
 assert.equal(waveReachesBuilding(40,30,b),false);
 assert.equal(waveReachesBuilding(0,-20,{...b,x:900}),false);
 assert.ok(TSUNAMI.speed<20&&TSUNAMI.height>100);
});
test('the wave sweeps successive rows once, lightning damages, reset removes all effects',()=>{
 const scene=new THREE.Scene(),buildings=[-160,-60,60,160].map(z=>({x:0,z,w:25,d:25,h:50,down:false})),hits=[],sweeps=[];
 const d=createNaturalDisasters({scene,buildings,damage:{height:b=>b.h,hit:(b,type)=>hits.push(type)},emit:()=>{},flash:()=>{},thunder:()=>{},sweep:b=>{b.down=true;sweeps.push(b.z);}});
 assert.ok(d.start(0,0,1.5,buildings[1]));assert.equal(d.start(0,0,1.5),null);
 const firstContact=(-160-12.5-TSUNAMI.start)/TSUNAMI.speed;
 for(let i=0;i<Math.floor((firstContact-.2)/.05);i++)d.update(.05);assert.equal(sweeps.length,0);
 for(let i=0;i<12;i++)d.update(.05);assert.deepEqual(sweeps,[-160]);
 for(let i=0;i<Math.ceil(TSUNAMI.life/.05);i++)d.update(.05);assert.deepEqual(sweeps,[-160,-60,60,160]);assert.ok(hits.includes('lightning'));assert.equal(d.active,0);assert.equal(scene.children.length,0);
 d.start(0,0,1.5);d.update(2.5);d.reset();assert.equal(scene.children.length,0);assert.equal(d.sweptCount,0);assert.equal(d.active,0);
});
