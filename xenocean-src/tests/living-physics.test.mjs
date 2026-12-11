// Isolated execution of the actual living-physics module against typed material
// records. These test physical field/material outcomes, not just counters.
// Live browser/native-solver integration is covered by the cumulative campaign.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url));
const source=fs.readFileSync(path.join(here,'../env/living-physics.js'),'utf8');
const results=[];
function check(name,fn){try{const detail=fn();results.push({name,ok:true,detail});console.log('PASS '+name+' '+JSON.stringify(detail??''));}catch(e){results.push({name,ok:false,error:e.message});console.error('FAIL '+name+' '+e.stack);}}
function fixture(W=192,H=120){
  const N=W*H,events=new Map(),ledger=new Map(),cs=4,fw=Math.ceil(W/cs),fh=Math.ceil(H/cs),nutrient=new Float32Array(fw*fh).fill(.25);
  const a={W,H,N,EMPTY:0,SOIL:1,SAND:2,WATER:3,ROCK:8,
    world:new Uint8Array(N).fill(3),age:new Uint16Array(N),wet:new Uint8Array(N),sun:new Uint8Array(N),gene:new Uint16Array(N),
    vx:new Float32Array(N),vy:new Float32Array(N),moved:new Uint32Array(N),burnTimer:new Uint16Array(N),envSub:new Uint8Array(N),envProt:new Uint8Array(N),envRegion:new Uint8Array(N),
    P:{crOn:1,crSpeed:1,vMaxSide:3,vMaxUp:3,vMaxDown:3},performance,envLivingPhysics:null,
    envEco:{writeAllowed:()=>true,canMove:()=>true},Math,Float32Array,Uint32Array,Int32Array,Int8Array,Uint8Array,WeakMap};
  const fields={active:true,cs,fw,fh,has:n=>n==='nutrient',get:n=>n==='nutrient'?nutrient:null,
    coarseIndex:(x,y)=>Math.floor(x/cs)+Math.floor(y/cs)*fw,at:(n,x,y)=>nutrient[Math.floor(x/cs)+Math.floor(y/cs)*fw]||0};
  a.ENV={tick:0,simTime:0,scene:{env:{living:{enabled:true}}},features:{abiotic:false},modules:{fields},regions:[{policy:{}}],
    subHas:(s,tag)=>s===1&&tag==='granular',policyAt:i=>a.ENV.regions[a.envRegion[i]].policy,
    register:(k,v)=>a.ENV.modules[k]=v,on:(e,f)=>{let q=events.get(e);if(!q)events.set(e,q=[]);q.push(f);},
    account:(k,d,c)=>{let e=ledger.get(k);if(!e)ledger.set(k,e={total:0,causes:{}});e.total+=d;e.causes[c]=(e.causes[c]||0)+d;}};
  vm.createContext(a);vm.runInContext('(function(){"use strict";\n'+source+'\n})();',a);
  const api=a.ENV.modules.livingPhysics;
  const actor=(x=W/2,y=H/2,p={})=>({s:{id:'witness',w:9,h:5,ox:4,oy:2,right:4,bottom:2,livingProfile:{wake:'tail',impulse:.12,sediment:'none',...p}},
    x,y,vx:.4,vy:0,heading:0,facing:1,age:0,motionPhase:0,living:{effort:.8,activity:'explore',propulsionX:1,propulsionY:0}});
  const tick=(actors,dt=1/30)=>{a.ENV.tick++;a.ENV.simTime+=dt;for(const c of actors)c.age+=dt;api.afterMove(actors,dt);};
  return {a,api,actor,tick,nutrient,fields,ledger,emit:e=>{for(const f of events.get(e)||[])f();}};
}
const sum=a=>a.reduce((s,v)=>s+v,0);
const counts=a=>{const q={};for(const t of a)q[t]=(q[t]||0)+1;return q;};
check('actual liquid velocity sensing and blocked-water visibility',()=>{
  const {a,api}=fixture();a.vx.fill(.4);a.vy.fill(-.2);let q=api.sampleAt(70,50,4,{});
  assert.equal(q.wet,1);assert.ok(Math.abs(q.u-.4)<1e-6&&Math.abs(q.v+.2)<1e-6);
  for(let y=0;y<a.H;y++)a.world[72+y*a.W]=8;
  q=api.sampleAt(70,50,4,{});assert.equal(q.wet,6/9);assert.ok(Math.abs(q.u-.4)<1e-6);
  return q;
});
check('tail thrust imparts opposite actual liquid momentum; OFF leaves arrays identical',()=>{
  const {a,api,actor,tick}=fixture(),c=actor();api.setOption('sediment',false);
  const before=counts(a.world);for(let i=0;i<120;i++)tick([c]);
  const kick=sum(a.vx);assert.ok(kick<-.1,'backward wake required');assert.deepEqual(counts(a.world),before);
  api.setOption('wakes',false);const x=a.vx.slice(),y=a.vy.slice();for(let i=0;i<120;i++)tick([c]);
  assert.deepEqual(a.vx,x);assert.deepEqual(a.vy,y);
  return {sumVX:kick,sumVY:sum(y),events:api.stats.wakeEvents};
});
check('protected water and non-liquid structure never receive wake writes',()=>{
  const {a,api,actor,tick}=fixture(),c=actor();
  for(let y=45;y<75;y++)for(let x=70;x<110;x++){
    const i=x+y*a.W;if(x%3===0){a.envProt[i]=1;a.vx[i]=.87;a.vy[i]=-.31;}else if(x%3===1){a.world[i]=8;a.vx[i]=.23;a.vy[i]=.11;}
  }
  const x=a.vx.slice(),y=a.vy.slice(),w=a.world.slice();for(let i=0;i<300;i++)tick([c]);
  for(let i=0;i<a.N;i++)if(a.envProt[i]||w[i]!==3){assert.equal(a.vx[i],x[i]);assert.equal(a.vy[i],y[i]);assert.equal(a.world[i],w[i]);}
  assert.ok(api.stats.liquidWrites>0);return {writes:api.stats.liquidWrites,refusals:api.stats.refusedProtection};
});
check('contained regions are isolated from a neighbouring actor wake',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(100,50);
  a.ENV.regions.push({policy:{containment:true}});for(let y=0;y<a.H;y++)for(let x=0;x<100;x++)a.envRegion[x+y*a.W]=1;
  for(let i=0;i<180;i++)tick([c]);assert.equal(sum(a.vx),0);assert.equal(sum(a.vy),0);
  return {refused:api.stats.refusedBoundary};
});
check('dense overlap is velocity bounded and every actor receives budget',()=>{
  const {a,api,actor,tick}=fixture(),actors=Array.from({length:240},()=>actor(96,60,{impulse:1}));
  api.configure({maxWrites:27,sediment:false});
  for(let i=0;i<900;i++)tick(actors);
  const allocated=actors.map(c=>api.actorStats(c)?.wakes||0),min=Math.min(...allocated),max=Math.max(...allocated);
  assert.ok(min>0,JSON.stringify({min,max}));assert.ok(max-min<=2,JSON.stringify({min,max}));
  for(let i=0;i<a.N;i++){assert.ok(Number.isFinite(a.vx[i]+a.vy[i]));assert.ok(Math.abs(a.vx[i])<=1.200001&&Math.abs(a.vy[i])<=1.200001);}
  assert.ok(api.stats.peakWrites<=27);
  return {min,max,peakWrites:api.stats.peakWrites,peakVelocity:api.stats.peakVelocity,deferred:api.stats.budgetDeferred};
});
check('coupling respects native larger velocities without amplifying them',()=>{
  const {a,api,actor,tick}=fixture(),c=actor();a.vx.fill(-2.5);
  for(let i=0;i<90;i++)tick([c]);assert.equal(Math.min(...a.vx),-2.5);
  assert.ok(Math.max(...a.vx)<=-2.5);return {min:Math.min(...a.vx),max:Math.max(...a.vx)};
});
check('non-divisible wake budgets do not create alternating actor privilege',()=>{
  const {api,actor,tick}=fixture(),actors=Array.from({length:60},()=>actor(96,60));
  api.configure({maxWrites:10,sediment:false});for(let i=0;i<600;i++)tick(actors);
  const writes=actors.map(c=>api.actorStats(c)?.writes||0),min=Math.min(...writes),max=Math.max(...writes);
  assert.ok(min>0&&max-min<=9,JSON.stringify({min,max}));return {min,max,budget:10};
});
check('impulse integration remains comparable from 15 to 120 Hz',()=>{
  const rows=[];
  for(const hz of [15,30,60,120]){
    const {a,api,actor,tick}=fixture(),c=actor(90,50,{impulse:.008});api.configure({sediment:false,resourceTransport:false});
    for(let i=0;i<hz*12;i++)tick([c],1/hz);
    rows.push({hz,impulse:-sum(a.vx),events:api.stats.wakeEvents});
  }
  const values=rows.map(r=>r.impulse),spread=(Math.max(...values)-Math.min(...values))/Math.max(...values);
  assert.ok(spread<.025,'rate spread '+spread);return {rows,relativeSpread:spread};
});
check('multiple grid sizes retain identical local liquid response',()=>{
  const rows=[];
  for(const [w,h] of [[192,120],[384,240],[512,320],[768,480]]){
    const {a,api,actor,tick}=fixture(w,h),c=actor(90,50);api.configure({sediment:false,resourceTransport:false});
    for(let i=0;i<90;i++)tick([c]);rows.push({w,h,impulse:sum(a.vx),writes:api.stats.liquidWrites});
  }
  for(const row of rows)assert.equal(row.impulse,rows[0].impulse);return rows;
});
check('wet sediment exchange preserves material and complete cell state',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(90,50,{wake:'none',sediment:'sift'}),source=89+53*a.W;
  a.world[source]=1;a.envSub[source]=1;a.gene[source]=17;a.age[source]=23;a.wet[source]=7;a.sun[source]=9;a.burnTimer[source]=11;a.moved[source]=42;
  const before=counts(a.world);for(let i=0;i<20;i++)tick([c]);assert.deepEqual(counts(a.world),before);
  assert.equal(api.stats.sedimentMoves,1);const destination=a.world.findIndex((v,i)=>v===1&&i!==source);assert.ok(destination>=0);
  const xx=destination%a.W,yy=Math.floor(destination/a.W);assert.ok(xx<c.x-c.s.ox||xx>c.x+c.s.right||yy<c.y-c.s.oy||yy>c.y+c.s.bottom,'spoil must not enter native actor footprint');
  for(const [field,value] of [['envSub',1],['gene',17],['age',23],['wet',7],['sun',9],['burnTimer',11],['moved',42]])assert.equal(a[field][destination],value,field);
  assert.equal(a.world[source],3);assert.equal(a.envRegion[destination],0);
  return {source,destination,counts:before,moves:api.stats.sedimentMoves};
});
check('dry granular tracks preserve mass and avoid protected/cohesive structure',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(90,50,{wake:'none',sediment:'burrow'});
  a.world.fill(0);a.ENV.regions[0].policy.dry=true;
  const grain=89+53*a.W,rock=90+53*a.W,protectedGrain=91+53*a.W;
  a.world[grain]=2;a.envSub[grain]=1;a.world[rock]=8;a.world[protectedGrain]=2;a.envSub[protectedGrain]=1;a.envProt[protectedGrain]=1;
  const before=counts(a.world);for(let i=0;i<30;i++)tick([c]);
  assert.deepEqual(counts(a.world),before);assert.ok(api.stats.dryMoves>0);assert.equal(a.world[rock],8);assert.equal(a.world[protectedGrain],2);
  return {moves:api.stats.dryMoves,counts:before};
});
check('sediment OFF disables exchanges while wakes remain enabled',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(90,50,{sediment:'sift'});a.world[89+53*a.W]=1;a.envSub[89+53*a.W]=1;
  api.setOption('sediment',false);const old=a.world.slice();for(let i=0;i<60;i++)tick([c]);
  assert.deepEqual(a.world,old);assert.ok(api.stats.liquidWrites>0);assert.equal(api.stats.sedimentMoves,0);
  return {writes:api.stats.liquidWrites};
});
check('wake-driven resource transfer is paired, bounded and independently disabled',()=>{
  const {a,api,actor,tick,nutrient,fields,ledger}=fixture(),c=actor(90,50);a.vx.fill(-.4);
  nutrient.fill(.2);nutrient[fields.coarseIndex(86,50)]=.9;const total=sum(nutrient),old=nutrient.slice();
  for(let i=0;i<150;i++)tick([c]);assert.ok(api.stats.resourcePairs>0);assert.notDeepEqual(nutrient,old);
  const drift=sum(nutrient)-total;assert.ok(Math.abs(drift)<.00001);assert.ok(Math.abs(drift-api.stats.resourceDrift)<1e-8);
  assert.ok(Math.abs(ledger.get('field.nutrient').total-drift)<1e-8);
  api.setOption('resourceTransport',false);const stopped=nutrient.slice();for(let i=0;i<150;i++)tick([c]);assert.deepEqual(nutrient,stopped);
  for(const v of nutrient)assert.ok(v>=0&&v<=1);
  return {pairs:api.stats.resourcePairs,moved:api.stats.resourceMoved,drift};
});
check('legacy/null scenes and abiotic scenes receive no physical changes',()=>{
  for(const kind of ['null','legacy','abiotic']){
    const {a,api,actor,tick}=fixture(),c=actor();if(kind==='null')a.ENV.scene=null;else if(kind==='legacy')a.ENV.scene={id:'legacy'};else a.ENV.features.abiotic=true;
    for(let i=0;i<120;i++)tick([c]);assert.equal(sum(a.vx),0);assert.equal(sum(a.vy),0);assert.equal(api.stats.liquidWrites,0);
  }
});
check('scene transition clears disturbance, fairness state and actor references',()=>{
  const {a,api,actor,tick,emit}=fixture(),c=actor();for(let i=0;i<60;i++)tick([c]);assert.ok(api.snapshot().disturbanceCells>0);
  emit('sceneUnload');a.ENV.scene={env:{living:{enabled:true}}};emit('sceneLoaded');
  assert.equal(api.snapshot().disturbanceCells,0);assert.equal(api.actorStats(c),null);assert.equal(api.stats.liquidWrites,0);assert.equal(api.snapshot().cursor,0);
});
check('scene flat options and zero budgets have explicit physical semantics',()=>{
  const {a,api,actor,tick,emit}=fixture(),c=actor(90,50,{sediment:'sift'});a.world[89+53*a.W]=1;a.envSub[89+53*a.W]=1;
  a.ENV.scene.env.living={enabled:true,wakeBudget:0,sedimentBudget:0,wakeStrength:.25};emit('sceneLoaded');
  for(let i=0;i<90;i++)tick([c]);assert.equal(api.stats.liquidWrites,0);assert.equal(api.stats.sedimentMoves,0);assert.equal(api.settings.strength,.25);
  api.setOption('enabled',false);assert.equal(api.active(),false);a.ENV.scene.env.living.enabled=false;emit('sceneLoaded');assert.equal(api.active(),false);
});
check('disabled intelligence cannot leave stale propulsion or rest in physical coupling',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(90,50,{sediment:'sift'});c.vx=-.4;c.living.propulsionX=1;c.living.activity='rest';
  a.ENV.modules.organisms={handles:()=>false,profileFor:s=>s.livingProfile};a.world[89+53*a.W]=1;a.envSub[89+53*a.W]=1;
  for(let i=0;i<90;i++)tick([c]);assert.ok(sum(a.vx)>0,'wake must oppose actual native leftward movement');assert.ok(api.stats.sedimentMoves>0,'cached rest must not disable active native sifting');
  return {sumVX:sum(a.vx),moves:api.stats.sedimentMoves};
});
check('active slow fins and stationkeeping impart recoil while passive rest does not',()=>{
  const rows=[];
  for(const [speed,propulsion,effort]of [[.006,.01,.25],[0,.08,.7],[0,0,0]]){
    const {a,api,actor,tick}=fixture(),c=actor(90,50,{wake:'fin'});c.vx=speed;c.vy=0;c.living.propulsionX=propulsion;c.living.propulsionY=0;c.living.effort=effort;
    for(let i=0;i<90;i++)tick([c]);rows.push({speed,propulsion,effort,writes:api.stats.liquidWrites,sumVX:sum(a.vx)});
  }
  assert.ok(rows[0].writes>0&&rows[0].sumVX<0);assert.ok(rows[1].writes>0&&rows[1].sumVX<0);assert.equal(rows[2].writes,0);assert.equal(rows[2].sumVX,0);
  return rows;
});
check('disturbance escape samples accessible quieter space without crossing a wall',()=>{
  const {a,api}=fixture();api.disturb(90,50,.4);api.disturb(82,50,.1);api.disturb(98,50,1);
  const open=api.sampleAt(90,50,{});assert.ok(open.disturbanceX<-.25);assert.ok(Math.abs(open.disturbanceY)<1e-6);
  for(let y=0;y<a.H;y++)a.world[86+y*a.W]=a.ROCK;
  const blocked=api.sampleAt(90,50,{});assert.equal(blocked.disturbanceX,0);assert.ok(blocked.disturbance>.39);
  const noDetails=api.sampleAt(90,50,2,{},false);assert.equal(noDetails.disturbanceX,0);assert.equal(noDetails.disturbanceY,0);
  return {open,blocked};
});
check('a neighbouring actor footprint cannot receive a sifted grain',()=>{
  const {a,api,actor,tick}=fixture(),c=actor(90,50,{wake:'none',sediment:'sift'}),o=actor(82,50,{wake:'none'}),grain=89+53*a.W;
  a.world[grain]=1;a.envSub[grain]=1;for(let i=0;i<20;i++)tick([c,o]);
  for(const q of [c,o])for(let y=q.y-q.s.oy;y<=q.y+q.s.bottom;y++)for(let x=q.x-q.s.ox;x<=q.x+q.s.right;x++)assert.equal(a.world[x+y*a.W],3);
  assert.deepEqual(counts(a.world),{'1':1,'3':a.N-1});return {moves:api.stats.sedimentMoves};
});
console.log(JSON.stringify({suite:'living-physics',kind:'actual module in isolated typed-grid fixture',passed:results.filter(r=>r.ok).length,total:results.length,results},null,2));
if(results.some(r=>!r.ok))process.exitCode=1;
