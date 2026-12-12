// Controlled CPU/browser comparison. Software WebGL is explicitly labelled;
// these timings do not represent the owner's physical desktop GPU.
// --baseline exact-v4.html --candidate xenocean-v6.html [--donor live-v5.html]
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import os from 'node:os';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),out=path.resolve(arg('--out','ci-evidence/living-performance.json'));
const ticks=+arg('--ticks','360'),warm=+arg('--warm','120');
const repetitions=Math.max(1,+arg('--repetitions','3'));
const tier=arg('--tier','2'),renderCount=+arg('--renders','90');
const selection=arg('--selection','all');
const population=+arg('--population','0'),selectedScenes=arg('--scenes','').split(',').filter(Boolean);
const sizes=arg('--sizes','192x120,384x240,512x320,768x480').split(',').map(v=>v.split('x').map(Number));
const files={v4:arg('--baseline'),v6:arg('--candidate','xenocean-v6.html'),predecessor:arg('--predecessor'),v5:arg('--donor')};
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),ticks,warm,repetitions,sizes,tier,renderCount,files:{},rows:[],errors:[],host:{cpus:os.cpus().length,model:os.cpus()[0]?.model,loadAtStart:os.loadavg()},method:'Fresh page and seeded initial scene for every repetition; paired v4/v6 order reverses on alternate repetitions. Warm-up precedes direct native step timings. Rendering is measured separately with a disclosed fixed optical tier (2 by default) so adaptive degradation cannot improve the result silently. Authored PBR, water and other features are retained; effective settings and actual renderer are recorded. Synchronous render timings measure CPU submission, not completion of asynchronous GPU work; the separate live rAF soak records actual frame intervals. Explicit population fixtures use native admission with normal species and footprint caps, then disable arrivals/lifecycle. Initial world hashes disclose authored geometry differences, so a product comparison is not automatically a causal optimization claim. Cloud host contention and software graphics limit transfer to a physical desktop.'};
for(const [key,file]of Object.entries(files))if(file)report.files[key]={name:path.basename(file),sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
const retained=['aquatic-critter-cove','aquatic-spectral-reef','lua-crustdust'];
const newWorlds=['living-kelp-cathedral','living-migration-corridor','living-regolith-colony','living-research-station'];
const cases=[];
for(let repetition=0;repetition<repetitions;repetition++)for(const size of sizes){
  if(selectedScenes.length){
    const pair=files.predecessor?['predecessor','v6']:files.v4?['v4','v6']:['v6'];
    for(const scene of selectedScenes)for(const edition of repetition%2?[...pair].reverse():pair)cases.push({edition,scene,size,repetition});
    continue;
  }
  if(files.v4&&selection!=='new')for(const scene of retained)for(const edition of repetition%2?['v6','v4']:['v4','v6'])cases.push({edition,scene,size,repetition});
  if(selection!=='retained')for(const scene of newWorlds)for(const edition of files.predecessor?(repetition%2?['v6','predecessor']:['predecessor','v6']):['v6'])cases.push({edition,scene,size,repetition});
  if(files.v5&&selection!=='retained')cases.push({edition:'v5',scene:'wf-eidolon-lake',size,repetition});
}
if(args.includes('--ablation'))for(let repetition=0;repetition<repetitions;repetition++)for(const mode of ['full','no-social','no-sensing','no-wakes','no-resources','native-only'])cases.push({edition:'v6',scene:'living-migration-corridor',size:[384,240],mode,repetition});
let completedCases=0;
if(args.includes('--resume')){
  const prior=JSON.parse(fs.readFileSync(out,'utf8'));
  const same=['engine','version','ticks','warm','repetitions','sizes','tier','renderCount','files'].every(k=>JSON.stringify(prior[k])===JSON.stringify(report[k]));
  const key=r=>JSON.stringify([r.edition,r.scene,r.size,r.repetition,r.mode||null]);
  if(!same||prior.errors.length||prior.rows.some((r,i)=>key(r)!==key(cases[i])||(population>0&&r.admission?.requested!==population))){
    await browser.close();throw Error('Refusing to resume an incompatible or failed performance receipt');
  }
  completedCases=prior.rows.length;report.rows=prior.rows;
  report.host={...prior.host,epochs:[...(prior.host.epochs||[{rowsAtStart:0,loadAtStart:prior.host.loadAtStart}]),{rowsAtStart:completedCases,resumedAt:new Date().toISOString(),loadAtStart:os.loadavg(),reason:'Explicit resume from persisted completed fresh-runtime cases after execution-session interruption'}]};
}
fs.mkdirSync(path.dirname(out),{recursive:true});
try{
  for(const test of cases.slice(completedCases)){
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
    try{
      await page.goto(pathToFileURL(path.resolve(files[test.edition])).href+'?scene=factory');
      const row=await page.evaluate(({test,ticks,warm,tier,renderCount,population,profile})=>{
        const X=XO,E=X.ENV,[w,h]=test.size;
        const loaded=E.modules.scenes.load(test.scene,{seed:12345,silent:true,locks:'override',override:{autoFit:0,gridW:w,gridH:h}});
        if(!loaded.ok)throw new Error(JSON.stringify(loaded));
        const O=E.modules.organisms,L=E.modules.livingPhysics;
        let admission=null;
        if(population>0){
          // A disclosed performance fixture: use native admission and retain
          // species caps/footprint checks, then suppress births/arrivals so
          // compared products measure the same requested starting population.
          Object.assign(X.P,{crSpawn:0,crOutbreakShare:0,crCap:population,crHunt:0,crDrink:0,eraOn:0});
          O?.setOption('lifecycle',false);
          const types=X.crTypes.filter(s=>(s.kind==='swimmer'||s.kind==='drifter')&&s.maxCount>1),initial=X.crActors.length;
          let attempts=0;
          for(let n=0;n<6000&&X.crActors.length<population;n++){
            const s=types[n%types.length];if(X.crActors.filter(c=>c.s===s).length>=s.maxCount)continue;
            const x=20+(n*.61803398875%1)*(w-40),y=20+(n*.41421356237%1)*(h-40);attempts++;
            PlayerAPI.critter(x,y,s.id);
          }
          admission={requested:population,initial,actual:X.crActors.length,attempts};
          if(admission.actual!==population)throw Error('Unmatched performance population: '+JSON.stringify(admission));
        }
        if(test.mode==='no-social')O.setOption('social',false);
        if(test.mode==='no-sensing')O.setOption('sensing',false);
        if(test.mode==='no-wakes')L.setOption('wakes',false);
        if(test.mode==='no-resources')O.setOption('resources',false);
        if(test.mode==='native-only'){O.setOption('enabled',false);L.enable(false);}
        if(E.modules.optics?.setTier)E.modules.optics.setTier(tier==='auto'?'auto':+tier);
        const effectiveSettings=Object.fromEntries(['simHz','speed','maxSteps','renderFps','pbrOn','waterFX','waterQuality','surfaceFX','crMax','crSpawn','crSpeed'].map(k=>[k,X.P[k]]));
        const initialActors=X.crActors.filter(c=>!c.dead&&!c.fade).length,initialWorldHash=E.hashWorld();
        X.paused=false;for(let i=0;i<warm;i++)X.step();
        const times=[];for(let i=0;i<ticks;i++){const t=performance.now();X.step();times.push(performance.now()-t);}
        X.paused=true;for(let i=0;i<12;i++)X.render();const renders=[];for(let i=0;i<renderCount;i++){const t=performance.now();X.render();renders.push(performance.now()-t);}
        const stats=a=>{a.sort((a,b)=>a-b);return {mean:a.reduce((x,y)=>x+y,0)/a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)};};
        const measuredActors=X.crActors.filter(c=>!c.dead&&!c.fade).length,measuredWater=X.world.reduce((n,t)=>n+(t===X.T.WATER),0);
        // Profiling runs only after the accepted uninstrumented timing batch.
        X.paused=false;const profileRows=profile?E.profileSteps?.(240):undefined;X.paused=true;
        const gl=document.createElement('canvas').getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
        return {...test,grid:[X.W,X.H],initialActors,actors:measuredActors,initialWorldHash,measuredWater,admission,effectiveSettings,optics:E.modules.optics?.stats(),stepMs:stats(times),renderMs:stats(renders),profileRows,
          organisms:O?.snapshot(),physics:L?.snapshot(),environment:E.diag(),
          renderer:gl?(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):'Canvas only',
          heap:performance.memory?.usedJSHeapSize??null,finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy))};
      },{test,ticks,warm,tier,renderCount,population,profile:args.includes('--profile')});
      row.errors=errors;report.rows.push(row);
      console.log(JSON.stringify({edition:test.edition,scene:test.scene,size:test.size,mode:test.mode,repetition:test.repetition,step:row.stepMs.mean,render:row.renderMs.mean,actors:row.actors}));
    }catch(e){report.errors.push({...test,error:e.stack||String(e)});}
    finally{await page.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
  }
  report.pass=!report.errors.length&&report.rows.every(r=>r.finite&&!r.errors.length);
  report.host.loadAtEnd=os.loadavg();
}finally{await browser.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
