import {createBombardmentPlan,fleetPosition,BOMBARDMENT_MISSILE_LIFE} from './bombardment.js';
import {createCharacterPlay} from './character-play.js';
import {createGroupPlay} from './group-play.js';
import {createCityCrowd,cityCharacterSlots} from './city-crowd.js';
import {setupCharacterRoster} from './character-roster.js';
import {createFaceTexture} from './face-texture.js';
import {setupFacePhoto} from './face-photo.js';
import {createBuildingDamage} from './building-damage.js';
import {createAircraftVoice} from './aircraft-audio.js';
import {createProjectileVoice} from './flight-audio.js';
import {createNuclearAudio} from './nuclear-audio.js';
import {createFallingBomb} from './falling-bomb.js';
import {createNaturalDisasters} from './natural-disasters.js';
import {MAP_SCALE,CITY_MAP,CROSS_STREETS,ALLEY_STREETS,PARCEL_EDGES,BACK_STREETS,BACK_ROWS} from './city-layout.js';
import {createRoadDamage} from './road-damage.js';
import {createCityFire} from './fire-effects.js';
import {createNuclearCloud,nuclearCoverage,NUCLEAR_TIMING,nuclearFlashEnvelope} from './nuclear-scene.js';
import {createFirstAttack} from './first-attack.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const $=id=>document.getElementById(id), clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
// Saved characters stay on this browser; each visit still starts with a fresh scene.
$('welcomeName').value='';
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
let seed=40291; const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const rnd=(a,b)=>a+rand()*(b-a), pick=a=>a[Math.floor(rand()*a.length)];
let toastTimer;function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2700);}

try{start();}catch(e){console.error(e);$('loading').hidden=true;$('error').hidden=false;}
function start(){
 const mobile=matchMedia('(max-width:700px)').matches;
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.6));renderer.setSize(innerWidth,innerHeight);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 $('viewport').appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','가상 도심 3D 화면');
 const scene=new THREE.Scene();scene.background=new THREE.Color('#8e9d9f');scene.fog=new THREE.FogExp2('#8e9d9f',.00018);
 const camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.3,6000);camera.position.set(mobile?115:155,mobile?265:220,mobile?235:225);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-4,8,-10);controls.enableDamping=true;controls.dampingFactor=.055;controls.minDistance=35;controls.maxDistance=3500;controls.maxPolarAngle=Math.PI*.485;controls.minPolarAngle=.12;controls.autoRotateSpeed=.55;controls.enablePan=true;controls.update();
 const composer=new EffectComposer(renderer), worldPass=new RenderPass(scene,camera);composer.addPass(worldPass);
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.34,.55,1.05);composer.addPass(bloom);composer.addPass(new OutputPass());
 const hemi=new THREE.HemisphereLight('#c4e2ee','#665342',2.0);scene.add(hemi);
 const sun=new THREE.DirectionalLight('#ffd8a1',3.1);sun.position.set(-130,170,110);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-200,right:200,top:210,bottom:-180,near:1,far:600});sun.shadow.bias=-.0003;sun.shadow.normalBias=.45;scene.add(sun);
 const sky=new THREE.Mesh(new THREE.SphereGeometry(5000,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color('#57798b')},bottom:{value:new THREE.Color('#ead0ab')}},vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vP;uniform vec3 top,bottom;void main(){float h=clamp(normalize(vP).y*1.6,0.,1.);gl_FragColor=vec4(mix(bottom,top,pow(h,.65)),1.);}'}));scene.add(sky);
 const boxGeo=new THREE.BoxGeometry(1,1,1), sphereGeo=new THREE.IcosahedronGeometry(1,1), cylinderGeo=new THREE.CylinderGeometry(1,1,1,10);
 const mat=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const concrete=mat('#8b9292'), dark=mat('#313a41',.6,.3), edge=mat('#c3c5bb',.65,.15), roadmat=mat('#363b3e'), sidewalk=mat('#8b8d85'), green=mat('#3d5140'), bark=mat('#4b4540'), polemat=mat('#525e64',.5,.5), white=mat('#bdbdb0');
 const windows=[],buildings=[],targets=[],traffic=[];const city=new THREE.Group();scene.add(city);
 function box(parent,w,h,d,x,y,z,material,shadow=true){const m=new THREE.Mesh(boxGeo,material);m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;}
 function cylinder(parent,r,h,x,y,z,material){const m=new THREE.Mesh(cylinderGeo,material);m.scale.set(r,h,r);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
 function facade(tint,style){const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=tint;ctx.fillRect(0,0,256,512);
  for(let r=0;r<32;r++)for(let col=0;col<8;col++){const n=rand(),lit=n>.88;ctx.fillStyle=lit?pick(['#b69e6c','#c7b58b','#768d93']):`rgb(${Math.floor(24+n*26)},${Math.floor(45+n*35)},${Math.floor(55+n*42)})`;ctx.fillRect(col*32+2,r*16+2,style===1?26:29,12);if(n>.65&&!lit){ctx.fillStyle='rgba(169,192,196,.16)';ctx.fillRect(col*32+3,r*16+3,26,3);}}
  const g=ctx.createLinearGradient(0,0,256,512);g.addColorStop(0,'rgba(185,220,227,.24)');g.addColorStop(.35,'rgba(185,220,227,.04)');g.addColorStop(.55,'rgba(195,216,221,.18)');g.addColorStop(1,'rgba(0,0,0,.16)');ctx.fillStyle=g;ctx.fillRect(0,0,256,512);const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;return tx;
 }
 for(const c of ['#596268','#858a88','#424d53','#aaa69a']){const tx=facade(c,windows.length%2);windows.push(new THREE.MeshStandardMaterial({map:tx,color:'#c5d4d9',roughness:.32,metalness:.45,emissiveMap:tx,emissive:'#a09b8d',emissiveIntensity:.05}));}
 const groundTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#42484b';ctx.fillRect(0,0,512,512);for(let i=0;i<24000;i++){ctx.fillStyle=rand()>.5?'rgba(220,215,190,.08)':'rgba(0,0,0,.09)';ctx.fillRect(rand()*512,rand()*512,rand()*2+1,1);}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(35,35);t.colorSpace=THREE.SRGBColorSpace;return t;})();
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),new THREE.MeshStandardMaterial({map:groundTex,color:'#999c96',roughness:.87}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);targets.push(ground);
 // One fictional boulevard, with narrow service streets and irregular rear parcels.
 const crossStreets=CROSS_STREETS, alleyStreets=ALLEY_STREETS;
 const isJunction=x=>crossStreets.some(q=>Math.abs(x-q)<15);
 const yellow=mat('#c7aa68'), curb=mat('#a3a79f');
 box(city,CITY_MAP.width,.08,43,0,.08,0,roadmat,false);
 for(const z of [-25,25]){box(city,CITY_MAP.width,.3,6,0,.15,z,sidewalk,false);box(city,CITY_MAP.width,.15,.3,0,.34,z-Math.sign(z)*3,curb,false);}
 for(const x of crossStreets){box(city,15,.09,CITY_MAP.depth,x,.09,0,roadmat,false);for(const z of [-31,31])for(let q=-5.5;q<6;q+=2.1)box(city,1.05,.025,4,x+q,.36,z,white,false);}
 for(let x=-CITY_MAP.halfWidth+5;x<CITY_MAP.halfWidth;x+=9){if(isJunction(x))continue;for(const z of [-16,-11,-6,6,11,16])box(city,4,.025,.15,x,.15,z,white,false);for(const z of [-.25,.25])box(city,9,.026,.13,x,.155,z,yellow,false);}
 for(const x of crossStreets)for(const side of [-1,1])for(let z=-19;z<20;z+=2)box(city,4.3,.03,1.05,x+side*13,.16,z,white,false);
 for(const side of [-1,1]){for(const x of alleyStreets)box(city,8,.07,250,x,.075,side*153,roadmat,false);for(const z of BACK_STREETS)box(city,CITY_MAP.width-40,.075,8,0,.08,side*z,roadmat,false);}
 // Direction arrows and bus bay markings are generic road details, not map data.
 const arrowCanvas=document.createElement('canvas');arrowCanvas.width=64;arrowCanvas.height=128;const ax=arrowCanvas.getContext('2d');ax.fillStyle='#e2e0ce';ax.beginPath();ax.moveTo(32,4);ax.lineTo(59,51);ax.lineTo(40,51);ax.lineTo(40,119);ax.lineTo(24,119);ax.lineTo(24,51);ax.lineTo(5,51);ax.closePath();ax.fill();const arrowTex=new THREE.CanvasTexture(arrowCanvas),arrowMat=new THREE.MeshBasicMaterial({map:arrowTex,transparent:true,depthWrite:false,opacity:.7});
 for(let x=-460;x<500;x+=100)for(const side of [-1,1])for(const z of [8.5,18.5]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.1,4.8),arrowMat);m.rotation.set(-Math.PI/2,0,side>0?Math.PI/2:-Math.PI/2);m.position.set(x,.19,side*z);city.add(m);}
 function build(x,z,w,d,h,type){const group=new THREE.Group();group.position.set(x,.3,z);city.add(group);const sourceMaterial=windows[type%4],material=sourceMaterial.clone(),map=sourceMaterial.map.clone();map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(w/26,h/90);material.map=map;material.emissiveMap=map;material.roughness=.24;material.metalness=.52;windows.push(material);
  const mesh=box(group,w,h,d,0,h/2,0,material);targets.push(mesh);box(group,w+1.2,1.1,d+1.2,0,.55,0,concrete);box(group,w+.55,.65,d+.55,0,h+.1,0,dark);
  // Broad glazing and thin mullions retain detail at street and aerial scales.
  const stride=type%2?4:6;for(let y=5;y<h;y+=stride)box(group,w+.18,.11,d+.18,0,y,0,type%2?concrete:dark,false);
  for(const side of [-1,1])for(let u=-w/2+4;u<w/2;u+=7)box(group,.14,h,.14,u,h/2,side*(d/2+.09),concrete,false);
  box(group,w*.6,2.8,d*.58,0,h+1.4,0,dark);for(let a=0;a<3;a++){box(group,2.3,1.4,3.7,-w*.25+a*3.1,h+3.4,0,concrete);cylinder(group,.7,.22,-w*.25+a*3.1,h+4.16,0,dark);}
  if(h>55)cylinder(group,.16,9,w*.24,h+6,d*.2,polemat);
  box(group,w*.65,1,3,0,4,d/2+1.2,dark);box(group,w*.32,3.7,.12,0,1.9,d/2+.1,windows[2]);
  const b={group,mesh,x,z,w,d,h,fall:null,down:false};mesh.userData.building=b;buildings.push(b);return b;
 }
 const parcelEdges=PARCEL_EDGES;let copperBuilding;
 for(const side of [-1,1])for(let j=0;j<parcelEdges.length-1;j++){
  const left=parcelEdges[j]+8,right=parcelEdges[j+1]-8,width=right-left,n=Math.max(1,Math.floor(width/36)),slot=width/n;
  for(let k=0;k<n;k++){
   const x=left+slot*(k+.5),w=slot-rnd(4,10),d=rnd(24,34),z=side*(29+d/2+rnd(0,3));
   box(city,w+3,.2,49,x,.18,side*54,sidewalk,false);
   let h=side<0?rnd(43,98):rnd(28,63);if(j===3&&k===0&&side<0)h=107;
   const b=build(x,z,w,d,h,Math.floor(rand()*4));
   if(side<0&&j===2&&k===0)copperBuilding=b;
   for(const row of BACK_ROWS){const rw=Math.min(w-3,rnd(16,28)),rz=side*(row+rnd(-3,3));box(city,slot-2,.2,40,x,.18,rz,sidewalk,false);build(x+rnd(-2,2),rz,rw,rnd(19,29),rnd(12,32),Math.floor(rand()*4));}
  }
 }
 if(copperBuilding){const b=copperBuilding,c=document.createElement('canvas');c.width=256;c.height=512;const cx=c.getContext('2d');cx.fillStyle='#9a6446';cx.fillRect(0,0,256,512);for(let y=16;y<512;y+=32)for(let x=12;x<256;x+=32){cx.fillStyle='#23353c';cx.fillRect(x,y,19,21);cx.fillStyle='#bc8762';cx.fillRect(x-3,y-12,2,32);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;b.mesh.material=new THREE.MeshStandardMaterial({map:t,color:'#f4dfc3',roughness:.35,metalness:.65});
  const sign=document.createElement('canvas');sign.width=1024;sign.height=192;const sc=sign.getContext('2d');sc.fillStyle='#322b27';sc.fillRect(0,0,1024,192);sc.fillStyle='#ead7b8';sc.font='600 108px "Malgun Gothic",sans-serif';sc.textAlign='center';sc.textBaseline='middle';sc.fillText('오렌지',512,97);const tx=new THREE.CanvasTexture(sign);tx.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(b.w*.94,b.w*.18),new THREE.MeshBasicMaterial({map:tx}));m.position.set(0,b.h*.76,b.d/2+.25);b.group.add(m);
 }
 // The copper landmark is fictional. Only its closest right-hand neighbor is kept low.
 if(copperBuilding){const neighbor=buildings.filter(b=>b!==copperBuilding&&b.x>copperBuilding.x&&Math.abs(b.z-copperBuilding.z)<18).sort((a,b)=>a.x-b.x)[0];if(neighbor){neighbor.baseScale=Math.min(1,11/neighbor.h);neighbor.group.scale.y=neighbor.baseScale;neighbor.h*=neighbor.baseScale;}}
 const focus=new THREE.Vector3(copperBuilding?.x||0,24,copperBuilding?.z||0);
 const openingOffset=new THREE.Vector3(mobile?67:115,mobile?172:140,mobile?225:205);
 camera.position.copy(focus).add(openingOffset);controls.target.copy(focus);controls.update();
 function tree(x,z,s=1){cylinder(city,.28*s,3*s,x,1.7*s,z,bark);for(let i=0;i<3;i++){const m=new THREE.Mesh(sphereGeo,green);m.position.set(x+(i-1)*1.1*s,4*s+(i%2)*1.4*s,z+(i%2)*.6*s);m.scale.set(2.1*s,2.6*s,2.1*s);m.castShadow=true;city.add(m);}}
 for(let x=-CITY_MAP.halfWidth+20;x<CITY_MAP.halfWidth-15;x+=18)if(!isJunction(x)&&!alleyStreets.some(v=>Math.abs(v-x)<5))for(const z of [-25.5,25.5])tree(x,z,.8);
 const lampmat=new THREE.MeshStandardMaterial({color:'#ffdfa0',emissive:'#ffce78',emissiveIntensity:.25});
 for(let x=-CITY_MAP.halfWidth+35;x<CITY_MAP.halfWidth-25;x+=34)if(!isJunction(x))for(const z of [-23,23]){cylinder(city,.12,7,x,3.5,z,polemat);box(city,.16,.15,3,x,7,z-Math.sign(z)*1.4,polemat,false);box(city,.65,.1,1,x,6.95,z-Math.sign(z)*2.4,lampmat,false);}
 for(const [x,z] of [[-35,26],[115,-26]]){box(city,11,.2,4,x,.35,z,dark);box(city,12,.22,4.5,x,3.6,z,dark);for(const a of [-5,5])box(city,.14,3.3,.14,x+a,2,z,polemat,false);box(city,10,2.8,.12,x,1.9,z+Math.sign(z)*1.7,windows[2]);box(city,8,.55,1,x,.85,z,edge);}
 const carMats=['#d8d7ca','#506976','#303d43','#9c6956','#777e72'].map(c=>mat(c,.38,.3));
 function car(){const g=new THREE.Group();box(g,1.85,.7,4.1,0,.6,0,pick(carMats));box(g,1.65,.6,2.15,0,1.19,-.15,dark);box(g,1.5,.12,1.5,0,1.53,-.17,pick(carMats));for(const x of [-.9,.9])for(const z of [-1.25,1.25]){const m=cylinder(g,.36,.18,x,.4,z,dark);m.rotation.z=Math.PI/2;}box(g,1.6,.17,.12,0,.75,2.07,lampmat,false);return g;}
 for(let i=0;i<38;i++){const g=car(),dir=i%2?1:-1,lane=pick([3.5,8.5,13.5,18.5])*dir;g.position.set(rnd(-CITY_MAP.halfWidth+10,CITY_MAP.halfWidth-10),.1,lane);g.rotation.y=dir*Math.PI/2;city.add(g);traffic.push({g,dir,speed:rnd(5,10)});}
 // Skyline is deliberately abstract, without names, signage or recognizable landmarks.
 const distant=mat('#657781');for(let i=0;i<95;i++){const theta=rand()*Math.PI*2,r=rnd(700,1000),h=rnd(18,112);box(city,rnd(14,35),h,rnd(15,33),Math.cos(theta)*r,h/2,Math.sin(theta)*r,distant,false);}

 // Bake the static architecture by material: hundreds of tiny details share a draw call.
 function bake(group,keep=null){const groups=new Map();for(const m of [...group.children]){if(!m.isMesh||m===keep)continue;m.updateMatrix();const geo=m.geometry.clone().applyMatrix4(m.matrix);let list=groups.get(m.material);if(!list){list=[];groups.set(m.material,list);}list.push(geo);group.remove(m);}for(const [material,list] of groups){const g=mergeGeometries(list,false);list.forEach(v=>v.dispose());if(!g)continue;const m=new THREE.Mesh(g,material);m.castShadow=true;m.receiveShadow=true;group.add(m);}}
 for(const b of buildings)bake(b.group,b.mesh);for(const c of traffic)bake(c.g);bake(city);
 const envCanvas=document.createElement('canvas');envCanvas.width=1024;envCanvas.height=512;const ec=envCanvas.getContext('2d');const eg=ec.createLinearGradient(0,0,0,512);eg.addColorStop(0,'#7293aa');eg.addColorStop(.42,'#c8d4d7');eg.addColorStop(.52,'#e7cdb1');eg.addColorStop(.58,'#697781');eg.addColorStop(1,'#333e46');ec.fillStyle=eg;ec.fillRect(0,0,1024,512);for(let i=0;i<60;i++){ec.fillStyle=pick(['#71838a','#879393','#566b78']);ec.fillRect(i*18,272-rnd(0,65),rnd(8,19),150);}const envTex=new THREE.CanvasTexture(envCanvas);envTex.mapping=THREE.EquirectangularReflectionMapping;envTex.colorSpace=THREE.SRGBColorSpace;const pmrem=new THREE.PMREMGenerator(renderer);const envTarget=pmrem.fromEquirectangular(envTex);scene.environment=envTarget.texture;scene.environmentIntensity=.65;envTex.dispose();pmrem.dispose();
 const marker=new THREE.Group();marker.position.set(focus.x,.7,focus.z);scene.add(marker);const markmat=new THREE.MeshBasicMaterial({color:'#ffba7c',transparent:true,opacity:.8,depthWrite:false});
 const ring=new THREE.Mesh(new THREE.RingGeometry(3.7,3.9,64),markmat);ring.rotation.x=-Math.PI/2;marker.add(ring);
 const dot=new THREE.Mesh(new THREE.CircleGeometry(.45,16),markmat);dot.rotation.x=-Math.PI/2;marker.add(dot);
 for(let i=0;i<4;i++){const q=new THREE.Mesh(boxGeo,markmat);q.scale.set(2.3,.04,.09);q.position.set(i%2?0:(i===0?6:-6),.02,i%2?(i===1?6:-6):0);if(i%2)q.rotation.y=Math.PI/2;marker.add(q);}
 let chosen=null,effect='burst',strength=1.5,slow=false,quality=true,takes=0,time=0,shake=0,flash=0,lastTrigger=-10,cameraTween=null,soundOn=false,bombardmentUntil=0,bombardmentMissileAt=0,bombardmentMissiles=0,bombardmentBombs=0,lastBarrageSound=-10;
 const bursts=[],debris=[],rings=[],aircraft=[],events=[],projectiles=[],fireballs=[],scorches=[];
 const roadDamage=createRoadDamage(scene);let lastWaveCrest=null;
 $('viewport').dataset.mapScale=String(MAP_SCALE);$('viewport').dataset.mapSize=[CITY_MAP.width,CITY_MAP.depth].join(',');
 // A toy-like character; optional face images are processed locally and never uploaded.
 const npc={g:new THREE.Group(),v:new THREE.Vector3(),flying:false,scared:0,cooldown:0,enabled:true,name:'월요몬'};npc.g.scale.setScalar(1.8);scene.add(npc.g);
 const npcSkin=new THREE.MeshStandardMaterial({color:'#e1b493',roughness:.55}),npcSuit=new THREE.MeshStandardMaterial({color:'#35435d',roughness:.6});
 const npcHead=new THREE.Mesh(new THREE.SphereGeometry(1.55,20,14),npcSkin);npcHead.position.y=6.8;npcHead.scale.set(1,1.08,.95);npc.g.add(npcHead);
 const npcHair=new THREE.Mesh(new THREE.SphereGeometry(1.58,16,10,0,Math.PI*2,0,Math.PI*.5),dark);npcHair.position.y=7.1;npc.g.add(npcHair);
 box(npc.g,2.5,2.8,1.45,0,3.95,0,npcSuit);box(npc.g,.8,1.9,.12,0,4.25,.77,white);box(npc.g,.22,1.7,.12,0,4.15,.9,mat('#b46c57'));
 const eyes=[];for(const x of [-.55,.55]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),dark);eye.position.set(x,7,1.4);npc.g.add(eye);eyes.push(eye);}
 const mouth=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),dark);mouth.position.set(0,6.28,1.43);mouth.scale.set(1,.25,.3);npc.g.add(mouth);
 const arms=[],legs=[];for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*1.55,4.9,0);box(arm,.65,2.2,.75,0,-.85,0,npcSuit);const hand=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),npcSkin);hand.position.y=-2;arm.add(hand);npc.g.add(arm);arms.push(arm);const leg=new THREE.Group();leg.position.set(side*.65,2.55,0);box(leg,.85,2.3,.85,0,-1.05,0,dark);box(leg,1,.45,1.6,0,-2.25,.3,dark);npc.g.add(leg);legs.push(leg);}
 function labelSprite(text,bubble=false){const c=document.createElement('canvas');c.width=768;c.height=bubble?220:128;const ctx=c.getContext('2d');ctx.fillStyle=bubble?'#f8eddb':'#15222de8';ctx.beginPath();ctx.roundRect(6,6,756,c.height-(bubble?40:12),bubble?35:22);ctx.fill();if(bubble){ctx.beginPath();ctx.moveTo(355,170);ctx.lineTo(384,216);ctx.lineTo(410,170);ctx.fill();}ctx.fillStyle=bubble?'#352820':'#eadbc9';ctx.font=(bubble?'600 58px':'500 52px')+' "Malgun Gothic",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,bubble?95:65,700);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const m=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false});const sprite=new THREE.Sprite(m);sprite.scale.set((bubble?30:22)/1.5,(bubble?8.6:3.7)/1.5,1);sprite.position.y=bubble?23:10;sprite.renderOrder=8;npc.g.add(sprite);return sprite;}
 let npcLabel=labelSprite(npc.name),npcBubble=labelSprite('으아악!',true);npcBubble.visible=false;
 function changeLabel(old,text,bubble=false){npc.g.remove(old);old.material.map.dispose();old.material.dispose();return labelSprite(text,bubble);}
 const canopy=new THREE.Group();const dome=new THREE.Mesh(new THREE.SphereGeometry(5,20,10,0,Math.PI*2,0,Math.PI/2),mat('#e8c6a2',.65));dome.position.y=15;canopy.add(dome);for(const side of [-1,1])for(const side2 of [-1,1]){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(side*3.4,15,side2*3.4),new THREE.Vector3(side*.8,5,side2*.5)]),new THREE.LineBasicMaterial({color:'#d5c8b6'}));canopy.add(line);}canopy.visible=false;npc.g.add(canopy);
 const cityCrowd=createCityCrowd(scene);let groupSelected=false,activeProfiles=[],roster=null;
 function resetNPC(){const slot=cityCharacterSlots(activeProfiles.length||1,copperBuilding?.w||20,copperBuilding?.d||20)[0];npc.g.position.set(focus.x+slot.x,(copperBuilding?.h||30)+.6,focus.z+slot.z);npc.v.set(0,0,0);npc.flying=false;npc.scared=0;npc.cooldown=0;canopy.visible=false;npcBubble.visible=false;cityCrowd.reset();}
 function reactNPC(x,z){cityCrowd.react(x,z);if(!npc.enabled||npc.cooldown>0||Math.hypot(npc.g.position.x-x,npc.g.position.z-z)>200)return;npc.cooldown=6;npc.scared=6;npc.flying=true;const dx=npc.g.position.x-x,dz=npc.g.position.z-z,len=Math.max(1,Math.hypot(dx,dz));npc.v.set(dx/len*16+6,25,dz/len*16+4);npcBubble=changeLabel(npcBubble,pick(['으아악!','살려줘~!','휴가 좀 다녀올게!']),true);npcBubble.visible=true;}
 function animateNPC(dt){cityCrowd.update(dt,camera,time);$('viewport').dataset.cityCharacters=String(cityCrowd.count+1);npc.cooldown=Math.max(0,npc.cooldown-dt);npc.scared=Math.max(0,npc.scared-dt);npc.g.visible=npc.enabled;if(!npc.enabled)return;npc.g.rotation.y=Math.atan2(camera.position.x-npc.g.position.x,camera.position.z-npc.g.position.z);if(npc.flying){npc.v.y-=dt*13;if(npc.v.y<0){canopy.visible=true;npc.v.y=Math.max(npc.v.y,-8);npc.v.x*=Math.exp(-dt*.6);npc.v.z*=Math.exp(-dt*.6);}npc.g.position.addScaledVector(npc.v,dt);if(npc.g.position.y<.6){npc.g.position.y=.6;npc.flying=false;canopy.visible=false;}}npcBubble.visible=npc.scared>0;mouth.scale.y=npc.scared>0?1.5:.25;for(let i=0;i<2;i++){arms[i].rotation.z=npc.scared>0?(i?1:-1)*(2.4+Math.sin(time*15)*.25):Math.sin(time*2+i)*.07;legs[i].rotation.x=npc.flying?Math.sin(time*13+i*Math.PI)*.5:0;}}
 resetNPC();
 const intro=createFirstAttack({camera,controls,npc,mouth,arms,head:()=>npcHead.parent,bubble:()=>npcBubble,label:()=>npcLabel,overlay:$('firstAttack'),dialogue:$('firstDialogue'),viewport:$('viewport')});
 $('skipIntro').onclick=()=>intro.finish();
 const onCharacterMode=enabled=>{stopCityFire();nuclearAudio?.stop();intro.finish();controls.enabled=!enabled;cameraTween=null;for(const a of [...aircraft,...projectiles]){a.voice?.stop();a.voice=null;}worldPass.scene=enabled?characterPlay.scene:scene;worldPass.camera=enabled?characterPlay.camera:camera;};
 const singlePlay=createCharacterPlay({canvas:renderer.domElement,npc,arms,legs,mouth,suit:npcSuit,soundEnabled:()=>soundOn,onMode:onCharacterMode});
 const groupPlay=createGroupPlay({canvas:renderer.domElement,soundEnabled:()=>soundOn,onMode:onCharacterMode});
 const currentPlay=()=>groupSelected?groupPlay:singlePlay;
 const characterPlay={get active(){return currentPlay().active;},get scene(){return currentPlay().scene;},get camera(){return currentPlay().camera;},enter:()=>currentPlay().enter(),exit:()=>currentPlay().exit(),pause:()=>currentPlay().pause(),resize:()=>currentPlay().resize(),update:dt=>currentPlay().update(dt),key:e=>currentPlay().key(e),syncName:()=>currentPlay().syncName()};
 $('modeCharacter').onclick=characterPlay.enter;$('modeCity').onclick=characterPlay.exit;$('characterReset').onclick=()=>currentPlay().reset();
 for(const button of document.querySelectorAll('button[data-character-tool]'))button.onclick=()=>{const next=button.dataset.characterTool;currentPlay().select(next);if(next==='hold')currentPlay().perform();};
 const facePhoto=setupFacePhoto({face:createFaceTexture(npcHead,[npcHair,...eyes,mouth]),toast,viewport:$('viewport'),onChange:value=>roster?.onPhotoChange(value),onOpenChange:open=>{if(open){stopCityFire();characterPlay.pause();nuclearAudio?.stop();}if(open)for(const a of [...aircraft,...projectiles]){a.voice?.stop();a.voice=null;}}});
 roster=setupCharacterRoster({facePhoto,toast,getCurrent:()=>({name:npc.name,color:$('npcColor').value}),onOpen:()=>{characterPlay.exit();stopCityFire();intro.finish();nuclearAudio?.stop();},onSelect:async profiles=>{
  characterPlay.exit();activeProfiles=profiles;groupSelected=profiles.length>1;const first=profiles[0];npc.name=first.name;npc.enabled=true;$('npcName').value=first.name;$('npcColor').value=first.color;npcLabel=changeLabel(npcLabel,first.name);singlePlay.setSuitColor(first.color);await facePhoto.load(first);
  await cityCrowd.configure(profiles,{x:focus.x,z:focus.z,h:copperBuilding?.h||30,w:copperBuilding?.w||20,d:copperBuilding?.d||20});cityCrowd.setEnabled(true);await groupPlay.configure(groupSelected?profiles:[]);reset();characterPlay.syncName();$('npcToggle').textContent='캐릭터 켜짐';$('npcToggle').setAttribute('aria-pressed','true');$('viewport').dataset.selectedCharacterCount=profiles.length;
 }});
 $('facePhotoQuick').addEventListener('click',e=>{if(groupSelected){e.stopImmediatePropagation();roster.open();}},true);
 $('npcApply').onclick=()=>{npc.name=$('npcName').value.trim().slice(0,12)||'월요몬';$('npcName').value=npc.name;npcLabel=changeLabel(npcLabel,npc.name);singlePlay.setSuitColor($('npcColor').value);characterPlay.syncName();roster.saveCurrent();};
 $('npcToggle').onclick=()=>{npc.enabled=!npc.enabled;cityCrowd.setEnabled(npc.enabled);$('npcToggle').setAttribute('aria-pressed',npc.enabled);$('npcToggle').textContent=npc.enabled?'캐릭터 켜짐':'캐릭터 꺼짐';};
 function smokeTexture(){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),im=ctx.createImageData(128,128);const noiseGrid=Array.from({length:32*32},()=>rand());
  const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);const n=(a,b)=>noiseGrid[((b%32+32)%32)*32+(a%32+32)%32];return lerp(lerp(n(ix,iy),n(ix+1,iy),u),lerp(n(ix,iy+1),n(ix+1,iy+1),u),v);};
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){const dx=(x-64)/64,dy=(y-64)/64,r=Math.hypot(dx,dy),n=noise(x/14,y/14)*.55+noise(x/6,y/6)*.3+noise(x/2.5,y/2.5)*.15;const edge=clamp((.91-r+(n-.5)*.2)*5,0,1);const shade=clamp(.68-dx*.1-dy*.18+(n-.5)*.5,.3,1);const i=(y*128+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=shade*255;im.data[i+3]=edge*(.55+n*.45)*255;}ctx.putImageData(im,0,0);return new THREE.CanvasTexture(c);}

 const puff=smokeTexture();
 class ParticlePool{
  constructor(max,additive){this.max=max;this.p=[];this.positions=new Float32Array(max*3);this.colors=new Float32Array(max*3);this.sizes=new Float32Array(max);this.alphas=new Float32Array(max);this.turns=new Float32Array(max);const g=this.geometry=new THREE.BufferGeometry();for(const [key,array,n] of [['position',this.positions,3],['tint',this.colors,3],['size',this.sizes,1],['alpha',this.alphas,1],['turn',this.turns,1]])g.setAttribute(key,new THREE.BufferAttribute(array,n).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);
   this.material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{map:{value:puff},px:{value:innerHeight*renderer.getPixelRatio()*.9}},vertexShader:'attribute vec3 tint;attribute float size,alpha,turn;varying vec3 vTint;varying float vAlpha,vTurn;uniform float px;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*px/-p.z,1.,800.);vTint=tint;vAlpha=alpha;vTurn=turn;}',fragmentShader:'uniform sampler2D map;varying vec3 vTint;varying float vAlpha,vTurn;void main(){vec2 p=gl_PointCoord-.5;float c=cos(vTurn),s=sin(vTurn);p=mat2(c,-s,s,c)*p+.5;float a=texture2D(map,p).a*vAlpha;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||a<.003)discard;gl_FragColor=vec4(vTint*texture2D(map,p).rgb,a);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
   // Shader chunks must start on their own preprocessor line.
   this.material.fragmentShader=this.material.fragmentShader.replace(';#include',';\n#include');this.points=new THREE.Points(g,this.material);this.points.frustumCulled=false;this.points.renderOrder=additive?4:3;scene.add(this.points);
  }
  add(p){if(this.p.length>=this.max)this.p.shift();this.p.push(p);}
  update(dt){let n=0;for(let i=this.p.length-1;i>=0;i--){const p=this.p[i];p.age+=dt;if(p.age>=p.life){this.p.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=Math.exp(-dt*.8);p.vz*=Math.exp(-dt*.8);p.vy+=dt*(p.spark?-19:p.fire?2:.4);const t=p.age/p.life,s=p.size*(1+t*p.grow);this.positions.set([p.x,p.y,p.z],n*3);const color=p.fire?new THREE.Color().setRGB(lerp(3.5,1,t),lerp(1.65,.17,t),lerp(.4,.015,t)):new THREE.Color().setRGB(p.shade+t*.08,p.shade+t*.09,p.shade+t*.1);this.colors.set([color.r,color.g,color.b],n*3);this.sizes[n]=s;this.alphas[n]=p.alpha*Math.min(1,p.age*12)*Math.pow(1-t,p.fire?1.8:.8);this.turns[n]=p.turn+p.age*.12;n++;}this.geometry.setDrawRange(0,n);for(const a of Object.values(this.geometry.attributes))a.needsUpdate=true;}
  clear(){this.p=[];this.geometry.setDrawRange(0,0);}
 }
 const smoke=new ParticlePool(mobile?450:850,false),fire=new ParticlePool(mobile?160:300,true);
 function emit(x,y,z,count,size,type='smoke',speed=1,lifeScale=1){const pool=type==='fire'?fire:smoke;count=Math.floor(count*(quality?1:.55));for(let i=0;i<count;i++){const a=rnd(0,Math.PI*2),v=rnd(.5,4)*speed;pool.add({x:x+rnd(-1,1)*size*.3,y:y+rnd(0,size*.3),z:z+rnd(-1,1)*size*.3,vx:Math.cos(a)*v,vy:type==='dust'?rnd(.5,2):rnd(1,5)*speed,vz:Math.sin(a)*v,life:(type==='fire'?rnd(.65,1.6):rnd(3.5,8))*lifeScale,age:0,size:rnd(.6,1.2)*size,grow:type==='fire'?2:3.2,alpha:type==='fire'?1.5:type==='dust'?.65:.9,shade:type==='cloud'?.46:type==='dust'?.24:.085,fire:type==='fire',turn:rnd(0,6.3)});}}
 const debrisMats=[dark,concrete,edge,mat('#9ca5a8',.25,.6)];
 function chunks(x,y,z,n,s=1){for(let i=0;i<Math.floor(n*(quality?1:.45));i++){if(debris.length>=360){scene.remove(debris.shift().mesh);}const m=new THREE.Mesh(boxGeo,pick(debrisMats));m.position.set(x+rnd(-2,2),y+rnd(0,2),z+rnd(-2,2));m.scale.set(rnd(.2,1)*s,rnd(.15,.55)*s,rnd(.3,1.5)*s);m.castShadow=false;scene.add(m);debris.push({mesh:m,v:new THREE.Vector3(rnd(-16,16)*s,rnd(12,28)*s,rnd(-16,16)*s),rot:new THREE.Vector3(rnd(-6,6),rnd(-6,6),rnd(-6,6)),life:rnd(4,7),age:0});}}
 function pressure(x,z,s){const m=new THREE.Mesh(new THREE.RingGeometry(.92,1,96),new THREE.MeshBasicMaterial({color:'#e6d9c4',transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.4,z);scene.add(m);rings.push({mesh:m,age:0,life:1.4,s});}
 const fireballGeo=new THREE.IcosahedronGeometry(1,4);
 const fireballTemplate=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{age:{value:0},fade:{value:1}},vertexShader:'uniform float age;varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normal;float w=sin(position.x*12.+age*6.)*sin(position.y*13.-age*8.)*sin(position.z*11.+age*4.);vec3 p=position*(1.+w*.11);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform float age;uniform float fade;varying vec3 vP;varying vec3 vN;void main(){float n=sin(vP.x*17.+age*4.)*sin(vP.y*14.-age*6.)*sin(vP.z*19.);float f=sin(vP.x*37.+age*7.)*sin(vP.y*31.-age*11.);float h=clamp(.55+n*.3+f*.15,0.,1.);vec3 c=mix(vec3(2.2,.14,.009),vec3(5.,3.1,.9),h);gl_FragColor=vec4(c,fade*.8);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 function fireball(x,z,s){const m=new THREE.Mesh(fireballGeo,fireballTemplate.clone());m.position.set(x,3,z);scene.add(m);fireballs.push({mesh:m,age:0,life:2.8,s});}
 function sparks(x,z,s){for(let i=0;i<(quality?100:45);i++){const a=rnd(0,Math.PI*2),v=rnd(18,60)*s;fire.add({x,y:rnd(1,5),z,vx:Math.cos(a)*v,vy:rnd(12,45)*s,vz:Math.sin(a)*v,life:rnd(1,3),age:0,size:rnd(.45,1.3),grow:-.6,alpha:2,shade:1,fire:true,spark:true,turn:0});}}
 function scorch(x,z,s){if(scorches.length>=30){const old=scorches.shift();scene.remove(old);old.geometry.dispose();old.material.dispose();}const m=new THREE.Mesh(new THREE.CircleGeometry(8*s,48),new THREE.MeshBasicMaterial({color:'#14181a',transparent:true,opacity:.6,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.18,z);scene.add(m);scorches.push(m);}
 function boom(x,z,s=1){roadDamage.impact(x,z,Math.max(25,s*28));reactNPC(x,z);s*=1.35;fireball(x,z,s);sparks(x,z,s);scorch(x,z,s);emit(x,1,z,55,9*s,'fire',s*2);emit(x,2,z,35,6*s,'smoke',s*1.6);emit(x,.5,z,20,5*s,'dust',s*5);chunks(x,2,z,25,Math.min(s,2));pressure(x,z,s);const l=new THREE.PointLight('#ff9d3e',130*s,70*s,1.5);l.position.set(x,6,z);scene.add(l);bursts.push({light:l,age:0,life:.75,intensity:l.intensity});flash=Math.max(flash,.22);shake=Math.max(shake,Math.min(s,3)*1.2);playSound('boom',s);}
 function nearest(x,z){return buildings.filter(b=>!b.down&&!b.fall).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];}

 function schedule(delay,fn){events.push({at:time+delay,fn});}
 const fragmentMaterials=[concrete,dark,windows[0],mat('#a17051',.4,.55)];
 const fragmentPools=fragmentMaterials.map(material=>{const mesh=new THREE.InstancedMesh(boxGeo,material,20000);mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);return{mesh,p:[],max:20000};});
 const fragmentDummy=new THREE.Object3D();
 function addFragment(type,p){const pool=fragmentPools[type];if(pool.p.length>=pool.max)pool.p.shift();pool.p.push(p);}
 function updateFragments(dt){for(const pool of fragmentPools){let changed=false;for(let i=0;i<pool.p.length;i++){const p=pool.p[i];if(p.rest)continue;changed=true;p.age+=dt;p.v.y-=22*dt;p.pos.addScaledVector(p.v,dt);p.rot.addScaledVector(p.spin,dt);const floor=Math.max(.2,Math.min(p.size.x,p.size.y,p.size.z)*.35);if(p.pos.y<floor){p.pos.y=floor;p.v.y=Math.abs(p.v.y)*.2;p.v.x*=Math.exp(-dt*7);p.v.z*=Math.exp(-dt*7);p.spin.multiplyScalar(Math.exp(-dt*6));}if(p.age>13){p.pos.y=floor;p.v.set(0,0,0);p.spin.set(0,0,0);p.rest=true;}fragmentDummy.position.copy(p.pos);fragmentDummy.rotation.set(p.rot.x,p.rot.y,p.rot.z);fragmentDummy.scale.copy(p.size);fragmentDummy.updateMatrix();pool.mesh.setMatrixAt(i,fragmentDummy.matrix);}pool.mesh.count=pool.p.length;if(changed)pool.mesh.instanceMatrix.needsUpdate=true;}}

 function shatter(b,origin,s,water=false){if(!b||b.down)return;const height=damage.height(b),centerZ=water?b.group.position.z:b.z;b.fall=null;b.down=true;b.group.visible=false;damage.detachRoof(b);
  const nx=clamp(Math.round(b.w/7),3,5),nz=clamp(Math.round(b.d/7),3,5),ny=clamp(Math.round(height/6),2,13);
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
   const px=b.x+(x+.5-nx/2)*b.w/nx,pz=centerZ+(z+.5-nz/2)*b.d/nz,py=2+(y+.5)*height/ny;
   const outer=x===0||x===nx-1||z===0||z===nz-1;if(!outer&&rand()>.35)continue;
   const localX=(px-b.x)/(b.w*.5),localZ=(pz-b.z)/(b.d*.5),dx=px-origin.x,dz=pz-origin.z,len=Math.max(1,Math.hypot(dx,dz)),force=rnd(22,50)*s;
   addFragment(outer?(b===copperBuilding?3:2):0,{pos:new THREE.Vector3(px,py,pz),v:water?new THREE.Vector3(localX*5,rnd(-4,8),rnd(27,44)):new THREE.Vector3(dx/len*force+localX*12+rnd(-9,9),rnd(14,37)*Math.min(s,1.5),dz/len*force+localZ*12+rnd(-9,9)),rot:new THREE.Vector3(),spin:new THREE.Vector3(rnd(-4,4),rnd(-4,4),rnd(-4,4)),size:new THREE.Vector3(b.w/nx*rnd(.5,.85),height/ny*rnd(.5,.8),b.d/nz*rnd(.4,.8)),age:0,life:rnd(13,19)});
  }
  for(let i=0;i<65;i++){const a=rnd(0,6.3),h=rnd(1,height);addFragment(i%3===0?0:1,{pos:new THREE.Vector3(b.x+rnd(-b.w/2,b.w/2),h,centerZ+rnd(-b.d/2,b.d/2)),v:water?new THREE.Vector3(rnd(-8,8),rnd(0,12),rnd(30,55)):new THREE.Vector3(Math.cos(a)*rnd(20,65)*s,rnd(9,40),Math.sin(a)*rnd(20,65)*s),rot:new THREE.Vector3(),spin:new THREE.Vector3(rnd(-8,8),rnd(-8,8),rnd(-8,8)),size:new THREE.Vector3(rnd(.3,1.5),rnd(.25,.7),rnd(.5,2)),age:0,life:rnd(9,14)});}
  emit(b.x,4,centerZ,20,8,water?'cloud':'dust',4);emit(b.x,height*.6,centerZ,12,6,water?'cloud':'dust',2);
 }

 const damage=createBuildingDamage({renderer,scene,buildings,targets,boxGeometry:boxGeo,concrete,dark,emit,addFragment,copperBuilding,onCollapse:shatter,onImpact:(x,y,z,kind)=>{emit(x,y,z,kind==='lightning'?4:12,3,'fire',1);shake=Math.max(shake,.45);reactNPC(x,z);}});
 const swept=[];
 const disasters=createNaturalDisasters({scene,buildings,damage,emit,flash:value=>{flash=Math.max(flash,value);},thunder:s=>playSound('rumble',s),sweep:(b,s)=>{if(b.sweeping||b.down)return;b.sweeping=true;swept.push({b,s,age:0,origin:b.group.position.clone()});reactNPC(b.x,b.z);}});
 function updateSwept(dt){for(let i=swept.length-1;i>=0;i--){const q=swept[i],b=q.b;q.age+=dt;const t=Math.min(1,q.age/1.8);b.group.position.z=q.origin.z+30*t*t;b.group.position.y=q.origin.y-4*t;b.group.rotation.x=t*.9;
  if(b.damage){b.damage.roof.visible=false;b.damage.plane.constant=damage.height(b)+.3-4*t;}
  if(t>=1){shatter(b,{x:b.x,z:b.z-50},q.s*.55,true);b.sweeping=false;swept.splice(i,1);}
 }}

 const nuclearCloud=createNuclearCloud(scene);
 let nuclearFlash=null;
 function nuclearVFX(x,z,s){
  const coverage=nuclearCoverage(buildings,x,z);
  reactNPC(x,z);playNuclearSound(s);scorch(x,z,18);flash=0;shake=7;
  const center=new THREE.Vector3(x,4,z).project(camera);nuclearFlash={age:0,x:clamp((center.x*.5+.5)*100,0,100),y:clamp((-center.y*.5+.5)*100,0,100)};
  nuclearCloud.start(x,z,coverage.radius,s);
  for(let i=1;i<=8;i++)schedule(NUCLEAR_TIMING.shockStart+(coverage.duration-NUCLEAR_TIMING.shockStart)*i/8,()=>roadDamage.impact(x,z,coverage.radius*i/8));
  emit(x,8,z,80,50,'fire',5,2.5);emit(x,2,z,75,30,'dust',25,2);
  for(let i=0;i<7;i++)schedule(NUCLEAR_TIMING.cloudStart+i*.12,()=>{emit(x,25+i*30,z,12,26,'cloud',.8,.2);});
  for(const {building,delay} of coverage.hits)schedule(delay,()=>shatter(building,{x,z},1.6));
  $('viewport').dataset.nuclearTargets=String(coverage.hits.length);$('viewport').dataset.nuclearRadius=coverage.radius.toFixed(1);
  toast('도시 전체 · 대형 충격파');
 }
 function dropScene(x,z,s){
  const visual=createFallingBomb(scene),g=visual.group;
  const from=intro.played?new THREE.Vector3(x+24,310,z-18):npc.g.position.clone().add(new THREE.Vector3(-8,45,-12));
  g.position.copy(from);visual.update(0,camera,innerHeight);projectiles.push({g,visual,x,z,s,from,age:0,life:3.2});
  toast('폭탄 낙하 중');return {position:()=>g.position.clone()};
 }
 function missileScene(x,z,s,target,areaTargets=null){
  const g=new THREE.Group(),body=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,6.2,12),mat('#a3a9a6',.3,.65));body.userData.ownGeometry=true;body.userData.ownMaterial=true;g.add(body);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.55,2,12),dark);nose.position.y=4.1;nose.userData.ownGeometry=true;g.add(nose);
  for(let i=0;i<4;i++){const fin=box(g,.1,1.8,2.8,0,-2.4,0,dark);fin.rotation.y=i*Math.PI/2;}
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.75,4,10),new THREE.MeshBasicMaterial({color:'#ffad52',toneMapped:false}));flame.position.y=-5;flame.rotation.z=Math.PI;flame.userData.ownGeometry=true;flame.userData.ownMaterial=true;g.add(flame);
  const end=new THREE.Vector3(x,target?damage.height(target)*.8:2,z),from=areaTargets?end.clone().add(new THREE.Vector3(-180,240,-140)):intro.played?end.clone().add(new THREE.Vector3(-75,65,-100)):npc.g.position.clone().add(new THREE.Vector3(-8,45,-12));g.position.copy(from);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(from).normalize());scene.add(g);
  projectiles.push({kind:'missile',g,x,z,s,from,end,target,areaTargets,audible:!areaTargets||bombardmentMissiles%4===0,age:0,life:areaTargets?BOMBARDMENT_MISSILE_LIFE:2.4,trail:0});return {position:()=>g.position.clone()};
 }
 function disposeProjectile(p){p.voice?.stop();if(p.visual){p.visual.dispose();return;}scene.remove(p.g);p.g.traverse(o=>{if(o.userData.ownGeometry)o.geometry.dispose();if(o.userData.ownMaterial)o.material.dispose();});}
 const jetMat=mat('#a5adb0',.4,.65), glassMat=mat('#1e4d63',.22,.7);
 function wing(g,points,material){const sh=new THREE.Shape();sh.moveTo(...points[0]);for(const p of points.slice(1))sh.lineTo(...p);sh.closePath();const geo=new THREE.ExtrudeGeometry(sh,{depth:.17,bevelEnabled:false});const m=new THREE.Mesh(geo,material);m.rotation.x=Math.PI/2;g.add(m);m.userData.ownGeometry=true;return m;}
 function flying(kind,x,z,power,target,formation=null){const g=new THREE.Group();let rotor=null;
  if(kind==='jet'){const body=new THREE.Mesh(new THREE.ConeGeometry(1.3,14,12),jetMat);body.rotation.x=-Math.PI/2;g.add(body);body.userData.ownGeometry=true;wing(g,[[0,-5],[-10,3],[-8,4],[0,1],[8,4],[10,3]],jetMat);box(g,1.5,1,4,0,.65,-1,glassMat);wing(g,[[0,4],[-4,7],[4,7]],jetMat);box(g,.18,2.3,2.3,0,1,4,jetMat);g.position.set(x-140,92,z-80);g.rotation.y=-Math.PI/2-.35;}
  else{const body=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),dark);body.scale.set(2.2,2,4.5);g.add(body);body.userData.ownGeometry=true;box(g,3.5,1.4,2.6,0,.6,-2.4,glassMat);box(g,.7,.75,8,0,.2,6,dark);rotor=new THREE.Group();rotor.position.y=2.8;g.add(rotor);box(rotor,17,.13,.5,0,0,0,dark);box(rotor,.5,.13,17,0,0,0,dark);for(const q of [-2.2,2.2]){box(g,.16,.16,8,q,-2.6,0,edge);box(g,.17,1.2,.17,q,-2,1,edge);box(g,.17,1.2,.17,q,-2,-1,edge);}box(g,.17,2.5,2,0,1.3,9,dark);g.position.set(x-100,65,z-65);}
  const introFrom=formation||intro.played?null:npc.g.position.clone().add(new THREE.Vector3(-8,45,-12));if(introFrom)g.position.copy(introFrom);if(formation){const p=fleetPosition(formation,0);g.position.set(p.x,p.y,p.z);g.rotation.y=-Math.PI/2;g.scale.setScalar(2.1);}scene.add(g);aircraft.push({g,kind,x,z,formation,age:0,life:formation?.life??(kind==='jet'?6.5:10),rotor,introFrom});
  const count=formation?0:kind==='jet'?5:6;
  for(let i=0;i<count;i++)schedule((kind==='jet'?2.1:3)+i*(kind==='jet'?.42:.6),()=>{const b=target&&!target.down?target:nearest(x,z);const px=b?b.x+rnd(-b.w*.3,b.w*.3):x+rnd(-14,14),pz=b?b.z+rnd(-b.d*.3,b.d*.3):z+rnd(-10,10);boom(px,pz,power*.35);if(b&&Math.hypot(b.x-x,b.z-z)<65)damage.hit(b,kind,power,px,pz);});
  return {position:()=>g.position.clone()};
 }

 const barrageBombMaterial=new THREE.MeshBasicMaterial({color:'#ffd198',toneMapped:false});
 function launchFleetBomb(b,power){
  if(b.target.down||b.target.sweeping)return;
  const a=fleetPosition(b.plane,b.delay),from=new THREE.Vector3(a.x,a.y,a.z),end=new THREE.Vector3(b.x,damage.height(b.target)*.85,b.z);
  const g=new THREE.Mesh(sphereGeo,barrageBombMaterial);g.position.copy(from);g.scale.set(1.3,4,1.3);scene.add(g);
  projectiles.push({kind:'fleetBomb',g,from,end,x:b.x,z:b.z,s:power,target:b.target,age:0,life:b.life});
  bombardmentBombs++;
 }
 function barrageImpact(x,z,power){
  roadDamage.impact(x,z,24);fireball(x,z,power*.65);emit(x,3,z,12,7*power,'fire',power);emit(x,4,z,9,5*power,'smoke',power*.5);
  shake=Math.max(shake,.35);if(time-lastBarrageSound>.1){lastBarrageSound=time;playSound('boom',power*.35);}
 }
 function syncBombardment(){
  const active=time<bombardmentUntil,phase=active?(time<bombardmentMissileAt?'fleet':'missiles'):'idle';
  $('bombardment').disabled=active;$('bombardment').setAttribute('aria-busy',String(active));
  $('bombardmentLabel').textContent=active?(phase==='fleet'?'편대 폭격':'미사일 폭격')+' · '+Math.ceil((phase==='fleet'?bombardmentMissileAt:bombardmentUntil)-time)+'s':'전체 폭격';
  $('viewport').dataset.bombardmentActive=String(active);$('viewport').dataset.bombardmentPhase=phase;
  $('viewport').dataset.bombardmentMissiles=String(bombardmentMissiles);$('viewport').dataset.bombardmentBombs=String(bombardmentBombs);
  $('viewport').dataset.fleetGroups=['left','center','right'].map(g=>aircraft.filter(a=>a.formation?.group===g).length).join(',');
 }
 function startBombardment(){
  if(!$('welcome').hidden||intro.active||characterPlay.active||facePhoto.open||time<bombardmentUntil)return;
  const plan=createBombardmentPlan(buildings);if(!plan.flights.length){toast('도시를 복원하면 다시 폭격할 수 있어요');return;}
  stopCityFire();document.body.classList.add('has-played');takes++;$('takes').textContent=String(takes).padStart(2,'0');
  const power=strength;bombardmentUntil=time+plan.duration;bombardmentMissileAt=time+plan.missileStart;bombardmentMissiles=bombardmentBombs=0;
  const fleet=plan.flights.map(f=>flying('jet',0,0,power,null,f));
  for(const m of plan.missiles)schedule(m.delay,()=>{missileScene(m.x,m.z,power,m.target,m.targets);bombardmentMissiles++;});
  for(const b of plan.bombs)schedule(b.delay,()=>launchFleetBomb(b,power));
  const target=new THREE.Vector3(0,0,140),distance=Math.max(1450,Math.min(3250,1500/camera.aspect));
  const exit=target.clone().add(new THREE.Vector3(.08,.95,.6).normalize().multiplyScalar(distance));
  cameraTween=null;controls.autoRotate=false;$('auto').setAttribute('aria-pressed','false');
  if(!intro.played)intro.start(fleet[0].position,exit,target);else moveCamera(exit,target,'bombardment');
  syncBombardment();toast('편대 전역 폭격 → 미사일 전역 폭격');
 }

 let audio,nuclearAudio;
 function playNuclearSound(s){if(!soundOn)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();nuclearAudio??=createNuclearAudio(audio);nuclearAudio.play(s);}catch{}}
 function playSound(type,s=1){if(!soundOn)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const duration=type==='rumble'?2.5:1.4;const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate);const a=buffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,2);const src=audio.createBufferSource();src.buffer=buffer;const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=type==='rumble'?140:650;const gain=audio.createGain();gain.gain.value=.22*Math.min(s,1.5)*(time<bombardmentUntil?.35:1);src.connect(f).connect(gain).connect(audio.destination);src.start();src.onended=()=>{src.disconnect();f.disconnect();gain.disconnect();};const osc=audio.createOscillator(),og=audio.createGain();osc.frequency.setValueAtTime(70,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(25,audio.currentTime+.5);og.gain.setValueAtTime(time<bombardmentUntil?.025:.12,audio.currentTime);og.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.7);osc.connect(og).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.75);osc.onended=()=>{osc.disconnect();og.disconnect();};}catch{}}
 const descriptions={burst:['미사일','한 발씩 날아와 건물을 조금씩 파손'],wave:['핵폭발','도시 전체 충격파 · 초대형 버섯구름'],flyby:['비행기','엔진음과 함께 차례로 무너지는 층'],heli:['헬기','로터 소리 · 연속 타격 · 점진적 파손'],disaster:['자연재해','거대한 쓰나미가 천천히 도시를 쓸어가는 장면'],fire:['화염방사','건물을 꾹 누르는 동안 분사 · 떼면 멈춤']};
 function selectEffect(name){stopCityFire();effect=name;document.querySelector('.direct-hint').textContent=name==='fire'?'건물을 꾹 눌러 화염방사':'건물을 누르면 바로 시작';for(const b of document.querySelectorAll('[data-effect]')){const yes=b.dataset.effect===name;b.classList.toggle('active',yes);b.setAttribute('aria-pressed',yes);}[$('effectName').textContent,$('effectDescription').textContent]=descriptions[name];}
 function trigger(){if(effect==='fire')return;if(!$('welcome').hidden||intro.active||time-lastTrigger<.35)return;if(effect==='disaster'&&disasters.active){toast('쓰나미가 지나가는 중이에요');return;}document.body.classList.add('has-played');lastTrigger=time;takes++;$('takes').textContent=String(takes).padStart(2,'0');const{x,z}=marker.position,target=chosen&&!chosen.down&&!chosen.sweeping?chosen:null;let threat;
  if(effect==='burst')threat=missileScene(x,z,strength,target);
  if(effect==='wave')threat=dropScene(x,z,strength);
  if(effect==='flyby')threat=flying('jet',x,z,strength,target);if(effect==='heli')threat=flying('heli',x,z,strength,target);
  if(effect==='disaster')threat=disasters.start(0,0,strength,target);
  let exit=camera.position.clone(),exitTarget=controls.target.clone();
  if(effect==='wave'){const distance=Math.max(1450,Math.min(2100,1350/Math.sqrt(camera.aspect)));exitTarget.set(x*.35,340,z*.35);exit.copy(exitTarget).add(new THREE.Vector3(.35,.5,.8).normalize().multiplyScalar(distance));}
  if(effect==='disaster'){exit.set(mobile?350:450,mobile?510:380,mobile?720:590);exitTarget.set(0,45,0);}
  cameraTween=null;
  if(threat&&!intro.played)intro.start(threat.position,exit,exitTarget);
  else if(effect==='wave'||effect==='disaster')cameraTween={from:camera.position.clone(),to:exit,targetFrom:controls.target.clone(),targetTo:exitTarget,t:0};
  $('trigger').classList.remove('pulse');void $('trigger').offsetWidth;$('trigger').classList.add('pulse');
 }

 function disposeAircraft(a){a.voice?.stop();scene.remove(a.g);a.g.traverse(o=>{if(o.userData.ownGeometry)o.geometry.dispose();});}
 function reset(){bombardmentUntil=bombardmentMissileAt=0;bombardmentMissiles=bombardmentBombs=0;nuclearAudio?.stop();roadDamage.reset();lastWaveCrest=null;stopCityFire();cityFire.reset();nuclearCloud.reset();nuclearFlash=null;$('flash').style.clipPath='';$('viewport').dataset.nuclearTargets='0';intro.reset();cameraTween=null;disasters.reset();damage.reset();swept.length=0;resetNPC();document.body.classList.remove('has-played');for(const f of fireballs){scene.remove(f.mesh);f.mesh.material.dispose();}fireballs.length=0;for(const m of scorches){scene.remove(m);m.geometry.dispose();m.material.dispose();}scorches.length=0;for(const p of fragmentPools){p.p=[];p.mesh.count=0;}events.length=0;projectiles.forEach(disposeProjectile);projectiles.length=0;smoke.clear();fire.clear();for(const d of debris)scene.remove(d.mesh);debris.length=0;for(const r of rings){scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();}rings.length=0;for(const b of bursts)scene.remove(b.light);bursts.length=0;aircraft.forEach(disposeAircraft);aircraft.length=0;for(const b of buildings){b.group.position.set(b.x,.3,b.z);b.group.rotation.set(0,0,0);b.group.scale.set(1,b.baseScale||1,1);b.group.visible=true;b.down=false;b.fall=null;b.sweeping=false;}shake=flash=0;lastTrigger=-10;syncBombardment();toast('도시를 복원했어요');}
 const cityFire=createCityFire({scene,camera,damage,pixelHeight:()=>innerHeight*renderer.getPixelRatio()});
 let flamePointer=null,flameKeyboard=false;
 const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();let down=null;
 function stopCityFire(){
  cityFire.stop();const id=flamePointer;flamePointer=null;flameKeyboard=false;
  if(id!==null&&renderer.domElement.hasPointerCapture(id))renderer.domElement.releasePointerCapture(id);
  if(!characterPlay.active&&!intro.active)controls.enabled=true;
  $('viewport').dataset.flameHeld='false';
 }
 function aimFire(e){
  const rect=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);
  const hit=ray.intersectObjects(targets).find(h=>{const b=h.object.userData.building;return b&&!b.down&&!b.sweeping&&h.point.y<=damage.height(b)+.9;});
  if(hit){chosen=hit.object.userData.building;marker.position.set(chosen.x,.7,chosen.z);cityFire.aim(chosen,hit.point);document.body.classList.add('has-played');}
  else cityFire.stop();
 }
 renderer.domElement.addEventListener('pointerdown',e=>{
  if(effect!=='fire'||characterPlay.active||intro.active||!$('welcome').hidden||facePhoto.open)return;
  e.preventDefault();e.stopImmediatePropagation();if(e.button!==0||!e.isPrimary){stopCityFire();return;}
  down=null;flamePointer=e.pointerId;cameraTween=null;controls.enabled=false;renderer.domElement.setPointerCapture(e.pointerId);aimFire(e);
 },{capture:true});
 renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==flamePointer)return;e.preventDefault();e.stopImmediatePropagation();aimFire(e);},{capture:true});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(event,e=>{if(e.pointerId!==flamePointer)return;e.stopImmediatePropagation();stopCityFire();},{capture:true});
 addEventListener('blur',stopCityFire);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCityFire();});
 document.addEventListener('keyup',e=>{if(e.code==='Space'&&flameKeyboard)stopCityFire();});
 renderer.domElement.addEventListener('pointerdown',e=>{if(characterPlay.active||intro.active){down=null;return;}down={x:e.clientX,y:e.clientY,t:performance.now()};cameraTween=null;});
 renderer.domElement.addEventListener('pointerup',e=>{if(characterPlay.active||intro.active){down=null;return;}if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7||performance.now()-down.t>500)return;mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(targets).find(h=>{const b=h.object.userData.building;return !b||(!b.down&&!b.sweeping&&h.point.y<=damage.height(b)+.9);});if(hit){chosen=hit.object.userData.building||null;marker.position.set(chosen?chosen.x:clamp(hit.point.x,-CITY_MAP.halfWidth,CITY_MAP.halfWidth),.7,chosen?chosen.z:clamp(hit.point.z,-CITY_MAP.halfDepth,CITY_MAP.halfDepth));marker.scale.setScalar(chosen?Math.max(chosen.w,chosen.d)/9:1);trigger();}down=null;});
 for(const b of document.querySelectorAll('[data-effect]'))b.onclick=()=>selectEffect(b.dataset.effect);
 $('trigger').onclick=trigger;$('reset').onclick=reset;$('bombardment').onclick=startBombardment;
 $('panelToggle').onclick=()=>{const panel=document.querySelector('.right-panel');const open=panel.classList.toggle('expanded');$('panelToggle').setAttribute('aria-expanded',open);};
 $('scale').oninput=e=>{strength=Number(e.target.value);$('scaleValue').textContent=strength.toFixed(1)+'×';};
 function lighting(t){const night=clamp((t-.48)/.52,0,1),day=clamp(1-t/.5,0,1);sun.intensity=lerp(3.3,.12,night);sun.color.set(day>.65?'#fff1d4':'#ffc48b');sun.position.y=lerp(230,38,clamp(t/.55,0,1));hemi.intensity=lerp(.95,.3,night);hemi.color.set('#bddce6');const top=new THREE.Color('#6b8f9f').lerp(new THREE.Color('#091320'),night),bottom=new THREE.Color('#91a4b0').lerp(new THREE.Color('#263547'),night);sky.material.uniforms.top.value.copy(top);sky.material.uniforms.bottom.value.copy(bottom);scene.fog.color.copy(bottom);scene.background.copy(bottom);for(const m of windows)m.emissiveIntensity=lerp(.035,.62,night);damage.syncLighting();lampmat.emissiveIntensity=lerp(.4,4,night);scene.environmentIntensity=lerp(.65,.12,night);renderer.toneMappingExposure=lerp(1.02,1.28,night);$('timeValue').textContent=t<.18?'DAYLIGHT':t<.6?'GOLDEN HOUR':'BLUE NIGHT';}
 $('time').oninput=e=>lighting(Number(e.target.value));lighting(.26);
 $('slow').onclick=()=>{slow=!slow;$('slow').setAttribute('aria-pressed',slow);toast(slow?'시간을 4배 느리게 재생해요':'기본 속도로 돌아왔어요');};
 $('auto').onclick=()=>{controls.autoRotate=!controls.autoRotate;$('auto').setAttribute('aria-pressed',controls.autoRotate);};
 $('sound').onclick=()=>{soundOn=!soundOn;$('sound').setAttribute('aria-pressed',soundOn);$('sound').textContent=soundOn?'소리 켜짐':'소리 꺼짐';if(!soundOn)nuclearAudio?.stop();if(!soundOn)for(const a of [...aircraft,...projectiles]){a.voice?.stop();a.voice=null;}if(soundOn){audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();toast('효과음을 켰어요');}};
 function cinema(yes){document.body.classList.toggle('cinema',yes);$('returnUI').hidden=!yes;if(characterPlay.active)characterPlay.resize();}
 $('clean').onclick=()=>cinema(true);$('returnUI').onclick=()=>cinema(false);
 const views={orbit:[[focus.x+openingOffset.x,focus.y+openingOffset.y,focus.z+openingOffset.z],[focus.x,focus.y,focus.z]],street:[[210,9,10],[-150,24,0]],aerial:[[0,560,95],[0,0,0]]};
 function moveCamera(to,target,name,follow=false){
  stopCityFire();intro.finish();controls.autoRotate=false;$('auto').setAttribute('aria-pressed','false');
  cameraTween={from:camera.position.clone(),to,targetFrom:controls.target.clone(),targetTo:target,t:0,follow,offset:to.clone().sub(target)};
  for(const o of document.querySelectorAll('[data-view]'))o.setAttribute('aria-pressed',String(o.dataset.view===name));
  $('viewport').dataset.cameraView=name;
 }
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{const v=views[b.dataset.view];moveCamera(new THREE.Vector3(...v[0]),new THREE.Vector3(...v[1]),b.dataset.view);};
 $('homeView').onclick=()=>{moveCamera(focus.clone().add(openingOffset),focus.clone(),'orbit');toast('오렌지타워 · 기본 화면');};
 $('findCharacter').onclick=()=>{
  if(!npc.enabled){npc.enabled=true;npc.g.visible=true;$('npcToggle').setAttribute('aria-pressed','true');$('npcToggle').textContent='캐릭터 켜짐';}
  const target=npc.g.position.clone().add(new THREE.Vector3(0,8,0)),offset=new THREE.Vector3(20,13,52).multiplyScalar(Math.max(1,.8/camera.aspect));
  moveCamera(target.clone().add(offset),target,'character',true);toast('캐릭터 위치로 이동했어요');
 };
 $('quality').onclick=()=>{quality=!quality;renderer.setPixelRatio(quality?Math.min(devicePixelRatio,mobile?1.25:1.6):1);sun.castShadow=quality;renderer.shadowMap.needsUpdate=true;bloom.enabled=quality;$('quality').textContent=quality?'화질 · 높음':'화질 · 가볍게';$('qualityLabel').textContent=quality?'HIGH':'LITE';resize();};
 $('capture').onclick=()=>{composer.render();const link=document.createElement('a');link.download='CITYFRAME-'+Date.now()+'.png';link.href=renderer.domElement.toDataURL('image/png');link.click();toast('현재 장면을 PNG로 저장했어요');};
 document.addEventListener('keydown',e=>{if(facePhoto.open||!$('welcome').hidden)return;if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(intro.active){if(e.key==='Escape')intro.finish();return;}if(e.key==='Escape'&&document.body.classList.contains('cinema')){cinema(false);return;}if(characterPlay.active){characterPlay.key(e);return;}if(e.code==='Space'){e.preventDefault();if(effect==='fire'){if(!flameKeyboard){const b=chosen&&!chosen.down?chosen:nearest(marker.position.x,marker.position.z);if(b){flameKeyboard=true;controls.enabled=false;cityFire.aim(b,new THREE.Vector3(b.x,damage.height(b)*.5,b.z+b.d*.51));}}}else trigger();}if(e.key.toLowerCase()==='r')reset();if(e.key==='Escape')cinema(false);if(/[1-6]/.test(e.key)&&e.key.length===1)selectEffect(Object.keys(descriptions)[Number(e.key)-1]);});
 function resize(){if(characterPlay.active)characterPlay.resize();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);for(const p of [smoke,fire])p.material.uniforms.px.value=innerHeight*renderer.getPixelRatio()*.9;}
 addEventListener('resize',resize);let last=performance.now(),frame=0,shakeOffset=new THREE.Vector3();
 document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden&&audio?.state==='running')audio.suspend();else if(!document.hidden&&soundOn)audio?.resume();});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error').hidden=false;});
 function animate(now){requestAnimationFrame(animate);if(document.hidden){last=now;return;}let realDt=clamp((now-last)/1000,0,.045);last=now;if(facePhoto.open){composer.render();frame++;return;}if(characterPlay.active){characterPlay.update(realDt);composer.render();frame++;return;}const dt=realDt*(intro.active?intro.worldSpeed:(slow?.25:1));time+=dt;
  camera.position.sub(shakeOffset);shakeOffset.set(0,0,0);
  if(cameraTween){const c=cameraTween;if(c.follow){c.targetTo.copy(npc.g.position).add(new THREE.Vector3(0,8,0));c.to.copy(c.targetTo).add(c.offset);}c.t=Math.min(c.t+realDt,1);const p=c.t*c.t*(3-2*c.t);camera.position.lerpVectors(c.from,c.to,p);controls.target.lerpVectors(c.targetFrom,c.targetTo,p);if(c.t===1)cameraTween=null;}if(!intro.active)controls.update(realDt);
  for(let i=events.length-1;i>=0;i--)if(time>=events[i].at){const e=events.splice(i,1)[0];e.fn();}
  animateNPC(dt);cityFire.update(dt);nuclearCloud.update(dt);scene.fog.density=lerp(scene.fog.density,nuclearCloud.active?.00004:.00018,1-Math.exp(-realDt*2));$('viewport').dataset.flameHeld=String(cityFire.holding);$('viewport').dataset.burningBuildings=String(cityFire.burning);$('viewport').dataset.nuclearActive=String(nuclearCloud.active);$('viewport').dataset.nuclearClouds=String(nuclearCloud.count);$('viewport').dataset.incomingNuclear=String(projectiles.filter(p=>!p.kind).length);$('viewport').dataset.buildingCount=String(buildings.length);damage.update(dt);disasters.update(dt);if(disasters.crest!==null){roadDamage.wave(lastWaveCrest,disasters.crest);lastWaveCrest=disasters.crest;}else lastWaveCrest=null;updateSwept(dt);updateFragments(dt);for(let i=fireballs.length-1;i>=0;i--){const f=fireballs[i];f.age+=dt;const t=f.age/f.life;f.mesh.scale.setScalar((2+Math.sin(Math.min(t*1.8,1)*Math.PI*.5)*5)*f.s);f.mesh.position.y=3+t*7*f.s;f.mesh.material.uniforms.age.value=f.age;f.mesh.material.uniforms.fade.value=Math.max(0,1-t*t);if(t>=1){scene.remove(f.mesh);f.mesh.material.dispose();fireballs.splice(i,1);}}
  for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i];p.age+=dt;const t=clamp(p.age/p.life,0,1);if(soundOn&&p.kind!=='fleetBomb'&&p.audible!==false){try{audio??=new (window.AudioContext||window.webkitAudioContext)();p.voice??=createProjectileVoice(audio,p.kind==='missile'?'missile':'nuclear');p.voice.update(p.age,p.life,p.areaTargets ? .2 : 1);}catch{}}
   if(p.kind==='missile'){
    p.g.position.lerpVectors(p.from,p.end,t*t);if(p.areaTargets)p.g.scale.setScalar(clamp(camera.position.distanceTo(p.g.position)*Math.tan(camera.fov*Math.PI/360)*2/innerHeight*2.5,1,12));p.trail+=dt;if(p.trail>.045){p.trail=0;emit(p.g.position.x,p.g.position.y,p.g.position.z,2,p.areaTargets?3:1.6,'smoke',.2,.45);}
    if(t>=1){disposeProjectile(p);projectiles.splice(i,1);if(p.areaTargets){barrageImpact(p.x,p.z,p.s);for(const b of p.areaTargets)damage.hit(b,'missile',p.s,p.x,p.z);}else{boom(p.x,p.z,p.s*.5);damage.hit(p.target,'missile',p.s,p.x,p.z);}}
   }else if(p.kind==='fleetBomb'){
    p.g.position.set(lerp(p.from.x,p.end.x,t),lerp(p.from.y,p.end.y,t*t),lerp(p.from.z,p.end.z,t));
    if(t>=1){disposeProjectile(p);projectiles.splice(i,1);barrageImpact(p.x,p.z,p.s*.65);damage.hit(p.target,'jet',p.s,p.x,p.z);}
   }else{p.g.position.lerpVectors(p.from,new THREE.Vector3(p.x,1,p.z),t*t);p.g.rotation.z=.05*Math.sin(t*10);p.g.rotation.y+=dt*.7;p.visual.update(dt,camera,innerHeight);if(t>=1){disposeProjectile(p);projectiles.splice(i,1);nuclearVFX(p.x,p.z,p.s);}}
  }
  for(let i=bursts.length-1;i>=0;i--){const b=bursts[i];b.age+=dt;b.light.intensity=b.intensity*Math.pow(Math.max(0,1-b.age/b.life),2);if(b.age>b.life){scene.remove(b.light);bursts.splice(i,1);}}
  for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.age+=dt;const p=r.age/r.life;r.mesh.scale.setScalar(1+p*55*r.s);r.mesh.material.opacity=(1-p)*.35;if(p>=1){scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();rings.splice(i,1);}}
  for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.age+=dt;d.v.y-=28*dt;d.mesh.position.addScaledVector(d.v,dt);d.mesh.rotation.x+=d.rot.x*dt;d.mesh.rotation.y+=d.rot.y*dt;d.mesh.rotation.z+=d.rot.z*dt;const floor=d.heavy?Math.max(.4,d.mesh.scale.y*.3):.3;if(d.mesh.position.y<floor){d.mesh.position.y=floor;d.v.y=Math.abs(d.v.y)*.24;d.v.x*=.75;d.v.z*=.75;d.rot.multiplyScalar(.7);}if(d.age>d.life-1)d.mesh.scale.multiplyScalar(Math.exp(-dt*2.7));if(d.age>d.life){scene.remove(d.mesh);debris.splice(i,1);}}
  for(let i=aircraft.length-1;i>=0;i--){const a=aircraft[i];a.age+=dt;const t=a.age;if(soundOn&&(!a.formation||a.formation.sonic)){try{audio??=new (window.AudioContext||window.webkitAudioContext)();a.voice??=createAircraftVoice(audio,a.kind);a.voice.update(t,a.life,a.formation ? .28 : 1);}catch{}}if(a.formation){const p=fleetPosition(a.formation,t);a.g.position.set(p.x,p.y,p.z);a.g.scale.setScalar(clamp(camera.position.distanceTo(a.g.position)*Math.tan(camera.fov*Math.PI/360)*2/innerHeight*.8,2.1,3.8));}else if(a.kind==='jet'){a.g.position.set(a.x-140+t*52,92+Math.sin(t)*2,a.z-80+t*25);a.g.rotation.z=Math.sin(t*.7)*.12;}else{const p=Math.min(t/3,1);a.g.position.set(lerp(a.x-100,a.x-12,p)+Math.sin(t)*3,65+Math.sin(t*1.7)*1.2,a.z-45+Math.sin(t*.7)*5);a.g.rotation.z=Math.sin(t)*.03;a.rotor.rotation.y+=dt*48;if(t>7)a.g.position.x+=(t-7)**2*16;}if(a.introFrom&&t<1.7)a.g.position.lerpVectors(a.introFrom,a.g.position,Math.min(1,t/1.7));if(t>a.life){disposeAircraft(a);aircraft.splice(i,1);}}
  smoke.update(dt);fire.update(dt);for(const c of traffic){c.g.position.x+=dt*c.speed*c.dir;if(c.g.position.x>CITY_MAP.halfWidth)c.g.position.x=-CITY_MAP.halfWidth;if(c.g.position.x< -CITY_MAP.halfWidth)c.g.position.x=CITY_MAP.halfWidth;}

  intro.update(realDt);ring.rotation.z=time*.15;markmat.opacity=.55+Math.sin(time*2)*.18;
  if(shake>.01){shake*=Math.exp(-dt*2.5);shakeOffset.set(Math.sin(now*.063)*shake*.35,Math.sin(now*.079)*shake*.22,Math.cos(now*.071)*shake*.24);camera.position.add(shakeOffset);}flash*=Math.exp(-realDt*3.2);if(nuclearFlash){nuclearFlash.age+=realDt;const f=nuclearFlashEnvelope(nuclearFlash.age);$('flash').style.clipPath=`circle(${f.radius*150}vmax at ${nuclearFlash.x}% ${nuclearFlash.y}%)`;$('flash').style.opacity=f.opacity.toFixed(3);if(!f.active){nuclearFlash=null;$('flash').style.clipPath='';}}else $('flash').style.opacity=flash.toFixed(3);
  if(frame%15===0){syncBombardment();$('viewport').dataset.incomingMissiles=String(projectiles.filter(p=>p.kind==='missile').length);$('viewport').dataset.fallingFleetBombs=String(projectiles.filter(p=>p.kind==='fleetBomb').length);$('viewport').dataset.roadDamage=String(roadDamage.count);$('viewport').dataset.drawCalls=String(renderer.info.render.calls);$('clock').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(Math.floor(time%60)).padStart(2,'0');$('viewport').dataset.activeParticles=String(smoke.p.length+fire.p.length);$('viewport').dataset.collapsed=String(buildings.filter(b=>b.down).length);$('viewport').dataset.fragments=String(fragmentPools.reduce((n,p)=>n+p.p.length,0));
   $('viewport').dataset.damaged=String(buildings.filter(b=>b.damage&&!b.down).length);
   $('viewport').dataset.damageHits=String(buildings.reduce((n,b)=>n+(b.damage?.hits||0),0));
   $('viewport').dataset.selectedHeight=chosen?damage.height(chosen).toFixed(2):'';
   $('viewport').dataset.selectedRemaining=chosen?.damage?.remaining.toFixed(3)||'1';
   $('viewport').dataset.aircraftVoices=String(aircraft.filter(a=>a.voice).length);$('viewport').dataset.projectileVoices=String(projectiles.filter(p=>p.voice).length);$('viewport').dataset.nuclearVoices=String(nuclearAudio?.count||0);$('viewport').dataset.cameraTarget=controls.target.toArray().map(n=>n.toFixed(1)).join(',');
   $('viewport').dataset.storm=String(disasters.active);$('viewport').dataset.lightning=String(disasters.lightningCount);
   $('viewport').dataset.swept=String(disasters.sweptCount);$('viewport').dataset.waveCrest=String(disasters.crest??'');
   $('viewport').dataset.sweeping=String(swept.length);}
  composer.render();if(frame===1){$('loading').style.opacity='0';setTimeout(()=>$('loading').hidden=true,600);$('viewport').dataset.ready='true';}frame++;
 }
 requestAnimationFrame(animate);
}
