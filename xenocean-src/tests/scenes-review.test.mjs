// Chromium or Firefox regression. Requires Playwright as in smoke.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const dir=mkdtempSync(path.join(tmpdir(),'xo-review-'));
const out=path.join(dir,'xenocean.html');
const req=createRequire(path.join(process.env.XO_PLAYWRIGHT||'C:/temp/xo-tools','x.js'));
const pw=req('playwright');
let browser;
try {
 execFileSync(process.execPath,[path.join(here,'../build.mjs'),'--out',out],{stdio:'inherit'});
 browser=await (process.argv.includes('--firefox')?pw.firefox:pw.chromium).launch();
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(out).href);
 await page.waitForFunction(()=>!!globalThis.XO);
 const result=await page.evaluate(()=>{XO.paused=true;const E=XO.ENV,S=E.modules.scenes,list=S.list();if(list.length<2)throw Error('catalogue incomplete');const first=S.load(list[0].id,{seed:123,locks:'override',silent:true});if(!first.ok)throw Error(JSON.stringify(first));const before={hash:E.hashWorld(),seed:E.seed,tick:E.tick,W:XO.W,H:XO.H};const off=E.on('sceneBuild',()=>{throw Error('injected review failure')},10000);let failed;try{failed=S.load(list[1].id,{seed:456,locks:'override',checkpoint:false,silent:true});}finally{off();}return {before,after:{hash:E.hashWorld(),seed:E.seed,tick:E.tick,W:XO.W,H:XO.H},failed,ui:!!document.querySelector('#envScenesHost select')};});
 assert.equal(result.failed.ok,false);assert.equal(result.failed.restoredCore,true);assert.deepEqual(result.after,result.before);assert.equal(result.ui,true);
 const capabilities=await page.evaluate(()=>{
   const E=XO.ENV,S=E.modules.scenes,raw=JSON.parse(S.exportScene('aquatic-critter-cove'));
   raw.id='user-capability-witness';raw.env={light:{mode:'side',dir:[1,.2],color:[140,220,190],intensity:.7},
     optics:{attenuation:.12,haze:{color:[30,70,90],density:.15,top:.1,bottom:.8,bands:0,drift:0},
       palette:{deep:[8,27,40],haze:[30,70,90],shaft:[150,200,180],particle:[180,230,210]},
       exposure:1.2,inscatter:.08,shafts:.2,bloom:.3,emptyAtt:.2,waterAtt:.8,particles:['marine','mineral'],fromFields:true},
     flow:'physical',flowParams:{gain:.3,iters:7,follow:12},circulation:[{x:.4,y:.5,r:.2,strength:.3,period:12}],
     living:{enabled:true,social:false,sensing:true,wakes:false,wakeBudget:0,sedimentBudget:0},
     devices:[{id:'cap-pump',type:'pump',x:.25,y:.65,to:{x:.75,y:.25},rate:10},{id:'cap-valve',type:'valve',x:.5,y:.5,cycle:{period:12,duty:.3,phase:.2}}]};
   const imported=S.importScene(raw,{save:false});if(!imported.ok)throw Error(JSON.stringify(imported));
   const roundtrip=JSON.parse(S.exportScene(imported.id));
   const loaded=S.load(imported.id,{silent:true,locks:'override',override:{autoFit:0,gridW:192,gridH:120,pbrOn:0,crOn:0}});
   if(!loaded.ok)throw Error(JSON.stringify(loaded));XO.paused=true;XO.render();
   const opt=E.modules.optics.config(),pump=E.modules.devices.get('cap-pump'),valve=E.modules.devices.get('cap-valve');
   return {roundtrip:roundtrip.env,opt:{deep:opt.deep,exposure:opt.exposure,haze:opt.haze,kinds:opt.kinds,waterAtt:opt.waterAtt},
     field:{physical:E.modules.fields.physical,flow:E.modules.fields.flow},pumpTo:pump?.to,cycle:valve?.cycle,
     living:{organisms:E.modules.organisms.snapshot(),physics:E.modules.livingPhysics.snapshot()}};
 });
 assert.deepEqual(capabilities.opt.deep,[8,27,40]);assert.equal(capabilities.opt.exposure,1.2);
 assert.equal(capabilities.opt.haze.bands,0);assert.equal(capabilities.opt.haze.drift,0);assert.equal(capabilities.opt.kinds.length,2);
 assert.equal(capabilities.opt.waterAtt,.8);assert.equal(capabilities.field.physical,true);assert.equal(capabilities.field.flow.iters,7);assert.equal(capabilities.field.flow.follow,12);
 assert.equal(capabilities.field.flow.circulation.length,1);assert.deepEqual(capabilities.pumpTo,{x:.75,y:.25});
 assert.deepEqual(capabilities.cycle,{period:12,duty:.3,phase:.2});assert.equal(capabilities.roundtrip.living.wakeBudget,0);
 assert.equal(capabilities.living.physics.settings.wakes,false);assert.equal(capabilities.living.physics.settings.maxWrites,0);
 assert.deepEqual(errors,[]);console.log('Browser rollback and structured environmental capability regression PASS');
} finally {await browser?.close();rmSync(dir,{recursive:true,force:true});}
