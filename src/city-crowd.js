import * as THREE from 'three';
import {createToyCharacter} from './toy-character.js';
export function cityCharacterSlots(count,width=24,depth=28){
 const n=Math.max(1,Math.min(5,count));return Array.from({length:n},(_,i)=>{const front=Math.min(3,n),row=i<front?0:1,total=row?n-front:front,j=row?i-front:i;return {x:(j-(total-1)/2)*Math.min(7,width*.3),z:row?-depth*.2:depth*.22};});
}
export function createCityCrowd(scene){
 let actors=[],anchor=null,enabled=true;
 function dispose(){for(const a of actors){a.toy.dispose();a.label.material.map.dispose();a.label.material.dispose();}actors=[];}
 function nameLabel(name){const c=document.createElement('canvas');c.width=512;c.height=100;const ctx=c.getContext('2d');ctx.fillStyle='#15222ddd';ctx.beginPath();ctx.roundRect(5,5,502,90,22);ctx.fill();ctx.fillStyle='#eadbc9';ctx.font='500 45px "Malgun Gothic",sans-serif';ctx.textAlign='center';ctx.fillText(name,256,63,480);const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,depthTest:false}));s.scale.set(9,1.8,1);s.position.y=10;s.renderOrder=8;return s;}
 async function configure(profiles,place){dispose();anchor=place;const slots=cityCharacterSlots(profiles.length,place.w,place.d);
  for(let i=1;i<profiles.length;i++){const toy=await createToyCharacter(profiles[i]),label=nameLabel(profiles[i].name);toy.npc.g.add(label);toy.npc.g.scale.setScalar(1.8);scene.add(toy.npc.g);actors.push({toy,label,slot:slots[i],v:new THREE.Vector3(),flying:false,cooldown:0,scared:0});}reset();
 }
 function reset(){if(!anchor)return;for(const a of actors){a.toy.npc.g.position.set(anchor.x+a.slot.x,anchor.h+.6,anchor.z+a.slot.z);a.v.set(0,0,0);a.flying=false;a.cooldown=a.scared=0;}}
 function react(x,z){if(!enabled)return;for(const a of actors){const p=a.toy.npc.g.position;if(a.cooldown>0||Math.hypot(p.x-x,p.z-z)>200)continue;a.cooldown=a.scared=6;a.flying=true;const dx=p.x-x,dz=p.z-z,len=Math.max(1,Math.hypot(dx,dz));a.v.set(dx/len*16+6,25,dz/len*16+4);}}
 function update(dt,camera,time){for(const a of actors){const g=a.toy.npc.g;g.visible=enabled;a.cooldown=Math.max(0,a.cooldown-dt);a.scared=Math.max(0,a.scared-dt);if(!enabled)continue;g.rotation.y=Math.atan2(camera.position.x-g.position.x,camera.position.z-g.position.z);if(a.flying){a.v.y=Math.max(-8,a.v.y-13*dt);g.position.addScaledVector(a.v,dt);if(g.position.y<.6){g.position.y=.6;a.flying=false;}}a.toy.mouth.scale.y=a.scared?1.5:.25;a.toy.arms.forEach((arm,i)=>arm.rotation.z=a.scared?(i?1:-1)*(2.4+Math.sin(time*15)*.25):Math.sin(time*2+i)*.07);a.toy.legs.forEach((leg,i)=>leg.rotation.x=a.flying?Math.sin(time*13+i*Math.PI)*.5:0);}}
 return {configure,reset,react,update,dispose,setEnabled(value){enabled=value;},get count(){return actors.length;}};
}
