// Paired real-engine retained-world comparison against the exact v4 build.
// This diagnoses compatibility separately from new-feature performance.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {RETAINED_SCENES} from '../../xenocean-src/tests/catalogue.mjs';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const files={v4:path.resolve(arg('--baseline')),v6:path.resolve(arg('--candidate','xenocean-v6.html'))};
const out=path.resolve(arg('--out','ci-evidence/living-compatibility.json')),engine=arg('--engine','chromium'),ticks=+arg('--ticks','240');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'&&process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{});
const report={engine,version:browser.version(),ticks,grid:[384,240],method:'Same initial RNG and monotonic browser clock. Each native step advances the controlled clock by 1/simHz; this synchronizes the historical wall-clock plasma current phase. This is a compatibility comparison, not a timing benchmark.',files:Object.fromEntries(Object.entries(files).map(([k,f])=>[k,{name:path.basename(f),sha256:createHash('sha256').update(fs.readFileSync(f)).digest('hex')}])),rows:[],errors:[]};
const ids=arg('--scenes')?arg('--scenes').split(','):RETAINED_SCENES;
report.caseIDs=ids;
fs.mkdirSync(path.dirname(out),{recursive:true});
try{
  for(const id of ids){
    const row={id};
    for(const [edition,file] of Object.entries(files)){
      const page=await browser.newPage({viewport:{width:1280,height:800}});
      page.on('pageerror',e=>report.errors.push({id,edition,error:e.message}));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;globalThis.__seed=71237;Math.random=()=>{globalThis.__seed=(Math.imul(globalThis.__seed,1664525)+1013904223)>>>0;return globalThis.__seed/4294967296;};globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>globalThis.__clock});});
      try{
        await page.goto(pathToFileURL(file).href+'?scene=factory');
        row[edition]=await page.evaluate(({id,ticks})=>{
          const X=XO,E=X.ENV,S=E.modules.scenes;X.paused=true;globalThis.__seed=71237;
          const load=S.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});
          const hash=a=>{let h=2166136261;for(const v of a)h=Math.imul(h^v,16777619);return h>>>0;};
          const snapshot=()=>({world:hash(X.world),sub:hash(X.envSub),prot:hash(X.envProt),region:hash(X.envRegion),
            actors:X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,vx:c.vx,vy:c.vy,energy:c.energy,dead:!!c.dead,fade:!!c.fade})),
            fields:Object.fromEntries(['temp','chem','nutrient','light'].map(k=>[k,Array.from(E.modules.fields.get(k)||[])])),
            census:E.census(),organismsActive:!!E.modules.organisms?.isActive(),physicsActive:!!E.modules.livingPhysics?.isActive()});
          const stages=[];for(const [w,h]of[[192,120],[384,240],[512,320]]){
            const c=S._stage(id,12345,w,h);stages.push({w,h,hash:Object.fromEntries(['world','sub','prot','region','wet','sun','gene'].map(k=>[k,hash(c.layers[k])]))});
          }
          const initial=snapshot();X.paused=false;for(let t=0;t<ticks;t++){globalThis.__clock+=1000/X.P.simHz;X.step();}X.paused=true;
          const final=snapshot();return {load,stages,initial,final};
        },{id,ticks});
      }catch(e){row[edition]={error:e.stack||String(e)};}
      finally{await page.close();}
    }
    const a=row.v4,b=row.v6;
    const identical=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    row.sameStaging=identical(a.stages,b.stages);
    row.sameInitial=identical(a.initial,b.initial);
    row.sameFinal=identical(a.final,b.final);
    row.pass=!!a.load?.ok&&!!b.load?.ok&&row.sameStaging&&row.sameInitial&&row.sameFinal;
    // Keep full differential evidence only where needed, avoiding giant repeated fields.
    if(row.pass)for(const v of [a,b])for(const state of [v.initial,v.final]){
      state.fieldSums=Object.fromEntries(Object.entries(state.fields).map(([k,a])=>[k,a.reduce((s,v)=>s+v,0)]));delete state.fields;
    }
    report.rows.push(row);fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({id,pass:row.pass,sameStaging:row.sameStaging,sameInitial:row.sameInitial,sameFinal:row.sameFinal}));
  }
  report.pass=!report.errors.length&&report.rows.every(r=>r.pass);
}finally{await browser.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
