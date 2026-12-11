// Controlled long-timescale ecology experiment in the actual standalone.
// Native recruitment/outbreaks are disabled, rates are not accelerated, and
// the only changed variable is access to the new organism resource behaviour.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const seconds=Number(opt('--seconds','1200')),out=path.resolve(opt('--out','ci-evidence/living-lifecycle.json'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),seconds,rows:[],errors};
function save(){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  for(const resources of [true,false]){
    const scenario=await page.evaluate(resources=>{
      let seed=1847;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const E=XO.ENV,S=E.modules.scenes,O=E.modules.organisms;
      const load=S.load('living-kelp-cathedral',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,eraOn:0}});
      O.setOption('lifecycle',true);O.setOption('resources',resources);
      return {resources,load,initial:XO.crActors.length,initialSpecies:XO.crActors.map(c=>c.s.id),hz:XO.P.simHz,samples:[]};
    },resources);
    report.rows.push(scenario);
    if(!scenario.load.ok)throw Error('scene load failed');
    const ticks=Math.ceil(seconds*scenario.hz);
    for(let start=0;start<ticks;start+=1800){
      const row=await page.evaluate(n=>{
        XO.paused=false;const t=performance.now();for(let j=0;j<n;j++)XO.step();XO.paused=true;
        const E=XO.ENV,O=E.modules.organisms,s=O.snapshot(),alive=XO.crActors.filter(c=>!c.dead&&!c.fade);
        const energies=alive.map(c=>c.energy),reserves=alive.map(c=>c.living?.reserve||0),hunger=alive.map(c=>c.living?.hunger||0);
        return {tick:E.tick,seconds:E.simTime,msPerTick:(performance.now()-t)/n,alive:alive.length,allocated:XO.crActors.length,
          finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy+(c.living?.reserve||0))),
          meanEnergy:energies.reduce((a,b)=>a+b,0)/Math.max(1,alive.length),meanReserve:reserves.reduce((a,b)=>a+b,0)/Math.max(1,alive.length),meanHunger:hunger.reduce((a,b)=>a+b,0)/Math.max(1,alive.length),
          organism:s,ledger:E.diag().ledger};
      },Math.min(1800,ticks-start));
      scenario.samples.push(row);save();
      if(row.tick%9000===0||start===0||start+1800>=ticks)console.log(JSON.stringify({resources,seconds:row.seconds,alive:row.alive,births:row.organism.births,deaths:row.organism.deaths,reserve:row.meanReserve,energy:row.meanEnergy,residual:row.organism.reserveResidual}));
    }
  }
  const fed=report.rows[0].samples.at(-1),starved=report.rows[1].samples.at(-1);
  report.witnesses={numerical:report.rows.every(r=>r.samples.every(s=>s.finite&&Math.abs(s.organism.reserveResidual)<1e-6)),
    bounded:report.rows.every(r=>r.samples.every(s=>s.alive<=68&&s.organism.tracked<=s.allocated+1)),
    resourceDiscrimination:fed.organism.resourceUptake>0&&starved.organism.resourceUptake===0,
    naturallyQualifiedBirths:fed.organism.births>0,
    resourceDependentOutcome:fed.alive>starved.alive||fed.meanEnergy>starved.meanEnergy+2};
  report.pass=Object.values(report.witnesses).every(Boolean)&&errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses,errors}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{save();await browser.close();}
if(!report.pass)process.exitCode=1;
