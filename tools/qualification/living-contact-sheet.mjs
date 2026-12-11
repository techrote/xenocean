// A browser-rendered review sheet of genuine runtime screenshots. The input
// pixels are unchanged; labels and arrangement belong only to this review file.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const input=path.resolve(arg('--captures','ci-evidence/living-gallery')),label=arg('--label','Checkpoint design review');
const report=JSON.parse(fs.readFileSync(path.join(input,'gallery.json'),'utf8'));
if(!report.pass||report.rows.length!==8)throw Error('A passing eight-habitat capture receipt is required');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cards=report.rows.map(r=>`<figure><figcaption>${escape(r.name)}<small>${r.actors} residents · ${r.flora?.colonies?.filter(c=>c.cells>0).length||0} native colonies</small></figcaption><img src="${escape(r.id)}.png" alt="${escape(r.name)} actual runtime screenshot"></figure>`).join('');
const html=`<!doctype html><meta charset="utf-8"><title>Living Worlds runtime review</title><style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#07121a;color:#d7e6de;font:15px system-ui,sans-serif;width:1600px}header{height:44px;display:flex;align-items:baseline;justify-content:space-between}h1{font-size:23px;font-weight:550;margin:0}header p{margin:0;color:#91aaa8;font-size:13px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}figure,.note{margin:0;border:1px solid #30453f;background:#0a1a22;height:310px;overflow:hidden}figcaption{height:28px;padding:5px 10px;font-size:14px;font-weight:600;display:flex;justify-content:space-between;gap:8px}small{font-size:11px;font-weight:400;color:#93aaa4}img{display:block;width:100%;height:280px;object-fit:contain;image-rendering:auto}.note{padding:24px;line-height:1.55;color:#b2c8bf}.note h2{font-size:20px;font-weight:550;color:#d7e6de;margin:0 0 18px}.note code{font-size:12px;overflow-wrap:anywhere}.note p{margin:12px 0}</style><header><h1>Living Worlds v6 · Native habitat review</h1><p>${report.grid.join(' × ')} native cells · ${report.ticks.toLocaleString()} simulation ticks · seed ${report.seed}</p></header><main class="grid">${cards}<aside class="note"><h2>${escape(label)}</h2><p>Eight unretouched screenshots from separate fresh standalone runtimes. Native material, organisms and flora remain the source of every habitat image.</p><p>Software Chromium ${escape(report.version)}. This sheet does not establish physical GPU acceptance.</p><p>Standalone SHA-256<br><code>${escape(report.htmlSha256)}</code></p><p>Detailed evidence: gallery.json</p></aside></main>`;
const file=path.join(input,'contact-sheet.html');fs.writeFileSync(file,html);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox']});
try{const page=await browser.newPage({viewport:{width:1600,height:1040},deviceScaleFactor:1});await page.goto(pathToFileURL(file).href);await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth));await page.screenshot({path:path.join(input,'contact-sheet.png'),fullPage:true});}
finally{await browser.close();}
console.log(JSON.stringify({image:path.join(input,'contact-sheet.png'),sourceHtmlSha256:report.htmlSha256,habitats:report.rows.length}));
