"""Real-browser arrival and catalogue qualification; Canvas path only.
Usage: python xenocean-src/arrivals-check.py [generated-html] [screenshot-directory]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, sys
html=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'xenocean-v3.html'
captures=Path(sys.argv[2]) if len(sys.argv)>2 else None
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_content(html.read_text(),wait_until='load');p.wait_for_function('!!window.XO?.ENV.modules.aquatic');checks=[]
 def check(v,n,**info):
  assert v,(n,info)
  checks.append({'test':n,**info});print('PASS',n,file=sys.stderr,flush=True)
 def ev(s):return p.evaluate(s)
 ev('()=>{XO.paused=true;Player.muse=false;Player.autoRate=0;XO.applyValues({autoFit:0,gridW:180,gridH:112,pbrOn:0,waterFX:0});XO.setup()}')
 h=ev('()=>XO.ENV.hashWorld()');p.locator('#xu-scenes').click()
 p.wait_for_function('document.querySelectorAll(".xo-scene-tile img").length===14&&[...document.querySelectorAll(".xo-scene-tile img")].every(i=>i.complete&&i.naturalWidth>0)')
 check(p.locator('.xo-scene-tile').count()==14,'all 14 built-in worlds have decoded inline thumbnails')
 check(ev('()=>XO.ENV.hashWorld()')==h and not ev('()=>document.body.classList.contains("lab-open")'),'picker opens from Play without changing world or mode')
 if captures:captures.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(captures/'scene-picker.png'))
 p.get_by_role('button',name='Load Spectral Reef',exact=True).click()
 check(ev('()=>XO.ENV.scene.id')=='aquatic-spectral-reef' and p.locator('#xu-scenes').get_attribute('aria-expanded')=='false','one click loads scene and closes picker')
 p.locator('#xu-scenes').click();check(p.get_by_role('button',name='Load Spectral Reef',exact=True).get_attribute('aria-current')=='true','current scene highlighted');p.keyboard.press('Escape');check(p.locator('#xu-scenes').get_attribute('aria-expanded')=='false','Escape closes picker')
 p.locator('#xu-lab').click();p.locator('[data-menu="scenes"]').click();p.get_by_role('button',name='Load Vortex Garden',exact=True).click()
 check(ev('()=>XO.ENV.scene.id')=='aquatic-vortex-garden' and ev('()=>document.body.classList.contains("lab-open")'),'one-click loading preserves Lab mode')
 p.locator('[data-menu="scenes"]').click();p.locator('#xo-scene-advanced summary').click();p.locator('#xo-scene-select').select_option('europa-abyss');p.locator('#xo-scene-seed').fill('424242');p.locator('#xo-scene-locks').select_option('override');p.locator('#xo-scene-controls').get_by_role('button',name='Load',exact=True).click()
 check(ev('()=>XO.ENV.scene.id')=='europa-abyss' and ev('()=>XO.ENV.seed')==424242,'advanced custom seed and locks remain available')
 p.locator('#xu-lab').click();p.set_viewport_size({'width':420,'height':720});p.locator('#xu-scenes').click()
 check(ev('()=>{let d=document.querySelector("#drop");return d.scrollWidth<=d.clientWidth+2}'),'narrow catalogue has no horizontal overflow')
 p.get_by_role('button',name='Load Lua Crustdust',exact=True).click();check(ev('()=>XO.ENV.scene.id')=='lua-crustdust','narrow viewport supports scrolling and one-click loading');p.set_viewport_size({'width':1280,'height':800})
 arrival=ev('''()=>{let rs=123456;Math.random=()=>{rs=(Math.imul(rs,1664525)+1013904223)>>>0;return rs/4294967296;};const E=XO.ENV,S=E.modules.scenes,A=E.modules.aquatic;const opts={silent:true,locks:'override',override:{autoFit:0,gridW:180,gridH:112,pbrOn:0,waterFX:0}};XO.paused=true;Player.muse=false;Player.autoRate=0;
 function load(id){XO.paused=true;const r=S.load(id,opts);if(!r.ok)throw Error(JSON.stringify(r));return r;}
 function step(n){XO.paused=false;for(let i=0;i<n;i++)XO.step();XO.paused=true;XO.render()}
 let aquatic=[];for(const s of S.list().filter(s=>s.id.startsWith('aquatic-'))){load(s.id);let before=A.positions();step(90);let after=A.positions();let displacements=before.map((a,i)=>a.entryDir&&after[i]?(after[i].x-a.x)*a.entryDir:null).filter(v=>v!==null).sort((a,b)=>a-b);aquatic.push({id:s.id,initial:before.length,after:after.length,entries:displacements.length,inward:displacements.filter(v=>v>0).length,median:displacements.length?displacements[Math.floor(displacements.length/2)]:null,entryRange:before.filter(a=>a.entryDir).reduce((m,a)=>Math.max(m,Math.min(a.x,XO.W-a.x)),0),invalid:A.stats().invalid});}
 let legacy=[];for(const id of ['europa-abyss','aquatic-spectral-reef','aquatic-submerged-facility']){load(id);XO.P.crCap=50;XO.P.crSpawn=1;XO.P.eraOn=0;let orig=new Set(XO.crActors);step(240);let newActors=XO.crActors.filter(c=>!orig.has(c));legacy.push({id,n:newActors.length,edge:newActors.filter(c=>c.arrival==='edge').length,local:newActors.filter(c=>c.arrival==='local').length});}
 // Controlled rendering witness: isolate the first genuinely admitted lateral actor at its birth pose.
 load('europa-abyss');XO.P.crCap=50;XO.P.crSpawn=1;XO.P.eraOn=0;let orig=new Set(XO.crActors),c=null;
 for(let i=0;i<240&&!c;i++){step(1);c=XO.crActors.find(a=>!orig.has(a)&&a.arrival==='edge');}
 if(!c)throw Error('no legacy lateral actor');const others=XO.crActors.slice();let count=0;const unsub=E.on('render',()=>{count=XO.sceneArt?.reduce((n,v)=>n+(v===21),0)||0},6);let pixels=[];
 XO.crActors.splice(0,XO.crActors.length,c);const age=c.age;try{for(let n=0;n<=4;n++){c.age=c.arrivalDuration*n/4;XO.render();pixels.push(count);}}finally{c.age=age;XO.crActors.splice(0,XO.crActors.length,...others);unsub();}
 load('aquatic-vortex-garden');let newborn=0;for(let i=0;i<48;i++){step(50);newborn+=A.positions().filter(a=>a.entryDir===0&&a.entryAge<.9).length;}const stats=A.stats();return {aquatic,legacy,pixels,newborn,stats};}''')
 open_worlds=[x for x in arrival['aquatic'] if x['id']!='aquatic-submerged-facility'];entries=sum(x['entries'] for x in open_worlds);inward=sum(x['inward'] for x in open_worlds)
 check(all(x['entries']>0 and x['median']>0 and x['initial']==x['after'] and x['invalid']==0 for x in open_worlds),'aquatic edge cohorts travel inward without invalid positions',entries=entries,inward=inward)
 check(next(x for x in arrival['aquatic'] if x['id']=='aquatic-submerged-facility')['entries']==0,'sealed chambers do not recruit through outer walls')
 check(all(x['n']>0 and x['edge']>x['local'] for x in arrival['legacy'][:2]),'ambient legacy recruitment prefers lateral entry',results=arrival['legacy'][:2])
 check(arrival['legacy'][2]['edge']==0 and arrival['legacy'][2]['local']>0,'sealed legacy recruitment uses local emergence',result=arrival['legacy'][2])
 check(arrival['pixels'][0]==0 and arrival['pixels'][-1]>0 and any(v>0 for v in arrival['pixels'][1:-1]),'actual sprite pixels emerge progressively from boundary',pixels=arrival['pixels'])
 check(arrival['newborn']>0 and arrival['stats']['births']>0 and arrival['stats']['invalid']==0 and abs(arrival['stats']['balance'])<1e-7,'newborns reveal locally while reserve accounting remains bounded',newborn_witnesses=arrival['newborn'],births=arrival['stats']['births'])
 check(not errors,'no browser or console errors',errors=errors)
 print(json.dumps({'checks':checks,'count':len(checks),'arrival':arrival,'browser':'Chromium','origin':'set_content','webgl2':ev("()=>!!document.createElement('canvas').getContext('webgl2')")},indent=2));b.close()
