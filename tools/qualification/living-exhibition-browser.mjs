import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const file=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/exhibition')),engine=arg('--engine','chromium');
fs.mkdirSync(out,{recursive:true});
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'x.js'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const page=await browser.newPage({viewport:{width:1440,height:900}}),report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),checks:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.message));
const check=(name,pass,data)=>{report.checks.push({name,pass:!!pass,data});console.log((pass?'PASS ':'FAIL ')+name);};
try{
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;try{localStorage.clear();}catch{}});
  await page.goto(pathToFileURL(file).href);await page.waitForFunction(()=>globalThis.XO?.ENV.modules.exhibition);
  await page.evaluate(()=>{XO.paused=true;globalThis.__initialGrid=[XO.W,XO.H];globalThis.__initialAutoFit=XO.P.autoFit;globalThis.__initialDetail=XO.P.detailOn;globalThis.__initialRate=Player.autoRate;});
  await page.getByRole('button',{name:'EXHIBIT',exact:true}).click();
  const entry=await page.evaluate(()=>({s:XO.ENV.modules.exhibition.snapshot(),lab:getComputedStyle(document.getElementById('xu-lab')).display,detail:XO.P.detailOn,autofit:XO.P.autoFit,rate:Player.autoRate,enabled:document.body.classList.contains('xu-playing'),disco:XO.ENV.features.disco}));
  check('real Exhibit button enters safe clean mode',entry.s.active&&entry.lab==='none'&&entry.detail===0&&entry.autofit===0&&entry.rate===0&&!entry.enabled&&!entry.disco,entry);
  const hash=()=>page.evaluate(()=>({world:XO.ENV.hashWorld(),count:XO.crActors.length,flora:XO.ENV.modules.livingFlora.snapshot().growth,nutrient:XO.ENV.modules.fields.get('nutrient').reduce((a,b)=>a+b,0)}));
  const before=await hash(),box=await page.locator('#world').boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.6,{steps:8});await page.mouse.up();await page.mouse.click(box.x+box.width*.3,box.y+box.height*.4,{button:'right'});
  const after=await hash();check('casual click drag and context gestures leave material and residents intact',JSON.stringify(before)===JSON.stringify(after),{before,after});
  await page.evaluate(()=>XO.ENV.modules.exhibition.configure({hideSeconds:2}));await page.waitForFunction(()=>XO.ENV.modules.exhibition.snapshot().quiet&&getComputedStyle(document.getElementById('xo-exhibit-bar')).opacity==='0',null,{timeout:5000,polling:50});
  await page.screenshot({path:path.join(out,'exhibition-clean.png')});
  const hidden=await page.locator('#xo-exhibit-bar').evaluate(e=>({opacity:getComputedStyle(e).opacity,inert:e.inert}));check('controls hide and leave keyboard tab order',hidden.opacity==='0'&&hidden.inert,hidden);
  await page.mouse.move(box.x+box.width*.45,box.y+box.height*.45);await page.waitForFunction(()=>!XO.ENV.modules.exhibition.snapshot().quiet,null,{polling:50});
  check('pointer movement restores controls',await page.locator('#xo-exhibit-bar').evaluate(e=>!e.inert));
  const initialGrid=await page.evaluate(()=>[XO.W,XO.H]);await page.setViewportSize({width:820,height:620});await page.waitForTimeout(450);
  const resized=await page.evaluate(()=>({grid:[XO.W,XO.H],world:XO.ENV.hashWorld(),s:XO.ENV.modules.exhibition.snapshot()}));check('display resize preserves native grid and world',JSON.stringify(initialGrid)===JSON.stringify(resized.grid)&&resized.world===after.world,resized);
  await page.locator('#xo-exhibit-fullscreen').click();await page.waitForTimeout(100);const full=await page.evaluate(()=>!!document.fullscreenElement);check('fullscreen action is usable or reports browser refusal',full||(await page.locator('#xo-exhibit-status').textContent()).includes('declined'),{fullscreen:full});
  await page.locator('#xo-exhibit-bar summary').click();await page.locator('#xo-exhibit-lighting').check();
  const variation=await page.evaluate(()=>{const F=XO.ENV.modules.fields,base=F.light.intensity;XO.paused=false;for(let i=0;i<900;i++)XO.step();XO.paused=true;return {base,after:F.light.intensity,updates:XO.ENV.modules.exhibition.snapshot().lightingUpdates};});check('optional lighting changes the native light field slowly',variation.updates>=2&&variation.after<=variation.base&&variation.after>=variation.base*.88,variation);
  // Synthetic visibility event isolates pause-state preservation. Actual browser
  // freeze/resume is a separate witness below and is labelled separately.
  const visibility=await page.evaluate(()=>{const E=XO.ENV.modules.exhibition;XO.paused=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));const hidden=E.snapshot();Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));const shown=E.snapshot();delete document.hidden;return {hidden,shown};});check('visibility handler pauses and restores prior running state',visibility.hidden.paused&&!visibility.shown.paused&&visibility.shown.resumptions===1,visibility);
  await page.evaluate(()=>XO.paused=true);await page.locator('#xo-exhibit-rebuild').click();check('destructive rebuild has an explicit in-app recovery choice',await page.getByRole('button',{name:'Keep current habitat',exact:true}).isVisible());await page.getByRole('button',{name:'Keep current habitat',exact:true}).click();
  await page.locator('#xo-exhibit-lab').click();const exit=await page.evaluate(()=>({s:XO.ENV.modules.exhibition.snapshot(),lab:document.body.classList.contains('lab-open'),detail:XO.P.detailOn,autofit:XO.P.autoFit,rate:Player.autoRate,expected:[__initialDetail,__initialAutoFit,__initialRate]}));check('Lab exit restores ordinary controls and preferences',!exit.s.active&&exit.lab&&exit.detail===exit.expected[0]&&exit.autofit===exit.expected[1]&&exit.rate===exit.expected[2],exit);
  await page.getByRole('button',{name:'EXHIBIT',exact:true}).click();await page.keyboard.press('Escape');check('Escape returns to ordinary Player',await page.evaluate(()=>!XO.ENV.modules.exhibition.snapshot().active&&!document.body.classList.contains('lab-open')));
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'EXHIBIT',exact:true}).click();const narrow=await page.locator('#xo-exhibit-bar').boundingBox();check('exhibition controls fit narrow display',narrow.x>=0&&narrow.x+narrow.width<=391,narrow);await page.screenshot({path:path.join(out,'exhibition-controls-narrow.png')});
  if(engine==='chromium'&&process.platform==='linux'){
    // The visible headless shell did not actually suspend for CDP's frozen
    // request. Suspend only this harness-owned browser process tree instead.
    const server=await pw.chromium.launchServer({...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox']});
    const liveBrowser=await pw.chromium.connect(server.wsEndpoint()),live=await liveBrowser.newPage({viewport:{width:960,height:600}});
    let owned=[];
    try{
      await live.goto(pathToFileURL(file).href);await live.waitForFunction(()=>globalThis.XO?.ENV.modules.exhibition);await live.locator('#xu-exhibition').click();
      const a=await live.evaluate(()=>({tick:XO.ENV.tick,time:performance.now()}));
      const rows=execFileSync('ps',['-eo','pid=,ppid='],{encoding:'utf8'}).trim().split('\n').map(s=>s.trim().split(/\s+/).map(Number));
      const ids=new Set([server.process().pid]);for(let changed=true;changed;){changed=false;for(const [pid,ppid]of rows)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}
      owned=[...ids];for(const pid of owned)try{process.kill(pid,'SIGSTOP');}catch{}
      await new Promise(r=>setTimeout(r,1400));for(const pid of owned)try{process.kill(pid,'SIGCONT');}catch{}
      const b=await live.evaluate(()=>({tick:XO.ENV.tick,time:performance.now(),finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y+c.energy)),s:XO.ENV.modules.exhibition.snapshot()}));
      check('actual browser process suspension resumes without bulk catch-up',b.finite&&b.tick-a.tick<40&&b.time-a.time>=1200,{before:a,after:b,ownedProcesses:owned.length,scope:'SIGSTOP/SIGCONT of the harness-owned Chromium process tree; synthetic visibility is tested separately; no uninterrupted OS execution guarantee'});
    }finally{for(const pid of owned)try{process.kill(pid,'SIGCONT');}catch{}await liveBrowser.close();await server.close();}
  }
} catch(e){report.errors.push(e.stack||String(e));}finally{await browser.close();report.pass=report.errors.length===0&&report.checks.length>=12&&report.checks.every(x=>x.pass);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.pass,checks:report.checks.length,errors:report.errors}));}
if(!report.pass)process.exitCode=1;
