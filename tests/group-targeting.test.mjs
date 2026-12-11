import test from 'node:test';
import assert from 'node:assert/strict';
import {createGroupPlay} from '../src/group-play.js';

class Node {
 constructor(){this.dataset={};this.style={};this.attributes={};this.children=[];this.events=new Map();this.classList={add(){},remove(){},toggle(){}};this.textContent='';this.hidden=false;}
 setAttribute(k,v){this.attributes[k]=v;}removeAttribute(k){delete this.attributes[k];}
 cloneNode(){return new Node();}append(n){this.children.push(n);}replaceChildren(){this.children=[];}remove(){}
 addEventListener(type,fn){if(!this.events.has(type))this.events.set(type,[]);this.events.get(type).push(fn);}
 emit(type,e={}){for(const fn of this.events.get(type)||[])fn(e);}
 getBoundingClientRect(){return {left:0,top:560,bottom:80,width:1280,height:0};}
}
test('toggle changes target scope without firing; pointer, held tools, keyboard and chair respect scope',async()=>{
 const previous={document:globalThis.document,window:globalThis.window,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight};
 const document=new Node(),window=new Node(),nodes=new Map();document.body=new Node();document.getElementById=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};document.createElement=()=>new Node();document.querySelectorAll=()=>[];document.querySelector=()=>new Node();
 Object.assign(globalThis,{document,window,innerWidth:1280,innerHeight:720});
 const canvas=new Node();canvas.getBoundingClientRect=()=>({left:0,top:0,width:1280,height:720});let captured=null;canvas.setPointerCapture=id=>captured=id;canvas.hasPointerCapture=id=>captured===id;canvas.releasePointerCapture=()=>{captured=null;};
 const play=createGroupPlay({canvas,onMode(){},soundEnabled:()=>false});
 try{
  await play.configure([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}]);play.enter();
  const state=document.getElementById('viewport').dataset,step=(n=1)=>{for(let i=0;i<n;i++)play.update(1/60);};
  const click=(index=0,type='pointerdown',extra={})=>{step();const p=JSON.parse(state.groupCenters)[index];canvas.emit(type,{button:0,pointerId:1,clientX:p.x,clientY:p.y,preventDefault(){},...extra});step();};
  step();assert.equal(state.groupActions,'0,0,0');document.getElementById('allCharacters').onclick();step();assert.equal(state.groupAll,'true');assert.equal(state.groupActions,'0,0,0');
  click(1);assert.equal(state.groupActions,'1,1,1');assert.equal(state.groupBruises,'1,1,1');
  play.select('electric');click(1);assert.equal(state.groupElectric,3);step(150);assert.equal(state.groupElectric,3,'held effects do not stop after the former 1.5-second timer');
  click(1,'pointerup');assert.equal(state.groupElectric,0);
  play.select('fire');play.key({key:' ',code:'Space',preventDefault(){}});step(20);assert.equal(state.groupBurn,'true,true,true');document.emit('keyup',{code:'Space'});step();
  play.select('water');click();step(100);assert.ok(state.groupWet.split(',').every(n=>Number(n)>.7));assert.equal(state.groupBurn,'false,false,false');
  play.select('hold');play.perform();step();assert.equal(state.groupAnchored,'true,true,true');play.perform();step();assert.equal(state.groupAnchored,'false,false,false');
  play.setAll(false);play.perform();step();assert.equal(state.groupAnchored.split(',').filter(n=>n==='true').length,1);play.setAll(true);step();assert.equal(document.getElementById('holdLabel').textContent,'의자에 묶기');play.perform();step();assert.equal(state.groupAnchored,'true,true,true');play.perform();
  play.reset();step();play.select('grab');click(0);assert.equal(state.groupDragging,'body,body,body');click(0,'pointermove',{clientX:470,clientY:220});step(15);click(0,'pointercancel');assert.equal(state.groupDragging,',,');
  play.reset();play.setAll(false);play.select('punch');click(0);step(20);click(0);assert.equal(state.groupActions,'2,0,0');
  play.select('electric');click();assert.equal(state.groupElectric,1);play.setAll(true);step();assert.equal(state.groupElectric,0,'changing scope cancels a held action');
  play.select('electric');click();assert.equal(state.groupElectric,3);window.emit('blur');step();assert.equal(state.groupElectric,0);
  play.reset();play.select('shoot');click();step(480);assert.equal(state.groupDowned,'true,true,true');assert.equal(state.groupBleeding,'1,1,1');
  click();assert.equal(state.groupActions,'2,2,2');assert.equal(state.groupDowned,'true,true,true');
  play.reset();step();assert.equal(state.groupDowned,'false,false,false');assert.equal(state.groupBleeding,'0,0,0');assert.equal(state.groupLegInjuries,'0,0;0,0;0,0');
  play.setAll(false);play.select('hold');play.perform();step();const restrained=state.groupAnchored.split(',');assert.equal(restrained.filter(n=>n==='true').length,1);
  play.setAll(true);play.select('fire');play.perform();step(90);assert.equal(state.groupBurn,'true,true,true');
  assert.deepEqual(state.groupRunning.split(','),restrained.map(n=>String(n!=='true')),'all-target fire respects each individual chair');
  play.select('water');play.perform();step(60);assert.equal(state.groupRunning,'false,false,false');assert.equal(state.groupBurn,'false,false,false');
  play.reset();step();assert.equal(state.groupRunning,'false,false,false');
 }finally{play.exit();await play.configure([]);for(const [key,value] of Object.entries(previous))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
