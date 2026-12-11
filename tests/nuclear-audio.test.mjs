import test from 'node:test';
import assert from 'node:assert/strict';
import {nuclearSoundSamples,createNuclearAudio,NUCLEAR_SOUND_SECONDS} from '../src/nuclear-audio.js';

function random(){let seed=42;return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
test('impact has a strong onset, a rolling stereo tail and silence after about three seconds',()=>{
 const rate=24000,[left,right]=nuclearSoundSamples(rate,random());
 assert.ok(NUCLEAR_SOUND_SECONDS>=3&&NUCLEAR_SOUND_SECONDS<3.5);
 const rms=(a,start,end)=>{const part=a.subarray(Math.floor(start*rate),Math.floor(end*rate));return Math.sqrt(part.reduce((n,v)=>n+v*v,0)/part.length);};
 assert.ok(rms(left,.01,.25)>rms(left,1.8,2.5)*1.5);
 assert.ok(rms(left,1,2)>.02);assert.ok(rms(left,2.9,3)<rms(left,1,2)*.2);
 assert.ok(left.every(v=>Number.isFinite(v)&&Math.abs(v)<=.86));assert.ok(right.every(v=>Number.isFinite(v)&&Math.abs(v)<=.86));
 assert.ok(left[0]===0&&left.at(-1)===0);assert.notDeepEqual(left,right);
});
function fakeContext(){
 const nodes=[],sources=[],param=()=>({value:0,setTargetAtTime(value){this.value=value;}});
 const node=()=>{const n={disconnected:false,connect(other){return other;},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 return {currentTime:0,sampleRate:1000,destination:{},nodes,sources,
  createBuffer:(channels,size)=>{const data=Array.from({length:channels},()=>new Float32Array(size));return {getChannelData:i=>data[i]};},
  createGain:()=>Object.assign(node(),{gain:param()}),
  createDynamicsCompressor:()=>Object.assign(node(),{threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
  createBufferSource:()=>{const n=Object.assign(node(),{start(){this.started=true;},stop(){this.stops=(this.stops||0)+1;}});sources.push(n);return n;}
 };
}
test('repeat impacts are bounded; mute/reset and normal completion release sources',()=>{
 const context=fakeContext(),engine=createNuclearAudio(context);
 for(let i=0;i<6;i++)engine.play(100);
 assert.equal(engine.count,3);assert.ok(context.sources.slice(0,3).every(s=>s.disconnected&&s.stops===1));
 context.sources[3].onended();assert.equal(engine.count,2);
 engine.stop();engine.stop();assert.equal(engine.count,0);assert.ok(context.sources.every(s=>s.disconnected));
 assert.ok(context.nodes.slice(2).every(n=>n.disconnected));
 engine.play();assert.equal(engine.count,1);context.sources.at(-1).onended();assert.equal(engine.count,0);
});
