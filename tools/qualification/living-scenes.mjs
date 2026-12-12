// Actual standalone browser qualification. No source stubs or synthetic screenshots.
// node tools/qualification/living-scenes.mjs --html xenocean-v6.html --engine firefox --out ci-evidence/living
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html'));
const out=path.resolve(arg('--out','ci-evidence/living-scenes')),ticks=+arg('--ticks','240');
const [width,height]=arg('--grid','384x240').split('x').map(Number);
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
const errors=[],rows=[],report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),grid:[width,height],ticks,rows,errors};
page.on('pageerror',e=>errors.push(e.stack||e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  let seed=71237;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
});
try{
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(()=>globalThis.XO?.N>0);
  report.boot=await page.evaluate(()=>{
    const c=document.createElement('canvas'),g=c.getContext('webgl2')||c.getContext('webgl'),e=g?.getExtension('WEBGL_debug_renderer_info');
    return {scene:XO.ENV.scene?.id,product:XO.product,scenes:XO.ENV.modules.scenes.list().map(s=>s.id),
      reducedFlash:XO.ENV.features.reducedFlash,disco:XO.ENV.features.disco,
      renderer:g?(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)):'Canvas only',
      modules:Object.keys(XO.ENV.modules)};
  });
  assert.equal(report.boot.scene,'living-plasma-grove');
  assert.equal(report.boot.reducedFlash,true);assert.equal(report.boot.disco,false);
  const legacy=['enceladus-vents','europa-abyss','titan-kraken','trappist1e-terminator','lhs1140b-eyeball','toi270d-continuum','lua-facility','lua-crustdust','aquatic-luminous-abyss','aquatic-spectral-reef','aquatic-tidal-estuary','aquatic-plankton-weather','aquatic-submerged-facility','aquatic-vortex-garden','aquatic-critter-cove'];
  for(const id of legacy)assert.ok(report.boot.scenes.includes(id),'retained '+id);
  const ids=args.includes('--all')?report.boot.scenes:report.boot.scenes.filter(id=>id.startsWith('living-'));
  assert.equal(report.boot.scenes.filter(id=>id.startsWith('living-')).length,10);
  assert.ok(report.boot.scenes.includes('living-duncans-barbershop'));
  if(!args.includes('--no-staging')){
    report.staging=[];
    // Yield between stage pairs: hundreds of full grids must not share one
    // synchronous browser task and retain all transient staging allocations.
    for(const id of ids)for(const [w,h]of[[192,120],[384,240],[512,320]])for(const seed of [71237,12345]){
      report.staging.push(await page.evaluate(({id,w,h,seed})=>{
        const S=XO.ENV.modules.scenes;
        const hash=c=>{let v=2166136261;for(const k of ['world','sub','prot','region','wet','sun','gene'])for(const n of c.layers[k])v=Math.imul(v^n,16777619);return v>>>0;};
        try{const a=S._stage(id,seed,w,h),b=S._stage(id,seed,w,h);return {id,w,h,seed,a:hash(a),b:hash(b),warnings:a.warnings||[]};}
        catch(e){return {id,w,h,seed,error:e.message};}
      },{id,w,h,seed}));
    }
    assert.ok(report.staging.every(r=>!r.error&&r.a===r.b),'deterministic staging');
  }
  for(const id of ids){
    const row=await page.evaluate(({id,width,height,ticks})=>{
      const E=XO.ENV,S=E.modules.scenes;
      const load=S.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:width,gridH:height,pbrOn:0}});
      if(!load.ok)return {id,load};
      const initial=XO.crActors.filter(c=>!c.dead&&!c.fade).map(c=>({c,x:c.x,y:c.y}));
      const protectedCells=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i])protectedCells.push([i,XO.world[i],XO.envSub[i]]);
      const start=performance.now();XO.paused=false;
      for(let i=0;i<ticks;i++)XO.step();
      XO.paused=true;const stepMs=(performance.now()-start)/ticks;
      const rt=performance.now();XO.render();const renderMs=performance.now()-rt;
      const trajectories=initial.filter(x=>!x.c.dead).map(x=>({species:x.c.s.id,dx:x.c.x-x.x,dy:x.c.y-x.y,activity:x.c.living?.activity}));
      let peak=0,badVelocity=0;if(XO.vx)for(let i=0;i<XO.N;i++){const u=XO.vx[i],v=XO.vy[i];if(!Number.isFinite(u+v))badVelocity++;else if(XO.world[i]===XO.T.WATER)peak=Math.max(peak,Math.hypot(u,v));}
      return {id,load,initial:initial.length,initialSpecies:[...new Set(initial.map(x=>x.c.s.id))].sort(),
        actors:XO.crActors.filter(c=>!c.dead&&!c.fade).length,species:[...new Set(XO.crActors.filter(c=>!c.dead&&!c.fade).map(c=>c.s.id))].sort(),
        finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy)),
        protected:protectedCells.length,changedProtected:protectedCells.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length,
        census:E.census(),peakLiquidVelocity:peak,badVelocity,stepMs,renderMs,trajectories,
        organisms:E.modules.organisms?.snapshot(),physics:E.modules.livingPhysics?.snapshot(),
        dry:id==='living-regolith-colony'?E.modules.dry?.diag():null,devices:E.modules.devices?.list().map(d=>({id:d.id,type:d.type,state:d.state})),diag:E.diag()};
    },{id,width,height,ticks});
    row.pass=!!row.load.ok&&row.finite&&row.changedProtected===0&&row.badVelocity===0;
    if(id==='living-duncans-barbershop'){
      const expected={duncan_cuttlefish:1,duncan_coralshrimp:3,duncan_silverfin:6};
      const counts={};for(const t of row.trajectories||[])counts[t.species]=(counts[t.species]||0)+1;
      assert.deepEqual(counts,expected,'curated native cast persists');
      assert.equal(row.initial,10);assert.equal(row.actors,10);
      assert.ok(row.census[3]>0&&row.census[3]<width*height*.18,'sparse real coolant');
      for(const id of Object.keys(expected))assert.ok(row.trajectories.some(t=>t.species===id&&Math.hypot(t.dx,t.dy)>1),id+' moves');
    }
    rows.push(row);
    if(row.load.ok){
      const hide=await page.addStyleTag({content:'#xu-belt,#xu-deck,#xu-guide,#xu-toast,#xu-notice{visibility:hidden!important}'});
      // Simulation is stepped synchronously with rAF disabled. Allow the browser
      // compositor to present cleared overlay layers before taking its screenshot.
      await page.waitForTimeout(60);
      await page.locator('#world').screenshot({path:path.join(out,id+'.png')});
      await hide.evaluate(n=>n.remove());
      if(id==='living-kelp-cathedral')await page.screenshot({path:path.join(out,'living-worlds-interface.png')});
    }
    fs.writeFileSync(path.join(out,'scenes.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({id,pass:row.pass,actors:row.actors,initial:row.initial,stepMs:row.stepMs,writes:row.physics?.liquidWrites,errors:errors.length}));
  }
  const bespoke=path.join(path.dirname(html),'xenocean-duncans-barbershop.html');
  assert.ok(fs.existsSync(bespoke),'bespoke evaluator exists');
  await page.goto(pathToFileURL(bespoke).href);
  await page.waitForFunction(()=>globalThis.XO?.N>0);
  report.duncan=await page.evaluate(()=>{
    const E=XO.ENV,cast={};for(const c of XO.crActors)cast[c.s.id]=(cast[c.s.id]||0)+1;
    const result=E.modules.exhibition.enter();XO.paused=true;XO.render();
    return {scene:E.scene?.id,cast,soft:XO.P.crSoftFlora,exhibit:result.active,reducedFlash:E.features.reducedFlash,disco:E.features.disco};
  });
  report.duncan.sha256=createHash('sha256').update(fs.readFileSync(bespoke)).digest('hex');
  assert.equal(report.duncan.scene,'living-duncans-barbershop');assert.deepEqual(report.duncan.cast,{duncan_cuttlefish:1,duncan_coralshrimp:3,duncan_silverfin:6});
  assert.equal(report.duncan.soft,1);assert.equal(report.duncan.exhibit,true);assert.equal(report.duncan.reducedFlash,true);assert.equal(report.duncan.disco,false);
  await page.waitForTimeout(100);await page.screenshot({path:path.join(out,'duncan-standalone-exhibition.png')});
  await page.evaluate(()=>{globalThis.__duncanWorld=XO.ENV.hashWorld();globalThis.__duncanCompanions=XO.crActors.filter(c=>c.s.id!=='duncan_cuttlefish');XO.ENV.modules.exhibition.reveal();});
  await page.locator('#xo-exhibit-duncan').click();
  const switched=await page.evaluate(()=>{
    const c=XO.crActors.find(c=>c.s.id==='duncan_crayfish'),cast=XO.crActors.map(c=>c.s.id);
    const same=XO.ENV.hashWorld()===globalThis.__duncanWorld&&globalThis.__duncanCompanions.every(c=>XO.crActors.includes(c)&&!c.dead);
    return {cast,same,kind:c?.s.kind,hero:XO.ENV.modules.duncanExhibit.hero()};
  });
  assert.equal(switched.hero,'crayfish');assert.equal(switched.kind,'crawler');assert.equal(switched.cast.length,10);assert.ok(!switched.cast.includes('duncan_cuttlefish')&&switched.same);
  await page.evaluate(()=>{XO.paused=false;for(let k=0;k<480;k++)XO.step();XO.paused=true;XO.render();});
  await page.locator('#world').screenshot({path:path.join(out,'duncan-crayfish.png')});
  await page.evaluate(()=>XO.ENV.modules.exhibition.reveal());
  await page.locator('#xo-exhibit-duncan').click();
  assert.equal(await page.evaluate(()=>XO.ENV.modules.duncanExhibit.hero()),'cuttlefish');
  report.duncan.crayfish=switched;
  report.pass=rows.every(r=>r.pass)&&errors.length===0;
}catch(e){report.failure=e.stack||String(e);report.pass=false;console.error(report.failure);}
finally{
  fs.writeFileSync(path.join(out,'scenes.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
if(!report.pass)process.exitCode=1;
