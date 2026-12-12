// Build gallery thumbnails only from recorded, actual standalone runtime captures.
// Requires the same Playwright package as the capture harness. Normal product builds
// use the committed output and need only Node; no browser or image library is needed.
// node tools/qualification/embed-living-previews.mjs --captures path/to/living-scenes
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {LIVING_SCENES} from '../../xenocean-src/tests/catalogue.mjs';
const args=process.argv.slice(2),arg=(key,def)=>{const i=args.indexOf(key);return i<0?def:args[i+1];};
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const input=path.resolve(arg('--captures','ci-evidence/living-scenes'));
const output=path.resolve(arg('--out',path.join(root,'xenocean-src/env/living-previews.js')));
const reportPath=path.join(input,fs.existsSync(path.join(input,'gallery.json'))?'gallery.json':'scenes.json');
const report=JSON.parse(fs.readFileSync(reportPath,'utf8'));
assert.equal(report.pass,true,'captures must come from a passing runtime qualification');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw.chromium.launch({executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox']});
const page=await browser.newPage();
const images={},captures=[];
try{
  for(const id of LIVING_SCENES){
    assert.ok(report.rows.some(r=>r.id===id&&r.pass),'missing passing world: '+id);
    const bytes=fs.readFileSync(path.join(input,id+'.png'));
    const original='data:image/png;base64,'+bytes.toString('base64');
    images[id]=await page.evaluate(async src=>{
      const image=new Image();image.src=src;await image.decode();
      const c=document.createElement('canvas');c.width=200;c.height=125;
      const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/webp',.9);
    },original);
    captures.push({id,pngSha256:createHash('sha256').update(bytes).digest('hex')});
  }
}finally{await browser.close();}
const metadata={kind:'actual-runtime-captures',engine:report.engine,version:report.version,
  capturedHtmlSha256:report.htmlSha256,capturedSourceDigest:report.boot.product?.sourceDigest,
  grid:report.grid,ticks:report.ticks,thumbnail:[200,125],format:'WebP',quality:.9,renderer:report.boot.renderer,
  ...(report.captureNotes?{captureNotes:report.captureNotes}:{}),captures};
const source='// Generated from actual standalone runtime PNGs by tools/qualification/embed-living-previews.mjs.\n'+
  '// Regenerate after visual changes; these are engine captures, not conceptual artwork.\n'+
  'const captured='+JSON.stringify(images,null,2)+';\n'+
  "ENV.register('scenePreviews',Object.freeze({...ENV.modules.scenePreviews,...captured}));\n"+
  "ENV.register('livingPreviews',Object.freeze("+JSON.stringify(metadata,null,2)+'));\n';
fs.writeFileSync(output,source);
console.log(JSON.stringify({output,bytes:Buffer.byteLength(source),...metadata}));
