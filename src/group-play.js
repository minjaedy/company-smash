import * as THREE from 'three';
import {createToyCharacter} from './toy-character.js';
import {createCharacterPlay} from './character-play.js';
import {fitCharacterCamera} from './character-framing.js';
export function groupSlots(count,mobile=false){
 if(!mobile)return Array.from({length:count},(_,i)=>({x:(i-(count-1)/2)*6.5,z:0}));
 const rows=count>3?2:1,back=rows===2?Math.ceil(count/2):count,front=count-back;
 return Array.from({length:count},(_,i)=>{const row=i<back?0:1,n=row?front:back,j=row?i-back:i;return {x:(j-(n-1)/2)*6.5,z:rows===1?0:row?4:-7};});
}
export function createGroupPlay({canvas,onMode,soundEnabled}){
 const $=id=>document.getElementById(id),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,500);
 scene.background=new THREE.Color('#101a22');scene.add(new THREE.HemisphereLight('#e2efff','#5e443a',2.8));
 const key=new THREE.DirectionalLight('#ffe0c2',4);key.position.set(-5,12,9);scene.add(key);const rim=new THREE.DirectionalLight('#78bedb',3);rim.position.set(6,9,-7);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#14212b',roughness:.7}));floor.rotation.x=-Math.PI/2;floor.position.y=-.48;scene.add(floor);
 let actors=[],active=false,focused=0,tool='punch',pointerActor=null,allTimer=null;
 function isolatedDocument(){const nodes=new Map();return {getElementById(id){if(!nodes.has(id)){const node=document.getElementById(id)?.cloneNode(true)||document.createElement('div');node.removeAttribute('id');nodes.set(id,node);if(id==='characterBubble')$('groupBubbles').append(node);}return nodes.get(id);},querySelectorAll(){return [];}};}
 async function configure(profiles){
  pause();for(const a of actors){a.play.dispose();a.toy.face.dispose();a.bubble.remove();a.ring.geometry.dispose();a.ring.material.dispose();}actors=[];
  for(const profile of profiles){const toy=await createToyCharacter(profile),doc=isolatedDocument();
   const a={toy,profile,doc};const play=createCharacterPlay({...toy,canvas,embedded:true,sharedCamera:camera,doc,onMode:()=>{},soundEnabled:()=>active&&actors[focused]===a&&soundEnabled()});
   a.play=play;a.bubble=doc.getElementById('characterBubble');a.bubble.classList.add('group-bubble');scene.add(play.scene);play.enter();
   const ring=new THREE.Mesh(new THREE.RingGeometry(2.5,2.58,48),new THREE.MeshBasicMaterial({color:'#e8bb90',side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;play.scene.add(ring);a.ring=ring;actors.push(a);
  }
  focused=0;renderChoices();selectTool(tool);resize();
 }
 function renderChoices(){const host=$('groupChoices');host.replaceChildren();actors.forEach((a,i)=>{const b=document.createElement('button');b.type='button';b.textContent=a.profile.name;b.setAttribute('aria-pressed',String(i===focused));b.onclick=()=>focus(i);host.append(b);});}
 function focus(index){if(!actors[index])return;pause();focused=index;actors.forEach((a,i)=>{a.ring.visible=i===index;a.bubble.hidden=i!==index;});renderChoices();$('viewport').dataset.groupSelected=actors[index].profile.id;}
 function selectTool(next){tool=next;pause();for(const a of actors)a.play.select(next);for(const b of document.querySelectorAll('[data-character-tool]')){const yes=b.dataset.characterTool===tool;b.classList.toggle('active',yes);b.setAttribute('aria-pressed',String(yes));}$('characterHint').textContent=actors[focused]?.doc.getElementById('characterHint').textContent||'';$('viewport').dataset.characterTool=tool;}
 function resize(){
  const slots=groupSlots(actors.length,innerWidth<650);actors.forEach((a,i)=>a.play.scene.position.set(slots[i].x,0,slots[i].z));
  const fit=fitCharacterCamera(camera,document,innerWidth,innerHeight),width=Math.max(10,(innerWidth<650?Math.min(3,actors.length):actors.length)*6.5+2),tangent=Math.tan(camera.fov*Math.PI/360);
  const distance=Math.max(fit.distance*(innerWidth<650&&actors.length>3?1.5:1.05),width/(2*camera.aspect*tangent)*1.12);
  camera.position.set(0,innerWidth<650&&actors.length>3?distance*.32+4.5:5.5,distance);camera.lookAt(0,4.5,innerWidth<650&&actors.length>3?-1:0);camera.updateMatrixWorld(true);
 }
 function syncName(){$('modeCharacter').textContent='다 부수기 · 패기';$('characterName').textContent='다 부수기';}
 function enter(){if(active)return;active=true;document.body.classList.add('play-character','group-play');$('cityControls').hidden=true;$('characterControls').hidden=false;$('characterHeading').hidden=false;$('groupActions').hidden=false;$('groupBubbles').hidden=false;$('modeCity').setAttribute('aria-pressed','false');$('modeCharacter').setAttribute('aria-pressed','true');$('flash').style.opacity='0';document.querySelector('.right-panel').classList.remove('expanded');$('panelToggle').setAttribute('aria-expanded','false');for(const a of actors)a.play.reset();focus(0);selectTool('punch');syncName();onMode(true);resize();$('viewport').dataset.mode='group';}
 function exit(){if(!active)return;pause();active=false;document.body.classList.remove('play-character','group-play');$('cityControls').hidden=false;$('characterControls').hidden=true;$('characterHeading').hidden=true;$('groupActions').hidden=true;$('groupBubbles').hidden=true;$('modeCity').setAttribute('aria-pressed','true');$('modeCharacter').setAttribute('aria-pressed','false');onMode(false);$('viewport').dataset.mode='city';}
 function pause(){clearTimeout(allTimer);allTimer=null;pointerActor=null;for(const a of actors)a.play.stop();}
 function reset(){pause();for(const a of actors)a.play.reset();resize();}
 function all(){if(!active)return;pause();const holdTarget=!actors.every(a=>a.play.anchored);for(const a of actors)if(tool!=='hold'||a.play.anchored!==holdTarget)a.play.perform({restart:true});if(tool==='electric'||tool==='fire')allTimer=setTimeout(pause,1500);$('allCharacters').classList.remove('pulse');void $('allCharacters').offsetWidth;$('allCharacters').classList.add('pulse');}
 function pick(e){scene.updateMatrixWorld(true);return actors.map((a,i)=>({a,i,hit:a.play.hit(e)})).filter(x=>x.hit).sort((a,b)=>a.hit.distance-b.hit.distance)[0];}
 canvas.addEventListener('pointerdown',e=>{if(!active||e.button!==0||pointerActor!==null)return;const hit=pick(e);if(!hit)return;if(hit.i!==focused){focus(hit.i);e.preventDefault();return;}pointerActor=hit.i;hit.a.play.pointerDown(e);});
 canvas.addEventListener('pointermove',e=>{if(active&&pointerActor!==null)actors[pointerActor]?.play.pointerMove(e);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(pointerActor!==null){actors[pointerActor]?.play.pointerUp(e);pointerActor=null;}});
 window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});document.addEventListener('keyup',e=>{if(active&&e.code==='Space')actors[focused]?.play.stop();});
 $('allCharacters').onclick=all;
 function update(dt){if(!active)return;for(const a of actors){a.play.update(dt);a.ring.position.x=a.toy.npc.g.position.x;a.ring.position.z=a.toy.npc.g.position.z;}
  const sum=actors.reduce((n,a)=>n+Number(a.doc.getElementById('viewport').dataset.characterActions||0),0);$('characterCount').textContent=String(sum).padStart(2,'0');$('viewport').dataset.groupCount=String(actors.length);$('viewport').dataset.groupCenters=JSON.stringify(actors.map(a=>{const p=a.toy.npc.g.localToWorld(new THREE.Vector3(0,4.5,1)).project(camera);return {x:Math.round((p.x*.5+.5)*innerWidth),y:Math.round((-p.y*.5+.5)*innerHeight)};}));$('viewport').dataset.groupActions=actors.map(a=>a.doc.getElementById('viewport').dataset.characterActions||'0').join(',');$('viewport').dataset.groupAnchored=actors.map(a=>String(a.play.anchored)).join(',');$('viewport').dataset.groupDragging=actors.map(a=>a.doc.getElementById('viewport').dataset.grabPart||'').join(',');$('viewport').dataset.groupElectric=actors.filter(a=>a.doc.getElementById('viewport').dataset.characterElectric==='true').length;$('holdLabel').textContent=actors[focused]?.play.anchored?'풀어주기':'의자에 묶기';}
 return {scene,camera,get active(){return active;},configure,enter,exit,pause,reset,resize,syncName,select:selectTool,perform:()=>actors[focused]?.play.perform(),all,update,key(e){if(e.key==='Escape'){exit();return;}if(e.key.toLowerCase()==='r'){reset();return;}if(/^[1-8]$/.test(e.key)){selectTool(['punch','grab','hold','water','shoot','slap','fire','electric'][Number(e.key)-1]);return;}if(e.code==='Space'){e.preventDefault();actors[focused]?.play.perform();}}};
}
