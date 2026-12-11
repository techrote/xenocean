// Native compositor stability, with an actual browser screenshot still control.
// This is a bounded visual regression witness, not physical display acceptance.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-optical-stability.json'));
const req=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs')),pw=req('playwright'),PNG=req('pngjs').PNG;
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:'chromium',version:browser.version(),viewport:[1920,1080],grid:[384,240],seed:71237,settleTicks:1800,frames:120,ticksPerFrame:2,method:'Fresh runtime per habitat. Actual Exhibition controls hide normally. Two settled full browser canvas screenshots compare the paused presentation. The native RGBA canvas is then measured over 120 frames, each after two real native ticks and 33.33ms clock advance. Luminance differences cover the native compositor, while the still screenshot control includes stacked browser layers. This four-second sample is a regression witness, not a guarantee about all future animation or physical screens.',rows:[],errors:[]};
const ids=['living-kelp-cathedral','living-vent-basin','living-migration-corridor','living-silt-garden','living-subglacial-reservoir','living-regolith-colony','living-research-station','living-colonial-gardens'];
const selected=arg('--scene',null);
try{for(const id of selected?ids.filter(x=>x===selected):ids){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});page.on('pageerror',e=>report.errors.push({id,error:e.message}));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;globalThis.__opticalClock=100000;Object.defineProperty(performance,'now',{value:()=>__opticalClock});let s=71237;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  const initial=await page.evaluate(id=>{
    const X=XO,E=X.ENV,r=E.modules.scenes.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});if(!r.ok)throw Error(r.error);
    X.paused=false;for(let k=0;k<1800;k++){__opticalClock+=1000/60;X.step();}X.paused=true;
    E.modules.exhibition.enter();E.modules.exhibition.configure({hideSeconds:2,lighting:false});E.modules.optics.setTier(2);for(let k=0;k<64;k++)X.render();
    return {product:X.product,worldHash:E.hashWorld(),actors:X.crActors.filter(c=>!c.dead&&!c.fade).length,reducedFlash:E.features.reducedFlash,disco:E.features.disco};
  },id);
  await page.waitForFunction(()=>XO.ENV.modules.exhibition.snapshot().quiet,null,{polling:100,timeout:5000});await page.waitForTimeout(400);
  const one=await page.locator('#world').screenshot();await page.evaluate(()=>{for(let k=0;k<64;k++)XO.render();});const two=await page.locator('#world').screenshot();
  const a=PNG.sync.read(one),b=PNG.sync.read(two);let stillChanged=0,stillMax=0;
  if(a.width!==b.width||a.height!==b.height)throw Error('Still capture shape changed');
  for(let i=0;i<a.data.length;i+=4){let d=0;for(let c=0;c<3;c++)d=Math.max(d,Math.abs(a.data[i+c]-b.data[i+c]));if(d)stillChanged++;stillMax=Math.max(stillMax,d);}
  const motion=await page.evaluate(()=>{
    const X=XO,E=X.ENV,ctx=document.querySelector('#world').getContext('2d'),copy=()=>ctx.getImageData(0,0,X.W,X.H).data;
    let old=copy(),maxChanged=0,maxLarge=0,maxMeanDelta=0;const frames=[],start=new Map(X.crActors.filter(c=>!c.dead&&!c.fade).map(c=>[c,[c.x,c.y]]));
    X.paused=false;
    for(let f=0;f<120;f++){
      for(let k=0;k<2;k++){__opticalClock+=1000/60;X.step();}X.render();const next=copy();let changed=0,large=0,delta=0;
      for(let i=0;i<next.length;i+=4){let m=0;for(let c=0;c<3;c++)m=Math.max(m,Math.abs(next[i+c]-old[i+c]));if(m)changed++;
        const l=Math.abs(.2126*(next[i]-old[i])+.7152*(next[i+1]-old[i+1])+.0722*(next[i+2]-old[i+2]));delta+=l;if(l>=48)large++;
      }
      maxChanged=Math.max(maxChanged,changed);maxLarge=Math.max(maxLarge,large);maxMeanDelta=Math.max(maxMeanDelta,delta/X.N);old=next;
      if(f%15===14)frames.push({frame:f+1,changedFraction:changed/X.N,largeLuminanceFraction:large/X.N,meanAbsoluteLuminanceDelta:delta/X.N});
    }
    X.paused=true;let moved=0,maxDisplacement=0;for(const [c,[x,y]]of start){const d=Math.hypot(c.x-x,c.y-y);if(d>.05)moved++;maxDisplacement=Math.max(maxDisplacement,d);}
    return {maxChangedFraction:maxChanged/X.N,maxLargeLuminanceFraction:maxLarge/X.N,maxMeanAbsoluteLuminanceDelta:maxMeanDelta,movedActors:moved,maxActorDisplacement:maxDisplacement,frames,finite:X.crActors.every(c=>Number.isFinite(c.x+c.y)),presentation:E.modules.exhibition.snapshot()};
  });
  const row={id,initial,still:{pixels:a.width*a.height,changed:stillChanged,maxChannelDelta:stillMax,firstSha256:createHash('sha256').update(one).digest('hex'),secondSha256:createHash('sha256').update(two).digest('hex')},motion};
  row.pass=stillChanged===0&&motion.finite&&motion.movedActors>0&&initial.reducedFlash&&!initial.disco&&motion.presentation.active&&motion.presentation.quiet;
  report.rows.push(row);console.log(JSON.stringify({id,pass:row.pass,stillChanged,moved:motion.movedActors,maxLargeLuminanceFraction:motion.maxLargeLuminanceFraction}));await page.close();
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
}report.pass=report.rows.length>0&&!report.errors.length&&report.rows.every(r=>r.pass);
}catch(e){report.pass=false;report.errors.push(e.stack||String(e));console.error(e.message);}
finally{await browser.close();fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
