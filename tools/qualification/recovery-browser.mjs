import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const [engine='chromium',mode='webgl']=process.argv.slice(2);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const application=path.resolve(process.env.XO_APPLICATION||'xenocean.html');
const out=path.resolve(process.env.XO_EVIDENCE||'ci-evidence');fs.mkdirSync(out,{recursive:true});
const options=mode==='webgl'&&engine==='chromium'?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{};
const browser=await pw[engine].launch(options);
const page=await browser.newPage({viewport:{width:640,height:480},deviceScaleFactor:1});
const evidence={engine,mode,frames:[],errors:[],warnings:[],cases:[]};
page.on('pageerror',e=>evidence.errors.push(e.message));
page.on('console',m=>{if(['error','warning'].includes(m.type()))evidence.warnings.push(m.text());});
try{
 await page.addInitScript(mode=>{
  window.__water={draws:0,quality:null,ripples:0,maxRipples:0,source:null,frames:[],capture:false};
  const ctx=HTMLCanvasElement.prototype.getContext;
  if(mode==='fallback'){
   HTMLCanvasElement.prototype.getContext=function(type,...args){
    if(this.id==='waterOverlay'&&type==='webgl2')return null;
    return ctx.call(this,type,...args);
   };return;
  }
  const proto=WebGL2RenderingContext.prototype,s=window.__water,locs=new WeakMap();
  const wrap=(key,fn)=>{const old=proto[key];proto[key]=function(...args){const r=old.apply(this,args);if(this.canvas.id==='waterOverlay')fn.call(this,args,r);return r;};};
  wrap('getUniformLocation',([,name],loc)=>{if(loc)locs.set(loc,name);});
  wrap('uniform1i',([loc,val])=>{const name=locs.get(loc);if(name==='uQuality')s.quality=val;if(name==='uRippleCount'){s.ripples=val;s.maxRipples=Math.max(s.maxRipples,val);}});
  for(const name of ['texImage2D','texSubImage2D'])wrap(name,args=>{const last=args.at(-1);if(last instanceof HTMLCanvasElement)s.source=last.id;});
  // The application owns the error check; the probe observes its return
  // instead of draining the WebGL error queue before the fallback sees it.
  wrap('getError',function(_args,error){if(s.pendingFrame){s.pendingFrame.error=error;s.pendingFrame=null;}});
  wrap('drawArrays',function(){
   s.draws++;
   if(!s.capture)return;
   const pixel=new Uint8Array(4),samples=[];
   const w=this.drawingBufferWidth,h=this.drawingBufferHeight;
   for(const [x,y] of [[.1,.1],[.5,.5],[.9,.9],[.2,.7],[.7,.2]]){
    this.readPixels(Math.floor(w*x),Math.floor(h*y),1,1,this.RGBA,this.UNSIGNED_BYTE,pixel);samples.push(Array.from(pixel));
   }
   const ext=this.getExtension('WEBGL_debug_renderer_info');
   s.pendingFrame={quality:s.quality,ripples:s.ripples,source:s.source,w,h,samples,error:null,renderer:ext?this.getParameter(ext.UNMASKED_RENDERER_WEBGL):this.getParameter(this.RENDERER)};s.frames.push(s.pendingFrame);
   s.capture=false;
  });
 },mode);
 await page.goto(pathToFileURL(application).href+'?scene=factory');
 await page.waitForFunction(()=>window.PlayerAPI&&PlayerAPI.W>0&&+document.querySelector('#treeCount').textContent>0,undefined,{timeout:60000});
 await page.evaluate(()=>{PlayerAPI.param('speed',0);PlayerAPI.param('renderFps',12);});
 evidence.cases.push('boot');
 if(mode==='fallback'){
  await page.waitForFunction(()=>document.querySelector('#waterOverlay').hidden&&window.PlayerAPI.W>0);
  assert.equal(await page.locator('#world').isVisible(),true);
  await page.keyboard.press('l');await page.locator('[data-menu="presets"]').click();
  await page.locator('#presetSel').selectOption({index:1});await page.locator('#presetLoad').click();
  await page.locator('[data-menu="lab"]').click();await page.locator('#pause').click();
  assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'true');
  await page.locator('#pause').click();assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'false');
  evidence.cases.push('explicit WebGL2 denial fallback','preset load','pause/resume');
  // Test-only exposure of closure state in an isolated copy. No production hooks.
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xo-review-'));
  const probe=await browser.newPage({viewport:{width:900,height:650}});
  probe.on('pageerror',e=>evidence.errors.push(e.message));
  try{
   const marker='requestAnimationFrame(loop);\n})();',html=fs.readFileSync(application,'utf8').replace(/\r\n/g,'\n');
   assert.equal(html.split(marker).length,2);
   const exposed='window.__review={P,DEF,crActors,crTypes,crMakeActor,crTick,applyValues,applyGrid,setup,step,get world(){return world},get W(){return W},get H(){return H},get frame(){return frame}};\n';
   const fixture=path.join(dir,'probe.html');fs.writeFileSync(fixture,html.replace(marker,exposed+marker));
   await probe.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=0x12345678;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const ctx=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){if(this.id==='waterOverlay'&&type==='webgl2')return null;return ctx.call(this,type,...args);};
   });
   await probe.goto(pathToFileURL(fixture).href);
   await probe.waitForFunction(()=>window.__review&&window.PlayerAPI);
   evidence.review=await probe.evaluate(()=>{
    const R=window.__review,api=PlayerAPI,check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const active=()=>[...document.querySelectorAll('.fpsBtn')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>+b.dataset.fps);
    const cap=(v,expected)=>{check(R.P.renderFps===v,'model cap');check(JSON.stringify(active())===JSON.stringify(expected),'accessible cap '+v);check([...document.querySelectorAll('.fpsBtn')].every(b=>b.classList.contains('active')===(b.getAttribute('aria-pressed')==='true')),'visual cap');};
    api.param('renderFps',120);cap(120,[120]);R.applyValues({renderFps:60});cap(60,[60]);
    R.applyValues({renderFps:75});cap(75,[]);
    document.querySelector('[aria-label="Reset Simulation group to defaults"]').click();cap(R.DEF.renderFps,[R.DEF.renderFps]);
    api.param('renderFps',120);document.querySelector('#resetAll').click();cap(R.DEF.renderFps,[R.DEF.renderFps]);
    const tests=[],stage=document.querySelector('#stage');
    for(const radial of [0,1])for(const auto of [0,1]){
     api.param('autoFit',0);api.param('gridW',128);api.param('gridH',96);api.param('gravityMode',radial);
     R.setup();R.world.fill(0);
     const big=R.crTypes.find(s=>s.id==='trenchleviathan'),small=R.crTypes.find(s=>s.id==='pixelfry');
     const a=R.crMakeActor(big,64,40,0,1),c=R.crMakeActor(small,64,40,0,1);R.crActors.push(a,c);
     R.world[68+24*128]=8;
     if(auto){api.param('targetCells',4096);stage.style.width='90px';stage.style.height='460px';stage.style.flex='none';api.param('autoFit',1);}else api.param('gridW',32);
     check(R.W<big.w,'shrink grid '+R.W);check(a.dead&&!R.crActors.includes(a),'oversized actor retirement');
     check(R.crActors.includes(c)&&!c.dead,'small actor retained');
     check(c.x>=small.ox&&c.x<=R.W-1-small.right&&c.y>=small.oy&&c.y<=R.H-1-small.bottom,'valid anchor');
     const x=68+Math.trunc((R.W-128)/2),y=24+(radial?Math.trunc((R.H-96)/2):R.H-96);
     check(R.world[x+y*R.W]===8,'overlap terrain preserved');
     tests.push({radial,auto,grid:[R.W,R.H],remaining:R.crActors.length,terrain:true});
     stage.style.width='';stage.style.height='';stage.style.flex='';
    }
    api.param('autoFit',0);api.param('gridW',128);api.param('gridH',96);api.param('gravityMode',0);
    api.param('crSpawn',1);api.param('crCap',20);api.param('eraOn',0);api.param('crDrain',0);api.param('crDrink',0);api.param('waterFX',0);
    R.setup();const before=R.frame;for(let i=0;i<240;i++)R.step();
    check(R.frame===before+240,'step count');check(R.crActors.length>0&&R.crActors.length<=20,'bounded spawn');
    check(R.crActors.every(c=>Number.isFinite(c.x)&&Number.isFinite(c.y)),'finite position');
    return {fpsSync:true,tests,frames:R.frame,population:R.crActors.length};
   });
   evidence.cases.push('bulk render cap and resets','manual/autofit planar/radial retirement and terrain','240 live simulation steps');
  }finally{await probe.close();fs.rmSync(dir,{recursive:true,force:true});}
 }else{
  await page.waitForFunction(()=>window.__water.draws>0&&!document.querySelector('#waterOverlay').hidden,undefined,{timeout:60000});
  async function capture(q,pbr=0){
   const index=await page.evaluate(({q,pbr})=>{const s=window.__water;PlayerAPI.param('waterQuality',q);PlayerAPI.param('pbrOn',pbr);s.capture=true;return s.frames.length;},{q,pbr});
   await page.waitForFunction(i=>window.__water.frames.length>i&&window.__water.frames[i].error!==null,index,{timeout:60000});
   const f=await page.evaluate(i=>window.__water.frames[i],index);
   evidence.frames.push(f);assert.equal(f.quality,q);assert.equal(f.error,0);assert.ok(f.w>0&&f.h>0);assert.ok(f.samples.some(p=>p[3]>0&&p.slice(0,3).some(v=>v>0)),'empty framebuffer');
   assert.equal(f.source,pbr?'pbrWorld':'world');assert.equal(await page.locator('#waterOverlay').isVisible(),true);
   return f;
  }
  for(let q=0;q<=4;q++){await capture(q);evidence.cases.push('draw and pixels quality '+q);}
  await capture(2,1);evidence.cases.push('PBR source');
  await page.evaluate(()=>{PlayerAPI.param('pbrOn',0);PlayerAPI.param('waterFX',0);});
  await page.waitForFunction(()=>document.querySelector('#waterOverlay').hidden);
  await page.evaluate(()=>PlayerAPI.param('waterFX',1));await capture(2);
  evidence.cases.push('toggle');
  await page.setViewportSize({width:800,height:540});const resized=await capture(2);
  assert.equal(resized.w,800);assert.equal(resized.h,540);evidence.cases.push('resize');
  // Actual DOM pointer event, observed by the application's capture listener.
  await page.evaluate(()=>{PlayerAPI.param('waterRipples',1);window.__water.maxRipples=0;});
  const rect=await page.locator('#world').boundingBox();assert.ok(rect);
  await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.waitForFunction(()=>window.__water.maxRipples>0,undefined,{timeout:15000});
  evidence.cases.push('ripple');
  await page.evaluate(()=>{const c=document.querySelector('#waterOverlay');window.__loss=c.getContext('webgl2').getExtension('WEBGL_lose_context');if(!window.__loss)throw Error('WEBGL_lose_context unavailable');window.__loss.loseContext();});
  await page.waitForFunction(()=>document.querySelector('#waterOverlay').hidden,undefined,{timeout:15000});
  await page.evaluate(()=>window.__loss.restoreContext());
  await page.waitForFunction(()=>!document.querySelector('#waterOverlay').hidden,undefined,{timeout:60000});
  await capture(2);evidence.cases.push('context loss/restore');
  assert.ok(!evidence.warnings.some(w=>w.includes('Water overlay disabled')),'unexpected overlay disable');
 }
 assert.deepEqual(evidence.errors,[]);evidence.pass=true;
}catch(e){evidence.pass=false;evidence.failure=String(e.stack||e);process.exitCode=1;}
finally{
 try{await page.screenshot({path:path.join(out,engine+'-'+mode+'.png'),timeout:10000});}catch(e){evidence.screenshotError=String(e);}
 fs.writeFileSync(path.join(out,engine+'-'+mode+'.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(JSON.stringify(evidence,null,2));await browser.close();
}
