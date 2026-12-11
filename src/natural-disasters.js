import * as THREE from 'three';
import {MAP_SCALE} from './city-layout.js';
import {createTsunamiSurface} from './water-wave.js';

export const TSUNAMI={width:820*MAP_SCALE,height:135,start:-285*MAP_SCALE,speed:18,life:35*MAP_SCALE};
export function waveReachesBuilding(crest,previous,b,centerX=0){
 return Math.abs(b.x-centerX)<TSUNAMI.width/2+b.w/2&&crest>=b.z-b.d*.5&&previous<b.z+b.d*.5;
}
export function createNaturalDisasters({scene,buildings,damage,emit,flash,thunder,sweep}){
 const storms=[],waves=[],bolts=[];let clock=0,totalStrikes=0,totalSwept=0;
 function wave(x,z,power){
  const surface=createTsunamiSurface(TSUNAMI.width,TSUNAMI.height),group=surface.group;scene.add(group);
  const w={surface,group,x,z,power,age:0,crest:z+TSUNAMI.start,hit:new Set()};
  group.position.set(x,0,w.crest);waves.push(w);return w;
 }
 function lightning(b,x,z,power){
  totalStrikes++;
  const end=new THREE.Vector3(b?.x??x,b?damage.height(b)+.7:1,b?.z??z),points=[];
  for(let i=0;i<=9;i++){const t=i/9;points.push(new THREE.Vector3(end.x+(1-t)*(Math.random()-.5)*35,210*(1-t)+end.y*t,end.z+(1-t)*(Math.random()-.5)*26));}
  const group=new THREE.Group(),coreMaterial=new THREE.MeshBasicMaterial({color:'#effcff'}),glowMaterial=new THREE.MeshBasicMaterial({color:'#83bfff',transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false});
  const curve=new THREE.CatmullRomCurve3(points,false,'catmullrom',0);
  const coreGeo=new THREE.TubeGeometry(curve,40,.32,5,false),glowGeo=new THREE.TubeGeometry(curve,40,1.35,5,false);group.add(new THREE.Mesh(coreGeo,coreMaterial),new THREE.Mesh(glowGeo,glowMaterial));
  const branchGeometry=new THREE.BufferGeometry().setFromPoints([points[3],points[3].clone().add(new THREE.Vector3(20,-18,8)),points[3].clone().add(new THREE.Vector3(37,-34,4))]);const branchMaterial=new THREE.LineBasicMaterial({color:'#c6e8ff'});group.add(new THREE.Line(branchGeometry,branchMaterial));
  const light=new THREE.PointLight('#b3dbff',200,180,1.5);light.position.copy(end).add(new THREE.Vector3(0,10,0));group.add(light);scene.add(group);
  bolts.push({group,age:0,geometries:[coreGeo,glowGeo,branchGeometry],materials:[coreMaterial,glowMaterial,branchMaterial]});
  flash(.13);thunder(.3);emit(end.x,end.y,end.z,8,3,'fire',.8);if(b)damage.hit(b,'lightning',power,end.x,end.z);
 }
 function start(x,z,power,selected){
  if(waves.length>=1)return null;
  const candidates=buildings.filter(b=>!b.down).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
  storms.push({x,z,power,selected,candidates,next:clock+2,index:0,end:clock+TSUNAMI.life});const w=wave(x,z,power);
  for(let i=0;i<10;i++)emit(x+(i-5)*50,190,z-120,4,23,'cloud',.2,3);
  thunder(.7);return {position:()=>new THREE.Vector3(x,TSUNAMI.height*.8,w.crest+20)};
 }
 function disposeBolt(b){scene.remove(b.group);b.geometries.forEach(g=>g.dispose());b.materials.forEach(m=>m.dispose());}
 function disposeWave(w){scene.remove(w.group);w.surface.dispose();}
 function update(dt){
  clock+=dt;
  for(let i=storms.length-1;i>=0;i--){const s=storms[i];if(clock>s.end){storms.splice(i,1);continue;}if(clock>=s.next){
   const available=s.candidates.filter(b=>!b.down),b=s.index%4===0&&s.selected&&!s.selected.down?s.selected:available[s.index%Math.max(1,available.length)];
   lightning(b,s.x+(Math.random()-.5)*300,s.z+(Math.random()-.5)*220,s.power);s.index++;s.next=clock+.65+Math.random()*.4;
  }}
  for(let i=bolts.length-1;i>=0;i--){const b=bolts[i];b.age+=dt;b.group.visible=b.age<.12;if(b.age>.3){disposeBolt(b);bolts.splice(i,1);}}
  for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.age+=dt;const previous=w.crest;w.crest=w.z+TSUNAMI.start+w.age*TSUNAMI.speed;
   w.group.position.set(w.x,0,w.crest);const envelope=Math.min(1,Math.max(0,(TSUNAMI.life-w.age)/4));w.surface.update(w.age,envelope);
   for(const b of buildings)if(!b.down&&!w.hit.has(b)&&waveReachesBuilding(w.crest,previous,b,w.x)){w.hit.add(b);totalSwept++;sweep(b,w.power);emit(b.x,7,b.z,7,7,'cloud',1);}
   if(w.age>TSUNAMI.life){disposeWave(w);waves.splice(i,1);}
  }
 }
 function reset(){storms.length=0;bolts.forEach(disposeBolt);bolts.length=0;waves.forEach(disposeWave);waves.length=0;totalStrikes=totalSwept=0;}
 return {start,update,reset,get active(){return storms.length+waves.length;},get lightningCount(){return totalStrikes;},get sweptCount(){return totalSwept;},get crest(){return waves[0]?.crest??null;}};
}
