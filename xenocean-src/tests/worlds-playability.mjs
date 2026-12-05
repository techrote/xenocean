import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const [engine='chromium',mode='fallback']=process.argv.slice(2);
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const application=path.resolve(process.env.XO_APPLICATION||'xenocean-v3.html'),out=path.resolve(process.env.XO_EVIDENCE||'ci-evidence');
fs.mkdirSync(out,{recursive:true});
const browser=await pw[engine].launch(mode==='webgl'&&engine==='chromium'?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1000,height:760},deviceScaleFactor:1});
const evidence={engine,mode,cases:[],errors:[]};
page.on('pageerror',e=>evidence.errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')evidence.errors.push(m.text());});
try{
 await page.addInitScript(mode=>{
  window.requestAnimationFrame=()=>0;
  let seed=0x23563789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  if(mode==='fallback'){const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(this.id==='waterOverlay'&&type==='webgl2')return null;return get.call(this,type,...args);};}
 },mode);
 await page.goto(pathToFileURL(application).href);
 await page.waitForFunction(()=>window.XO&&XO.N>0,undefined,{timeout:30000});
 const defaults=await page.evaluate(()=>({scene:XO.ENV.scene?.id,brush:XO.P.brush,nullField:Player.nullField,equipped:Player.equipped,ripples:XO.P.waterRipples}));
 assert.deepEqual(defaults,{scene:'trappist1e-terminator',brush:6,nullField:true,equipped:null,ripples:0});evidence.cases.push({name:'new default scene and direct tool',...defaults});
 await page.goto(pathToFileURL(application).href+'?scene=factory');
 await page.waitForFunction(()=>window.XO&&XO.N>0,undefined,{timeout:30000});
 await page.evaluate(()=>{XO.paused=true;XO.applyValues({autoFit:0,gridW:192,gridH:128,waterFX:1,waterQuality:1,pbrOn:0,crCap:30});XO.setup();XO.render();});
 const initial=await page.evaluate(()=>({modules:Object.keys(XO.ENV.modules),scenes:XO.ENV.modules.scenes.list().map(s=>s.id),scene:XO.ENV.scene,waterVisible:!document.querySelector('#waterOverlay').hidden}));
 assert.equal(initial.scene,null);assert.deepEqual([...initial.scenes].sort(),["enceladus-vents","europa-abyss","titan-kraken","trappist1e-terminator","lhs1140b-eyeball","toi270d-continuum","lua-facility","lua-crustdust","aquatic-luminous-abyss","aquatic-spectral-reef","aquatic-tidal-estuary","aquatic-plankton-weather","aquatic-submerged-facility","aquatic-vortex-garden","aquatic-critter-cove"].sort());
 for(const m of ['fields','devices','ecology','eras','fluids','dry','optics','scenes'])assert.ok(initial.modules.includes(m),m);
 assert.equal(initial.waterVisible,mode==='webgl');evidence.cases.push({name:'legacy boot',...initial});
 // Exercise actual registered spectacle definitions through a witness API.
 // The live PlayerAPI getter and ENV checkbox control the same policy.
 const disco=await page.evaluate(()=>{
   const E=XO.ENV, toggle=document.getElementById('xo-env-disco'),reduced=document.getElementById('xo-env-reducedFlash');
   const initial={disco:E.features.disco,checked:toggle.checked,reduced:E.features.reducedFlash,reducedChecked:reduced.checked,flashy:E.features.flashy,realism:E.features.realism,mecha:E.features.mecha};
   function run(id){
     const calls={theme:0,pixel:0,wave:0,to:0,end:0,plant:0};
     const a={get discoEnabled(){return PlayerAPI.discoEnabled;},W:XO.W,H:XO.H,rand:()=>0,ground:()=>XO.H-1,genes:{curve:[0],classic:[0]},species:[],
       plasmaTheme:()=>calls.theme++,pixelTheme:()=>calls.pixel++,plasmaWave:()=>{calls.wave++;return {to:()=>calls.to++,end:()=>calls.end++};},
       plant:()=>calls.plant++,glow(){},critter(){},water(){},toast(){}};
     const d=SHOWCASE_EVENTS.find(e=>e.id===id),ev={x:12,y:12,power:.8,vibe:{energy:.8,weird:.8},path:[{x:12,y:12}],t:0,s:{}};
     d.start(ev,a);for(let i=1;i<d.duration*4;i++){ev.t=i*.25;d.tick?.(ev,a);}d.end?.(ev,a);return calls;
   }
   const ids=['glitch-bloom','colourway-sweep','constellation-finale'],off=ids.map(run);
   toggle.checked=true;toggle.dispatchEvent(new Event('change'));const on=ids.map(run),enabled=PlayerAPI.discoEnabled;
   E.setFeature('disco',false);
   return {initial,off,on,enabled,restored:!toggle.checked&&!PlayerAPI.discoEnabled};
 });
 assert.deepEqual(disco.initial,{disco:false,checked:false,reduced:true,reducedChecked:true,flashy:true,realism:true,mecha:true});
 assert.ok(disco.off.every(x=>x.theme===0&&x.pixel===0&&x.wave===0&&x.to===0));
 assert.ok(disco.off[0].plant>0&&disco.off[2].plant>0,'spectacle ecology remains active');
 assert.ok(disco.on[0].wave===1&&disco.on[0].to>0&&disco.on[0].pixel>0);
 assert.ok(disco.on[1].theme>0&&disco.on[1].pixel>0&&disco.on[2].theme>0&&disco.on[2].pixel>0);
 assert.ok(disco.enabled&&disco.restored);
 evidence.cases.push({name:'disco palette cycling opt-in and reduced-flash defaults',...disco});
 await page.keyboard.press('l');await page.locator('[data-menu="presets"]').click();
 const before=await page.evaluate(()=>XO.ENV.hashWorld());
 await page.locator('#presetSel').selectOption('builtin:moonlit-sanctuary');
 await page.locator('#presetLoad').click();assert.equal(await page.evaluate(()=>XO.ENV.hashWorld()),before);
 await page.locator('[data-menu="scenes"]').click();await page.locator('#xo-scene-advanced summary').click();await page.locator('#xo-scene-select').selectOption('enceladus-vents');await page.locator('#xo-scene-seed').fill('12345');
 await page.locator('#xo-scene-locks').selectOption('override');await page.locator('#xo-scene-controls').getByRole('button',{name:'Load',exact:true}).click();
 const wet=await page.evaluate(()=>{
  const E=XO.ENV;XO.setParam('waterFX',1);XO.setParam('waterQuality',1);XO.setParam('pbrOn',0);
  const ids=E.modules.devices.list().map(d=>d.id);
  const p=[];for(let i=0;i<XO.N;i++)if(XO.envProt[i])p.push([i,XO.world[i],XO.envSub[i]]);
  const before=E.tick;XO.paused=false;for(let i=0;i<240;i++)XO.step();XO.paused=true;XO.render();
  return{scene:E.scene?.id,ticks:E.tick-before,devices:ids,protectedCount:p.length,changed:p.filter(([i,t,s])=>!XO.envProt[i]||XO.world[i]!==t||XO.envSub[i]!==s).length,waterVisible:!document.querySelector('#waterOverlay').hidden,diag:E.diag()};
 });
 assert.equal(wet.scene,'enceladus-vents');assert.equal(wet.ticks,240);assert.ok(wet.devices.length);assert.ok(wet.protectedCount>0);assert.equal(wet.changed,0);assert.equal(wet.waterVisible,mode==='webgl');
 evidence.cases.push({name:'preset to wet scene, devices and progression',...wet});await page.screenshot({path:path.join(out,engine+'-'+mode+'-wet.png')});
 const dry=await page.evaluate(()=>{
  const E=XO.ENV,r=E.modules.scenes.load('lua-crustdust',{seed:12345,locks:'override',silent:true});
  if(!r.ok)return {load:r};
  XO.setParam('waterFX',1);XO.setParam('waterQuality',1);XO.paused=false;
  let maxWater=0;for(let i=0;i<240;i++){XO.step();if(i%10===0)maxWater=Math.max(maxWater,E.census()[XO.T.WATER]);}
  XO.paused=true;XO.render();
  return {load:r,maxWater,waterVisible:!document.querySelector('#waterOverlay').hidden,setting:XO.P.waterFX,diag:E.diag(),dry:E.modules.dry.diag()};
 });
 assert.equal(dry.load.ok,true,JSON.stringify(dry.load));assert.equal(dry.maxWater,0);assert.equal(dry.waterVisible,false);assert.equal(dry.setting,1);
 evidence.cases.push({name:'dry world rendering policy and progression',...dry});await page.screenshot({path:path.join(out,engine+'-'+mode+'-dry.png')});
 const rebuilt=await page.evaluate(()=>{const r=XO.setup();XO.render();return {ok:r?.ok,scene:XO.ENV.scene?.id,tick:XO.ENV.tick,water:XO.ENV.census()[XO.T.WATER]};});
 assert.equal(rebuilt.ok,true);assert.equal(rebuilt.scene,'lua-crustdust');assert.equal(rebuilt.tick,0);assert.equal(rebuilt.water,0);
 evidence.cases.push({name:'authored scene rebuild, not legacy exit',...rebuilt});
 const legacy=await page.evaluate(()=>{XO.ENV.legacySetup();XO.render();return{scene:XO.ENV.scene,waterVisible:!document.querySelector('#waterOverlay').hidden,devices:XO.ENV.modules.devices.list().length,fields:XO.ENV.modules.fields.active,disco:XO.ENV.features.disco,reduced:XO.ENV.features.reducedFlash,grid:[XO.W,XO.H]};});
 assert.equal(legacy.scene,null);assert.equal(legacy.disco,false);assert.equal(legacy.reduced,true);assert.equal(legacy.devices,0);assert.equal(legacy.fields,false);assert.equal(legacy.waterVisible,mode==='webgl');evidence.cases.push({name:'return to legacy',...legacy});
 // Actual user interaction: open the gallery from Play without changing the world,
 // decode all fourteen inline captures, and load the selected default seed with one click.
 await page.keyboard.press('l');
 const galleryHash=await page.evaluate(()=>XO.ENV.hashWorld());
 await page.locator('#xu-scenes').click();
 await page.waitForFunction(()=>document.querySelectorAll('.xo-scene-tile img').length===15&&[...document.querySelectorAll('.xo-scene-tile img')].every(i=>i.complete&&i.naturalWidth>0));
 assert.equal(await page.evaluate(()=>XO.ENV.hashWorld()),galleryHash);
 await page.screenshot({path:path.join(out,engine+'-'+mode+'-catalogue.png')});
 assert.equal(await page.getByRole('button',{name:'Load Critter Cove',exact:true}).count(),1);
 await page.getByRole('button',{name:'Load Spectral Reef',exact:true}).click();
 const arrival=await page.evaluate(()=>{
  const E=XO.ENV,A=E.modules.aquatic,before=A.positions();
  const id=E.scene?.id,seed=E.seed;
  Player.muse=false;Player.autoRate=0;XO.paused=false;
  for(let i=0;i<90;i++)XO.step();XO.paused=true;XO.render();
  const after=A.positions(),d=before.map((a,i)=>a.entryDir&&after[i]?(after[i].x-a.x)*a.entryDir:null).filter(v=>v!==null).sort((a,b)=>a-b);
  return {id,seed,expectedSeed:E.modules.scenes.get(id)?.seed,entries:d.length,median:d[Math.floor(d.length/2)],before:before.length,after:after.length,invalid:A.stats().invalid,menu:document.querySelector('#xu-scenes').getAttribute('aria-expanded')};
 });
 assert.equal(arrival.id,'aquatic-spectral-reef');assert.equal(arrival.seed,arrival.expectedSeed);assert.equal(arrival.menu,'false');assert.ok(arrival.entries>0&&arrival.median>0);assert.equal(arrival.before,arrival.after);assert.equal(arrival.invalid,0);
 evidence.cases.push({name:'one-click gallery and lateral aquatic arrival',...arrival});
 // Exercise direct placement through the actual menu and canvas pointer route.
 const reef=await page.evaluate(()=>{
  const E=XO.ENV,S=E.modules.scenes,ids=['seahorse','starfish','angelfish','bugeyedgoldfish'];
  const def=S.get('aquatic-spectral-reef'),weights=ids.map(id=>def.spawn.critters[id]);
  const profiles=ids.map(id=>E.speciesProfiles.get(id));
  E.legacySetup();XO.paused=true;XO.applyValues({crOn:1,crCap:24,crSpawn:0,crDrain:0,crDrink:0,eraOn:0,gravityMode:0});
  XO.crActors.length=0;XO.world.fill(XO.T.EMPTY);
  const floor=XO.H-8;for(let y=floor;y<XO.H;y++)XO.world.fill(XO.T.ROCK,y*XO.W,(y+1)*XO.W);
  XO.render();return {weights,profiles:profiles.map(p=>({dry:p.dry,needsLiquid:p.needsLiquid})),floor,W:XO.W,H:XO.H,ids};
 });
 assert.ok(reef.weights.every(w=>w>0));assert.ok(reef.profiles.every(p=>!p.dry&&p.needsLiquid));
 // The gallery was opened from Play; L returns to the Lab menu.
 await page.keyboard.press('l');
 const envButton=page.locator('[data-menu="env"]');
 await envButton.click();
 assert.deepEqual(await page.locator('#xo-reef-critter option').evaluateAll(o=>o.map(x=>x.value)),["seahorse","starfish","angelfish","bugeyedgoldfish","pufferfish","clownloach","clownfish","microcrab","catfish","ratfish","mossballfish","skunkclown","threebandanemonefish","guppy","nanoshark","decactopus"]);
 for(const [n,id] of reef.ids.entries()){
   if(n)await envButton.click();
   await page.locator('#xo-reef-critter').selectOption(id);
   await page.locator('#xo-reef-place').click();
   assert.equal(await page.locator('#xo-reef-place').getAttribute('aria-pressed'),'true');
   const box=await page.locator('#world').boundingBox();
   const x=Math.floor(reef.W*(.22+n*.18)),y=id==='starfish'?reef.floor-7:Math.floor(reef.H*.35);
   await page.mouse.click(box.x+(x+.5)*box.width/reef.W,box.y+(y+.5)*box.height/reef.H);
   assert.equal(await page.locator('#xo-reef-place').getAttribute('aria-pressed'),'false');
   assert.equal(await page.evaluate(id=>XO.crActors.filter(c=>c.s.id===id).length,id),1,id+' placed by real click');
 }
 const critters=await page.evaluate(()=>{
   const before=XO.crActors.map(c=>({id:c.s.id,x:c.x,y:c.y}));XO.paused=false;
   for(let i=0;i<90;i++)XO.step();XO.paused=true;XO.render();
   return {before,after:XO.crActors.map(c=>({id:c.s.id,x:c.x,y:c.y}))};
 });
 assert.equal(critters.after.length,4);assert.ok(critters.after.every(c=>Number.isFinite(c.x+c.y)));
 await page.screenshot({path:path.join(out,engine+'-'+mode+'-reef-critters.png')});
 evidence.cases.push({name:'four reef companion placements and motion',...critters});
 // Check real scene admission at three grids, not just scene declaration or staging.
 const cove=await page.evaluate(ids=>{
   const S=XO.ENV.modules.scenes,A=XO.ENV.modules.aquatic,rows=[];
   for(const [w,h] of [[184,112],[256,160],[384,240]]){
     XO.paused=true;const r=S.load('aquatic-critter-cove',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:w,gridH:h}});
     const initial=XO.crActors.map(c=>c.s.id).sort(),admission=S.last()?.actors||[];
     const policy={hunt:XO.P.crHunt,era:XO.P.eraOn,cap:XO.P.crCap,theme:XO.P.pixelTheme,rim:XO.P.crRimLight,edge:XO.P.surfaceEdge};
     const modes=new Set(),reactions=new Set();
     XO.paused=false;for(let k=0;k<360;k++){XO.step();if(k%6===0)for(const c of XO.crActors){if(c.reefMode)modes.add(c.reefMode);if(c.reefReaction)reactions.add(c.reefReaction);}}XO.paused=true;XO.render();
     const after=XO.crActors.filter(c=>!c.dead&&!c.fade).map(c=>c.s.id);
     rows.push({w,h,actual:[XO.W,XO.H],ok:r.ok,initial,admission,policy,after,modes:[...modes],reactions:[...reactions],valid:XO.crActors.every(c=>Number.isFinite(c.x+c.y)&&c.x>=0&&c.x<XO.W&&c.y>=0&&c.y<XO.H),aquatic:A.stats().active});
   }return rows;
 },["seahorse","starfish","angelfish","bugeyedgoldfish","pufferfish","clownloach","clownfish","microcrab","catfish","ratfish","mossballfish","skunkclown","threebandanemonefish","guppy","nanoshark","decactopus"]);
 evidence.cases.push({name:'Critter Cove all sixteen live species across three grids',rows:cove});
 for(const r of cove){
   assert.equal(r.ok,true);assert.deepEqual(r.actual,[r.w,r.h]);assert.deepEqual([...new Set(r.initial)].sort(),["seahorse","starfish","angelfish","bugeyedgoldfish","pufferfish","clownloach","clownfish","microcrab","catfish","ratfish","mossballfish","skunkclown","threebandanemonefish","guppy","nanoshark","decactopus"].sort());
   assert.equal(r.initial.length,23);
   assert.equal(r.admission.length,23);assert.ok(r.admission.every(a=>a.ok));
   assert.ok(r.modes.length>=6,'thematic modes exercised');assert.ok(r.reactions.includes('shoal'),'live companion affinity');
   assert.ok(r.valid&&r.aquatic&&r.policy.hunt===0&&r.policy.era===0&&r.policy.theme===0&&r.policy.rim===.42&&r.policy.edge===.12);
   assert.ok(["seahorse","starfish","angelfish","bugeyedgoldfish","pufferfish","clownloach","clownfish","microcrab","catfish","ratfish","mossballfish","skunkclown","threebandanemonefish","guppy","nanoshark","decactopus"].every(id=>r.after.includes(id))&&r.after.length<=r.policy.cap);
 }
 await page.screenshot({path:path.join(out,engine+'-'+mode+'-critter-cove.png')});

 assert.deepEqual(evidence.errors,[]);evidence.pass=true;
}catch(e){evidence.pass=false;evidence.failure=String(e.stack||e);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,engine+'-'+mode+'-worlds.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence,null,2));await browser.close();}
