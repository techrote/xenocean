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
 const result=await page.evaluate(()=>{XO.paused=true;const E=XO.ENV;const n=document.getElementById('xo-env-realism');if(!n)throw Error('ENV card missing');const old=E.features.realism;n.checked=!old;n.dispatchEvent(new Event('change'));const wired=E.features.realism===!old;E.setFeature('realism',old);return {wired,sync:n.checked===old,count:document.querySelectorAll('#xo-env-controls').length,diagnostics:!!document.getElementById('xo-env-diagnostics')};});
 assert.equal(result.wired,true);assert.equal(result.sync,true);assert.equal(result.count,1);assert.equal(result.diagnostics,true);

 assert.deepEqual(errors,[]); console.log('Browser regression PASS');
} finally {await browser?.close();rmSync(dir,{recursive:true,force:true});}
