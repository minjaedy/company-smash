import * as THREE from 'three';

// Slapstick game state only. Injuries belong to this actor and this scene.
export function createInjuryState(){
 let total=0,head=0,arms=[0,0];
 const armLevels=()=>arms.map((hits,i)=>hits>=3||total>=(i?10:6)?1:0);
 return {
  hit(region='body'){
   const before=armLevels();total=Math.min(12,total+1);
   if(region==='head')head=Math.min(6,head+1);
   if(region==='leftArm')arms[0]=Math.min(3,arms[0]+1);
   if(region==='rightArm')arms[1]=Math.min(3,arms[1]+1);
   return armLevels().some((level,i)=>level>before[i]);
  },
  reset(){total=head=0;arms=[0,0];},
  get snapshot(){return {total,head,bruise:Math.min(1,total/6),arms:armLevels()};}
 };
}

export function cheekGeometry(cx,cy,rx,ry){
 const vertices=[],uv=[],indices=[],steps=12;
 for(let y=0;y<=steps;y++)for(let x=0;x<=steps;x++){
  const u=x/steps,v=y/steps,px=cx+(u-.5)*rx*2,py=cy+(v-.5)*ry*2;
  // Follow both the round head and the curved optional face photo.
  const z=.055+1.473*Math.sqrt(Math.max(0,1-(px/1.56)**2-(py/1.685)**2))+.035;
  vertices.push(px,6.8+py,z);uv.push(u,v);
 }
 for(let y=0;y<steps;y++)for(let x=0;x<steps;x++){const a=y*(steps+1)+x,b=a+steps+1;indices.push(a,a+1,b,a+1,b+1,b);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);return geometry;
}

export function createCharacterInjuries({head,armJoints}){
 const state=createInjuryState(),objects=[];
 const spots=[[-.7,-.35,.54,.42],[.65,-.25,.48,.36],[-.4,.65,.55,.34]].map(([x,y,rx,ry])=>{
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{opacity:{value:0},severity:{value:0}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 vUv;uniform float opacity,severity;void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float edge=1.-smoothstep(.35,1.,r);float d=.87+.13*sin(p.x*9.)*cos(p.y*8.);vec3 color=mix(vec3(.48,.24,.42),vec3(.22,.15,.32),severity);gl_FragColor=vec4(color,edge*d*opacity);}'
  });
  const mesh=new THREE.Mesh(cheekGeometry(x,y,rx,ry),material);mesh.visible=false;mesh.renderOrder=4;mesh.raycast=()=>{};head.add(mesh);objects.push(mesh);return mesh;
 });
 const wraps=armJoints.map(joint=>{
  const group=new THREE.Group();joint.add(group);group.visible=false;
  for(let i=0;i<3;i++){const strip=new THREE.Mesh(new THREE.BoxGeometry(.72,.17,.82),new THREE.MeshStandardMaterial({color:'#d4d4df',roughness:.9}));strip.position.set(0,-.28-i*.22,0);strip.rotation.z=(i-1)*.035;strip.userData.injuryDecoration=true;group.add(strip);objects.push(strip);}
  return group;
 });
 let pulse=0;
 function update(dt){
  pulse=Math.max(0,pulse-dt*3);const s=state.snapshot;
  const amounts=[s.bruise,Math.max(0,(s.total-2)/4),Math.max(0,(s.total-4)/4)];
  spots.forEach((mesh,i)=>{const amount=Math.min(1,amounts[i]);mesh.visible=amount>0;mesh.material.uniforms.opacity.value=amount?Math.min(.92,.42+amount*.48+pulse*.08):0;mesh.material.uniforms.severity.value=s.bruise;});
  wraps.forEach((wrap,i)=>wrap.visible=!!s.arms[i]);
 }
 return {
  hit(region){const changed=state.hit(region);pulse=1;update(0);return changed;},
  update,
  reset(){state.reset();pulse=0;update(0);},
  get snapshot(){return state.snapshot;},
  dispose(){for(const mesh of objects){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}for(const wrap of wraps)wrap.removeFromParent();}
 };
}
