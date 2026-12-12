// Reproducible runtime gallery photography. Each habitat starts in a fresh page
// so screenshots are independent of a previous scene or compositor layer.
// No artwork is generated or retouched; the normal engine draws every image.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-gallery'));
const seed=+arg('--seed','71237'),ticks=+arg('--ticks','360'),viewport=arg('--viewport','1440x960').split('x').map(Number),exhibition=args.includes('--exhibition');
if(viewport.length!==2||viewport.some(v=>!Number.isInteger(v)||v<320||v>4096))throw Error('Invalid viewport');
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),seed,ticks,grid:[384,240],opticalTier:2,viewport,exhibition,captureNotes:exhibition?'Actual Exhibition mode; native control auto-hide; unretouched native world canvas; optical scan warmed for 64 frames.':'Ordinary Player canvas; surrounding controls hidden only for photography; optical scan warmed for 64 frames.',rows:[],errors:[]};
const catalogue=['living-kelp-cathedral','living-vent-basin','living-migration-corridor','living-silt-garden','living-subglacial-reservoir','living-regolith-colony','living-research-station','living-colonial-gardens','living-plasma-grove'];
const selected=arg('--scene',null),ids=selected?catalogue.filter(id=>id===selected):catalogue;
if(!ids.length)throw new Error('Unknown Living habitat: '+selected);
try{
  for(const id of ids){
    const page=await browser.newPage({viewport:{width:viewport[0],height:viewport[1]},deviceScaleFactor:1});
    page.on('pageerror',e=>report.errors.push({id,error:e.stack||e.message}));
    await page.addInitScript(seed=>{window.requestAnimationFrame=()=>0;globalThis.__captureClock=100000;Object.defineProperty(performance,'now',{value:()=>__captureClock});let s=seed>>>0;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};},seed);
    await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
    const row=await page.evaluate(({id,seed,ticks,exhibition})=>{
      const E=XO.ENV,load=E.modules.scenes.load(id,{seed,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});
      if(!load.ok)throw Error(load.error);XO.paused=false;for(let k=0;k<ticks;k++){__captureClock+=1000/60;XO.step();}XO.paused=true;
      if(exhibition){if(!E.modules.exhibition)throw Error('Exhibition module absent');E.modules.exhibition.enter();E.modules.exhibition.configure({hideSeconds:2,lighting:false});}
      E.modules.optics.setTier(2);for(let k=0;k<64;k++)XO.render();
      const g=document.createElement('canvas').getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');
      const o=E.overlay.canvas,a=o.getContext('2d').getImageData(0,0,o.width,o.height).data;let overlayPixels=0;for(let k=3;k<a.length;k+=4)if(a[k])overlayPixels++;
      const residents=XO.crActors.filter(c=>!c.dead&&!c.fade),species={};for(const c of residents)species[c.s.id]=(species[c.s.id]||0)+1;
      return {id,name:E.scene.name,scene:E.scene.id,product:XO.product,actors:residents.length,species,outbreakActors:residents.filter(c=>c.outbreak).length,worldHash:E.hashWorld(),
        art:E.modules.livingArt.snapshot(),physics:E.modules.livingPhysics.snapshot(),flora:E.modules.livingFlora?.snapshot(),optics:E.modules.optics.stats(),overlayPixels,
        renderer:g?(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)):'Canvas only',
        reducedFlash:E.features.reducedFlash,disco:E.features.disco};
    },{id,seed,ticks,exhibition});
    row.pass=row.scene===id&&row.reducedFlash&&!row.disco&&row.actors>0;
    if(!report.boot)report.boot={product:row.product,renderer:row.renderer};
    const hide=exhibition?null:await page.addStyleTag({content:'[id^="xu-"],#xc-hot,#bar,#live{display:none!important;opacity:0!important;visibility:hidden!important}'});
    if(exhibition){await page.waitForFunction(()=>XO.ENV.modules.exhibition.snapshot().quiet,null,{polling:100,timeout:5000});await page.waitForTimeout(400);row.presentation=await page.evaluate(()=>XO.ENV.modules.exhibition.snapshot());}
    else await page.waitForTimeout(60);
    const file=path.join(out,id+'.png');await page.locator('#world').screenshot({path:file});
    row.imageSha256=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if(id==='living-kelp-cathedral'){
      if(exhibition){await page.screenshot({path:path.join(out,'living-worlds-exhibition.png')});await page.evaluate(()=>XO.ENV.modules.exhibition.exit());}
      else await hide.evaluate(n=>n.remove());
      await page.locator('#xu-living').click();await page.waitForTimeout(60);
      await page.screenshot({path:path.join(out,'living-worlds-observation.png')});
    }
    report.rows.push(row);fs.writeFileSync(path.join(out,'gallery.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({id,actors:row.actors,overlayPixels:row.overlayPixels,plumeCells:row.art.plumeCells}));
    await page.close();
  }
  report.pass=report.errors.length===0&&report.rows.length===ids.length&&report.rows.every(r=>r.pass);
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'gallery.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
