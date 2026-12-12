// One-click catalogue: existing engine captures plus the Cove's source-sprite preview. Never stages a world on open.
const SC = ENV.modules.scenes;
const previews=ENV.modules.scenePreviews||{};
// This is a sprite catalogue illustration, NOT a screenshot of a simulated world.
function covePreview(){
  const cast=crTypes.filter(t=>t.reefCritter);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="125" viewBox="0 0 200 125" shape-rendering="crispEdges"><rect width="200" height="125" fill="#124958"/><rect y="115" width="200" height="10" fill="#986c52"/>';
  cast.forEach((t,k)=>{
    const cx=25+(k%4)*50,cy=15+Math.floor(k/4)*29,scale=Math.min(1.7,25/t.h,42/t.w);
    for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){
      const ink=t.palette[t.sprite[y][x]];if(!ink)continue;
      svg+='<rect x="'+(cx+(x-t.w/2)*scale)+'" y="'+(cy+(y-t.h/2)*scale)+'" width="'+scale+'" height="'+scale+'" fill="'+ink+'"/>';
    }
  });return 'data:image/svg+xml,'+encodeURIComponent(svg+'</svg>');
}
const coveSpritePreview=covePreview();

function duncanPreview(){
  // Clearly identified source-sprite composition, not a runtime screenshot.
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="125" viewBox="0 0 200 125" shape-rendering="crispEdges"><defs><linearGradient id="p" x2="0" y2="1"><stop stop-color="#18364c"/><stop offset="1" stop-color="#10232f"/></linearGradient></defs><rect width="200" height="125" fill="url(#p)"/><path d="M0 114 Q25 100 45 113 T150 112 Q180 101 200 110 V125 H0Z" fill="#29333b"/><rect y="121" width="200" height="2" fill="#9b7948"/>';
  for(const [x,h,side] of [[10,58,1],[23,75,1],[34,50,-1],[165,48,1],[180,70,-1],[190,52,-1]]){
    svg+='<path d="M'+x+' 112 Q'+(x+side*13)+' '+(112-h*.5)+' '+(x+side*5)+' '+(112-h)+'" stroke="#3e806d" stroke-width="2" fill="none"/>';
    for(let k=1;k<=5;k++){const y=112-k*h/6,xx=x+side*k*1.3;svg+='<path d="M'+xx+' '+y+' q'+(k%2?13:-13)+' -8 '+(k%2?17:-17)+' -5 q'+(k%2?-7:7)+' 5 '+(k%2?-17:17)+' 5Z" fill="'+(k%2?'#73a987':'#467e6d')+'"/>';}
  }
  const placement=[['duncan_cuttlefish',100,64,1.8],['duncan_crayfish',128,107,.82],['duncan_coralshrimp',67,99,.78],['duncan_silverfin',74,32,.75],['duncan_silverfin',91,39,.75],['duncan_silverfin',109,31,.75],['duncan_silverfin',125,39,.75]];
  for(const [id,cx,cy,scale]of placement){const t=crTypes.find(s=>s.id===id);if(!t)continue;for(const p of t.pixels)svg+='<rect x="'+(cx+(p.x-t.ox)*scale)+'" y="'+(cy+(p.y-t.oy)*scale)+'" width="'+scale+'" height="'+scale+'" fill="rgb('+p.col.join(',')+')"/>';}
  return 'data:image/svg+xml,'+encodeURIComponent(svg+'</svg>');
}
const duncanSpritePreview=duncanPreview();

let panel = null;
function mount(host) {
  if (!host || panel?.isConnected) return;
  panel = document.createElement('div'); panel.className = 'card'; panel.id = 'xo-scene-controls';
  host.append(panel);
  const el = (tag, text, parent=panel) => {const n=document.createElement(tag); if(text!=null)n.textContent=text; parent.append(n); return n;};
  const style=document.createElement('style');style.textContent=`
    #envScenesHost{display:block}#xo-scene-controls{padding:12px}
    #xo-scene-controls .xo-scene-header{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
    #xo-scene-controls h2{font-size:15px;line-height:1.35;font-weight:700;letter-spacing:1px;color:var(--green);margin:0}
    #xo-scene-controls .xo-group{margin:12px 0 6px;color:var(--dim);text-transform:uppercase;font-weight:700;letter-spacing:1px;font-size:10px}
    #xo-scene-controls .xo-scene-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:8px}
    #xo-scene-controls .xo-scene-tile{padding:0;text-align:left;min-width:0;overflow:hidden;background:#07100b;border:1px solid var(--line);color:var(--ink);cursor:pointer;font:inherit}
    #xo-scene-controls .xo-scene-tile:hover,#xo-scene-controls .xo-scene-tile[aria-current=true]{border-color:var(--green);background:#14251c}
    #xo-scene-controls .xo-scene-tile[aria-current=true]{box-shadow:inset 0 0 0 1px var(--green)}
    #xo-scene-controls .xo-preview{display:block;width:100%;aspect-ratio:8/5;object-fit:cover;background:#030907;image-rendering:pixelated}
    #xo-scene-controls .xo-preview.empty{display:grid;place-items:center;color:var(--dim);font-size:10px}
    #xo-scene-controls .xo-tile-copy{display:grid;gap:3px;padding:7px 8px;min-height:45px}
    #xo-scene-controls .xo-tile-copy strong{font-size:12px;line-height:1.25;font-weight:650}
    #xo-scene-controls .xo-tile-copy small{color:var(--dim);font-size:10px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #xo-scene-controls .xo-tile-copy small.current{color:var(--green)}
    #xo-scene-controls .xo-scene-actions{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
    #xo-scene-controls details{border-top:1px solid var(--line);padding:8px 0;margin-top:10px}#xo-scene-controls summary{cursor:pointer;color:var(--green)}
    #xo-scene-controls .xo-advanced{display:grid;gap:5px;grid-template-columns:minmax(110px,160px) minmax(0,1fr);align-items:center;max-width:680px;margin-top:10px}
    #xo-scene-controls .xo-advanced input,#xo-scene-controls textarea{background:#050b07;color:var(--ink);border:1px solid var(--line);padding:5px;font:inherit;width:100%}
    #xo-scene-controls .xo-advanced textarea{grid-column:1/-1}
    #xo-scene-controls [role=status]{margin:6px 0;color:var(--green2)}
    #xu-scenes{position:fixed;top:max(8px,env(safe-area-inset-top));left:86px;z-index:24;border-radius:20px;padding:6px 11px;letter-spacing:1.25px;cursor:pointer}
    body.lab-open #xu-scenes{display:none}
    body.xu:not(.lab-open).xo-scenes-open #bar{display:block;position:absolute;inset:0 0 auto;height:0;padding:0;background:none;border:0}
    body.xu:not(.lab-open).xo-scenes-open #bar>*:not(#drop){display:none}
    body.xu:not(.lab-open).xo-scenes-open #drop{position:fixed;top:43px;left:10px;right:10px;max-height:calc(100dvh - 55px);border:1px solid var(--green);z-index:25}
    @media(max-width:540px){#xo-scene-controls .xo-scene-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#xo-scene-controls{padding:7px}#xu-scenes{left:84px}}
  `;document.head.append(style);
  const quick=document.createElement('button');quick.type='button';quick.id='xu-scenes';quick.className='xu-glass';quick.textContent='SCENES';quick.setAttribute('aria-controls','panel-scenes');quick.setAttribute('aria-expanded','false');quick.onclick=()=>{if(openMenu==='scenes')closeDrop();else openDrop('scenes');};document.body.append(quick);
  const header=el('div');header.className='xo-scene-header';el('h2','Choose a world',header);const close=el('button','Close',header);close.type='button';close.className='btn';close.onclick=()=>closeDrop();
  el('p','Click any preview to load its default world. Seed and lock options are under Advanced.').className='note';
  const status=el('p','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const cards=el('div');cards.id='xo-scene-catalogue';
  const actions=el('div');actions.className='xo-scene-actions';
  const heroControls=el('div',null,actions);heroControls.hidden=true;
  el('span','Centerpiece: ',heroControls);
  const heroButtons={};
  for(const [id,name]of [['cuttlefish','Cuttlefish'],['crayfish','Crayfish']]){
    const b=el('button',name,heroControls);b.type='button';b.className='btn';b.id='xo-duncan-'+id;
    b.onclick=()=>{const r=ENV.modules.duncanExhibit.choose(id);status.textContent=r.ok?name+' selected; the other residents and habitat are unchanged.':r.error;syncDuncan();};
    heroButtons[id]=b;
  }
  function syncDuncan(){const D=ENV.modules.duncanExhibit;heroControls.hidden=!D?.active();for(const [id,b]of Object.entries(heroButtons))b.setAttribute('aria-pressed',String(D?.hero()===id));}
  ENV.on('duncanHeroChanged',syncDuncan);ENV.on('sceneLoaded',syncDuncan);ENV.on('reset',syncDuncan);
  const advanced=el('details');advanced.id='xo-scene-advanced';el('summary','Advanced · seeds, locks, import and export',advanced);
  const controls=el('div',null,advanced);controls.className='xo-advanced';
  const label=(name,control)=>{const l=el('label',name,controls);l.htmlFor=control.id;controls.append(control);};
  const select=document.createElement('select');select.id='xo-scene-select';label('Environment',select);
  const seed=document.createElement('input');seed.id='xo-scene-seed';seed.type='number';seed.min='0';seed.max='4294967295';seed.step='1';label('Seed',seed);
  const locks=document.createElement('select');locks.id='xo-scene-locks';for(const [k,v] of [['respect','Respect locked parameters'],['cancel','Cancel on lock conflict'],['override','Override locks for this load']])locks.append(new Option(v,k));label('Parameter locks',locks);
  const desc=el('p','',advanced);desc.className='note';
  const text=el('textarea','',controls);text.id='xo-scene-json';text.rows=4;text.setAttribute('aria-label','Scene JSON or share URL');
  const buttons=el('div',null,advanced);buttons.className='xo-scene-actions';
  function result(r,closeOnSuccess=false){
    if(!r)return;
    if(r.ok===false){status.textContent=r.error||r.errors?.join('; ')||(r.cancelled?'Cancelled by parameter locks.':'Operation refused');return;}
    status.textContent=r.id?(SC.get(r.id)?.name||r.id)+' loaded.':'Complete';
    refresh(false);if(closeOnSuccess)closeDrop();
  }
  function execute(fn,closeOnSuccess=false){try{result(fn(),closeOnSuccess);}catch(e){status.textContent=e.message;}}
  function btn(name,fn,host=buttons,closeOnSuccess=false){const b=el('button',name,host);b.type='button';b.className='btn';b.onclick=()=>execute(fn,closeOnSuccess);return b;}
  function selected(){return SC.list().find(s=>s.id===select.value);}
  function details(){const s=selected();desc.textContent=s?[s.name,s.evidenceLabel,s.fluidLabel,s.description].filter(Boolean).join(' · '):'Choose an environment';}
  let signature='', tiles=new Map();
  function populate(list){
    const key=JSON.stringify(list.map(s=>[s.id,s.name,s.seed,s.imported]));if(key===signature)return;signature=key;tiles=new Map();cards.replaceChildren();
    const groups=[['Living Worlds · original v6 habitats',s=>s.id.startsWith('living-')&&!s.imported],['Aquatic worlds · Critter Cove collection',s=>s.id.startsWith('aquatic-')&&!s.imported],['Planetary and experimental worlds',s=>!s.id.startsWith('aquatic-')&&!s.id.startsWith('living-')&&!s.imported],['Imported worlds',s=>s.imported]];
    for(const [name,match] of groups){const scenes=list.filter(match);if(!scenes.length)continue;el('div',name,cards).className='xo-group';const grid=el('div',null,cards);grid.className='xo-scene-grid';
      for(const s of scenes){const b=el('button',null,grid);b.type='button';b.className='xo-scene-tile';b.dataset.sceneId=s.id;b.setAttribute('aria-label','Load '+s.name);b.title=s.description||s.name;
        if(s.id==='aquatic-critter-cove'&&!s.imported){const img=el('img',null,b);img.className='xo-preview';img.alt='Source-sprite preview of the sixteen aquarium companions (not an engine screenshot)';img.width=200;img.height=125;img.decoding='async';img.src=coveSpritePreview;}else if(s.id==='living-duncans-barbershop'&&!s.imported){const img=el('img',null,b);img.className='xo-preview';img.alt='Source-sprite illustration of the two alternative Duncan centerpieces (not an engine screenshot)';img.width=200;img.height=125;img.decoding='async';img.src=duncanSpritePreview;}else if(previews[s.id]&&!s.imported){const img=el('img',null,b);img.className='xo-preview';img.alt='Runtime view of '+s.name;img.width=200;img.height=125;img.decoding='async';img.src=previews[s.id];}else{const empty=el('div','Preview unavailable',b);empty.className='xo-preview empty';}
        const copy=el('div',null,b);copy.className='xo-tile-copy';el('strong',s.name,copy);const subtitle=s.variant&&s.variant!==s.name?s.variant:(s.description||s.fluidLabel);const caption=el('small',subtitle,copy);tiles.set(s.id,{b,caption,variant:subtitle});
        b.onclick=()=>execute(()=>SC.load(s.id,{seed:s.seed,locks:locks.value}),true);
      }
    }
  }
  function refresh(reset=true){const old=select.value,list=SC.list(),current=SC.current()?.id;populate(list);if(list.map(s=>s.id).join('|')!==[...select.options].map(o=>o.value).join('|'))select.replaceChildren(...list.map(s=>new Option(s.name+' · '+s.cls,s.id)));select.value=(reset?current:null)||old||list[0]?.id||'';if(!select.value&&list.length)select.value=list[0].id;if(reset||seed.value==='')seed.value=current===select.value?ENV.seed:selected()?.seed??0;details();for(const [id,tile] of tiles){const on=id===current;tile.b.setAttribute('aria-current',String(on));tile.caption.classList.toggle('current',on);tile.caption.textContent=on?'Current world':tile.variant;}}
  select.onchange=()=>{seed.value=selected()?.seed??0;details();};
  btn('Rebuild',()=>SC.rebuild(),actions,true);btn('Reroll',()=>SC.reroll(),actions,true);btn('Undo',()=>SC.undo(),actions,true);btn('Factory',()=>SC.factory(),actions,true);
  btn('Load',()=>SC.load(select.value,{seed:seed.valueAsNumber,locks:locks.value}),buttons,true);
  btn('Params only',()=>SC.load(select.value,{paramsOnly:true,locks:locks.value}));
  btn('Export JSON',()=>{text.value=SC.exportScene(select.value)||'';return {ok:!!text.value};});
  btn('Import JSON',()=>{const r=SC.importScene(text.value);if(r.ok){refresh(false);select.value=r.id;seed.value=selected()?.seed??0;details();}return r;});
  btn('Share URL',()=>{text.value=SC.shareURL()||'';return {ok:!!text.value};});
  SC.setUI({refresh});ENV.on('sceneLoaded',()=>refresh());ENV.on('reset',()=>refresh());refresh();syncDuncan();
}
ENV.on('ui',hosts=>mount(hosts?.scenes));mount(document.getElementById('envScenesHost'));
