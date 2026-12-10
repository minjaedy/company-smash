const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Light, underdamped pendulum around the exact point held by the pointer.
export function stepGrip(angle,omega,pivot,acceleration,dt){
 const steps=Math.max(1,Math.ceil(dt*180)),h=dt/steps;
 for(let i=0;i<steps;i++){
  const x=-pivot.x,y=4.1-pivot.y,c=Math.cos(angle),s=Math.sin(angle);
  const rx=c*x-s*y,ry=s*x+c*y,inertia=x*x+y*y+.8;
  const torque=rx*(-22-acceleration.y*1.35)+ry*acceleration.x*1.35;
  omega=clamp((omega+torque/inertia*h)*Math.exp(-h*.42),-16,16);
  angle+=omega*h;
 }
 return {angle,omega};
}

// Each free limb has its own angular inertia instead of copying the body pose.
export function stepLimb(angle,omega,acceleration,length,dt){
 const steps=Math.max(1,Math.ceil(dt*180)),h=dt/steps;
 for(let i=0;i<steps;i++){
  const torque=-(22+acceleration.y)*Math.sin(angle)-acceleration.x*Math.cos(angle);
  omega=clamp((omega+torque*1.5/length*h)*Math.exp(-h*.65),-20,20);
  angle+=omega*h;
 }
 return {angle,omega};
}

export function stepFlex(angle,omega,target,dt,stiffness=24,damping=2.4){
 const steps=Math.max(1,Math.ceil(dt*180)),h=dt/steps;
 for(let i=0;i<steps;i++){
  const difference=Math.atan2(Math.sin(target-angle),Math.cos(target-angle));
  omega=clamp(omega+(difference*stiffness-omega*damping)*h,-20,20);
  angle+=omega*h;
 }
 return {angle,omega};
}

// No centering force and no upright spring: release carries linear/angular momentum.
export function stepFlight(state,dt){
 const damping=Math.exp(-dt*.12),angular=Math.exp(-dt*.16);
 const vx=state.vx*damping,vy=(state.vy-22*dt)*damping,omega=state.omega*angular;
 return {x:state.x+vx*dt,y:state.y+vy*dt,vx,vy,angle:state.angle+omega*dt,omega};
}
