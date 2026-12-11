const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));

// Envelope follows the existing flyover: build, sharp Doppler drop, long receding tail.
export function jetSoundState(age,life){
 const t=clamp(age/Math.max(.1,life)),closest=life*.43,arrival=clamp(age/closest);
 const passed=.5+.5*Math.tanh((age-closest)/.19),departure=clamp((age-closest)/(life-closest));
 return {
  gain:(.035+.68*Math.exp(-(((age-closest)/1.3)**2)))*clamp(age/.25)*clamp((life-age)/1.2),
  pitch:(580+1050*arrival)*(1.12-.48*passed)*(1-.46*departure),
  air:1500+4700*Math.exp(-(((age-closest)/1.65)**2)),
  pan:Math.tanh((t-.43)*4.5)*.85
 };
}
export function projectileSoundState(age,life,kind){
 const t=clamp(age/Math.max(.1,life)),missile=kind==='missile';
 return {gain:(.07+(missile?.56:.45)*t**1.3)*clamp(age/.08),pitch:(missile?460:270)+(missile?1600:1750)*t**1.5,air:(missile?1800:1050)+3000*t,pan:(1-t)*(missile?-.55:.25)};
}

function voiceGraph(context){
 const sources=[],nodes=[],output=context.createGain();output.gain.value=0;nodes.push(output);
 const pan=context.createStereoPanner?.();if(pan){output.connect(pan);pan.connect(context.destination);nodes.push(pan);}else output.connect(context.destination);
 let stopped=false,pending=0,disposed=false;
 function clean(){if(disposed)return;disposed=true;sources.forEach(s=>s.disconnect());nodes.forEach(n=>n.disconnect());}
 function oscillator(type,frequency,level){const source=context.createOscillator(),gain=context.createGain();source.type=type;source.frequency.value=frequency;gain.gain.value=level;source.connect(gain).connect(output);sources.push(source);nodes.push(gain);return source;}
 function noise(level,frequency){
  const source=context.createBufferSource(),buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate),data=buffer.getChannelData(0);let low=0;
  for(let i=0;i<data.length;i++){const white=Math.random()*2-1;low=low*.96+white*.04;data[i]=white*.78+low*.8;}
  source.buffer=buffer;source.loop=true;
  const filter=context.createBiquadFilter(),gain=context.createGain();filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.55;gain.gain.value=level;source.connect(filter).connect(gain).connect(output);sources.push(source);nodes.push(filter,gain);return filter;
 }
 function start(){sources.forEach(source=>source.start());}
 function automate(param,value,smoothing=.045){param.setTargetAtTime(value,context.currentTime,smoothing);}
 function mix(state){automate(output.gain,state.gain);if(pan)automate(pan.pan,state.pan,.07);}
 function stop(){
  if(stopped)return;stopped=true;pending=sources.length;
  output.gain.cancelScheduledValues(context.currentTime);output.gain.setTargetAtTime(0,context.currentTime,.006);
  // Short fade prevents an audio click at impact; nodes are released when the fade ends.
  for(const source of sources){source.onended=()=>{if(--pending===0)clean();};try{source.stop(context.currentTime+.035);}catch{if(--pending===0)clean();}}
  if(!sources.length)clean();
 }
 return {sources,nodes,oscillator,noise,start,automate,mix,stop,get stopped(){return stopped;}};
}

export function createJetVoice(context){
 const v=voiceGraph(context),air=v.noise(.95,2000),whine=v.oscillator('triangle',700,.12),harmonic=v.oscillator('sine',1400,.035),body=v.oscillator('triangle',125,.065);
 v.start();
 return {update(age,life,level=1){if(v.stopped)return;const s=jetSoundState(age,life);v.mix({...s,gain:s.gain*clamp(level)});v.automate(air.frequency,s.air,.08);v.automate(whine.frequency,s.pitch);v.automate(harmonic.frequency,s.pitch*2.015);v.automate(body.frequency,90+s.pitch*.08,.08);},stop:v.stop};
}

export function createProjectileVoice(context,kind){
 const v=voiceGraph(context),missile=kind==='missile',air=v.noise(missile?.7:.32,1400),whistle=v.oscillator('sine',400,missile?.14:.19),overtone=v.oscillator('sine',800,missile?.035:.045);
 const thrust=missile?v.oscillator('triangle',180,.08):null;
 v.start();
 return {update(age,life,level=1){if(v.stopped)return;const s=projectileSoundState(age,life,kind);v.mix({...s,gain:s.gain*clamp(level)});v.automate(air.frequency,s.air,.08);v.automate(whistle.frequency,s.pitch*(1+.012*Math.sin(age*38)));v.automate(overtone.frequency,s.pitch*(missile?1.99:1.48));if(thrust)v.automate(thrust.frequency,180+s.pitch*.16);},stop:v.stop};
}
