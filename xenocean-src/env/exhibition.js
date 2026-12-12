// Optional presentation shell. Simulation, materials, actors and ordinary
// Player/Lab remain owned by their native modules. No catch-up after suspension.
const preferences={lighting:false,pauseHidden:true,hideSeconds:5};
let active=false,saved=null,hideTimer=0,hiddenPause=null,lastLight=-Infinity,lightingClock=0,bar=null,status=null,quiet=false;
const diag={entries:0,exits:0,hiddenPauses:0,resumptions:0,blockedGestures:0,observations:0,resizes:0,lightingUpdates:0};
function node(tag,text,parent){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(parent)parent.append(e);return e;}
function say(message){if(status)status.textContent=message;}
function armHide(){clearTimeout(hideTimer);if(!active)return;hideTimer=setTimeout(()=>{
  if(bar?.querySelector('details[open]'))return;
  quiet=true;if(bar)bar.inert=true;document.body.classList.add('xo-exhibit-quiet');
},Math.max(2,preferences.hideSeconds)*1000);}
function reveal(){if(!active)return;quiet=false;if(bar)bar.inert=false;document.body.classList.remove('xo-exhibit-quiet');armHide();}
function setLab(on){const b=document.getElementById('xu-lab');if(document.body.classList.contains('lab-open')!==on)b?.click();}
function resetClock(){simulationAccumulator=0;lastLoopAt=0;lastRenderAt=performance.now();}
function lightRestore(){const f=ENV.modules.fields;if(saved?.light&&f)f.setLight(saved.light);lastLight=-Infinity;}
function enter({fullscreen=false}={}){
  if(active)return {ok:true,active};
  const f=ENV.modules.fields;
  saved={lab:document.body.classList.contains('lab-open'),autoRate:Player.autoRate,autoFit:P.autoFit,detailOn:P.detailOn,
    light:f?{...f.light,k:{...f.light.k}}:null,disco:ENV.features.disco,reducedFlash:ENV.features.reducedFlash};
  active=true;diag.entries++;lightingClock=0;lastLight=-Infinity;
  closeDrop();envPointerDisarm();envPointerRelease();down=false;Player.resetScene();PlayerUI.cancelGesture();
  Player.autoRate=0;PlayerUI.setEnabled(false);P.autoFit=0;setParam('detailOn',0);
  ENV.setFeature('disco',false);ENV.setFeature('reducedFlash',true);
  document.body.classList.add('xo-exhibition');document.getElementById('xu-exhibition')?.setAttribute('aria-pressed','true');
  ENV.modules.livingUI?.clear();fit();resetClock();reveal();
  say('Exhibition · click a resident to observe · Escape returns to Player');
  if(fullscreen)requestFullscreen();
  return {ok:true,active};
}
function exit({lab}={}){
  if(!active)return {ok:true,active:false};
  lightRestore();active=false;diag.exits++;clearTimeout(hideTimer);quiet=false;
  document.body.classList.remove('xo-exhibition','xo-exhibit-quiet');document.getElementById('xu-exhibition')?.setAttribute('aria-pressed','false');
  Player.autoRate=saved.autoRate;P.autoFit=saved.autoFit;setParam('detailOn',saved.detailOn);
  ENV.setFeature('disco',saved.disco);ENV.setFeature('reducedFlash',saved.reducedFlash);
  if(hiddenPause!==null){paused=hiddenPause;hiddenPause=null;}
  setLab(lab??saved.lab);PlayerUI.setEnabled(!document.body.classList.contains('lab-open'));
  resetClock();fit();saved=null;
  if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
  document.getElementById(lab?'xu-lab':'xu-exhibition')?.focus();
  return {ok:true,active:false};
}
function requestFullscreen(){
  if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>say('Use the browser fullscreen control to leave fullscreen.'));return;}
  const promise=document.documentElement.requestFullscreen?.();
  if(promise?.catch)promise.catch(()=>say('Fullscreen was declined. Exhibition remains available; use the browser fullscreen control.'));
  else if(!promise)say('Use the browser fullscreen control for this exhibition.');
}
function configure(patch={}){
  if(typeof patch.lighting==='boolean'){preferences.lighting=patch.lighting;if(!preferences.lighting)lightRestore();}
  if(typeof patch.pauseHidden==='boolean')preferences.pauseHidden=patch.pauseHidden;
  if(Number.isFinite(patch.hideSeconds))preferences.hideSeconds=clamp(patch.hideSeconds,2,30);
  try{localStorage.setItem('xenoceanExhibitionV1',JSON.stringify(preferences));}catch{}
  sync();if(active)reveal();return {...preferences};
}
function sync(){
  const l=document.getElementById('xo-exhibit-lighting'),h=document.getElementById('xo-exhibit-hidden');
  if(l)l.checked=preferences.lighting;if(h)h.checked=preferences.pauseHidden;
}
function mount(){
  if(bar)return;
  try{const p=JSON.parse(localStorage.getItem('xenoceanExhibitionV1')||'{}');if(typeof p.lighting==='boolean')preferences.lighting=p.lighting;if(typeof p.pauseHidden==='boolean')preferences.pauseHidden=p.pauseHidden;}catch{}
  const style=node('style',null,document.head);style.textContent=`
    #xu-exhibition{position:fixed;left:254px;top:max(8px,env(safe-area-inset-top));z-index:25;border-radius:20px;padding:6px 10px;font-size:11px;letter-spacing:.7px;color:#c7ded2}
    #xo-exhibit-bar{display:none;position:fixed;bottom:max(14px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:80;width:max-content;max-width:calc(100vw - 24px);padding:10px 12px;border:1px solid #617d7166;border-radius:12px;background:#07130ee8;box-shadow:0 3px 20px #0008;color:#cee2d9;transition:opacity .35s}
    #xo-exhibit-bar .xe-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    #xo-exhibit-bar button{border:1px solid #426459;border-radius:6px;background:#0c2119;color:#d6e7e0;padding:7px 10px;font:inherit;cursor:pointer}
    #xo-exhibit-bar button:focus-visible,#xo-exhibit-bar summary:focus-visible{outline:2px solid #b2d6c6;outline-offset:2px}
    #xo-exhibit-bar p{font-size:11px;line-height:1.6;margin:7px 0 0;max-width:650px;color:#abc6ba}
    #xo-exhibit-bar details{font-size:11px;line-height:1.7;margin:6px 0 0}
    #xo-exhibit-bar summary{cursor:pointer;width:max-content;padding:4px 0}
    #xo-exhibit-bar label{display:block;margin:7px 0}#xo-exhibit-bar input{accent-color:#94c6ae;vertical-align:middle;margin-right:7px}
    body.xo-exhibition #xo-exhibit-bar{display:block}
    body.xo-exhibition #bar,body.xo-exhibition #xu-lab,body.xo-exhibition #xu-scenes,body.xo-exhibition #xu-living,body.xo-exhibition #xu-exhibition,body.xo-exhibition #hint,body.xo-exhibition #xc-hot,body.xo-exhibition .xu-belt,body.xo-exhibition .xu-deck,body.xo-exhibition #xu-belt,body.xo-exhibition #xu-deck,body.xo-exhibition .xu-pad,body.xo-exhibition #cellDetail{display:none!important}
    body.xo-exhibition #stage{border:0;background:#030b09;touch-action:none}
    body.xo-exhibit-quiet #xo-exhibit-bar{opacity:0;pointer-events:none}
    body.xo-exhibit-quiet #stage{cursor:none}
    @media(max-width:540px){#xu-exhibition{left:auto;right:10px;font-size:10px;padding:6px 8px}#xo-exhibit-bar{bottom:8px;padding:8px;max-height:70vh;overflow:auto}}
    @media(prefers-reduced-motion:reduce){#xo-exhibit-bar{transition:none}}
  `;
  const quick=node('button','EXHIBIT',document.body);quick.id='xu-exhibition';quick.className='xu-glass';quick.type='button';quick.title='Clean exhibition with safe observation clicks';quick.setAttribute('aria-pressed','false');quick.onclick=()=>enter();
  bar=node('section',null,document.body);bar.id='xo-exhibit-bar';bar.setAttribute('aria-label','Exhibition controls');
  const actions=node('div',null,bar);actions.className='xe-actions';
  const btn=(text,id,fn)=>{const b=node('button',text,actions);b.id=id;b.type='button';b.onclick=fn;return b;};
  btn('Fullscreen','xo-exhibit-fullscreen',requestFullscreen);
  btn('Pause','xo-exhibit-pause',()=>{paused=!paused;resetClock();document.getElementById('xo-exhibit-pause').textContent=paused?'Resume':'Pause';reveal();});
  btn('Player','xo-exhibit-player',()=>exit({lab:false}));btn('Lab','xo-exhibit-lab',()=>exit({lab:true}));
  const duncanButton=btn('Use crayfish','xo-exhibit-duncan',()=>{
    const D=ENV.modules.duncanExhibit,next=D.hero()==='crayfish'?'cuttlefish':'crayfish',r=D.choose(next);
    say(r.ok?'Centerpiece switched. The habitat and other residents are unchanged.':r.error);syncHero();reveal();
  });
  function syncHero(){const D=ENV.modules.duncanExhibit;duncanButton.hidden=!D?.active();duncanButton.textContent=D?.hero()==='crayfish'?'Use cuttlefish':'Use crayfish';}
  ENV.on('duncanHeroChanged',syncHero);ENV.on('sceneLoaded',syncHero);ENV.on('reset',syncHero);syncHero();
  const details=node('details',null,bar);node('summary','Exhibition settings',details);
  function toggle(id,text,key){const label=node('label',null,details),input=node('input',null,label);input.type='checkbox';input.id=id;label.append(document.createTextNode(text));input.onchange=()=>configure({[key]:input.checked});}
  toggle('xo-exhibit-lighting','Slow lighting variation (ten-minute cycle)','lighting');toggle('xo-exhibit-hidden','Pause while this tab is hidden','pauseHidden');
  node('p','The current grid stays fixed when the display resizes. Observation clicks do not paint, erase, feed or disturb the habitat. Player and Lab restore ordinary controls. Browser or operating-system suspension can still stop execution.',details);
  const rebuild=node('button','Rebuild this habitat from its seed',details);rebuild.type='button';rebuild.id='xo-exhibit-rebuild';
  const confirm=node('div',null,details);confirm.hidden=true;node('p','Rebuilding replaces the current habitat and residents. Continue?',confirm);
  const yes=node('button','Rebuild habitat',confirm),no=node('button','Keep current habitat',confirm);yes.type=no.type='button';
  rebuild.onclick=()=>{confirm.hidden=false;no.focus();};no.onclick=()=>{confirm.hidden=true;rebuild.focus();};yes.onclick=()=>{confirm.hidden=true;const r=ENV.modules.scenes.rebuild();say(r?.ok?'Habitat rebuilt from its seed.':'The habitat could not be rebuilt.');};
  status=node('p','',bar);status.id='xo-exhibit-status';status.setAttribute('role','status');
  details.addEventListener('toggle',reveal);bar.addEventListener('focusin',reveal);sync();
}
function observe(e){
  if(!active||!e.target.closest?.('#stage'))return;
  if(e.type==='pointermove'||e.type==='wheel')reveal();
  e.preventDefault();e.stopImmediatePropagation();diag.blockedGestures++;
  if(e.type==='pointerdown'&&e.button===0){
    const r=cvs.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
    if(x>=0&&x<W&&y>=0&&y<H){say(ENV.modules.livingUI?.inspectAt(x,y)||'Observing this habitat.');diag.observations++;}
    Player.cancel();down=false;reveal();
  }
}
// Window capture precedes the ordinary material/Player/ENV handlers. This is
// input ownership, not a late undo of a destructive interaction.
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','contextmenu','wheel'])window.addEventListener(type,observe,{capture:true,passive:false});
window.addEventListener('pointermove',()=>reveal(),{passive:true});
window.addEventListener('keydown',e=>{
  if(!active)return;
  reveal();
  const field=e.target.closest?.('input,select,textarea,[contenteditable]');if(field&&e.key!=='Escape')return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit({lab:false});}
  else if(e.key.toLowerCase()==='l'){e.preventDefault();e.stopImmediatePropagation();exit({lab:true});}
  else if(e.key===' '&&!e.repeat&&!e.target.closest?.('button,summary')){e.preventDefault();e.stopImmediatePropagation();document.getElementById('xo-exhibit-pause')?.click();}
  else if(!['Tab','Shift','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.stopImmediatePropagation();reveal();}
},{capture:true});
document.addEventListener('visibilitychange',()=>{
  if(!active)return;
  if(document.hidden&&preferences.pauseHidden&&hiddenPause===null){hiddenPause=paused;paused=true;diag.hiddenPauses++;}
  else if(!document.hidden){if(hiddenPause!==null){paused=hiddenPause;hiddenPause=null;diag.resumptions++;}resetClock();reveal();}
});
window.addEventListener('resize',()=>{if(active){diag.resizes++;fit();}});
ENV.on('postStep',dt=>{
  if(!active)return;lightingClock+=dt;
  if(preferences.lighting&&ENV.simTime-lastLight>=5){
    const f=ENV.modules.fields;if(f&&saved?.light){const factor=.94+.06*Math.cos(lightingClock*2*Math.PI/600);f.setLight({...saved.light,intensity:(saved.light.intensity??1)*factor});lastLight=ENV.simTime;diag.lightingUpdates++;}
  }
},140);
ENV.on('sceneLoaded',()=>{if(!active)return;const f=ENV.modules.fields;saved.light=f?{...f.light,k:{...f.light.k}}:null;lastLight=-Infinity;lightingClock=0;Player.autoRate=0;P.autoFit=0;setParam('detailOn',0);ENV.setFeature('disco',false);ENV.setFeature('reducedFlash',true);reveal();},150);
mount();ENV.register('exhibition',{enter,exit,configure,reveal,snapshot:()=>({active,quiet,preferences:{...preferences},hidden:document.hidden,paused,grid:[W,H],...diag})});
