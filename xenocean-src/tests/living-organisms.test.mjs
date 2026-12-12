// Deterministic tests of the actual native creature code and organisms module.
// The material grid is held static to isolate behavioural causes. Browser tests
// separately exercise the complete falling-sand application and renderer.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';

const src=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const core=fs.readFileSync(path.join(src,'core.html'),'utf8');
const between=(a,b)=>{const i=core.indexOf(a),j=core.indexOf(b,i+a.length);if(i<0||j<0)throw Error('missing core boundary '+a);return core.slice(i,j);};
const native=between('// ---------- critters (entities, not grid cells) ----------','function crTick(currentsActive)');
const pose=between('function crPreparePose(c)','function crDraw()');
const code=fs.readFileSync(path.join(src,'env/organisms.js'),'utf8');
const maths=Object.create(Math);let rng=23;
maths.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
const context={assert,console,Math:maths,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,Float32Array,DataView,Set,Map,WeakMap,performance,resetRng:()=>{rng=23;},RESULTS:[]};
const bootstrap=`
const EMPTY=0,SOIL=1,SAND=2,WATER=3,SEED=4,STEM=5,FROND=6,BLOOM=7,ROCK=8,VINE=9,GLOW=10,FUNGUS=11,CACTUS=12,REED=13,CRYSTAL=14,PETAL=15,POD=16,CORAL=17,TENDRIL=18,LILY=19,THORN=20;
const W=240,H=160,N=W*H,world=new Uint8Array(N),envProt=new Uint8Array(N),envSub=new Uint8Array(N),envRegion=new Uint8Array(N);
const age=new Uint16Array(N),wet=new Uint8Array(N),sun=new Uint8Array(N),gene=new Uint8Array(N),vx=new Float32Array(N),vy=new Float32Array(N),moved=new Uint8Array(N);
const ix=(x,y)=>x+y*W,inb=(x,y)=>x>=0&&x<W&&y>=0&&y<H,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=n=>Math.floor(Math.random()*n),hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const P={eraOn:0,crOn:1,crHunt:0,crFerocity:1,crSpeed:1,simHz:60,crGraze:1,crPoll:1,crDrain:0,crDrink:0,crCap:400,crSpawn:0};
let nativeWriteBlocked=false;
const radialPlants=()=>false,plantFrame=()=>({sx:1,sy:0}),toast=()=>{},set=(x,y,t)=>{if(inb(x,y)&&!envProt[ix(x,y)]&&!nativeWriteBlocked)world[ix(x,y)]=t;},burnTimer=new Uint8Array(N),burnIgnite=()=>{};
let score=0,frame=0,envOrganisms=null,envLivingPhysics=null;
const envEco={reefVisit:(c,x,y)=>!envProt[ix(x,y)],birth:()=>true,canMove:(a,b)=>!envProt[a]&&!envProt[b]};
const nutrient=new Float32Array(N),chem=new Float32Array(N),light=new Float32Array(N);
const events=new Map(),ledger=new Map();
const fields={active:true,has:k=>['nutrient','chem','light'].includes(k),at:(k,x,y)=>({nutrient,chem,light})[k]?.[ix(clamp(Math.floor(x),0,W-1),clamp(Math.floor(y),0,H-1))]||0,
 get:k=>({nutrient,chem,light})[k],coarseIndex:(x,y)=>ix(clamp(Math.floor(x),0,W-1),clamp(Math.floor(y),0,H-1)),
 add:(k,x,y,d)=>{const a=({nutrient,chem,light})[k],i=ix(clamp(Math.floor(x),0,W-1),clamp(Math.floor(y),0,H-1)),v=a[i],n=clamp(v+d,0,1);a[i]=n;return a[i]-v;}};
const ENV={seed:731,tick:0,simTime:0,scene:{id:'test-world',env:{living:{enabled:true}}},features:{abiotic:false},modules:{fields},speciesProfiles:new Map(),
 hashSeed:(...xs)=>{let h=2166136261;for(const x of xs)for(const c of String(x)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h;},
 account:(resource,delta,cause)=>ledger.set(resource,(ledger.get(resource)||0)+delta),
 on:(e,fn)=>{if(!events.has(e))events.set(e,[]);events.get(e).push(fn);},register:(k,a)=>ENV.modules[k]=a};
${native}
${pose}
(function(){'use strict';${code}\n})();
const API=ENV.modules.organisms;
const type=id=>crTypes.find(s=>s.id===id);
const actor=(id,x=100,y=75)=>crMakeActor(typeof id==='string'?type(id):id,x,y,0,1);
const reset=()=>{
 resetRng();crActors.length=0;crEffects.length=0;world.fill(WATER);envProt.fill(0);vx.fill(0);vy.fill(0);nutrient.fill(.5);chem.fill(.25);light.fill(.75);
 ENV.tick=0;ENV.simTime=0;ENV.scene={id:'test-world',env:{living:{enabled:true}}};P.crHunt=0;P.crSpeed=1;P.crCap=400;nativeWriteBlocked=false;ledger.clear();API.reset();
};
const step=(n=1)=>{for(let k=0;k<n;k++){
 const dt=1/P.simHz;ENV.tick++;ENV.simTime+=dt;for(const c of crActors)c.age+=dt;
 crBuckets();API.beginTick(dt);for(const c of crActors)if(!c.dead&&!c.fade)crSteer(c,false);
 for(const c of crActors)if(!c.dead&&!c.fade){crMove(c);API.afterMove(c,dt);}
 for(const f of events.get('postStep')||[])f(dt);
}};
const check=(name,fn)=>{const evidence=fn();RESULTS.push({name,pass:true,...(evidence?{evidence}:{})});console.log('PASS',name);};
`;
vm.runInNewContext(bootstrap+`
check('all sixteen companions have differentiated reusable profiles and unchanged silhouettes',()=>{
 reset();const profiles=new Set();
 for(const s of crTypes.filter(s=>s.reefCritter)){
   const before=s.pixels.map(p=>[p.x,p.y]);const p=API.profileFor(s);assert.ok(p.role&&p.family&&p.wake);
   profiles.add(JSON.stringify(p));assert.deepEqual(s.pixels.map(p=>[p.x,p.y]),before);
 }
 assert.equal(profiles.size,16);assert.equal(crTypes.filter(s=>s.reefCritter).length,16);
});
check('malformed optional capability coefficients are normalised before entering the hot path',()=>{
 reset();const s={...type('guppy'),id:'profile-normalisation',livingProfile:{social:Infinity,flow:NaN,rest:-10,shelter:'invalid',territory:Infinity,depth:[NaN,-2],period:0,impulse:999}};
 const p=API.profileFor(s);assert.ok(Number.isFinite(p.social+p.flow+p.rest+p.shelter+p.depth[0]+p.depth[1]));assert.ok(p.depth[1]>=p.depth[0]);assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.depth));
 const c=actor(s,100,75);crActors.push(c);step(120);assert.ok(Number.isFinite(c.x+c.y+c.dx+c.dy));
});
check('same initial organism travels a different measured trajectory when sensing is disabled',()=>{
 function run(sensing){reset();API.setOption('social',false);API.setOption('resources',false);API.setOption('sensing',sensing);
  vx.fill(.65);const c=actor('mossballfish',110,80);c.motionPhase=0;c.bendTicks=9999;crActors.push(c);step(360);return [c.x,c.y,c.living.flowU];}
 const on=run(true),off=run(false);assert.ok(Math.hypot(on[0]-off[0],on[1]-off[1])>8,JSON.stringify({on,off}));assert.ok(on[2]>.6);assert.equal(off[2],0);
});
check('mixed clown-family affinity changes real relative trajectories and OFF clears cached influence',()=>{
 function run(social){reset();API.setOption('social',social);API.setOption('sensing',false);API.setOption('resources',false);
  const a=actor('clownfish',90,75),b=actor('skunkclown',116,75);a.motionPhase=b.motionPhase=0;a.bendTicks=b.bendTicks=9999;crActors.push(a,b);step(300);
  return {a:[a.x,a.y],b:[b.x,b.y],mixed:API.snapshot().mixedDecisions};}
 const on=run(true),off=run(false);assert.ok(on.mixed>0);assert.equal(off.mixed,0);assert.ok(Math.hypot(on.a[0]-off.a[0],on.a[1]-off.a[1])+Math.hypot(on.b[0]-off.b[0],on.b[1]-off.b[1])>3,JSON.stringify({on,off}));
 API.setOption('social',false);for(const c of crActors)assert.equal(c.living.socialX,0);
});
check('local wet-refuge search rejects an inaccessible reservoir across a sealed wall',()=>{
 reset();world.fill(EMPTY);for(let y=0;y<H;y++)for(let x=120;x<W;x++)world[ix(x,y)]=WATER;
 for(let y=0;y<H;y++){world[ix(116,y)]=ROCK;envProt[ix(116,y)]=1;}
 const c=actor('guppy',100,75);crActors.push(c);API.beginTick(1/60);
 assert.equal(API.navigation.findRefuge(c),false);assert.equal(c.living.routeLength,0);
 assert.equal(API.navigation.segmentOpen(c,100,75,140,75),false);
 step(240);assert.ok(c.x<116-c.s.right,'native collision and steering keep fish on its side');
});
check('social affinity and threat perception do not act through an opaque divider',()=>{
 reset();const a=actor('clownfish',95,75),b=actor('skunkclown',125,75),hunter=actor('nanoshark',128,85);
 for(let y=0;y<H;y++)world[ix(112,y)]=ROCK;
 crActors.push(a,b,hunter);step();assert.equal(a.living.neighbours,0);assert.equal(a.living.mixed,0);assert.equal(a.living.socialX,0);assert.equal(a.living.alarm,0);
});
check('disturbance escape follows the accessible quieter direction and sensing OFF removes it',()=>{
 const previous=ENV.modules.livingPhysics;
 try{
  function run(direction,sensing){reset();API.setOption('social',false);API.setOption('resources',false);API.setOption('sensing',sensing);
   ENV.modules.livingPhysics={sample:(c,o)=>Object.assign(o,{wet:1,fraction:1,u:0,v:0,gx:0,gy:0,disturbance:1,disturbanceX:direction,disturbanceY:0,nutrient:.5})};
   const c=actor('pufferfish',120,75);c.heading=0;crActors.push(c);step(240);return {x:c.x,y:c.y,alarm:c.living.alarm,tx:c.living.threatX};}
  const left=run(-1,true),right=run(1,true),off=run(-1,false);
  assert.ok(left.x<115&&right.x>125,JSON.stringify({left,right,off}));assert.ok(left.tx<0&&right.tx>0);assert.equal(off.alarm,0);assert.equal(off.tx,0);
 }finally{if(previous)ENV.modules.livingPhysics=previous;else delete ENV.modules.livingPhysics;}
});
check('wet-refuge search finds a real route around a short obstruction',()=>{
 reset();world.fill(EMPTY);for(let y=40;y<120;y++)for(let x=124;x<180;x++)world[ix(x,y)]=WATER;
 for(let y=69;y<=80;y++){world[ix(113,y)]=ROCK;envProt[ix(113,y)]=1;}
 const c=actor('pixelfry',100,75);crActors.push(c);API.beginTick(1/60);
 assert.equal(API.navigation.findRefuge(c),true);assert.ok(c.living.routeLength>1);
 let x=c.x,y=c.y;for(let j=0;j<c.living.routeLength;j++){const xx=c.living.route[2*j],yy=c.living.route[2*j+1];assert.ok(API.navigation.segmentOpen(c,x,y,xx,yy));x=xx;y=yy;}
 assert.equal(world[ix(Math.floor(x),Math.floor(y))],WATER);
});
check('a zero local alarm gradient can still reach quieter native water around an obstruction',()=>{
 const previous=ENV.modules.livingPhysics;
 try{
  reset();API.setOption('social',false);API.setOption('resources',false);
  const disturbanceAt=(x,y)=>x>=124?0:1;
  ENV.modules.livingPhysics={disturbanceAt,sample:(c,o)=>Object.assign(o,{wet:1,fraction:1,u:0,v:0,gx:0,gy:0,disturbance:disturbanceAt(c.x,c.y),disturbanceX:0,disturbanceY:0,nutrient:0})};
  const s={...type('pixelfry'),id:'quiet-water-resident',livingProfile:{role:'shelter',territory:0,social:0,shelter:.9,depth:[.05,.95]}};
  const c=actor(s,100,75);crActors.push(c);
  for(let y=69;y<=80;y++){world[ix(113,y)]=ROCK;envProt[ix(113,y)]=1;}
  let arrival=null,overlaps=0;
  for(let k=0;k<600;k++){step();if(arrival===null&&c.x>=124)arrival=ENV.simTime;
   for(const q of s.pixels){const i=crPixelIndex(s,c.x,c.y,c.facing<0,q);if(i>=0&&envProt[i])overlaps++;}}
  assert.ok(arrival!==null,JSON.stringify({x:c.x,y:c.y,stats:API.snapshot()}));assert.equal(overlaps,0);
  return {quieterWaterArrival:arrival,protectedOverlaps:overlaps,routesFound:API.snapshot().routesFound,peakQueryNodes:API.snapshot().peakNavNodes};
 }finally{if(previous)ENV.modules.livingPhysics=previous;else delete ENV.modules.livingPhysics;}
});
check('resource-driven feeding consumes actual field content and OFF removes the sink',()=>{
 reset();const c=actor('driftjelly',100,75);crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;c.living.mode='feed';c.living.activity='feed';c.living.commitUntil=99;c.living.nextDecision=99;
 const initial=nutrient[ix(100,75)],h=c.living.hunger;
 for(let n=0;n<120;n++)API.afterMove(c,1/60);
 assert.ok(nutrient[ix(100,75)]<initial-.01);assert.ok(c.living.hunger<h);assert.ok(API.snapshot().resourceUptake>.01);
 API.setOption('resources',false);const off=nutrient[ix(100,75)];for(let n=0;n<120;n++)API.afterMove(c,1/60);assert.equal(nutrient[ix(100,75)],off);
 const s=API.snapshot();assert.ok(Math.abs(s.reserve+s.respired-s.initialReserve-s.resourceUptake)<1e-6);
});
check('a hungry displaced resident returns to a genuinely observed feeding patch',()=>{
 reset();API.setOption('social',false);nutrient.fill(0);
 for(let y=63;y<=87;y++)for(let x=68;x<=92;x++)nutrient[ix(x,y)]=.35;
 const c=actor('guppy',80,75);crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;step();
 assert.ok(c.living.foodSeen>=0);const before=API.snapshot().resourceUptake;
 c.x=140;c.living.lastX=140;c.living.nextDecision=-1;c.living.goalUntil=0;c.living.commitUntil=0;c.living.hunger=.9;
 let closest=Infinity,sawSearch=false;
 for(let k=0;k<1800;k++){step();closest=Math.min(closest,Math.hypot(c.x-80,c.y-75));sawSearch||=c.living.activity==='forage';}
 assert.ok(sawSearch);assert.ok(closest<12,JSON.stringify({closest,stats:API.snapshot()}));assert.ok(API.snapshot().resourceUptake>before+.02);
 assert.ok(API.snapshot().patchReturns>0);assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-6);
 return {closestDistance:closest,resourceUptake:API.snapshot().resourceUptake-before,patchReturns:API.snapshot().patchReturns,reserveResidual:API.snapshot().reserveResidual};
});
check('dedicated native grazers and filterers have distinct measured dissolved-food responses',()=>{
 reset();API.setOption('social',false);const grazer=actor('mossmunch',80,75),filterer=actor('driftjelly',155,75);crActors.push(grazer,filterer);API.beginTick(1/60);
 grazer.living.hunger=filterer.living.hunger=.9;step(120);
 assert.equal(API.profileFor(grazer.s).forage,'none');assert.equal(grazer.living.reserve,.18);assert.equal(grazer.living.foodSeen,-Infinity);assert.equal(grazer.living.localFood,0);
 assert.ok(filterer.living.reserve>.18);assert.ok(API.snapshot().resourceUptake>0);assert.ok(grazer.living.hunger>filterer.living.hunger);
 assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-12);
 return {grazerReserve:grazer.living.reserve,filtererReserve:filterer.living.reserve,fieldUptake:API.snapshot().resourceUptake,grazerFieldMemory:API.inspect(grazer).foodMemorySeconds,residual:API.snapshot().reserveResidual};
});
check('local depletion starts bounded exploration and replenishment resumes real feeding',()=>{
 reset();API.setOption('social',false);const c=actor('guppy',100,75);crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;step();
 const observedX=c.living.foodX;nutrient.fill(0);c.living.nextDecision=-1;c.living.goalUntil=0;step();
 assert.ok(API.snapshot().foodDepletions>0);assert.equal(c.living.foodSeen,-Infinity);
 const start={x:c.x,y:c.y};step(600);const travelled=Math.hypot(c.x-start.x,c.y-start.y);assert.ok(travelled>8);
 const before=API.snapshot().resourceUptake;nutrient.fill(.4);step(300);assert.ok(API.snapshot().resourceUptake>before+.01);
 API.setOption('resources',false);const off=API.snapshot().resourceUptake;step(120);assert.equal(API.snapshot().resourceUptake,off);assert.equal(API.inspect(c).foodMemorySeconds,0);
 return {originalObservedPatchX:observedX,searchDisplacement:travelled,depletionEvents:API.snapshot().foodDepletions,replenishedUptake:off-before,disabledUptake:API.snapshot().resourceUptake-off};
});
check('an interrupted territorial return allows a complete feeding cycle before resuming',()=>{
 reset();API.setOption('social',false);const c=actor('seahorse',70,75);crActors.push(c);API.beginTick(1/60);c.x=130;c.living.lastX=130;
 c.living.returning=true;c.living.hunger=.9;c.living.mode='return';c.living.nextDecision=-1;
 step();assert.equal(c.living.mode,'feed');c.living.hunger=.6;c.living.commitUntil=0;c.living.nextDecision=-1;step();assert.equal(c.living.mode,'feed');
 c.living.hunger=.25;c.living.commitUntil=0;c.living.nextDecision=-1;step();assert.equal(c.living.mode,'return');assert.ok(c.living.returning);
});
check('protection prevents resource consumption and perception paths crossing protected terrain',()=>{
 reset();const c=actor('catfish',100,75);crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;c.living.mode='feed';envProt[ix(100,75)]=1;
 const before=nutrient[ix(100,75)];API.afterMove(c,1);assert.equal(nutrient[ix(100,75)],before);assert.equal(API.navigation.anchorOpen(c,100,75),false);
});
check('native material meals satisfy appetite without charging environmental nutrients twice',()=>{
 reset();const c=actor('mossmunch',100,75);crActors.push(c);API.beginTick(1/60);c.living.hunger=.7;c.living.mode='explore';
 world[ix(101,75)]=FROND;P.crGraze=100;const energy=c.energy,before=nutrient[ix(100,75)];
 crTouch(c,ix(101,75));assert.ok(c.energy>energy);API.afterMove(c,1/60);P.crGraze=1;
 assert.ok(c.living.hunger<.65);assert.equal(nutrient[ix(100,75)],before);assert.equal(API.snapshot().resourceUptake,0);assert.equal(API.snapshot().nativeMeals,1);
});
check('native food samples drive real grazing without a second field-resource credit',()=>{
 function run(grazing){
  reset();API.setOption('social',false);API.setOption('resources',false);P.crGraze=grazing?1:0;
  for(let y=65;y<=85;y++)for(let x=96;x<=105;x++)world[ix(x,y)]=FROND;
  const c=actor('mossmunch',80,75);c.energy=12;crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;
  const initial=world.reduce((n,t)=>n+(t===FROND),0);step(600);
  const r={initial,remaining:world.reduce((n,t)=>n+(t===FROND),0),x:c.x,y:c.y,energy:c.energy,hunger:c.living.hunger,
   nativeMeals:API.snapshot().nativeMeals,nativeMealEnergy:API.snapshot().nativeMealEnergy,grazingIntents:API.snapshot().grazingIntents,resourceUptake:API.snapshot().resourceUptake,reserve:c.living.reserve};
  P.crGraze=1;return r;
 }
 const on=run(true),off=run(false);assert.ok(on.remaining<on.initial,JSON.stringify({on,off}));assert.equal(off.remaining,off.initial);
 assert.ok(on.nativeMeals>0&&on.grazingIntents>0&&on.energy>off.energy);assert.equal(off.nativeMeals,0);
 assert.equal(on.resourceUptake,0);assert.equal(on.reserve,.18);
 return {on,off};
});
check('protected, cross-policy and authoritative-write refusals cannot award native food energy',()=>{
 const previous=envEco.canMove,rows=[];
 try{
  for(const refusal of ['protected','policy','writer']){
   reset();API.setOption('resources',false);const c=actor('mossmunch',100,75);crActors.push(c);API.beginTick(1/60);
   const i=ix(105,75);world[i]=FROND;const energy=c.energy;P.crGraze=100;
   if(refusal==='protected')envProt[i]=1;if(refusal==='policy')envEco.canMove=()=>false;if(refusal==='writer')nativeWriteBlocked=true;
   crTouch(c,i);API.afterMove(c,1/60);assert.equal(world[i],FROND);assert.equal(c.energy,energy);assert.equal(c.nativeMeals||0,0);assert.equal(API.snapshot().nativeMeals,0);
   rows.push({refusal,energyBefore:energy,energyAfter:c.energy,foodRetained:world[i]===FROND});envEco.canMove=previous;nativeWriteBlocked=false;P.crGraze=1;
  }
 }finally{envEco.canMove=previous;nativeWriteBlocked=false;P.crGraze=1;}
 return {rows};
});
check('a real native meal satisfies appetite even at the native energy cap',()=>{
 reset();API.setOption('resources',false);const c=actor('mossmunch',100,75);c.energy=36;crActors.push(c);API.beginTick(1/60);c.living.hunger=.9;
 world[ix(105,75)]=FROND;P.crGraze=100;crTouch(c,ix(105,75));API.afterMove(c,1/60);P.crGraze=1;
 assert.equal(world[ix(105,75)],EMPTY);assert.equal(c.energy,36);assert.ok(c.living.hunger<.85);assert.equal(API.snapshot().nativeMeals,1);assert.equal(API.snapshot().nativeMealEnergy,0);assert.equal(c.living.reserve,.18);
});
check('finite native organic input closes reserve accounting independently of field feeding',()=>{
 reset();API.setOption('resources',false);const c=actor('mossmunch',100,75);crActors.push(c);API.beginTick(1/60);
 let storedTissue=.0042;const before=c.living.reserve,energy=c.energy,field=nutrient[ix(100,75)],accepted=API.receiveOrganicResource(c,storedTissue);storedTissue-=accepted;
 assert.equal(storedTissue,0);assert.ok(Math.abs(c.living.reserve-before-.0042*.7)<1e-12);assert.equal(c.energy,energy);assert.equal(nutrient[ix(100,75)],field);
 assert.equal(API.snapshot().resourceUptake,0);assert.equal(API.snapshot().materialUptake,.0042);assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-12);
 const snap=API.snapshot();for(const bad of [0,-1,NaN,Infinity])assert.equal(API.receiveOrganicResource(c,bad),0);
 assert.equal(API.snapshot().materialUptake,snap.materialUptake);
 API.setOption('enabled',false);assert.equal(API.receiveOrganicResource(c,.001),0);assert.equal(API.snapshot().materialUptake,snap.materialUptake);
 return {sourceRemainder:storedTissue,accepted,reserveGain:before===c.living.reserve?0:c.living.reserve-before,fieldUptake:snap.resourceUptake,materialUptake:snap.materialUptake,respired:snap.respired,residual:snap.reserveResidual};
});
check('native organic overflow is respired and never exceeds the reserve cap',()=>{
 reset();API.setOption('resources',false);const c=actor('mossmunch',100,75);crActors.push(c);API.beginTick(1/60);
 const accepted=API.receiveOrganicResource(c,1.2);assert.equal(accepted,1.2);assert.equal(c.living.reserve,.8);
 assert.ok(Math.abs(API.snapshot().respired-(1.2-(.8-.18)))<1e-12);assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-12);
 c.dead=true;assert.equal(API.receiveOrganicResource(c,.01),0);
 return {accepted,reserve:c.living.reserve,respired:API.snapshot().respired,residual:API.snapshot().reserveResidual};
});
check('a genuinely funded native meal can support lifecycle admission with field feeding disabled',()=>{
 reset();API.setOption('resources',false);API.setOption('lifecycle',true);
 const c=actor('mossmunch',100,75);c.age=40;c.energy=24;crActors.push(c);API.beginTick(1/60);c.living.hunger=.1;c.living.nextBreed=0;
 let finiteStore=.5;finiteStore-=API.receiveOrganicResource(c,finiteStore);
 for(const f of events.get('postStep')||[])f(1/60);
 assert.equal(finiteStore,0);assert.equal(crActors.length,2);assert.equal(API.snapshot().births,1);assert.equal(API.snapshot().resourceUptake,0);assert.equal(API.snapshot().materialUptake,.5);
 assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-12);
 return {finiteStore,materialInput:API.snapshot().materialUptake,fieldInput:API.snapshot().resourceUptake,births:API.snapshot().births,reserve:API.snapshot().reserve,respired:API.snapshot().respired,residual:API.snapshot().reserveResidual};
});
check('switching sensing off cancels a committed refuge and does not perform another search',()=>{
 reset();world.fill(EMPTY);const c=actor('guppy',100,75);crActors.push(c);step();assert.equal(c.living.mode,'refuge');
 const before=API.snapshot().refugeQueries;API.setOption('sensing',false);ENV.simTime+=1;step();
 assert.notEqual(c.living.mode,'refuge');assert.equal(API.snapshot().refugeQueries,before);assert.equal(c.living.routeLength,0);
});
check('smooth habitat steering counters a school goal pressing into the outer corner',()=>{
 reset();API.setOption('social',false);API.setOption('resources',false);const s=type('guppy'),c=actor('guppy',s.ox+1,s.oy+2);crActors.push(c);API.beginTick(1/60);
 const l=c.living;l.goalX=s.ox-10;l.goalY=s.oy-10;l.nextDecision=99;l.mode='school';
 for(let n=0;n<90;n++)API.steer(c,1/60);assert.ok(c.dx>0&&c.dy>0,JSON.stringify({dx:c.dx,dy:c.dy}));
});
check('a territorial organism displaced by a current returns through reachable intermediate goals',()=>{
 reset();API.setOption('social',false);API.setOption('resources',false);
 const c=actor('seahorse',52,75);crActors.push(c);API.beginTick(1/60);
 c.x=160;c.heading=0;c.living.lastX=160;c.living.mode='return';c.living.activity='return';c.living.commitUntil=999;c.living.nextDecision=-1;c.living.goalUntil=0;
 step();assert.ok(c.living.goalX<c.x-15,JSON.stringify({x:c.x,goal:c.living.goalX}));
 assert.ok(API.navigation.segmentOpen(c,c.x,c.y,c.living.goalX,c.living.goalY));
 const x=c.x;step(300);assert.ok(c.x<x-10,JSON.stringify({start:x,end:c.x}));assert.equal(c.living.homeX,52);
});
check('stable temperaments distinguish residents of the same species without random-state drift',()=>{
 function run(){reset();crActors.push(actor('guppy',85,75),actor('guppy',110,75));API.beginTick(1/60);return crActors.map(c=>API.inspect(c).temperament);}
 const a=run(),b=run();assert.deepEqual(a,b);assert.notDeepEqual(a[0],a[1]);
 for(const t of a)for(const v of Object.values(t))assert.ok(v>=0&&v<=1);
 return {temperaments:a,exactReplay:true};
});
check('a remembered territory is reached around native terrain, with no protected crossing',()=>{
 reset();API.setOption('social',false);API.setOption('resources',false);
 const s={...type('pixelfry'),id:'territorial-fry',livingProfile:{role:'shelter',territory:.95,social:0,rest:.1,depth:[.05,.95]}};
 const c=actor(s,70,75);crActors.push(c);API.beginTick(1/60);c.x=112;c.living.lastX=112;
 for(let y=65;y<=85;y++){world[ix(96,y)]=ROCK;envProt[ix(96,y)]=1;}
 let closest=Infinity,overlaps=0;
 for(let k=0;k<1800;k++){step();closest=Math.min(closest,Math.hypot(c.x-70,c.y-75));for(const q of s.pixels){const i=crPixelIndex(s,c.x,c.y,c.facing<0,q);if(i>=0&&envProt[i])overlaps++;}}
 assert.ok(closest<8,JSON.stringify({closest,x:c.x,y:c.y,stats:API.snapshot()}));assert.equal(overlaps,0);
 assert.ok(API.snapshot().routesFound>0);assert.ok(API.snapshot().homeReturns>0);assert.equal(c.living.homeX,70);
 return {seconds:ENV.simTime,initialDistance:42,closestDistance:closest,finalDistance:Math.hypot(c.x-70,c.y-75),protectedOverlaps:overlaps,
   routeQueries:API.snapshot().routeQueries,routesFound:API.snapshot().routesFound,homeReturns:API.snapshot().homeReturns,peakQueryNodes:API.snapshot().peakNavNodes};
});
check('an interrupted cached route is rejected and subsequent movement respects new terrain',()=>{
 reset();API.setOption('social',false);API.setOption('resources',false);
 const c=actor('pixelfry',90,75);crActors.push(c);API.beginTick(1/60);
 assert.ok(API.navigation.findLocalRoute(c,120,75));assert.ok(c.living.routeLength>0);
 const tx=c.living.route[0],ty=c.living.route[1];
 for(let y=0;y<H;y++){world[ix(Math.floor(tx),y)]=ROCK;envProt[ix(Math.floor(tx),y)]=1;}
 const initial=c.x;c.living.mode='return';c.living.homeX=120;c.living.homeY=75;c.living.returning=true;c.living.nextDecision=-1;
 step(360);assert.ok(c.x<tx-c.s.right,JSON.stringify({initial,x:c.x,tx}));assert.ok(API.snapshot().routeBlocked>0);
 return {initialX:initial,finalX:c.x,wallX:tx,blockedRoutes:API.snapshot().routeBlocked};
});
check('bounded local detours escape a deep alcove before returning to the remembered territory',()=>{
 const rows=[];
 for(const preferredSide of [-1,1]){
  reset();API.setOption('social',false);API.setOption('resources',false);
  const s={...type('pixelfry'),id:'alcove-resident',livingProfile:{role:'shelter',territory:.95,social:0,rest:.1,depth:[.05,.95]}};
  const c=actor(s,70,75);crActors.push(c);API.beginTick(1/60);c.x=116;c.living.lastX=116;c.living.detourSide=preferredSide;
  for(let y=38;y<=112;y++)for(const x of [96,138]){world[ix(x,y)]=ROCK;envProt[ix(x,y)]=1;}
  for(let x=96;x<=138;x++){world[ix(x,112)]=ROCK;envProt[ix(x,112)]=1;}
  let closest=Infinity,overlaps=0,firstArrival=null;
  for(let k=0;k<4800;k++){step();const distance=Math.hypot(c.x-70,c.y-75);closest=Math.min(closest,distance);
   if(firstArrival===null&&distance<8)firstArrival=ENV.simTime;
   for(const q of s.pixels){const i=crPixelIndex(s,c.x,c.y,c.facing<0,q);if(i>=0&&envProt[i])overlaps++;}}
  assert.ok(closest<8,JSON.stringify({preferredSide,closest,x:c.x,y:c.y,stats:API.snapshot()}));assert.equal(overlaps,0);
  assert.ok(API.snapshot().peakNavNodes<=128);
  rows.push({preferredSide,seconds:ENV.simTime,initialDistance:46,closestDistance:closest,firstArrival,finalDistance:Math.hypot(c.x-70,c.y-75),protectedOverlaps:overlaps,
    routeQueries:API.snapshot().routeQueries,routesFound:API.snapshot().routesFound,detourRoutes:API.snapshot().detourRoutes,detourReversals:API.snapshot().detourReversals,homeReturns:API.snapshot().homeReturns,peakQueryNodes:API.snapshot().peakNavNodes});
 }
 return {rows};
});
check('a separated school resident uses a finite last-seen location and physically rejoins',()=>{
 reset();API.setOption('resources',false);
 const c=actor('guppy',90,75),friend=actor('guppy',112,75);crActors.push(c,friend);step();
 assert.ok(c.living.schoolSeen>=0);c.x=165;c.living.lastX=165;c.living.nextDecision=-1;c.living.commitUntil=0;
 let nearest=Infinity,sawRejoin=false;
 for(let k=0;k<720;k++){step();nearest=Math.min(nearest,Math.hypot(c.x-friend.x,c.y-friend.y));sawRejoin||=c.living.mode==='rejoin';}
 assert.ok(sawRejoin);assert.ok(nearest<35,JSON.stringify({nearest,c:[c.x,c.y],friend:[friend.x,friend.y]}));
 assert.ok(API.snapshot().schoolRejoins>0);API.setOption('social',false);assert.equal(API.inspect(c).schoolMemorySeconds,0);
 return {seconds:ENV.simTime,closestDistance:nearest,schoolRejoins:API.snapshot().schoolRejoins,memoryClearedOnDisable:true};
});
check('shared route work and per-resident exploration memory remain bounded',()=>{
 reset();for(let k=0;k<24;k++)crActors.push(actor('pixelfry',60+k%4*35,35+Math.floor(k/4)*18));API.beginTick(1/60);
 const before=API.snapshot().navNodes;for(const c of crActors)API.navigation.findLocalRoute(c,c.x+25,c.y+15);
 assert.ok(API.snapshot().navNodes-before<=512);assert.ok(API.snapshot().peakNavNodes<=128);
 step(3600);for(const c of crActors)assert.ok(c.living.trailCount<=8&&c.living.trail.length===24);
});
check('propulsion affects the visible fin pose while authored collision pixels remain unchanged',()=>{
 reset();const c=actor('guppy',100,75);crActors.push(c);API.beginTick(1/60);const pixels=c.s.pixels.map(p=>crPixelIndex(c.s,c.x,c.y,false,p));
 c.living.strokePhase=Math.PI/2;c.living.effort=0;crPreparePose(c);const rest=c.s.pixels.map(p=>crVisualIndex(c,p));
 c.living.effort=1;crPreparePose(c);const swim=c.s.pixels.map(p=>crVisualIndex(c,p));
 assert.notDeepEqual(swim,rest);assert.deepEqual(c.s.pixels.map(p=>crPixelIndex(c.s,c.x,c.y,false,p)),pixels);
});
check('retirement returns bounded nutrient or explicitly exports reserve with a closed organism account',()=>{
 reset();API.setOption('lifecycle',true);const c=actor('guppy',100,75);crActors.push(c);API.beginTick(1/60);const before=nutrient[ix(100,75)];c.dead=true;
 for(const f of events.get('postStep')||[])f(1/60);
 assert.ok(nutrient[ix(100,75)]>before);assert.ok(API.snapshot().returned>0);assert.ok(API.snapshot().exported>=0);assert.ok(API.snapshot().returned<=.18);assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-6);
 reset();API.setOption('lifecycle',true);const p=actor('guppy',100,75);crActors.push(p);API.beginTick(1/60);envProt[ix(100,75)]=1;p.dead=true;
 for(const f of events.get('postStep')||[])f(1/60);
 assert.equal(API.snapshot().returned,0);assert.equal(API.snapshot().exported,.18);assert.ok(Math.abs(API.snapshot().reserveResidual)<1e-6);
});
check('hysteresis keeps activities committed through small nutrient fluctuations',()=>{
 reset();const c=actor('seahorse',100,75);crActors.push(c);step();c.living.fatigue=.1;c.living.hunger=.5;
 const mode=c.living.mode;c.living.commitUntil=ENV.simTime+3;
 for(let k=0;k<60;k++){c.living.hunger=k%2?.52:.54;c.living.nextDecision=-1;step();assert.equal(c.living.mode,mode);}
});
check('dense sampling is bounded and rotating windows do not permanently neglect a rare compatible neighbour',()=>{
 reset();API.setOption('sensing',false);API.setOption('resources',false);
 const base=type('pixelfry'),s={...base,id:'observer',livingProfile:{role:'school',family:'rare',social:1}},q={...base,id:'rare-friend',livingProfile:{role:'school',family:'rare'}},noise={...base,id:'unrelated',livingProfile:{role:'grazer',family:'unrelated',social:0}};
 const c=actor(s,90,75);crActors.push(c,actor(q,111,75));for(let i=0;i<260;i++)crActors.push(actor(noise,111,75));
 let noticed=0;for(let n=0;n<16;n++){ENV.tick++;ENV.simTime+=.2;API.beginTick(.02);c.living.nextDecision=-1;API.steer(c,.02);if(c.living.mixed)noticed++;}
 const s0=API.snapshot();assert.ok(noticed>0&&noticed<16,JSON.stringify({noticed}));assert.ok(s0.peakCandidates<=72);assert.ok(s0.candidateVisits<=16*72);
});
check('optional lifecycle creates a native child with bounded population and explicit reserve transfer',()=>{
 reset();API.setOption('lifecycle',true);const c=actor('guppy',100,75);c.age=40;c.energy=24;crActors.push(c);API.beginTick(1/60);
 c.living.reserve=.5;c.living.hunger=.1;c.living.nextBreed=0;const before=c.living.reserve;
 for(const f of events.get('postStep')||[])f(1/60);
 assert.equal(crActors.length,2);assert.equal(crActors[1].s,c.s);assert.ok(Math.abs(c.living.reserve+crActors[1].living.reserve-before+.04)<1e-6);assert.equal(API.snapshot().births,1);
 P.crCap=2;c.living.nextBreed=0;c.living.reserve=1;for(let n=0;n<20;n++)for(const f of events.get('postStep')||[])f(1/60);assert.equal(crActors.length,2);
});
check('scene reset removes temporary state, restores defaults and leaves historical scenes passive',()=>{
 reset();const c=actor('guppy');crActors.push(c);step(5);assert.ok(c.living);API.setOption('social',false);
 ENV.scene={id:'historical',env:{}};API.reset();assert.equal(c.living,undefined);assert.equal(API.isActive(),false);assert.equal(API.config.social,true);assert.equal(API.snapshot().tracked,0);
 const x=c.x;step(30);assert.equal(c.living,undefined);assert.notEqual(c.x,x);
});
check('native grid remaps preserve finite reserves, identity and translated remembered places',()=>{
 reset();API.setOption('resources',false);const c=actor('mossmunch',100,75);crActors.push(c);API.beginTick(1/60);
 API.receiveOrganicResource(c,.012);const l=c.living,identity=l.id,temperament=API.inspect(c).temperament,before=API.snapshot();
 l.foodX=90;l.foodY=70;l.foodSeen=0;l.schoolX=115;l.schoolY=75;l.schoolSeen=0;l.trail[0]=90;l.trail[1]=70;l.trail[2]=0;l.trailCount=1;
 const remap=(meta)=>{assert.ok(API.beforeGridRemap(meta));for(const f of events.get('alloc')||[])f();
  c.x=clamp(c.x+meta.dx,c.s.ox,meta.newW-1-c.s.right);c.y=clamp(c.y+meta.dy,c.s.oy,meta.newH-1-c.s.bottom);assert.ok(API.afterGridRemap(meta));};
 for(let k=0;k<4;k++){
  l.routeLength=2;l.grazeI=ix(110,75);c.forageI=ix(110,75);
  remap({oldW:240,oldH:160,newW:272,newH:176,dx:16,dy:16});
  assert.equal(c.living,l);assert.equal(l.id,identity);assert.deepEqual(API.inspect(c).temperament,temperament);
  assert.equal(l.homeX,116);assert.equal(l.homeY,91);assert.equal(l.foodX,106);assert.equal(l.foodY,86);assert.equal(l.schoolX,131);assert.equal(l.trail[0],106);
  assert.equal(l.routeLength,0);assert.equal(l.grazeI,-1);assert.equal(c.forageI,-1);assert.equal(l.lastX,c.x);assert.equal(l.lastY,c.y);
  remap({oldW:272,oldH:176,newW:240,newH:160,dx:-16,dy:-16});
  assert.equal(l.homeX,100);assert.equal(l.foodX,90);assert.equal(l.foodY,70);assert.equal(l.trail[0],90);assert.equal(l.foodSeen,0);
 }
 const after=API.snapshot();assert.equal(after.reserve,before.reserve);assert.equal(after.initialReserve,before.initialReserve);assert.equal(after.materialUptake,.012);assert.equal(after.respired,before.respired);assert.equal(after.gridRemaps,8);assert.ok(Math.abs(after.reserveResidual)<1e-12);
 API.setOption('enabled',false);remap({oldW:240,oldH:160,newW:272,newH:176,dx:16,dy:16});assert.equal(API.isActive(),false);assert.equal(c.living,l);assert.equal(API.snapshot().reserve,before.reserve);
 return {remaps:API.snapshot().gridRemaps,stableId:identity,reserve:after.reserve,materialUptake:after.materialUptake,residual:after.reserveResidual,dormantStatePreserved:true};
});
check('native resize retires only actually pruned actors and discards cropped food memory',()=>{
 reset();API.setOption('resources',false);const c=actor('mossmunch',110,75),large=actor('trenchleviathan',140,75);crActors.push(c,large);API.beginTick(1/60);
 assert.ok(large.s.w>32);const l=c.living;l.foodX=230;l.foodY=75;l.foodSeen=0;l.followingFood=true;l.homeX=230;
 API.receiveOrganicResource(large,.02);const expectedExport=large.living.reserve,meta={oldW:240,oldH:160,newW:32,newH:160,dx:-104,dy:0};
 assert.ok(API.beforeGridRemap(meta));for(const f of events.get('alloc')||[])f();crPrune(a=>a.s.w<=32);
 c.x=clamp(c.x+meta.dx,c.s.ox,31-c.s.right);API.afterGridRemap(meta);
 assert.equal(crActors.length,1);assert.equal(c.living,l);assert.equal(l.reserve,.18);assert.equal(l.homeX,31-c.s.right);assert.equal(l.foodSeen,-Infinity);assert.equal(l.followingFood,false);assert.equal(l.routeLength,0);
 const s=API.snapshot();assert.equal(s.tracked,1);assert.equal(s.exported,expectedExport);assert.equal(s.remapRetirements,1);assert.ok(Math.abs(s.reserveResidual)<1e-12);assert.equal(large.living,undefined);
 for(const f of events.get('alloc')||[])f();assert.equal(c.living,undefined);assert.equal(API.snapshot().tracked,0);
 return {nativeRetained:crActors.length,exported:s.exported,retainedReserve:s.reserve,residual:s.reserveResidual,croppedFoodForgotten:true,ordinaryAllocationResets:true};
});
check('dense sustained population retains finite bounded native actor positions and bounded state',()=>{
 reset();P.crCap=192;const ids=['guppy','clownfish','mossballfish','nanoshark','decactopus','pixelfry'];
 for(let k=0;k<120;k++)crActors.push(actor(ids[k%ids.length],30+k%12*15,25+Math.floor(k/12)*10));
 step(1200);for(const c of crActors){assert.ok(Number.isFinite(c.x+c.y+c.dx+c.dy+c.living.reserve));assert.ok(c.x>=c.s.ox&&c.x<=W-c.s.right);assert.ok(c.living.alarm>=0&&c.living.alarm<=1);}
 assert.ok(API.snapshot().tracked<=120);assert.ok(API.snapshot().peakCandidates<=72);assert.ok(API.snapshot().peakNavNodes<=128);
});

check('selective soft foliage traversal matches native movement and living route admission',()=>{
 reset();P.crSoftFlora=1;P.crGraze=0;world.fill(EMPTY);
 const fill=(t,protect=false)=>{for(let y=0;y<H;y++)for(let x=110;x<113;x++){const i=ix(x,y);world[i]=t;envProt[i]=protect?1:0;}};
 const cross=(id)=>{const c=actor(id,90,75);c.dx=1;c.dy=0;for(let k=0;k<46;k++)crMove(c);return c;};
 try{
  fill(FROND);const f=actor('guppy',90,75);
  assert.ok(API.navigation.segmentOpen(f,90,75,125,75),'planner accepts soft foliage');
  for(const id of ['guppy','decactopus','sparkshrimp'])assert.ok(cross(id).x>125,id+' crosses soft foliage');
  assert.equal(world[ix(111,75)],FROND);
  P.crSoftFlora=0;assert.ok(cross('guppy').x<110,'historical mode blocks foliage');
  assert.equal(API.navigation.segmentOpen(f,90,75,125,75),false);
  P.crSoftFlora=1;
  for(const type of [ROCK,CRYSTAL,THORN]){fill(type);assert.ok(cross('guppy').x<110);assert.equal(API.navigation.segmentOpen(f,90,75,125,75),false);}
  fill(FROND,true);assert.ok(cross('guppy').x<110,'protected foliage blocks');assert.equal(API.navigation.segmentOpen(f,90,75,125,75),false);
  world.fill(EMPTY);envProt.fill(0);
  for(let x=0;x<W;x++)world[ix(x,90)]=ROCK;
  for(let y=0;y<90;y++)world[ix(110,y)]=VINE;
  const crawler=actor('microcrab',90,89-type('microcrab').bottom+.5);crawler.dx=.8;crawler.dy=0;
  for(let k=0;k<65;k++)crMove(crawler);
  assert.ok(crawler.x>125,'crawler traverses vine without climbing it');
  assert.ok(Math.abs(crawler.y-(89-crawler.s.bottom+.5))<1,'hard floor still supports crawler');
  return {swimmers:3,crawler:true,softCellUnchanged:true,protectedAndRigidBlocked:true,legacyModeBlocked:true};
 }finally{P.crSoftFlora=0;P.crGraze=1;reset();}
});

console.log(JSON.stringify({passed:RESULTS.length,tests:RESULTS},null,2));
`,context,{timeout:120000});
const outputArg=process.argv.indexOf('--out');
if(outputArg>=0){
 const out=path.resolve(process.argv[outputArg+1]);fs.mkdirSync(path.dirname(out),{recursive:true});
 fs.writeFileSync(out,JSON.stringify({method:'Actual extracted native steering, movement and collision with deterministic static material fixtures; no rendered overlays or substitute movement engine.',
   inputSha256:createHash('sha256').update(core+'\0'+code).digest('hex'),passed:context.RESULTS.length,tests:context.RESULTS},null,2)+'\n');
}
