import * as THREE from 'three';

// Bounded, procedural VFX particles. No textures, uploads or world-state persistence.
export function createFireParticles(scene,{capacity=600}={}){
 const data=[],geometry=new THREE.BufferGeometry();
 for(const [name,size] of [['position',3],['tint',3],['size',1],['alpha',1],['kind',1],['seed',1]])geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(capacity*size),size).setUsage(THREE.DynamicDrawUsage));
 geometry.setDrawRange(0,0);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixels:{value:800},time:{value:0}},
  vertexShader:`attribute vec3 tint;attribute float size,alpha,kind,seed;varying vec3 vTint;varying float vAlpha,vKind,vSeed;uniform float pixels;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*pixels/max(.1,-p.z),1.,600.);vTint=tint;vAlpha=alpha;vKind=kind;vSeed=seed;}`,
  fragmentShader:`varying vec3 vTint;varying float vAlpha,vKind,vSeed;uniform float time;
   void main(){vec2 q=gl_PointCoord*2.-1.;float noise=sin(q.y*12.+vSeed+time*9.)*.08+sin(q.x*17.-time*7.+vSeed)*.05;
    float taper=mix(1.,.55+.4*(q.y+1.)*.5,vKind);q.x+=(1.-q.y*q.y)*sin(time*6.+vSeed)*.16*vKind;
    float r=length(vec2(q.x/taper,q.y));float a=(1.-smoothstep(.22,.96,r+noise))*vAlpha;
    if(a<.006)discard;vec3 c=mix(vTint,vTint*1.6,clamp(1.-r*2.,0.,1.)*vKind);gl_FragColor=vec4(c,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const mesh=new THREE.Points(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);
 const c=new THREE.Color();
 function add(position,velocity,size,life,smoke=false){
  if(data.length>=capacity)data.shift();data.push({p:position.clone(),v:velocity.clone(),size,life,age:0,smoke,seed:Math.random()*100});
 }
 function plume(position,width,height,amount=6){
  for(let i=0;i<amount;i++){
   const smoke=i%4===0,angle=Math.random()*Math.PI*2;
   const p=position.clone().add(new THREE.Vector3(Math.cos(angle)*width*Math.random(),Math.random()*height*.45,Math.sin(angle)*width*Math.random()));
   add(p,new THREE.Vector3((Math.random()-.5)*width,height*(smoke?.45:.65),(Math.random()-.5)*width),width*(smoke?2.1:1.5),smoke?1.8:.75+Math.random()*.45,smoke);
  }
 }
 function stream(from,to,amount=10,scale=1){
  // Sample the entire stream so short taps still show a connected jet.
  const direction=to.clone().sub(from),length=direction.length();
  for(let i=0;i<amount;i++){
   const t=Math.random(),spread=(.3+t*2.3)*scale;
   const p=from.clone().addScaledVector(direction,t).add(new THREE.Vector3((Math.random()-.5)*spread,(Math.random()-.5)*spread,(Math.random()-.5)*spread));
   add(p,direction.clone().normalize().multiplyScalar(Math.min(90,length*2)),(1.5+t*6)*scale,.08+(1-t)*.25);
  }
 }
 function update(dt,camera,pixelHeight=800){
  material.uniforms.time.value+=dt;material.uniforms.pixels.value=pixelHeight/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  for(let i=data.length-1;i>=0;i--){const p=data[i];p.age+=dt;if(p.age>=p.life){data.splice(i,1);continue;}p.p.addScaledVector(p.v,dt);p.v.multiplyScalar(Math.exp(-dt*1.2));p.v.y+=dt*(p.smoke?1:.6);}
  const a=geometry.attributes;
  data.forEach((p,i)=>{const t=p.age/p.life;a.position.setXYZ(i,p.p.x,p.p.y,p.p.z);a.size.setX(i,p.size*(1+t*(p.smoke?1.8:.5)));a.alpha.setX(i,Math.min(1,p.age*24)*Math.pow(1-t,p.smoke?.65:.9)*(p.smoke?.38:1));a.kind.setX(i,p.smoke?0:1);a.seed.setX(i,p.seed);
   if(p.smoke)c.setRGB(.11+t*.05,.12+t*.05,.14+t*.05);else c.setRGB(3.1,1.6-t*1.35,.28*(1-t));a.tint.setXYZ(i,c.r,c.g,c.b);
  });
  geometry.setDrawRange(0,data.length);for(const attribute of Object.values(a))attribute.needsUpdate=true;
 }
 function clear(){data.length=0;geometry.setDrawRange(0,0);}
 return {add,plume,stream,update,clear,get count(){return data.length;}};
}

export function burnEnvelope(age){
 if(age<0||age>=5.5)return {flame:0,soot:0,active:false};
 return {flame:age<2.8?Math.min(1,age/.18):Math.max(0,1-(age-2.8)/.6),soot:age<2.8?Math.min(1,age):THREE.MathUtils.clamp(1-(age-3.4)/2.1,0,1),active:true};
}

export function createHeldBurn(){
 let age=6,held=false;
 return {start(){if(!held){age=age>=5.5?0:Math.min(age,1.8);held=true;}},stop(){held=false;},reset(){held=false;age=6;},
  update(dt){age=held?Math.min(1.8,age+dt):age+dt;return burnEnvelope(age);},get held(){return held;},get age(){return age;},get active(){return burnEnvelope(age).active;}};
}

// Tint the whole toy, including a photo decal and seated legs; restore exact colors.
export function createSootCoating(){
 const originals=new Map(),charcoal=new THREE.Color('#151719');
 return {capture(...roots){for(const root of roots)root.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.color&&!originals.has(m))originals.set(m,{color:m.color.clone(),roughness:m.roughness,metalness:m.metalness});});},
  apply(amount){for(const [m,o] of originals){m.color.copy(o.color).lerp(charcoal,amount);if(o.roughness!==undefined)m.roughness=THREE.MathUtils.lerp(o.roughness,1,amount);if(o.metalness!==undefined)m.metalness=o.metalness*(1-amount);}},
  clear(){for(const [m,o] of originals){m.color.copy(o.color);if(o.roughness!==undefined)m.roughness=o.roughness;if(o.metalness!==undefined)m.metalness=o.metalness;}originals.clear();}};
}

// Retain at most eight recently ignited buildings; releasing stops the jet immediately.
export function createCityFire({scene,camera,damage,pixelHeight=()=>800}){
 const particles=createFireParticles(scene,{capacity:650}),burns=new Map();
 let held=null,clock=0;
 const light=new THREE.PointLight('#ff9a37',0,90,1.5);scene.add(light);
 function aim(building,point){if(!building||building.down||building.sweeping)return false;held={building,point:point.clone()};return true;}
 function stop(){held=null;}
 function update(dt){
  clock+=dt;
  if(held&&(held.building.down||held.building.sweeping))stop();
  if(held){
   const {building,point}=held;
   if(!burns.has(building)&&burns.size>=8)burns.delete(burns.keys().next().value);
   const record=burns.get(building)||{point:point.clone(),life:0,heat:0};
   record.point.copy(point);record.point.y=Math.min(record.point.y,damage.height(building));record.life=7;record.heat=Math.min(1,record.heat+dt*.8);burns.set(building,record);
   const from=new THREE.Vector3(7,-6,-18).applyQuaternion(camera.quaternion).add(camera.position);
   particles.stream(from,record.point,Math.ceil(dt*300));light.position.copy(record.point);light.intensity=75;
  }else light.intensity*=Math.exp(-dt*5);
  for(const [building,record] of burns){
   record.life-=dt;
   if(record.life<=0||building.down||building.sweeping){burns.delete(building);continue;}
   record.point.y=Math.min(record.point.y,damage.height(building));
   if(clock>=.055){
    const side=Math.abs(record.point.x-building.x)/building.w>Math.abs(record.point.z-building.z)/building.d;
    for(let i=-1;i<=1;i++){
     const position=record.point.clone(),spread=(side?building.d:building.w)*.3*record.heat;
     if(side)position.z=THREE.MathUtils.clamp(position.z+i*spread,building.z-building.d*.45,building.z+building.d*.45);
     else position.x=THREE.MathUtils.clamp(position.x+i*spread,building.x-building.w*.45,building.x+building.w*.45);
     position.y=Math.min(damage.height(building),position.y+(i===0?10:0)*record.heat);
     particles.plume(position,3+record.heat*4,14+record.heat*18,Math.ceil(record.life/7*5));
     const smoke=position.clone().add(new THREE.Vector3(0,9,0));
     particles.add(smoke,new THREE.Vector3(2+Math.random()*3,18+Math.random()*10,Math.random()*2),10+record.heat*9,3.2,true);
    }
   }
  }
  if(clock>=.055)clock=0;
  particles.update(dt,camera,pixelHeight());
 }
 function reset(){stop();burns.clear();particles.clear();light.intensity=0;clock=0;}
 return {aim,stop,update,reset,get holding(){return !!held;},get burning(){return burns.size;},get count(){return particles.count;}};
}
