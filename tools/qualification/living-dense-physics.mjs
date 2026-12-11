// Native dense integration and coupling cost, separate from renderer benchmarks.
// No per-species cap is raised: additional organisms use PlayerAPI.critter.
// Usage: XO_PLAYWRIGHT=/path/to/node PLAYWRIGHT_BROWSERS_PATH=/path/to/browsers
// node tools/qualification/living-dense-physics.mjs product.html [--firefox] [--out report.json]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {installDenseOrganismObserver,finishDenseOrganismObserver} from './living-dense-observer.mjs';
const require=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'living-dense-runner.cjs'));
const args=process.argv.slice(2),file=path.resolve(args.find(a=>a.endsWith('.html'))||'xenocean-v6.html');
const engine=args.includes('--firefox')?'firefox':'chromium',out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const diagnosticOnly=args.includes('--diagnostic-only');
const browser=await require('playwright')[engine].launch(),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;let seed=628177;globalThis.__denseSeed=()=>seed=628177;
    Math.random=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
    try{localStorage.clear();}catch{}
  });
  await page.goto(pathToFileURL(file).href+'?scene=factory');
  await page.waitForFunction(()=>globalThis.XO?.ENV?.modules?.livingPhysics&&globalThis.PlayerAPI);
  const platform=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return {userAgent:navigator.userAgent,renderer:gl?gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER):'WebGL unavailable'};
  });
  await page.evaluate(()=>{
    globalThis.__denseLoad=({w=384,h=240,count=240,hz=60,wakes=true,budget=512,scene='living-migration-corridor'}={})=>{
      __denseSeed();const E=XO.ENV,r=E.modules.scenes.load(scene,{seed:71237,locks:'override',silent:true,checkpoint:false,
        override:{autoFit:0,gridW:w,gridH:h,pbrOn:0,crSpawn:0,crOutbreakShare:0,crCap:count,crHunt:0,crDrink:0,eraOn:0,simHz:hz}});
      if(!r.ok)throw Error(JSON.stringify(r));XO.paused=false;
      const F=E.modules.livingPhysics;F.configure({wakes,sediment:false,resourceTransport:true,wakeBudget:budget});
      E.modules.organisms.setOption('lifecycle',false);
      const types=XO.crTypes.filter(s=>(s.kind==='swimmer'||s.kind==='drifter')&&s.maxCount>1),initial=XO.crActors.length;
      let attempts=0,admitted=0;
      for(let n=0;n<5000&&XO.crActors.length<count;n++){
        const s=types[n%types.length];if(XO.crActors.filter(c=>c.s===s).length>=s.maxCount)continue;
        const x=20+(n*.61803398875%1)*(w-40),y=20+(n*.41421356237%1)*(h-40);attempts++;
        if(PlayerAPI.critter(x,y,s.id))admitted++;
      }
      return {requested:count,initial,admitted,attempts,actual:XO.crActors.length,seed:E.seed,grid:[w,h],simHz:hz,wakes,budget};
    };
    globalThis.__denseState=()=>{
      const E=XO.ENV,F=E.modules.livingPhysics,O=E.modules.organisms;
      let invalid=0,peak=0,liquidEnergy=0,sumU=0,sumV=0,water=0;
      for(let i=0;i<XO.N;i++){
        if(!Number.isFinite(XO.vx[i]+XO.vy[i]))invalid++;
        if(XO.world[i]===XO.T.WATER){water++;const u=XO.vx[i],v=XO.vy[i];peak=Math.max(peak,Math.abs(u),Math.abs(v));sumU+=u;sumV+=v;liquidEnergy+=.5*(u*u+v*v);}
      }
      const actors=XO.crActors.map((c,index)=>{
        if(!Number.isFinite(c.x+c.y+c.energy+c.vx+c.vy)||c.x<0||c.y<0||c.x>=XO.W||c.y>=XO.H)invalid++;
        const l=c.living,p=O.profileFor(c.s),s=F.actorStats(c);
        return {index,id:l?.id,species:c.s.id,role:p?.role,wake:p?.wake,x:c.x,y:c.y,activity:l?.activity,wet:l?.wet,effort:l?.effort,alarm:l?.alarm,decisions:l?.decision,wakes:s?.wakes||0,writes:s?.writes||0,lastWake:s?.lastWake??null};
      });
      return {invalid,water,peakLiquidComponent:peak,liquidEnergy,sumU,sumV,actors,physics:F.snapshot(),organisms:O.snapshot(),environment:E.diag().perf};
    };
  });
  for(const cfg of diagnosticOnly?[]:[{w:192,h:120,count:120,hz:60},{w:384,h:240,count:240,hz:60},{w:512,h:320,count:240,hz:60},
    {w:384,h:240,count:240,hz:30},{w:384,h:240,count:240,hz:120},{w:384,h:240,count:240,hz:60,wakes:false}]){
    const data=await page.evaluate(cfg=>{
      const admission=__denseLoad(cfg),F=XO.ENV.modules.livingPhysics,protectedWorld=XO.world.slice(),protectedSub=XO.envSub.slice(),protection=XO.envProt.slice();
      const hz=XO.P.simHz;for(let k=0;k<hz*2;k++)XO.step();
      const samples=[],coupling=[],wake=[],sediment=[],transport=[];
      for(let k=0;k<hz*4;k++){
        const start=performance.now();XO.step();samples.push(performance.now()-start);
        coupling.push(F.stats.ms);wake.push(F.stats.wakeMs);sediment.push(F.stats.sedimentMs);transport.push(F.stats.transportMs);
      }
      const stats=a=>{const n=a.length,sorted=a.slice().sort((a,b)=>a-b);return {mean:a.reduce((s,v)=>s+v,0)/n,median:sorted[n>>1],p95:sorted[Math.min(n-1,Math.floor(n*.95))]};};
      let protectionChanges=0;for(let i=0;i<XO.N;i++)if(protection[i]&&(XO.world[i]!==protectedWorld[i]||XO.envSub[i]!==protectedSub[i]))protectionChanges++;
      return {admission,protectionChanges,measuredTicks:samples.length,warmupSeconds:2,measuredSeconds:4,completeTickMs:stats(samples),couplingRollingMs:stats(coupling),wakeRollingMs:stats(wake),transportRollingMs:stats(transport),sedimentRollingMs:stats(sediment),state:__denseState()};
    },cfg);
    const ok=data.admission.actual>=Math.min(120,cfg.count)&&data.state.invalid===0&&data.protectionChanges===0&&data.state.physics.peakWrites<=data.state.physics.settings.maxWrites&&data.state.organisms.peakCandidates<=72&&(cfg.wakes!==false||data.state.physics.liquidWrites===0);
    results.push({name:'native dense '+cfg.w+'×'+cfg.h+' at '+cfg.hz+'Hz '+(cfg.wakes===false?'wakes OFF':'wakes ON'),ok,data});
    console.log((ok?'PASS ':'FAIL ')+results.at(-1).name+' '+JSON.stringify({actors:data.admission.actual,tick:data.completeTickMs,coupling:data.couplingRollingMs,invalid:data.state.invalid,peakWrites:data.state.physics.peakWrites}));
  }
  // Independent behavioral audit is deliberately excluded from timing results.
  const admission=await page.evaluate(()=>__denseLoad({count:240,budget:27}));
  await page.evaluate(installDenseOrganismObserver,{visibilityEvery:5});
  const diagnosticState=await page.evaluate(()=>{for(let k=0;k<900;k++)XO.step();return __denseState();});
  const observation=await page.evaluate(finishDenseOrganismObserver);
  const ready=diagnosticState.actors.filter(c=>c.wake!=='none'&&c.wet>.65&&c.effort>.025),starved=ready.filter(c=>c.writes===0);
  const ok=admission.actual>=120&&diagnosticState.invalid===0&&diagnosticState.physics.peakWrites<=27&&observation.summary.peakCandidates<=72&&observation.summary.invalid===0&&starved.length===0;
  results.push({name:'bounded native dense diagnostic with 27-write wake budget',ok,data:{admission,readyAtEnd:ready.length,neverServedEligibleAtEnd:starved,state:diagnosticState,observation}});
  console.log((ok?'PASS ':'FAIL ')+'dense low-budget diagnostic '+JSON.stringify({readyAtEnd:ready.length,starved:starved.length,physicsMs:diagnosticState.physics.ms,behavior:observation.summary}));
  const mixed=await page.evaluate(()=>{
    const admission=__denseLoad({scene:'living-research-station',count:180,budget:27}),E=XO.ENV,F=E.modules.livingPhysics,O=E.modules.organisms,D=E.modules.devices;
    for(const d of D.list())D.set(d.id,{on:d.type==='sluice'}); // retain the real closed transfer gate
    let drainedWater=0,readOnlyWater=0;
    // An explicit controlled intervention drains one authored chamber and marks
    // a water patch in the other as protected. All actors were admitted normally
    // before this intervention; no actor is relocated or spawned inside a wall.
    for(let i=0;i<XO.N;i++){
      const x=i%XO.W,y=Math.floor(i/XO.W);if(XO.world[i]!==XO.T.WATER||XO.envProt[i])continue;
      if(x<XO.W*.5){XO.world[i]=XO.T.EMPTY;XO.envSub[i]=0;XO.vx[i]=XO.vy[i]=0;drainedWater++;}
      else if(x>XO.W*.79&&y<XO.H*.55){XO.envProt[i]=1;readOnlyWater++;}
    }
    E.account('fixture.water',-drainedWater,'controlled-west-chamber-drain');
    const rows=XO.crActors.map((c,index)=>({index,species:c.s.id,cohort:c.x<XO.W*.5?'drained':XO.envProt[Math.floor(c.x)+Math.floor(c.y)*XO.W]?'protected-water':'ordinary-water',samples:0,eligibleSamples:0,drySamples:0,blockedSamples:0,writes:0,lastWrites:0,maxSampledServiceGap:0,lastService:0}));
    const base=F.afterMove;let protectedWrites=0,nonLiquidWrites=0,changedCells=0,auditedHooks=0;
    F.afterMove=(actors,dt)=>{
      if(E.tick%60){base(actors,dt);return;}
      const x=XO.vx.slice(),y=XO.vy.slice(),w=XO.world.slice(),p=XO.envProt.slice();base(actors,dt);auditedHooks++;
      for(let i=0;i<XO.N;i++)if(x[i]!==XO.vx[i]||y[i]!==XO.vy[i]){changedCells++;if(p[i])protectedWrites++;if(w[i]!==XO.T.WATER)nonLiquidWrites++;}
    };
    try{for(let k=0;k<900;k++){
      XO.step();if(k%30)continue;
      for(let j=0;j<XO.crActors.length;j++){
        const c=XO.crActors[j],row=rows[j];if(!row||c.dead||c.fade)continue;
        const l=c.living,p=O.profileFor(c.s),s=F.actorStats(c),i=Math.floor(c.x)+Math.floor(c.y)*XO.W;
        row.samples++;if((l?.wet||0)<.3)row.drySamples++;if(XO.envProt[i])row.blockedSamples++;
        const ready=(l?.wet||0)>.65&&!XO.envProt[i]&&p?.wake!=='none'&&(l?.effort||0)>.025;
        if(ready)row.eligibleSamples++;
        row.writes=s?.writes||0;if(row.writes>row.lastWrites){row.lastService=E.simTime;row.lastWrites=row.writes;}
        if(ready)row.maxSampledServiceGap=Math.max(row.maxSampledServiceGap,E.simTime-row.lastService);
      }
    }}finally{F.afterMove=base;}
    const state=__denseState(),finalRows=rows.map((r,j)=>({...r,writes:F.actorStats(XO.crActors[j])?.writes||r.writes}));
    return {admission,intervention:{drainedWater,readOnlyWater},auditedHooks,changedCells,protectedWrites,nonLiquidWrites,
      dryObserved:finalRows.filter(r=>r.drySamples>2).length,blockedObserved:finalRows.filter(r=>r.blockedSamples>2).length,
      eligibleObserved:finalRows.filter(r=>r.eligibleSamples>=8).length,neverServedRepeatedlyEligible:finalRows.filter(r=>r.eligibleSamples>=8&&r.writes===0),actors:finalRows,state};
  });
  const mixedOK=mixed.admission.actual>=120&&mixed.state.invalid===0&&mixed.dryObserved>10&&mixed.blockedObserved>0&&mixed.eligibleObserved>20&&mixed.neverServedRepeatedlyEligible.length===0&&mixed.state.physics.peakWrites<=27&&mixed.protectedWrites===0&&mixed.nonLiquidWrites===0&&mixed.changedCells>0;
  results.push({name:'fair wake service in a native station with dry and protected targets',ok:mixedOK,data:mixed});
  console.log((mixedOK?'PASS ':'FAIL ')+'mixed target fairness '+JSON.stringify({actual:mixed.admission.actual,dry:mixed.dryObserved,blocked:mixed.blockedObserved,eligible:mixed.eligibleObserved,starved:mixed.neverServedRepeatedlyEligible.length,protectedWrites:mixed.protectedWrites,nonLiquidWrites:mixed.nonLiquidWrites}));
  // Matched seed/cast snapshots from the uninstrumented 60 Hz runs quantify a
  // coupled outcome, rather than equating write counters with useful behavior.
  if(!diagnosticOnly){const on=results[1].data.state,off=results[5].data.state;
  const pairs=Math.min(on.actors.length,off.actors.length);let trajectoryDistance=0,alarmDifference=0;
  for(let k=0;k<pairs;k++){trajectoryDistance+=Math.hypot(on.actors[k].x-off.actors[k].x,on.actors[k].y-off.actors[k].y);alarmDifference+=(on.actors[k].alarm||0)-(off.actors[k].alarm||0);}
  results.push({name:'matched dense feedback changes actual organism distribution',ok:trajectoryDistance>1&&on.physics.liquidWrites>0&&off.physics.liquidWrites===0,data:{pairs,aggregateTrajectoryDistance:trajectoryDistance,meanTrajectoryDifference:trajectoryDistance/Math.max(1,pairs),meanAlarmDifference:alarmDifference/Math.max(1,pairs),onLiquidEnergy:on.liquidEnergy,offLiquidEnergy:off.liquidEnergy,onWater:on.water,offWater:off.water}});}
  results.push({name:'no browser errors',ok:errors.length===0,data:errors});
  const product=await page.evaluate(()=>XO.product||globalThis.XO_PRODUCT||null);
  const report={engine,file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),product,platform,time:new Date().toISOString(),
    scope:'Native simulation throughput and physical interaction. Render frames are not measured. Software browser results are not physical GPU or desktop responsiveness qualification. Complete-tick samples are direct; module costs are production rolling estimates. The observed diagnostic is excluded from performance comparisons.',passed:results.filter(r=>r.ok).length,total:results.length,results};
  if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
  console.log(JSON.stringify({engine,passed:report.passed,total:report.total}));
  if(results.some(r=>!r.ok))process.exitCode=1;
}finally{await browser.close();}
