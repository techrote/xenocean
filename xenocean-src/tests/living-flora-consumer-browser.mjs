// Real native aquatic growth followed by autonomous native grazing. No plant
// cells or energy awards are fabricated by the harness. The only admissions
// use the existing scene recipe and PlayerAPI.critter footprint checks.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium');
const out=path.resolve(opt('--out','ci-evidence/living-flora-consumer.json')),shots=opt('--screenshots','');
const requireTransfer=!args.includes('--legacy-no-transfer');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),
  requiresPaidTissueTransfer:requireTransfer,
  method:'Fresh runtime per condition, matched seed and controlled clock. Authored native aquatic roots grow for 60 simulated seconds with macro-actors disabled. One eligible native grazer is admitted next to genuinely newly grown edible tissue through PlayerAPI. Growth pauses during the 20-second grazing comparison to isolate consumption, then resumes without the grazer for the flora loss/regrowth audit. Field-resource feeding is OFF throughout; successful native bites can award native energy and appetite relief, never an invented reserve credit. Protection is an explicit third intervention.',
  rows:[],errors:[]};
try{
  for(const condition of ['grazing-on','grazing-off','protected-on']){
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
      const row=await page.evaluate(condition=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingFlora;
        const load=E.modules.scenes.load('living-kelp-cathedral',{seed:71237,locks:'override',silent:true,
          override:{autoFit:0,gridW:256,gridH:160,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,crDrain:0,crDrink:0,eraOn:0,simHz:60}});
        if(!load.ok)throw Error('Scene failed to load');
        X.P.crOn=0;O.setOption('resources',false);O.setOption('lifecycle',false);O.setOption('social',false);
        const species=X.crTypes.find(s=>s.id==='mossmunch'),genes=new Set(F.definitions().map(d=>d.gene));
        const original=new Map();for(let i=0;i<X.N;i++)if(genes.has(X.gene[i]))original.set(i,X.world[i]);
        const beforeGrowth=F.snapshot();X.paused=false;
        for(let k=0;k<3600;k++){__clock+=1000/60;X.step();}
        X.paused=true;
        const grown=[];
        for(let i=0;i<X.N;i++)if(genes.has(X.gene[i])&&species.food.has(X.world[i])&&original.get(i)!==X.world[i])grown.push({i,t:X.world[i],gene:X.gene[i]});
        if(!grown.length)throw Error('No newly grown native edible aquatic tissue');
        grown.sort((a,b)=>Math.floor(a.i/X.W)-Math.floor(b.i/X.W));
        X.P.crOn=1;X.P.crGraze=0;
        let target=null;
        for(const cell of grown){
          const x=cell.i%X.W,y=Math.floor(cell.i/X.W);
          for(const [dx,dy]of [[-species.right-2,0],[species.ox+2,0],[0,-species.bottom-2],[0,species.oy+2]]){
            if(PlayerAPI.critter(x+dx,y+dy,'mossmunch')){target={x,y,material:cell.t,gene:cell.gene};break;}
          }
          if(target)break;
        }
        if(!target)throw Error('No physically valid adjacent native grazer admission');
        const c=X.crActors[0];c.energy=10;O.beginTick(1/60);c.living.hunger=.85;
        const hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        const initial={world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),gene:hash(X.gene),rng:__seed,
          actor:{species:c.s.id,x:c.x,y:c.y,heading:c.heading,energy:c.energy,hunger:c.living.hunger,reserve:c.living.reserve},target,
          grownTissue:grown.length,flora:F.snapshot()};
        globalThis.__floraConsumer={c,grown,growthMul:X.P.growthMul,protectedFood:[],initial};
        X.P.growthMul=0;X.P.crGraze=condition==='grazing-off'?0:1;
        if(condition==='protected-on')for(let i=0;i<X.N;i++)if(c.s.food.has(X.world[i])){X.envProt[i]=1;__floraConsumer.protectedFood.push([i,X.world[i],X.gene[i]]);}
        X.render();
        return {condition,product:globalThis.XO_PRODUCT||null,organicReceiver:typeof O.receiveOrganicResource==='function',beforeGrowth,initial,growthResourceCost:F.snapshot().resourceUptake-beforeGrowth.resourceUptake};
      },condition);
      if(shots&&condition==='grazing-on'){fs.mkdirSync(shots,{recursive:true});await page.screenshot({path:path.join(shots,'native-flora-before-grazing.png')});}
      const result=await page.evaluate(()=>{
        const X=XO,E=X.ENV,O=E.modules.organisms,F=E.modules.livingFlora,q=__floraConsumer,c=q.c,trajectory=[];
        X.paused=false;
        for(let k=0;k<1200;k++){
          __clock+=1000/60;X.step();
          if(k%30===29)trajectory.push({seconds:(k+1)/60,x:c.x,y:c.y,energy:c.energy,hunger:c.living.hunger,nativeMeals:c.nativeMeals||0,activity:c.living.activity});
        }
        X.paused=true;X.render();
        const result={final:{x:c.x,y:c.y,energy:c.energy,hunger:c.living.hunger,reserve:c.living.reserve},
          nativeMeals:c.nativeMeals||0,hasNativeForageHook:'forageI' in c,trajectory,organisms:O.snapshot(),
          grownTissueRemoved:q.grown.filter(v=>X.world[v.i]!==v.t||X.gene[v.i]!==v.gene).length,
          protectedFoodChanges:q.protectedFood.filter(([i,t,g])=>X.world[i]!==t||X.gene[i]!==g||!X.envProt[i]).length,
          floraBeforeAudit:F.snapshot(),finite:Number.isFinite(c.x+c.y+c.energy+c.living.hunger+c.living.reserve)};
        return result;
      });
      Object.assign(row,result);
      if(shots&&condition==='grazing-on')await page.screenshot({path:path.join(shots,'native-flora-after-grazing.png')});
      row.floraAfterAudit=await page.evaluate(()=>{
        const X=XO,E=X.ENV,q=__floraConsumer;X.P.crOn=0;X.P.growthMul=q.growthMul;X.paused=false;
        for(let k=0;k<360;k++){__clock+=1000/60;X.step();}X.paused=true;
        return E.modules.livingFlora.snapshot();
      });
      report.rows.push(row);console.log(JSON.stringify({condition,initialTissue:row.initial.grownTissue,removed:row.grownTissueRemoved,
        nativeMeals:row.nativeMeals,energy:row.final.energy,hunger:row.final.hunger,floraExported:row.floraAfterAudit.exportedResource}));
    }finally{await page.close();}
  }
  const [on,off,protectedRow]=report.rows,equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const transferred=r=>(r.organisms.materialUptake||0),floraTransfer=r=>(r.floraBeforeAudit.consumerTransfer||0)-(r.initial.flora.consumerTransfer||0);
  report.witnesses={matchedInitialGrowthAndAdmission:report.rows.every(r=>equal(r.initial,on.initial)),
    actualResourcePaidGrowth:report.rows.every(r=>r.initial.grownTissue>0&&r.growthResourceCost>0),
    actualNativeConsumption:on.hasNativeForageHook&&on.nativeMeals>0&&on.grownTissueRemoved>0,
    nativeEnergyAndAppetite:on.final.energy>on.initial.actor.energy&&on.final.hunger<off.final.hunger,
    grazingOffRemovesMechanism:off.nativeMeals===0&&off.grownTissueRemoved===0&&off.final.energy===off.initial.actor.energy,
    protectedMaterialRefused:protectedRow.protectedFoodChanges===0&&protectedRow.nativeMeals===0&&protectedRow.grownTissueRemoved===0&&protectedRow.final.energy===protectedRow.initial.actor.energy,
    noDuplicateFieldWithdrawal:report.rows.every(r=>r.organisms.resourceUptake===0&&Math.abs(r.organisms.reserveResidual)<1e-6),
    nativeReserveMatchesPaidTransfer:report.rows.every(r=>Math.abs(r.final.reserve-r.initial.actor.reserve-transferred(r)*.7)<1e-8&&Math.abs(transferred(r)-floraTransfer(r))<1e-8),
    realFloraLossAccount:(on.floraAfterAudit.exportedResource+(on.floraAfterAudit.consumerTransfer||0))>(on.initial.flora.exportedResource+(on.initial.flora.consumerTransfer||0))&&Math.abs(on.floraAfterAudit.resourceResidual)<1e-6,
    paidTissueTransfer:!requireTransfer||report.rows.every(r=>r.organicReceiver)&&transferred(on)>0&&transferred(off)===0&&transferred(protectedRow)===0,
    finite:report.rows.every(r=>r.finite)};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;
  console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
