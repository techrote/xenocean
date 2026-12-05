// Standalone browser contract and per-habitat screenshot gallery.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url)),engine=process.argv.includes('--firefox')?'firefox':'chromium';
const out=path.resolve(process.env.XO_EVIDENCE||path.join(here,'../../ci-evidence'),'warframe-gallery-'+engine);
fs.mkdirSync(out,{recursive:true});
const html=process.argv[2]&&!process.argv[2].startsWith('--')?path.resolve(process.argv[2]):path.join(out,'xenocean-v3.html');
if(!fs.existsSync(html))execFileSync(process.execPath,[path.join(here,'../build.mjs'),'--out',html]);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch();
const rows=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
 await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
 const catalog=await page.evaluate(()=>{const E=XO.ENV,M=E.modules.warframeHabitats;return{batches:M.batches,species:M.species,types:XO.crTypes.filter(t=>M.species.includes(t.id)).map(t=>({id:t.id,weight:t.spawnWeight,w:t.w,h:t.h,pixels:t.pixels.length,rect:t.sprite.every(r=>r.length===t.w),profile:!!E.speciesProfiles.get(t.id),tips:t.tips.every(Boolean),art:t.sprite.join('/')}))};});
 assert.equal(catalog.batches.length,9);assert.equal(catalog.species.length,44);assert.equal(new Set(catalog.species).size,44);
 assert.deepEqual(catalog.batches.map(b=>b.species.length),[3,4,6,4,5,4,7,6,5]);
 assert.equal(new Set(catalog.types.map(t=>t.art)).size,44);
 assert.ok(catalog.types.every(t=>t.weight===0&&t.w>0&&t.h>0&&t.rect&&t.pixels>0&&t.tips&&t.profile));
 for(const b of catalog.batches){
  const result=await page.evaluate(b=>{
   const E=XO.ENV,S=E.modules.scenes;XO.paused=true;XO.applyValues({autoFit:0,gridW:384,gridH:240,pbrOn:0});
   const a=S._stage(b.id,13579,384,240),c=S._stage(b.id,13579,384,240),d=S._stage(b.id,24680,384,240);
   const hash=x=>{let h=2166136261;for(const k of ['world','sub','prot','region'])for(const v of x.layers[k])h=Math.imul(h^v,16777619);return h>>>0;};
   const load=S.load(b.id,{seed:13579,locks:'override',silent:true});if(!load.ok)return{load};
   const initial=[...new Set(XO.crActors.map(c=>c.s.id))].sort(),start=XO.crActors.map(c=>({c,x:c.x,y:c.y}));
   const initialWater=E.census()[XO.T.WATER],initialCount=XO.crActors.length;
   const protection=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i])protection.push([i,XO.world[i],XO.envSub[i]]);
   XO.paused=false;for(let i=0;i<240;i++)XO.step();XO.paused=true;XO.render();
   return{load,initialWater,initialCount,coverage:initialWater/XO.N,behaviour:E.modules.warframeHabitats.snapshot(),hashes:[hash(a),hash(c),hash(d)],initial,expected:Object.keys(E.scene.spawn.critters).sort(),live:XO.crActors.map(c=>c.s.id),water:E.census()[XO.T.WATER],moved:start.some(({c,x,y})=>Math.hypot(c.x-x,c.y-y)>1),finite:XO.crActors.every(c=>Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=0&&c.x<XO.W&&c.y>=0&&c.y<XO.H),protected:protection.length,changed:protection.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length};
  },b);
  assert.equal(result.load.ok,true,JSON.stringify(result));assert.equal(result.hashes[0],result.hashes[1]);assert.notEqual(result.hashes[0],result.hashes[2]);
  assert.deepEqual(result.expected,[...b.species].sort());assert.deepEqual(result.initial,[...b.species].sort(),b.id+' initial roster');
  assert.ok(result.initialCount>b.species.length,b.id+' initial population');assert.ok(result.coverage>.40,b.id+' initial coolant coverage '+result.coverage);
  assert.ok(result.behaviour.steers>0&&result.behaviour.mixed>0&&result.behaviour.wakeEvents>0&&result.behaviour.liquidWrites>0&&result.behaviour.peakWrites<=512,b.id+' behaviour witness '+JSON.stringify(result.behaviour));
  assert.ok(result.live.length&&result.live.every(id=>b.species.includes(id)));assert.ok(result.moved&&result.finite&&result.water>0&&result.protected>0);assert.equal(result.changed,0);
  await page.screenshot({path:path.join(out,b.id+'.png')});rows.push({id:b.id,...result});
 }
 const legacy=await page.evaluate(()=>{XO.ENV.legacySetup();XO.paused=false;for(let i=0;i<240;i++)XO.step();return{scene:XO.ENV.scene,foreign:XO.crActors.filter(c=>c.s.id.startsWith('wf-')).length,weights:XO.crTypes.filter(t=>t.id.startsWith('wf-')).map(t=>t.spawnWeight)};});
 assert.equal(legacy.scene,null);assert.equal(legacy.foreign,0);assert.ok(legacy.weights.every(w=>w===0));assert.deepEqual(errors,[]);
}finally{fs.writeFileSync(path.join(out,'qualification.json'),JSON.stringify({rows,errors},null,2));await browser.close();}
console.log('Warframe-inspired habitat gallery PASS: '+rows.length+' scenes');
