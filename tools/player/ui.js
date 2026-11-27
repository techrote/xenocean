/* Xenocean / pelagic field instruments. No clock of our own: frame() is host-driven. */
(() => {
  'use strict';
  const css = `
:root{--vibe-h:169;--vibe:hsl(var(--vibe-h) 85% 71%);--vibe-line:hsl(var(--vibe-h) 37% 35%)}
body.xu{--green:var(--vibe);--green2:hsl(var(--vibe-h) 67% 84%);--line:hsl(var(--vibe-h) 31% 23%);--xu-edge:max(14px,env(safe-area-inset-right));--xu-bottom:max(14px,env(safe-area-inset-bottom))}
body.xu #bar{position:absolute;top:0;left:0;right:0;padding-left:90px}body.xu:not(.lab-open) #bar,body.xu.xu-playing #hint{display:none}
.xu-glass{color:#dbf9f1;background:linear-gradient(122deg,#142b2bee,#061516f5);border:1px solid #8fcfc740;box-shadow:inset 0 1px #e0fff714,0 5px 22px #0007;backdrop-filter:blur(12px);font:11px/1.3 ui-monospace,Consolas,monospace}
#xu-lab{position:fixed;z-index:24;top:max(8px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));border-radius:20px;padding:6px 11px;display:flex;align-items:center;gap:7px;letter-spacing:1.6px;cursor:pointer}
#xu-lab::before{content:'';width:8px;height:8px;border:1px solid var(--vibe);border-radius:50%;background:radial-gradient(circle,var(--vibe) 20%,transparent 30%)}#xu-lab:hover,#xu-lab[aria-expanded=true]{border-color:var(--vibe)}body.lab-open #xu-lab{top:4px}
#xu-lab:focus-visible,.xu-pad:focus-within{outline:2px solid var(--vibe);outline-offset:2px}
#xu-deck{position:fixed;z-index:9;right:var(--xu-edge);bottom:var(--xu-bottom);width:214px;border-radius:15px;padding:11px 13px 9px}
.xu-head,.xu-foot{display:flex;align-items:center;justify-content:space-between}.xu-head{font-size:10px;font-weight:700;letter-spacing:2px}.xu-head span{display:flex;align-items:center;gap:6px}.xu-head b{color:var(--vibe);font-size:15px;line-height:1}.xu-head output{color:#aac8c3;font-size:9px;font-weight:400;letter-spacing:.6px;font-variant-numeric:tabular-nums}
.xu-pad{margin:9px 0 6px;height:79px;position:relative;isolation:isolate;cursor:crosshair;touch-action:none;border-radius:6px;border:1px solid #a0ffdf30;color:var(--vibe);background-color:#081b1e;background-image:radial-gradient(ellipse at var(--x) var(--y),hsl(var(--vibe-h) 65% 50% / .22),transparent 68%),radial-gradient(#c2fff441 .8px,transparent 1px);background-size:auto,9px 9px;user-select:none}
.xu-map{position:absolute;inset:0;width:100%;height:100%;opacity:.26;overflow:hidden;border-radius:inherit}.xu-dot{position:absolute;left:var(--x);top:var(--y);width:9px;height:9px;transform:translate(-50%,-50%);border:2px solid #eafff8;border-radius:50%;background:var(--vibe);box-shadow:0 0 0 4px hsl(var(--vibe-h) 70% 60% / .2),0 0 12px var(--vibe);pointer-events:none}
.xu-axis,.xu-foot{font-size:9px;letter-spacing:1px;text-transform:uppercase;color:#a8c7c3}.xu-axis{position:absolute;right:4px;font-size:8px;line-height:12px;background:#091b1cda;padding:0 3px;border-radius:2px;pointer-events:none}.xu-axis.a{top:3px}.xu-axis.o{bottom:3px}.xu-foot i{height:1px;flex:1;margin:0 8px;background:linear-gradient(90deg,transparent,var(--vibe-line))}
.xu-sr{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden;margin:0;padding:0;border:0}
#xu-film{position:absolute;align-self:center;pointer-events:none;z-index:2}
#xu-guide{position:fixed;pointer-events:none;bottom:var(--xu-bottom);left:14px;border-radius:18px;padding:7px 12px;color:#c0d9d5;z-index:8;font-size:11px;transition:opacity .6s}#xu-guide::before{content:'✧';margin-right:7px;color:var(--vibe)}#xu-guide.read{opacity:0}
#xu-log{position:fixed;z-index:10;right:var(--xu-edge);top:max(14px,env(safe-area-inset-top));width:min(270px,calc(100vw - 100px));display:grid;gap:6px;pointer-events:none}body.lab-open #xu-log{top:50px}.xu-entry{border-radius:11px;position:relative;overflow:hidden;padding:10px 11px;display:grid;align-items:center;grid-template-columns:31px 1fr;gap:10px;transition:opacity .32s;animation:xu-in .22s ease-out}.xu-entry.out{opacity:0}.xu-entry b{width:31px;height:31px;border-radius:50%;border:1px solid var(--vibe-line);display:grid;place-items:center;color:var(--vibe);font:19px Georgia,serif}.xu-entry strong{display:block;font:600 15px/1.15 Georgia,serif;letter-spacing:.3px}.xu-entry small{display:block;margin-top:3px;color:#b3cbc6;font-size:10px;line-height:1.4}.xu-time{position:absolute;bottom:0;left:0;width:100%;height:2px;background:var(--vibe);opacity:.75;transform-origin:left;animation:xu-time var(--life) linear forwards}
@keyframes xu-time{to{transform:scaleX(0)}}@keyframes xu-in{from{opacity:0;transform:translateY(-4px)}}
body.xu:not(.xu-playing) :is(#xu-deck,#xu-guide,#xu-film){display:none}
@media(max-width:860px){body.xu #bar{height:auto;min-height:36px;flex-wrap:wrap;padding-block:4px}body.xu #drop{top:100%}body.xu #bar .menu-btn{padding:4px}body.xu #bar #life{display:none}}
@media(max-width:580px){#xu-deck{width:166px;padding:8px 10px}.xu-pad{height:61px;margin:7px 0 5px}#xu-guide{bottom:calc(var(--xu-bottom) + 125px);left:auto;right:var(--xu-edge);max-width:calc(100vw - 28px);font-size:10px}#xu-log{width:min(230px,calc(100vw - 92px))}.xu-entry{padding:8px;gap:7px}}
@media(prefers-reduced-motion:reduce){#xu-guide,.xu-entry,.xu-time{animation:none;transition:none}}
`;
  const clamp = n => Math.max(0, Math.min(1,n));
  function node(tag, attrs={}, text) {
    const el=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if(text!=null) el.textContent=text;
    return el;
  }
  let instance;
  function init(Player,api) {
    if(instance) return;
    const world=document.querySelector('#world'), stage=world.parentElement, body=document.body;
    document.head.append(node('style',{},css)); body.classList.add('xu','xu-playing');
    const lab=node('button',{id:'xu-lab',type:'button',class:'xu-glass','aria-controls':'bar','aria-expanded':'false',title:'Open or close laboratory tools'},'LAB');
    lab.onclick=()=>lab.setAttribute('aria-expanded',body.classList.toggle('lab-open'));
    lab.onkeydown=e=>{if(e.key===' ') e.stopPropagation()};
    const deck=node('section',{id:'xu-deck',class:'xu-glass','aria-label':'Tank vibe'});
    deck.innerHTML=`<div class="xu-head"><span><b aria-hidden="true">≋</b> VIBE FIELD</span><output aria-hidden="true"></output></div>
<div class="xu-pad"><svg class="xu-map" aria-hidden="true" viewBox="0 0 190 80" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".8"><defs><path id="xu-isoline" d="M-18 81 C45 84 0 36 57 44 S99 49 112 17 S160 23 203 -8"/></defs><use href="#xu-isoline"/><use href="#xu-isoline" y="-8"/><use href="#xu-isoline" y="-16"/><use href="#xu-isoline" y="8"/><use href="#xu-isoline" y="16"/></svg><span class="xu-axis a">alien ↑</span><span class="xu-axis o">organic ↓</span><i class="xu-dot"></i></div><div class="xu-foot"><span>calm</span><i></i><span>frenzy →</span></div>`;
    const pad=deck.querySelector('.xu-pad'), output=deck.querySelector('output');
    const axes=['Energy: calm to frenzy','Weirdness: organic to alien'].map(label=>node('input',{class:'xu-sr',type:'range',min:0,max:100,step:1,'aria-label':label}));
    pad.append(...axes);
    let hue;
    function vibe(x,y) {
      x=clamp(x); y=clamp(y); hue=Math.round(148+115*y+24*x);
      document.documentElement.style.setProperty('--vibe-h',hue);
      pad.style.setProperty('--x',`${100*x}%`); pad.style.setProperty('--y',`${100*(1-y)}%`);
      axes[0].value=Math.round(x*100);axes[1].value=Math.round(y*100);
      output.textContent=axes.map(a=>a.value.padStart(2,'0')).join(' / ');
      Player.setVibe(x,y);
    }
    axes.forEach(a=>a.oninput=()=>vibe(axes[0].value/100,axes[1].value/100));
    let stylus=null;
    function tune(e){const r=pad.getBoundingClientRect();vibe((e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height)}
    pad.onpointerdown=e=>{if(e.button!==0||stylus!==null)return;e.preventDefault();stylus=e.pointerId;pad.setPointerCapture(stylus);tune(e)};
    pad.onpointermove=e=>{if(e.pointerId===stylus)tune(e)};
    pad.onlostpointercapture=()=>{stylus=null};
    vibe(Player.vibe?.energy??.36,Player.vibe?.weird??.24);
    const log=node('aside',{id:'xu-log','aria-label':'Field observations','aria-live':'polite','aria-relevant':'additions'});
    function event(info){
      const card=node('article',{class:'xu-entry xu-glass'}),copy=node('div'), life=Math.max(.1,Number(info.duration)||8)*1000;
      copy.append(node('strong',{},info.name),node('small',{},info.blurb));
      card.append(node('b',{'aria-hidden':'true'},info.glyph||'✧'),copy,node('i',{class:'xu-time'}));
      card.style.setProperty('--life',life+'ms'); if(log.childElementCount>=3)log.lastElementChild.remove(); log.prepend(card);
      setTimeout(()=>{if(card.isConnected){card.classList.add('out');setTimeout(()=>card.remove(),320)}},life);
    }
    const guide=node('div',{id:'xu-guide',class:'xu-glass'},'click, drag or hold on the tank — shape the vibe');
    try{guide.hidden=localStorage.getItem('xenocean.gesture-seen')==='1'}catch{}
    function dismiss(){if(guide.hidden||guide.classList.contains('read'))return;guide.classList.add('read');setTimeout(()=>guide.hidden=true,650);try{localStorage.setItem('xenocean.gesture-seen','1')}catch{}}
    body.append(lab,deck,log,guide);
    const film=node('canvas',{id:'xu-film','aria-hidden':'true'}), ctx=film.getContext('2d');stage.append(film);
    let w,h;
    function size(){const r=world.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2); w=r.width;h=r.height;film.width=Math.round(w*d);film.height=Math.round(h*d);film.style.width=w+'px';film.style.height=h+'px';if(w&&h)ctx.setTransform(film.width/w,0,0,film.height/h,0,0)}
    size();new ResizeObserver(size).observe(world);window.addEventListener('resize',size);
    let enabled=true,id=null,at,origin,dragged,charge=0, dirty=false;
    const trail=[],waves=[],motion=matchMedia('(prefers-reduced-motion: reduce)');
    function end(p,time,cancel){
      const old=id;id=null;charge=0;
      if(world.hasPointerCapture(old))world.releasePointerCapture(old);
      if(cancel && typeof Player.cancel==='function')Player.cancel();
      else Player.pointer('up',p.x,p.y,time);
      if(!cancel&&!dragged){waves.push({...p,time});if(waves.length>10)waves.shift()}
    }
    function input(e){
      if(!enabled)return;
      e.stopImmediatePropagation();e.preventDefault();
      const down=e.type==='pointerdown';
      if(down?(id!==null||e.button!==0):id!==e.pointerId)return;
      const time=performance.now();if(e.type==='pointercancel'){end(at,time,true);return}
      const r=world.getBoundingClientRect();if(!r.width||!r.height||!api.W||!api.H)return;
      const cell=(v,n)=>Math.min(n-1,Math.floor(clamp(v)*n));
      at={x:cell((e.clientX-r.left)/r.width,api.W),y:cell((e.clientY-r.top)/r.height,api.H)};
      if(down){dismiss();origin=[e.clientX,e.clientY];dragged=false;trail.length=0;id=e.pointerId;world.setPointerCapture(id)}
      else if(Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>4)dragged=true;
      if(e.type==='pointerup'){end(at,time,false);return}
      trail.push({...at,time});if(trail.length>96)trail.shift();
      Player.pointer(down?'down':'move',at.x,at.y,time);
    }
    for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])world.addEventListener(t,input,{capture:true,passive:false});
    world.addEventListener('lostpointercapture',e=>{if(e.pointerId===id)end(at,performance.now(),true)});
    const hooks=Player.hooks||(Player.hooks={});hooks.onEvent=event;
    hooks.onCharge=power=>{charge=clamp(power)};
    function setEnabled(value){if(id!==null&&!value)end(at,performance.now(),true);enabled=!!value;body.classList.toggle('xu-playing',enabled);if(!enabled){trail.length=0;waves.length=0;ctx.clearRect(0,0,w,h);dirty=false}}
    function frame(){
      if(!enabled||!w||!h)return;
      const now=performance.now(), reduce=motion.matches, glows=api.glows||[];
      while(trail.length&&now-trail[0].time>500)trail.shift();while(waves.length&&now-waves[0].time>650)waves.shift();
      if(dirty)ctx.clearRect(0,0,w,h);dirty=!!(id!==null||trail.length||waves.length||glows.length);if(!dirty)return;
      const sx=w/api.W,sy=h/api.H, ink=`hsl(${hue} 94% 76%)`;
      function ring(p,r,alpha,color=ink,width=1,arc=2*Math.PI){ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc((p.x+.5)*sx,(p.y+.5)*sy,r,-Math.PI/2,arc-Math.PI/2);ctx.stroke()}
      for(const g of glows){if(!Number.isFinite(g.x+g.y+g.r))continue;const age=g.dur>0?clamp(g.t/g.dur):0;ring(g,Math.max(1,g.r*sx*(reduce?1:.68+.32*age)),g.alpha??(.75*(1-age)),g.color||ink,1.4)}
      if(!reduce)for(let i=1;i<trail.length;i++){const a=trail[i-1],b=trail[i],f=1-(now-a.time)/500;ctx.lineCap='round';ctx.globalAlpha=.5*f;ctx.strokeStyle=ink;ctx.lineWidth=1+3*f;ctx.beginPath();ctx.moveTo((a.x+.5)*sx,(a.y+.5)*sy);ctx.lineTo((b.x+.5)*sx,(b.y+.5)*sy);ctx.stroke()}
      for(const p of waves){const f=(now-p.time)/650;ring(p,reduce?12:7+30*f,.8*(1-f));if(!reduce)ring(p,4+20*f,.4*(1-f))}
      if(id!==null&&!dragged){ring(at,17,.3);ring(at,17,.95,ink,2,Math.PI*2*charge);ring(at,3,.9)}ctx.globalAlpha=1;
    }
    instance={setEnabled,frame};
  }
  window.PlayerUI={init,setEnabled:value=>instance?.setEnabled(value),frame:dt=>instance?.frame(dt)};
})();
