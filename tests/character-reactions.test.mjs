import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCharacterReactions} from '../src/character-reactions.js';
import {createToyCharacter} from '../src/toy-character.js';
import {createCharacterPlay} from '../src/character-play.js';

test('wet sheen dries, reaction poses undo, bounded props reset and dispose without touching the toy',()=>{
 const body=new THREE.Group(),head=new THREE.Group(),scene=new THREE.Scene(),limbs=[new THREE.Group(),new THREE.Group()];body.add(head,...limbs);scene.add(body);
 const original=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.67}));body.add(original);
 const r=createCharacterReactions({body,head,scene,limbs}),count=()=>{let n=0;scene.traverse(()=>n++);return n;},baseline=count();
 r.slap();r.daze();r.shoot();r.update(.016,{wet:1,electric:true});
 assert.ok(original.material.roughness<.2);assert.equal(r.snapshot.wet,1);assert.equal(r.snapshot.static,true);assert.equal(r.snapshot.red,true);assert.equal(r.snapshot.dizzy,true);
 head.updateMatrixWorld(true);const tufts=head.children.find(g=>g.children.length===7);assert.ok(tufts.children[3].getWorldPosition(new THREE.Vector3()).y>8.5,'static hair stays above the head when its local scale animates');
 r.update(.016,{wet:.8});assert.notEqual(limbs[0].rotation.z,0);r.undoPose();assert.equal(limbs[0].rotation.z,0);
 for(let i=0;i<300;i++){r.slap();r.daze();r.shoot();r.undoPose();r.update(.02,{wet:.6});assert.equal(count(),baseline);}
 r.reset();assert.equal(original.material.roughness,.67);assert.deepEqual(r.snapshot,{wet:0,static:false,red:false,dizzy:false});assert.equal(limbs[0].rotation.z,0);
 r.dispose();assert.deepEqual(body.children,[head,...limbs,original]);assert.equal(head.children.length,0);assert.equal(scene.children.length,1);
});

test('water extinguishes the fire, soaks the actor without bruises, and dries; reset clears all responses',async()=>{
 globalThis.innerWidth=1280;globalThis.innerHeight=720;
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{dataset:{},style:{},classList:{add(){},remove(){}},textContent:''});return nodes.get(id);},querySelectorAll(){return [];}};
 const toy=await createToyCharacter({name:'water test'}),canvas={style:{},hasPointerCapture:()=>false};
 const play=createCharacterPlay({...toy,canvas,embedded:true,sharedCamera:new THREE.PerspectiveCamera(),doc,soundEnabled:()=>false,onMode(){}});play.enter();
 const step=seconds=>{for(let i=0;i<seconds*60;i++)play.update(1/60);},state=doc.getElementById('viewport').dataset;
 play.select('fire');play.perform();step(.8);assert.equal(state.characterBurn,'true');
 play.select('water');play.perform();step(.6);assert.equal(state.characterBurn,'false');assert.ok(Number(state.characterWet)>0);
 step(1);assert.ok(Number(state.characterWet)>.7);assert.equal(state.characterBruises,'0');assert.match(doc.getElementById('characterCondition').textContent,/흠뻑 젖음/);
 step(13);assert.equal(state.characterWet,'0.00');assert.ok(Math.abs(toy.suit.roughness-.55)<.001);
 play.select('electric');play.perform();step(.3);play.stop();step(.3);assert.equal(state.characterElectric,'false');assert.equal(state.characterStatic,'true');
 step(4);assert.equal(state.characterStatic,'false');
 play.select('slap');play.perform();assert.match(doc.getElementById('characterCondition').textContent,/얼얼한 볼/);
 play.reset();assert.equal(doc.getElementById('characterCondition').hidden,true);assert.equal(state.characterWet,'0.00');assert.equal(state.characterBruises,'0');
 play.dispose();toy.face.dispose();
});
