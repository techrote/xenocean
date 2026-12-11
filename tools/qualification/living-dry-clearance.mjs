// Fresh native granular/body contact witnesses. The stationary test worker is
// naturally dormant, with an explicitly empty colony energy store. Only the
// fixture supplies grains; native gravity and native swap own their motion.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'dry-clearance-runner.cjs'));
const args=process.argv.slice(2),file=path.resolve(args.find(x=>x.endsWith('.html'))||'xenocean-v6.html');
const engine=args.includes('--firefox')?'firefox':'chromium',out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const browser=await require('playwright')[engine].launch(process.env.XO_BROWSER?{executablePath:process.env.XO_BROWSER}:{}),rows=[];
try{
 for(const authored of [true,false])for(const enabled of [false,true]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=628177;Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};try{localStorage.clear();}catch{}});
  await page.goto(pathToFileURL(file).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.dry?.adoptAuthoredRegion);
  const data=await page.evaluate(({authored,enabled})=>{
   const E=XO.ENV,D=E.modules.dry;const loaded=E.modules.scenes.load('living-regolith-colony',{seed:6201206,checkpoint:false,silent:true,override:{autoFit:0,gridW:384,gridH:240},locks:'override'});if(!loaded.ok)throw Error('load failed');
   XO.paused=false;XO.P.crSpawn=0;D.DP.life=0;D.DP.erasOn=0;D.DP.disturbance=0;D.DP.bodyClearance=+enabled;E.modules.livingPhysics.enable(false);
   const c=XO.crActors[0],col=D.state.colonies[0];XO.crActors.splice(1);D.state.tracked=new Set([c]);D.state.colonies.splice(1);
   D.state.collectors=[];D.state.pulses=[];D.state.rings=[];D.state.cellRes.fill(0);D.state.surfY.fill(146);D.state.slumpSet?.clear();
   Object.assign(col,{authored,store:0,charge:0,bank:0,members:1});for(const k of Object.keys(D.state.energy))D.state.energy[k]=0;D.state.energy.initial=1;
   for(let y=0;y<XO.H;y++)for(let x=0;x<XO.W;x++){const i=x+y*XO.W;XO.world[i]=y>=146?XO.T.ROCK:XO.T.EMPTY;XO.envSub[i]=y>=146?D.SUB.bedrock:0;XO.envProt[i]=y>=146?1:0;XO.envRegion[i]=1;XO.vx[i]=XO.vy[i]=XO.wet[i]=XO.sun[i]=XO.gene[i]=XO.age[i]=0;}
   Object.assign(c,{x:96.5,y:146-c.s.h+c.s.oy+.5,energy:1});Object.assign(c.dr,{authored,dormant:true,mode:'dormant',inv:[],way:[],task:null,fall:0,prog:0,work:0,last:[c.x,c.y]});
   const x0=Math.floor(c.x)-c.s.ox,y0=Math.floor(c.y)-c.s.oy,grainCount=Math.min(c.s.w,7);
   for(let k=0;k<grainCount;k++){const i=x0+k+(y0-2)*XO.W;XO.world[i]=XO.T.SAND;XO.envSub[i]=D.SUB.dust;XO.vy[i]=.4;XO.gene[i]=101+k;}
   const initialMass=D.solidMass().total,start=[c.x,c.y],trace=[];let intrusionTicks=0,cellTicks=0,maxCells=0,maxMotion=0;
   for(let tick=1;tick<=360;tick++){
    XO.step();let cells=0;for(let y=y0;y<y0+c.s.h;y++)for(let x=x0;x<x0+c.s.w;x++)if(XO.world[x+y*XO.W]!==XO.T.EMPTY)cells++;
    if(cells)intrusionTicks++;cellTicks+=cells;maxCells=Math.max(cells,maxCells);maxMotion=Math.max(maxMotion,Math.hypot(c.x-start[0],c.y-start[1]));
    if(tick%60===0)trace.push({tick,cells,refusals:D.state.stats.bodyRefusals});
   }
   const tags=[];let protectedChanges=0;for(let i=0;i<XO.N;i++){if(XO.gene[i]>=101&&XO.gene[i]<101+grainCount)tags.push(XO.gene[i]);if(XO.envProt[i]&&(XO.world[i]!==XO.T.ROCK||XO.envSub[i]!==D.SUB.bedrock))protectedChanges++;}tags.sort((a,b)=>a-b);
   return {authored,enabled,grainCount,initialMass,finalMass:D.solidMass().total,tags,intrusionTicks,cellTicks,maxCells,maxMotion,protectedChanges,trace,refusals:D.state.stats.bodyRefusals,energyResidual:D.energyBalance().residual,worldHash:E.hashWorld(),product:XO.product};
  },{authored,enabled});
  rows.push({errors,...data});await page.close();
 }
 const [off,on,legacyOff,legacyOn]=rows,results=[
  {name:'native falling grains enter unguarded footprint',ok:off.intrusionTicks>0&&off.maxCells>0,data:off},
  {name:'authored footprint refuses entry while preserving every tagged grain',ok:on.intrusionTicks===0&&on.refusals>0&&on.tags.length===on.grainCount,data:on},
  {name:'legacy native granular replay unchanged by optional guard',ok:legacyOff.worldHash===legacyOn.worldHash&&legacyOff.cellTicks===legacyOn.cellTicks&&legacyOn.refusals===0,data:{off:legacyOff,on:legacyOn}},
  {name:'all cases retain finite material, protection and stationary bodies',ok:rows.every(r=>!r.errors.length&&r.initialMass===r.finalMass&&r.maxMotion===0&&r.protectedChanges===0&&r.energyResidual===0&&r.tags.length===r.grainCount),data:rows.map(r=>({authored:r.authored,enabled:r.enabled,mass:r.finalMass,energyResidual:r.energyResidual,maxMotion:r.maxMotion,errors:r.errors}))},
 ];
 const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),time:new Date().toISOString(),scope:'Native finite-grain contact fixture, separate fresh runtimes; software browser, no physical GPU acceptance.',passed:results.filter(r=>r.ok).length,total:results.length,results};
 if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({passed:report.passed,total:report.total,rows:rows.map(({product,trace,tags,...r})=>r)}));if(report.passed!==report.total)process.exitCode=1;
}finally{await browser.close();}
