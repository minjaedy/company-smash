import * as THREE from 'three';

// A reusable cartoon effect, with a fixed number of segments and no persistent marks.
export function createElectricEffect(scene,body,random=Math.random){
 const group=new THREE.Group();group.visible=false;group.matrixAutoUpdate=false;scene.add(group);
 const geometry=new THREE.CylinderGeometry(1,1,1,5),capacity=144;
 const core=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color:'#d5faff',toneMapped:false}),capacity);
 const glow=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color:'#42bcff',transparent:true,opacity:.25,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),capacity);
 for(const mesh of [glow,core]){mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);}
 const light=new THREE.PointLight('#73d9ff',0,22,1.5);light.position.set(0,4.8,3);group.add(light);
 const paths=[
  [[-2.2,.5,1],[-2.1,7.7,1]],[[2.1,7.9,1],[2.3,.6,1]],
  [[-2.3,4.4,1.5],[2.3,5.3,1.8]],[[0,8.7,1.6],[-.4,.3,1.7]],
  [[-1.8,7.5,1.8],[1.6,1.1,1.8]],[[1.8,7.5,1.8],[-1.8,1.2,1.8]],
  [[-2.5,3,1.3],[.9,7.5,1.4]],[[2.5,3.2,1.3],[-.8,7.8,1.4]]
 ];
 const dummy=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),delta=new THREE.Vector3();
 let held=false,clock=0,age=0,count=0;
 function segment(from,to,radius=.023){
  if(count>=capacity)return;delta.copy(to).sub(from);const length=delta.length();if(length<.001)return;
  dummy.position.copy(from).add(to).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,delta.divideScalar(length));
  dummy.scale.set(radius,length,radius);dummy.updateMatrix();core.setMatrixAt(count,dummy.matrix);
  dummy.scale.set(radius*3.5,length,radius*3.5);dummy.updateMatrix();glow.setMatrixAt(count,dummy.matrix);count++;
 }
 function redraw(){
  count=0;
  for(const [a,b] of paths){
   const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);let from=start;
   for(let i=1;i<=10;i++){
    const to=start.clone().lerp(end,i/10);
    if(i<10)to.add(new THREE.Vector3((random()-.5)*.95,(random()-.5)*.65,(random()-.5)*.35));
    segment(from,to);
    if(i===3||i===7){const fork=to.clone().add(new THREE.Vector3((random()-.5)*1.9,(random()-.5)*1.1,.2));segment(to,fork,.015);}
    from=to;
   }
  }
  core.count=glow.count=count;core.instanceMatrix.needsUpdate=glow.instanceMatrix.needsUpdate=true;
 }
 function stop(){held=false;clock=age=count=0;group.visible=false;core.count=glow.count=0;light.intensity=0;}
 return {start(){if(held)return;held=true;clock=.1;group.visible=true;},stop,
  update(dt){if(!held)return;age+=dt;clock+=dt;body.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,false);group.matrix.copy(scene.matrixWorld).invert().multiply(body.matrixWorld);group.matrixWorldNeedsUpdate=true;
   if(clock>=.055){clock=0;redraw();}light.intensity=3+Math.sin(age*23)*.45;
  },get held(){return held;},get count(){return count;},get age(){return age;},
  dispose(){stop();scene.remove(group);geometry.dispose();core.material.dispose();glow.material.dispose();core.dispose();glow.dispose();}
 };
}

// Applied only after physics, then undone before the next physics step or release.
export function createElectricJitter(body,limbs,head){
 let saved=[];
 function reset(){for(const [target,key,value] of saved)target[key]=value;saved=[];}
 function add(target,key,value){saved.push([target,key,target[key]]);target[key]+=value;}
 return {reset,apply(time){reset();add(body.position,'x',Math.sin(time*83)*.09);add(body.position,'y',Math.sin(time*61)*.035);add(body.rotation,'z',Math.sin(time*73)*.026);
  limbs.forEach((limb,i)=>add(limb.rotation,'z',Math.sin(time*69+i*1.7)*.12));add(head.rotation,'z',Math.sin(time*79)*.045);
 }};
}

export function createElectricVoice(context){
 const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
 const buffer=context.createBuffer(1,context.sampleRate,context.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++){const t=i/context.sampleRate,gate=.2+.8*Math.max(0,Math.sin(t*2*Math.PI*17));data[i]=((Math.random()*2-1)*.65+Math.sin(t*2*Math.PI*96)*.2)*gate;}
 source.buffer=buffer;source.loop=true;filter.type='bandpass';filter.frequency.value=1500;filter.Q.value=.65;
 gain.gain.setValueAtTime(0,context.currentTime);gain.gain.linearRampToValueAtTime(.12,context.currentTime+.025);
 source.connect(filter).connect(gain).connect(context.destination);source.start();let stopped=false;
 source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
 return {stop(){if(stopped)return;stopped=true;gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setTargetAtTime(0,context.currentTime,.008);source.stop(context.currentTime+.05);}};
}
