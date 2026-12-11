import * as THREE from 'three';

// A curved oval decal follows the existing head rig, including turns and stretching.
export function createFaceTexture(head,features){
 const vertices=[],uvs=[],indices=[],rings=24,segments=64;
 vertices.push(0,0,1.53);uvs.push(.5,.5);
 for(let ring=1;ring<=rings;ring++)for(let i=0;i<=segments;i++){
  const r=ring/rings,a=i/segments*Math.PI*2,x=Math.cos(a)*r,y=Math.sin(a)*r;
  vertices.push(x*1.56,y*1.685,.055+1.473*Math.sqrt(Math.max(0,1-r*r)));
  uvs.push(.5+x*.5,.5+y*.5);
 }
 for(let i=0;i<segments;i++)indices.push(0,1+i,2+i);
 for(let ring=1;ring<rings;ring++)for(let i=0;i<segments;i++){
  const a=1+(ring-1)*(segments+1)+i,b=a+segments+1;
  indices.push(a,b,b+1,a,b+1,a+1);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const material=new THREE.MeshBasicMaterial({toneMapped:false});
 const mesh=new THREE.Mesh(geometry,material);mesh.position.copy(head.position);mesh.visible=false;head.parent.add(mesh);
 let texture=null;const visibility=features.map(part=>part.visible);
 function clear(){texture?.dispose();texture=null;material.map=null;material.needsUpdate=true;mesh.visible=false;features.forEach((part,i)=>part.visible=visibility[i]);}
 return {mesh,get active(){return !!texture;},apply(canvas){
  texture?.dispose();texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  material.map=texture;material.needsUpdate=true;mesh.visible=true;features.forEach(part=>part.visible=false);
 },clear,dispose(){clear();mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
