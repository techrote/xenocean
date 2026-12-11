// Fresh matched native counts for the two composed grazing exhibits.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-grazer-arrivals.json'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:'chromium',version:browser.version(),grid:[384,240],seed:71237,ticks:1800,method:'Separate fresh runtimes with matched RNG/clock and authored casts. The sole intervention is crOutbreakShare=0 after scene load; ordinary arrival probability, species weights, food, lifespan and native admission remain unchanged. This compares thirty-second counts, not guaranteed continuous grazer occupancy.',rows:[],errors:[]};
try{for(const id of ['living-kelp-cathedral','living-colonial-gardens'])for(const outbreak of ['authored','disabled']){
  const page=await browser.newPage({viewport:{width:1920,height:1080}});page.on('pageerror',e=>report.errors.push({id,outbreak,error:e.message}));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;globalThis.__countClock=100000;Object.defineProperty(performance,'now',{value:()=>__countClock});let s=71237;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  const row=await page.evaluate(({id,outbreak})=>{
    const X=XO,E=X.ENV,r=E.modules.scenes.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});if(!r.ok)throw Error(r.error);
    const count=()=>{const species={},actors=X.crActors.filter(c=>!c.dead&&!c.fade);for(const c of actors)species[c.s.id]=(species[c.s.id]||0)+1;return {actors:actors.length,species,outbreak:actors.filter(c=>c.outbreak).length,mossmunch:actors.filter(c=>c.s.id==='mossmunch').map(c=>({x:c.x,y:c.y,age:c.age,outbreak:c.outbreak,arrival:c.arrival,nativeMeals:c.nativeMeals||0}))};};
    const authoredChance=X.P.crOutbreakShare;if(outbreak==='disabled')X.P.crOutbreakShare=0;
    const initial=count();X.paused=false;for(let k=0;k<1800;k++){__countClock+=1000/60;X.step();}X.paused=true;
    return {id,outbreak,authoredChance,usedChance:X.P.crOutbreakShare,normalArrivalChance:X.P.crSpawn,grazerWeight:E.scene.spawn.critters.mossmunch,initial,final:count(),flora:E.modules.livingFlora.snapshot(),organisms:E.modules.organisms.snapshot()};
  },{id,outbreak});
  row.pass=row.initial.species.mossmunch===1&&row.grazerWeight===.4&&row.normalArrivalChance>0&&(outbreak!=='disabled'||row.final.outbreak===0);report.rows.push(row);
  console.log(JSON.stringify({id,outbreak,actors:row.final.actors,grazers:row.final.species.mossmunch||0,tagged:row.final.outbreak,pass:row.pass}));await page.close();
}report.pass=!report.errors.length&&report.rows.length===4&&report.rows.every(r=>r.pass);
}catch(e){report.pass=false;report.errors.push(e.stack||String(e));console.error(e.message);}
finally{await browser.close();fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
