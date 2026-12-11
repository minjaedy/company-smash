export const BOMBARDMENT_MISSILE_LIFE=.75;
export const BOMBARDMENT_LAUNCH_GAP=.035;

// Arcade choreography: three formations cover the whole fictional city.
export function fleetPosition(flight,age){
 return {x:flight.startX+flight.offsetX+age*flight.speed,y:flight.altitude,z:flight.z};
}

export function createBombardmentPlan(buildings){
 const available=buildings.filter(b=>!b.down&&!b.sweeping);
 if(!available.length)return {missiles:[],flights:[],bombs:[],missileStart:0,duration:0};
 const xs=available.map(b=>b.x),zs=available.map(b=>b.z);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 const centerZ=(minZ+maxZ)/2,depth=Math.max(120,maxZ-minZ),startX=minX-240,speed=(maxX-minX+580)/8;
 const flights=[],missiles=[],bombs=[];
 const groups=[{id:'center',z:0,count:7,behind:0},{id:'left',z:-depth*.39,count:3,behind:95},{id:'right',z:depth*.39,count:3,behind:95}];
 for(const group of groups)for(let i=0;i<group.count;i++){
  const rank=Math.ceil(i/2),side=i===0?0:i%2?-1:1,offsetZ=side*rank*depth*.043;
  flights.push({group:group.id,sonic:i===0,startX,speed,offsetX:-group.behind-rank*30,z:centerZ+group.z+offsetZ,altitude:158+rank*3,life:9.5});
 }
 const fleetExit=(maxX+120-startX-Math.min(...flights.map(f=>f.offsetX)))/speed;
 for(const f of flights)f.life=fleetExit;
 const nearest=(x,z,pool)=>pool.reduce((best,b)=>!best||Math.hypot(b.x-x,b.z-z)<Math.hypot(best.x-x,best.z-z)?b:best,null);
 // Every remaining building belongs to one missile cell; even the far corners are covered.
 const cells=new Map();
 for(const b of available){
  const col=Math.min(7,Math.floor((b.x-minX)/Math.max(1,maxX-minX)*8));
  const row=Math.min(5,Math.floor((b.z-minZ)/Math.max(1,maxZ-minZ)*6));
  const key=col+':'+row;if(!cells.has(key))cells.set(key,{col,row,targets:[]});cells.get(key).targets.push(b);
  const plane=flights.reduce((best,f)=>!best||Math.abs(f.z-b.z)<Math.abs(best.z-b.z)?f:best,null);
  const delay=(b.x-55-startX-plane.offsetX)/speed;
  bombs.push({target:b,plane,x:b.x,z:b.z,delay,life:1.05});
 }
 const missileStart=Math.max(fleetExit,...bombs.map(b=>b.delay+b.life))+.05;
 const rowOrder=[0,5,1,4,2,3];
 for(const cell of [...cells.values()].sort((a,b)=>a.col-b.col||rowOrder.indexOf(a.row)-rowOrder.indexOf(b.row))){
  const x=minX+(maxX-minX)*(cell.col+.5)/8,z=minZ+(maxZ-minZ)*(cell.row+.5)/6;
  const target=nearest(x,z,cell.targets);
  missiles.push({target,targets:cell.targets,x:target.x,z:target.z,delay:missileStart+missiles.length*BOMBARDMENT_LAUNCH_GAP,life:BOMBARDMENT_MISSILE_LIFE});
 }
 return {missiles,flights,bombs,missileStart,duration:Math.max(fleetExit,...bombs.map(b=>b.delay+b.life),...missiles.map(m=>m.delay+m.life))+.2};
}
