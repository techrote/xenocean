// Actual fresh-runtime growth and presentation contracts for the authored tanks.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-habitat-growth'));
const ticks=+arg('--ticks','1800'),seed=+arg('--seed','71237'),grid=arg('--grid','384x240').split('x').map(Number);
const captures=args.includes('--captures');
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:'chromium',version:browser.version(),grid,seed,ticks,captures,rows:[],errors:[]};
const scenes=['living-kelp-cathedral','living-vent-basin','living-migration-corridor','living-silt-garden','living-subglacial-reservoir','living-research-station','living-colonial-gardens'];
const selected=arg('--scene',null),ids=selected?scenes.filter(id=>id===selected):scenes;
try{
  if(!ids.length)throw Error('Unknown wet habitat');
  for(const id of ids){
    const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
    page.on('pageerror',e=>report.errors.push({id,error:e.stack||e.message}));
    await page.addInitScript(seed=>{window.requestAnimationFrame=()=>0;let s=seed>>>0;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};},seed);
    await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
    const start=await page.evaluate(({id,seed,grid})=>{
      const E=XO.ENV,r=E.modules.scenes.load(id,{seed,locks:'override',silent:true,override:{autoFit:0,gridW:grid[0],gridH:grid[1],pbrOn:0}});
      if(!r.ok)throw Error(r.error);
      const F=E.modules.livingFlora;if(!F)throw Error('Native aquatic flora module absent');
      const protectedCells=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i])protectedCells.push([i,XO.world[i],XO.envSub[i]]);
      window.__habitatGrowthProtected=protectedCells;
      return {water:Array.from(XO.world).filter(t=>t===XO.T.WATER).length,flora:F.snapshot(),roots:E.modules.livingScenes.flora(),actors:XO.crActors.filter(c=>!c.dead&&!c.fade).length};
    },{id,seed,grid});
    const photograph=async phase=>{
      await page.evaluate(()=>{XO.ENV.modules.optics.setTier(2);for(let i=0;i<8;i++)XO.render();});
      await page.locator('#world').screenshot({path:path.join(out,id+'-'+phase+'.png')});
      const b=await page.locator('#world').boundingBox();
      await page.screenshot({path:path.join(out,id+'-'+phase+'-roots.png'),clip:{x:b.x+b.width*.08,y:b.y+b.height*.60,width:b.width*.84,height:b.height*.35}});
    };
    if(captures){
      await page.evaluate(()=>{XO.ENV.modules.exhibition?.enter();XO.ENV.modules.exhibition?.configure({hideSeconds:2});XO.paused=true;});
      await page.waitForTimeout(2400);await photograph('before');
    }
    const samples=[];
    for(let k=0;k<ticks;k+=300){
      samples.push(await page.evaluate(n=>{XO.paused=false;for(let i=0;i<n;i++)XO.step();XO.paused=true;const F=XO.ENV.modules.livingFlora;return {tick:XO.ENV.tick,water:Array.from(XO.world).filter(t=>t===XO.T.WATER).length,flora:F.snapshot()};},Math.min(300,ticks-k)));
    }
    const end=await page.evaluate(()=>{
      const F=XO.ENV.modules.livingFlora,rows=F.snapshot().colonies;
      const cells=rows.reduce((s,c)=>s+c.cells,0),attached=rows.filter(c=>c.attached).length;
      const changedProtected=window.__habitatGrowthProtected.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length;
      const actors=XO.crActors.filter(c=>!c.dead&&!c.fade);
      const finite=actors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy));
      return {water:Array.from(XO.world).filter(t=>t===XO.T.WATER).length,cells,attached,changedProtected,finite,actors:actors.length,flora:F.snapshot(),art:XO.ENV.modules.livingArt.snapshot()};
    });
    const initialCells=start.flora.colonies.reduce((s,c)=>s+c.cells,0);
    const row={id,start,samples,end,initialCells,grownCells:end.cells-initialCells};
    row.pass=start.roots.accepted>0&&row.grownCells>0&&end.water===start.water&&end.changedProtected===0&&end.finite&&Math.abs(end.flora.resourceResidual)<1e-6;
    report.rows.push(row);fs.writeFileSync(path.join(out,'habitat-growth.json'),JSON.stringify(report,null,2)+'\n');
    if(captures)await photograph('after');
    console.log(JSON.stringify({id,pass:row.pass,roots:start.roots.accepted,grown:row.grownCells,waterDelta:end.water-start.water,resource:end.flora.resourceUptake,protected:end.changedProtected}));
    await page.close();
  }
  report.pass=report.errors.length===0&&report.rows.every(r=>r.pass);
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'habitat-growth.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
