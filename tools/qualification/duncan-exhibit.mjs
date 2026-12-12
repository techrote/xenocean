
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve('xenocean-duncans-barbershop.html'),out=path.resolve(arg('--out','ci-evidence/duncan-'+engine));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[],rows=[];
const report={engine,sha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),rows,errors};
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=71237;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
try{
 await page.goto(pathToFileURL(html).href);await page.wait_forFunction(()=>globalThis.XO?.N>0);
 assert.equal(await page.evaluate(()=>XO.ENV.scene?.id),'living-duncans-barbershop');
 for(const [w,h]of [[192,120],[384,240],[512,320]]){
  const boot=await page.evaluate(({w,h})=>{
   const E=XO.ENV;XO.paused=true;const r=E.modules.scenes.load('living-duncans-barbershop',{locks:'override',silent:true,override:{autoFit:0,gridW:w,gridH:h,pbrOn:0}});
   const cast={};for(const c of XO.crActors)cast[c.s.id]=(cast[c.s.id]||0)+1;
   globalThis.__companions=XO.crActors.filter(c=>c.s.id!=='duncan_cuttlefish');globalThis.__world=E.hashWorld();
   E.modules.exhibition.enter();XO.render();
   return {load:r.ok,cast,soft:XO.P.crSoftFlora,water:E.census()[XO.T.WATER],grid:[XO.W,XO.H],reduced:E.features.reducedFlash};
  },{w,h});
  assert.equal(boot.load,true);assert.deepEqual(boot.cast,{duncan_cuttlefish:1,duncan_coralshrimp:3,duncan_silverfin:6});assert.equal(boot.soft,1);assert.equal(boot.reduced,true);assert.ok(boot.water>0&&boot.water<w*h*.18);
  if(w===384){await page.waitForTimeout(80);await page.locator('#world').screenshot({path:path.join(out,'cuttlefish.png')});}
  await page.evaluate(()=>XO.ENV.modules.exhibition.reveal());
  await page.locator('#xo-exhibit-duncan').click();
  const swap=await page.evaluate(()=>{
   const E=XO.ENV,c=XO.crActors.find(c=>c.s.id==='duncan_crayfish');
   const unchanged=E.hashWorld()===globalThis.__world&&globalThis.__companions.every(x=>XO.crActors.includes(x)&&!x.dead);
   const x=c?.x,y=c?.y;XO.paused=false;
   let travel=0,clip=0;
   for(let k=0;k<480;k++){const a=c?.x,b=c?.y;XO.step();if(c){travel+=Math.hypot(c.x-a,c.y-b);if(c.terrainClip)clip++;}}
   XO.paused=true;XO.render();
   return {hero:E.modules.duncanExhibit.hero(),count:XO.crActors.length,unchanged,kind:c?.s.kind,travel,clip,start:[x,y],end:[c?.x,c?.y],finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y))};
  });
  assert.equal(swap.hero,'crayfish');assert.equal(swap.kind,'crawler');assert.equal(swap.count,10);assert.ok(swap.unchanged&&swap.finite&&swap.travel>1,JSON.stringify(swap));
  if(w===384){await page.waitForTimeout(80);await page.locator('#world').screenshot({path:path.join(out,'crayfish.png')});}
  await page.evaluate(()=>XO.ENV.modules.exhibition.reveal());
  await page.locator('#xo-exhibit-duncan').click();assert.equal(await page.evaluate(()=>XO.ENV.modules.duncanExhibit.hero()),'cuttlefish');
  assert.equal(await page.evaluate(()=>XO.crActors.length),10);
  rows.push({boot,swap});
  await page.evaluate(()=>XO.ENV.modules.exhibition.exit({lab:false}));
 }
 report.pass=errors.length===0;assert.ok(report.pass,JSON.stringify(errors));
}catch(e){report.failure=e.stack||String(e);report.pass=false;console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'qualification.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
