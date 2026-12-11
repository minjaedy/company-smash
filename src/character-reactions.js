import * as THREE from 'three';
import {cheekGeometry} from './character-injuries.js';

// Small reusable props: no accumulating decals, particles, textures or saved damage.
export function createCharacterReactions({body,head,scene,limbs}){
 const owned=[],groups=[],surfaces=new Map();let saved=[],clock=0,dizzy=0,red=0,staticTime=0,shot=0,wetLevel=0;
 const mesh=(parent,geometry,material)=>{const m=new THREE.Mesh(geometry,material);m.raycast=()=>{};parent.add(m);owned.push(m);return m;};
 const group=parent=>{const g=new THREE.Group();g.userData.characterReaction=true;parent.add(g);groups.push(g);return g;};
 const drops=group(body),stars=group(head),tufts=group(head);drops.visible=stars.visible=tufts.visible=false;
 const dropGeometry=new THREE.SphereGeometry(.1,8,6),dropMaterial=new THREE.MeshStandardMaterial({color:'#94dfff',roughness:.08,metalness:.25,transparent:true,opacity:.8});
 for(let i=0;i<26;i++){const m=mesh(drops,dropGeometry,dropMaterial);m.userData.phase=i*.618;m.scale.set(.7,1.8,.6);}
 const shape=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,r=i%2?.13:.29,x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
 const starGeometry=new THREE.ShapeGeometry(shape),starMaterial=new THREE.MeshBasicMaterial({color:'#ffe49a',side:THREE.DoubleSide,transparent:true,depthWrite:false});
 for(let i=0;i<3;i++)mesh(stars,starGeometry,starMaterial);
 const hairGeometry=new THREE.ConeGeometry(.15,.85,5),hairMaterial=new THREE.MeshStandardMaterial({color:'#313a41',roughness:.85});
 tufts.position.y=8.23;
 for(let i=0;i<7;i++){const m=mesh(tufts,hairGeometry,hairMaterial),a=(i-3)*.27;m.position.set(Math.sin(a)*1.2,Math.cos(a)*.35,.3);m.rotation.z=-a;}
 const cheek=mesh(head,cheekGeometry(1.02,-.08,.30,.57),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float opacity;void main(){float a=1.-smoothstep(.15,1.,length((vUv-.5)*2.));gl_FragColor=vec4(.36,.16,.27,a*opacity);}'}));cheek.renderOrder=5;cheek.visible=false;
 const scuffs=group(body),scuffGeometry=new THREE.CircleGeometry(.24,12),scuffMaterial=new THREE.MeshBasicMaterial({color:'#862a33',transparent:true,opacity:.72,depthWrite:false});
 for(let i=0;i<3;i++){const m=mesh(scuffs,scuffGeometry,scuffMaterial);m.position.set((i-1)*.65,3.5+i*.55,.805);m.rotation.z=i*.8;m.scale.set(1,.65,1);m.visible=false;}
 const puddle=group(scene),puddleGeometry=new THREE.CircleGeometry(1,48);
 for(let i=0;i<2;i++){const m=mesh(puddle,puddleGeometry,new THREE.MeshBasicMaterial({color:i?'#b0e8ff':'#69a5c3',transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.026+i*.002;m.scale.set(i?1.35:2.15,i?.65:1.25,1);}
 function undoPose(){for(const [target,key,value] of saved)target[key]=value;saved=[];}
 function add(target,key,value){saved.push([target,key,target[key]]);target[key]+=value;}
 function dry(){for(const [m,roughness] of surfaces)m.roughness=roughness;surfaces.clear();wetLevel=0;drops.visible=puddle.visible=false;}
 function reset(){undoPose();dry();dizzy=red=staticTime=shot=0;stars.visible=tufts.visible=cheek.visible=false;scuffs.children.forEach(m=>m.visible=false);}
 function update(dt,{wet=0,electric=false,burning=false,dragging=false,soot=0}={}){
  clock+=dt;dizzy=Math.max(0,dizzy-dt);red=Math.max(0,red-dt);staticTime=electric?3:Math.max(0,staticTime-dt);wetLevel=wet;
  drops.visible=puddle.visible=wet>.025;
  if(wet>.025){
   body.traverse(o=>{if(!o.isMesh||owned.includes(o))return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.roughness!==undefined&&!surfaces.has(m))surfaces.set(m,m.roughness);});
   for(const [m,roughness] of surfaces)m.roughness=THREE.MathUtils.lerp(roughness,.12,wet);
   drops.children.forEach((m,i)=>{const phase=(clock*(.34+i%3*.09)+m.userData.phase)%1,y=7.5-phase*7.3,x=Math.sin(i*8.4)*1.15;m.position.set(x,y,y>5.5?1.35:.89);m.scale.y=1.5+wet*1.8;m.visible=wet>(i%5)*.12;});
   puddle.position.set(body.position.x,0,body.position.z);puddle.children.forEach((m,i)=>{m.material.opacity=wet*(i?.09:.24);m.scale.x=(i?1.35:2.15)*(1+Math.sin(clock*2)*.025);});
  }else if(surfaces.size)dry();
  cheek.visible=red>0;cheek.material.uniforms.opacity.value=Math.min(.55,red*.2);
  stars.visible=dizzy>0;starMaterial.opacity=Math.min(1,dizzy);
  stars.children.forEach((m,i)=>{const a=clock*2.8+i*Math.PI*2/3;m.position.set(Math.cos(a)*1.9,9.05+Math.sin(a*2)*.15,Math.sin(a)*.7+.4);m.rotation.z=-clock*1.3;});
  tufts.visible=staticTime>0;tufts.scale.y=.88+Math.sin(clock*47)*.06*Math.min(1,staticTime);hairMaterial.color.set(soot>.4?'#181a1c':'#313a41');
  if(!electric&&!burning&&!dragging){
   const shiver=wet>.15?wet:0,shock=Math.min(1,staticTime)*.35;
   add(head.rotation,'z',Math.sin(clock*35)*(.012*shiver+.018*shock));
   limbs.forEach((limb,i)=>add(limb.rotation,'z',Math.sin(clock*31+i)*(.014*shiver+.035*shock)));
  }
 }
 return {update,undoPose,dry,reset,daze(){dizzy=3;},slap(){red=3.5;},shoot(){scuffs.children[shot++%3].visible=true;},get snapshot(){return {dizzy:dizzy>0,red:red>0,static:staticTime>0,wet:wetLevel};},
  dispose(){reset();const geometries=new Set(),materials=new Set();for(const m of owned){m.removeFromParent();geometries.add(m.geometry);materials.add(m.material);}for(const g of groups)g.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}
 };
}
