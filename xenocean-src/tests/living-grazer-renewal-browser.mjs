// Observe real native recruitment beyond the original grazer's lifetime.
// New residents are explicitly external imports, never managed reproduction.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium'),out=path.resolve(opt('--out','ci-evidence/living-grazer-renewal.json.gz'));
const seconds=Number(opt('--seconds','900')),shots=opt('--screenshots',''),only=opt('--scene',''),keepOutbreaks=args.includes('--keep-outbreaks');
const fixtures=[{scene:'living-kelp-cathedral',seed:6201201},{scene:'living-colonial-gardens',seed:6201208}].filter(f=>!only||f.scene===only);
if(!fixtures.length)throw Error('Unknown renewal scene');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const hashFile=()=>createHash('sha256').update(fs.readFileSync(html)).digest('hex');
const report={engine,version:browser.version(),htmlSha256:hashFile(),seconds,keepOutbreaks,
  method:'Fresh runtimes with scene-authored resident cast, native arrival rate and weights, uninterrupted native growth/feeding/movement and default lifecycle OFF. No admissions, routes, food or reserves are supplied by the harness. Outbreak recruitment is disabled unless --keep-outbreaks is explicitly requested, isolating the existing ordinary crSpawn pathway. Every newcomer is recorded as an external native arrival; initial reserve imports are checked separately from managed births and finite tissue receipts. Grid256x160; actual positions sampled each simulated second.',rows:[],errors:[]};
const save=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});const data=JSON.stringify(report)+'\n';fs.writeFileSync(out,out.endsWith('.gz')?gzipSync(data,{level:9}):data);};
try{
  for(const fixture of fixtures){
    const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;globalThis.__seed=7321;Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296;};globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});try{localStorage.clear();}catch{}});
    try{
      await page.goto(pathToFileURL(html).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV.modules.livingFlora);
      const row=await page.evaluate(({fixture,keepOutbreaks})=>{
        __seed=7321;__clock=100000;const X=XO,E=X.ENV,O=E.modules.organisms;
        const override={autoFit:0,gridW:256,gridH:160,pbrOn:0,eraOn:0,simHz:60};if(!keepOutbreaks)override.crOutbreakShare=0;
        const load=E.modules.scenes.load(fixture.scene,{seed:fixture.seed,locks:'override',silent:true,override});if(!load.ok)throw Error('Scene did not load');
        globalThis.__renewal={seen:new Set(X.crActors),records:new Map(),arrivals:[],founders:new Set(X.crActors),presenceAfterLifetime:0,presenceSamples:0};
        for(const c of X.crActors)__renewal.records.set(c,{species:c.s.id,founder:true,source:'authored',arrivalSeconds:0,id:null,maxReserve:0,nativeMeals:0,distance:0,x:c.x,y:c.y});
        const hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        return {...fixture,product:globalThis.XO_PRODUCT||null,defaultLifecycle:O.config.lifecycle,initialPopulation:X.crActors.length,
          initialGrazerCount:X.crActors.filter(c=>c.s.id==='mossmunch').length,nativeGrazerLifespan:X.crTypes.find(s=>s.id==='mossmunch').lifespanSec,
          arrivalRate:X.P.crSpawn,outbreakShare:X.P.crOutbreakShare,grazerWeight:E.scene.spawn?.critters?.mossmunch||0,cap:X.P.crCap,
          initial:{world:hash(X.world),sub:hash(X.envSub),gene:hash(X.gene),prot:hash(X.envProt),rng:__seed},samples:[]};
      },{fixture,keepOutbreaks});
      report.rows.push(row);save();
      const total=Math.ceil(seconds*60),chunk=1800;
      for(let start=0;start<total;start+=chunk){
        const sample=await page.evaluate(n=>{
          const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingFlora,R=__renewal;
          X.paused=false;
          for(let k=0;k<n;k++){
            __clock+=1000/60;X.step();
            if(k%60===59){
              let liveGrazers=0;
              for(const c of X.crActors){
                if(!R.seen.has(c)){
                  R.seen.add(c);const r={species:c.s.id,founder:false,source:c.outbreak?'outbreak':'ordinary',arrivalSeconds:E.simTime,id:c.living?.id??null,maxReserve:0,nativeMeals:0,distance:0,x:c.x,y:c.y};
                  R.records.set(c,r);R.arrivals.push(r);
                }
                const r=R.records.get(c);r.id=c.living?.id??r.id;r.distance+=Math.hypot(c.x-r.x,c.y-r.y);r.x=c.x;r.y=c.y;
                r.maxReserve=Math.max(r.maxReserve,c.living?.reserve||0);r.nativeMeals=c.nativeMeals||0;r.alive=!c.dead&&!c.fade;r.lastObservedSeconds=E.simTime;
                if(c.s.id==='mossmunch'&&r.alive)liveGrazers++;
              }
              if(E.simTime>210){R.presenceSamples++;if(liveGrazers)R.presenceAfterLifetime++;}
            }
          }
          X.paused=true;
          const snapshot=O.snapshot();return {seconds:E.simTime,organisms:snapshot,flora:F.snapshot(),population:X.crActors.filter(c=>!c.dead&&!c.fade).length,
            liveGrazers:X.crActors.filter(c=>c.s.id==='mossmunch'&&!c.dead&&!c.fade).map(c=>({id:c.living?.id,x:c.x,y:c.y,age:c.age,reserve:c.living?.reserve||0,nativeMeals:c.nativeMeals||0,founder:R.founders.has(c)})),
            totalExternalArrivals:R.arrivals.length,grazerExternalArrivals:R.arrivals.filter(r=>r.species==='mossmunch').map(r=>({...r})),
            finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy+(c.living?.reserve||0))),sources:E.modules.fields.sources().map(s=>({id:s.id,budget:s.budget,spent:s.spent}))};
        },Math.min(chunk,total-start));
        row.samples.push(sample);save();
        if(!row.replacementCaptureSeconds&&sample.seconds>row.nativeGrazerLifespan&&sample.liveGrazers.some(c=>!c.founder)){
          row.replacementCaptureSeconds=sample.seconds;
          if(shots){fs.mkdirSync(shots,{recursive:true});await page.evaluate(()=>XO.render());await page.screenshot({path:path.join(shots,fixture.scene+'-native-arrival.png')});}
        }
        if(start===0||start+chunk>=total||Math.round(sample.seconds)%300===0)console.log(JSON.stringify({scene:row.scene,seconds:Math.round(sample.seconds),population:sample.population,liveGrazers:sample.liveGrazers.length,externalArrivals:sample.totalExternalArrivals,grazerArrivals:sample.grazerExternalArrivals.length,materialUptake:sample.organisms.materialUptake}));
      }
      row.observations=await page.evaluate(()=>{const R=__renewal;return {externalArrivals:R.arrivals.map(r=>({...r})),grazers:[...R.records.entries()].filter(([c,r])=>r.species==='mossmunch').map(([c,r])=>({...r,aliveNow:XO.crActors.includes(c)&&!c.dead&&!c.fade})),presenceSamplesAfterLifetime:R.presenceSamples,presentSamplesAfterLifetime:R.presenceAfterLifetime};});
    }finally{await page.close();}
  }
  report.witnesses={sceneProvidesOneFounder:report.rows.every(r=>r.initialGrazerCount===1),
    realLowWeightArrivalConfiguration:report.rows.every(r=>r.arrivalRate>0&&r.grazerWeight>0&&r.grazerWeight<=.5),
    ordinaryExternalGrazerObserved:report.rows.every(r=>r.observations.externalArrivals.some(a=>a.species==='mossmunch'&&a.source==='ordinary')),
    replacementBeyondOriginalLifetime:report.rows.every(r=>r.samples.some(s=>s.seconds>r.nativeGrazerLifespan&&s.liveGrazers.some(c=>!c.founder))),
    replacementArrivesAfterOriginalLifetime:report.rows.every(r=>r.observations.externalArrivals.some(a=>a.species==='mossmunch'&&a.arrivalSeconds>r.nativeGrazerLifespan)),
    arrivalsAreNotManagedBirths:report.rows.every(r=>!r.defaultLifecycle&&r.samples.every(s=>s.organisms.births===0)),
    explicitImportedReserve:report.rows.every(r=>{const s=r.samples.at(-1);return Math.abs(s.organisms.initialReserve-.18*(r.initialPopulation+r.observations.externalArrivals.length))<1e-7;}),
    finiteAccountsAndSources:report.rows.every(r=>r.samples.every(s=>s.finite&&s.population<=r.cap&&Math.abs(s.organisms.reserveResidual)<1e-6&&Math.abs(s.flora.resourceResidual)<1e-6&&s.sources.every(v=>v.spent<=v.budget+1e-6))),
    inputFileUnchanged:hashFile()===report.htmlSha256};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{save();await browser.close();}
if(!report.pass)process.exitCode=1;
