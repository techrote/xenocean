const fs=require('fs');let s=fs.readFileSync('C:/temp/xenocean.html','utf8');
function rep(a,b){if(s.split(a).length!==2)throw new Error('nomatch '+a.slice(0,60));s=s.replace(a,()=>b);}
rep("prm('Coolant','coolantRate','Base trickle (drops/s)',2,","prm('Coolant','coolantRate','Base trickle (drops/s)',8,");
rep("prm('Coolant','coolantTarget','Target tank fraction',.05,","prm('Coolant','coolantTarget','Target tank fraction',.16,");
const block=`
// ---------- calm layer: quiet defaults for player mode (popups, LAB, belt, vibe field) ----------
(function(){
  const KEY='xenoceanCalm',st={belt:0,beltMin:0,deckMin:0,popups:0};
  try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}};
  const b=document.body,$q=q=>document.querySelector(q);
  const css=document.createElement('style');
  css.textContent=\`
    #xu-lab,#xu-log,#xu-guide,#msg{display:none!important}
    body.lab-open #xu-lab{display:flex!important}
    body.lab-open #msg,body.xc-popups #msg{display:block!important}
    body.xc-popups #xu-log{display:block!important}
    #xc-hot{position:fixed;z-index:23;top:0;left:0;width:26px;height:26px;cursor:default;opacity:0}
    #xu-deck{background:none!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;width:112px!important;padding:0!important;right:6px!important;bottom:6px!important}
    #xu-deck .xu-head,#xu-deck .xu-foot,#xu-deck .xu-axis{display:none!important}
    #xu-deck .xu-pad{height:48px!important;margin:0!important;border:0!important;border-radius:8px;opacity:.82}
    #xu-deck.xc-min .xu-pad{display:none!important}
    #xu-belt{background:none!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;padding:0!important;left:6px!important;bottom:6px!important;transform:scale(.8);transform-origin:left bottom}
    #xu-belt header{display:none!important}
    body:not(.xc-belt) #xu-belt{display:none!important}
    #xu-belt.xc-min .xu-rail,#xu-belt.xc-min #xu-rate-box{display:none!important}
    .xc-tgl{position:absolute;width:16px;height:16px;padding:0;border-radius:50%;border:0;background:#0d2326aa;color:var(--vibe,#8fe);font:700 10px/16px ui-monospace,monospace;cursor:pointer;opacity:.55}
    .xc-tgl:hover{opacity:1}
    #xu-deck .xc-tgl{top:-9px;left:-9px}
    #xu-belt .xc-tgl{top:-9px;right:-9px}
  \`;
  document.head.append(css);
  const hot=document.createElement('div');hot.id='xc-hot';hot.title='LAB';hot.onclick=()=>$q('#xu-lab')&&$q('#xu-lab').click();b.append(hot);
  function apply(){
    b.classList.toggle('xc-belt',!!st.belt);b.classList.toggle('xc-popups',!!st.popups);
    const d=$q('#xu-deck'),be=$q('#xu-belt');
    if(d){d.classList.toggle('xc-min',!!st.deckMin);const t=d.querySelector('.xc-tgl');if(t)t.textContent=st.deckMin?'≋':'–';}
    if(be){be.classList.toggle('xc-min',!!st.beltMin);const t=be.querySelector('.xc-tgl');if(t)t.textContent=st.beltMin?'+':'–';}
  }
  function tgl(host,key){
    if(!host||host.querySelector('.xc-tgl'))return;
    const t=document.createElement('button');t.className='xc-tgl';t.type='button';t.title='Minimise / restore';
    t.onclick=e=>{e.stopPropagation();st[key]=st[key]?0:1;save();apply();};
    t.onpointerdown=e=>e.stopPropagation();host.append(t);
  }
  tgl($q('#xu-deck'),'deckMin');tgl($q('#xu-belt'),'beltMin');apply();
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    const t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
    const k=e.key.toLowerCase();
    if(k==='l'){const l=$q('#xu-lab');if(l)l.click();}
    else if(k==='t'){st.belt=st.belt?0:1;save();apply();}
    else if(k==='v'){st.deckMin=st.deckMin?0:1;save();apply();}
    else if(k==='p'){st.popups=st.popups?0:1;save();apply();}
  });
  // A better spread for keys 1-9 (0 stays vibe-pick): mixes click/drag, flora/fauna/elements/spectacle.
  const order=['garden-bloom','coolant-rain','photon-aurora','great-migration','vortex','seed-constellation','colourway-sweep','jelly-parade','tidal-surge'];
  try{
    const tools=Player.tools;
    if(Array.isArray(tools)){
      const rank=id=>{const i=order.indexOf(id);return i<0?100:i;};
      const sorted=tools.slice().sort((a,c)=>rank(a.id)-rank(c.id));
      tools.splice(0,tools.length,...sorted);
      if(Player.hooks&&typeof Player.hooks.onChange==='function')Player.hooks.onChange();
    }
  }catch(e){}
})();
`;
const a="if(globalThis.PlayerUI&&globalThis.Player){PlayerUI.init(Player,PlayerAPI);if(PlayerUI.fit)PlayerUI.fit();}\n";
rep(a,a+block);
fs.writeFileSync('C:/temp/xenocean.html',s);
const m=s.match(/<script[^>]*>([\s\S]*)<\/script>/);try{new Function(m[1]);console.log('syntax ok')}catch(e){console.log('SYNTAX',e.message)}
