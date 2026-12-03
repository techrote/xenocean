"""Pixel pipeline regression using exact standalone bytes, Canvas reference."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, sys
html=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'xenocean-v3.html')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));console_errors=[];page.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
 page.set_content(html.read_text(),wait_until='load',timeout=30000);page.wait_for_function('typeof XO!=="undefined"&&!!XO.ENV.modules.aquatic')
 result=page.evaluate('''()=>{const E=XO.ENV,S=E.modules.scenes,A=E.modules.aquatic,O=E.modules.optics,F=E.modules.fields,D=E.modules.devices;const assert=(v,m)=>{if(!v)throw Error(m)};
 const opts={silent:true,locks:'override',override:{autoFit:0,gridW:368,gridH:224,pbrOn:0,waterFX:0}};
 function load(id){XO.paused=true;assert(S.load(id,opts).ok,id);XO.paused=true;E.setFeature('flashy',false);E.setFeature('realism',true);A.setQuality('reference');XO.render()}
 function witness(){let before=null,mask=null,after=null;const u=E.on('render',d=>{before=new Uint8ClampedArray(d);mask=XO.sceneArt?.slice()},9),v=E.on('render',d=>{after=new Uint8ClampedArray(d)},100);const h=E.hashWorld();XO.render();u();v();assert(h===E.hashWorld(),'render mutated cellular state');const res={};for(const id of [21,22]){let n=0,changed=0,delta=0,raw=0,lit=0;for(let i=0;i<mask.length;i++)if(mask[i]===id){n++;const k=i*4;let dif=0;for(let c=0;c<3;c++){dif+=Math.abs(after[k+c]-before[k+c]);raw+=before[k+c];lit+=after[k+c]}if(dif)changed++;delta+=dif;}res[id]={n,changed,meanAbsoluteChannelDelta:delta/Math.max(1,n*3),rawMean:raw/Math.max(1,n*3),litMean:lit/Math.max(1,n*3)}}return res}
 load('europa-abyss');const legacyActors=witness();assert(legacyActors[21].n>0&&legacyActors[21].changed>legacyActors[21].n*.9,'original sprites lit');
 load('aquatic-submerged-facility');const facility=witness();assert(facility[21].n>0&&facility[21].changed>facility[21].n*.9,'aquatic sprites lit');assert(facility[22].n>0&&facility[22].changed>facility[22].n*.9,'pixel devices lit');
 const lamp=D.list().find(d=>d.type==='lamp');assert(lamp,'lamp exists');const x=Math.round(lamp.x*(XO.W-1)),y=Math.round(lamp.y*(XO.H-1));D.toggle(lamp.id,true);for(let i=0;i<25;i++)D.tick(.05);XO.render();const on=O.lightAt(x,y+5).gain;D.toggle(lamp.id,false);for(let i=0;i<100;i++)D.tick(.05);XO.render();const off=O.lightAt(x,y+5).gain;assert(on>off+.01,'lamp visible light response');
 const overlay=document.querySelector('#envOverlay');const od=overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height).data;let drawn=0;for(let i=3;i<od.length;i+=4)if(od[i])drawn++;assert(drawn===0,'vector device overlays absent by default');
 load('aquatic-spectral-reef');const reef=witness();assert(reef[21].changed>0,'reef lit');const times=[];for(let i=0;i<45;i++){const t=performance.now();XO.render();times.push(performance.now()-t)}times.sort((a,b)=>a-b);const renderMs={p50:times[22],p95:times[42],max:times[44]};
 S.factory();XO.paused=true;XO.render();assert(XO.sceneArt===null,'legacy art projection cleared');return {grid:[368,224],legacyActors,facility,reef,lampGain:[on,off],nontransparentOverlayPixels:drawn,renderMs,webgl2:!!document.createElement('canvas').getContext('webgl2')};}''')
 assert not errors,errors
 print(json.dumps(result,indent=2));
 if os.environ.get('XO_CAPTURES'):
  dest=Path(os.environ['XO_CAPTURES']);dest.mkdir(exist_ok=True,parents=True)
  for id in ['aquatic-luminous-abyss','aquatic-spectral-reef','aquatic-submerged-facility','aquatic-vortex-garden','europa-abyss']:
   page.evaluate('''id=>{const E=XO.ENV;XO.paused=true;E.modules.scenes.load(id,{silent:true,locks:'override',override:{autoFit:0,gridW:368,gridH:224,pbrOn:0,waterFX:0}});E.setFeature('flashy',true);E.setFeature('realism',true);E.modules.aquatic.setQuality('reference');XO.paused=false;for(let i=0;i<180;i++)XO.step();XO.paused=true;XO.render()}''',id)
   page.screenshot(path=str(dest/(id+'.png')))
 assert not errors,errors
 b.close()
