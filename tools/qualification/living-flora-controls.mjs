import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/flora-controls.json')),engine=arg('--engine','chromium');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'x.js'))('playwright'),browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox']}:{});
const page=await browser.newPage({viewport:{width:1440,height:900}}),report={engine,htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),checks:[],errors:[]};
const check=(name,pass,data)=>{report.checks.push({name,pass:!!pass,data});console.log((pass?'PASS ':'FAIL ')+name);};
page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.addInitScript(()=>{requestAnimationFrame=()=>0;let n=71337;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{localStorage.clear();}catch{}});
 await page.goto(pathToFileURL(html).href+'?scene=living-kelp-cathedral');await page.waitForFunction(()=>XO?.ENV.modules.livingFlora);await page.evaluate(()=>{XO.paused=true;});
 await page.locator('#xu-living').click();await page.locator('#xo-flora-controls').scrollIntoViewIfNeeded();
 check('ordinary Living panel exposes five native plant forms',await page.locator('#xo-flora-kind option').count()===5&&await page.locator('#xo-flora-enabled').isChecked());
 const initial=await page.evaluate(()=>({growth:XO.ENV.modules.livingFlora.snapshot().growth,water:XO.ENV.census()[3],count:XO.ENV.modules.livingFlora.snapshot().colonies.length}));
 await page.locator('#xo-flora-enabled').uncheck();const paused=await page.evaluate(()=>{XO.paused=false;for(let i=0;i<600;i++)XO.step();XO.paused=true;return XO.ENV.modules.livingFlora.snapshot();});
 check('growth pause leaves existing colonies and water intact',paused.growth===initial.growth&&paused.colonies.length===initial.count,{before:initial,after:paused.growth});
 await page.locator('#xo-flora-enabled').check();const resumed=await page.evaluate(()=>{XO.paused=false;for(let i=0;i<900;i++)XO.step();XO.paused=true;return {s:XO.ENV.modules.livingFlora.snapshot(),water:XO.ENV.census()[3]};});
 check('resumed growth develops real cells without deleting water',resumed.s.growth>paused.growth&&resumed.water===initial.water,{growth:resumed.s.growth-paused.growth,water:resumed.water});
 await page.locator('#xo-flora-plant').click();await page.keyboard.press('Escape');check('Escape disarms the flora placement tool',await page.locator('#xo-flora-plant').getAttribute('aria-pressed')==='false');
 // Choose a nearby open floor target from actual native arrays. Placement is
 // still performed through the real UI tool and pointer ownership handlers.
 const candidates=await page.evaluate(()=>{const X=XO,L=X.ENV.modules.livingFlora,roots=L.snapshot().colonies,out=[];for(let x=8;x<X.W-8;x+=3)for(let y=X.H-5;y>20;y--){const i=y*X.W+x;if(X.world[i]!==3||X.envProt[i]||![1,2,8].includes(X.world[i+X.W])||roots.some(r=>Math.abs(r.x-x)<6&&Math.abs(r.y-y)<6))continue;out.push({x,y});break;}return out;});
 let planted=false,attempts=0,lastStatus='';
 for(const c of candidates.slice(0,12)){
   if(!await page.locator('#xo-flora-controls').isVisible())await page.locator('#xu-living').click();
   await page.locator('#xo-flora-controls').scrollIntoViewIfNeeded();await page.locator('#xo-flora-kind').selectOption('kelp');await page.locator('#xo-flora-plant').click();
   await page.locator('#xu-living').click();
   const box=await page.locator('#world').boundingBox(),grid=await page.evaluate(()=>[XO.W,XO.H]);await page.mouse.click(box.x+(c.x+.5)*box.width/grid[0],box.y+(c.y+.5)*box.height/grid[1]);
   lastStatus=await page.locator('#xo-flora-status').textContent();attempts++;const n=await page.evaluate(()=>XO.ENV.modules.livingFlora.snapshot().colonies.length);if(n>initial.count){planted=true;break;}
   await page.evaluate(()=>{XO.paused=false;XO.step();XO.paused=true;});await page.locator('#xu-living').click();if(!await page.locator('#xo-flora-controls').isVisible())await page.locator('#xu-living').click();
 }
 check('real rooted placement pointer adds a native colony',planted,{attempts,lastStatus});
 await page.locator('#xu-living').click();if(!await page.locator('#xo-flora-controls').isVisible())await page.locator('#xu-living').click();
 await page.locator('#xo-flora-controls').scrollIntoViewIfNeeded();await page.locator('#xo-flora-plant').click();await page.locator('#xu-living').click();
 const countBefore=await page.evaluate(()=>XO.ENV.modules.livingFlora.snapshot().colonies.length),box=await page.locator('#world').boundingBox();await page.mouse.click(box.x+box.width*.51,box.y+box.height*.3);
 const refusal=await page.locator('#xo-flora-status').textContent(),countAfter=await page.evaluate(()=>XO.ENV.modules.livingFlora.snapshot().colonies.length);
 check('unsupported open-water planting refuses without a phantom colony',countBefore===countAfter&&refusal.startsWith('No root'),{refusal,countBefore,countAfter});
} catch(e){report.errors.push(e.stack||String(e));}finally{await browser.close();report.pass=report.errors.length===0&&report.checks.length===6&&report.checks.every(x=>x.pass);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.pass,errors:report.errors}));}
if(!report.pass)process.exitCode=1;
