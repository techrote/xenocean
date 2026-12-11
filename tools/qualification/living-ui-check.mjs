// Exercise real controls and pointer ownership in the generated standalone.
// No test substitutes for the actual material grid or native creature engine.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html'));
const out=path.resolve(arg('--out','ci-evidence/living-ui'));
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
const errors=[],checks=[],report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),checks,errors};
page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=71237;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
const check=(name,actual,test)=>{assert.ok(test(actual),name+': '+JSON.stringify(actual));checks.push({name,actual,pass:true});console.log(JSON.stringify({name,pass:true}));};
const state=()=>page.evaluate(()=>{
  const E=XO.ENV,O=E.modules.organisms,F=E.modules.livingPhysics,inputs={};
  for(const key of ['enabled','social','sensing','resources','lifecycle','physicsEnabled','wakes','sediment','resourceTransport']){
    const n=document.getElementById('xo-living-'+key);inputs[key]={checked:n.checked,disabled:n.disabled};
  }
  return {scene:E.scene.id,organisms:O.isActive(),physics:F.isActive(),config:{...O.config},settings:{...F.settings},inputs};
});
const load=async id=>{
  const result=await page.evaluate(id=>{const r=XO.ENV.modules.scenes.load(id,{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:384,gridH:240,pbrOn:0}});XO.paused=true;XO.render();return r;},id);
  assert.ok(result.ok,'scene loads '+id);
};
const open=async()=>{
  if(!await page.evaluate(()=>document.body.classList.contains('xo-env-open')))await page.locator('#xu-living').click();
  await page.locator('#xo-living-controls').waitFor({state:'visible'});
};
const clickToggle=async key=>{await open();await page.locator('#xo-living-'+key).click();};
const step=async n=>page.evaluate(n=>{XO.paused=false;for(let k=0;k<n;k++)XO.step();XO.paused=true;XO.render();return XO.ENV.modules.livingPhysics.snapshot();},n);
const hash=()=>page.evaluate(()=>{let h=2166136261;for(const a of [XO.world,XO.envSub,XO.envProt,XO.envRegion])for(const v of a)h=Math.imul(h^v,16777619);return h>>>0;});
const worldClick=async point=>{const b=await page.locator('#world').boundingBox(),size=await page.evaluate(()=>[XO.W,XO.H]);await page.mouse.click(b.x+(point.x+.5)/size[0]*b.width,b.y+(point.y+.5)/size[1]*b.height);};
try{
  await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
  await load('living-kelp-cathedral');
  check('Authored defaults are reflected immediately after scene load',await state(),s=>s.organisms&&s.physics&&s.inputs.enabled.checked&&s.inputs.physicsEnabled.checked&&s.inputs.social.checked&&s.inputs.wakes.checked&&!s.inputs.lifecycle.checked);
  await open();await page.screenshot({path:path.join(out,'living-controls-desktop.png')});
  await clickToggle('social');
  check('Social toggle changes intelligence without changing physics',await state(),s=>!s.config.social&&s.physics&&s.settings.wakes);
  await clickToggle('enabled');
  check('Intelligence is independent from physical coupling',await state(),s=>!s.organisms&&s.physics&&!s.inputs.enabled.checked&&!s.inputs.social.checked&&s.inputs.social.disabled&&s.inputs.wakes.checked);
  const prior=await page.evaluate(()=>XO.ENV.modules.livingPhysics.snapshot().liquidWrites),after=await step(24);
  check('Actual liquid impulses continue with intelligence disabled',{prior,after:after.liquidWrites},r=>r.after>r.prior);
  await clickToggle('enabled');await clickToggle('physicsEnabled');
  check('Disabling physical coupling retains intelligence',await state(),s=>s.organisms&&!s.physics&&s.inputs.enabled.checked&&!s.inputs.wakes.checked&&s.inputs.wakes.disabled);
  const disabledBefore=await page.evaluate(()=>XO.ENV.modules.livingPhysics.snapshot().liquidWrites),disabledAfter=await step(24);
  check('Physical master disables real wake writes',{before:disabledBefore,after:disabledAfter.liquidWrites},r=>r.before===r.after);
  await load('aquatic-critter-cove');
  check('Historical scene immediately clears effective Living switches',await state(),s=>!s.organisms&&!s.physics&&!s.inputs.enabled.checked&&!s.inputs.physicsEnabled.checked&&!s.inputs.wakes.checked&&s.inputs.wakes.disabled&&!s.inputs.social.checked&&s.inputs.social.disabled);
  await clickToggle('enabled');
  check('Historical intelligence opt-in does not force physics on',await state(),s=>s.organisms&&!s.physics&&s.inputs.enabled.checked&&!s.inputs.physicsEnabled.checked);
  await clickToggle('physicsEnabled');
  check('Historical coupling has an explicit independent opt-in',await state(),s=>s.organisms&&s.physics&&s.inputs.wakes.checked);
  await clickToggle('wakes');
  check('Wake transport visibly requires the wake mechanism',await state(),s=>!s.settings.wakes&&!s.inputs.resourceTransport.checked&&s.inputs.resourceTransport.disabled&&s.inputs.sediment.disabled===false);
  await load('living-kelp-cathedral');await step(2);
  check('Scene reload restores defaults without opening the menu',await state(),s=>s.organisms&&s.physics&&s.config.social&&s.settings.wakes&&s.inputs.social.checked&&s.inputs.resourceTransport.checked);
  await clickToggle('lifecycle');
  check('Lifecycle control changes the actual managed lifecycle option',await state(),s=>s.config.lifecycle&&s.inputs.lifecycle.checked);
  await clickToggle('lifecycle');
  await open();await page.locator('#xo-living-inspect').click();
  const target=await page.evaluate(()=>{const c=XO.crActors.find(c=>c.living?.id!=null&&c.x>XO.W*.3&&c.x<XO.W*.7);return {x:c.x,y:c.y,id:c.living.id,name:c.s.name};});
  const initialHash=await hash();await worldClick(target);
  const inspection=await page.evaluate(()=>({selection:XO.ENV.modules.livingUI.selection(),text:document.getElementById('xo-living-inspector').textContent}));
  check('Inspect click selects the actual organism without changing materials',{initialHash,afterHash:await hash(),target,inspection},r=>r.initialHash===r.afterHash&&r.inspection.selection.id===r.target.id&&r.inspection.text.includes(r.target.name)&&r.inspection.text.includes('local velocity'));
  await open();await page.screenshot({path:path.join(out,'living-organism-inspector.png')});
  await page.locator('#xo-living-introduce').click();
  const protectedPoint=await page.evaluate(()=>{for(let y=XO.H-3;y>XO.H*.8;y--)for(let x=XO.W*.4|0;x<XO.W*.6;x++)if(XO.envProt[x+y*XO.W])return {x,y};throw Error('No protected test point');});
  const beforeIntroduction=await page.evaluate(()=>XO.crActors.length),beforeIntroductionHash=await hash();await worldClick(protectedPoint);
  check('Protected introduction is visibly refused',{beforeIntroduction,afterIntroduction:await page.evaluate(()=>XO.crActors.length),beforeIntroductionHash,afterHash:await hash(),status:await page.locator('#xo-living-status').textContent()},r=>r.beforeIntroduction===r.afterIntroduction&&r.beforeIntroductionHash===r.afterHash&&/refused/i.test(r.status));
  await open();await page.locator('#xo-living-feed').click();
  const point={x:190,y:100},nutrient=()=>page.evaluate(()=>Array.from(XO.ENV.modules.fields.get('nutrient')).reduce((a,b)=>a+b,0));
  const nutrientBefore=await nutrient();await worldClick(point);const nutrientAfter=await nutrient();
  check('Feed intervention changes the actual nutrient field',{before:nutrientBefore,after:nutrientAfter},r=>r.after>r.before);
  await open();await page.locator('#xo-living-current').click();
  const emittersBefore=await page.evaluate(()=>XO.ENV.modules.fields.emitters().length);await worldClick(point);
  check('Current intervention registers live regional emitters',{before:emittersBefore,after:await page.evaluate(()=>XO.ENV.modules.fields.emitters().length)},r=>r.after>r.before);
  await load('living-subglacial-reservoir');
  check('Scene transition clears organism and habitat observation',await page.evaluate(()=>XO.ENV.modules.livingUI.selection()),s=>s.id===null&&s.probe===null);
  const overlayInk=()=>page.evaluate(()=>{const c=XO.ENV.overlay.canvas,a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n;});
  await load('living-colonial-gardens');await step(60);const freshInk=await overlayInk();
  await page.locator('#world').screenshot({path:path.join(out,'gardens-fresh.png')});
  await load('living-regolith-colony');await step(60);const dryInk=await overlayInk();
  await load('living-colonial-gardens');await step(60);const transitionInk=await overlayInk();
  await page.locator('#world').screenshot({path:path.join(out,'gardens-after-dry.png')});
  check('Dry graph drawings are cleared in the actual wet-scene overlay',{freshInk,dryInk,transitionInk},r=>r.freshInk===0&&r.dryInk>0&&r.transitionInk===0);
  await open();
  check('Player Living view preserves a visible portion of the world',await page.evaluate(()=>({focused:document.body.classList.contains('xo-living-focus'),width:document.getElementById('drop').getBoundingClientRect().width,viewport:innerWidth})),r=>r.focused&&r.width<r.viewport*.5);
  await page.locator('#xo-living-all-controls').click();
  check('Full environment controls remain directly accessible',await page.evaluate(()=>({focused:document.body.classList.contains('xo-living-focus'),visible:[...document.getElementById('envHost').children].filter(n=>getComputedStyle(n).display!=='none').length})),r=>!r.focused&&r.visible>1);
  await page.locator('#xu-living').click();
  await page.setViewportSize({width:360,height:780});await open();
  const bounds=await page.evaluate(()=>{const card=document.getElementById('xo-living-controls').getBoundingClientRect(),drop=document.getElementById('drop').getBoundingClientRect();return {card:[card.left,card.right],drop:[drop.left,drop.right,drop.top,drop.bottom],viewport:innerWidth,bodyWidth:document.documentElement.scrollWidth};});
  check('Living controls remain inside the narrow viewport',bounds,r=>r.card[0]>=0&&r.card[1]<=r.viewport+1&&r.drop[0]>=0&&r.drop[1]<=r.viewport+1&&r.bodyWidth<=r.viewport+1);
  await page.screenshot({path:path.join(out,'living-controls-narrow.png')});
  await page.keyboard.press('Escape');
  check('Escape closes the panel and restores keyboard focus',await page.evaluate(()=>({open:document.body.classList.contains('xo-env-open'),focus:document.activeElement.id})),r=>!r.open&&r.focus==='xu-living');
  report.pass=errors.length===0;assert.equal(errors.length,0,'browser console errors');
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.writeFileSync(path.join(out,'ui.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
