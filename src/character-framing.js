// Only the game controls reserve space. Cinematic letterbox bars are unrelated.
export function fitCharacterCamera(camera,doc,width,height){
 const header=doc.querySelector('header').getBoundingClientRect();
 const controls=doc.getElementById('gameControls').getBoundingClientRect();
 const top=header.height?Math.max(112,header.bottom+38):height*.1;
 const bottom=controls.height?Math.max(top+120,controls.top-18):height*.9;
 const available=Math.max(120,bottom-top),center=(top+bottom)/2;
 const tangent=Math.tan(camera.fov*Math.PI/360);
 const distance=Math.max(17,5.2/tangent*height/available,5.5/(width/height*tangent));
 camera.aspect=width/height;
 camera.position.set(0,4.5,distance);camera.lookAt(0,4.5,0);
 camera.setViewOffset(width,height,0,height/2-center,width,height);
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 return {distance,top,bottom};
}
