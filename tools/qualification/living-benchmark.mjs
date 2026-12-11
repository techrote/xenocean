// Controlled CPU/browser comparison. Software WebGL is explicitly labelled;
// these timings do not represent the owner's physical desktop GPU.
// --baseline exact-v4.html --candidate xenocean-v6.html [--donor live-v5.html]
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),out=path.resolve(arg('--out','ci-evidence/living-performance.json'));
const ticks=+arg('--ticks','360'),warm=+arg('--warm','120');
const sizes=arg('--sizes','192x120,384x240,512x320,768x480').split(',').map(v=>v.split('x').map(Number));
const files={v4:arg('--baseline'),v6:arg('--candidate','xenocean-v6.html'),v5:arg('--donor')};
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),ticks,warm,sizes,files:{},rows:[],errors:[],method:'Seeded initial scenes, fresh page for each case, warm-up then direct native step timings. Rendering measured separately. No fidelity or automatic quality overrides beyond authored controls.'};
for(const [key,file]of Object.entries(files))if(file)report.files[key]={name:path.basename(file),sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
const retained=['aquatic-critter-cove','aquatic-spectral-reef','lua-crustdust'];
const newWorlds=['living-kelp-cathedral','living-migration-corridor','living-regolith-colony','living-research-station'];
const cases=[];
for(const size of sizes){
  if(files.v4)for(const scene of retained){cases.push({edition:'v4',scene,size});cases.push({edition:'v6',scene,size});}
  for(const scene of newWorlds)cases.push({edition:'v6',scene,size});
  if(files.v5)cases.push({edition:'v5',scene:'wf-eidolon-lake',size});
}
if(args.includes('--ablation'))for(const mode of ['full','no-social','no-sensing','no-wakes','no-resources','native-only'])cases.push({edition:'v6',scene:'living-migration-corridor',size:[384,240],mode});
fs.mkdirSync(path.dirname(out),{recursive:true});
try{
  for(const test of cases){
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
    try{
      await page.goto(pathToFileURL(path.resolve(files[test.edition])).href+'?scene=factory');
      const row=await page.evaluate(({test,ticks,warm})=>{
        const X=XO,E=X.ENV,[w,h]=test.size;
        const loaded=E.modules.scenes.load(test.scene,{seed:12345,silent:true,locks:'override',override:{autoFit:0,gridW:w,gridH:h,pbrOn:0}});
        if(!loaded.ok)throw new Error(JSON.stringify(loaded));
        const O=E.modules.organisms,L=E.modules.livingPhysics;
        if(test.mode==='no-social')O.setOption('social',false);
        if(test.mode==='no-sensing')O.setOption('sensing',false);
        if(test.mode==='no-wakes')L.setOption('wakes',false);
        if(test.mode==='no-resources')O.setOption('resources',false);
        if(test.mode==='native-only'){O.setOption('enabled',false);L.enable(false);}
        X.paused=false;for(let i=0;i<warm;i++)X.step();
        const times=[];for(let i=0;i<ticks;i++){const t=performance.now();X.step();times.push(performance.now()-t);}
        X.paused=true;const renders=[];for(let i=0;i<48;i++){const t=performance.now();X.render();renders.push(performance.now()-t);}
        const stats=a=>{a.sort((a,b)=>a-b);return {mean:a.reduce((x,y)=>x+y,0)/a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)};};
        const gl=document.createElement('canvas').getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
        return {...test,grid:[X.W,X.H],actors:X.crActors.filter(c=>!c.dead&&!c.fade).length,stepMs:stats(times),renderMs:stats(renders),
          organisms:O?.snapshot(),physics:L?.snapshot(),environment:E.diag(),
          renderer:gl?(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):'Canvas only',
          heap:performance.memory?.usedJSHeapSize??null,finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy))};
      },{test,ticks,warm});
      row.errors=errors;report.rows.push(row);
      console.log(JSON.stringify({edition:test.edition,scene:test.scene,size:test.size,mode:test.mode,step:row.stepMs.mean,render:row.renderMs.mean,actors:row.actors}));
    }catch(e){report.errors.push({...test,error:e.stack||String(e)});}
    finally{await page.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
  }
  report.pass=!report.errors.length&&report.rows.every(r=>r.finite&&!r.errors.length);
}finally{await browser.close();fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
