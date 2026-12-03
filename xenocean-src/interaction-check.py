"""Actual browser pointer and UI qualification, using the generated HTML bytes.
No file-origin or physical GPU claim. Run after node xenocean-src/build.mjs.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, sys
html=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'xenocean-v3.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
 page.set_default_timeout(4000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));checks=[]
 page.set_content(html.read_text(),wait_until='load',timeout=30000);page.wait_for_function('!!window.XO?.ENV.modules.aquatic')
 def ev(js): return page.evaluate(js)
 def check(ok,name,**details):
  assert ok,(name,details,ev("()=>document.getElementById('xo-action-status')?.textContent"))
  checks.append(dict(test=name,**details));print("PASS",name,file=sys.stderr,flush=True)
 def stats():return ev('()=>XO.ENV.modules.aquatic.stats()')
 def status():return page.locator('#xo-action-status').text_content()
 def load(scene):
  r=page.evaluate('id=>{XO.paused=true;Player.muse=false;Player.autoRate=0;let r=XO.ENV.modules.scenes.load(id,{silent:true,locks:"override",override:{autoFit:0,gridW:180,gridH:112}});XO.paused=true;return r}',scene);assert r['ok'],r
 def lab(on):
  if ev("()=>document.body.classList.contains('lab-open')")!=on: page.locator('#xu-lab').click()
  assert ev("()=>document.body.classList.contains('xu-playing')")!=on
 def menu(name):
  lab(True)
  if page.locator(f'[data-menu="{name}"]').get_attribute('aria-expanded')!='true': page.locator(f'[data-menu="{name}"]').click()
 def arm(name):
  menu('env');page.get_by_role('button',name=name,exact=True).click()
  assert page.locator('[data-menu="env"]').get_attribute('aria-expanded')=='false'
 def cell(region=1,near=.5, material=0):
  return page.evaluate('''({region,near,material})=>{let best=null,ds=Infinity;const A=XO.ENV.modules.aquatic;for(let y=12;y<XO.H-12;y++)for(let x=12;x<XO.W-12;x++){let i=x+y*XO.W;if(XO.envRegion[i]!==region||XO.envProt[i]||XO.world[i]!==material)continue;if(region>0&&A.isActive()&&A.maskAt(x,y)!==region)continue;let d=Math.hypot(x-XO.W*near,y-XO.H*.46);if(d<ds){best=[x,y];ds=d;}}return best;}''',dict(region=region,near=near,material=material))
 def xy(pt):
  assert pt is not None
  return page.evaluate('''([x,y])=>{let r=document.querySelector('#world').getBoundingClientRect();return [r.left+(x+.5)/XO.W*r.width,r.top+(y+.5)/XO.H*r.height]}''',pt)
 def click(pt):
  x,y=xy(pt);assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id', [x,y])=='world',(pt,x,y);page.mouse.click(x,y)
 def drag(a,z):
  x,y=xy(a);x2,y2=xy(z);assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id',[x,y])=='world';page.mouse.move(x,y);page.mouse.down();page.mouse.move(x2,y2,steps=12);page.mouse.up()
 def count(t): return page.evaluate('t=>XO.world.reduce((n,v)=>n+(v===t),0)',t)
 def equip(name):
  lab(False)
  if not page.locator('#xu-belt').is_visible():page.keyboard.press('t')
  page.get_by_role('button',name=name,exact=True).click()
 def advance(n):page.evaluate('n=>{XO.paused=false;for(let i=0;i<n;i++)XO.step();XO.paused=true;XO.render()}',n)
 # Default (no equipped tool) must change simulation, not just film pixels.
 load('aquatic-spectral-reef');lab(False);page.keyboard.press('0')
 start=cell(1,.37);before=stats()['feed'];click(start);after=stats()['feed'];check(after>before,'default click deposits nutrient',before=before,after=after)
 start=cell(1,.35);end=[start[0]+20,start[1]];before=stats()['currentPulses'];drag(start,end);after=stats()['currentPulses'];check(after>before,'default drag starts real current emitter',before=before,after=after)
 em=ev("()=>XO.ENV.modules.fields.emitters().filter(e=>e.kind==='jet')");check(any(e.get('region')==1 and e.get('ux',0)>.17 for e in em),'directional regional forcing',emitters=len(em))
 baseline=len(em);advance(220);post=ev("()=>XO.ENV.modules.fields.emitters().filter(e=>e.kind==='jet').length");check(post<baseline,'temporary current emitter expires',before=baseline,after=post)
 # One-shot specialist tools work before the Player capture and automatically close menu.
 load('aquatic-submerged-facility');left=cell(1,.25);right=cell(2,.75);dry=cell(0,.5)
 arm('Feed at next click');before=stats()['feed'];click(left);check(stats()['feed']>before and 'Nutrients added' in status(),'armed feed in lab',after=stats()['feed'])
 arm('Disturb at next click');lab(False);before=stats()['disturbances'];click(right);check(stats()['disturbances']==before+1,'armed disturbance takes priority in player mode',after=stats()['disturbances'])
 arm('Feed at next click');before=stats()['feed'];click(dry);check(stats()['feed']==before and 'refused' in status(),'dry region refusal is visible',status=status())
 arm('Inspect next click');click(right);probe=stats()['probe'];check(probe['enabled'] and probe['environment']['region']=='dark-chamber','aquatic inspector actual click',region=probe['environment']['region'])
 arm('Inspect next world click');click(left);inspected=page.locator('#xo-env-controls pre').first.text_content();check('clear chamber' in inspected and 'protected' in inspected,'general inspector actual click')
 # Exclusive selection and Escape cancellation.
 arm('Feed at next click');arm('Inspect next world click');check(page.get_by_role('button',name='Feed at next click',exact=True,include_hidden=True).get_attribute('aria-pressed')=='false','new tool disarms previous tool')
 page.keyboard.press('Escape');check(page.get_by_role('button',name='Inspect next world click',exact=True,include_hidden=True).get_attribute('aria-pressed')=='false','Escape disarms tool')
 # Material brushes in LAB must receive pointer down/move/up, without director interception.
 menu('matter');page.locator('#tools [data-m="soil"]').click();pt=cell(1,.27);before=count(1);click(pt);check(count(1)>before and 'cell updates' in status(),'lab soil brush writes cells',before=before,after=count(1))
 menu('matter');page.locator('#tools [data-m="eraser"]').click();before=count(1);click(pt);check(count(1)<before,'lab erase writes cells',before=before,after=count(1))
 menu('matter');page.locator('#tools [data-m="water"]').click();dry=cell(0,.5);before=count(3);click(dry);check(count(3)==before and 'no eligible' in status(),'lab coolant refused in dry corridor',status=status())
 # Equipped belt actions use actual GUI clicks, not programmatic equip or direct tool calls.
 load('aquatic-spectral-reef');equip('Coolant Rain');pt=cell(1,.3);before=count(3);click(pt);check(count(3)>before and 'Coolant introduced' in status(),'equipped coolant adds local material',before=before,after=count(3))
 equip('Vortex');pt=cell(1,.6);before=stats()['currentPulses'];click(pt);check(stats()['currentPulses']>before and 'circulation' in status(),'equipped vortex produces current',before=before,after=stats()['currentPulses'])
 equip('Tidal Surge');pt=cell(1,.35);before=stats()['currentPulses'];click(pt);check(stats()['currentPulses']==before and 'drag across' in status(),'wrong gesture gets explicit instruction')
 drag(pt,[pt[0]+20,pt[1]]);check(stats()['currentPulses']>before,'equipped tidal surge drag produces current',after=stats()['currentPulses'])
 # The phase-lab brush must own the full gesture too (not the legacy paint tool).
 load('toi270d-continuum');menu('env');page.get_by_role('button',name='heat brush',exact=True).click();pt=[92,56];lab(False)
 t0=page.evaluate('([x,y])=>XO.ENV.modules.fluids.phaseAt(x,y)?.T',pt);assert t0 is not None
 click(pt);t1=page.evaluate('([x,y])=>XO.ENV.modules.fluids.phaseAt(x,y)?.T',pt);check(t1>t0 and 'Thermal perturbation' in status(),'phase heat brush owns player click',before=t0,after=t1)
 page.keyboard.down('Shift');click(pt);page.keyboard.up('Shift');t2=page.evaluate('([x,y])=>XO.ENV.modules.fluids.phaseAt(x,y)?.T',pt);check(t2<t1,'phase brush shift cools',before=t1,after=t2)
 page.keyboard.press('Escape')
 # Scene replacement cancels an armed one-shot. Preserve director behaviour outside the aquatic worlds.
 load('aquatic-submerged-facility');arm('Feed at next click');load('europa-abyss');check(page.get_by_role('button',name='Feed at next click',exact=True,include_hidden=True).get_attribute('aria-pressed')=='false' and not stats()['active'],'scene replacement clears armed aquatic tool')
 load('europa-abyss');lab(False);page.keyboard.press('0');pt=[90,55]
 click(pt);check(ev('()=>Player.active().length')>0,'legacy Vibe-pick starts a compatible manual event',events=ev('()=>Player.active().map(x=>x.id)'))
 check(not errors,'no browser page errors',errors=errors)
 print(json.dumps(dict(checks=checks,count=len(checks),browser='Chromium',grid=ev('()=>[XO.W,XO.H]'),origin='set_content',webgl2=ev("()=>!!document.createElement('canvas').getContext('webgl2')")),indent=2));b.close()
