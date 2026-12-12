// ENV panel (A4). Optional peers are discovered when a scene or UI is refreshed.
let card=null, selectedCell=null, intensity=1, fieldsView='none', lastKind='';
const FIELD_VIEWS=['none','temp','nutrient','chem','light','density','flow'];
// One observation state shared by the full Environment panel and Living drawer.
function setFieldView(value){
  const next=value==null?'none':String(value);
  if(!FIELD_VIEWS.includes(next))return false;
  fieldsView=next;
  const select=document.getElementById('xo-env-field');if(select)select.value=next;
  if(ENV.modules.fields)ENV.modules.fields.debugView=next==='none'?null:next;
  ENV.emit('fieldViewChange',next);return true;
}
function mount(host) {
  if (!host || card?.isConnected) return;
  card=document.createElement('div');card.className='card';card.id='xo-env-controls';host.append(card);
  const el=(tag,text,parent=card)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;};
  el('div','Environment controls').className='card-h';
  const controls={};
  for(const [key,name] of [['realism','REALISM'],['flashy','FLASHY'],['mecha','MECHA'],['disco','Disco palette cycling'],['reducedFlash','Reduced flash'],['abiotic','Abiotic (no new life)']]){
    const row=el('div','');row.className='row';const label=el('label',name,row);const input=el('input',null,row);input.type='checkbox';input.id='xo-env-'+key;label.htmlFor=input.id;
    input.onchange=()=>ENV.setFeature(key,input.checked);controls[key]=input;
  }
  const label=(name,input)=>{const l=el('label',name);l.htmlFor=input.id;};
  const slider=document.createElement('input');slider.id='xo-env-intensity';slider.type='range';slider.min='0';slider.max='2';slider.step='.05';slider.value='1';label('MECHA era intensity',slider);card.append(slider);
  const amount=el('output','1.00×');amount.htmlFor=slider.id;slider.oninput=()=>{intensity=slider.valueAsNumber;amount.value=intensity.toFixed(2)+'×';if(ENV.modules.eras)ENV.modules.eras.config.intensity=intensity;refresh();};
  const kinds=document.createElement('select');kinds.id='xo-env-era';label('Spatial event',kinds);card.append(kinds);
  const trigger=el('button','Trigger event');trigger.type='button';trigger.className='btn';
  const cancel=el('button','Cancel active events');cancel.type='button';cancel.className='btn';
  const status=el('p','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  trigger.onclick=()=>{const eras=ENV.modules.eras;if(!eras||!ENV.features.mecha)return;try{const e=eras.trigger(kinds.value,{intensity});status.textContent=e?'Triggered '+e.label:'Event refused: '+(eras.lastError?.()||'no eligible region');}catch(e){status.textContent=e.message;}};
  cancel.onclick=()=>{ENV.modules.eras?.cancelAll?.('user');status.textContent='Active spatial events cancelled';};
  const diag=document.createElement('select');diag.id='xo-env-diagnostics';label('Diagnostics level',diag);card.append(diag);
  for(const [v,t] of [[0,'Off'],[1,'Summary'],[2,'Detailed']])diag.append(new Option(t,String(v)));
  diag.onchange=()=>ENV.setFeature('diagnostics',Number(diag.value));
  const view=document.createElement('select');view.id='xo-env-field';label('Field overlay',view);card.append(view);
  for(const k of FIELD_VIEWS)view.append(new Option(k,k));
  view.onchange=()=>setFieldView(view.value);
  const quality=document.createElement('select');quality.id='xo-env-optics-tier';label('Optics quality',quality);card.append(quality);
  for(const [v,t] of [['auto','Auto'],['0','Low'],['1','Medium'],['2','High']])quality.append(new Option(t,v));quality.onchange=()=>ENV.modules.optics?.setTier(quality.value==='auto'?'auto':Number(quality.value));
  el('div','Reef critters').className='card-h';
  const critterPick=el('select',null);critterPick.id='xo-reef-critter';
  label('Choose a companion',critterPick);
  for(const t of crTypes.filter(t=>t.reefCritter))critterPick.append(new Option(t.name,t.id));
  const release=el('button','Place critter');release.id='xo-reef-place';release.type='button';release.className='btn';release.setAttribute('aria-pressed','false');
  const note=el('p','Choose a companion, then click open water (starfish near the seabed). Habitat and population limits still apply.');
  note.id='xo-reef-result';note.setAttribute('role','status');note.setAttribute('aria-live','polite');
  let releaseArmed=false;
  release.onclick=()=>{
    if(releaseArmed){envPointerDisarm();note.textContent='Placement cancelled.';return;}
    const id=critterPick.value,t=crTypes.find(t=>t.id===id&&t.reefCritter);
    if(!t)return;
    envPointerArm({label:'Place '+t.name,clear:()=>{releaseArmed=false;release.setAttribute('aria-pressed','false');},apply:(x,y)=>{
      const ok=PlayerAPI.critter(x,y,t.id);
      const msg=ok?t.name+' released.':'Placement refused — check open habitat, critters enabled and population cap.';
      note.textContent=msg;return msg;
    }});
    releaseArmed=true;release.setAttribute('aria-pressed','true');note.textContent='Click the world to release '+t.name+'.';
  };
  critterPick.onchange=()=>{if(releaseArmed){envPointerDisarm();note.textContent='Species changed; click Place critter again.';}};
  const inspect=el('button','Inspect next world click');inspect.type='button';inspect.className='btn';inspect.setAttribute('aria-pressed','false');
  let armed=false;
  const result=el('pre','No cell selected');result.style.whiteSpace='pre-wrap';
  const hud=el('pre','');hud.style.whiteSpace='pre-wrap';hud.id='xo-env-hud';
  inspect.onclick=()=>{
    if(armed){envPointerDisarm();status.textContent='Inspector disarmed';return;}
    envPointerArm({label:'Environment inspector',clear:()=>{armed=false;inspect.setAttribute('aria-pressed','false');},apply:(x,y)=>{selectedCell={x:Math.floor(x),y:Math.floor(y)};refresh();status.textContent='Cell inspected';return 'Inspected cell '+selectedCell.x+', '+selectedCell.y+'.';}});
    armed=true;inspect.setAttribute('aria-pressed','true');status.textContent='Click a world cell to inspect';
  };
  function refresh(){
    for(const [k,n] of Object.entries(controls))n.checked=!!ENV.features[k];
    diag.value=String(Math.max(0,Math.min(2,Number(ENV.features.diagnostics)||0)));
    const eras=ENV.modules.eras, options=eras?.kinds?.()||[], key=options.map(k=>k.id+':'+k.label).join('|');
    if(key!==lastKind){const old=kinds.value;kinds.replaceChildren(...options.map(k=>new Option(k.label,k.id)));if(options.some(k=>k.id===old))kinds.value=old;lastKind=key;}
    trigger.disabled=!eras||!options.length||!ENV.features.mecha||intensity===0;cancel.disabled=!eras;slider.disabled=!eras;view.disabled=!ENV.modules.fields;quality.disabled=!ENV.modules.optics;
    if(ENV.modules.fields)ENV.modules.fields.debugView=fieldsView==='none'?null:fieldsView;
    if(selectedCell){const {x,y}=selectedCell;if(inb(x,y)){const i=ix(x,y),reg=ENV.regionAt(i),f=ENV.modules.fields,device=ENV.modules.devices?.at?.(x,y),fluid=ENV.modules.fluids?.phaseAt?.(x,y),light=ENV.modules.optics?.lightAt?.(x,y);
      result.textContent=JSON.stringify({x,y,material:world[i],substance:ENV.substances[envSub[i]]?.name,protected:!!envProt[i],region:reg?.name||reg?.id,policy:ENV.policyAt(i),fields:f?Object.fromEntries(['temp','nutrient','chem','light','density'].map(k=>[k,f.at(k,x,y)])):undefined,device:device?ENV.modules.devices.describe(device.id):undefined,fluid,light},null,2);
    }else{selectedCell=null;result.textContent='Cell no longer in grid';}}
    const d=ENV.diag(),o=ENV.modules.optics?.stats?.(),events=eras?.active?.()||[];
    hud.textContent='Scene: '+(d.scene||'legacy tank')+' | '+d.W+' × '+d.H+' | tick '+d.tick+'\nActors: '+d.actors+' | spatial events: '+events.length+'\nStep '+d.perf.stepMs+' ms / ENV '+d.perf.envMs+' ms / render '+d.perf.renderMs+' ms'+(o?'\nOptics tier '+o.tier+' / '+o.ms+' ms':'');
    if(ENV.features.diagnostics>1)hud.textContent+='\n'+JSON.stringify({regions:d.regions,ledger:d.ledger,events},null,2);
  }
  ENV.on('featureChange',refresh);ENV.on('sceneLoaded',()=>{selectedCell=null;refresh();});ENV.on('reset',()=>{selectedCell=null;refresh();});ENV.on('postStep',()=>{if(ENV.tick%30===0)refresh();},100);
  refresh();
}
ENV.on('ui',hosts=>mount(hosts?.env));mount(document.getElementById('envHost'));
ENV.register('env-ui',{mount,setFieldView,getFieldView:()=>fieldsView});
