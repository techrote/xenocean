// The free-surface optical correction may colour real connected WATER only.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-waterline-art'));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:'chromium',version:browser.version(),checks:[],errors:[]};
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=71237;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  await page.evaluate(()=>{const r=XO.ENV.modules.scenes.load('living-kelp-cathedral',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});if(!r.ok)throw Error(r.error);XO.paused=false;for(let i=0;i<2400;i++)XO.step();XO.paused=true;XO.ENV.modules.optics.setTier(2);});
  const check=await page.evaluate(()=>{
    const A=XO.ENV.modules.livingArt,ctx=document.getElementById('world').getContext('2d');
    const records=()=>{let h=2166136261;for(const a of [XO.world,XO.envSub,XO.envProt,XO.envRegion,XO.age,XO.gene,XO.wet,XO.sun,XO.vx,XO.vy])for(const v of a)h=Math.imul(h^Math.round(v*65536),16777619);return h>>>0;};
    const render=value=>{A.setOption('waterline',value);for(let i=0;i<16;i++)XO.render();return ctx.getImageData(0,0,XO.W,XO.H).data;};
    for(let k=0;k<4;k++)render(false);
    const before=records(),control=render(false),off=render(false),on=render(true),targets=[],invalidPixels=[];let invalid=0,totalDifference=0,controlDifference=0;
    for(let i=0;i<off.length;i++)controlDifference+=Math.abs(off[i]-control[i]);
    for(let i=0;i<XO.N;i++){let diff=0;for(let c=0;c<3;c++)diff+=Math.abs(on[i*4+c]-off[i*4+c]);if(!diff)continue;totalDifference+=diff;targets.push(i);if(XO.world[i]!==XO.T.WATER||XO.envProt[i]){invalid++;if(invalidPixels.length<30)invalidPixels.push({i,type:XO.world[i],diff});}}
    window.__waterlineTargets=targets;
    return {before,after:records(),changed:targets.length,invalid,invalidPixels,totalDifference,controlDifference,metrics:A.snapshot(),water:Array.from(XO.world).filter(t=>t===XO.T.WATER).length};
  });
  report.checks.push({name:'Actual connected-water fringe changes only eligible pixels',pass:check.changed>0&&!check.invalid&&check.before===check.after,data:check});
  const hide=await page.addStyleTag({content:'[id^="xu-"],#xc-hot,#bar,#live{display:none!important;visibility:hidden!important}'});
  await page.locator('#world').screenshot({path:path.join(out,'waterline-corrected.png')});
  await page.evaluate(()=>{XO.ENV.modules.livingArt.setOption('waterline',false);for(let i=0;i<16;i++)XO.render();});
  await page.locator('#world').screenshot({path:path.join(out,'waterline-previous.png')});
  const guards=await page.evaluate(()=>{
    const ctx=document.getElementById('world').getContext('2d'),A=XO.ENV.modules.livingArt,ids=window.__waterlineTargets;
    const difference=()=>{A.setOption('waterline',false);for(let i=0;i<16;i++)XO.render();const a=ctx.getImageData(0,0,XO.W,XO.H).data;A.setOption('waterline',true);for(let i=0;i<16;i++)XO.render();const b=ctx.getImageData(0,0,XO.W,XO.H).data;let d=0;for(const i of ids)for(let k=0;k<3;k++)d+=Math.abs(a[i*4+k]-b[i*4+k]);return d;};
    const types=ids.map(i=>XO.world[i]),protection=ids.map(i=>XO.envProt[i]);
    for(const i of ids)XO.world[i]=XO.T.EMPTY;const empty=difference();ids.forEach((i,k)=>XO.world[i]=types[k]);
    for(const i of ids)XO.envProt[i]=1;const protectedPixels=difference();ids.forEach((i,k)=>XO.envProt[i]=protection[k]);
    return {empty,protectedPixels,targets:ids.length};
  });
  report.checks.push({name:'EMPTY and protected-water guards remain optically inactive',pass:guards.empty===0&&guards.protectedPixels===0,data:guards});
  report.pass=report.errors.length===0&&report.checks.every(c=>c.pass);
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'waterline-art.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
console.log(JSON.stringify({pass:report.pass,checks:report.checks.map(c=>({name:c.name,pass:c.pass,data:c.data}))}));
if(!report.pass)process.exitCode=1;
