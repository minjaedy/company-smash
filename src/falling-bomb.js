import * as THREE from 'three';

export function bombDisplayScale(camera,position,pixelHeight){
 const distance=camera.position.distanceTo(position),units=2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,pixelHeight);
 return THREE.MathUtils.clamp(units*15/3.6,1,14);
}

export function createFallingBomb(scene){
 const group=new THREE.Group(),shell=new THREE.MeshStandardMaterial({color:'#e3d8bb',metalness:.5,roughness:.3,emissive:'#bc8043',emissiveIntensity:.18});
 const accent=new THREE.MeshStandardMaterial({color:'#ef9e3b',emissive:'#e99a37',emissiveIntensity:.7,metalness:.35,roughness:.45});
 const finMat=new THREE.MeshStandardMaterial({color:'#2b3744',metalness:.45,roughness:.4});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.8,9,8,20),shell);group.add(body);
 for(const y of [-3,2.5]){const band=new THREE.Mesh(new THREE.CylinderGeometry(1.84,1.84,.7,20),accent);band.position.y=y;group.add(band);}
 for(let i=0;i<4;i++){const fin=new THREE.Mesh(new THREE.BoxGeometry(.25,3.6,5.6),finMat);fin.position.y=4.8;fin.rotation.y=i*Math.PI/2;group.add(fin);}
 const rim=new THREE.Mesh(body.geometry,new THREE.MeshBasicMaterial({color:'#ffc779',side:THREE.BackSide,transparent:true,opacity:.7,toneMapped:false}));rim.scale.set(1.1,1.025,1.1);group.add(rim);
 const points=[],trailGeometry=new THREE.BufferGeometry();trailGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(32*3),3));trailGeometry.setDrawRange(0,0);
 const trail=new THREE.Line(trailGeometry,new THREE.LineBasicMaterial({color:'#ffe0a0',transparent:true,opacity:.65,depthWrite:false,toneMapped:false}));trail.frustumCulled=false;scene.add(group,trail);
 let trailClock=0;
 return {group,update(dt,camera,pixelHeight){
  group.scale.setScalar(bombDisplayScale(camera,group.position,pixelHeight));trailClock+=dt;
  if(trailClock>.025){trailClock=0;points.push(group.position.clone());if(points.length>32)points.shift();}
  points.forEach((p,i)=>trailGeometry.attributes.position.setXYZ(i,p.x,p.y,p.z));trailGeometry.attributes.position.needsUpdate=true;trailGeometry.setDrawRange(0,points.length);
 },dispose(){
  scene.remove(group,trail);const geometries=new Set(),materials=new Set();group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());trailGeometry.dispose();trail.material.dispose();
 }};
}
