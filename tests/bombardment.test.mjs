import test from 'node:test';
import assert from 'node:assert/strict';
import {createBombardmentPlan,fleetPosition} from '../src/bombardment.js';
const city=()=>Array.from({length:168},(_,i)=>({x:-490+(i%28)*36,z:[-255,-150,-45,45,150,255][Math.floor(i/28)],down:false}));
test('central seven and two wing groups of three keep formation throughout the pass',()=>{
 const p=createBombardmentPlan(city());
 assert.deepEqual(['center','left','right'].map(g=>p.flights.filter(f=>f.group===g).length),[7,3,3]);
 const lead=p.flights[0];
 for(const f of p.flights){
  for(const t of [0,3,7,12]){const a=fleetPosition(f,t),b=fleetPosition(lead,t);assert.ok(Math.abs(a.x-b.x-(f.offsetX-lead.offsetX))<1e-8);assert.equal(a.z-b.z,f.z-lead.z);}
  assert.ok(fleetPosition(f,0).x<-490);assert.ok(fleetPosition(f,f.life).x>482);
 }
});
test('missiles and fleet bombs each cover every building exactly once including corners',()=>{
 const buildings=city(),p=createBombardmentPlan(buildings);
 for(const hits of [p.missiles.flatMap(m=>m.targets),p.bombs.map(b=>b.target)]){
  assert.equal(hits.length,buildings.length);assert.equal(new Set(hits).size,buildings.length);for(const b of buildings)assert.ok(hits.includes(b));
 }
 assert.ok(p.missiles.length<=48);assert.ok(p.duration<13);
 for(const b of p.bombs){const from=fleetPosition(b.plane,b.delay);assert.ok(Math.abs(from.x-(b.x-55))<1e-8);assert.ok(b.delay>0&&b.delay+b.life<p.duration);}
 for(let t=0;t<p.duration;t+=.05)assert.ok(p.missiles.filter(m=>m.delay<=t&&m.delay+m.life>t).length<=22);
});
test('destroyed and swept buildings are excluded and empty or narrow scenes remain finite',()=>{
 const b=city();b[0].down=true;b[1].sweeping=true;
 const p=createBombardmentPlan(b);assert.equal(p.bombs.length,166);assert.ok(!p.missiles.flatMap(m=>m.targets).includes(b[0]));
 assert.deepEqual(createBombardmentPlan([]),{missiles:[],flights:[],bombs:[],missileStart:0,duration:0});
 const one=createBombardmentPlan([{x:0,z:0}]);assert.equal(one.missiles.length,1);assert.equal(one.bombs.length,1);assert.ok(Number.isFinite(one.duration));
});

test('the entire fleet leaves and every dropped bomb lands before the missile phase begins',()=>{
 const p=createBombardmentPlan(city());
 const lastBomb=Math.max(...p.bombs.map(b=>b.delay+b.life)),lastPlane=Math.max(...p.flights.map(f=>f.life));
 const firstMissile=Math.min(...p.missiles.map(m=>m.delay));
 assert.ok(firstMissile>lastBomb);assert.ok(firstMissile>lastPlane);assert.equal(firstMissile,p.missileStart);
 assert.ok(p.duration>Math.max(...p.missiles.map(m=>m.delay+m.life)));
});

test('missile launches begin immediately after the fleet and finish in a rapid salvo',()=>{
 const p=createBombardmentPlan(city());
 const fleetEnd=Math.max(...p.flights.map(f=>f.life),...p.bombs.map(b=>b.delay+b.life));
 assert.ok(p.missileStart-fleetEnd<=.051);assert.ok(p.missiles.at(-1).delay-p.missiles[0].delay<1.7);
 assert.ok(Math.max(...p.missiles.map(m=>m.delay+m.life))-p.missileStart<2.5);
});
