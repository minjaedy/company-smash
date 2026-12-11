import * as THREE from 'three';
import {roadAnchors} from './city-layout.js';

export function createRoadDamage(scene){
 const anchors=roadAnchors(),marks=[],marked=new Set();
 const dark=new THREE.MeshBasicMaterial({color:'#111518',polygonOffset:true,polygonOffsetFactor:-2});
 const rim=new THREE.MeshStandardMaterial({color:'#394043',roughness:1});
 const dust=new THREE.MeshBasicMaterial({color:'#575855',transparent:true,opacity:.6,depthWrite:false});
 const crackMaterial=new THREE.LineBasicMaterial({color:'#090d10'}),cube=new THREE.BoxGeometry(1,1,1);
 function dispose(mark){scene.remove(mark.group);mark.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const g of mark.geometries)g.dispose();marked.delete(mark.key);}
 function fracture(x,z,size=7,wet=false,key=null){
  if(key!==null&&marked.has(key))return;
  if(marks.length>=180)dispose(marks.shift());
  const group=new THREE.Group(),geometries=[];group.position.set(x,.42,z);scene.add(group);
  const shape=new THREE.Shape();for(let i=0;i<22;i++){const a=i/21*Math.PI*2,r=size*(.8+Math.random()*.2);if(i===0)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();
  const surface=new THREE.ShapeGeometry(shape),hole=new THREE.Mesh(surface,wet?dust:dark);hole.rotation.x=-Math.PI/2;group.add(hole);geometries.push(surface);
  const rubble=new THREE.InstancedMesh(cube,rim,18),dummy=new THREE.Object3D();group.add(rubble);
  const vertices=[];
  for(let i=0;i<18;i++){
   const angle=i/18*Math.PI*2,radius=size*(.85+Math.random()*.2);
   dummy.position.set(Math.cos(angle)*radius,Math.random()*.5,Math.sin(angle)*radius);dummy.rotation.set((Math.random()-.5)*.6,angle,Math.random()*.5);dummy.scale.set(size*.2,.2+Math.random()*.7,size*.12);dummy.updateMatrix();rubble.setMatrixAt(i,dummy.matrix);
   if(i%2)continue;let px=Math.cos(angle)*size*.5,pz=Math.sin(angle)*size*.5;
   for(let j=1;j<5;j++){const nx=Math.cos(angle+(Math.random()-.5)*.3)*size*(.5+j*.35),nz=Math.sin(angle+(Math.random()-.5)*.3)*size*(.5+j*.35);vertices.push(px,.03,pz,nx,.03,nz);px=nx;pz=nz;}
  }
  const cracks=new THREE.BufferGeometry();cracks.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometries.push(cracks);group.add(new THREE.LineSegments(cracks,crackMaterial));
  marks.push({group,geometries,key});if(key!==null)marked.add(key);
 }
 function impact(x,z,radius){
  let hits=0;
  for(const [i,p] of anchors.entries())if(Math.hypot(p.x-x,p.z-z)<radius){fracture(p.x,p.z,Math.min(12,Math.max(5,radius*.14)),false,'blast-'+i);hits++;}
  // Direct road clicks may lie between the regularly spaced anchor points.
  if(!hits&&Math.abs(z)<20)fracture(x,z,Math.min(12,radius*.25));
 }
 function wave(previous,crest){
  if(!Number.isFinite(previous)||!Number.isFinite(crest))return;
  for(const [i,p] of anchors.entries())if(p.z>=previous&&p.z<crest)fracture(p.x,p.z,5.5,true,'wash-'+i);
 }
 function reset(){for(const mark of marks)dispose(mark);marks.length=0;marked.clear();}
 return {fracture,impact,wave,reset,get count(){return marks.length;}};
}
