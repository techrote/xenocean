// Diagnostic attribution after native habitat development. These instrumented
// batches are separate from the uninstrumented sustained comparison.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-material-profile.json'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox']});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine:browser.version(),rows:[],errors:[],method:'Two fresh ordinary Kelp runtimes develop through real native steps for 30 and 300 simulated seconds before three 600-tick explicit profiling batches. No native species, material or optical features are stripped. Native plant/actor functions are wrapped only during the debug profiling call and restored afterward. The remaining material/bookkeeping estimate is total profiled time minus measured hooks and those two native functions; it includes profiling overhead. Shared-host instrumented diagnostics are not the accepted throughput comparison or physical GPU evidence.'};
try{
 for(const ageTicks of [1800,18000]){
  const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;let s=71337;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};try{localStorage.clear();}catch{}});
  try{
   await page.goto(pathToFileURL(html).href+'?scene=factory');
   const row=await page.evaluate(ageTicks=>{
    const X=XO,E=X.ENV,r=E.modules.scenes.load('living-kelp-cathedral',{seed:71237,silent:true,locks:'override',override:{autoFit:0,gridW:384,gridH:240}});if(!r.ok)throw Error(JSON.stringify(r));
    const snapshot=()=>({tick:E.tick,actors:X.crActors.filter(c=>!c.dead&&!c.fade).length,water:X.world.reduce((n,t)=>n+(t===X.T.WATER),0),flora:E.modules.livingFlora.snapshot(),finite:X.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy))&&X.vx.every(Number.isFinite)&&X.vy.every(Number.isFinite)});
    const initial=snapshot();X.paused=false;for(let i=0;i<ageTicks;i++)X.step();const before=snapshot(),batches=[];
    for(let k=0;k<3;k++)batches.push(E.profileSteps(600));
    const after=snapshot();X.paused=true;
    return {ageTicks,initial,before,after,batches,settings:{grid:[X.W,X.H],simHz:X.P.simHz,crCap:X.P.crCap,growthMul:X.P.growthMul}};
   },ageTicks);
   report.rows.push(row);console.log(JSON.stringify({ageTicks,actors:row.before.actors,water:row.before.water,floraCells:row.before.flora.colonies.reduce((n,c)=>n+c.cells,0),top:row.batches[0].slice(0,4).map(r=>({hook:r.hook,msPerTick:r.msPerTick}))}));
  }finally{await page.close();fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
 }
 report.pass=report.rows.length===2&&!report.errors.length&&report.rows.every(r=>r.before.finite&&r.after.finite&&Math.abs(r.after.flora.resourceResidual)<1e-7);
}finally{await browser.close();fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
