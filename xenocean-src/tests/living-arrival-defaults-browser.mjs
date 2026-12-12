// Compare untouched authored defaults, with an old-product zero-outbreak
// intervention that isolates the specific cause of the population change.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const before=path.resolve(opt('--before','xenocean-v6.html')),after=path.resolve(opt('--after','xenocean-v6.html'));
const out=path.resolve(opt('--out','ci-evidence/living-arrival-defaults.json')),engine=opt('--engine','chromium'),seconds=Number(opt('--seconds','30'));
const hashFile=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const report={beforeSha256:hashFile(before),afterSha256:hashFile(after),engine,seconds,
  method:'Independent fresh runtimes, matched seed/clock and384x240 native grid. Before-default and after-default leave every native arrival rate/weight/outbreak setting at the authored value. Before-zero-control changes only crOutbreakShare to0 in the old product. Rendering is skipped while advancing the native simulation. Full initial and final native hashes, actors, fields and RNG verify the scene-default cause.',rows:[],errors:[]};
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
report.version=browser.version();
try{
  for(const fixture of [{scene:'living-kelp-cathedral',seed:6201201},{scene:'living-colonial-gardens',seed:6201208}]){
    for(const condition of ['before-default','before-zero-control','after-default']){
      const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>report.errors.push(e.stack||e.message));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;globalThis.__seed=7321;Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296;};globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});try{localStorage.clear();}catch{}});
      try{
        await page.goto(pathToFileURL(condition==='after-default'?after:before).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV.modules.organisms);
        const row=await page.evaluate(({fixture,condition,seconds})=>{
          __seed=7321;__clock=100000;const X=XO,E=X.ENV,O=E.modules.organisms;
          const override={autoFit:0,gridW:384,gridH:240,pbrOn:0,eraOn:0,simHz:60};if(condition==='before-zero-control')override.crOutbreakShare=0;
          const load=E.modules.scenes.load(fixture.scene,{seed:fixture.seed,locks:'override',silent:true,override});if(!load.ok)throw Error('Scene did not load');
          const founders=new Set(X.crActors),hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
          const state=()=>({world:hash(X.world),sub:hash(X.envSub),gene:hash(X.gene),prot:hash(X.envProt),vx:hash(X.vx),vy:hash(X.vy),
            nutrient:hash(E.modules.fields.get('nutrient')),chemical:hash(E.modules.fields.get('chem')),rng:__seed,
            actors:X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,vx:c.vx,vy:c.vy,energy:c.energy,age:c.age,heading:c.heading,outbreak:!!c.outbreak,
              reserve:c.living?.reserve??null,hunger:c.living?.hunger??null,nativeMeals:c.nativeMeals||0}))});
          const initial=state(),params={arrivalRate:X.P.crSpawn,outbreakShare:X.P.crOutbreakShare,grazerWeight:E.scene.spawn.critters.mossmunch,lifecycle:O.config.lifecycle,cap:X.P.crCap};
          X.paused=false;for(let k=0;k<Math.ceil(seconds*60);k++){__clock+=1000/60;X.step();}X.paused=true;
          const live=X.crActors.filter(c=>!c.dead&&!c.fade),counts={};for(const c of live)counts[c.s.id]=(counts[c.s.id]||0)+1;
          const grazers=live.filter(c=>c.s.id==='mossmunch');
          return {...fixture,condition,product:globalThis.XO_PRODUCT||null,params,initial,final:state(),population:live.length,counts,
            ordinaryArrivals:live.filter(c=>!founders.has(c)&&!c.outbreak).length,outbreakArrivals:live.filter(c=>!founders.has(c)&&c.outbreak).length,
            grazers:grazers.map(c=>({id:c.living?.id,x:c.x,y:c.y,age:c.age,outbreak:!!c.outbreak,founder:founders.has(c),compiledSpeciesCap:c.s.maxCount})),
            organisms:O.snapshot(),flora:E.modules.livingFlora.snapshot(),finite:live.every(c=>Number.isFinite(c.x+c.y+c.energy+(c.living?.reserve||0)))};
        },{fixture,condition,seconds});
        report.rows.push(row);console.log(JSON.stringify({scene:row.scene,condition,population:row.population,grazers:row.grazers.length,ordinaryArrivals:row.ordinaryArrivals,outbreakArrivals:row.outbreakArrivals,params:row.params}));
      }finally{await page.close();}
    }
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  report.comparisons=['living-kelp-cathedral','living-colonial-gardens'].map(scene=>{
    const rows=report.rows.filter(r=>r.scene===scene),old=rows[0],control=rows[1],calm=rows[2];
    return {scene,initialStateMatches:equal(old.initial,control.initial)&&equal(control.initial,calm.initial),newDefaultEqualsOldControl:equal(calm.final,control.final),
      before:{population:old.population,grazers:old.grazers.length,ordinaryArrivals:old.ordinaryArrivals,outbreakArrivals:old.outbreakArrivals},
      after:{population:calm.population,grazers:calm.grazers.length,ordinaryArrivals:calm.ordinaryArrivals,outbreakArrivals:calm.outbreakArrivals}};
  });
  report.witnesses={matchedInitialStates:report.comparisons.every(r=>r.initialStateMatches),
    parameterCauseReplaysExactly:report.comparisons.every(r=>r.newDefaultEqualsOldControl),
    finalAuthoredOutbreaksOff:report.rows.filter(r=>r.condition==='after-default').every(r=>r.params.outbreakShare===0&&r.outbreakArrivals===0),
    ordinaryArrivalsRemainAvailable:report.rows.filter(r=>r.condition==='after-default').every(r=>r.params.arrivalRate>0&&r.params.grazerWeight===.4&&r.ordinaryArrivals>0),
    actualKelpCrowdingReduced:report.comparisons.some(r=>r.scene==='living-kelp-cathedral'&&r.before.outbreakArrivals>0&&r.after.grazers<r.before.grazers&&r.after.population<r.before.population),
    boundedFiniteAccounts:report.rows.every(r=>r.finite&&r.population<=r.params.cap&&Math.abs(r.organisms.reserveResidual)<1e-6&&Math.abs(r.flora.resourceResidual)<1e-6),
    lifecycleStaysOff:report.rows.every(r=>!r.params.lifecycle&&r.organisms.births===0),inputFilesUnchanged:hashFile(before)===report.beforeSha256&&hashFile(after)===report.afterSha256};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses,comparisons:report.comparisons}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
