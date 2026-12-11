// Isolated finite colony service and nursing, using ordinary native dry ticks.
// Existing crSpeed=0 holds initially supported poses; no energy or recovery
// counter is assigned after fixture initialization.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'dry-service-runner.cjs'));
const args=process.argv.slice(2),file=path.resolve(args.find(x=>x.endsWith('.html'))||'xenocean-v6.html');
const engine=args.includes('--firefox')?'firefox':'chromium',out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const browser=await require('playwright')[engine].launch(process.env.XO_BROWSER?{executablePath:process.env.XO_BROWSER}:{}),results=[];
try{
 for(const kind of ['empty','finite','restore','blocked','distant','nurse','nurse-blocked']){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=628177;Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};try{localStorage.clear();}catch{}});
  await page.goto(pathToFileURL(file).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.dry?.adoptAuthoredRegion);
  const data=await page.evaluate(kind=>{
   const E=XO.ENV,D=E.modules.dry;const loaded=E.modules.scenes.load('living-regolith-colony',{seed:6201206,checkpoint:false,silent:true,override:{autoFit:0,gridW:384,gridH:240},locks:'override'});if(!loaded.ok)throw Error('load failed');
   XO.paused=false;XO.P.crSpawn=0;XO.P.crSpeed=0;D.DP.life=0;D.DP.erasOn=0;D.DP.disturbance=0;E.modules.livingPhysics.enable(false);
   const nursing=kind.startsWith('nurse'),c=XO.crActors.find(c=>c.s.id===(nursing?'orbitgrub':'quasarmole')),nurse=nursing?XO.crActors.find(c=>c.s.id==='grubzilla'):null,col=D.state.colonies[0];
   XO.crActors.splice(0,XO.crActors.length,...(nursing?[nurse,c]:[c]));D.state.tracked=new Set(XO.crActors);D.state.colonies.splice(1);
   const nx=96.5,ny=142.5,store=kind==='empty'?0:kind==='finite'?6:nursing?13:12;
   D.state.nodes=[{id:0,x:nx,y:ny,kind:'nest',col:0,edges:[],buried:false}];D.state.edges=[];D.state.buckets=new Map([[6+8*4096,[0]]]);
   Object.assign(col,{nest:0,service:0,entrance:0,targets:[],spoil:[],chambers:[0],store,charge:0,bank:0,members:XO.crActors.length,gripReach:2});
   D.state.collectors=[];D.state.pulses=[];D.state.rings=[];D.state.cellRes.fill(0);D.state.surfY.fill(146);D.state.slumpSet?.clear();
   for(let y=0;y<XO.H;y++)for(let x=0;x<XO.W;x++){const i=x+y*XO.W;XO.world[i]=y>=146?XO.T.ROCK:XO.T.EMPTY;XO.envSub[i]=y>=146?D.SUB.bedrock:0;XO.envProt[i]=y>=146?1:0;XO.envRegion[i]=1;XO.vx[i]=XO.vy[i]=XO.wet[i]=XO.sun[i]=XO.gene[i]=XO.age[i]=0;}
   const workerX=nursing?109.5:kind==='distant'?114.5:88.5;
   Object.assign(c,{x:workerX,y:146-c.s.h+c.s.oy+.5,energy:1});Object.assign(c.dr,{col:0,authored:true,dormant:true,mode:'dormant',inv:[],way:[],task:null,fall:0,prog:0,work:0,last:[c.x,c.y]});
   if(nurse){Object.assign(nurse,{x:nx,y:146-nurse.s.h+nurse.s.oy+.5,energy:30});Object.assign(nurse.dr,{col:0,authored:true,dormant:false,mode:'tend',inv:[],way:[],task:null,fall:0,prog:0,work:0,last:[nurse.x,nurse.y]});}
   if(kind==='blocked'||kind==='nurse-blocked'){const wall=nursing?104:95;for(let y=132;y<146;y++){const i=wall+y*XO.W;XO.world[i]=XO.T.ROCK;XO.envSub[i]=D.SUB.bedrock;XO.envProt[i]=1;}}
   for(const k of Object.keys(D.state.energy))D.state.energy[k]=0;D.state.energy.initial=store+1+(nursing?30:0);
   const before=D.diag(),prot=XO.envProt.slice(),types=XO.world.slice(),subs=XO.envSub.slice(),start=XO.crActors.map(c=>[c.x,c.y]),trace=[];let wokeAt=null,maxMotion=0;
   for(let tick=1;tick<=600;tick++){XO.step();if(!c.dr.dormant&&wokeAt===null)wokeAt=tick;for(let i=0;i<XO.crActors.length;i++)maxMotion=Math.max(maxMotion,Math.hypot(XO.crActors[i].x-start[i][0],XO.crActors[i].y-start[i][1]));if(tick%60===0)trace.push({tick,store:col.store,workerEnergy:c.energy,dormant:c.dr.dormant,serviceEnergy:D.state.stats.serviceEnergy,nurseEnergy:D.state.stats.nurseEnergy});}
   let protectionChanges=0;for(let i=0;i<XO.N;i++)if(prot[i]&&(types[i]!==XO.world[i]||subs[i]!==XO.envSub[i]))protectionChanges++;
   const after=D.diag();return {kind,initialStore:store,finalStore:col.store,finalCharge:col.charge,workerEnergy:c.energy,dormant:c.dr.dormant,wokeAt,maxMotion,protectionChanges,initialMass:before.mass.total,finalMass:after.mass.total,serviceEnergy:after.stats.serviceEnergy,nurseEnergy:after.stats.nurseEnergy,serviceRecoveries:after.stats.serviceRecoveries,energy:after.energy,trace,product:XO.product};
  },kind);
  await page.close();
  const goal=kind==='restore'?data.wokeAt!==null&&data.serviceEnergy>11&&Math.abs(data.finalStore+data.serviceEnergy-12)<.001:kind==='finite'?data.wokeAt===null&&Math.abs(data.serviceEnergy-6)<.001:kind==='nurse'?data.wokeAt!==null&&data.nurseEnergy>=8&&data.serviceEnergy===0:data.wokeAt===null&&data.serviceEnergy===0&&data.nurseEnergy===0;
  const ok=goal&&!errors.length&&data.initialMass===data.finalMass&&data.protectionChanges===0&&data.maxMotion===0&&data.energy.residual===0&&data.finalStore>=-.000001;
  results.push({name:kind+' finite native service',ok,data:{errors,...data}});console.log(JSON.stringify({kind,ok,store:data.finalStore,energy:data.workerEnergy,wokeAt:data.wokeAt,serviceEnergy:data.serviceEnergy,nurseEnergy:data.nurseEnergy,residual:data.energy.residual,errors}));
 }
 const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),time:new Date().toISOString(),scope:'Fresh native finite-service fixtures, static supported poses through existing movement control; software browser, no physical GPU acceptance.',passed:results.filter(r=>r.ok).length,total:results.length,results};
 if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}if(report.passed!==report.total)process.exitCode=1;
}finally{await browser.close();}
