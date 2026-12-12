// Real wall-clock browser soak. Does not fast-forward simulation or suppress
// requestAnimationFrame. Evidence includes renderer, actual frames and heap.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/exhibition-soak.json'));
const seconds=+arg('--seconds','1800'),sampleSeconds=+arg('--sample-seconds','60'),scene=arg('--scene','living-kelp-cathedral');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'x.js'))('playwright');
const browser=await pw.chromium.launch({...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),cdp=await page.context().newCDPSession(page);
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:'chromium',version:browser.version(),scene,requestedWallSeconds:seconds,sampleSeconds,started:new Date().toISOString(),rows:[],errors:[],method:'Natural live browser requestAnimationFrame and native steps in optional exhibition mode. No accelerated biological rates or direct step loop. Samples include actual frame count, simulation clock, population, flora, DOM nodes and post-GC retained heap (GC every fifth sample only). Software renderer and shared cloud CPU; not a physical GPU performance guarantee.'};
page.on('pageerror',e=>report.errors.push({time:new Date().toISOString(),message:e.message}));
await cdp.send('Performance.enable');
const save=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');};
try{
 await page.goto(pathToFileURL(html).href+'?scene='+scene);await page.waitForFunction(()=>globalThis.XO?.ENV.modules.exhibition);await page.locator('#xu-exhibition').click();
 await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2'),ex=gl?.getExtension('WEBGL_debug_renderer_info'),renderer=gl?(ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):'Canvas';gl?.getExtension('WEBGL_lose_context')?.loseContext();globalThis.__soak={frames:0,last:0,intervals:[],protected:[],renderer};XO.ENV.on('render',()=>{const s=__soak,t=performance.now();s.frames++;if(s.last&&s.intervals.length<10000)s.intervals.push(t-s.last);s.last=t;},200);for(let i=0;i<XO.N;i++)if(XO.envProt[i])__soak.protected.push([i,XO.world[i],XO.envSub[i]]);});
 const start=Date.now();let sample=0;
 while(true){
   const finalSample=Date.now()-start>=seconds*1000,gc=sample%5===0||finalSample;if(gc)await cdp.send('HeapProfiler.collectGarbage');
   const row=await page.evaluate(()=>{const X=XO,E=X.ENV,s=__soak,a=s.intervals.slice().sort((x,y)=>x-y);s.intervals.length=0;return {time:performance.now(),frames:s.frames,tick:E.tick,simSeconds:E.simTime,grid:[X.W,X.H],residents:X.crActors.filter(c=>!c.dead&&!c.fade).length,flora:E.modules.livingFlora.snapshot(),exhibition:E.modules.exhibition.snapshot(),optics:E.modules.optics.stats(),intervalMs:{samples:a.length,p50:a[Math.floor(a.length*.5)]||0,p95:a[Math.floor(a.length*.95)]||0,p99:a[Math.floor(a.length*.99)]||0},protectedChanges:s.protected.filter(([i,t,b])=>X.world[i]!==t||X.envSub[i]!==b).length,finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy))&&X.vx.every(Number.isFinite)&&X.vy.every(Number.isFinite),renderer:s.renderer};});
   const metrics=await cdp.send('Performance.getMetrics'),m=Object.fromEntries(metrics.metrics.map(x=>[x.name,x.value]));
   row.wallSeconds=(Date.now()-start)/1000;row.postGC=gc;row.heapUsed=m.JSHeapUsedSize;row.heapTotal=m.JSHeapTotalSize;row.domNodes=m.Nodes;row.documents=m.Documents;report.rows.push(row);save();
   console.log(JSON.stringify({sample,wall:row.wallSeconds,tick:row.tick,residents:row.residents,flora:row.flora.growth,heap:row.heapUsed,finite:row.finite,protected:row.protectedChanges}));sample++;
   const remaining=seconds*1000-(Date.now()-start);if(finalSample)break;
   await new Promise(r=>setTimeout(r,Math.max(0,Math.min(sampleSeconds*1000,remaining))));
 }
 report.actualWallSeconds=(Date.now()-start)/1000;report.finished=new Date().toISOString();
 report.pass=report.actualWallSeconds>=seconds-1&&report.errors.length===0&&report.rows.every(r=>r.finite&&r.protectedChanges===0&&r.residents>0);
 await page.screenshot({path:out.replace(/\.json$/,'.png')});
}finally{await browser.close();save();}
if(!report.pass)process.exitCode=1;
