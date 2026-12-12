// Living Worlds controls and non-destructive observation. Uses the established
// envPointerArm owner so a survey click can never also paint/feed the world.
let card=null,refresh=()=>{},selected=null,selectedRef=null,probe=null,marker=true,armed=null;
const O=()=>ENV.modules.organisms,F=()=>ENV.modules.livingPhysics;
const options=api=>api?.options||api?.config||api?.settings||{};
function setOption(api,key,value){
  if(!api)return false;
  if(api.setOption)return api.setOption(key,value);
  if(api.setConfig)return api.setConfig({[key]:value});
  if(api.configure)return api.configure({[key]:value});
  return false;
}
function selectedActor(){
  if(selectedRef&&crActors.includes(selectedRef)&&!selectedRef.dead&&!selectedRef.fade)return selectedRef;
  selectedRef=null;if(selected==null)return null;
  return crActors.find(c=>!c.dead&&!c.fade&&c.living?.id===selected)||null;
}
const fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
function inspectAt(x,y){
  const o=O(),near=o?.nearest?.(x,y,Math.max(12,Math.min(W,H)*.10));
  let actor=near?.s?near:near?.id!=null?crActors.find(c=>c.living?.id===near.id):null;
  if(!actor){let best=Infinity;for(const c of crActors){if(c.dead||c.fade)continue;const d=Math.hypot(c.x-x,c.y-y);if(d<best&&d<Math.max(12,Math.min(W,H)*.10)){best=d;actor=c;}}}
  selectedRef=actor||null;selected=actor?.living?.id??null;probe={x:Math.floor(x),y:Math.floor(y)};refresh();
  return actor?'Observing '+actor.s.name+'.':'Local habitat selected; no organism nearby.';
}
function mount(host){
  if(!host||card?.isConnected)return;
  card=document.createElement('section');card.className='card';card.id='xo-living-controls';host.prepend(card);
  const el=(tag,text,parent=card)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;};
  const style=document.createElement('style');style.textContent=`
    #xu-living{position:fixed;top:max(8px,env(safe-area-inset-top));left:176px;z-index:24;border-radius:20px;padding:6px 11px;letter-spacing:1.25px;cursor:pointer}
    body.lab-open #xu-living{display:none}
    body.xu:not(.lab-open).xo-env-open #bar{display:block;position:absolute;inset:0 0 auto;height:0;padding:0;background:none;border:0}
    body.xu:not(.lab-open).xo-env-open #bar>*:not(#drop){display:none}
    body.xu:not(.lab-open).xo-env-open #drop{position:fixed;top:43px;left:10px;right:10px;max-height:calc(100dvh - 55px);border:1px solid var(--green);z-index:25}
    body.xu:not(.lab-open).xo-env-open.xo-living-focus #drop{left:auto;right:12px;width:min(406px,calc(100vw - 24px));padding:0;background:#07150ff5;border-color:#466e62;border-radius:8px}
    body.xu:not(.lab-open).xo-env-open.xo-living-focus #envHost{display:block}
    body.xu:not(.lab-open).xo-env-open.xo-living-focus #envHost>:not(#xo-living-controls){display:none}
    body.xu:not(.lab-open).xo-env-open.xo-living-focus #xo-living-controls{border:0}
    #xo-living-controls{border-color:#38635c;padding:14px;line-height:1.45}
    #xo-living-controls h2{font-size:16px;margin:0;color:#b0dfd0;letter-spacing:.9px}
    #xo-living-controls .xl-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    #xo-living-controls .xl-head h2{flex:1}
    #xo-living-controls .xl-head button{font-size:10px;white-space:nowrap}
    #xo-living-controls .xl-description{color:#b2c9c2;font-size:11px;margin:8px 0 13px}
    #xo-living-controls .xl-toggles{display:grid;gap:6px}
    #xo-living-controls .xl-toggle{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;border-top:1px solid #213a33;padding:7px 0}
    #xo-living-controls .xl-toggle label{font-size:12px;color:#d6e9e2}
    #xo-living-controls .xl-toggle small{display:block;grid-column:1/-1;color:#8eaca1;font-size:10px;line-height:1.4;margin-top:-7px}
    #xo-living-controls input[type=checkbox]{accent-color:#8ad6bd;min-width:17px;min-height:17px}
    #xo-living-controls input:disabled{opacity:.4}
    #xo-living-controls .xl-subhead{font-size:11px;color:#8ad6bd;text-transform:uppercase;letter-spacing:1px;margin:16px 0 8px}
    #xo-living-controls .xl-actions{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
    #xo-living-controls .xl-actions button{font-size:11px}
    #xo-living-controls select{width:100%;max-width:100%;background:#07140f;color:var(--ink);border:1px solid var(--line);padding:6px}
    #xo-living-controls [role=status]{font-size:11px;color:#b8dfcd;min-height:2.7em;margin:9px 0 4px}
    #xo-living-controls .xl-inspect{background:#081611;border:1px solid #29463b;padding:9px;white-space:pre-wrap;font:11px/1.65 ui-monospace,monospace;color:#d1dfd6}
    #xo-living-controls .xl-population{font-size:11px;color:#a5c1b6;white-space:pre-line}
    #xo-living-controls .xl-device{border-top:1px solid #29463b;padding:9px 0;display:grid;grid-template-columns:1fr auto;gap:5px 8px}
    #xo-living-controls .xl-device strong{font-size:11px;color:#cce2d8}
    #xo-living-controls .xl-device small{grid-column:1/-1;font-size:10px;color:#91afa2;line-height:1.4;white-space:pre-line}
    #xo-living-controls .xl-device input[type=range]{width:100%;accent-color:#8ad6bd;grid-column:1/-1}
    #xo-living-controls .xl-device button{font-size:10px}
    #xo-living-controls details{margin:10px 0;border-top:1px solid #29463b;padding-top:8px}
    #xo-living-controls summary{cursor:pointer;color:#a5d4c1;font-size:11px}
    #xo-living-controls .xl-note{font-size:10px;color:#8eaca1;line-height:1.5}
    @media(max-width:540px){#xu-living{left:173px}#xo-living-controls{padding:10px}}
  `;document.head.append(style);
  const quick=document.createElement('button');quick.id='xu-living';quick.type='button';quick.className='xu-glass';quick.textContent='LIVING';
  quick.title='Observe organisms and change living environment controls';quick.setAttribute('aria-controls','panel-env');quick.setAttribute('aria-expanded','false');
  quick.onclick=()=>{if(openMenu==='env'&&document.body.classList.contains('xo-living-focus'))closeDrop();else{document.body.classList.add('xo-living-focus');openDrop('env');refresh();card.scrollIntoView({block:'start'});}};document.body.append(quick);
  const head=el('div',null);head.className='xl-head';el('h2','Living Worlds',head);
  const all=el('button','All controls',head);all.type='button';all.className='btn';all.title='Show every existing Environment panel';all.id='xo-living-all-controls';all.onclick=()=>{document.body.classList.remove('xo-living-focus');card.scrollIntoView({block:'start'});};
  const close=el('button','Close',head);close.type='button';close.className='btn';close.onclick=()=>closeDrop();
  const description=el('p','');description.className='xl-description';
  const status=el('p','Choose a world, observe its inhabitants, then change one mechanism at a time.');status.id='xo-living-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const toggles=el('div');toggles.className='xl-toggles';
  const controls=new Map();
  const specs=[
    ['enabled','Living organism behaviour','Enable the reusable intelligence layer. Historical creature movement and collision continue independently.','organisms'],
    ['social','Social behaviour','Local attraction, alignment, personal space and mixed-group decisions.','organisms'],
    ['sensing','Environmental sensing','Habitat, water, flow and obstacle-aware decisions. Disabling retains ordinary native collision.','organisms'],
    ['resources','Field feeding','Organisms consume finite local nutrient fields. Native meals and paid living plant tissue remain separate food pathways.','organisms'],
    ['lifecycle','Large-organism lifecycle','Experimental managed recruitment and mortality. Off preserves exhibition cast from this new lifecycle.','organisms'],
    ['physicsEnabled','Organism–material interaction','Enable physical coupling independently of organism intelligence. This controls wakes, sediment exchanges and wake transport.','physics'],
    ['wakes','Physical liquid wakes','Organism propulsion writes bounded impulses into actual nearby liquid velocities.','physics'],
    ['sediment','Sediment interaction','Eligible bottom organisms exchange loose grains with nearby open material; structural terrain stays protected.','physics'],
    ['resourceTransport','Wake-driven resource transport','Local nutrient exchanges follow organism-generated liquid motion. Available only while physical wakes run.','physics']
  ];
  for(const [key,title,note,which]of specs){
    const row=el('div',null,toggles);row.className='xl-toggle';
    const label=el('label',title,row),input=el('input',null,row);input.type='checkbox';input.id='xo-living-'+key;label.htmlFor=input.id;
    el('small',note,row);controls.set(key,{input,which});
    input.onchange=()=>{const api=which==='organisms'?O():F();setOption(api,key==='physicsEnabled'?'enabled':key,input.checked);status.textContent=ENV.features.abiotic&&input.checked?'Abiotic mode is active; turn it off in Environment controls to resume living organisms.':title+(input.checked?' enabled.':' disabled.')+' Existing state continues; rebuild the same seed for a fresh comparison.';refresh();};
  }
  const inletRow=el('div',null,toggles);inletRow.className='xl-toggle';const inletLabel=el('label','Authored nutrient inlets',inletRow),inlet=el('input',null,inletRow);inlet.type='checkbox';inlet.id='xo-living-inlets';inletLabel.htmlFor=inlet.id;
  el('small','Stops or resumes the scene’s finite nutrient sources. Nutrients already present remain in the world.',inletRow);
  inlet.onchange=()=>{const field=ENV.modules.fields;let n=0;for(const s of field?.sources?.()||[])if(s.field==='nutrient'){const live=field.source?.(s.id);if(live){live.enabled=inlet.checked;n++;}}status.textContent=n?'Authored nutrient inlets '+(inlet.checked?'resumed.':'paused.'):'This world has no authored nutrient inlet.';refresh();};

  const machines=el('details');machines.id='xo-living-machinery';machines.open=true;el('summary','Habitat machinery',machines);
  const machineList=el('div',null,machines),machineRows=new Map();let machineKey='';
  el('p','Pumps transfer existing liquid into open return spaces. Gate cells retract into a finite housing; closing waits if liquid or an organism occupies the route. Vents retain a slowly decaying plume after shutdown.',machines).className='xl-note';
  function refreshMachines(){
    const D=ENV.modules.devices,list=D?.list?.()||[],key=list.map(d=>d.id+':'+d.type).join('|');machines.hidden=!list.length;
    if(key!==machineKey){
      machineKey=key;machineList.replaceChildren();machineRows.clear();
      for(const d of list){
        const row=el('div',null,machineList);row.className='xl-device';el('strong',d.label,row);
        const toggle=el('button','',row);toggle.className='btn';toggle.type='button';toggle.id='xo-living-device-'+d.id;
        toggle.onclick=()=>{const q=D.get(d.id);if(!q)return;D.toggle(d.id,!q.on);status.textContent=q.label+': '+(q.type==='sluice'?(q.on?'closing requested; occupied cells may hold the gate.':'opening requested; watch the chamber connection.'):(q.on?'enabled.':'disabled.'));refresh();};
        const state=el('small','',row);state.id='xo-living-device-state-'+d.id;
        let slider=null;
        if(d.type==='lamp'||d.type==='pump'){
          slider=el('input',null,row);slider.type='range';slider.min='0';slider.max=d.type==='lamp'?'2':'40';slider.step=d.type==='lamp'?'.05':'1';slider.setAttribute('aria-label',d.label+(d.type==='lamp'?' intensity':' transfer rate'));slider.id='xo-living-device-rate-'+d.id;
          slider.oninput=()=>{const q=D.get(d.id);if(!q)return;if(q.type==='lamp')D.set(d.id,{intensity:slider.valueAsNumber});else D.setRate(d.id,slider.valueAsNumber);refresh();};
        }
        machineRows.set(d.id,{toggle,state,slider});
      }
    }
    for(const d of list){
      const row=machineRows.get(d.id);if(!row)continue;
      row.toggle.textContent=d.type==='sluice'?(d.on?'Open gate':'Close gate'):(d.on?'Switch off':'Switch on');
      row.toggle.setAttribute('aria-label',row.toggle.textContent+' '+d.label);
      const description=D.describe(d.id),familyOff=d.family==='mecha'&&!ENV.features.mecha||d.family==='realism'&&!ENV.features.realism;
      row.state.textContent=(familyOff?'Layer disabled in Environment controls':d.state||'initializing')+(description?.lines?.length?'\n'+description.lines.slice(1).join(' · '):'');
      if(row.slider&&document.activeElement!==row.slider)row.slider.value=String(d.type==='lamp'?d.intensity:d.rate);
    }
  }

  el('div','Controlled comparisons').className='xl-subhead';
  const comparisons=el('div');comparisons.className='xl-actions';
  const experiment=(title,patch,note)=>{const b=el('button',title,comparisons);b.className='btn';b.type='button';b.onclick=()=>{for(const [key,value]of Object.entries(patch)){if(['wakes','sediment','resourceTransport','physicsEnabled'].includes(key))setOption(F(),key==='physicsEnabled'?'enabled':key,value);else setOption(O(),key,value);}status.textContent=note;refresh();};return b;};
  experiment('Individual movement',{enabled:true,social:false},'Social decisions are off; environmental sensing and resource settings are unchanged.');
  experiment('Social movement',{enabled:true,social:true},'Social decisions are on; watch groups dissolve around obstacles and reform.');
  experiment('One-way liquid',{enabled:true,sensing:true,physicsEnabled:true,wakes:false,resourceTransport:false},'Flow sensing is on; organism wake and wake-transport writes are disabled. Sediment keeps its own independent setting.');
  experiment('Two-way liquid',{enabled:true,sensing:true,physicsEnabled:true,wakes:true,resourceTransport:true},'Flow sensing and physical liquid feedback are on. Sediment keeps its own independent setting.');
  const rebuild=el('button','Rebuild same seed',comparisons);rebuild.className='btn';rebuild.type='button';rebuild.id='xo-living-rebuild';rebuild.onclick=()=>{const s=ENV.scene;if(!s)return;const r=ENV.modules.scenes.load(s.id,{seed:ENV.seed,locks:'respect'});status.textContent=r.ok?'World rebuilt with the same seed and its authored settings.':r.error||'Rebuild refused by a locked setting.';refresh();};
  el('p','Switches affect the continuing world. Scene loading restores that world’s authored defaults; rebuilding gives a reproducible initial arrangement.').className='xl-note';

  const observationHeading=el('div','Observe and intervene');observationHeading.className='xl-subhead';
  const actions=el('div');actions.className='xl-actions';
  const actionButtons=new Map();
  function arm(id,title,apply,container=actions){
    const b=el('button',title,container);b.type='button';b.className='btn';b.id='xo-living-'+id;b.setAttribute('aria-pressed','false');actionButtons.set(id,b);
    b.onclick=()=>{
      if(armed===id){envPointerDisarm();status.textContent='Tool cancelled.';return;}
      envPointerArm({label:title,clear:()=>{armed=null;b.setAttribute('aria-pressed','false');},apply:(x,y)=>{const msg=apply(x,y);status.textContent=msg;refresh();return msg;}});
      armed=id;b.setAttribute('aria-pressed','true');status.textContent='Click the world once. Escape cancels.';
    };return b;
  }
  arm('inspect','Inspect an organism',(x,y)=>inspectAt(x,y));
  arm('feed','Feed local habitat',(x,y)=>{
    if(ENV.modules.aquatic?.action?.(x,y,'feed'))return 'Nutrients added to the selected habitat; follow the feeding response.';
    const xx=Math.floor(x),yy=Math.floor(y),i=xx+yy*W,field=ENV.modules.fields;
    if(!inb(xx,yy)||world[i]!==WATER||envProt[i]||!field?.active)return 'Feed refused — choose unprotected liquid.';
    const n=field.add('nutrient',xx,yy,.18);if(n)ENV.account('field.nutrient',n,'living:user-feed');
    return n?'Nutrients added to local water.':'The selected nutrient field is already full.';
  });
  arm('current','Create a local current',(x,y)=>ENV.modules.aquatic?.manualTool?.('vortex','click',[{x,y}],{x:1,y:0},.55)||'Current tool unavailable in this habitat.');
  const clear=el('button','Clear selection',actions);clear.className='btn';clear.type='button';clear.onclick=()=>{selected=null;selectedRef=null;probe=null;refresh();};
  const markerRow=el('div');markerRow.className='xl-toggle';const markerLabel=el('label','Selection marker',markerRow),markerInput=el('input',null,markerRow);markerInput.type='checkbox';markerInput.checked=marker;markerInput.id='xo-living-marker';markerLabel.htmlFor=markerInput.id;markerInput.onchange=()=>{marker=markerInput.checked;};
  const inspect=el('div','Select an organism or a patch of habitat.');inspect.id='xo-living-inspector';inspect.className='xl-inspect';inspect.setAttribute('aria-live','off');
  const population=el('div','');population.id='xo-living-population';population.className='xl-population';
  // Observation comes first in the compact Player drawer. Settings remain
  // immediately below; the full legacy Environment panel is one button away.
  for(const n of [observationHeading,actions,inspect,population,markerRow])card.insertBefore(n,toggles);
  el('div','Introduce an organism').className='xl-subhead';
  const pick=el('select');pick.id='xo-living-species';pick.setAttribute('aria-label','Species to introduce');
  const cast=crTypes.filter(t=>t.livingCritter||t.reefCritter);
  for(const t of cast)pick.append(new Option(t.name+(t.livingCritter?' · Living Worlds':''),t.id));
  const introduceActions=el('div');introduceActions.className='xl-actions';
  arm('introduce','Introduce selected organism',(x,y)=>{const t=crTypes.find(t=>t.id===pick.value);if(!t)return 'Choose an organism first.';const ok=PlayerAPI.critter(x,y,t.id);return ok?t.name+' introduced.':'Introduction refused — choose open compatible habitat below the population limit.';},introduceActions);
  pick.onchange=()=>{if(armed==='introduce')envPointerDisarm();};
  const details=el('details');el('summary','Model notes and observation overlays',details);
  el('p','The simulation uses synthetic nutrient and energy units. Wakes are bounded coupling impulses, not calibrated hydrodynamics. Large-organism lifecycle is experimental; microbial ecology and the mature dry colony system retain their own lifecycles.',details).className='xl-note';
  const overlay=el('select',null,details);overlay.id='xo-living-overlay';overlay.setAttribute('aria-label','Observation field overlay');
  for(const [v,n]of [['none','No field overlay'],['flow','Regional flow'],['nutrient','Nutrient availability'],['light','Illumination'],['temp','Temperature'],['chem','Chemical resources']])overlay.append(new Option(n,v));
  overlay.onchange=()=>{const ui=ENV.modules['env-ui'];if(ui?.setFieldView)ui.setFieldView(overlay.value);else if(ENV.modules.fields)ENV.modules.fields.debugView=overlay.value==='none'?null:overlay.value;};
  const opticsRow=el('div',null,details);opticsRow.className='xl-toggle';const opticsLabel=el('label','Living habitat optics',opticsRow),opticsInput=el('input',null,opticsRow);opticsInput.type='checkbox';opticsInput.id='xo-living-optics';opticsLabel.htmlFor=opticsInput.id;
  el('small','Local plant radiance, actual thermal and chemical plume tint, and sediment disturbance haze. Lighting and depth composition continue independently.',opticsRow);
  opticsInput.onchange=()=>{ENV.modules.livingArt?.setOption('enabled',opticsInput.checked);refresh();};
  const defaults=el('p','Reduced flash is enabled and disco cycling is disabled by default. Further optical controls remain available in Environment controls.');defaults.className='xl-note';

  refresh=()=>{
    const scene=ENV.scene;
    description.textContent=scene?.id.startsWith('living-')?scene.description:'Reusable living behaviour can be enabled in this historical habitat. Its original scenery and material rules remain in charge.';
    const organism=O(),physics=F();
    for(const [key,{input,which}]of controls){
      const api=which==='organisms'?organism:physics,active=!!api?.isActive?.()&&!ENV.features.abiotic,master=key==='enabled'||key==='physicsEnabled';
      const supported=master?!!api?.isActive:key in options(api);
      const effective=key==='resourceTransport'?active&&!!options(api).wakes:active;
      input.disabled=!supported||!master&&!effective;input.checked=master?active:effective&&!!options(api)[key];
    }
    const sources=(ENV.modules.fields?.sources?.()||[]).filter(s=>s.field==='nutrient');inlet.disabled=!sources.length;inlet.checked=sources.some(s=>s.enabled&&!s.exhausted);
    refreshMachines();
    const actor=selectedActor();if(selected!=null&&!actor)selected=null;
    const point=actor?{x:actor.x,y:actor.y}:probe;
    if(point&&inb(Math.floor(point.x),Math.floor(point.y))){
      const x=Math.floor(point.x),y=Math.floor(point.y),i=x+y*W,reg=ENV.regionAt(i),field=ENV.modules.fields;
      const sample=physics?.sampleAt?.(x,y,{}),intelligent=!!organism?.isActive?.()&&!!actor&&!!organism?.handles?.(actor),state=intelligent?organism?.inspect?.(actor):null;
      const activity=intelligent?(state?.activity||state?.mode||actor?.living?.activity||'native movement'):(actor?.dr?.mode||'native movement · intelligence dormant');
      const role=intelligent?(state?.role||actor?.living?.role):actor?.dr?.role||actor?.s.livingProfile?.role;
      inspect.textContent=(actor?actor.s.name+(role?' · '+role:'')+'\nActivity: '+String(activity).replaceAll('-',' '):'Habitat sample')+
        '\nRegion: '+(reg?.name||'World')+'\nPosition: '+x+', '+y+
        (actor?'\nEnergy: '+fmt(actor.energy)+(intelligent?' · hunger: '+fmt(state?.hunger??actor.living?.hunger)+' · fatigue: '+fmt(state?.fatigue??actor.living?.fatigue):''):'')+
        '\nActual liquid: '+(world[i]===WATER?'yes':sample?.wet?'nearby':'no')+' · local velocity: '+fmt(sample?.u)+', '+fmt(sample?.v)+
        '\nNutrient: '+fmt(field?.at?.('nutrient',x,y))+' · light: '+fmt(field?.at?.('light',x,y))+
        '\nTemperature: '+fmt(field?.at?.('temp',x,y))+' · chemical: '+fmt(field?.at?.('chem',x,y))+
        (intelligent?'\nNeighbours: '+(actor.living?.neighbours??0)+' · mixed: '+(actor.living?.mixed??0):'');
    }else inspect.textContent='Select an organism or a patch of habitat.';
    const counts=new Map();let n=0;for(const c of crActors)if(!c.dead&&!c.fade){counts.set(c.s.name,(counts.get(c.s.name)||0)+1);n++;}
    population.textContent='Population '+n+' · '+counts.size+' species\n'+[...counts].sort((a,b)=>b[1]-a[1]).map(([name,count])=>name+' '+count).join(' · ');
    overlay.value=ENV.modules.fields?.debugView||'none';
    opticsInput.disabled=!ENV.scene?.id.startsWith('living-')||!ENV.modules.livingArt;opticsInput.checked=!opticsInput.disabled&&!!ENV.modules.livingArt.options.enabled;
  };
  refresh();
}
function clearScene(){selected=null;selectedRef=null;probe=null;armed=null;const status=document.getElementById('xo-living-status');if(status)status.textContent='Observe an organism, then change one mechanism at a time. Scene loading restores its authored settings.';refresh();}
ENV.on('ui',hosts=>mount(hosts?.env));mount(document.getElementById('envHost'));
// Organism/physics defaults are installed at 40/50. The first visible controls
// after a scene transition must reflect those new defaults, even while paused.
ENV.on('sceneLoaded',clearScene,120);ENV.on('sceneUnload',clearScene,120);ENV.on('reset',clearScene,120);ENV.on('alloc',clearScene,120);
ENV.on('fieldViewChange',()=>refresh(),120);
ENV.on('postStep',()=>{if(ENV.tick%30===0&&(selected!=null||probe||openMenu==='env'))refresh();},110);
ENV.on('overlay',(ctx,scale)=>{
  if(!marker)return;const actor=selectedActor(),p=actor||probe;if(!p)return;
  const w=(actor?.s.w||5)*scale,h=(actor?.s.h||5)*scale,x=(p.x-(actor?.s.ox||2))*scale,y=(p.y-(actor?.s.oy||2))*scale;
  const d=Math.max(3,Math.min(9,scale*2));ctx.save();ctx.strokeStyle='rgba(179,226,206,.70)';ctx.lineWidth=1;
  ctx.beginPath();for(const [a,b,sx,sy]of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){ctx.moveTo(a+sx*d,b);ctx.lineTo(a,b);ctx.lineTo(a,b+sy*d);}ctx.stroke();ctx.restore();
},50);
ENV.register('livingUI',{mount,refresh,inspectAt,clear:()=>{selected=null;selectedRef=null;probe=null;refresh();},selection:()=>({id:selectedActor()?.living?.id??selected,species:selectedActor()?.s.id??null,probe:probe?{...probe}:null})});
