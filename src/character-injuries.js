import * as THREE from 'three';

// Slapstick game state only. Injuries belong to this actor and this scene.
export function createInjuryState(){
 let total=0,head=0,arms=[0,0],legs=[0,0],bleeding=0;
 const armLevels=()=>arms.map((hits,i)=>hits>=3||total>=(i?10:6)?1:0);
 const legLevels=()=>legs.map((hits,i)=>hits>=3||total>=(i?16:12)?1:0);
 const eyeLevels=()=>[0,1].map(i=>THREE.MathUtils.clamp((Math.max(head,total*.35)-.5-i*2)/2.5,0,1));
 return {
  hit(region='body',{bleed=false}={}){
   const before=[...armLevels(),...legLevels()];total=Math.min(20,total+1);
   if(region==='head')head=Math.min(6,head+1);
   if(region==='leftArm')arms[0]=Math.min(3,arms[0]+1);
   if(region==='rightArm')arms[1]=Math.min(3,arms[1]+1);
   if(region==='leftLeg')legs[0]=Math.min(3,legs[0]+1);
   if(region==='rightLeg')legs[1]=Math.min(3,legs[1]+1);
   if(bleed)bleeding=Math.min(2,bleeding+1);
   return [...armLevels(),...legLevels()].some((level,i)=>level>before[i]);
  },
  reset(){total=head=bleeding=0;arms=[0,0];legs=[0,0];},
  get snapshot(){return {total,head,bruise:Math.min(1,total/6),arms:armLevels(),legs:legLevels(),eyes:eyeLevels(),bleeding};}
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

export function createCharacterInjuries({head,armJoints,legJoints=[]}){
 const state=createInjuryState(),objects=[],groups=[];
 const add=(parent,geometry,material)=>{const mesh=new THREE.Mesh(geometry,material);mesh.raycast=()=>{};parent.add(mesh);objects.push(mesh);return mesh;};
 // Offset around the eye socket/temple instead of a symmetrical blush on both cheeks.
 const spots=[[-.62,.12,.67,.54],[.75,.35,.51,.62],[-1.04,-.37,.34,.46]].map(([x,y,rx,ry])=>{
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{opacity:{value:0},severity:{value:0}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 vUv;uniform float opacity,severity;void main(){vec2 p=(vUv-.5)*2.;p.x+=p.y*.22;float r=length(p);float edge=1.-smoothstep(.35,1.,r);float d=.82+.18*sin(p.x*9.)*cos(p.y*8.);vec3 color=mix(vec3(.25,.20,.34),vec3(.12,.10,.20),severity);gl_FragColor=vec4(color,edge*d*opacity);}'
  });
  const mesh=new THREE.Mesh(cheekGeometry(x,y,rx,ry),material);mesh.visible=false;mesh.renderOrder=4;mesh.raycast=()=>{};head.add(mesh);objects.push(mesh);return mesh;
 });
 const eyes=[-.55,.55].map(x=>{
  const group=new THREE.Group();group.position.set(x,7,1.49);group.visible=false;head.add(group);groups.push(group);
  const material=new THREE.MeshStandardMaterial({color:'#60405e',roughness:.72});
  const lid=add(group,new THREE.SphereGeometry(1,20,12),material);lid.scale.set(.45,.30,.19);
  const crease=add(group,new THREE.BoxGeometry(.48,.035,.025),new THREE.MeshBasicMaterial({color:'#291e30'}));crease.position.set(0,-.015,.194);crease.rotation.z=x<0?-.12:.09;
  const cross=add(group,new THREE.BoxGeometry(.035,.30,.025),crease.material);cross.position.z=.20;cross.rotation.z=-.65;cross.visible=false;
  return {group,lid,crease,cross};
 });
 const facePoint=(x,y)=>new THREE.Vector3(x,y,.12+1.473*Math.sqrt(Math.max(0,1-(x/1.56)**2-((y-6.8)/1.685)**2)));
 const blood=[[[.12,6.58],[.15,6.36],[.10,6.12]],[[.23,6.25],[.35,6.10],[.33,5.91]]].map(points=>{
  const group=new THREE.Group();group.visible=false;head.add(group);groups.push(group);
  const material=new THREE.MeshStandardMaterial({color:'#921f27',roughness:.42});
  const path=new THREE.CatmullRomCurve3(points.map(([x,y])=>facePoint(x,y)));
  const line=add(group,new THREE.TubeGeometry(path,20,.038,6,false),material);
  const drop=add(group,new THREE.SphereGeometry(.064,10,8),material);drop.position.copy(path.getPoint(1));drop.scale.y=1.35;
  return {group,line,drop};
 });
 const wraps=[...armJoints,...legJoints].map((joint,index)=>{
  const group=new THREE.Group();joint.add(group);group.visible=false;groups.push(group);
  for(let i=0;i<3;i++){const strip=add(group,new THREE.BoxGeometry(index<2?.72:.94,.17,index<2?.82:.97),new THREE.MeshStandardMaterial({color:'#d4d4df',roughness:.9}));strip.position.set(0,-.28-i*.22,0);strip.rotation.z=(i-1)*.035;strip.userData.injuryDecoration=true;}
  return group;
 });
 let pulse=0,bleedAge=0;
 function update(dt,{downed=false}={}){
  bleedAge=Math.min(3,bleedAge+dt);
  pulse=Math.max(0,pulse-dt*3);const s=state.snapshot;
  const amounts=[s.bruise,Math.max(0,(s.total-2)/4),Math.max(0,(s.total-4)/4)];
  spots.forEach((mesh,i)=>{const amount=Math.min(1,amounts[i]);mesh.visible=amount>0;mesh.material.uniforms.opacity.value=amount?Math.min(.92,.42+amount*.48+pulse*.08):0;mesh.material.uniforms.severity.value=s.bruise;});
  eyes.forEach(({group,lid,crease,cross},i)=>{const amount=s.eyes[i];group.visible=amount>0||downed;group.scale.setScalar(downed?Math.max(.82,amount):.55+amount*.65);lid.material.color.set(downed&&amount===0?'#b18c80':'#60405e').multiplyScalar(1-amount*.18);lid.scale.y=.22+amount*.15;crease.rotation.z=downed?.65:i? .09:-.12;cross.visible=downed;});
  blood.forEach(({group,line,drop},i)=>{group.visible=s.bleeding>i;const progress=THREE.MathUtils.clamp(bleedAge/1.1,0,1);line.geometry.setDrawRange(0,Math.floor(line.geometry.index.count*progress/6)*6);drop.visible=progress>.8;drop.scale.y=1.2+Math.sin(bleedAge*7)*.12;});
  wraps.forEach((wrap,i)=>wrap.visible=!!(i<2?s.arms[i]:s.legs[i-2]));
 }
 return {
  hit(region,options){const previousBlood=state.snapshot.bleeding,changed=state.hit(region,options);pulse=1;if(options?.bleed&&!previousBlood)bleedAge=0;update(0);return changed;},
  update,
  reset(){state.reset();pulse=bleedAge=0;update(0);},
  get snapshot(){return state.snapshot;},
  dispose(){const geometry=new Set(),materials=new Set();for(const mesh of objects){mesh.removeFromParent();geometry.add(mesh.geometry);materials.add(mesh.material);}geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());for(const group of groups)group.removeFromParent();}
 };
}
