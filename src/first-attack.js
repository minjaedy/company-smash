import * as THREE from 'three';

// One reaction per fresh scene. Restoring the city arms the introduction again.
export function createFirstAttack({camera,controls,npc,mouth,arms,head,bubble,label,overlay,dialogue,viewport,body=document.body}){
 let played=false,shot=null;
 const ease=t=>t*t*(3-2*t),v=new THREE.Vector3();
 function finish(){
  if(!shot)return;
  camera.position.copy(shot.exit);controls.target.copy(shot.exitTarget);camera.fov=shot.fov;camera.updateProjectionMatrix();
  controls.enabled=shot.enabled;controls.autoRotate=shot.auto;controls.update();
  npc.g.visible=npc.enabled;npc.g.rotation.x=0;if(head){head().rotation.x=0;head().position.y=head().position.z=0;}label().visible=true;bubble().visible=false;
  overlay.hidden=true;body.classList.remove('first-attack');shot=null;viewport.dataset.introActive='false';
 }
 function start(threat,exit,exitTarget){
  if(played)return false;played=true;
  const base=npc.g.position.clone(),toward=threat().clone().sub(base);toward.y=0;toward.normalize();
  if(toward.lengthSq()<.1)toward.set(0,0,-1);
  const side=new THREE.Vector3(-toward.z,0,toward.x);
  const low=base.clone().addScaledVector(toward,24).addScaledVector(side,42).add(new THREE.Vector3(0,3,0));
  const look=base.clone().addScaledVector(toward,2).add(new THREE.Vector3(0,22,0));
  shot={age:0,threat,low,look,exit,exitTarget,from:camera.position.clone(),fromTarget:controls.target.clone(),fov:camera.fov,enabled:controls.enabled,auto:controls.autoRotate};
  controls.enabled=false;controls.autoRotate=false;overlay.hidden=false;dialogue.hidden=true;
  body.classList.add('first-attack');viewport.dataset.introActive='true';viewport.dataset.introCount='1';
  return true;
 }
 function update(dt){
  if(!shot)return;const s=shot;s.age+=dt;const entering=ease(Math.min(1,s.age/.65));
  if(s.age<2.9){camera.position.lerpVectors(s.from,s.low,entering);controls.target.lerpVectors(s.fromTarget,s.look,entering);camera.fov=THREE.MathUtils.lerp(s.fov,62,entering);}
  else{const leaving=ease(Math.min(1,(s.age-2.9)/1.1));camera.position.lerpVectors(s.low,s.exit,leaving);controls.target.lerpVectors(s.look,s.exitTarget,leaving);camera.fov=THREE.MathUtils.lerp(62,s.fov,leaving);}
  camera.updateProjectionMatrix();camera.lookAt(controls.target);
  npc.g.visible=true;v.copy(s.threat()).sub(npc.g.position);
  npc.g.rotation.y=Math.atan2(v.x,v.z);npc.g.rotation.x=-Math.min(.13,Math.atan2(v.y,Math.hypot(v.x,v.z))*.18);
  if(head){const a=Math.min(.5,Math.atan2(v.y,Math.hypot(v.x,v.z))*.65),rig=head();rig.rotation.x=-a;rig.position.y=6.8*(1-Math.cos(a));rig.position.z=6.8*Math.sin(a);}mouth.scale.y=1.7;arms[0].rotation.z=-1.1;arms[1].rotation.z=1.35;
  bubble().visible=false;label().visible=false;dialogue.hidden=s.age<.8||s.age>2.9;
  viewport.dataset.introGaze='incoming';
  if(s.age>=4)finish();
 }
 function reset(){finish();played=false;viewport.dataset.introCount='0';viewport.dataset.introGaze='';viewport.dataset.introActive='false';}
 return {start,update,finish,reset,get active(){return !!shot;},get played(){return played;},get worldSpeed(){return shot&&shot.age<2.9?.18:1;}};
}
