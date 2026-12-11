// Pixel and field witnesses from the generated application. These checks compare
// actual Canvas pixels, not render counters or hand-authored preview imagery.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-art'));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
const errors=[],checks=[],report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),checks,errors};
page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=71237;globalThis.__seedArt=()=>{s=71237;};Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
const check=(name,actual,predicate)=>{assert.ok(predicate(actual),name+': '+JSON.stringify(actual));checks.push({name,actual,pass:true});console.log(JSON.stringify({name,pass:true}));};
const capture=async name=>{await page.waitForTimeout(60);await page.locator('#world').screenshot({path:path.join(out,name+'.png')});};
const load=async(id,ticks=0,ventOn=true)=>page.evaluate(({id,ticks,ventOn})=>{
  __seedArt();const E=XO.ENV,result=E.modules.scenes.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});
  if(!result.ok)throw Error(result.error);for(const d of E.modules.devices.list())if(d.type==='vent')E.modules.devices.toggle(d.id,ventOn);
  XO.paused=false;for(let k=0;k<ticks;k++)XO.step();XO.paused=true;E.modules.optics.setTier(2);for(let k=0;k<8;k++)XO.render();
  return {scene:id,art:E.modules.livingArt.snapshot(),sources:E.modules.fields.sources().filter(s=>s.cause?.startsWith('vent:')),
    vents:E.modules.devices.list().filter(d=>d.type==='vent').map(d=>({id:d.id,x:d.x,y:d.y,state:d.state,level:d.level,plume:d.plumeScale,region:d.region})),
    field:{temp:Array.from(E.modules.fields.get('temp')).reduce((a,b)=>a+b,0),chem:Array.from(E.modules.fields.get('chem')).reduce((a,b)=>a+b,0)}};
},{id,ticks,ventOn});
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  report.floraLoad=await load('living-kelp-cathedral',240);await capture('kelp-lineage-on');
  const flora=await page.evaluate(()=>{
    const E=XO.ENV,A=E.modules.livingArt,c=document.getElementById('world').getContext('2d');
    const hash=()=>{let h=2166136261;for(const a of [XO.world,XO.envSub,XO.envProt,XO.envRegion,XO.gene])for(const v of a)h=Math.imul(h^v,16777619);return h>>>0;};
    const before=hash(),on=c.getImageData(0,0,XO.W,XO.H).data;A.setOption('flora',false);for(let k=0;k<8;k++)XO.render();const off=c.getImageData(0,0,XO.W,XO.H).data;
    let blooms=0,changed=0,greenGain=0,totalDifference=0;
    for(let i=0;i<XO.N;i++){const s=E.substances[XO.envSub[i]];if(XO.world[i]!==XO.T.BLOOM||!s?.key.startsWith('living_'))continue;blooms++;let diff=0;for(let k=0;k<3;k++)diff+=Math.abs(on[i*4+k]-off[i*4+k]);if(diff>2)changed++;totalDifference+=diff;greenGain+=on[i*4+1]-off[i*4+1];}
    return {before,after:hash(),blooms,changed,greenGain,totalDifference};
  });
  check('Native bloom-lineage pixels retain authored living colour',flora,r=>r.before===r.after&&r.blooms>50&&r.changed>r.blooms*.5&&r.greenGain>0&&r.totalDifference>1000);
  await capture('kelp-lineage-off');
  const noVent=await load('living-vent-basin',600,false);await capture('vents-closed');
  const vent=await load('living-vent-basin',600,true);await capture('vents-open');
  check('Native open vents change real heat and chemical fields',{closed:noVent,open:vent},r=>r.open.field.temp>r.closed.field.temp+1&&r.open.field.chem>r.closed.field.chem+1&&r.open.vents.every(d=>d.region>0&&d.level>0));
  const plume=await page.evaluate(()=>{
    const E=XO.ENV,A=E.modules.livingArt,F=E.modules.fields,c=document.getElementById('world').getContext('2d');
    const fieldHash=()=>{let h=2166136261;for(const key of ['temp','chem','nutrient'])for(const v of F.get(key))h=Math.imul(h^(v*1e6|0),16777619);return h>>>0;};
    const before=fieldHash(),on=c.getImageData(0,0,XO.W,XO.H).data;A.setOption('plumes',false);for(let k=0;k<8;k++)XO.render();const off=c.getImageData(0,0,XO.W,XO.H).data;
    let changedWater=0,redGain=0,difference=0;for(let i=0;i<XO.N;i++){if(XO.world[i]!==XO.T.WATER)continue;let d=0;for(let k=0;k<3;k++)d+=Math.abs(on[i*4+k]-off[i*4+k]);if(d>1)changedWater++;difference+=d;redGain+=on[i*4]-off[i*4];}
    return {before,after:fieldHash(),changedWater,redGain,difference,art:A.snapshot()};
  });
  check('Thermal plume pixels derive from the actual changed field',plume,r=>r.before===r.after&&r.changedWater>50&&r.redGain>50&&r.difference>150);
  await capture('vents-plume-optics-off');
  await load('aquatic-critter-cove',60);
  const historical=await page.evaluate(()=>{
    const A=XO.ENV.modules.livingArt,c=document.getElementById('world').getContext('2d');
    // The predecessor optics amortises its light scan over several renders.
    // Complete that scan in both states before asking for pixel equivalence.
    A.setOption('enabled',false);for(let k=0;k<16;k++)XO.render();const off=c.getImageData(0,0,XO.W,XO.H).data;A.setOption('enabled',true);for(let k=0;k<16;k++)XO.render();const on=c.getImageData(0,0,XO.W,XO.H).data;
    let difference=0;for(let k=0;k<off.length;k++)difference+=Math.abs(on[k]-off[k]);return {difference,active:A.active(),art:A.snapshot(),reducedFlash:XO.ENV.features.reducedFlash,disco:XO.ENV.features.disco};
  });
  check('Living art is pixel-inactive in historical scenes',historical,r=>!r.active&&r.difference===0&&r.reducedFlash&&!r.disco);
  report.pass=errors.length===0;assert.equal(errors.length,0,'browser console errors');
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'art.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
