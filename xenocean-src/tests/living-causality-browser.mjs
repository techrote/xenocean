// Fresh-runtime causal witness. No prior scene can leak clock, RNG, renderer,
// native arrays or actor state into a comparison. Actual paths and liquid are
// compared; instrumentation counters alone cannot make this test pass.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const out=path.resolve(opt('--out','ci-evidence/living-causality.json')),ticks=Number(opt('--ticks','600'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),ticks,
  method:'Each condition receives a fresh browser context and page. Seeded RNG, monotonic controlled clock, scene seed, grid, admission and settings are identical. Only physical wake feedback changes. OFF/OFF and ON/ON verify exact actual trajectories and final material/velocity states before ON/OFF is interpreted. Software browser evidence, not a physical GPU performance test.',
  rows:[],errors:[]};
try{
  for(const wakes of [false,false,true,true]){
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;globalThis.__seed=7321;
      Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296;};
      globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});
      try{localStorage.clear();}catch{}
    });
    try{
      await page.goto(pathToFileURL(html).href+'?scene=factory');
      await page.waitForFunction(()=>globalThis.XO?.ENV.modules.organisms);
      const row=await page.evaluate(({wakes,ticks})=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingPhysics;
        const load=E.modules.scenes.load('living-migration-corridor',{seed:71237,locks:'override',silent:true,
          override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,crDrain:0,eraOn:0,simHz:60}});
        if(!load.ok)throw Error('Scene failed to load');
        O.setOption('resources',false);O.setOption('lifecycle',false);
        F.configure({wakes,sediment:false,resourceTransport:false});
        const hash=a=>{if(!a)return null;let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        const cast=()=>X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,vx:c.vx,vy:c.vy,heading:c.heading,energy:c.energy,age:c.age}));
        const state=()=>({world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),vx:hash(X.vx),vy:hash(X.vy),
          flowX:hash(E.modules.fields.get('flowX')),flowY:hash(E.modules.fields.get('flowY')),nutrient:hash(E.modules.fields.get('nutrient')),rng:__seed,frame:X.frame,cast:cast()});
        const protectedCells=[];
        for(let i=0;i<X.N;i++)if(X.envProt[i])protectedCells.push([i,X.world[i],X.envSub[i]]);
        const initial=state(),trajectory=[];
        X.paused=false;
        for(let k=0;k<ticks;k++){
          __clock+=1000/X.P.simHz;X.step();
          if(k%30===29)trajectory.push({tick:k+1,actors:cast().map(c=>({species:c.species,x:c.x,y:c.y,vx:c.vx,vy:c.vy}))});
        }
        X.paused=true;
        return {wakes,product:globalThis.XO_PRODUCT||null,initial,trajectory,final:state(),physics:F.snapshot(),organisms:O.snapshot(),
          protectedChanges:protectedCells.filter(([i,t,s])=>X.world[i]!==t||X.envSub[i]!==s||!X.envProt[i]).length,
          finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy+c.energy))&&X.vx.every(Number.isFinite)&&X.vy.every(Number.isFinite)};
      },{wakes,ticks});
      report.rows.push(row);
      console.log(JSON.stringify({condition:wakes?'ON':'OFF',trial:report.rows.length,actors:row.final.cast.length,liquidWrites:row.physics.liquidWrites}));
    }finally{await page.close();}
  }
  const [off1,off2,on1,on2]=report.rows,equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  let pathDistance=0,peakPathDistance=0,points=0;
  for(let k=0;k<Math.min(off1.trajectory.length,on1.trajectory.length);k++){
    const a=off1.trajectory[k].actors,b=on1.trajectory[k].actors;
    for(let j=0;j<Math.min(a.length,b.length);j++)if(a[j].species===b[j].species){
      const d=Math.hypot(a[j].x-b[j].x,a[j].y-b[j].y);pathDistance+=d;peakPathDistance=Math.max(peakPathDistance,d);points++;
    }
  }
  report.comparison={pathPoints:points,meanPathDistance:pathDistance/Math.max(1,points),peakPathDistance,
    changedMaterialHash:off1.final.world!==on1.final.world,changedVelocityHash:off1.final.vx!==on1.final.vx||off1.final.vy!==on1.final.vy};
  report.witnesses={identicalInitialStates:report.rows.every(r=>equal(r.initial,off1.initial)),
    exactOffOffReplay:equal(off1.trajectory,off2.trajectory)&&equal(off1.final,off2.final),
    exactOnOnReplay:equal(on1.trajectory,on2.trajectory)&&equal(on1.final,on2.final),
    wakeSwitchIsolated:off1.physics.liquidWrites===0&&off2.physics.liquidWrites===0&&on1.physics.liquidWrites>0&&on2.physics.liquidWrites>0,
    actualLiquidChanged:report.comparison.changedVelocityHash,
    actualTrajectoriesChanged:peakPathDistance>.05,
    resourcesAndSedimentOff:report.rows.every(r=>r.organisms.resourceUptake===0&&r.physics.sedimentMoves===0),
    finiteAndProtected:report.rows.every(r=>r.finite&&r.protectedChanges===0)};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses,comparison:report.comparison}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
