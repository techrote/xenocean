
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
 await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
 assert.equal(await page.evaluate(()=>XO.ENV.scene?.id),'living-duncans-barbershop');
 for(const [w,h]of [[384,240],[192,120],[512,320]]){
  const boot=await page.evaluate(({w,h})=>{
   const E=XO.ENV;XO.paused=true;const r=E.modules.scenes.load('living-duncans-barbershop',{locks:'override',silent:true,override:{autoFit:0,gridW:w,gridH:h,pbrOn:0}});
   const cast={};for(const c of XO.crActors)cast[c.s.id]=(cast[c.s.id]||0)+1;
   globalThis.__companions=XO.crActors.filter(c=>c.s.id!=='duncan_cuttlefish');globalThis.__world=E.hashWorld();
   E.modules.exhibition.enter();XO.render();
   let suspended=0;for(let i=0;i<XO.N;i++){const y=Math.floor(i/XO.W);if(XO.world[i]===XO.T.WATER&&y>=XO.H*.08&&y<XO.H*.79)suspended++;}
   return {load:r.ok,cast,soft:XO.P.crSoftFlora,water:E.census()[XO.T.WATER],suspended,grid:[XO.W,XO.H],reduced:E.features.reducedFlash};
  },{w,h});
  assert.equal(boot.load,true);assert.deepEqual(boot.cast,{duncan_cuttlefish:1,duncan_coralshrimp:3,duncan_silverfin:6});assert.equal(boot.soft,1);assert.equal(boot.reduced,true);assert.ok(boot.water>w*h*.10&&boot.water<w*h*.18);assert.ok(boot.suspended>w*h*.065,JSON.stringify(boot));
  if(w===384){const hide=await page.addStyleTag({content:'#xo-exhibit-bar{visibility:hidden!important}'});await page.waitForTimeout(80);await page.locator('#world').screenshot({path:path.join(out,'cuttlefish.png')});await hide.evaluate(n=>n.remove());}
  await page.evaluate(()=>XO.ENV.modules.exhibition.reveal());
  await page.locator('#xo-exhibit-duncan').click();
  const switchDiagnostic=await page.evaluate(()=>({hero:XO.ENV.modules.duncanExhibit.hero(),cast:XO.crActors.map(c=>({id:c.s.id,x:c.x,y:c.y,w:c.s.w,h:c.s.h})),status:document.querySelector('#xo-exhibit-status')?.textContent}));
  console.log(JSON.stringify({w,h,switchDiagnostic}));
  assert.equal(switchDiagnostic.hero,'crayfish',JSON.stringify(switchDiagnostic));
  const swap=await page.evaluate(()=>{
   const E=XO.ENV,c=XO.crActors.find(c=>c.s.id==='duncan_crayfish');
   const unchanged=E.hashWorld()===globalThis.__world&&globalThis.__companions.every(x=>XO.crActors.includes(x)&&!x.dead);
   const x=c?.x,y=c?.y;XO.paused=false;
   let travel=0,clip=0,crayPeak=0,shrimpPeak=0,dartTicks=0,hoverTicks=0,advanceTicks=0;
   const shrimp=XO.crActors.filter(a=>a.s.id==='duncan_coralshrimp'),frames=[];
   function coolant(){
     let total=0,suspended=0,top=0,velocity=0;
     for(let i=0;i<XO.N;i++)if(XO.world[i]===XO.T.WATER){const row=Math.floor(i/XO.W);total++;velocity+=Math.hypot(XO.vx[i],XO.vy[i]);if(row>=XO.H*.08&&row<XO.H*.79)suspended++;if(row<XO.H*.08)top++;}
     return {total,suspended,top,velocity:velocity/Math.max(1,total),suspendedFraction:suspended/XO.N,topFraction:top/XO.N};
   }
   const ticks=XO.W>=360&&XO.W<=420?1800:480;
   for(let k=0;k<ticks;k++){
     const a=c?.x,b=c?.y;XO.step();
     if(c){travel+=Math.hypot(c.x-a,c.y-b);crayPeak=Math.max(crayPeak,Math.abs(c.vx));if(c.terrainClip)clip++;if(c.duncanMode==='advance')advanceTicks++;}
     for(const s of shrimp){shrimpPeak=Math.max(shrimpPeak,Math.hypot(s.vx,s.vy));if(s.duncanMode==='dart'||s.duncanMode==='evade')dartTicks++;if(s.duncanMode==='hover')hoverTicks++;}
     if(k===479||k===ticks-1)frames.push({ticks:k+1,...coolant()});
   }
   XO.paused=true;XO.render();
   return {hero:E.modules.duncanExhibit.hero(),count:XO.crActors.length,unchanged,kind:c?.s.kind,travel,clip,start:[x,y],end:[c?.x,c?.y],finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y)),crayPeak,shrimpPeak,dartTicks,hoverTicks,advanceTicks,threats:c?.duncanThreats||0,evades:shrimp.reduce((n,s)=>n+(s.duncanEvades||0),0),darts:shrimp.reduce((n,s)=>n+(s.duncanDarts||0),0),frames};
  });
  rows.push({boot,swap});
  console.log(JSON.stringify({w,h,boot,swap}));
  assert.equal(swap.hero,'crayfish');assert.equal(swap.kind,'crawler');assert.equal(swap.count,10);assert.ok(swap.unchanged&&swap.finite&&swap.travel>1,JSON.stringify(swap));
  assert.ok(swap.shrimpPeak>.75&&swap.crayPeak<=.151&&swap.shrimpPeak>swap.crayPeak*5,JSON.stringify(swap));
  assert.ok(swap.dartTicks>10&&swap.hoverTicks>10&&swap.darts+swap.evades>2,JSON.stringify(swap));
  assert.ok(swap.frames.every(f=>f.suspendedFraction>.025&&f.total<w*h*.18&&f.topFraction<.06&&f.velocity>.02),JSON.stringify(swap));
  console.log(JSON.stringify({w,h,boot,swap}));
  if(w===384){const hide=await page.addStyleTag({content:'#xo-exhibit-bar{visibility:hidden!important}'});await page.waitForTimeout(80);await page.locator('#world').screenshot({path:path.join(out,'crayfish.png')});await hide.evaluate(n=>n.remove());}
  await page.evaluate(()=>XO.ENV.modules.exhibition.reveal());
  await page.locator('#xo-exhibit-duncan').click();assert.equal(await page.evaluate(()=>XO.ENV.modules.duncanExhibit.hero()),'cuttlefish');
  assert.equal(await page.evaluate(()=>XO.crActors.length),10);
  await page.evaluate(()=>XO.ENV.modules.exhibition.exit({lab:false}));
 }
 report.pass=errors.length===0;assert.ok(report.pass,JSON.stringify(errors));
}catch(e){report.failure=e.stack||String(e);report.pass=false;console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'qualification.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
