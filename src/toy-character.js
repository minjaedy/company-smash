import * as THREE from 'three';
import {createFaceTexture} from './face-texture.js';
export async function createToyCharacter(profile){
 const geometries=new Set(),materials=new Set(),g=new THREE.Group();
 const material=color=>{const m=new THREE.MeshStandardMaterial({color,roughness:.55});materials.add(m);return m;};
 const skin=material('#e1b493'),suit=material(profile.color||'#35435d'),dark=material('#313a41'),white=material('#bdbdb0'),tie=material('#b46c57');
 const mesh=(parent,geo,mat,x,y,z)=>{geometries.add(geo);const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;};
 const box=(p,w,h,d,x,y,z,m)=>{const b=mesh(p,new THREE.BoxGeometry(1,1,1),m,x,y,z);b.scale.set(w,h,d);return b;};
 const sphere=(p,r,x,y,z,m)=>mesh(p,new THREE.SphereGeometry(r,20,14),m,x,y,z);
 const head=sphere(g,1.55,0,6.8,0,skin);head.scale.set(1,1.08,.95);
 const hair=mesh(g,new THREE.SphereGeometry(1.58,16,10,0,Math.PI*2,0,Math.PI*.5),dark,0,7.1,0);
 box(g,2.5,2.8,1.45,0,3.95,0,suit);box(g,.8,1.9,.12,0,4.25,.77,white);box(g,.22,1.7,.12,0,4.15,.9,tie);
 const eyes=[-.55,.55].map(x=>sphere(g,.16,x,7,1.4,dark)),mouth=sphere(g,.24,0,6.28,1.43,dark);mouth.scale.set(1,.25,.3);
 const arms=[],legs=[];
 for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*1.55,4.9,0);box(arm,.65,2.2,.75,0,-.85,0,suit);sphere(arm,.4,0,-2,0,skin);g.add(arm);arms.push(arm);const leg=new THREE.Group();leg.position.set(side*.65,2.55,0);box(leg,.85,2.3,.85,0,-1.05,0,dark);box(leg,1,.45,1.6,0,-2.25,.3,dark);g.add(leg);legs.push(leg);}
 const face=createFaceTexture(head,[hair,...eyes,mouth]);
 if(profile.photo){const image=new Image();image.src=profile.photo;try{await image.decode();face.apply(image);}catch{}}
 const npc={g,name:profile.name,enabled:true};
 return {npc,arms,legs,mouth,suit,face,head,dispose(){face.dispose();g.removeFromParent();geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());}};
}
let portraitRenderer,portraitScene,portraitCamera;
export async function toyPortrait(profile){
 if(!portraitRenderer){portraitRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});portraitRenderer.setSize(220,280);portraitRenderer.setPixelRatio(1);portraitRenderer.setClearColor(0,0);portraitRenderer.toneMapping=THREE.ACESFilmicToneMapping;portraitScene=new THREE.Scene();portraitScene.add(new THREE.HemisphereLight('#ecf4ff','#5e443a',3));const light=new THREE.DirectionalLight('#ffdab5',3);light.position.set(-3,9,7);portraitScene.add(light);portraitCamera=new THREE.PerspectiveCamera(34,220/280,.1,100);portraitCamera.position.set(0,4.1,17);portraitCamera.lookAt(0,4.1,0);}
 const toy=await createToyCharacter(profile);portraitScene.add(toy.npc.g);portraitRenderer.render(portraitScene,portraitCamera);const result=portraitRenderer.domElement.toDataURL('image/webp',.85);toy.dispose();return result;
}
