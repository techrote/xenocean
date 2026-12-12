// Authored residents, uninterrupted native growth and native autonomous contact.
// No test-time creature admissions, route assignments or resource injections.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const out=path.resolve(opt('--out','ci-evidence/living-authored-grazing.json')),seconds=Number(opt('--seconds','300'));
const shots=opt('--screenshots',''),only=opt('--scene',''),seedOverride=opt('--seed','');
const fixtures=[{scene:'living-kelp-cathedral',seed:6201201},{scene:'living-colonial-gardens',seed:6201208}].filter(f=>!only||f.scene===only);
if(!fixtures.length)throw Error('Unknown authored grazing scene');
if(seedOverride)for(const f of fixtures)f.seed=Number(seedOverride);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const hashFile=()=>createHash('sha256').update(fs.readFileSync(html)).digest('hex');
const report={engine,version:browser.version(),htmlSha256:hashFile(),seconds,
  method:'Matched fresh runtimes; authored scene residents only, no subsequent admissions or forced destinations. Native aquatic growth, field feeding and native locomotion remain continuous. The sole mechanism intervention is native grazing ON/OFF. Additional native recruitment and hunting are disabled to isolate the founding cast. Lifecycle retains the relaxed scene default. Grid256x160; rendering disabled while advancing the clock and restored for actual captures.',
  rows:[],errors:[]};
const save=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});const data=JSON.stringify(report)+'\n';fs.writeFileSync(out,out.endsWith('.gz')?gzipSync(data,{level:9}):data);};
try{
  for(const fixture of fixtures)for(const grazing of [true,false]){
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
      await page.waitForFunction(()=>globalThis.XO?.ENV.modules.livingFlora);
      const row=await page.evaluate(({fixture,grazing})=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingFlora;
        const load=E.modules.scenes.load(fixture.scene,{seed:fixture.seed,locks:'override',silent:true,
          override:{autoFit:0,gridW:256,gridH:160,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,eraOn:0,simHz:60}});
        if(!load.ok)throw Error('Scene failed to load: '+fixture.scene);
        const hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        globalThis.__authoredProtected=[];for(let i=0;i<X.N;i++)if(X.envProt[i])__authoredProtected.push([i,X.world[i],X.envSub[i]]);
        globalThis.__authoredFounders=X.crActors.map(c=>({c,species:c.s.id,x:c.x,y:c.y,distance:0,materialUptake:0}));
        const initial={world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),gene:hash(X.gene),rng:__seed,
          cast:X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,heading:c.heading,energy:c.energy})),flora:F.snapshot(),organisms:O.snapshot()};
        const nativeGraze=X.P.crGraze;if(!grazing)X.P.crGraze=0;
        return {...fixture,grazing,product:globalThis.XO_PRODUCT||null,initial,nativeGraze,defaultLifecycle:O.config.lifecycle,
          authoredNibblebytes:X.crActors.filter(c=>c.s.id==='mossmunch').length,samples:[]};
      },{fixture,grazing});
      report.rows.push(row);save();
      const total=Math.ceil(seconds*60),chunk=1800;
      for(let start=0;start<total;start+=chunk){
        const sample=await page.evaluate(n=>{
          const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingFlora;
          X.paused=false;
          for(let k=0;k<n;k++){
            __clock+=1000/60;X.step();
            if(k%60===59)for(const q of __authoredFounders){const c=q.c;q.distance+=Math.hypot(c.x-q.x,c.y-q.y);q.x=c.x;q.y=c.y;}
          }
          X.paused=true;
          const protectedChanges=__authoredProtected.filter(([i,t,s])=>X.world[i]!==t||X.envSub[i]!==s||!X.envProt[i]).length;
          return {seconds:E.simTime,flora:F.snapshot(),organisms:O.snapshot(),protectedChanges,
            sources:E.modules.fields.sources().map(s=>({id:s.id,budget:s.budget,spent:s.spent})),
            founders:__authoredFounders.map(q=>({species:q.species,x:q.c.x,y:q.c.y,distance:q.distance,energy:q.c.energy,
              nativeMeals:q.c.nativeMeals||0,alive:!q.c.dead&&!q.c.fade,activity:q.c.living?.activity,reserve:q.c.living?.reserve||0})),
            finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy+(c.living?.reserve||0)))};
        },Math.min(chunk,total-start));
        row.samples.push(sample);save();
        if(grazing&&!row.firstPaidConsumptionSeconds&&sample.flora.consumerTransfer>row.initial.flora.consumerTransfer){
          row.firstPaidConsumptionSeconds=sample.seconds;
          if(shots){fs.mkdirSync(shots,{recursive:true});await page.evaluate(()=>XO.render());await page.screenshot({path:path.join(shots,fixture.scene+'-native-grazing.png')});}
        }
      }
      const end=row.samples.at(-1);console.log(JSON.stringify({scene:row.scene,grazing,seconds:Math.round(end.seconds),
        paidTransfer:end.flora.consumerTransfer,materialUptake:end.organisms.materialUptake,consumedCells:end.flora.consumedCells,
        grazer:end.founders.find(c=>c.species==='mossmunch'),firstPaidConsumptionSeconds:row.firstPaidConsumptionSeconds||null}));
    }finally{await page.close();}
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  report.comparisons=fixtures.map(f=>{
    const pair=report.rows.filter(r=>r.scene===f.scene),on=pair.find(r=>r.grazing),off=pair.find(r=>!r.grazing),a=on.samples.at(-1),b=off.samples.at(-1);
    return {...f,matchedInitialState:equal(on.initial,off.initial),on:{materialUptake:a.organisms.materialUptake,consumerTransfer:a.flora.consumerTransfer,consumedCells:a.flora.consumedCells,growth:a.flora.growth},
      off:{materialUptake:b.organisms.materialUptake,consumerTransfer:b.flora.consumerTransfer,consumedCells:b.flora.consumedCells,growth:b.flora.growth}};
  });
  report.witnesses={matchedInitialStates:report.comparisons.every(c=>c.matchedInitialState),
    authoredNativeGrazerPresent:report.rows.every(r=>r.authoredNibblebytes===1),
    uninterruptedRealGrowth:report.rows.every(r=>r.samples.at(-1).flora.growth>r.initial.flora.growth),
    actualPaidTissueConsumption:report.comparisons.every(c=>c.on.consumerTransfer>0&&c.on.consumedCells>0&&c.on.materialUptake>0),
    grazingOffRemovesTransfer:report.comparisons.every(c=>c.off.consumerTransfer===0&&c.off.materialUptake===0&&c.off.consumedCells===0),
    exactSourceReceiverAmounts:report.rows.every(r=>r.samples.every(s=>Math.abs(s.flora.consumerTransfer-s.organisms.materialUptake)<1e-8)),
    accountsAndNumericalState:report.rows.every(r=>r.samples.every(s=>s.finite&&Math.abs(s.flora.resourceResidual)<1e-6&&Math.abs(s.organisms.reserveResidual)<1e-6)),
    protectedMaterialAndFiniteSources:report.rows.every(r=>r.samples.every(s=>s.protectedChanges===0&&s.sources.every(v=>v.spent<=v.budget+1e-6))),
    exhibitionLifecycleOff:report.rows.every(r=>r.defaultLifecycle===false),inputFileUnchanged:hashFile()===report.htmlSha256};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses,comparisons:report.comparisons}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{save();await browser.close();}
if(!report.pass)process.exitCode=1;
