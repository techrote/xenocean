// Bounded per-case staging and real native admission checks for authored habitats.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-layout'));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),rows:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.stack||e.message));
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  const ids=args.includes('--all')?await page.evaluate(()=>XO.ENV.modules.livingScenes.ids):[arg('--scene','living-kelp-cathedral')];
  for(const id of ids)for(const [w,h]of[[192,120],[384,240],[512,320]])for(const seed of [71237,12345]){
    const row=await page.evaluate(({id,w,h,seed})=>{
      const S=XO.ENV.modules.scenes;
      const digest=c=>{let n=2166136261;for(const key of ['world','sub','prot','region','wet','sun','gene'])for(const v of c.layers[key])n=Math.imul(n^v,16777619);return n>>>0;};
      const a=S._stage(id,seed,w,h),hashA=digest(a),b=S._stage(id,seed,w,h),hashB=digest(b);
      return {id,w,h,seed,hashA,hashB,warnings:[...a.warnings||[],...b.warnings||[]]};
    },{id,w,h,seed});
    assert.equal(row.hashA,row.hashB,'same-seed staged material identity');
    const admission=await page.evaluate(({id,w,h,seed})=>{
      const r=XO.ENV.modules.scenes.load(id,{seed,locks:'override',silent:true,override:{autoFit:0,gridW:w,gridH:h,pbrOn:0}});if(!r.ok)throw Error(r.error);
      let bad=0,overlap=0;const occupied=new Uint8Array(XO.N),actors=XO.crActors.filter(c=>!c.dead&&!c.fade);
      for(const c of actors){const seen=new Set();for(const p of c.s.pixels)for(const px of [p.x,c.s.w-1-p.x]){
        const x=Math.floor(c.x)-c.s.ox+px,y=Math.floor(c.y)-c.s.oy+p.y,i=x+y*XO.W;
        if(x<0||x>=XO.W||y<0||y>=XO.H||XO.envProt[i]||XO.world[i]!==XO.T.EMPTY&&XO.world[i]!==XO.T.WATER)bad++;
        if(seen.has(i))continue;seen.add(i);if(occupied[i])overlap++;
      }for(const i of seen)occupied[i]=1;}
      const species={};for(const c of actors)species[c.s.id]=(species[c.s.id]||0)+1;
      return {actors:actors.length,species,bad,overlap,warnings:r.warnings,water:XO.ENV.census()[XO.T.WATER]};
    },{id,w,h,seed});
    row.admission=admission;row.pass=!admission.bad&&!admission.overlap&&admission.actors>0;report.rows.push(row);
    assert.ok(row.pass,'native full-footprint admission '+JSON.stringify(row));
    fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({id,w,h,seed,actors:admission.actors,pass:row.pass}));
  }
  report.pass=report.errors.length===0;assert.equal(report.errors.length,0,'runtime errors');
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
