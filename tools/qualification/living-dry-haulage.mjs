// Actual native mining/transport/delivery witnesses. No delivery counter is set
// by this runner. The controlled fixture supplies finite geometry and reserves;
// ordinary dry decisions, excavation, inventory, movement and work own the loop.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'haulage-runner.cjs'));
const args=process.argv.slice(2),file=path.resolve(args.find(x=>x.endsWith('.html'))||'xenocean-v6.html');
const engine=args.includes('--firefox')?'firefox':'chromium',out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const argNumber=(name,fallback)=>args.includes(name)?Number(args[args.indexOf(name)+1]):fallback;
const browser=await require('playwright')[engine].launch(process.env.XO_BROWSER?{executablePath:process.env.XO_BROWSER}:{}),results=[];
async function run(kind,ticks,sceneSeed=6201206,width=384,height=240,seed=628177){
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{
   window.requestAnimationFrame=()=>0;Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};try{localStorage.clear();}catch{}
 },seed);
 await page.goto(pathToFileURL(file).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.dry?.adoptAuthoredRegion);
 const data=await page.evaluate(({kind,ticks,sceneSeed,width,height,bodyClearance})=>{
  const E=XO.ENV,D=E.modules.dry;
  const load=E.modules.scenes.load('living-regolith-colony',{seed:sceneSeed,checkpoint:false,silent:true,override:{autoFit:0,gridW:width,gridH:height},locks:'override'});
  if(!load.ok)throw Error('Scene load failed');XO.paused=false;XO.P.crSpawn=0;
  if(bodyClearance!==null)D.DP.bodyClearance=bodyClearance;
  if(kind==='authored-body-off')D.DP.bodyClearance=0;
  if(kind==='authored-body-on')D.DP.bodyClearance=1;
  if(kind==='authored-off')E.modules.livingPhysics.setOption('sediment',false);
  if(['flat','protected','blocked'].includes(kind)){
   const c=XO.crActors.find(c=>c.s.id==='quasarmole'),col=D.state.colonies[0];
   XO.crActors.splice(0,XO.crActors.length,c);D.state.tracked=new Set([c]);D.state.colonies.splice(1);
   D.state.nodes=[{id:0,x:80.5,y:142.5,kind:'nest',col:0,edges:[0,1],buried:false},{id:1,x:70.5,y:142.5,kind:'entrance',col:0,edges:[0],buried:false},{id:2,x:103.5,y:142.5,kind:'tunnel',col:0,edges:[1],buried:false}];
   D.state.edges=[{id:0,a:0,b:1,len:10,built:1,broken:false,flow:0},{id:1,a:0,b:2,len:23,built:1,broken:false,flow:0}];
   D.state.buckets=new Map();for(const n of D.state.nodes){const k=(n.x>>4)+(n.y>>4)*4096;if(!D.state.buckets.has(k))D.state.buckets.set(k,[]);D.state.buckets.get(k).push(n.id);}
   Object.assign(col,{nest:0,service:null,entrance:1,targets:[],spoil:[],chambers:[0],store:42,charge:0,bank:0,members:1,gripReach:2});
   D.state.collectors=[];D.state.pulses=[];D.state.rings=[];D.state.cellRes.fill(0);D.state.surfY.fill(146);D.state.slumpSet?.clear();
   for(const k of Object.keys(D.state.energy))D.state.energy[k]=0;D.state.energy.initial=col.store+c.energy;
   D.DP.life=false;D.DP.erasOn=false;D.DP.disturbance=0;E.modules.livingPhysics.enable(false);
   for(let y=0;y<XO.H;y++)for(let x=0;x<XO.W;x++){
    const i=x+y*XO.W;XO.world[i]=y>=146?XO.T.ROCK:XO.T.EMPTY;XO.envSub[i]=y>=146?D.SUB.bedrock:0;XO.envProt[i]=y>=146?1:0;XO.envRegion[i]=1;
    XO.vx[i]=XO.vy[i]=XO.wet[i]=XO.sun[i]=XO.gene[i]=XO.age[i]=0;
   }
   const oreX=kind==='blocked'?140:108,startX=kind==='blocked'?120.5:86.5;
   for(let y=140;y<146;y++)for(let x=oreX;x<oreX+12;x++){const i=x+y*XO.W;XO.world[i]=XO.T.ROCK;XO.envSub[i]=D.SUB.ore;XO.envProt[i]=kind==='protected'?1:0;D.state.cellRes[i]=16;E.account('dry-mineral',16,'fixture-initial-reserve');}
   if(kind==='blocked')for(let y=0;y<146;y++)for(let x=98;x<102;x++){const i=x+y*XO.W;XO.world[i]=XO.T.ROCK;XO.envSub[i]=D.SUB.bedrock;XO.envProt[i]=1;}
   Object.assign(c,{x:startX,y:142.5});Object.assign(c.dr,{inv:[],way:[],mode:'idle',task:null,resume:null,fall:0,prog:0,work:0,last:[startX,142.5],lay:0,stuck:0});
  }
  const start=D.diag(),prot=XO.envProt.slice(),types=XO.world.slice(),subs=XO.envSub.slice();
  const resource=()=>{let n=0;for(const v of D.state.cellRes)n+=v;for(const c of XO.crActors)if(c.dr)for(const item of c.dr.inv)n+=item>>>16;return n;};
  const initialResource=resource(),trace=[],deliveryEvents=[],tickCosts=[],positions=new Map(XO.crActors.map(c=>[c,[c.x,c.y]])),occupancy={ticks:0,cellTicks:0,maxCells:0,finalCells:0};let maxStep=0,invalid=0,previousDelivery=0;
  for(let tick=1;tick<=ticks;tick++){
   const mark=performance.now();XO.step();const elapsed=performance.now()-mark;if(tick>600)tickCosts.push(elapsed);
   for(const c of XO.crActors){const p=positions.get(c);if(p)maxStep=Math.max(maxStep,Math.hypot(c.x-p[0],c.y-p[1]));positions.set(c,[c.x,c.y]);if(!Number.isFinite(c.x+c.y+c.energy)||c.x<0||c.x>=XO.W||c.y<0||c.y>=XO.H)invalid++;}
   let occupied=0;for(const c of XO.crActors){if(!c.dr?.authored||c.dead||c.fade)continue;const x0=Math.floor(c.x)-c.s.ox,y0=Math.floor(c.y)-c.s.oy;for(let y=Math.max(0,y0);y<Math.min(XO.H,y0+c.s.h);y++)for(let x=Math.max(0,x0);x<Math.min(XO.W,x0+c.s.w);x++){const t=XO.world[x+y*XO.W];if(t===XO.T.SOIL||t===XO.T.SAND||t===XO.T.ROCK)occupied++;}}
   if(occupied)occupancy.ticks++;occupancy.cellTicks+=occupied;occupancy.maxCells=Math.max(occupancy.maxCells,occupied);occupancy.finalCells=occupied;
   if(D.state.stats.oreDelivered!==previousDelivery){deliveryEvents.push({tick,units:D.state.stats.oreDelivered-previousDelivery,actors:XO.crActors.filter(c=>c.dr?.deliveries).map(c=>({id:c.s.id,x:c.x,y:c.y,trips:c.dr.deliveries,inventory:c.dr.inv.length}))});previousDelivery=D.state.stats.oreDelivered;}
   if(tick%600===0)trace.push({tick,delivered:D.state.stats.oreDelivered,excavated:D.state.stats.excavated,slumped:D.state.stats.slumped,actors:XO.crActors.map(c=>({id:c.s.id,x:c.x,y:c.y,mode:c.dr?.mode,inv:c.dr?.inv.length,ore:c.dr?.inv.reduce((n,v)=>n+(v>>>16),0)}))});
  }
  let protectionChanges=0;for(let i=0;i<XO.N;i++)if(prot[i]&&(types[i]!==XO.world[i]||subs[i]!==XO.envSub[i]))protectionChanges++;
  const sorted=tickCosts.slice().sort((a,b)=>a-b),timing={samples:sorted.length,meanMs:tickCosts.reduce((a,b)=>a+b,0)/Math.max(1,sorted.length),p50Ms:sorted[Math.floor(sorted.length*.5)]||0,p95Ms:sorted[Math.floor(sorted.length*.95)]||0,p99Ms:sorted[Math.floor(sorted.length*.99)]||0};
  return {kind,ticks,sceneSeed,grid:[XO.W,XO.H],initialActors:start.actors,initialMass:start.mass.total,initialResource,finalResource:resource(),protectionChanges,invalid,maxStep,occupancy,deliveryEvents,trace,timing,dry:D.diag(),product:XO.product||null};
 },{kind,ticks,sceneSeed,width,height,bodyClearance:args.includes('--body-clearance')?argNumber('--body-clearance',0):null});
 await page.close();return {errors,...data};
}
try{
 const cases=args.includes('--clearance-comparison')?['authored-body-off','authored-body-on'].map(kind=>[kind,argNumber('--ticks',36000),argNumber('--scene-seed',6201206),argNumber('--width',384),argNumber('--height',240)]):args.includes('--matrix')?[[6201206,192,120],[6201217,384,240],[6201229,512,320]].map(([seed,w,h])=>['authored',argNumber('--ticks',18000),seed,w,h]):args.includes('--flat-only')?[['flat',7200]]:args.includes('--authored-only')?[['authored',argNumber('--ticks',10800),argNumber('--scene-seed',6201206),argNumber('--width',384),argNumber('--height',240)]]:args.includes('--adversarial-only')?[['protected',3600],['blocked',4800]]:args.includes('--sediment-comparison')?[['authored',7200],['authored-off',7200]]:[['flat',7200],['protected',3600],['blocked',4800],['authored',10800]];
 for(const [kind,ticks,sceneSeed,width,height] of cases){
  const data=await run(kind,ticks,sceneSeed,width,height),s=data.dry.stats;
  const goal=kind==='protected'?s.oreCollected===0&&s.oreDelivered===0:kind==='blocked'?s.oreDelivered===0&&s.oreCollected>0:s.deliveryTrips>=2&&s.oreDelivered>0;
  const ok=data.errors.length===0&&data.invalid===0&&data.protectionChanges===0&&data.maxStep<=2.001&&data.initialMass===data.dry.mass.total&&Math.abs(data.dry.energy.residual)<.01&&data.dry.water===0&&goal&&data.initialResource===data.finalResource+s.oreDelivered+s.mineralSpilled;
  results.push({name:kind+' repeated native haulage',ok,data});
  console.log(JSON.stringify({name:results.at(-1).name,ok,grid:data.grid,sceneSeed:data.sceneSeed,deliveries:s.deliveryTrips,ore:s.oreDelivered,lastDelivery:data.deliveryEvents.at(-1)?.tick||null,excavated:s.excavated,rescues:s.rescues,bodyClearance:data.dry.bodyClearance,bodyRefusals:s.bodyRefusals,bodyIntrusionTicks:s.bodyIntrusionTicks,bodyIntrusionCells:s.bodyIntrusionCells,occupancy:data.occupancy,initialMass:data.initialMass,finalMass:data.dry.mass.total,energyResidual:data.dry.energy.residual,resourceResidual:data.initialResource-data.finalResource-s.oreDelivered-s.mineralSpilled,maxStep:data.maxStep,protectionChanges:data.protectionChanges,timing:data.timing,errors:data.errors}));
 }
 const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),time:new Date().toISOString(),scope:'Actual native simulation; explicit finite fixture reserves and ordinary authored habitat. Software browser, no physical GPU acceptance.',passed:results.filter(r=>r.ok).length,total:results.length,results};
 if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
 if(report.passed!==report.total)process.exitCode=1;
}finally{await browser.close();}
