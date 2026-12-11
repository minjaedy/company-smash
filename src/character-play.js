import * as THREE from 'three';
import {createCharacterInjuries} from './character-injuries.js';
import {createCharacterReactions} from './character-reactions.js';
import {stepGrip,stepLimb,stepFlex,stepFlight} from './character-physics.js';
import {fitCharacterCamera} from './character-framing.js';
import {createFireParticles,createHeldBurn,createSootCoating} from './fire-effects.js';
import {createElectricEffect,createElectricJitter,createElectricVoice} from './electric-effects.js';

// A self-contained slapstick stage. City state is parked and restored on exit.
export function createCharacterPlay({canvas,npc,arms,legs,mouth,suit,onMode,soundEnabled,embedded=false,sharedCamera=null,doc=document}) {
 const $=id=>doc.getElementById(id), clamp=THREE.MathUtils.clamp;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#101a22');
 scene.fog=new THREE.Fog('#101a22',45,110);
 const camera=sharedCamera||new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,500);
 scene.add(new THREE.HemisphereLight('#e2efff','#5e443a',2.8));
 const key=new THREE.DirectionalLight('#ffe0c2',4);key.position.set(-5,12,9);scene.add(key);
 const rim=new THREE.DirectionalLight('#78bedb',3);rim.position.set(6,9,-7);scene.add(rim);
 const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.55,...extra});
 const platform=new THREE.Mesh(new THREE.CylinderGeometry(6,6.5,.4,80),material('#263742',{metalness:.35}));
 platform.position.y=-.25;scene.add(platform);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,180),material('#131f27'));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.47;scene.add(floor);
 const trim=new THREE.Mesh(new THREE.TorusGeometry(5.9,.035,8,100),material('#d39b76',{emissive:'#b9673c',emissiveIntensity:.4}));
 trim.rotation.x=-Math.PI/2;trim.position.y=-.015;scene.add(trim);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.2,40),new THREE.MeshBasicMaterial({color:'#02060a',transparent:true,opacity:.35,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;shadow.scale.y=.65;scene.add(shadow);
 if(embedded){for(const child of [...scene.children])if(child.isLight||child===platform||child===floor||child===trim){scene.remove(child);child.geometry?.dispose();child.material?.dispose();}}
 const stagePoint=point=>scene.worldToLocal(point),worldPoint=point=>scene.localToWorld(point);
 const headRig=new THREE.Group();
 for(const part of [...npc.g.children])if(part.isMesh&&part.position.y>6)headRig.add(part);
 npc.g.add(headRig);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.52,.6,1,16),material('#e1b493'));neck.position.y=5.7;neck.visible=false;npc.g.add(neck);
 let neckStretch=0;
 const limbRigs=[...arms,...legs].map((root,index)=>{
  const upper=root.children[0],tip=root.children[1],isArm=index<2;
  const joint=new THREE.Group();joint.position.y=isArm?-.85:-1.05;root.add(joint);
  const lower=new THREE.Mesh(upper.geometry,upper.material);lower.scale.set(isArm?.65:.85,isArm?1.1:1.15,isArm?.75:.85);lower.position.y=isArm?-.55:-.575;joint.add(lower);joint.visible=false;
  return {root,upper,tip,joint,isArm,index,original:{position:upper.position.clone(),scale:upper.scale.clone(),tipPosition:tip.position.clone()},angle:0,omega:0,bend:0,bendV:0};
 });
 const injuries=createCharacterInjuries({head:headRig,armJoints:limbRigs.slice(0,2).map(r=>r.joint),legJoints:limbRigs.slice(2).map(r=>r.joint)});
 function articulate(enabled){for(const rig of limbRigs){
  rig.joint.visible=enabled;rig.joint.rotation.set(0,0,0);
  if(enabled){rig.upper.scale.y=1.15;rig.upper.position.y=rig.isArm?-.325:-.475;rig.joint.add(rig.tip);rig.tip.position.set(0,rig.isArm?-1.15:-1.2,rig.isArm?0:.3);}
  else{rig.upper.position.copy(rig.original.position);rig.upper.scale.copy(rig.original.scale);rig.root.add(rig.tip);rig.tip.position.copy(rig.original.tipPosition);}
 }}

 const support=new THREE.Group();scene.add(support);support.visible=false;
 const meshBox=(parent,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;};
 const wood=material('#684a39'),metal=material('#71808b',{metalness:.65});
 meshBox(support,3.5,.3,3.3,0,2.35,.3,wood);meshBox(support,3.5,3.8,.3,0,4.1,-1.2,wood);
 for(const x of [-1.4,1.4])for(const z of [-1.05,1.6])meshBox(support,.2,2.4,.2,x,1.15,z,metal);
 for(const y of [3.35,4.05,4.7]){const belt=new THREE.Mesh(new THREE.TorusGeometry(1.7,.09,10,48),material('#c3a278'));belt.rotation.x=Math.PI/2;belt.scale.y=.77;belt.position.y=y;support.add(belt);}
 // Seated lower legs: knees bent, with feet resting on the platform.
 const seatedLegs=new THREE.Group();support.add(seatedLegs);
 for(const x of [-.65,.65]){meshBox(seatedLegs,.85,.85,2.1,x,2.65,.8,material('#313a41'));meshBox(seatedLegs,.85,2.1,.85,x,1.45,1.5,material('#313a41'));meshBox(seatedLegs,1,.45,1.6,x,.25,1.8,material('#313a41'));}

 const bucket=new THREE.Group();scene.add(bucket);bucket.visible=false;
 const bucketMat=material('#83a9bd',{metalness:.65,side:THREE.DoubleSide});
 const bucketBody=new THREE.Mesh(new THREE.CylinderGeometry(1.15,.85,1.8,32,1,true),bucketMat);bucket.add(bucketBody);
 const bucketBase=new THREE.Mesh(new THREE.CircleGeometry(.85,32),bucketMat);bucketBase.rotation.x=-Math.PI/2;bucketBase.position.y=-.9;bucket.add(bucketBase);
 const handle=new THREE.Mesh(new THREE.TorusGeometry(1.12,.065,8,32,Math.PI),metal);handle.position.y=.7;bucket.add(handle);
 const waterDisk=new THREE.Mesh(new THREE.CircleGeometry(1.06,32),material('#6bc7ed',{transparent:true,opacity:.78}));waterDisk.rotation.x=-Math.PI/2;waterDisk.position.y=.65;bucket.add(waterDisk);

 const palm=new THREE.Group();scene.add(palm);palm.visible=false;const skin=material('#e4b794');
 const palmBody=new THREE.Mesh(new THREE.SphereGeometry(1,18,12),skin);palmBody.scale.set(.8,1,.25);palm.add(palmBody);
 for(let i=0;i<4;i++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.17,.8+(i===1?.16:0),4,8),skin);finger.position.set((i-1.5)*.37,1,0);palm.add(finger);}
 const palmThumb=new THREE.Mesh(new THREE.CapsuleGeometry(.23,.65,4,8),skin);palmThumb.rotation.z=-.65;palmThumb.position.set(-.9,.1,0);palm.add(palmThumb);
 const blaster=new THREE.Group();scene.add(blaster);blaster.visible=false;
 const blasterMat=material('#536b80',{metalness:.55}),accent=material('#d19161');
 meshBox(blaster,.65,.8,2,0,0,0,blasterMat);const grip=meshBox(blaster,.55,1.25,.65,0,-.7,.5,blasterMat);grip.rotation.x=-.25;
 const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.4,16),accent);barrel.rotation.x=Math.PI/2;barrel.position.z=-1.1;blaster.add(barrel);
 const muzzle=new THREE.Mesh(new THREE.OctahedronGeometry(.55),new THREE.MeshBasicMaterial({color:'#ffe0a0'}));muzzle.position.z=-1.55;blaster.add(muzzle);
 const tracer=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:'#ffe7ac',transparent:true,opacity:.8}));scene.add(tracer);tracer.visible=false;
 const gripMark=new THREE.Mesh(new THREE.TorusGeometry(.22,.055,8,24),new THREE.MeshBasicMaterial({color:'#ecc99f',depthTest:false}));scene.add(gripMark);gripMark.visible=false;gripMark.renderOrder=20;

 const glove=new THREE.Group();scene.add(glove);glove.visible=false;
 const gloveMat=material('#d15e4a',{metalness:.15});
 const gloveBall=new THREE.Mesh(new THREE.SphereGeometry(.92,24,18),gloveMat);gloveBall.scale.set(1,.85,1.15);glove.add(gloveBall);
 const thumb=new THREE.Mesh(new THREE.SphereGeometry(.42,16,12),gloveMat);thumb.position.set(-.65,-.3,.12);glove.add(thumb);
 const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.65,.7,.65,24),material('#ede1ce'));cuff.rotation.x=Math.PI/2;cuff.position.z=1;glove.add(cuff);
 const impact=new THREE.Mesh(new THREE.RingGeometry(.75,1,32),new THREE.MeshBasicMaterial({color:'#ffce82',transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));scene.add(impact);

 const count=400, particles=[];
 const particleMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),material('#ffffff',{roughness:.25,metalness:.1}),count);
 particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);particleMesh.frustumCulled=false;particleMesh.count=0;scene.add(particleMesh);
 const dummy=new THREE.Object3D(),color=new THREE.Color(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
 let active=false,tool='punch',parked=null,anchored=false,drag=null,wet=0,t=0;
 let recoil=0,recoilV=0,gloveAge=2,bubbleTime=0,combo=0,lastPunch=-9;
 let bucketAge=3,slapAge=2,shotAge=2,impactAge=2,reactTime=0,waterClock=0;
 let baseDistance=30,viewHeight=4.5,viewX=0;
 let loose=false,downed=false,flopEnergy=0,headTilt=0,headTiltV=0;
 const centerOfMass=new THREE.Vector3(0,4.1,0),limbAcceleration=new THREE.Vector3(),lastVelocity=new THREE.Vector3();
 const bucketTarget=new THREE.Vector3(),shotTarget=new THREE.Vector3(),palmHit=new THREE.Vector3();
 let audio=null;const velocity=new THREE.Vector3(),gloveHit=new THREE.Vector3(),gloveStart=new THREE.Vector3();
 let baseColor=suit.color.clone();
 const flame=createFireParticles(scene,{capacity:440}),burn=createHeldBurn(),soot=createSootCoating();
 const torch=new THREE.Mesh(new THREE.CylinderGeometry(.24,.4,1.8,16),material('#57616a',{metalness:.65}));torch.visible=false;scene.add(torch);
 const fireLight=new THREE.PointLight('#ff9638',0,18,1.5);scene.add(fireLight);
 let burnClock=0,firePointer=null,fireKeyboard=false;
 let burnRunTime=0,burnRunBlend=0,burnRunning=false;
 // Keep each toy in its own lane, including the five-character mobile layout.
 const burnRunRange=embedded?1.15:2.6;
 const burnRunSpeed=2.1+[...npc.name].reduce((sum,c)=>sum+c.codePointAt(0),0)%7*.07;
 const fireAim=new THREE.Vector3(0,4.5,1),flameOrigin=new THREE.Vector3(),flameTarget=new THREE.Vector3();
 function stopFire(){const id=firePointer;firePointer=null;fireKeyboard=false;burn.stop();torch.visible=false;releasePointer(id);$('viewport').dataset.characterFlameHeld='false';}
 function clearBurn(){stopFire();soot.clear();flame.clear();burn.reset();burnClock=0;burnRunTime=burnRunBlend=0;burnRunning=false;fireLight.intensity=0;$('viewport').dataset.characterBurn='false';$('viewport').dataset.characterSoot='0';$('viewport').dataset.characterRunning='false';}
 function ignite(point){
  if(burn.held)return;
  if(point)fireAim.copy(npc.g.worldToLocal(worldPoint(point.clone())));else fireAim.set(0,4.5,1);
  reactions.dry();soot.capture(npc.g,seatedLegs);burn.start();wet=0;reactTime=3.2;
  impactAt(new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.5,1.5),'#ffb755');say('앗 뜨거! 뜨거!');sound('fire');
 }
 const electricity=createElectricEffect(scene,npc.g),electricJitter=createElectricJitter(npc.g,[...arms,...legs],headRig);
 let electricPointer=null,electricKeyboard=false,electricVoice=null;
 function syncElectricSound(){
  if(!electricity.held||!soundEnabled()){electricVoice?.stop();electricVoice=null;return;}
  if(electricVoice)return;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();electricVoice=createElectricVoice(audio);}catch{}
 }
 function stopElectric(){const id=electricPointer;electricPointer=null;electricKeyboard=false;electricity.stop();electricJitter.reset();syncElectricSound();releasePointer(id);$('viewport').dataset.characterElectric='false';$('viewport').dataset.electricSegments='0';}
 function electrify(point){
  if(electricity.held)return;clearBurn();electricity.start();syncElectricSound();
  impactAt(point||stagePoint(npc.g.localToWorld(new THREE.Vector3(0,4.5,1.5))),'#a3edff');say('찌릿찌릿! 으아악!');
 }
 const reactions=createCharacterReactions({body:npc.g,head:headRig,scene,limbs:[...arms,...legs]});
 const hiddenParts=[];
 const hints={punch:'캐릭터를 톡 눌러 펀치',grab:'손 · 발 · 몸통을 잡아 끌어 보세요',hold:'의자에 앉혀 묶기 · 한 번 더 누르면 풀기',water:'캐릭터를 누르면 양동이로 물을 쏟아요',shoot:'캐릭터를 눌러 발사',slap:'캐릭터를 누르면 뺨을 때려요',fire:'꾹 눌러 화염방사 · 손을 떼면 멈춰요',electric:'꾹 누르면 지지직 · 손을 떼면 멈춰요'};

 function sound(kind) {
  if(!soundEnabled())return;
  try{
   audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();
   const at=audio.currentTime,gain=audio.createGain();gain.connect(audio.destination);
   if(['water','shoot','slap','fire'].includes(kind)){
    const duration=kind==='fire'?.8:kind==='water'?.6:kind==='shoot'?.12:.07;
    const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.16;
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=2500;source.connect(filter);filter.connect(gain);
    gain.gain.setValueAtTime(kind==='water'?.28:.45,at);gain.gain.exponentialRampToValueAtTime(.001,at+duration);source.start(at);source.stop(at+duration+.01);
   }else{
    const osc=audio.createOscillator();osc.type='sine';osc.frequency.setValueAtTime(kind==='punch'?145:500,at);osc.frequency.exponentialRampToValueAtTime(60,at+.13);
    gain.gain.setValueAtTime(.24,at);gain.gain.exponentialRampToValueAtTime(.001,at+.16);osc.connect(gain);osc.start(at);osc.stop(at+.17);
   }
  }catch{/* Audio is optional, including muted mobile browsers. */}
 }
 function say(text){$('characterBubble').textContent=text;$('characterBubble').classList.add('show');bubbleTime=1.3;}
 function syncName(){
  $('modeCharacter').textContent=npc.name+' 패기';
  $('characterName').textContent=npc.name+' 패기';
  if(active){for(const part of npc.g.children)if(part.isSprite)part.visible=false;}
 }
 function select(next){
  tool=next;stopPointer();
  for(const b of doc.querySelectorAll('button[data-character-tool]')){
   b.classList.toggle('active',b.dataset.characterTool===tool);b.setAttribute('aria-pressed',String(b.dataset.characterTool===tool));
  }
  $('characterHint').textContent=hints[tool];canvas.style.cursor=tool==='grab'?'grab':'crosshair';
  $('viewport').dataset.characterTool=tool;
 }
 function resize(){
  if(embedded)return;
  const frame=fitCharacterCamera(camera,document,innerWidth,innerHeight);
  baseDistance=frame.distance;viewHeight=4.5;viewX=0;
 }
 function releasePointer(id){if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 function stopPointer(){stopFire();stopElectric();const dragId=drag?.id;if(drag){loose=true;recoilV=drag.omega;$('viewport').dataset.releaseSpeed=velocity.length().toFixed(2);$('viewport').dataset.releaseSpin=recoilV.toFixed(2);}drag=null;$('viewport').dataset.grabPart='';plane.constant=0;gripMark.visible=false;releasePointer(dragId);canvas.style.cursor=tool==='grab'?'grab':'crosshair';}
 function reset(){
  reactions.reset();injuries.reset();clearBurn();
  stopPointer();npc.g.position.set(0,.04,0);npc.g.rotation.set(0,0,0);npc.g.scale.setScalar(1);
  articulate(true);loose=downed=false;flopEnergy=headTilt=headTiltV=0;lastVelocity.set(0,0,0);limbAcceleration.set(0,0,0);
  for(const rig of limbRigs){rig.angle=rig.omega=rig.bend=rig.bendV=0;rig.root.rotation.set(0,0,0);rig.root.visible=true;}
  mouth.scale.y=.25;neckStretch=0;headRig.position.set(0,0,0);headRig.rotation.set(0,0,0);neck.visible=true;neck.scale.y=1;
  velocity.set(0,0,0);recoil=recoilV=0;wet=0;suit.color.copy(baseColor);support.visible=anchored=false;
  particles.length=0;particleMesh.count=0;glove.visible=false;gloveAge=2;impact.material.opacity=0;combo=0;
  bucketAge=3;slapAge=shotAge=impactAge=2;reactTime=0;bucket.visible=palm.visible=blaster.visible=tracer.visible=false;
  bubbleTime=0;$('characterBubble').classList.remove('show');$('characterCount').textContent='00';
  $('holdLabel').textContent='의자에 묶기';$('holdState').textContent='';$('viewport').dataset.characterActions='0';$('viewport').dataset.characterAnchored='false';
  $('viewport').dataset.grabPart='';syncInjuries();
  if(active)resize();
 }
 function enter(){
  if(active)return;
  if(embedded){scene.add(npc.g);active=true;reset();select('punch');return;}
  parked={parent:npc.g.parent,position:npc.g.position.clone(),rotation:npc.g.rotation.clone(),scale:npc.g.scale.clone(),visible:npc.g.visible,limbs:[...arms,...legs].map(o=>o.rotation.clone()),mouth:mouth.scale.y};
  hiddenParts.length=0;
  for(const p of npc.g.children)if(p.isSprite||p.type==='Group'&&p!==headRig&&!p.userData.characterReaction&&!arms.includes(p)&&!legs.includes(p)){hiddenParts.push([p,p.visible]);p.visible=false;}
  baseColor.copy(suit.color);scene.add(npc.g);npc.g.visible=true;active=true;
  doc.body.classList.add('play-character');$('cityControls').hidden=true;$('characterControls').hidden=false;$('characterHeading').hidden=false;
  $('modeCity').setAttribute('aria-pressed','false');$('modeCharacter').setAttribute('aria-pressed','true');$('flash').style.opacity='0';
  doc.querySelector('.right-panel').classList.remove('expanded');$('panelToggle').setAttribute('aria-expanded','false');
  reset();select('punch');syncName();onMode(true);resize();$('viewport').dataset.mode='character';
 }
 function exit(){
  if(!active)return;reactions.reset();stopPointer();clearBurn();injuries.reset();wet=0;downed=false;syncInjuries();active=false;
  parked.parent.add(npc.g);npc.g.position.copy(parked.position);npc.g.rotation.copy(parked.rotation);npc.g.scale.copy(parked.scale);npc.g.visible=parked.visible;
  [...arms,...legs].forEach((o,i)=>{o.rotation.copy(parked.limbs[i]);o.visible=true;});mouth.scale.y=parked.mouth;suit.color.copy(baseColor);
  articulate(false);headRig.position.set(0,0,0);headRig.rotation.set(0,0,0);neck.visible=false;
  for(const [part,visible] of hiddenParts)part.visible=visible;
  // Name sprites may have been replaced by the settings panel while on stage.
  for(const p of npc.g.children)if(p.isSprite&&!hiddenParts.some(([part])=>part===p))p.visible=p.position.y<20;
  doc.body.classList.remove('play-character');$('cityControls').hidden=false;$('characterControls').hidden=true;$('characterHeading').hidden=true;
  $('characterBubble').classList.remove('show');$('modeCity').setAttribute('aria-pressed','true');$('modeCharacter').setAttribute('aria-pressed','false');
  canvas.style.cursor='';$('viewport').dataset.mode='city';onMode(false);
 }
 function addParticle(position,v,size,life,tint){
  if(particles.length>=count)particles.shift();particles.push({p:position.clone(),v,size,life,age:0,tint});
 }
 function hitPoint(e){
  const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);
  scene.updateMatrixWorld(true);const hits=ray.intersectObject(npc.g,true).filter(h=>{if(!h.object.isMesh)return false;for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;});
  if(hits[0])hits[0].point=stagePoint(hits[0].point);return hits[0]||null;
 }
 function planePoint(e){
  const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const worldPlane=plane.clone();worldPlane.constant-=scene.position.z;const hit=ray.ray.intersectPlane(worldPlane,new THREE.Vector3());return hit?stagePoint(hit):null;
 }
 function impactAt(point,tint='#ffcf89'){
  impactAge=0;reactTime=1;impact.position.copy(point);impact.scale.setScalar(.2);impact.material.opacity=.9;impact.material.color.set(tint);
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;addParticle(point,new THREE.Vector3(Math.cos(a)*7,Math.sin(a)*7+3,Math.random()*3),.09,.45,tint);}
  combo++;$('characterCount').textContent=String(combo).padStart(2,'0');$('viewport').dataset.characterActions=String(combo);
 }
 function syncInjuries(){
  const state=injuries.snapshot,arms=state.arms.filter(Boolean).length,legs=state.legs.filter(Boolean).length;
  $('viewport').dataset.characterBruises=String(state.total);$('viewport').dataset.characterArmInjuries=state.arms.join(',');
  $('viewport').dataset.characterLegInjuries=state.legs.join(',');$('viewport').dataset.characterBleeding=String(state.bleeding);$('viewport').dataset.characterDowned=String(downed);
  const labels=[],reaction=reactions.snapshot;
  if(downed)labels.push('쓰러짐');if(state.total)labels.push(state.eyes.some(n=>n>.6)?'눈가 멍':'멍');if(arms)labels.push(arms===2?'양팔 부상':'팔 부상');if(legs)labels.push(legs===2?'양다리 부상':'다리 부상');
  if(wet>.15)labels.push('흠뻑 젖음');if(reaction.red)labels.push('얼얼한 볼');if(reaction.dizzy)labels.push('어질어질');
  if(burn.active)labels.push(burn.held||burn.age<3.4?'불붙음':'그을음');if(electricity.held||reaction.static)labels.push('찌릿찌릿');if(anchored)labels.push('묶임');
  const text=labels.join(' · ');$('characterCondition').hidden=!text;if($('characterCondition').textContent!==text)$('characterCondition').textContent=text;
  $('viewport').dataset.characterWet=wet.toFixed(2);$('viewport').dataset.characterDizzy=String(reaction.dizzy);$('viewport').dataset.characterStatic=String(reaction.static);
 }
 function hurt(point,object,region,{bleed=false}={}){
  if(!region){const part=object?grabPart(object):null;
   if(part?.kind==='arm')region=arms.indexOf(part.object)===0?'leftArm':'rightArm';
   else if(part?.kind==='leg')region=legs.indexOf(part.object)===0?'leftLeg':'rightLeg';
   else if(part?.kind==='head')region='head';
   else {const local=npc.g.worldToLocal(worldPoint(point.clone()));region=local.y>5.8?'head':Math.abs(local.x)>1.25&&local.y>2.1?(local.x<0?'leftArm':'rightArm'):'body';}
  }
  const changed=injuries.hit(region,{bleed});if(injuries.snapshot.total>1)reactions.daze();
  if(bleed)for(let i=0;i<4;i++)addParticle(point,new THREE.Vector3((Math.random()-.5)*2,1+Math.random(),1+Math.random()),.045,.35,'#9b2732');
  syncInjuries();return changed;
 }
 function punch(point,object){
  if(t-lastPunch<.13)return;lastPunch=t;const side=combo%2?1:-1;
  gloveHit.copy(point||new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.8,1.2));
  gloveStart.copy(gloveHit).add(new THREE.Vector3(side*5,-1.4,5));gloveAge=0;glove.visible=true;
  recoilV+=side*6;velocity.x+=anchored?0:-side*3;velocity.y=anchored?0:2.3;
  const injured=hurt(gloveHit,object,null,{bleed:true});impactAt(gloveHit);say(injured?'아야… 힘이 안 들어가요!':['으악! 아파요!','아야! 잠깐만요!','살려주세요 ㅜㅜ','악! 그만 때려요!'][combo%4]);sound('punch');
 }
 function toggleHold(){
  anchored=!anchored;support.visible=anchored;stopPointer();loose=false;flopEnergy=0;velocity.set(0,0,0);recoil=recoilV=0;npc.g.position.set(0,.04,0);npc.g.rotation.set(0,0,0);
  for(const rig of limbRigs){rig.angle=rig.omega=rig.bend=rig.bendV=0;rig.joint.rotation.z=0;rig.root.rotation.set(0,0,0);}
  legs.forEach(l=>l.visible=!anchored);$('holdLabel').textContent=anchored?'풀어주기':'의자에 묶기';$('holdState').textContent=anchored?'묶임':'';
  $('viewport').dataset.characterAnchored=String(anchored);say(anchored?'풀어주세요 ㅜㅜ':'휴… 풀렸다…');sound('hold');
 }
 function pour(){
  if(bucketAge<1.8)return;bucketAge=0;waterClock=0;bucket.visible=true;waterDisk.visible=true;
  bucketTarget.set(npc.g.position.x,npc.g.position.y,0);say('잠깐! 물은 싫어요 ㅜㅜ');reactTime=2;
 }
 function shoot(point,object){
  if(shotAge<.18)return;shotAge=0;shotTarget.copy(point);blaster.position.set(3.5,2.6,8);blaster.lookAt(shotTarget);blaster.rotateY(Math.PI);blaster.visible=true;
  const a=tracer.geometry.attributes.position;a.setXYZ(0,3.5,2.6,8);a.setXYZ(1,point.x,point.y,point.z);a.needsUpdate=true;tracer.visible=true;
  const first=!downed,side=combo%2?1:-1;if(anchored)toggleHold();downed=true;loose=true;
  recoilV+=side*(first?7:2);velocity.x+=side*(first?2.5:.7);velocity.y=first?2:1.2;
  hurt(point,object,null,{bleed:true});reactions.shoot();impactAt(point,'#ffe1a7');say(first?'꿱!':'억!');sound('shoot');
 }
 function slap(){
  if(slapAge<.35)return;slapAge=0;palm.visible=true;palmHit.set(npc.g.position.x,npc.g.position.y+6.7,1.8);
  recoilV+=7;velocity.x=anchored?0:-2;reactions.slap();hurt(palmHit,null,'head',{bleed:true});impactAt(palmHit,'#f5d4bb');say(['아야! 뺨은…!','그만 때려요 ㅜㅜ','잠깐만요!'][combo%3]);sound('slap');
 }
 function grabPart(object){
  for(let part=object;part&&part!==npc.g;part=part.parent){if(arms.includes(part))return {object:part,kind:'arm'};if(legs.includes(part))return {object:part,kind:'leg'};if(part===headRig)return {object:headRig,kind:'head'};}
  return {object:npc.g,kind:'body'};
 }
 function pointerDown(e,override=null,managed=false){
  if(!active||e.button!==0||drag||firePointer!==null||electricPointer!==null)return;
  const hit=override||hitPoint(e);if(!hit)return;const point=hit.point;e.preventDefault();if(!managed)canvas.setPointerCapture(e.pointerId);const release=()=>{if(!managed)releasePointer(e.pointerId);};
  if(tool==='punch'){punch(point,hit.object);release();}
  if(tool==='hold'){toggleHold();release();}
  if(tool==='slap'){slap();release();}
  if(tool==='shoot'){shoot(point,hit.object);release();}
  if(tool==='fire'){firePointer=e.pointerId;ignite(point);}
  if(tool==='electric'){electricPointer=e.pointerId;electrify(point);}
  if(tool==='grab'){
   if(anchored){say('묶여서 못 움직여요 ㅜㅜ');release();return;}
   const part=grabPart(hit.object);plane.constant=-point.z;const p=override?point.clone():planePoint(e);if(!p){release();return;}
   drag={id:e.pointerId,part,surface:hit.object,local:hit.object.worldToLocal(worldPoint(point.clone())),anchor:point.clone(),target:point.clone(),start:point.clone(),offset:point.clone().sub(p),v:new THREE.Vector3(),angle:recoil,omega:recoilV+(part.kind==='leg'?.8:0),pivot:new THREE.Vector3(),nextReaction:t+2};
   for(const rig of limbRigs){rig.angle=recoil+rig.root.rotation.z;rig.omega=recoilV;rig.bend=rig.joint.rotation.z;}
   loose=true;lastVelocity.copy(velocity);canvas.style.cursor='grabbing';gripMark.visible=true;
   $('viewport').dataset.grabPart=part.kind;
   say({arm:'팔 놔주세요 ㅜㅜ',leg:'으악, 거꾸로! 살려줘요!',head:'아아! 머리 놔주세요!',body:'놓아주세요 ㅜㅜ'}[part.kind]);
  }
  if(tool==='water'){pour();release();}
 }
 function pointerMove(e){
  if(active&&electricPointer===e.pointerId){e.preventDefault();return;}
  if(active&&firePointer===e.pointerId){e.preventDefault();const hit=hitPoint(e);if(hit)fireAim.copy(npc.g.worldToLocal(worldPoint(hit.point.clone())));return;}
  if(!active||!drag||e.pointerId!==drag.id)return;e.preventDefault();const p=planePoint(e);if(!p)return;
  drag.target.copy(p.add(drag.offset));drag.target.x=clamp(drag.target.x,-12,12);drag.target.y=clamp(drag.target.y,.3,15);
 }
 const finish=e=>{if(drag?.id===e.pointerId||firePointer===e.pointerId||electricPointer===e.pointerId)stopPointer();};
 if(!embedded){canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('lostpointercapture',finish);
 window.addEventListener('blur',stopPointer);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stopPointer();});
 doc.addEventListener('keyup',e=>{if(e.code==='Space'){if(fireKeyboard)stopFire();if(electricKeyboard)stopElectric();}});}

 function update(dt){
  reactions.undoPose();electricJitter.reset();
  t+=dt;dt=Math.min(dt,.035);const {arms:armInjuries,legs:legInjuries}=injuries.snapshot;injuries.update(dt,{downed});for(const rig of limbRigs)rig.joint.rotation.x=THREE.MathUtils.lerp(rig.joint.rotation.x,rig.isArm?(armInjuries[rig.index]?-.85:0):(legInjuries[rig.index-2]?.15:0),1-Math.exp(-dt*8));
  const wasBurning=burn.active,burning=burn.update(dt);
  const canRun=!anchored&&!downed&&!drag&&!loose&&!electricity.held;
  burnRunning=canRun&&burning.flame>.05;
  burnRunBlend=canRun?THREE.MathUtils.lerp(burnRunBlend,burnRunning?1:0,1-Math.exp(-dt*10)):0;
  if(burnRunBlend>.01)burnRunTime+=dt;else burnRunTime=0;
  $('viewport').dataset.characterRunning=String(burnRunning);
  npc.g.updateMatrixWorld(true);const previousCenter=stagePoint(npc.g.localToWorld(centerOfMass.clone()));
  neckStretch=THREE.MathUtils.lerp(neckStretch,drag?.part.kind==='head'?.7+flopEnergy*.3:0,1-Math.exp(-dt*8));neck.scale.y=1+neckStretch;neck.position.y=5.7+neckStretch*.5;
  let gripAcceleration=new THREE.Vector3();
  if(drag){
   const nextV=drag.target.clone().sub(drag.anchor).divideScalar(Math.max(.001,dt)).clampLength(0,55);
   gripAcceleration.copy(nextV).sub(drag.v).divideScalar(Math.max(.001,dt)).clampLength(0,220);
   drag.v.lerp(nextV,1-Math.exp(-dt*35));drag.anchor.copy(drag.target);
   limbAcceleration.copy(gripAcceleration).multiplyScalar(.75);flopEnergy=Math.min(1.5,flopEnergy+gripAcceleration.length()*dt*.035);
   if(t>drag.nextReaction&&flopEnergy>.35){reactions.daze();hurt(drag.anchor,null,drag.part.kind==='arm'?(arms.indexOf(drag.part.object)===0?'leftArm':'rightArm'):'body');say(['으아악! 어지러워요!','그만 흔들어요 ㅜㅜ','살려주세요 ㅜㅜ'][Math.floor(t)%3]);drag.nextReaction=t+2.4;}
  }else if(loose){
   limbAcceleration.copy(velocity).sub(lastVelocity).divideScalar(Math.max(.001,dt)).clampLength(0,140);
  }
  flopEnergy*=Math.exp(-dt*1.6);
  if(drag||loose){
   // Shoulders/hips and elbows/knees respond separately, so the silhouette folds and lags.
   for(const rig of limbRigs){
    if(rig.root===drag?.part.object){
     const target=recoil+(rig.isArm?(rig.index===0?-2.7:2.7):0);
     const held=stepFlex(rig.angle,rig.omega,target,dt,18,1.8);rig.angle=held.angle;rig.omega=held.omega;
    }else if(downed&&!drag){
     // Fold with the fallen body; gravity-only limbs otherwise prop it up on hands and feet.
     const side=rig.index%2?1:-1,limp=stepFlex(rig.angle,rig.omega,recoil+side*(rig.isArm?.18:.06),dt,10,3);
     rig.angle=limp.angle;rig.omega=limp.omega;
    }else{
     const a={x:limbAcceleration.x+(rig.index%2?1:-1)*recoilV*Math.abs(recoilV)*.12,y:limbAcceleration.y};
     const limb=stepLimb(rig.angle,rig.omega,a,rig.isArm?2.2:2.4,dt);rig.angle=limb.angle;rig.omega=limb.omega;
    }
    const side=rig.index%2?1:-1;
    const injured=rig.isArm?armInjuries[rig.index]:legInjuries[rig.index-2];const targetBend=clamp(-(rig.omega-recoilV)*.12+limbAcceleration.x*(rig.isArm?.007:.004)+side*flopEnergy*.3+(injured?side*(rig.isArm?-.8:.8):0),-1.5,1.5);
    const flex=stepFlex(rig.bend,rig.bendV,targetBend,dt,injured?9:rig.isArm?22:30,injured?1.1:rig.isArm?1.8:2.4);
    rig.bend=clamp(flex.angle,-1.65,1.65);rig.bendV=flex.omega;rig.joint.rotation.z=rig.bend;
    rig.root.rotation.set(0,0,rig.angle-recoil);
   }
   const head=stepFlex(headTilt,headTiltV,clamp(-limbAcceleration.x*.003-recoilV*.035,-.32,.32),dt,26,3);
   headTilt=head.angle;headTiltV=head.omega;
  }else{headTilt*=Math.exp(-dt*8);for(const rig of limbRigs){const injured=rig.isArm?armInjuries[rig.index]:legInjuries[rig.index-2],side=rig.index%2?1:-1;rig.joint.rotation.z=THREE.MathUtils.lerp(rig.joint.rotation.z,injured?side*(rig.isArm?-1.15:.85)+Math.sin(t*5)*.025:0,1-Math.exp(-dt*8));}}
  headRig.rotation.z=headTilt;headRig.position.set(Math.sin(headTilt)*6.8,neckStretch+(1-Math.cos(headTilt))*6.8,0);
  if(drag){
   npc.g.updateMatrixWorld(true);drag.pivot.copy(npc.g.worldToLocal(drag.surface.localToWorld(drag.local.clone())));
   const physical=stepGrip(drag.angle,drag.omega,drag.pivot,gripAcceleration,dt);drag.angle=physical.angle;drag.omega=physical.omega;
   recoil=drag.angle;recoilV=drag.omega;npc.g.rotation.set(0,0,recoil);
   // Keep the exact mesh point under the pointer, even when the elbow/knee bends.
   npc.g.position.copy(drag.anchor).sub(drag.pivot.clone().applyEuler(npc.g.rotation));
   npc.g.updateMatrixWorld(true);const center=stagePoint(npc.g.localToWorld(centerOfMass.clone()));
   velocity.copy(center).sub(previousCenter).divideScalar(Math.max(dt,.001)).clampLength(0,40);
   gripMark.position.copy(drag.anchor);gripMark.position.z+=.15;
   $('viewport').dataset.grabAngle=recoil.toFixed(2);
   $('viewport').dataset.gripError=stagePoint(drag.surface.localToWorld(drag.local.clone())).distanceTo(drag.anchor).toFixed(5);
  }else if(loose&&!anchored){
   // A downed toy settles on its side instead of balancing upside down on its head.
   if(downed){const resting=Math.PI/2+Math.round((recoil-Math.PI/2)/Math.PI)*Math.PI;recoilV+=((resting-recoil)*7-recoilV*1.5)*dt;}
   const flight=stepFlight({x:previousCenter.x,y:previousCenter.y,vx:velocity.x,vy:velocity.y,angle:recoil,omega:recoilV},dt);
   velocity.set(flight.vx,flight.vy,0);recoil=flight.angle;recoilV=flight.omega;npc.g.rotation.set(0,0,recoil);
   npc.g.position.set(flight.x,flight.y,0).sub(centerOfMass.clone().applyEuler(npc.g.rotation));
  }else{
   const run=burnRunBlend>.01,runPhase=burnRunTime*burnRunSpeed;
   const runTarget=burnRunRange*Math.sin(runPhase)*burnRunBlend;
   velocity.x+=((runTarget-npc.g.position.x)*(run?36:12)-velocity.x*(run?9:5))*dt;velocity.y-=18*dt;
   if(anchored){velocity.set(0,0,0);npc.g.position.lerp(new THREE.Vector3(0,.04,0),1-Math.exp(-dt*14));}
   else npc.g.position.addScaledVector(velocity,dt);
   const wrapped=Math.atan2(Math.sin(recoil),Math.cos(recoil));recoilV+=(-wrapped*(anchored?65:22)-recoilV*6)*dt;recoil+=recoilV*dt;
   const limp=(legInjuries[0]-legInjuries[1])*.065+(legInjuries[0]+legInjuries[1])*.015*Math.sin(t*6);
   npc.g.rotation.set(0,Math.sin(t*.9)*.06,anchored?clamp(recoil,-.09,.09):recoil+limp);
   for(let i=0;i<2;i++){const target=(i?1:-1)*(armInjuries[i] ? .3 : .08+Math.min(.7,Math.abs(recoil))*.7);arms[i].rotation.z=THREE.MathUtils.lerp(arms[i].rotation.z,anchored?0:target,1-Math.exp(-dt*8));legs[i].rotation.x=Math.sin(t*15+i*Math.PI)*Math.min(.5,Math.max(0,npc.g.position.y)*.3);legs[i].rotation.z=THREE.MathUtils.lerp(legs[i].rotation.z,legInjuries[i]?(i?-.2:.2):0,1-Math.exp(-dt*6));}
   if(run){
    const stride=burnRunTime*14,blend=burnRunBlend;
    npc.g.position.y=THREE.MathUtils.lerp(npc.g.position.y,.05+Math.abs(Math.sin(stride))*.22,blend);velocity.y*=1-blend;
    npc.g.rotation.y=THREE.MathUtils.lerp(npc.g.rotation.y,Math.cos(runPhase)*.95,blend);
    npc.g.rotation.z+=Math.cos(runPhase)*-.055*blend;
    for(let i=0;i<2;i++){
     const swing=Math.sin(stride+i*Math.PI),side=i?1:-1;
     legs[i].rotation.x=THREE.MathUtils.lerp(legs[i].rotation.x,swing*.9,blend);
     const knee=limbRigs[i+2].joint.rotation;
     knee.x=THREE.MathUtils.lerp(knee.x,(legInjuries[i]?.15:0)+Math.max(0,-swing)*.65,blend);
     arms[i].rotation.z=THREE.MathUtils.lerp(arms[i].rotation.z,side*(2.25+Math.sin(stride*.8+i)*.3),blend);
     arms[i].rotation.x=Math.cos(stride+i)*.3*blend;
    }
   }else for(const arm of arms)arm.rotation.x*=Math.exp(-dt*12);
  }
  lastVelocity.copy(velocity);
  // Head, feet, hands and torso all collide, including folded and upside-down poses.
  npc.g.updateMatrixWorld(true);
  let lowest=Infinity,highest=8.6,minX=Infinity,maxX=-Infinity;const contact=new THREE.Vector3();
  const contacts=[[headRig,new THREE.Vector3(0,6.8,0),1.6],...limbRigs.filter(r=>r.root.visible).map(r=>[r.tip,new THREE.Vector3(),r.isArm?.4:.4]),[npc.g,new THREE.Vector3(-1.25,3,0),.3],[npc.g,new THREE.Vector3(1.25,3,0),.3],[npc.g,new THREE.Vector3(0,5.1,0),.3]];
  for(const [object,p,radius] of contacts){
   if(!object.visible)continue;const world=stagePoint(object.localToWorld(p));if(world.y-radius<lowest){lowest=world.y-radius;contact.copy(world);contact.y-=radius;}highest=Math.max(highest,world.y+radius);minX=Math.min(minX,world.x-radius);maxX=Math.max(maxX,world.x+radius);
  }
  if(!anchored&&lowest<.02){
   const lift=.02-lowest;
   if(drag){
    const lever=contact.x-drag.anchor.x,correction=clamp(lift/(Math.abs(lever)>.3?lever:(lever<0?-.3:.3)),-.2,.2);
    drag.angle+=correction;drag.omega+=correction*2;recoil=drag.angle;recoilV=drag.omega;npc.g.rotation.z=recoil;
    npc.g.position.copy(drag.anchor).sub(drag.pivot.clone().applyEuler(npc.g.rotation));
   }else if(loose){
    npc.g.position.y+=lift;const center=stagePoint(npc.g.localToWorld(centerOfMass.clone())),rx=contact.x-center.x,ry=contact.y-center.y,inertia=9;
    const normalSpeed=velocity.y+recoilV*rx;
    if(normalSpeed<0){const impulse=-normalSpeed*1.25/(1+rx*rx/inertia);velocity.y+=impulse;recoilV+=rx*impulse/inertia;
     const tangent=clamp(-(velocity.x-recoilV*ry)/(1+ry*ry/inertia),-impulse*.6,impulse*.6);velocity.x+=tangent;recoilV-=ry*tangent/inertia;}
    velocity.multiplyScalar(Math.exp(-dt*2.5));recoilV*=Math.exp(-dt*2);for(const rig of limbRigs)rig.omega*=Math.exp(-dt*2);
   }else{npc.g.position.y+=lift;velocity.y=Math.abs(velocity.y)>.7?Math.abs(velocity.y)*.25:0;recoilV*=.95;}
  }
  if(!drag&&Math.abs(npc.g.position.x)>12){npc.g.position.x=clamp(npc.g.position.x,-12,12);velocity.x*=-.4;}
  if(bucketAge<2)highest=Math.max(highest,bucketTarget.y+11.4);
  const extent=Math.max(5.5,(maxX-minX)*.6);
  const framing=Math.max(1,(highest+1)/10,extent/5.5),speed=framing*baseDistance>camera.position.z?22:4;
  // Freeze framing during a grab: camera motion must not move the held point off the finger.
  if(!embedded&&!drag){camera.position.z=THREE.MathUtils.lerp(camera.position.z,baseDistance*framing,1-Math.exp(-dt*speed));viewHeight=THREE.MathUtils.lerp(viewHeight,Math.max(4.5,highest*.5),1-Math.exp(-dt*speed));viewX=THREE.MathUtils.lerp(viewX,loose?(minX+maxX)*.5:0,1-Math.exp(-dt*7));camera.position.set(viewX,viewHeight,camera.position.z);camera.lookAt(viewX,viewHeight,0);camera.updateMatrixWorld(true);}
  $('viewport').dataset.ragdoll=String(loose);$('viewport').dataset.bodySpin=recoilV.toFixed(2);
  $('viewport').dataset.bodyPosition=[npc.g.position.x,npc.g.position.y,npc.g.position.z].map(n=>n.toFixed(2)).join(',');
  $('viewport').dataset.stageCamera=[camera.position.y,camera.position.z,highest,extent].map(n=>n.toFixed(2)).join(',');
  reactTime=Math.max(0,reactTime-dt);mouth.scale.y=drag||burnRunning||reactTime>0?1.4:.25;
  headRig.rotation.y=slapAge<.7?Math.sin(slapAge*12)*.6*Math.exp(-slapAge*3):0;
  shadow.position.x=npc.g.position.x;shadow.scale.setScalar(clamp(1-npc.g.position.y*.06,.3,1.2));shadow.scale.y*=.65;
  burnClock+=dt;
  if(burn.held){
   reactTime=Math.max(reactTime,.2);flameOrigin.set(3,-1.8,-10).applyMatrix4(camera.matrixWorld);stagePoint(flameOrigin);flameTarget.copy(fireAim);npc.g.localToWorld(flameTarget);stagePoint(flameTarget);
   torch.position.copy(flameOrigin);torch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),flameTarget.clone().sub(flameOrigin).normalize());torch.visible=true;
  }
  if(burning.flame>0&&burnClock>.035){
   burnClock=0;if(burn.held)flame.stream(flameOrigin,flameTarget,14,.21);
   for(const y of [.4,2.6,4.9,6.8])flame.plume(stagePoint(npc.g.localToWorld(new THREE.Vector3(0,y,0))),y>6?.75:1,2.7,Math.ceil(burning.flame*3));
  }
  if(wasBurning&&!burning.active){clearBurn();say('휴… 다시 멀쩡!');}
  wet=Math.max(0,wet-dt*.09);suit.color.copy(baseColor).multiplyScalar(1-wet*.28);soot.apply(burning.soot);
  fireLight.position.copy(npc.g.position).add(new THREE.Vector3(0,4,2));fireLight.intensity=burning.flame*(5+Math.sin(t*29));
  flame.update(dt,camera,innerHeight);$('viewport').dataset.characterBurn=String(burning.active);$('viewport').dataset.burnAge=burn.age.toFixed(2);$('viewport').dataset.characterSoot=burning.soot.toFixed(2);$('viewport').dataset.characterFlameHeld=String(burn.held);
  bucketAge+=dt;
  if(bucketAge<2){
   bucket.visible=true;bucket.position.set(bucketTarget.x+1.3,bucketTarget.y+9.8,.3);bucket.rotation.z=clamp((bucketAge-.15)*2,0,2.3);bucket.rotation.x=.2;
   if(bucketAge>.4&&bucketAge<1.35){
    wet=Math.min(1,wet+dt*1.5);waterClock+=dt;waterDisk.visible=false;
    if(bucketAge-dt<=.4){const wasHot=burn.active;if(wasHot)clearBurn();stopElectric();sound('water');say(wasHot?'휴… 불 꺼졌다!':'으악! 차가워요 ㅜㅜ');impactAt(stagePoint(npc.g.localToWorld(new THREE.Vector3(0,6.5,1.4))),'#9bdef9');}
    if(waterClock>.022){waterClock=0;const origin=bucket.position.clone().add(new THREE.Vector3(-1.3,-.4,.3));for(let i=0;i<15;i++)addParticle(origin.clone().add(new THREE.Vector3((Math.random()-.5)*1.1,Math.random()*.4,(Math.random()-.5)*.7)),new THREE.Vector3(-.5+(Math.random()-.5)*1.5,-6-Math.random()*3,Math.random()),.11+Math.random()*.12,1.1,'#9bdef9');}
   }
  }else bucket.visible=false;
  slapAge+=dt;if(slapAge<.55){const p=Math.sin(slapAge/.55*Math.PI);palm.position.copy(palmHit).add(new THREE.Vector3(5*(1-p),0,2*(1-p)));palm.rotation.y=-p*.6;palm.rotation.z=-.2+p*.4;palm.visible=true;}else palm.visible=false;
  shotAge+=dt;blaster.visible=shotAge<.38;muzzle.visible=shotAge<.08;tracer.visible=shotAge<.09;if(blaster.visible)blaster.position.z=8+Math.sin(shotAge/.38*Math.PI)*.5;
  gloveAge+=dt;
  if(gloveAge<.4){const a=gloveAge/.4,p=a<.24?a/.24:1-(a-.24)/.76;glove.position.lerpVectors(gloveStart,gloveHit,p);glove.lookAt(gloveHit.clone().add(new THREE.Vector3(0,0,-1)));glove.visible=true;}
  else glove.visible=false;
  impactAge+=dt;impact.scale.setScalar(.3+impactAge*5);impact.material.opacity=Math.max(0,.8-impactAge*3);
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.age+=dt;if(p.age>=p.life){particles.splice(i,1);continue;}p.v.y-=12*dt;p.p.addScaledVector(p.v,dt);if(p.p.y<.03){p.p.y=.03;p.v.y=Math.abs(p.v.y)*.2;}}
  particles.forEach((p,i)=>{dummy.position.copy(p.p);dummy.scale.setScalar(p.size*Math.max(.01,1-p.age/p.life));dummy.updateMatrix();particleMesh.setMatrixAt(i,dummy.matrix);particleMesh.setColorAt(i,color.set(p.tint));});
  particleMesh.count=particles.length;particleMesh.instanceMatrix.needsUpdate=true;if(particleMesh.instanceColor)particleMesh.instanceColor.needsUpdate=true;
  if(electricity.held){electricJitter.apply(t);mouth.scale.y=1.4;}
  electricity.update(dt);syncElectricSound();$('viewport').dataset.characterElectric=String(electricity.held);$('viewport').dataset.electricSegments=String(electricity.count);
  reactions.update(dt,{wet,electric:electricity.held,burning:burn.active,dragging:!!drag,soot:burning.soot});syncInjuries();
  bubbleTime-=dt;if(bubbleTime<=0)$('characterBubble').classList.remove('show');
  const label=headRig.localToWorld(new THREE.Vector3(0,9.3,0)).project(camera);
  $('characterBubble').style.left=clamp((label.x*.5+.5)*innerWidth,110,innerWidth-110)+'px';$('characterBubble').style.top=clamp((-label.y*.5+.5)*innerHeight,95,innerHeight-250)+'px';
  $('viewport').dataset.characterParticles=String(particles.length);
 }
 if(!embedded){$('modeCharacter').onclick=enter;$('modeCity').onclick=exit;$('characterReset').onclick=()=>{reset();say('휴…');};
 for(const button of doc.querySelectorAll('button[data-character-tool]'))button.onclick=()=>{const next=button.dataset.characterTool;select(next);if(next==='hold')toggleHold();};}
 syncName();
 return {scene,camera,get active(){return active;},get anchored(){return anchored;},hit:hitPoint,pointerDown,pointerMove,pointerUp:finish,select,reset,stop:stopPointer,
  describeHit(hit){const part=grabPart(hit.object);return {kind:part.kind,index:[...arms,...legs].indexOf(part.object),point:part.object.worldToLocal(worldPoint(hit.point.clone()))};},
  mirrorHit(description){const object=description.kind==='head'?headRig:description.index>=0?[...arms,...legs][description.index]:npc.g;return {object,point:stagePoint(object.localToWorld(description.point.clone()))};},
  moveTogether(delta){if(!drag)return;drag.target.copy(drag.start).add(delta);drag.target.x=clamp(drag.target.x,-12,12);drag.target.y=clamp(drag.target.y,.3,15);},
  perform({restart=false}={}){if(restart){lastPunch=-9;bucketAge=3;shotAge=slapAge=2;}if(tool==='fire'){fireKeyboard=true;ignite();}else if(tool==='electric'){electricKeyboard=true;electrify();}else if(tool==='water')pour();else if(tool==='hold')toggleHold();else if(tool==='slap')slap();else if(tool==='shoot')shoot(new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.8,1.2));else if(tool==='grab'){reactions.daze();loose=true;velocity.set(7,8,0);recoilV=9;impactAt(npc.g.position.clone().add(new THREE.Vector3(0,4,1)));}else punch();},
  dispose(){reactions.dispose();stopPointer();clearBurn();injuries.dispose();electricity.dispose();scene.removeFromParent();const geo=new Set(),mat=new Set();scene.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))mat.add(m);if(o.isInstancedMesh)o.dispose();});geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());audio?.close();},enter,exit,update,resize,syncName,pause(){stopPointer();clearBurn();},
  setSuitColor(value){clearBurn();baseColor.set(value);suit.color.copy(baseColor);},
  key(e){if(e.key==='Escape'){exit();return;}if(e.code==='Space'){e.preventDefault();const point=new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.8,1.2);if(tool==='fire'){fireKeyboard=true;ignite();}else if(tool==='electric'){electricKeyboard=true;electrify();}else if(tool==='shoot')shoot(point);else if(tool==='slap')slap();else if(tool==='water')pour();else if(tool==='hold')toggleHold();else punch();}if(e.key.toLowerCase()==='r')reset();if(/^[1-8]$/.test(e.key)){const next=['punch','grab','hold','water','shoot','slap','fire','electric'][Number(e.key)-1];select(next);if(next==='hold')toggleHold();}}
 };
}
