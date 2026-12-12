// Full generated-product behavioural witnesses. These use actual scene loads,
// native creature movement, material physics, ecology and environment fields.
// Optional timing instrumentation is confined to a separate diagnostic run.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=opt('--engine','chromium'),html=path.resolve(opt('--html','xenocean-v6.html'));
const out=path.resolve(opt('--out','ci-evidence/living-organisms.json'));
const ticks=Number(opt('--ticks','900')),endurance=Number(opt('--endurance','18000'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),tests:[],errors};
function record(name,ok,detail){report.tests.push({name,ok:!!ok,detail});const brief=detail?.rows?{meanPositionDelta:detail.meanPositionDelta,rows:detail.rows.map(r=>({enabled:r.enabled,actors:r.actors.length,ms:r.ms,uptake:r.organisms.resourceUptake}))}:detail;console.log((ok?'PASS ':'FAIL ')+name+' '+JSON.stringify(brief));}
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  report.renderer=await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2');const e=gl?.getExtension('WEBGL_debug_renderer_info');return gl?(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):'Canvas fallback';});
  for(const toggle of ['social','sensing','resources']){
    const rows=[];
    for(const enabled of [true,false])rows.push(await page.evaluate(({toggle,enabled,ticks})=>{
      let seed=7321;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const E=XO.ENV,S=E.modules.scenes,O=E.modules.organisms;
      const load=S.load('living-migration-corridor',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0}});
      if(!load.ok)return {load};O.setOption(toggle,enabled);E.modules.livingPhysics.setOption('wakes',false);E.modules.livingPhysics.setOption('sediment',false);
      if(toggle!=='social')O.setOption('social',false);
      if(toggle!=='resources')O.setOption('resources',false);
      const initial=XO.crActors.map(c=>({c,x:c.x,y:c.y}));
      XO.paused=false;const t=performance.now();for(let i=0;i<ticks;i++)XO.step();const ms=(performance.now()-t)/ticks;XO.paused=true;
      const f=E.modules.fields.get('nutrient');let total=0;for(const x of f)total+=x;
      return {enabled,ms,actors:initial.map(o=>({id:o.c.s.id,x:o.c.x,y:o.c.y,dx:o.c.x-o.x,dy:o.c.y-o.y,mode:o.c.living?.mode,wet:o.c.living?.wet})),organisms:O.snapshot(),nutrientTotal:total,load};
    },{toggle,enabled,ticks:toggle==='resources'?Math.max(ticks,5400):ticks}));
    const [on,off]=rows;
    const delta=on.actors.reduce((v,a,i)=>v+Math.hypot(a.x-off.actors[i].x,a.y-off.actors[i].y),0)/on.actors.length;
    const finite=rows.every(r=>r.actors.every(a=>Number.isFinite(a.x+a.y)));
    const mechanism=toggle==='social'?on.organisms.socialDecisions>0&&off.organisms.socialDecisions===0:
      toggle==='sensing'?on.organisms.flowResponses>0&&off.organisms.flowResponses===0:
      on.organisms.resourceUptake>0&&off.organisms.resourceUptake===0&&Math.abs(on.nutrientTotal-off.nutrientTotal)>.001;
    record('actual '+toggle+' ON/OFF comparison',finite&&mechanism&&(toggle==='resources'||delta>.5),{meanPositionDelta:delta,rows});
  }
  // A selected continuous exhibition run; no accelerated biological rates.
  await page.evaluate(()=>{
    let seed=7321;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    XO.ENV.modules.scenes.load('living-kelp-cathedral',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crSpawn:0}});
    globalThis.__livingEndurance={initial:XO.crActors.length,rows:[],protected:[]};
    for(let i=0;i<XO.N;i++)if(XO.envProt[i])__livingEndurance.protected.push([i,XO.world[i],XO.envSub[i]]);
  });
  for(let start=0;start<endurance;start+=1800){
    const row=await page.evaluate(n=>{
      XO.paused=false;const t=performance.now();for(let j=0;j<n;j++)XO.step();XO.paused=true;
      const E=XO.ENV,s=E.modules.organisms.snapshot(),finite=XO.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy+(c.living?.reserve||0)));
      const row={tick:E.tick,simulatedSeconds:E.simTime,ms:(performance.now()-t)/n,actors:XO.crActors.length,finite,organisms:s,physics:E.modules.livingPhysics.snapshot()};
      __livingEndurance.rows.push(row);return row;
    },Math.min(1800,endurance-start));
    console.log('ENDURANCE '+JSON.stringify({tick:row.tick,actors:row.actors,ms:row.ms,uptake:row.organisms.resourceUptake,tracked:row.organisms.tracked}));
  }
  report.endurance=await page.evaluate(()=>({initial:__livingEndurance.initial,rows:__livingEndurance.rows,
    protectedChanges:__livingEndurance.protected.filter(([i,t,s])=>XO.world[i]!==t||XO.envSub[i]!==s||!XO.envProt[i]).length,
    ledger:XO.ENV.diag().ledger}));
  record('continuous exhibition endurance',report.endurance.rows.every(r=>r.finite&&r.actors>0&&r.organisms.tracked<=r.actors+1)&&report.endurance.protectedChanges===0,
    {ticks:endurance,simulatedSeconds:report.endurance.rows.at(-1)?.simulatedSeconds,initial:report.endurance.initial,final:report.endurance.rows.at(-1)?.actors,protectedChanges:report.endurance.protectedChanges});
  report.hookTiming=await page.evaluate(()=>{
    const O=XO.ENV.modules.organisms,saved={},times={};
    for(const name of ['beginTick','steer','afterMove']){const fn=saved[name]=O[name];times[name]={ms:0,calls:0};O[name]=function(...args){const t=performance.now();try{return fn.apply(this,args);}finally{times[name].ms+=performance.now()-t;times[name].calls++;}};}
    const count=900;XO.paused=false;
    try{for(let j=0;j<count;j++)XO.step();}finally{for(const k in saved)O[k]=saved[k];XO.paused=true;}
    for(const row of Object.values(times))row.msPerTick=row.ms/count;
    return {label:'Separately instrumented diagnostic; excludes rendering and is not a frame-time benchmark',count,times};
  });
  record('separate component instrumentation completed',Object.values(report.hookTiming.times).every(r=>r.calls>0&&Number.isFinite(r.ms)),report.hookTiming);
  record('no browser execution errors',errors.length===0,errors);
  assert.ok(report.tests.every(t=>t.ok),'all full-product organism witnesses pass');report.pass=true;
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
