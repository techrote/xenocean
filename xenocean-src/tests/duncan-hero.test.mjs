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
const speciesCode=fs.readFileSync(path.join(src,'env/living-species.js'),'utf8');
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
const ENV={seed:731,tick:0,simTime:0,scene:{id:'test-world',env:{living:{enabled:true}}},features:{abiotic:false},modules:{fields},speciesProfiles:new Map(),setSpeciesProfile(k,p){this.speciesProfiles.set(k,p);},
 hashSeed:(...xs)=>{let h=2166136261;for(const x of xs)for(const c of String(x)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h;},
 account:(resource,delta,cause)=>ledger.set(resource,(ledger.get(resource)||0)+delta),
 on:(e,fn)=>{if(!events.has(e))events.set(e,[]);events.get(e).push(fn);},register:(k,a)=>ENV.modules[k]=a};
${native}
${pose}
(function(){'use strict';${speciesCode}\n})();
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
vm.runInNewContext(bootstrap+"\ncheck('native Duncan centerpiece switches without touching habitat or companion identity',()=>{\n reset();P.crSoftFlora=1;P.crOn=1;P.crCap=10;P.crGraze=0;world.fill(EMPTY);\n for(let y=142;y<H;y++)for(let x=0;x<W;x++)world[ix(x,y)]=ROCK;\n for(let y=100;y<142;y++)world[ix(130,y)]=FROND;\n const ids=['duncan_cuttlefish','duncan_crayfish'],old=actor(ids[0],100,75);\n crActors.push(old);for(let k=0;k<3;k++)crActors.push(actor('duncan_coralshrimp',40+k*20,105));for(let k=0;k<6;k++)crActors.push(actor('duncan_silverfin',45+k*22,38));\n const companions=crActors.slice(1),before=world.slice();\n const first=crReplaceExhibitHero(ids,ids[1]);assert.ok(first.ok,first.error);\n assert.equal(crActors.length,10);assert.ok(old.dead);assert.ok(companions.every(c=>crActors.includes(c)&&!c.dead));\n const crab=crActors.find(c=>c.s.id===ids[1]);assert.equal(crab.s.kind,'crawler');\n assert.ok(crActorFootprintOpen(crab.s,Math.floor(crab.x),Math.floor(crab.y)));\n assert.ok(crRowFlags(Math.floor(crab.x)-crab.s.ox,Math.floor(crab.y)+crab.s.bottom+1,crab.s.w));\n const x=crab.x;crab.dx=.8;crab.dy=0;for(let k=0;k<54;k++)crMove(crab);\n assert.ok(crab.x>x+35,'actual walking through foliage');assert.equal(crab.terrainClip,false);\n assert.ok(before.every((v,i)=>v===world[i]),'native grid unchanged');\n assert.ok(crReplaceExhibitHero(ids,ids[0]).ok);assert.equal(crActors.length,10);\n assert.ok(companions.every(c=>crActors.includes(c)&&!c.dead));assert.ok(crActors.some(c=>c.s.id===ids[0]));\n const current=crActors.find(c=>c.s.id===ids[0]);world.fill(ROCK);\n const refused=crReplaceExhibitHero(ids,ids[1]);assert.equal(refused.ok,false);assert.ok(crActors.includes(current)&&!current.dead);\n return {initialCast:10,crayfishTravel:crab.x-x,companionIdentity:true,gridUnchanged:true,blockedReplacementPreservesHero:true};\n});\n",context,{timeout:120000});
vm.runInNewContext(bootstrap+"\ncheck('Duncan shrimp dart away from actual menacing crayfish, with native material collision',()=>{\n reset();P.crSoftFlora=1;P.crSpeed=.83;P.crHunt=0;P.crGraze=0;world.fill(EMPTY);\n for(let y=142;y<H;y++)world.fill(ROCK,y*W,(y+1)*W);\n const crab=actor('duncan_crayfish',100,142-type('duncan_crayfish').bottom-1+.5),shrimp=actor('duncan_coralshrimp',140,110);\n crActors.push(crab,shrimp);\n const d0=Math.hypot(shrimp.x-crab.x,shrimp.y-crab.y);step(1);\n assert.equal(shrimp.duncanMode,'evade');assert.equal(crab.duncanMode,'glare');\n assert.ok(Math.hypot(shrimp.vx,shrimp.vy)>1,'tail-powered escape is immediate');\n step(14);const d1=Math.hypot(shrimp.x-crab.x,shrimp.y-crab.y);assert.ok(d1>d0+8,'real separation increases');\n assert.equal(crActors.length,2);assert.ok(!shrimp.dead&&!crab.dead);\n // Controlled nearby resident: test the actual crayfish movement across its complete glare/advance/brood cycle.\n shrimp.x=140;shrimp.y=110;crab.x=100;crab.y=142-crab.s.bottom-1+.5;crab.duncanMode=null;crab.duncanLeft=0;crab.avoid=0;\n let peak=0,advance=0,brood=0;\n for(let k=0;k<210;k++){crab.age+=1/60;crDuncanMotion(crab,1/60);crMove(crab);peak=Math.max(peak,Math.abs(crab.vx));advance+=crab.duncanMode==='advance'?1:0;brood+=crab.duncanMode==='brood'?1:0;}\n assert.ok(advance>0&&brood>0&&crab.duncanThreats>0,'threat cycle actually runs');\n assert.ok(peak<=.151&&crab.x>104,'slow directed pursuit');\n assert.equal(crab.terrainClip,false);assert.ok(!shrimp.dead);\n return {escapeSeparation:d1-d0,crayfishPeak:peak,advanceTicks:advance,broodTicks:brood,shrimpAlive:true};\n});\n",context,{timeout:120000});
console.log(JSON.stringify({passed:context.RESULTS.length,tests:context.RESULTS},null,2));
