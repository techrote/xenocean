// Actual native disturbance response under a controlled browser clock.
// Each condition starts in a fresh page, with the same scene, RNG and native
// admission. A repeated condition verifies exact replay before causal claims.
// This harness does not measure performance.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const out=path.resolve(opt('--out','ci-evidence/living-response.json'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),
  method:'Fresh page per condition; identical seeded native scene and single native pufferfish admission. Existing cast removed through the native critter switch. Monotonic browser clock advances one simulation interval per step. One localized disturbance pulse, no continuous stimulus, no wake writes or resource withdrawals. Not a performance benchmark.',
  rows:[],errors:[]};
try {
  for(const condition of [{name:'quieter left',direction:-1,sensing:true},{name:'quieter left replay',direction:-1,sensing:true},
    {name:'quieter right',direction:1,sensing:true},{name:'sensing disabled',direction:-1,sensing:false}]) {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;globalThis.__seed=7321;
      Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296;};
      globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});
      try{localStorage.clear();}catch{}
    });
    try {
      await page.goto(pathToFileURL(html).href+'?scene=factory');
      await page.waitForFunction(()=>globalThis.XO?.ENV.modules.organisms);
      const row=await page.evaluate(({direction,sensing,name})=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingPhysics;
        const load=E.modules.scenes.load('living-migration-corridor',{seed:71237,locks:'override',silent:true,
          override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,crDrain:0,eraOn:0,simHz:60}});
        if(!load.ok)throw Error('Scene failed to load');
        X.P.crOn=0;X.P.crOn=1;
        if(!PlayerAPI.critter(96,45,'pufferfish'))throw Error('Native pufferfish admission failed');
        O.setOption('social',false);O.setOption('resources',false);O.setOption('sensing',sensing);
        F.configure({wakes:false,sediment:false,resourceTransport:false});
        const c=X.crActors[0],protectedCells=[];
        for(let i=0;i<X.N;i++)if(X.envProt[i])protectedCells.push([i,X.world[i],X.envSub[i]]);
        const hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        const initial={world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),flowX:hash(E.modules.fields.get('flowX')),flowY:hash(E.modules.fields.get('flowY')),
          actor:{species:c.s.id,x:c.x,y:c.y,heading:c.heading,energy:c.energy},rng:__seed,frame:X.frame};
        X.paused=false;__clock+=1000/X.P.simHz;X.step();
        const start={x:c.x,y:c.y};
        // The centre and three cardinal neighbours are disturbed; the chosen
        // side is real, open water with lower disturbance intensity.
        for(const [dx,dy]of [[0,0],[-direction*8,0],[0,-8],[0,8]])F.disturb(c.x+dx,c.y+dy,1);
        const gradient=F.sample(c,{}),trajectory=[];
        c.living.nextDecision=-1;
        for(let k=0;k<240;k++){
          __clock+=1000/X.P.simHz;X.step();
          if(k%15===14)trajectory.push({seconds:(k+1)/X.P.simHz,x:c.x,y:c.y,vx:c.vx,vy:c.vy,
            alarm:c.living.alarm,activity:c.living.activity,threatX:c.living.threatX,threatY:c.living.threatY});
        }
        X.paused=true;
        return {name,direction,sensing,initial,start,gradient,trajectory,finalWorld:hash(X.world),
          protectedChanges:protectedCells.filter(([i,t,s])=>X.world[i]!==t||X.envSub[i]!==s||!X.envProt[i]).length,
          liquidWrites:F.snapshot().liquidWrites,resourceUptake:O.snapshot().resourceUptake,
          finite:trajectory.every(r=>Number.isFinite(r.x+r.y+r.vx+r.vy+r.alarm))};
      },condition);
      report.rows.push(row);
      console.log(JSON.stringify({name:row.name,firstSecond:row.trajectory[3],recovered:row.trajectory.at(-1).alarm}));
    }finally{await page.close();}
  }
  const [left,replay,right,off]=report.rows;
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  report.witnesses={identicalInitialStates:report.rows.every(r=>equal(r.initial,left.initial)),
    exactControlledReplay:equal(left.trajectory,replay.trajectory)&&left.finalWorld===replay.finalWorld,
    actualQuieterDirection:left.gradient.disturbanceX<-.1&&right.gradient.disturbanceX>.1,
    oppositeActualResponses:left.trajectory[3].x<left.start.x-1&&right.trajectory[3].x>right.start.x+1,
    sensingOffRemovesAlarm:off.trajectory.every(r=>r.alarm===0&&r.threatX===0&&r.threatY===0),
    transientAlarmRecovers:left.trajectory.at(-1).alarm<.05&&right.trajectory.at(-1).alarm<.05,
    finiteAndProtected:report.rows.every(r=>r.finite&&r.protectedChanges===0),
    independentWakesAndResourcesOff:report.rows.every(r=>r.liquidWrites===0&&r.resourceUptake===0)};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
