// Scene catalogue UI. No peer modules are required.
const SC = ENV.modules.scenes;
let panel = null;
function mount(host) {
  if (!host || panel?.isConnected) return;
  panel = document.createElement('div'); panel.className = 'card'; panel.id = 'xo-scene-controls';
  host.append(panel);
  const el = (tag, text, parent=panel) => {const n=document.createElement(tag); if(text!=null)n.textContent=text; parent.append(n); return n;};
  el('div','Scene catalogue').className='card-h';
  const label = (name, control) => {const l=el('label',name); l.htmlFor=control.id;};
  const select=document.createElement('select'); select.id='xo-scene-select'; label('Environment',select); panel.append(select);
  const seed=document.createElement('input'); seed.id='xo-scene-seed'; seed.type='number'; seed.min='0';seed.max='4294967295';seed.step='1';label('Seed',seed);panel.append(seed);
  const locks=document.createElement('select'); locks.id='xo-scene-locks'; for(const [k,v] of [['respect','Respect locked parameters'],['cancel','Cancel on lock conflict'],['override','Override locks for this load']])locks.append(new Option(v,k));label('Parameter locks',locks);panel.append(locks);
  const desc=el('p','');const status=el('p','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const text=el('textarea','');text.id='xo-scene-json';text.rows=5;text.setAttribute('aria-label','Scene JSON or share URL');
  const buttons=el('div','');buttons.className='row';
  function btn(name,fn){const b=el('button',name,buttons);b.type='button';b.className='btn';b.onclick=()=>{try{const r=fn();if(r)status.textContent=r.ok===false?(r.error||r.errors?.join('; ')||'Operation refused'):(r.cancelled?'Cancelled':'Complete');}catch(e){status.textContent=e.message;}refresh(false);};return b;}
  function selected(){return SC.list().find(s=>s.id===select.value);}
  function details(){const s=selected();desc.textContent=s?[s.name,s.evidenceLabel,s.fluidLabel,s.description].filter(Boolean).join(' · '):'Choose an environment';}
  function refresh(reset=true){const old=select.value;const list=SC.list();select.replaceChildren(...list.map(s=>new Option(s.name+' · '+s.cls,s.id)));select.value=(reset?SC.current()?.id:null)||old||list[0]?.id||'';if(!select.value&&list.length)select.value=list[0].id;if(reset||seed.value==='')seed.value=SC.current()?.id===select.value?ENV.seed:selected()?.seed??0;details();}
  select.onchange=()=>{seed.value=selected()?.seed??0;details();};
  btn('Load',()=>SC.load(select.value,{seed:seed.valueAsNumber,locks:locks.value}));
  btn('Params only',()=>SC.load(select.value,{paramsOnly:true,locks:locks.value}));
  btn('Rebuild',()=>SC.rebuild());btn('Reroll',()=>{const r=SC.reroll();seed.value=ENV.seed;return r;});btn('Undo',()=>SC.undo());
  btn('Factory',()=>SC.factory());btn('Export JSON',()=>{text.value=SC.exportScene(select.value)||'';return {ok:!!text.value};});
  btn('Import JSON',()=>{const r=SC.importScene(text.value);if(r.ok){refresh(false);select.value=r.id;seed.value=selected()?.seed??0;details();}return r;});
  btn('Share URL',()=>{text.value=SC.shareURL()||'';return {ok:!!text.value};});
  SC.setUI({refresh});ENV.on('sceneLoaded',()=>refresh());ENV.on('reset',()=>refresh());refresh();
}
ENV.on('ui',hosts=>mount(hosts?.scenes));mount(document.getElementById('envScenesHost'));
