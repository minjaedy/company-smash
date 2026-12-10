import {createJetVoice} from './flight-audio.js';
// The helicopter keeps its existing low rotor modulation.
export function createAircraftVoice(context,kind){
 if(kind==='jet')return createJetVoice(context);
 const output=context.createGain();output.gain.value=0;output.connect(context.destination);
 const nodes=[output],sources=[],isJet=kind==='jet',seconds=2;
 const buffer=context.createBuffer(1,context.sampleRate*seconds,context.sampleRate),data=buffer.getChannelData(0);
 let smooth=0;for(let i=0;i<data.length;i++){smooth=smooth*.94+(Math.random()*2-1)*.06;data[i]=isJet?(Math.random()*2-1)*.35+smooth:smooth*2.5;}
 const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;sources.push(noise);
 const filter=context.createBiquadFilter();filter.type=isJet?'lowpass':'bandpass';filter.frequency.value=isJet?1300:210;filter.Q.value=.6;nodes.push(filter);
 const pulse=context.createGain();pulse.gain.value=isJet?.7:.55;nodes.push(pulse);noise.connect(filter).connect(pulse).connect(output);
 const engine=context.createOscillator(),tone=context.createGain();engine.type=isJet?'sawtooth':'triangle';engine.frequency.value=isJet?150:58;tone.gain.value=isJet?.08:.2;engine.connect(tone).connect(output);sources.push(engine);nodes.push(tone);
 if(!isJet){const rotor=context.createOscillator(),depth=context.createGain();rotor.type='sine';rotor.frequency.value=17;depth.gain.value=.44;rotor.connect(depth).connect(pulse.gain);sources.push(rotor);nodes.push(depth);}
 sources.forEach(source=>source.start());let stopped=false;
 return {
  update(age,life){if(stopped)return;const arrival=Math.min(1,age/(isJet?2.1:2.6)),departure=Math.min(1,(life-age)/(isJet?2:2.2));
   output.gain.setTargetAtTime(Math.max(0,Math.min(arrival,departure))*(isJet?.38:.43),context.currentTime,.08);
   engine.frequency.setTargetAtTime(isJet?185-age*10:58+Math.sin(age*1.7)*3,context.currentTime,.1);
   filter.frequency.setTargetAtTime(isJet?1900-age*150:230,context.currentTime,.1);
  },
  stop(){if(stopped)return;stopped=true;sources.forEach(source=>{try{source.stop();}catch{}source.disconnect();});nodes.forEach(node=>node.disconnect());}
 };
}
