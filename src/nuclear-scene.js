import * as THREE from 'three';

export const NUCLEAR_TIMING={fireGrow:.32,fireEnd:.95,shockStart:.45,shockSpeed:280,cloudStart:1.3,cloudLife:3};
export function nuclearFlashEnvelope(age){
 if(age<0||age>=.4)return {radius:1,opacity:0,active:false};
 return {radius:Math.min(1,age/.08),opacity:age<.06?age/.06:Math.exp(-(age-.06)*19),active:true};
}

// Cinematic map units only; the shock front must reach every parcel, even from a corner.
export function nuclearCoverage(buildings,x,z){
 const parcels=buildings.map(b=>({building:b,distance:Math.hypot(b.x-x,b.z-z)})),hits=parcels.filter(q=>!q.building.down);
 const radius=Math.max(450,...parcels.map(q=>q.distance+Math.hypot(q.building.w,q.building.d)));
 return {radius,hits:hits.map(q=>({...q,delay:NUCLEAR_TIMING.shockStart+q.distance/NUCLEAR_TIMING.shockSpeed})),duration:NUCLEAR_TIMING.shockStart+radius/NUCLEAR_TIMING.shockSpeed};
}

export function createNuclearCloud(scene){
 const shots=[];
 function remove(shot){scene.remove(shot.group);shot.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();if(o.isInstancedMesh)o.dispose();}});shots.splice(shots.indexOf(shot),1);}
 function clear(){for(const shot of [...shots])remove(shot);}
 function start(x,z,radius,strength=1.5){
  if(shots.length>=3)remove(shots[0]);const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
  const geometry=new THREE.SphereGeometry(1,14,10);
  const material=new THREE.MeshStandardMaterial({color:'#68615a',roughness:1,transparent:true,opacity:0,depthWrite:false,emissive:'#ff631a',emissiveIntensity:1.4});
  const cloudTime={value:0};
  material.onBeforeCompile=shader=>{
   shader.uniforms.cloudTime=cloudTime;
   shader.vertexShader='varying vec3 cloudPoint;uniform float cloudTime;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloudPoint=position;transformed*=1.+.07*sin(position.x*13.+cloudTime*.6)*sin(position.y*11.-cloudTime*.4)*sin(position.z*14.);');
   shader.fragmentShader='varying vec3 cloudPoint;uniform float cloudTime;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat curl=sin(cloudPoint.x*23.+cloudTime*.4)*sin(cloudPoint.y*19.-cloudTime*.3)*sin(cloudPoint.z*27.);diffuseColor.rgb*=.82+curl*.18;');
  };
  const puffs=[],count=120,mesh=new THREE.InstancedMesh(geometry,material,count);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);
  const scale=THREE.MathUtils.clamp(strength,1,2)*.35+2.4;
  for(let i=0;i<40;i++){const y=i/39*210,a=i*2.4,r=12+Math.sin(i)*9;puffs.push({x:Math.cos(a)*r,y,z:Math.sin(a)*r,size:19+Math.random()*15,delay:y/130});}
  for(let i=0;i<80;i++){const a=i*2.4,r=Math.sqrt(i/79)*125;puffs.push({x:Math.cos(a)*r,y:225+Math.sqrt(1-r*r/(126*126))*65+Math.random()*18,z:Math.sin(a)*r,size:27+Math.random()*21,delay:1.3+Math.random()*.8});}
  const ring=new THREE.Mesh(new THREE.RingGeometry(.96,1,128),new THREE.MeshBasicMaterial({color:'#fff3cf',transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=2;group.add(ring);
  const blastMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0},opacity:{value:0}},
   vertexShader:`uniform float time;varying vec3 vP;void main(){vP=position;float ripple=sin(position.x*17.+time*7.)*sin(position.y*21.-time*5.)*sin(position.z*18.);vec3 p=position*(1.+ripple*.025);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`uniform float time,opacity;varying vec3 vP;void main(){float n=sin(vP.x*19.+time*4.)*sin(vP.y*23.-time*5.)*sin(vP.z*17.);float fine=sin(vP.x*57.-time*9.)*sin(vP.z*49.+time*7.);float heat=clamp(.5+n*.35+fine*.15,0.,1.);vec3 c=mix(vec3(2.8,.13,.008),vec3(4.5,1.5,.08),heat);gl_FragColor=vec4(c,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
  const blast=new THREE.Mesh(new THREE.SphereGeometry(1,56,28,0,Math.PI*2,0,Math.PI/2),blastMaterial);blast.position.y=.5;group.add(blast);
  shots.push({group,mesh,ring,blast,puffs,age:0,radius,scale,cloudTime});
 }
 const dummy=new THREE.Object3D();
 function update(dt){for(const s of [...shots]){s.age+=dt;const t=s.age;
  const cloudAge=Math.max(0,t-NUCLEAR_TIMING.cloudStart);s.cloudTime.value=cloudAge;s.mesh.visible=cloudAge>0&&cloudAge<NUCLEAR_TIMING.cloudLife;s.mesh.material.opacity=Math.max(0,Math.min(.96,cloudAge*5)*Math.min(1,(NUCLEAR_TIMING.cloudLife-cloudAge)/.8));s.mesh.material.emissiveIntensity=Math.max(0,1.9-cloudAge*.65);
  s.puffs.forEach((p,i)=>{const grow=THREE.MathUtils.smoothstep(cloudAge-p.delay*.1,0,.45),roll=t*.08;
   dummy.position.set(p.x*s.scale*(.65+grow*.45)+Math.sin(i+roll)*5,p.y*s.scale*grow+Math.max(0,t-5)*3,p.z*s.scale*(.65+grow*.45));dummy.scale.setScalar(Math.max(.001,p.size*grow*s.scale));dummy.scale.y*=.82;dummy.rotation.set(0,i+t*.03,0);dummy.updateMatrix();s.mesh.setMatrixAt(i,dummy.matrix);
  });s.mesh.instanceMatrix.needsUpdate=true;
  const front=Math.max(0,t-NUCLEAR_TIMING.shockStart)*NUCLEAR_TIMING.shockSpeed;s.ring.scale.setScalar(Math.max(1,front));s.ring.material.opacity=Math.max(0,1-front/s.radius)*.8;s.ring.visible=front>0&&front<s.radius;
  const fireRadius=s.radius*THREE.MathUtils.smoothstep(t,0,NUCLEAR_TIMING.fireGrow);
  s.blast.scale.set(Math.max(.01,fireRadius),Math.max(.01,fireRadius*.48),Math.max(.01,fireRadius));s.blast.material.uniforms.time.value=t;s.blast.material.uniforms.opacity.value=Math.min(.9,t*12)*THREE.MathUtils.clamp((NUCLEAR_TIMING.fireEnd-t)/(NUCLEAR_TIMING.fireEnd-NUCLEAR_TIMING.fireGrow),0,1);s.blast.visible=t<NUCLEAR_TIMING.fireEnd;
  if(t>=Math.max(NUCLEAR_TIMING.cloudStart+NUCLEAR_TIMING.cloudLife,NUCLEAR_TIMING.shockStart+s.radius/NUCLEAR_TIMING.shockSpeed))remove(s);
 }}
 return {start,update,reset:clear,get active(){return shots.length>0;},get count(){return shots.length;}};
}
