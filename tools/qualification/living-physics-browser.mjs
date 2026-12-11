// Native-engine physical witnesses for the generated standalone application.
// Usage: XO_PLAYWRIGHT=/path/to/node PLAYWRIGHT_BROWSERS_PATH=/path/to/browsers
// node tools/qualification/living-physics-browser.mjs xenocean-v6.html [--firefox] [--out report.json]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'living-physics-runner.cjs'));
const pw=require('playwright');
const args=process.argv.slice(2),file=path.resolve(args.find(a=>a.endsWith('.html'))||'xenocean-v6.html'),engine=args.includes('--firefox')?'firefox':'chromium';
const output=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const browser=await pw[engine].launch(),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{
  let seed=71337;globalThis.__livingReseed=n=>seed=n>>>0;
  Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  window.requestAnimationFrame=()=>0;try{localStorage.clear();}catch{}
});
await page.goto(pathToFileURL(file).href+'?scene=factory');
await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.livingPhysics&&XO.vx&&XO.vy);
const platform=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
  return {userAgent:navigator.userAgent,renderer:gl?gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER):'Canvas / WebGL unavailable',scope:'software browser runtime; no owner physical GPU acceptance'};
});
await page.evaluate(()=>{
  globalThis.__livingLoad=(id,w=192,h=120)=>{
    __livingReseed(628177);const r=XO.ENV.modules.scenes.load(id,{checkpoint:false,silent:true,override:{autoFit:0,gridW:w,gridH:h},locks:'override'});
    if(!r.ok)throw new Error(JSON.stringify(r));XO.paused=false;XO.P.crSpawn=0;return r;
  };
  globalThis.__livingRun=n=>{for(let k=0;k<n;k++)XO.step();};
  globalThis.__livingCounts=()=>{const c=Array(21).fill(0);for(const t of XO.world)c[t]++;return c;};
});
async function check(name,fn,predicate){
  try{const data=await page.evaluate(fn);const ok=predicate(data);results.push({name,ok,data});console.log((ok?'PASS ':'FAIL ')+name+' '+JSON.stringify(data));}
  catch(e){results.push({name,ok:false,error:e.message});console.error('FAIL '+name+' '+e.message);}
}
await check('native liquid trajectories differ with wake feedback enabled',()=>{
  const E=XO.ENV,P=E.modules.livingPhysics;
  __livingLoad('living-migration-corridor');P.setOption('wakes',false);P.setOption('sediment',false);__livingRun(420);
  const a=XO.vx.slice(),b=XO.vy.slice(),world=XO.world.slice(),off=P.snapshot(),poses=XO.crActors.map(c=>[c.x,c.y]);
  __livingLoad('living-migration-corridor');P.setOption('wakes',true);P.setOption('sediment',false);__livingRun(420);
  let changed=0,l1=0,materialChanged=0,trajectory=0;
  for(let i=0;i<XO.N;i++){const d=Math.abs(a[i]-XO.vx[i])+Math.abs(b[i]-XO.vy[i]);if(d>1e-7)changed++;l1+=d;if(world[i]!==XO.world[i])materialChanged++;}
  for(let i=0;i<Math.min(poses.length,XO.crActors.length);i++)trajectory+=Math.hypot(poses[i][0]-XO.crActors[i].x,poses[i][1]-XO.crActors[i].y);
  return {offWrites:off.liquidWrites,on:P.snapshot(),changedVelocityCells:changed,velocityL1:l1,changedMaterialCells:materialChanged,trajectoryDistance:trajectory};
},r=>r.offWrites===0&&r.on.liquidWrites>0&&r.changedVelocityCells>20&&r.velocityL1>.1);
await check('actual core cell arrays obey physical OFF and protected-material invariants',()=>{
  __livingLoad('living-kelp-cathedral');const E=XO.ENV,P=E.modules.livingPhysics;__livingRun(60);
  P.setOption('sediment',false);const w=XO.world.slice(),s=XO.envSub.slice(),x=XO.vx.slice(),y=XO.vy.slice(),prot=XO.envProt.slice();
  for(let k=0;k<30;k++){E.tick++;E.simTime+=1/60;P.afterMove(XO.crActors,1/60);}
  let liquidChanged=0,invalid=0;
  for(let i=0;i<XO.N;i++){const changed=XO.vx[i]!==x[i]||XO.vy[i]!==y[i];if(changed&&w[i]===3&&!prot[i])liquidChanged++;if((changed&&(w[i]!==3||prot[i]))||w[i]!==XO.world[i]||s[i]!==XO.envSub[i])invalid++;}
  P.setOption('wakes',false);const offX=XO.vx.slice(),offY=XO.vy.slice();
  for(let k=0;k<30;k++){E.tick++;E.simTime+=1/60;P.afterMove(XO.crActors,1/60);}
  let offChanges=0;for(let i=0;i<XO.N;i++)if(XO.vx[i]!==offX[i]||XO.vy[i]!==offY[i])offChanges++;
  return {liquidChanged,invalid,offChanges};
},r=>r.liquidChanged>0&&r.invalid===0&&r.offChanges===0);
await check('silt exchanges preserve native per-step material census and protection',()=>{
  __livingLoad('living-silt-garden');const P=XO.ENV.modules.livingPhysics,base=P.afterMove;let exchanges=0,violations=0,changed=0;
  P.afterMove=(actors,dt)=>{
    const before=__livingCounts(),world=XO.world.slice(),sub=XO.envSub.slice(),moves=P.stats.sedimentMoves;base(actors,dt);
    const after=__livingCounts();for(let k=0;k<before.length;k++)if(before[k]!==after[k])violations++;
    for(let i=0;i<XO.N;i++){if(XO.envProt[i]&&(world[i]!==XO.world[i]||sub[i]!==XO.envSub[i]))violations++;if(world[i]!==XO.world[i])changed++;}
    exchanges+=P.stats.sedimentMoves-moves;
  };
  try{__livingRun(600);}finally{P.afterMove=base;}
  return {exchanges,changedCellsAcrossHooks:changed,violations,physics:P.snapshot(),actors:XO.crActors.length};
},r=>r.exchanges>0&&r.changedCellsAcrossHooks>=2*r.exchanges&&r.violations===0);
await check('authored dry colony initialization preserves exact staged geometry',()=>{
  __livingLoad('living-regolith-colony',384,240);const E=XO.ENV,S=E.modules.scenes,D=E.modules.dry,stage=S._stage(E.scene.id,E.seed,XO.W,XO.H);
  let differences=0,overlaps=0,solidFootprints=0;
  for(let i=0;i<XO.N;i++)if(XO.world[i]!==stage.layers.world[i]||XO.envSub[i]!==stage.layers.sub[i]||XO.envProt[i]!==stage.layers.prot[i]||XO.envRegion[i]!==stage.layers.region[i])differences++;
  for(let a=0;a<XO.crActors.length;a++){
    const c=XO.crActors[a],x=Math.floor(c.x)-c.s.ox,y=Math.floor(c.y)-c.s.oy;
    for(let yy=y;yy<y+c.s.h;yy++)for(let xx=x;xx<x+c.s.w;xx++)if(XO.world[xx+yy*XO.W]!==0)solidFootprints++;
    for(let b=a+1;b<XO.crActors.length;b++){const o=XO.crActors[b],u=Math.floor(o.x)-o.s.ox,v=Math.floor(o.y)-o.s.oy;if(x<u+o.s.w&&x+c.s.w>u&&y<v+o.s.h&&y+c.s.h>v)overlaps++;}
  }
  return {differences,overlaps,solidFootprints,reports:D.state.regions.map(r=>r.authoredReport),dry:D.diag()};
},r=>r.differences===0&&r.overlaps===0&&r.solidFootprints===0&&r.dry.colonies.length===2&&r.dry.actors>=8);
await check('native dry excavation conserves substrate and retains zero water',()=>{
  __livingLoad('living-regolith-colony',384,240);const D=XO.ENV.modules.dry,start=D.diag();__livingRun(1200);const end=D.diag();
  let invalid=0;for(const c of XO.crActors)if(!Number.isFinite(c.x+c.y+c.energy)||c.x<0||c.y<0||c.x>=XO.W||c.y>=XO.H)invalid++;
  return {initialMass:start.mass.total,finalMass:end.mass.total,invalid,dry:end,physics:XO.ENV.modules.livingPhysics.snapshot()};
},r=>r.invalid===0&&r.initialMass===r.finalMass&&r.dry.water===0&&r.dry.stats.excavated>0&&Math.abs(r.dry.energy.residual)<.01);
await check('wet scene load clears dry architecture and pending physical state',()=>{
  __livingLoad('living-colonial-gardens',192,120);const E=XO.ENV,D=E.modules.dry,P=E.modules.livingPhysics,initial=P.snapshot();__livingRun(180);
  return {dry:D.diag(),initial,physics:P.snapshot(),dryActors:XO.crActors.filter(c=>!!c.dr).length};
},r=>r.dry.adopted.length===0&&r.dry.nodes===0&&r.dry.colonies.length===0&&r.dryActors===0&&r.initial.liquidWrites===0&&r.initial.disturbanceCells===0);
await check('sustained native kelp and silt remain finite within coupling budgets',()=>{
  const rows=[];
  for(const id of ['living-kelp-cathedral','living-silt-garden']){
    __livingLoad(id,192,120);const count=XO.crActors.length;__livingRun(1800);
    let invalid=0,peak=0;for(let i=0;i<XO.N;i++){if(!Number.isFinite(XO.vx[i]+XO.vy[i]))invalid++;peak=Math.max(peak,Math.abs(XO.vx[i]),Math.abs(XO.vy[i]));}
    for(const c of XO.crActors)if(!Number.isFinite(c.x+c.y+c.energy)||c.x<0||c.y<0||c.x>=XO.W||c.y>=XO.H)invalid++;
    rows.push({id,initialActors:count,finalActors:XO.crActors.length,invalid,peakNativeComponent:peak,physics:XO.ENV.modules.livingPhysics.snapshot()});
  }return rows;
},rows=>rows.every(r=>r.invalid===0&&r.finalActors>0&&r.physics.peakWrites<=r.physics.settings.maxWrites));
results.push({name:'no browser errors',ok:errors.length===0,data:errors});
const product=await page.evaluate(()=>globalThis.XO_PRODUCT||null);
const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),product,platform,time:new Date().toISOString(),passed:results.filter(r=>r.ok).length,total:results.length,results};
if(output){fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({engine,passed:report.passed,total:report.total,errors}));await browser.close();
if(results.some(r=>!r.ok))process.exitCode=1;
