import * as THREE from 'three';
import {stepGrip} from './character-physics.js';

// A self-contained slapstick stage. City state is parked and restored on exit.
export function createCharacterPlay({canvas,npc,arms,legs,mouth,suit,onMode,soundEnabled}) {
 const $=id=>document.getElementById(id), clamp=THREE.MathUtils.clamp;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#101a22');
 scene.fog=new THREE.Fog('#101a22',45,110);
 const camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,150);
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
 const headRig=new THREE.Group();
 for(const part of [...npc.g.children])if(part.isMesh&&part.position.y>6)headRig.add(part);
 npc.g.add(headRig);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.52,.6,1,16),material('#e1b493'));neck.position.y=5.7;neck.visible=false;npc.g.add(neck);
 let neckStretch=0;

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
 let baseDistance=30,viewHeight=4.5;
 const bucketTarget=new THREE.Vector3(),shotTarget=new THREE.Vector3(),palmHit=new THREE.Vector3();
 let audio=null;const velocity=new THREE.Vector3(),gloveHit=new THREE.Vector3(),gloveStart=new THREE.Vector3();
 let baseColor=suit.color.clone();
 const hiddenParts=[];
 const hints={punch:'캐릭터를 톡 눌러 펀치',grab:'손 · 발 · 몸통을 잡아 끌어 보세요',hold:'의자에 앉혀 묶기 · 한 번 더 누르면 풀기',water:'캐릭터를 누르면 양동이로 물을 쏟아요',shoot:'캐릭터를 눌러 발사',slap:'캐릭터를 누르면 뺨을 때려요'};

 function sound(kind) {
  if(!soundEnabled())return;
  try{
   audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();
   const at=audio.currentTime,gain=audio.createGain();gain.connect(audio.destination);
   if(['water','shoot','slap'].includes(kind)){
    const duration=kind==='water'?.6:kind==='shoot'?.12:.07;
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
  for(const b of document.querySelectorAll('[data-character-tool]')){
   b.classList.toggle('active',b.dataset.characterTool===tool);b.setAttribute('aria-pressed',String(b.dataset.characterTool===tool));
  }
  $('characterHint').textContent=hints[tool];canvas.style.cursor=tool==='grab'?'grab':'crosshair';
  $('viewport').dataset.characterTool=tool;
 }
 function resize(){
  camera.aspect=innerWidth/innerHeight;
  const top=Math.max(112,document.querySelector('header').getBoundingClientRect().bottom+38);
  const bottom=Math.max(top+120,document.querySelector('.bottom').getBoundingClientRect().top-18);
  const available=Math.max(120,bottom-top), center=(top+bottom)/2;
  const distance=Math.max(17,5.8/Math.tan(THREE.MathUtils.degToRad(18))*innerHeight/available,5.5/(camera.aspect*Math.tan(THREE.MathUtils.degToRad(18))));
  baseDistance=distance;viewHeight=4.5;camera.position.set(0,4.5,distance);camera.lookAt(0,4.5,0);
  camera.setViewOffset(innerWidth,innerHeight,0,innerHeight/2-center,innerWidth,innerHeight);camera.updateProjectionMatrix();
 }
 function releasePointer(id){if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 function stopPointer(){const dragId=drag?.id;drag=null;gripMark.visible=false;releasePointer(dragId);canvas.style.cursor=tool==='grab'?'grab':'crosshair';}
 function reset(){
  stopPointer();npc.g.position.set(0,.04,0);npc.g.rotation.set(0,0,0);npc.g.scale.setScalar(1);
  arms.forEach(a=>a.rotation.set(0,0,0));legs.forEach(l=>{l.rotation.set(0,0,0);l.visible=true;});mouth.scale.y=.25;neckStretch=0;headRig.position.y=0;headRig.rotation.set(0,0,0);neck.visible=true;neck.scale.y=1;
  velocity.set(0,0,0);recoil=recoilV=0;wet=0;suit.color.copy(baseColor);support.visible=anchored=false;
  particles.length=0;particleMesh.count=0;glove.visible=false;gloveAge=2;impact.material.opacity=0;combo=0;
  bucketAge=3;slapAge=shotAge=impactAge=2;reactTime=0;bucket.visible=palm.visible=blaster.visible=tracer.visible=false;
  bubbleTime=0;$('characterBubble').classList.remove('show');$('characterCount').textContent='00';
  $('holdLabel').textContent='의자에 묶기';$('holdState').textContent='';$('viewport').dataset.characterActions='0';$('viewport').dataset.characterAnchored='false';
 }
 function enter(){
  if(active)return;
  parked={parent:npc.g.parent,position:npc.g.position.clone(),rotation:npc.g.rotation.clone(),scale:npc.g.scale.clone(),visible:npc.g.visible,limbs:[...arms,...legs].map(o=>o.rotation.clone()),mouth:mouth.scale.y};
  hiddenParts.length=0;
  for(const p of npc.g.children)if(p.isSprite||p.type==='Group'&&p!==headRig&&!arms.includes(p)&&!legs.includes(p)){hiddenParts.push([p,p.visible]);p.visible=false;}
  baseColor.copy(suit.color);scene.add(npc.g);npc.g.visible=true;active=true;
  document.body.classList.add('play-character');$('cityControls').hidden=true;$('characterControls').hidden=false;$('characterHeading').hidden=false;
  $('modeCity').setAttribute('aria-pressed','false');$('modeCharacter').setAttribute('aria-pressed','true');$('flash').style.opacity='0';
  document.querySelector('.right-panel').classList.remove('expanded');$('panelToggle').setAttribute('aria-expanded','false');
  reset();select('punch');syncName();onMode(true);resize();$('viewport').dataset.mode='character';
 }
 function exit(){
  if(!active)return;stopPointer();active=false;
  parked.parent.add(npc.g);npc.g.position.copy(parked.position);npc.g.rotation.copy(parked.rotation);npc.g.scale.copy(parked.scale);npc.g.visible=parked.visible;
  [...arms,...legs].forEach((o,i)=>{o.rotation.copy(parked.limbs[i]);o.visible=true;});mouth.scale.y=parked.mouth;suit.color.copy(baseColor);
  headRig.position.y=0;headRig.rotation.set(0,0,0);neck.visible=false;
  for(const [part,visible] of hiddenParts)part.visible=visible;
  // Name sprites may have been replaced by the settings panel while on stage.
  for(const p of npc.g.children)if(p.isSprite&&!hiddenParts.some(([part])=>part===p))p.visible=p.position.y<20;
  document.body.classList.remove('play-character');$('cityControls').hidden=false;$('characterControls').hidden=true;$('characterHeading').hidden=true;
  $('characterBubble').classList.remove('show');$('modeCity').setAttribute('aria-pressed','true');$('modeCharacter').setAttribute('aria-pressed','false');
  canvas.style.cursor='';$('viewport').dataset.mode='city';onMode(false);
 }
 function addParticle(position,v,size,life,tint){
  if(particles.length>=count)particles.shift();particles.push({p:position.clone(),v,size,life,age:0,tint});
 }
 function hitPoint(e){
  const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);
  scene.updateMatrixWorld(true);const hits=ray.intersectObject(npc.g,true).filter(h=>{if(!h.object.isMesh)return false;for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;});
  return hits[0]||null;
 }
 function planePoint(e){
  const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);return ray.ray.intersectPlane(plane,new THREE.Vector3());
 }
 function impactAt(point,tint='#ffcf89'){
  impactAge=0;reactTime=1;impact.position.copy(point);impact.scale.setScalar(.2);impact.material.opacity=.9;impact.material.color.set(tint);
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;addParticle(point,new THREE.Vector3(Math.cos(a)*7,Math.sin(a)*7+3,Math.random()*3),.09,.45,tint);}
  combo++;$('characterCount').textContent=String(combo).padStart(2,'0');$('viewport').dataset.characterActions=String(combo);
 }
 function punch(point){
  if(t-lastPunch<.13)return;lastPunch=t;const side=combo%2?1:-1;
  gloveHit.copy(point||new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.8,1.2));
  gloveStart.copy(gloveHit).add(new THREE.Vector3(side*5,-1.4,5));gloveAge=0;glove.visible=true;
  recoilV+=side*6;velocity.x+=anchored?0:-side*3;velocity.y=anchored?0:2.3;
  impactAt(gloveHit);say(['으악! 아파요!','아야! 잠깐만요!','살려주세요 ㅜㅜ','악! 그만 때려요!'][combo%4]);sound('punch');
 }
 function toggleHold(){
  anchored=!anchored;support.visible=anchored;stopPointer();velocity.set(0,0,0);recoil=recoilV=0;npc.g.position.set(0,.04,0);npc.g.rotation.set(0,0,0);
  legs.forEach(l=>l.visible=!anchored);$('holdLabel').textContent=anchored?'풀어주기':'의자에 묶기';$('holdState').textContent=anchored?'묶임':'';
  $('viewport').dataset.characterAnchored=String(anchored);say(anchored?'풀어주세요 ㅜㅜ':'휴… 풀렸다…');sound('hold');
 }
 function pour(){
  if(bucketAge<1.8)return;bucketAge=0;waterClock=0;bucket.visible=true;waterDisk.visible=true;
  bucketTarget.set(npc.g.position.x,npc.g.position.y,0);say('잠깐! 물은 싫어요 ㅜㅜ');reactTime=2;
 }
 function shoot(point){
  if(shotAge<.18)return;shotAge=0;shotTarget.copy(point);blaster.position.set(3.5,2.6,8);blaster.lookAt(shotTarget);blaster.rotateY(Math.PI);blaster.visible=true;
  const a=tracer.geometry.attributes.position;a.setXYZ(0,3.5,2.6,8);a.setXYZ(1,point.x,point.y,point.z);a.needsUpdate=true;tracer.visible=true;
  recoilV+=(combo%2?1:-1)*4;velocity.x=anchored?0:-1.5;impactAt(point,'#ffe1a7');say(['꿱!','헉! 잠깐만!','으악! 살려주세요 ㅜㅜ'][combo%3]);sound('shoot');
 }
 function slap(){
  if(slapAge<.35)return;slapAge=0;palm.visible=true;palmHit.set(npc.g.position.x,npc.g.position.y+6.7,1.8);
  recoilV+=7;velocity.x=anchored?0:-2;impactAt(palmHit,'#f5d4bb');say(['아야! 뺨은…!','그만 때려요 ㅜㅜ','잠깐만요!'][combo%3]);sound('slap');
 }
 function grabPart(object){
  for(let part=object;part&&part!==npc.g;part=part.parent){if(arms.includes(part))return {object:part,kind:'arm'};if(legs.includes(part))return {object:part,kind:'leg'};if(part===headRig)return {object:headRig,kind:'head'};}
  return {object:npc.g,kind:'body'};
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!active||e.button!==0||drag)return;
  const hit=hitPoint(e);if(!hit)return;const point=hit.point;e.preventDefault();canvas.setPointerCapture(e.pointerId);
  if(tool==='punch'){punch(point);releasePointer(e.pointerId);}
  if(tool==='hold'){toggleHold();releasePointer(e.pointerId);}
  if(tool==='slap'){slap();releasePointer(e.pointerId);}
  if(tool==='shoot'){shoot(point);releasePointer(e.pointerId);}
  if(tool==='grab'){
   if(anchored){say('묶여서 못 움직여요 ㅜㅜ');releasePointer(e.pointerId);return;}
   const part=grabPart(hit.object);const p=planePoint(e);if(!p){releasePointer(e.pointerId);return;}
   drag={id:e.pointerId,part,local:part.object.worldToLocal(point.clone()),anchor:point.clone(),target:point.clone(),offset:point.clone().sub(p),v:new THREE.Vector3(),previous:npc.g.position.clone(),angle:recoil,omega:part.kind==='leg'?.8:0};
   velocity.set(0,0,0);canvas.style.cursor='grabbing';gripMark.visible=true;
   $('viewport').dataset.grabPart=part.kind;
   say({arm:'팔 놔주세요 ㅜㅜ',leg:'으악, 거꾸로! 살려줘요!',head:'아아! 머리 놔주세요!',body:'놓아주세요 ㅜㅜ'}[part.kind]);
  }
  if(tool==='water'){pour();releasePointer(e.pointerId);}
 });
 canvas.addEventListener('pointermove',e=>{
  if(!active||!drag||e.pointerId!==drag.id)return;e.preventDefault();const p=planePoint(e);if(!p)return;
  drag.target.copy(p.add(drag.offset));drag.target.x=clamp(drag.target.x,-5,5);drag.target.y=clamp(drag.target.y,.4,11.5);
 });
 const finish=e=>{if(drag?.id===e.pointerId)stopPointer();};
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('lostpointercapture',finish);
 window.addEventListener('blur',stopPointer);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPointer();});

 function update(dt){
  t+=dt;dt=Math.min(dt,.035);
  neckStretch=THREE.MathUtils.lerp(neckStretch,drag?.part.kind==='head'?.7:0,1-Math.exp(-dt*8));headRig.position.y=neckStretch;neck.scale.y=1+neckStretch;neck.position.y=5.7+neckStretch*.5;
  if(drag){
   const previous=drag.anchor.clone();drag.anchor.lerp(drag.target,1-Math.exp(-dt*22));
   const nextV=drag.anchor.clone().sub(previous).divideScalar(Math.max(.001,dt)).clampLength(0,25);
   const accel=nextV.clone().sub(drag.v).divideScalar(Math.max(.001,dt)).clampLength(0,80);drag.v.copy(nextV);
   // The held limb remains connected at the shoulder/hip. Free limbs hang downward.
   for(const arm of arms){arm.rotation.x=0;const target=arm===drag.part.object?(arm===arms[0]?-2.7:2.7):-drag.angle;arm.rotation.z+=Math.atan2(Math.sin(target-arm.rotation.z),Math.cos(target-arm.rotation.z))*Math.min(1,dt*8);}
   for(const leg of legs){leg.rotation.x=0;if(leg!==drag.part.object)leg.rotation.z=-drag.angle*.45;}
   npc.g.updateMatrixWorld(true);
   const pivot=npc.g.worldToLocal(drag.part.object.localToWorld(drag.local.clone()));
   const physical=stepGrip(drag.angle,drag.omega,pivot,accel,dt);drag.angle=physical.angle;drag.omega=physical.omega;
   recoil=drag.angle;recoilV=drag.omega;npc.g.rotation.set(0,0,recoil);
   const held=pivot.clone().applyEuler(npc.g.rotation);drag.previous.copy(npc.g.position);npc.g.position.copy(drag.anchor).sub(held);
   velocity.copy(npc.g.position).sub(drag.previous).divideScalar(Math.max(dt,.001)).clampLength(0,18);
   gripMark.position.copy(drag.anchor);gripMark.position.z+=1;
   $('viewport').dataset.grabAngle=recoil.toFixed(2);
  }else{
   velocity.x+=(-npc.g.position.x*12-velocity.x*5)*dt;velocity.y-=18*dt;
   if(anchored){velocity.set(0,0,0);npc.g.position.lerp(new THREE.Vector3(0,.04,0),1-Math.exp(-dt*14));}
   else npc.g.position.addScaledVector(velocity,dt);
   const wrapped=Math.atan2(Math.sin(recoil),Math.cos(recoil));recoilV+=(-wrapped*(anchored?65:22)-recoilV*6)*dt;recoil+=recoilV*dt;
   npc.g.rotation.set(0,Math.sin(t*.9)*.06,anchored?clamp(recoil,-.09,.09):recoil);
   for(let i=0;i<2;i++){const target=(i?1:-1)*(.08+Math.min(.7,Math.abs(recoil))*.7);arms[i].rotation.z=THREE.MathUtils.lerp(arms[i].rotation.z,anchored?0:target,1-Math.exp(-dt*8));legs[i].rotation.x=Math.sin(t*15+i*Math.PI)*Math.min(.5,Math.max(0,npc.g.position.y)*.3);legs[i].rotation.z*=Math.exp(-dt*6);}
  }
  // Ground contact is evaluated from the head, feet and hands, including upside-down poses.
  npc.g.updateMatrixWorld(true);
  let lowest=Infinity,highest=8.6;
  for(const [object,p,radius] of [[headRig,new THREE.Vector3(0,6.8,0),1.6],...legs.map(l=>[l,new THREE.Vector3(0,-2.4,0),.2]),...arms.map(a=>[a,new THREE.Vector3(0,-2,0),.4])]){
   if(!object.visible)continue;const y=object.localToWorld(p).y;lowest=Math.min(lowest,y-radius);highest=Math.max(highest,y+radius);
  }
  if(!anchored&&lowest<.02){const lift=.02-lowest;npc.g.position.y+=lift;velocity.y=Math.abs(velocity.y)>.7?Math.abs(velocity.y)*.25:0;recoilV*=.95;if(drag){drag.anchor.y+=lift;drag.omega*=.92;gripMark.position.copy(drag.anchor);gripMark.position.z+=1;}}
  npc.g.position.x=clamp(npc.g.position.x,-7,7);
  if(bucketAge<2)highest=Math.max(highest,bucketTarget.y+11.4);
  const framing=Math.max(1,(highest+1)/10),speed=framing*baseDistance>camera.position.z?22:4;
  camera.position.z=THREE.MathUtils.lerp(camera.position.z,baseDistance*framing,1-Math.exp(-dt*speed));
  viewHeight=THREE.MathUtils.lerp(viewHeight,Math.max(4.5,highest*.5),1-Math.exp(-dt*speed));camera.position.y=viewHeight;camera.lookAt(0,viewHeight,0);camera.updateMatrixWorld(true);
  reactTime=Math.max(0,reactTime-dt);mouth.scale.y=drag||reactTime>0?1.4:.25;
  headRig.rotation.y=slapAge<.7?Math.sin(slapAge*12)*.6*Math.exp(-slapAge*3):0;
  shadow.position.x=npc.g.position.x;shadow.scale.setScalar(clamp(1-npc.g.position.y*.06,.3,1.2));shadow.scale.y*=.65;
  wet=Math.max(0,wet-dt*.09);suit.color.copy(baseColor).multiplyScalar(1-wet*.28);
  bucketAge+=dt;
  if(bucketAge<2){
   bucket.visible=true;bucket.position.set(bucketTarget.x+1.3,bucketTarget.y+9.8,.3);bucket.rotation.z=clamp((bucketAge-.15)*2,0,2.3);bucket.rotation.x=.2;
   if(bucketAge>.4&&bucketAge<1.35){
    wet=Math.min(1,wet+dt*1.5);waterClock+=dt;waterDisk.visible=false;
    if(bucketAge-dt<=.4){sound('water');say('으악! 차가워요 ㅜㅜ');}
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
  bubbleTime-=dt;if(bubbleTime<=0)$('characterBubble').classList.remove('show');
  const label=headRig.localToWorld(new THREE.Vector3(0,9.3,0)).project(camera);
  $('characterBubble').style.left=clamp((label.x*.5+.5)*innerWidth,110,innerWidth-110)+'px';$('characterBubble').style.top=clamp((-label.y*.5+.5)*innerHeight,95,innerHeight-250)+'px';
  $('viewport').dataset.characterParticles=String(particles.length);
 }
 $('modeCharacter').onclick=enter;$('modeCity').onclick=exit;$('characterReset').onclick=()=>{reset();say('휴…');};
 for(const button of document.querySelectorAll('[data-character-tool]'))button.onclick=()=>{const next=button.dataset.characterTool;select(next);if(next==='hold')toggleHold();};
 syncName();
 return {scene,camera,get active(){return active;},enter,exit,update,resize,syncName,
  setSuitColor(value){baseColor.set(value);suit.color.copy(baseColor);},
  key(e){if(e.key==='Escape'){exit();return;}if(e.code==='Space'){e.preventDefault();const point=new THREE.Vector3(npc.g.position.x,npc.g.position.y+4.8,1.2);if(tool==='shoot')shoot(point);else if(tool==='slap')slap();else if(tool==='water')pour();else if(tool==='hold')toggleHold();else punch();}if(e.key.toLowerCase()==='r')reset();if(/^[1-6]$/.test(e.key)){const next=['punch','grab','hold','water','shoot','slap'][Number(e.key)-1];select(next);if(next==='hold')toggleHold();}}
 };
}
