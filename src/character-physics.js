// Planar rigid-body pendulum around the actual point held by the pointer.
export function stepGrip(angle,omega,pivot,acceleration,dt){
 const x=-pivot.x,y=4.1-pivot.y,c=Math.cos(angle),s=Math.sin(angle);
 const rx=c*x-s*y,ry=s*x+c*y,inertia=x*x+y*y+2.4;
 const torque=rx*(-18-acceleration.y)+ry*acceleration.x;
 omega+=(torque/inertia-omega*1.35)*dt;
 omega=Math.max(-9,Math.min(9,omega));
 return {angle:angle+omega*dt,omega};
}
