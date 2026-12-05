// Real browser smoke plus contract-level endurance tests. Failures are preserved per case.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [html,engine,out]=process.argv.slice(2);
const req=createRequire(path.join(process.env.XO_PLAYWRIGHT||'C:/temp/xo-tools','x.js'));
const pw=req('playwright'), browser=await pw[engine].launch();
const reports=[];
let available=[];
async function witness(name,fn){
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const started=Date.now();
  let evidence=null,reason=null;
  try{
    await page.addInitScript(()=>{let a=0x12345678;Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(html)).href+'?scene=factory');
    await page.waitForFunction(()=>globalThis.XO&&XO.N>0,undefined,{timeout:30000});
    evidence=await fn(page);
  }catch(e){reason=String(e.stack||e);}
  finally{
    try{await page.evaluate(()=>XO.render());await page.screenshot({path:path.join(out,name+'.png'),timeout:30000});}catch(e){errors.push(String(e));}
    await page.close();
  }
  const ok=!reason&&!errors.length;
  reports.push({name,ok,seconds:(Date.now()-started)/1000,evidence,reason,errors});
  fs.writeFileSync(path.join(out,'browser-contracts.json'),JSON.stringify(reports,null,2)+'\n');
  console.log(JSON.stringify(reports.at(-1)));
}
try{
 await witness('boot-and-step',async p=>{
   const d=await p.evaluate(()=>{XO.paused=false;const t=XO.ENV.tick;for(let i=0;i<120;i++)XO.step();XO.paused=true;XO.render();return {before:t,after:XO.ENV.tick,diag:XO.ENV.diag(),census:XO.ENV.census()};});
   available=d.diag.modules;assert.equal(d.after-d.before,120);assert.equal(d.census.reduce((a,b)=>a+b,0),d.diag.W*d.diag.H);return d;
 });
 if(available.includes('scenes')){
  await witness('scene-catalogue',async p=>{
   const data=await p.evaluate(()=>{
    XO.paused=true;const S=XO.ENV.modules.scenes;
    const list=S.list();const result=[];
    const hash=ctx=>{let h=2166136261;for(const k of ['world','sub','prot','region','wet','sun','gene'])for(const v of ctx.layers[k])h=Math.imul(h^v,16777619);return h>>>0;};
    for(const s of list)for(const [w,h] of [[192,120],[384,240],[512,320]]){try{const a=S._stage(s.id,12345,w,h),b=S._stage(s.id,12345,w,h);result.push({id:s.id,w,h,a:hash(a),b:hash(b)});}catch(e){result.push({id:s.id,w,h,error:e.message});}}
    return {count:list.length,result};
   });
   fs.writeFileSync(path.join(out,'scene-staging.json'),JSON.stringify(data,null,2));
   assert.equal(data.count,15);assert.equal(data.result.length,45);assert.deepEqual([...new Set(data.result.map(r=>r.id))].sort(),["enceladus-vents","europa-abyss","titan-kraken","trappist1e-terminator","lhs1140b-eyeball","toi270d-continuum","lua-facility","lua-crustdust","aquatic-luminous-abyss","aquatic-spectral-reef","aquatic-tidal-estuary","aquatic-plankton-weather","aquatic-submerged-facility","aquatic-vortex-garden","aquatic-critter-cove"].sort());assert.ok(data.result.every(r=>!r.error&&r.a===r.b),'staged scenes differ or fail');return data;
  });
  const list=await (async()=>{const p=await browser.newPage();try{await p.goto(pathToFileURL(path.resolve(html)).href);return await p.evaluate(()=>XO.ENV.modules.scenes.list().map(s=>s.id));}finally{await p.close();}})();
  for(const id of list)await witness('scene-'+id,async p=>{
    const r=await p.evaluate(id=>{XO.paused=true;const E=XO.ENV,S=E.modules.scenes;const load=S.load(id,{seed:12345,locks:'override',silent:true});if(!load.ok)return {load};const protectedCells=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i])protectedCells.push([i,XO.world[i],XO.envSub[i]]);XO.paused=false;for(let i=0;i<120;i++)XO.step();XO.paused=true;return {load,changedProtected:protectedCells.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length,diag:E.diag()};},id);
    assert.equal(r.load.ok,true,JSON.stringify(r));assert.equal(r.changedProtected,0);return r;
  });
 }
 if(available.includes('fluids'))for(const letter of ['A','B','C','D'])await witness('fluid-'+letter,async p=>{
   const initial=await p.evaluate(letter=>{
     XO.paused=true;XO.applyValues({autoFit:0,gridW:128,gridH:96,crOn:0,coolantTrickleOn:0,coolantEvapRate:0,rainPerTick:0,fireOn:0});
     XO.setup();XO.paused=true;const F=XO.ENV.modules.fluids;F.cfg.every=1;const c=F.testCase(letter);return {case:c,grid:[XO.W,XO.H],tick:XO.ENV.tick};
   },letter);
   const samples=[];
   for(let i=0;i<10;i++)samples.push(await p.evaluate(idx=>{const F=XO.ENV.modules.fluids;XO.paused=false;for(let j=0;j<1000;j++)XO.step();XO.paused=true;return {tick:XO.ENV.tick,stats:F.stats(idx),interface:F.interfaceMetric(idx),perf:F.perf()};},initial.case.domain));
   const data={initial,samples};fs.writeFileSync(path.join(out,'fluid-'+letter+'.json'),JSON.stringify(data,null,2));
   assert.equal(samples.at(-1).tick-initial.tick,10000);assert.ok(samples.every(s=>s.stats&&s.stats.bad===0&&Number.isFinite(s.stats.errPct)&&Math.abs(s.stats.errPct)<.5&&s.stats.external===0&&s.stats.total>=0),'nonfinite state, external leakage or >=0.5% mass error');
   if(letter==='C')assert.ok(samples.at(-1).stats.scFrac>.9&&samples.at(-1).stats.liquid===0,'continuum retains a separate liquid phase');
   return data;
 });
 if(available.includes('dry'))await witness('dry-endurance',async p=>{
   const initial=await p.evaluate(()=>{XO.paused=true;XO.applyValues({autoFit:0,gridW:256,gridH:160});XO.setup();XO.paused=true;const D=XO.ENV.modules.dry;D.testScene({seed:22});return {tick:XO.ENV.tick,diag:D.diag(),grid:[XO.W,XO.H]};});
   await p.evaluate(()=>XO.render());await p.screenshot({path:path.join(out,'dry-before.png')});
   const samples=[];
   for(let i=0;i<10;i++)samples.push(await p.evaluate(()=>{const D=XO.ENV.modules.dry;XO.paused=false;let maxWater=0;for(let j=0;j<500;j++){XO.step();if(j%10===0)maxWater=Math.max(maxWater,XO.ENV.census()[XO.T.WATER]);}XO.paused=true;return {tick:XO.ENV.tick,diag:D.diag(),maxWater};}));
   const data={initial,samples};fs.writeFileSync(path.join(out,'dry-endurance.json'),JSON.stringify(data,null,2));
   assert.equal(samples.at(-1).tick-initial.tick,5000);assert.ok(samples.every(s=>s.maxWater===0&&s.diag.water===0),'water appeared in dry world');assert.ok(samples.every(s=>s.diag.mass.total===initial.diag.mass.total),'dry solid inventory changed');assert.ok(samples.at(-1).diag.stats.excavated>initial.diag.stats.excavated,'no excavation witnessed');return data;
 });
}finally{await browser.close();}
console.log(JSON.stringify({available,passed:reports.filter(r=>r.ok).length,total:reports.length}));
process.exitCode=reports.length&&reports.every(r=>r.ok)?0:1;
