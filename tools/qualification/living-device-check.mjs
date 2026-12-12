// Native machinery and material-accounting witnesses in the real standalone.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-devices'));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
const errors=[],checks=[],report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),checks,errors};
page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=71237;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
const check=(name,actual,predicate)=>{assert.ok(predicate(actual),name+': '+JSON.stringify(actual));checks.push({name,actual,pass:true});console.log(JSON.stringify({name,pass:true}));};
const load=async(w=384,h=240)=>page.evaluate(({w,h})=>{
  const E=XO.ENV,r=E.modules.scenes.load('living-research-station',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:w,gridH:h,pbrOn:0}});
  if(!r.ok)throw Error(r.error);XO.paused=true;XO.render();const d=E.modules.devices.get('station-transfer-gate');
  return {w,h,gate:d.cells.length,present:d.present,stock:d.stock,actors:XO.crActors.filter(c=>!c.dead&&!c.fade).length,water:E.census()[XO.T.WATER],warnings:r.warnings};
},{w,h});
const step=async n=>page.evaluate(n=>{XO.paused=false;for(let k=0;k<n;k++)XO.step();XO.paused=true;XO.render();},n);
const open=async()=>{if(!await page.evaluate(()=>document.body.classList.contains('xo-env-open')))await page.locator('#xu-living').click();};
const devices=()=>page.evaluate(()=>{
  const E=XO.ENV,D=E.modules.devices,g=D.get('station-transfer-gate');
  return {water:E.census()[XO.T.WATER],pumps:D.list().filter(d=>d.type==='pump').map(d=>({id:d.id,on:d.on,moved:d.moved,state:d.state})),gate:{on:g.on,present:g.present,stock:g.stock,total:g.cells.length,state:g.state},light:E.modules.fields.at('light',XO.W*.24,XO.H*.44)};
});
const connected=()=>page.evaluate(()=>{
  const g=XO.ENV.modules.devices.get('station-transfer-gate'),x0=Math.round(XO.W*.44),x1=Math.round(XO.W*.56),y0=Math.round(g.y*(XO.H-1)),height=Math.round(g.len*XO.H),start=x0+(y0+(height>>1))*XO.W;
  const seen=new Uint8Array(XO.N),queue=[start];seen[start]=1;
  for(let q=0;q<queue.length;q++){const i=queue[q],x=i%XO.W,y=(i-x)/XO.W;if(x>=x1)return true;
    for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<x0||xx>x1||yy<y0||yy>=y0+height)continue;const j=xx+yy*XO.W;if(seen[j]||XO.envProt[j]||XO.world[j]!==XO.T.EMPTY&&XO.world[j]!==XO.T.WATER)continue;seen[j]=1;queue.push(j);}
  }return false;
});
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  for(const [w,h]of [[192,120],[384,240],[512,320]])check('Complete real gate and inhabitants at '+w+'×'+h,await load(w,h),r=>r.gate===Math.round(h*.12)&&r.present===r.gate&&r.stock===0&&r.actors>=12&&r.water>0);
  await load();const before=await devices();check('Closed gate blocks the actual transfer passage',await connected(),r=>r===false);
  const protectedCells=await page.evaluate(()=>{const gate=new Set(XO.ENV.modules.devices.get('station-transfer-gate').cells),a=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i]&&!gate.has(i))a.push([i,XO.world[i],XO.envSub[i]]);return a;});
  await step(600);const running=await devices();
  check('Pumps lift actual existing water into empty returns',{before,running},r=>r.running.pumps.every(p=>p.moved>=130)&&r.before.water===r.running.water);
  await open();await page.locator('#xo-living-device-pump-1').click();const paused=await devices();await step(120);const stopped=await devices();
  check('Owner pump switch independently stops real transfer',{paused,stopped},r=>r.stopped.pumps[0].moved===r.paused.pumps[0].moved&&r.stopped.pumps[1].moved>r.paused.pumps[1].moved&&r.stopped.water===r.paused.water);
  await open();const lightBefore=await devices();await page.locator('#xo-living-device-lamp-3').click();await step(120);const lightOff=await devices();
  check('Owner lamp switch changes the actual local light field',{before:lightBefore.light,after:lightOff.light},r=>r.after<r.before);
  await open();await page.locator('#xo-living-device-station-transfer-gate').click();await step(180);const opened=await devices();
  check('Opening retracts conserved gate material and joins the chambers',{opened,connected:await connected(),beforeWater:before.water},r=>r.opened.gate.present===0&&r.opened.gate.stock===r.opened.gate.total&&r.connected&&r.opened.water===r.beforeWater);
  await page.keyboard.press('Escape');await page.waitForTimeout(60);await page.locator('#world').screenshot({path:path.join(out,'station-open-gate.png')});
  await open();await page.locator('#xo-living-device-station-transfer-gate').click();await step(120);const closedAttempt=await devices();
  check('Closing never deletes intervening water and retains gate stock',{closedAttempt,water:before.water},r=>r.closedAttempt.water===r.water&&r.closedAttempt.gate.present+r.closedAttempt.gate.stock===r.closedAttempt.gate.total);
  const protection=await page.evaluate(a=>a.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length,protectedCells);
  check('Machinery preserves the protected outer architecture',protection,n=>n===0);
  // Controlled two-cell gate fixture: native placement, native actor and native
  // gate tick. Explicit test clearing happens before the conservation baseline.
  const guard=await page.evaluate(()=>{
    const E=XO.ENV,D=E.modules.devices,x=Math.round(XO.W*.25),y=Math.round(XO.H*.52);
    PlayerAPI.erase(x,y,2);const g=D.place('sluice',{id:'living-actor-guard',x:x/(XO.W-1),y:y/(XO.H-1),len:2/XO.H,orient:'v',travel:.05,sub:'living_gate'});
    D.toggle(g.id,false);for(let n=0;n<4;n++)D.types.sluice.tick(g,.1);
    const count=XO.crActors.length,admitted=PlayerAPI.critter(x,y,'guppy'),actor=XO.crActors[count];if(!admitted||!actor)throw Error('Native fixture actor refused');
    actor.arrival=null;const hash=E.hashWorld(),stock=g.stock,water=E.census()[XO.T.WATER];D.toggle(g.id,true);D.types.sluice.tick(g,.1);
    const occupied={state:g.state,stock:g.stock,present:g.present,hash:E.hashWorld(),water:E.census()[XO.T.WATER]};
    actor.x=x+24;D.types.sluice.tick(g,.1);const released={state:g.state,stock:g.stock,present:g.present,water:E.census()[XO.T.WATER]};
    D.remove(g.id);return {admitted,hash,stock,water,occupied,released};
  });
  check('A closing native gate waits for the real organism footprint',guard,r=>r.admitted&&r.occupied.hash===r.hash&&r.occupied.stock===r.stock&&r.occupied.present===0&&/organism/.test(r.occupied.state)&&r.occupied.water===r.water&&r.released.present===1&&r.released.stock===r.stock-1&&r.released.water===r.water);
  await page.evaluate(()=>XO.ENV.modules.scenes.load('living-kelp-cathedral',{seed:71237,locks:'override',silent:true}));
  check('Scene transition removes machinery controls and native gate state',await page.evaluate(()=>({devices:XO.ENV.modules.devices.list().length,hidden:document.getElementById('xo-living-machinery').hidden})),r=>r.devices===0&&r.hidden);
  report.pass=errors.length===0;assert.equal(errors.length,0,'browser console errors');
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'devices.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
