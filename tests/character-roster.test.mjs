import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAX_CHARACTERS,saveCharacterToList,removeCharacterFromList,cleanCharacter} from '../src/character-store.js';
import {groupSlots} from '../src/group-play.js';
import {cityCharacterSlots} from '../src/city-crowd.js';
import {createToyCharacter} from '../src/toy-character.js';
import {createCharacterPlay} from '../src/character-play.js';

test('five saved characters can be edited at capacity; deletion frees one slot without changing others',()=>{
 let list=[];for(let i=0;i<MAX_CHARACTERS;i++)list=saveCharacterToList(list,{id:String(i),name:'캐릭터 '+i});
 const original=structuredClone(list);assert.throws(()=>saveCharacterToList(list,{id:'six',name:'추가'}),/5명/);
 list=saveCharacterToList(list,{...list[2],name:'수정',photo:'data:image/webp;base64,AAAA'});
 assert.equal(list.length,5);assert.equal(list[2].name,'수정');assert.equal(original[2].name,'캐릭터 2');
 list=removeCharacterFromList(list,'1');assert.deepEqual(list.map(p=>p.id),['0','2','3','4']);
 list=saveCharacterToList(list,{id:'new',name:'추가'});assert.equal(list.length,5);assert.equal(list[4].id,'new');
});
test('saved profiles contain only bounded names, supported colors and local image data',()=>{
 assert.throws(()=>cleanCharacter({name:'  '}));
 const p=cleanCharacter({name:'abcdefghijklmnop',color:'red',photo:'https://example.com/private.jpg',source:'javascript:alert(1)',unused:'secret'});
 assert.equal(p.name.length,12);assert.equal(p.color,'#35435d');assert.equal(p.photo,null);assert.equal(p.source,null);assert.equal(p.unused,undefined);
 assert.equal(cleanCharacter({name:'x',photo:'data:image/png;base64,'+'A'.repeat(1500000)}).photo,null);
});
test('one to five actors receive distinct automatic slots that fit the roof and mobile rows',()=>{
 for(let count=1;count<=5;count++){
  for(const slots of [groupSlots(count),groupSlots(count,true),cityCharacterSlots(count,25,28)]){
   assert.equal(slots.length,count);assert.equal(new Set(slots.map(p=>`${p.x},${p.z}`)).size,count);
   assert.ok(slots.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
  }
  assert.ok(cityCharacterSlots(count,25,28).every(p=>Math.abs(p.x)+3<12.5&&Math.abs(p.z)+2<14));
 }
 assert.equal(new Set(groupSlots(5,true).map(p=>p.z)).size,2);
});

function fakeDoc(){const nodes=new Map();return {getElementById(id){if(!nodes.has(id))nodes.set(id,{dataset:{},style:{},classList:{add(){},remove(){}},textContent:''});return nodes.get(id);},querySelectorAll(){return [];}};}
test('embedded actors isolate actions, held effects, chair state and transformed pointer hits',async()=>{
 globalThis.innerWidth=1280;globalThis.innerHeight=720;
 const world=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1280/720,.1,500);camera.position.set(0,5,45);camera.lookAt(0,4.5,0);camera.updateMatrixWorld(true);
 const canvas={style:{},getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720}),setPointerCapture(){},hasPointerCapture:()=>false};
 const actors=[];
 for(let i=0;i<2;i++){const toy=await createToyCharacter({name:'test'+i}),doc=fakeDoc(),play=createCharacterPlay({...toy,canvas,doc,embedded:true,sharedCamera:camera,onMode(){},soundEnabled:()=>false});world.add(play.scene);play.scene.position.set(i?9:-9,0,i?-4:0);play.enter();actors.push({toy,doc,play});}
 const [a,b]=actors;world.updateMatrixWorld(true);
 const head=b.toy.npc.g.localToWorld(new THREE.Vector3(0,6.8,1.4)).project(camera);
 const e={clientX:(head.x*.5+.5)*1280,clientY:(-head.y*.5+.5)*720,button:0,pointerId:1,preventDefault(){}};
 assert.equal(a.play.hit(e),null);assert.ok(b.play.hit(e));assert.ok(Math.abs(b.play.hit(e).point.x)<1.6);
 b.play.pointerDown(e);assert.equal(b.doc.getElementById('viewport').dataset.characterActions,'1');assert.equal(a.doc.getElementById('viewport').dataset.characterActions,'0');
 for(const x of actors)x.play.perform({restart:true});assert.equal(b.doc.getElementById('viewport').dataset.characterActions,'2');assert.equal(a.doc.getElementById('viewport').dataset.characterActions,'1');
 for(let i=0;i<5;i++)a.play.perform({restart:true});
 assert.equal(a.doc.getElementById('viewport').dataset.characterBruises,'6');assert.equal(b.doc.getElementById('viewport').dataset.characterBruises,'2');
 assert.equal(a.doc.getElementById('viewport').dataset.characterArmInjuries,'1,0');assert.equal(b.doc.getElementById('viewport').dataset.characterArmInjuries,'0,0');
 for(let i=0;i<90;i++){a.play.update(1/60);b.play.update(1/60);}
 assert.ok(a.toy.arms[0].children.find(o=>o.isGroup).rotation.z>1);assert.ok(Math.abs(b.toy.arms[0].children.find(o=>o.isGroup).rotation.z)<.01);
 a.play.select('hold');a.play.perform();assert.equal(a.play.anchored,true);assert.equal(b.play.anchored,false);
 a.play.select('electric');a.play.perform();a.play.update(.016);b.play.update(.016);
 assert.equal(a.doc.getElementById('viewport').dataset.characterElectric,'true');assert.equal(b.doc.getElementById('viewport').dataset.characterElectric,'false');
 a.play.stop();assert.equal(a.doc.getElementById('viewport').dataset.characterElectric,'false');
 for(const x of actors){x.play.reset();assert.equal(x.play.anchored,false);assert.equal(x.doc.getElementById('viewport').dataset.characterActions,'0');assert.equal(x.doc.getElementById('viewport').dataset.characterBruises,'0');assert.equal(x.doc.getElementById('viewport').dataset.characterArmInjuries,'0,0');x.play.dispose();x.toy.face.dispose();}
 assert.equal(world.children.length,0);
});
