// Cinematic, synthesized impact: a sharp crack, a deep body and a wide rolling tail.
// Cached PCM avoids new oscillators/filters for every overlapping detonation.
export const NUCLEAR_SOUND_SECONDS=3;
export function nuclearSoundSamples(rate,random=Math.random){
 const n=Math.ceil(rate*NUCLEAR_SOUND_SECONDS),body=new Float32Array(n),roll=new Float32Array(n);
 let low=0,deep=0,phase=0;
 const lowMix=1-Math.exp(-2*Math.PI*310/rate),deepMix=1-Math.exp(-2*Math.PI*82/rate);
 for(let i=0;i<n;i++){
  const t=i/rate,noise=random()*2-1;low+=(noise-low)*lowMix;deep+=(noise-deep)*deepMix;
  phase+=2*Math.PI*(31+77*Math.exp(-t*5))/rate;
  const attack=Math.min(1,t/.003),fade=Math.min(1,(NUCLEAR_SOUND_SECONDS-t)/.7);
  body[i]=attack*(noise*.48*Math.exp(-t*25)+low*2.2*Math.exp(-t*3.8)+Math.sin(phase)*.65*Math.exp(-t*1.65));
  const swell=(1-Math.exp(-t*7))*Math.exp(-t*.7)*fade;
  const waves=.6+.2*Math.sin(t*9.2)+.13*Math.sin(t*16.4+.7)+.07*Math.sin(t*3.5);
  roll[i]=(deep*5+Math.sin(t*2*Math.PI*37)*.15+low*.65)*swell*waves;
 }
 const channels=[new Float32Array(n),new Float32Array(n)];
 for(let c=0;c<2;c++)for(let i=0;i<n;i++){
  let value=body[i]+roll[i];
  for(const [delay,gain] of [[.12,.28],[.29,.23],[.53,.18],[.79,.12]]){
   const j=i-Math.round((delay+c*.037)*rate);if(j>=0)value+=body[j]*gain+roll[j]*gain*.7;
  }
  channels[c][i]=Math.tanh(value*1.12)*.86*Math.min(1,(n-1-i)/(.08*rate));
 }
 return channels;
}

export function createNuclearAudio(context){
 const samples=nuclearSoundSamples(context.sampleRate),buffer=context.createBuffer(2,samples[0].length,context.sampleRate);
 samples.forEach((data,i)=>buffer.getChannelData(i).set(data));
 const compressor=context.createDynamicsCompressor(),output=context.createGain();
 compressor.threshold.value=-12;compressor.knee.value=14;compressor.ratio.value=6;compressor.attack.value=.003;compressor.release.value=.5;
 output.gain.value=.85;compressor.connect(output).connect(context.destination);
 const voices=new Set();
 function balance(){output.gain.setTargetAtTime(.85/Math.sqrt(Math.max(1,voices.size)),context.currentTime,.025);}
 function play(strength=1.5){
  // Keep repeat attacks responsive without stacking an unlimited low-frequency roar.
  while(voices.size>=3)voices.values().next().value.stop();
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
  gain.gain.value=.72+.16*Math.max(0,Math.min(1,(strength-.6)/1.9));
  source.connect(gain).connect(compressor);let done=false;
  function release(){if(done)return;done=true;source.disconnect();gain.disconnect();voices.delete(voice);balance();}
  const voice={stop(){if(done)return;try{source.stop();}catch{}release();}};
  source.onended=release;voices.add(voice);balance();source.start();return voice;
 }
 return {play,stop(){for(const voice of [...voices])voice.stop();},get count(){return voices.size;}};
}
