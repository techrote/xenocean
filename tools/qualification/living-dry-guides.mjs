// Intermediate graph guides may float within a chamber. Native bodies must
// follow real supported poses, while terminal services and barriers remain
// physical. These fresh fixtures never reposition a worker after admission.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'dry-guides-runner.cjs'));
const args=process.argv.slice(2),file=path.resolve(args.find(x=>x.endsWith('.html'))||'xenocean-v6.html');
const engine=args.includes('--firefox')?'firefox':'chromium',out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const browser=await require('playwright')[engine].launch(process.env.XO_BROWSER?{executablePath:process.env.XO_BROWSER}:{}),results=[];
try{
 for(const [guides,blocked] of [[false,false],[true,false],[true,true]]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=628177;Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};try{localStorage.clear();}catch{}});
  await page.goto(pathToFileURL(file).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.dry?.adoptAuthoredRegion);
  const data=await page.evaluate(({guides,blocked})=>{
   const E=XO.ENV,D=E.modules.dry;const loaded=E.modules.scenes.load('living-regolith-colony',{seed:6201206,checkpoint:false,silent:true,override:{autoFit:0,gridW:384,gridH:240},locks:'override'});if(!loaded.ok)throw Error('load failed');
   XO.paused=false;XO.P.crSpawn=0;D.DP.life=0;D.DP.erasOn=0;D.DP.disturbance=0;D.DP.physicalGuides=+guides;D.DP.bodyClearance=1;E.modules.livingPhysics.enable(false);
   const c=XO.crActors[0],col=D.state.colonies[0];XO.crActors.splice(1);D.state.tracked=new Set([c]);D.state.colonies.splice(1);
   const points=[[96.5,142.5],[100.5,129.5],[115.5,129.5],[135.5,129.5],[154.5,142.5]];
   D.state.nodes=points.map(([x,y],id)=>({id,x,y,kind:id?'tunnel':'nest',col:0,edges:[],buried:false}));D.state.edges=[];
   D.state.buckets=new Map();for(const n of D.state.nodes){const key=(n.x>>4)+(n.y>>4)*4096;if(!D.state.buckets.has(key))D.state.buckets.set(key,[]);D.state.buckets.get(key).push(n.id);}
   Object.assign(col,{nest:0,service:0,entrance:0,targets:[],spoil:[],chambers:[0],store:0,charge:0,bank:0,members:1,gripReach:2});
   D.state.collectors=[];D.state.pulses=[];D.state.rings=[];D.state.cellRes.fill(0);D.state.surfY.fill(146);D.state.slumpSet?.clear();
   for(let y=0;y<XO.H;y++)for(let x=0;x<XO.W;x++){const i=x+y*XO.W;XO.world[i]=y>=146?XO.T.ROCK:XO.T.EMPTY;XO.envSub[i]=y>=146?D.SUB.bedrock:0;XO.envProt[i]=y>=146?1:0;XO.envRegion[i]=1;XO.vx[i]=XO.vy[i]=XO.wet[i]=XO.sun[i]=XO.gene[i]=XO.age[i]=0;}
   if(blocked)for(let y=0;y<146;y++)for(let x=123;x<126;x++){const i=x+y*XO.W;XO.world[i]=XO.T.ROCK;XO.envSub[i]=D.SUB.bedrock;XO.envProt[i]=1;}
   Object.assign(c,{x:96.5,y:146-c.s.h+c.s.oy+.5,energy:40});Object.assign(c.dr,{col:0,authored:true,dormant:false,mode:'dig',inv:[],way:points.slice(1).map(([x,y],k)=>[x,y,k+1]),task:{kind:'script'},fall:0,prog:0,work:0,last:[c.x,c.y],lay:0});
   for(const k of Object.keys(D.state.energy))D.state.energy[k]=0;D.state.energy.initial=40;
   const mass=D.solidMass().total,prot=XO.envProt.slice(),types=XO.world.slice(),subs=XO.envSub.slice(),trace=[];let arrivedAt=null,maxStep=0,minY=c.y;
   for(let tick=1;tick<=720;tick++){const x=c.x,y=c.y;XO.step();maxStep=Math.max(maxStep,Math.hypot(c.x-x,c.y-y));minY=Math.min(minY,c.y);if(tick%60===0)trace.push({tick,x:c.x,y:c.y,remaining:c.dr.way.length});if(!c.dr.way.length&&Math.abs(c.x-154.5)<=c.s.ox+2&&Math.abs(c.y-142.5)<=c.s.oy+2){arrivedAt=tick;break;}}
   let protectionChanges=0;for(let i=0;i<XO.N;i++)if(prot[i]&&(types[i]!==XO.world[i]||subs[i]!==XO.envSub[i]))protectionChanges++;
   const end=D.diag();return {guides,blocked,arrivedAt,maxStep,minY,final:[c.x,c.y],protectionChanges,initialMass:mass,finalMass:end.mass.total,energyResidual:end.energy.residual,excavated:end.stats.excavated,probes:end.stats.guideProbes,projected:end.stats.projectedGuides,trace,product:XO.product};
  },{guides,blocked});await page.close();
  const ok=!errors.length&&data.initialMass===data.finalMass&&data.protectionChanges===0&&data.energyResidual===0&&data.excavated===0&&data.maxStep<=2.001&&(guides&&!blocked?data.arrivedAt!==null&&data.arrivedAt<240:data.arrivedAt===null)&&(blocked?data.final[0]<123:true);
  results.push({name:guides?(blocked?'supported guides respect protected return barrier':'supported native traversal below floating guides'):'old floating-guide counterfactual',ok,data:{errors,...data}});console.log(JSON.stringify({guides,blocked,ok,arrivedAt:data.arrivedAt,final:data.final,probes:data.probes,maxStep:data.maxStep,errors}));
 }
 const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),time:new Date().toISOString(),scope:'Fresh native route-guide fixtures; software browser, no physical GPU acceptance.',passed:results.filter(r=>r.ok).length,total:results.length,results};
 if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}if(report.passed!==report.total)process.exitCode=1;
}finally{await browser.close();}
