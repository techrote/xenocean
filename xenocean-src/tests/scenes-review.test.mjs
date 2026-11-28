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
 assert.deepEqual(errors,[]);console.log('Browser regression PASS');
} finally {await browser?.close();rmSync(dir,{recursive:true,force:true});}
