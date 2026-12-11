import * as THREE from 'three';

// Visual game damage, expressed as remaining height; unrelated to structural engineering.
export function nextAirDamage(remaining,kind,strength=1){
 const power=THREE.MathUtils.clamp(Number.isFinite(strength)?strength:1,.6,2.5);
 const rates={jet:.065,heli:.045,missile:.115,lightning:.028,water:.06};
 const next=Math.max(0,remaining-(rates[kind]??.045)*power);
 return next<=.12?0:next;
}

export function createBuildingDamage({renderer,scene,buildings,targets,boxGeometry,concrete,dark,emit,addFragment,onCollapse,onImpact,copperBuilding}){
 renderer.localClippingEnabled=true;
 const clamp=THREE.MathUtils.clamp,rand=(a,b)=>a+Math.random()*(b-a);
 function prepare(b){
  if(b.damage)return b.damage;
  const plane=new THREE.Plane(new THREE.Vector3(0,-1,0),b.h+.3);
  const materials=[];
  b.group.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const original=mesh.material,originals=Array.isArray(original)?original:[original];
   const copies=originals.map(source=>{const copy=source.clone();copy.clippingPlanes=[plane];copy.clipShadows=true;return copy;});
   mesh.material=Array.isArray(original)?copies:copies[0];materials.push({mesh,original,originals,copies});
  });
  // A solid broken top closes the clipped shell; the standing floors are not squashed.
  const roof=new THREE.Group();roof.position.set(b.x,b.h+.3,b.z);scene.add(roof);
  const cap=new THREE.Mesh(boxGeometry,concrete);cap.scale.set(b.w,.55,b.d);cap.castShadow=true;cap.receiveShadow=true;cap.userData.building=b;roof.add(cap);targets.push(cap);
  // A citywide pass exposes every roof: batch rubble instead of adding 16 draw calls each.
  const rubbleMeshes=[new THREE.InstancedMesh(boxGeometry,concrete,10),new THREE.InstancedMesh(boxGeometry,dark,6)],counts=[0,0],rubble=new THREE.Object3D();
  for(let i=0;i<16;i++){
   const index=i%3?0:1;
   rubble.scale.set(rand(.6,2.5),rand(.35,1.1),rand(.5,2.2));rubble.position.set(rand(-b.w*.43,b.w*.43),rand(.1,.6),rand(-b.d*.43,b.d*.43));rubble.rotation.set(rand(-.3,.3),rand(0,Math.PI),rand(-.3,.3));rubble.updateMatrix();rubbleMeshes[index].setMatrixAt(counts[index]++,rubble.matrix);
  }
  for(const mesh of rubbleMeshes){mesh.instanceMatrix.needsUpdate=true;roof.add(mesh);}
  roof.visible=false;
  return b.damage={remaining:1,height:b.h,from:b.h,to:b.h,age:1,plane,materials,roof,cap,rubbleMeshes,hits:0};
 }
 function shedBand(b,top,bottom,x,z){
  const nx=clamp(Math.round(b.w/5),3,8),nz=clamp(Math.round(b.d/5),3,8),ny=clamp(Math.ceil((top-bottom)/3),1,4);
  for(let y=0;y<ny;y++)for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
   const outer=i===0||i===nx-1||k===0||k===nz-1;if(!outer&&Math.random()>.24)continue;
   const px=b.x+(i+.5-nx/2)*b.w/nx,pz=b.z+(k+.5-nz/2)*b.d/nz,py=bottom+(y+.5)*(top-bottom)/ny+.3;
   const dx=px-x,dz=pz-z,len=Math.max(1,Math.hypot(dx,dz));
   addFragment(outer?(b===copperBuilding?3:2):0,{pos:new THREE.Vector3(px,py,pz),v:new THREE.Vector3(dx/len*rand(4,13),rand(-3,6),dz/len*rand(4,13)),rot:new THREE.Vector3(),spin:new THREE.Vector3(rand(-3,3),rand(-3,3),rand(-3,3)),size:new THREE.Vector3(b.w/nx*rand(.5,.85),Math.max(.4,(top-bottom)/ny*rand(.5,.85)),b.d/nz*rand(.5,.85)),age:0});
  }
 }
 function hit(b,kind,strength,x,z){
  if(!b||b.down||b.sweeping)return false;
  const d=prepare(b),oldTop=d.to,next=nextAirDamage(d.remaining,kind,strength);d.hits++;d.remaining=next;
  const contactX=clamp(x,b.x-b.w*.4,b.x+b.w*.4),contactZ=clamp(z,b.z-b.d*.4,b.z+b.d*.4);
  onImpact(contactX,d.height,contactZ,kind);
  if(next===0){onCollapse(b,{x:contactX,z:contactZ},.55);return true;}
  const bottom=b.h*next;
  shedBand(b,oldTop,bottom,contactX,contactZ);
  d.from=d.height;d.to=bottom;d.age=0;d.roof.visible=true;
  emit(contactX,oldTop,contactZ,10,3.8,'dust',1.4);
  emit(b.x,bottom,b.z,7,3,'smoke',.7);
  return true;
 }
 function update(dt){for(const b of buildings){const d=b.damage;if(!d||b.down)continue;
  if(d.age<1){d.age=Math.min(1,d.age+dt/.34);const eased=1-(1-d.age)**2;d.height=THREE.MathUtils.lerp(d.from,d.to,eased);d.plane.constant=d.height+.3;d.roof.position.y=d.height+.35;}
 }}
 function syncLighting(){for(const b of buildings)if(b.damage)for(const entry of b.damage.materials)entry.copies.forEach((copy,i)=>{if(copy.emissive)copy.emissiveIntensity=entry.originals[i].emissiveIntensity;});}
 function detachRoof(b){if(b.damage)b.damage.roof.visible=false;}
 function reset(){for(const b of buildings){const d=b.damage;if(!d)continue;scene.remove(d.roof);d.rubbleMeshes.forEach(mesh=>mesh.dispose());const index=targets.indexOf(d.cap);if(index>=0)targets.splice(index,1);for(const entry of d.materials){entry.mesh.material=entry.original;entry.copies.forEach(copy=>copy.dispose());}delete b.damage;}}
 return {hit,update,reset,syncLighting,detachRoof,height:b=>b.damage?.height??b.h};
}
