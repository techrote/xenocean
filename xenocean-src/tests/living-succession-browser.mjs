// Multi-seed, fresh-runtime population experiment. Biological rates are real
// simulation rates; rendering is disabled only to advance the clock quickly.
// The native field sources, flora, transport and material grazing remain on.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const out=path.resolve(opt('--out','ci-evidence/living-succession.json')),seconds=Number(opt('--seconds','1200'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const hashFile=()=>createHash('sha256').update(fs.readFileSync(html)).digest('hex');
const report={engine,version:browser.version(),htmlSha256:hashFile(),seconds,
  method:'Fresh browser context/page for every condition. Same controlled RNG, clock, grid and native seed within a pair. External ordinary/outbreak recruitment and hunting disabled; lifecycle enabled only for this experiment. Natural flora growth, field supplies, microbes, transport and native material grazing remain active. Resource OFF withdraws the added macro-organism nutrient/chemical uptake, not all food in the world. Recovery re-enables that same pathway halfway through. Rates are not accelerated. This is not a full food-web or thermodynamic closure claim.',
  scenarios:[],errors:[]};
const save=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});const data=JSON.stringify(report)+'\n';fs.writeFileSync(out,out.endsWith('.gz')?gzipSync(data,{level:9}):data);};
const fixtures=[{scene:'living-kelp-cathedral',seed:71237},{scene:'living-kelp-cathedral',seed:71239},{scene:'living-silt-garden',seed:90317}];
const cases=fixtures.flatMap(f=>[{...f,condition:'fed'},{...f,condition:'withdrawn'}]);
if(!args.includes('--no-recovery'))cases.push({...fixtures[0],condition:'recovery'});
try{
  for(const fixture of cases){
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
      const row=await page.evaluate(fixture=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.fields;
        const load=E.modules.scenes.load(fixture.scene,{seed:fixture.seed,locks:'override',silent:true,
          override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,eraOn:0,simHz:60}});
        if(!load.ok)throw Error('Scene failed to load');
        const defaultLifecycle=O.config.lifecycle;
        O.setOption('lifecycle',true);O.setOption('resources',fixture.condition==='fed');
        const hash=a=>{if(!a)return null;let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        globalThis.__lifeProtected=[];for(let i=0;i<X.N;i++)if(X.envProt[i])__lifeProtected.push([i,X.world[i],X.envSub[i]]);
        globalThis.__lifeTrack=new Map();globalThis.__lifeProtectedChanges=0;
        const initial={world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),vx:hash(X.vx),vy:hash(X.vy),nutrient:hash(F.get('nutrient')),chem:hash(F.get('chem')),
          rng:__seed,frame:X.frame,cast:X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,energy:c.energy,heading:c.heading}))};
        return {...fixture,initial,initialPopulation:X.crActors.length,defaultLifecycle,cap:X.P.crCap,product:globalThis.XO_PRODUCT||null,
          initialSources:F.sources(),initialFlora:E.modules.livingFlora?.snapshot()||null,samples:[]};
      },fixture);
      report.scenarios.push(row);save();
      const totalTicks=Math.ceil(seconds*60),chunk=1800,midTick=Math.floor(totalTicks/2/chunk)*chunk;
      for(let start=0;start<totalTicks;start+=chunk){
        if(fixture.condition==='recovery'&&start===midTick){await page.evaluate(()=>XO.ENV.modules.organisms.setOption('resources',true));row.reintroductionSeconds=start/60;}
        const sample=await page.evaluate(n=>{
          const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.fields;
          X.paused=false;
          for(let k=0;k<n;k++){
            __clock+=1000/X.P.simHz;X.step();
            if(k%60===59)for(const c of X.crActors){
              if(c.dead||c.fade||!c.living)continue;
              const id=c.living.id,p=__lifeTrack.get(id);
              if(p){p.distance+=Math.hypot(c.x-p.x,c.y-p.y);p.x=c.x;p.y=c.y;p.samples++;}
              else __lifeTrack.set(id,{id,species:c.s.id,x:c.x,y:c.y,distance:0,samples:1});
            }
          }
          X.paused=true;
          const s=O.snapshot(),alive=X.crActors.filter(c=>!c.dead&&!c.fade),sum=(a)=>a?.reduce((x,y)=>x+y,0)||0;
          const mean=k=>alive.reduce((a,c)=>a+(k==='energy'?c.energy:c.living?.[k]||0),0)/Math.max(1,alive.length);
          const ledger={};for(const [name,value]of E.ledger)if(/^(field\.(nutrient|chem)|organism\.|organic\.|flora\.)/.test(name))ledger[name]={total:value.total,byCause:{...value.byCause}};
          let protectedChanges=0;for(const [i,t,sub]of __lifeProtected)if(X.world[i]!==t||X.envSub[i]!==sub||!X.envProt[i])protectedChanges++;
          __lifeProtectedChanges=Math.max(__lifeProtectedChanges,protectedChanges);
          const flora=E.modules.livingFlora?.snapshot()||null;
          return {tick:E.tick,seconds:E.simTime,alive:alive.length,allocated:X.crActors.length,meanEnergy:mean('energy'),meanReserve:mean('reserve'),meanHunger:mean('hunger'),
            fieldNutrient:sum(F.get('nutrient')),fieldChemical:sum(F.get('chem')),organisms:s,flora,
            sources:F.sources().map(x=>({id:x.id,field:x.field,budget:x.budget,spent:x.spent,exhausted:x.exhausted,cause:x.cause})),ledger,
            foundingPaths:[...__lifeTrack.values()].filter(x=>x.id<=8).map(x=>({...x})),
            protectedChanges:__lifeProtectedChanges,finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy+(c.living?.reserve||0)))&&F.get('nutrient').every(Number.isFinite)&&F.get('chem').every(Number.isFinite)};
        },Math.min(chunk,totalTicks-start));
        row.samples.push(sample);save();
        if(start===0||start+chunk>=totalTicks||Math.round(sample.seconds)%300===0)console.log(JSON.stringify({scene:row.scene,seed:row.seed,condition:row.condition,
          seconds:Math.round(sample.seconds),alive:sample.alive,births:sample.organisms.births,deaths:sample.organisms.deaths,floraGrowth:sample.flora?.growth||0,residual:sample.organisms.reserveResidual}));
      }
    }finally{await page.close();}
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  report.comparisons=fixtures.map(f=>{
    const pair=report.scenarios.filter(r=>r.scene===f.scene&&r.seed===f.seed),a=pair.find(r=>r.condition==='fed'),b=pair.find(r=>r.condition==='withdrawn');
    const fed=a.samples.at(-1),withdrawn=b.samples.at(-1);
    return {...f,matchedInitialState:equal(a.initial,b.initial),initialPopulation:a.initialPopulation,
      fed:{alive:fed.alive,births:fed.organisms.births,deaths:fed.organisms.deaths,meanEnergy:fed.meanEnergy,uptake:fed.organisms.resourceUptake,materialUptake:fed.organisms.materialUptake||0},
      withdrawn:{alive:withdrawn.alive,births:withdrawn.organisms.births,deaths:withdrawn.organisms.deaths,meanEnergy:withdrawn.meanEnergy,uptake:withdrawn.organisms.resourceUptake,materialUptake:withdrawn.organisms.materialUptake||0},
      floraGrowthFed:fed.flora?.growth||0,floraGrowthWithdrawn:withdrawn.flora?.growth||0};
  });
  const recovery=report.scenarios.find(r=>r.condition==='recovery');
  if(recovery){const end=recovery.samples.at(-1),mid=recovery.samples.find(r=>r.seconds>=recovery.reintroductionSeconds-.01);report.recovery={scene:recovery.scene,seed:recovery.seed,
    reintroductionSeconds:recovery.reintroductionSeconds,populationAtReintroduction:mid?.alive,finalPopulation:end.alive,births:end.organisms.births,uptake:end.organisms.resourceUptake};}
  report.witnesses={allInitialPairsMatched:report.comparisons.every(r=>r.matchedInitialState),
    numericalAccounts:report.scenarios.every(r=>r.samples.every(s=>s.finite&&Math.abs(s.organisms.reserveResidual)<1e-6&&(!s.flora||Math.abs(s.flora.resourceResidual)<1e-6))),
    boundedPopulationAndState:report.scenarios.every(r=>r.samples.every(s=>s.alive<=r.cap&&s.organisms.tracked<=s.allocated+1)),
    protectedMaterial:report.scenarios.every(r=>r.samples.every(s=>s.protectedChanges===0)),
    sourceBudgets:report.scenarios.every(r=>r.samples.every(s=>s.sources.every(v=>v.spent<=v.budget+1e-6))),
    resourceSwitchIsolation:report.comparisons.every(r=>r.fed.uptake>0&&r.withdrawn.uptake===0),
    exhibitionLifecycleRemainsOptIn:report.scenarios.every(r=>r.defaultLifecycle===false),
    inputFileUnchanged:hashFile()===report.htmlSha256};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses,comparisons:report.comparisons,recovery:report.recovery}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{save();await browser.close();}
if(!report.pass)process.exitCode=1;
