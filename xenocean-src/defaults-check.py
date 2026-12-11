"""Actual browser startup, direct editing and presentation regression."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, sys
html=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'xenocean-v6.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1280,'height':800});errors=[];checks=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(html.read_text(),wait_until='load');p.wait_for_function('!!window.XO?.ENV.modules.aquatic')
 p.evaluate('()=>{XO.paused=true;Player.muse=false;Player.autoRate=0;XO.setParam("pbrOn",0);XO.render()}')
 def check(v,name,**detail):
  assert v,(name,detail);checks.append(dict(test=name,**detail));print('PASS',name,file=sys.stderr,flush=True)
 def ev(js):return p.evaluate(js)
 state=ev('()=>({scene:XO.ENV.scene?.id,brush:XO.P.brush,nullField:Player.nullField,equipped:Player.equipped,ripples:XO.P.waterRipples,lab:document.body.classList.contains("lab-open"),eraser:document.querySelector("#tools [data-m=eraser]").getAttribute("aria-pressed")})')
 check(state['scene']=='living-kelp-cathedral' and state['brush']==6 and state['nullField'] and state['equipped'] is None and not state['lab'] and state['eraser']=='true' and state['ripples']==0,'startup defaults',state=state)
 # Find a complete interior 13x13 patch of editable cells, seed with a known material for exact brush witness.
 pt=ev('''()=>{const {W,H,world,envRegion,envProt}=XO;for(let y=20;y<H-20;y++)for(let x=20;x<W-20;x++){let r=envRegion[x+y*W],ok=true;for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++)if(envProt[x+dx+(y+dy)*W]||envRegion[x+dx+(y+dy)*W]!==r)ok=false;if(ok){for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++)world[x+dx+(y+dy)*W]=XO.T.ROCK;XO.render();return [x,y];}}}''')
 def xy(pt):return p.evaluate('''([x,y])=>{const r=document.querySelector('#world').getBoundingClientRect();return [r.left+(x+.5)*r.width/XO.W,r.top+(y+.5)*r.height/XO.H]}''',pt)
 def witness():return p.evaluate('''([x,y])=>{let inside=0,outside=0;for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++)if(XO.world[x+dx+(y+dy)*XO.W]===0){if(dx*dx+dy*dy<=36)inside++;else outside++;}return {inside,outside}}''',pt)
 x,y=xy(pt);assert p.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id',[x,y])=='world';p.mouse.click(x,y)
 w=witness();check(w['inside']==113 and w['outside']==0,'Play Null field erases exact radius-six disc',**w)
 # No charge circles in hold phase or after click, including explicitly equipped legacy event.
 p.keyboard.press('1');p.mouse.move(x,y);p.mouse.down();p.wait_for_timeout(400)
 def film_pixels():return ev('()=>{const c=document.querySelector("#xu-film");const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n}')
 n=film_pixels();p.mouse.up();p.wait_for_timeout(150);m=film_pixels();check(n==0 and m==0,'no pointer hold or release circles',held=n,released=m)
 p.keyboard.press('n');check(ev('()=>Player.nullField'),'N restores Null field');p.keyboard.press('0');check(not ev('()=>Player.nullField') and ev('()=>Player.equipped') is None,'0 retains Vibe-pick');p.keyboard.press('n')
 p.locator('#xu-scenes').click();p.get_by_role('button',name='Load Spectral Reef',exact=True).click();check(ev('()=>Player.nullField&&XO.P.brush===6&&XO.ENV.scene.id==="aquatic-spectral-reef"'),'scene change retains direct tool and radius')
 # Check rendering-only changes against unfiltered scene pixels, including sprite lighting.
 visual=ev('''()=>{const E=XO.ENV;let res=[];for(const id of ['trappist1e-terminator','europa-abyss','aquatic-spectral-reef']){E.modules.scenes.load(id,{silent:true,locks:'override',override:{autoFit:0,gridW:256,gridH:160,pbrOn:0,waterFX:0}});XO.paused=true;E.setFeature('realism',true);E.setFeature('flashy',false);let before,after,mask;const a=E.on('render',d=>{before=d.slice();mask=XO.sceneArt?.slice()},9),b=E.on('render',d=>after=d.slice(),100);XO.render();a();b();let total=0,lit=0,raw=0,sprites=0,changed=0;for(let i=0;i<XO.N;i++){if(XO.world[i]===0&&!mask?.[i])continue;for(let k=0;k<3;k++){const j=i*4+k;raw+=before[j];lit+=after[j];total++}if(mask?.[i]===21){sprites++;if([0,1,2].some(c=>before[i*4+c]!==after[i*4+c]))changed++}}res.push({id,rawMean:raw/total,litMean:lit/total,ratio:lit/raw,sprites,changed});}return res}''')
 check(all(x['ratio']>.50 and x['changed']>0 for x in visual),'lighter scene filters retain sprite lighting',scenes=visual)
 check(not errors,'no page errors',errors=errors)
 print(json.dumps({'checks':checks,'count':len(checks),'browser':'Chromium','origin':'set_content','webgl2':ev("()=>!!document.createElement('canvas').getContext('webgl2')")},indent=2));b.close()
