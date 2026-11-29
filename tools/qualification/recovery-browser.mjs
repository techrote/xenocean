import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const [engine='chromium',mode='webgl']=process.argv.slice(2);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const out=path.resolve('ci-evidence');fs.mkdirSync(out,{recursive:true});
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
  wrap('drawArrays',function(){
   s.draws++;
   if(!s.capture)return;
   const pixel=new Uint8Array(4),samples=[];
   const w=this.drawingBufferWidth,h=this.drawingBufferHeight;
   for(const [x,y] of [[.1,.1],[.5,.5],[.9,.9],[.2,.7],[.7,.2]]){
    this.readPixels(Math.floor(w*x),Math.floor(h*y),1,1,this.RGBA,this.UNSIGNED_BYTE,pixel);samples.push(Array.from(pixel));
   }
   const ext=this.getExtension('WEBGL_debug_renderer_info');
   s.frames.push({quality:s.quality,ripples:s.ripples,source:s.source,w,h,samples,error:this.getError(),renderer:ext?this.getParameter(ext.UNMASKED_RENDERER_WEBGL):this.getParameter(this.RENDERER)});
   s.capture=false;
  });
 },mode);
 await page.goto(pathToFileURL(path.resolve('xenocean.html')).href);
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
 }else{
  await page.waitForFunction(()=>window.__water.draws>0&&!document.querySelector('#waterOverlay').hidden,undefined,{timeout:60000});
  async function capture(q,pbr=0){
   const index=await page.evaluate(({q,pbr})=>{const s=window.__water;PlayerAPI.param('waterQuality',q);PlayerAPI.param('pbrOn',pbr);s.capture=true;return s.frames.length;},{q,pbr});
   await page.waitForFunction(i=>window.__water.frames.length>i,index,{timeout:60000});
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
