import test from 'node:test';
import assert from 'node:assert/strict';
import {jetSoundState,projectileSoundState,createJetVoice,createProjectileVoice} from '../src/flight-audio.js';

test('jet builds a high whine, drops in pitch on flyby, and fades out',()=>{
 const life=7,early=jetSoundState(.3,life),approach=jetSoundState(life*.38,life),passing=jetSoundState(life*.43,life),depart=jetSoundState(life*.55,life);
 assert.ok(approach.pitch>early.pitch*1.5);
 assert.ok(depart.pitch<approach.pitch*.7);
 assert.ok(passing.gain>early.gain*3);
 assert.ok(early.pan<0&&depart.pan>0);
 assert.equal(jetSoundState(0,life).gain,0);assert.equal(jetSoundState(life,life).gain,0);
});
for(const kind of ['missile','nuclear'])test(`${kind} gets closer and louder until impact`,()=>{
 let previous={gain:0,pitch:0};
 for(let age=0;age<=2;age+=.1){const s=projectileSoundState(age,2,kind);assert.ok(s.gain>=previous.gain);assert.ok(s.pitch>=previous.pitch);assert.ok(s.gain<1);previous=s;}
});
function fakeContext(){
 const nodes=[],sources=[];
 const param=()=>({value:0,setTargetAtTime(value){this.value=value;},cancelScheduledValues(){}});
 const node=()=>{const n={disconnected:false,connect(){return arguments[0];},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 const source=()=>{const n={...node(),frequency:param(),start(){this.started=true;},stop(){this.stops=(this.stops||0)+1;}};nodes[nodes.length-1]=n;sources.push(n);return n;};
 return {currentTime:0,sampleRate:100,destination:{},nodes,sources,createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()}),createOscillator:source,createBufferSource:source,createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})};
}
for(const kind of ['jet','missile','nuclear'])test(`${kind} voice stops once and releases sources on impact or mute`,()=>{
 const ctx=fakeContext(),voice=kind==='jet'?createJetVoice(ctx):createProjectileVoice(ctx,kind);
 voice.update(.5,2);assert.ok(ctx.sources.every(s=>s.started));
 voice.stop();voice.stop();voice.update(1,2);
 assert.ok(ctx.sources.every(s=>s.stops===1));
 for(const s of ctx.sources)s.onended();
 assert.ok(ctx.sources.every(s=>s.disconnected));
});
