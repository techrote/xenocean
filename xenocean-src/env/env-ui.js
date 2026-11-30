// ENV panel (A4). Optional peers are discovered when a scene or UI is refreshed.
let card=null, selectedCell=null, intensity=1, fieldsView='none', lastKind='';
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
  for(const k of ['none','temp','nutrient','chem','light','density','flow'])view.append(new Option(k,k));
  view.onchange=()=>{fieldsView=view.value;if(ENV.modules.fields)ENV.modules.fields.debugView=fieldsView==='none'?null:fieldsView;};
  const quality=document.createElement('select');quality.id='xo-env-optics-tier';label('Optics quality',quality);card.append(quality);
  for(const [v,t] of [['auto','Auto'],['0','Low'],['1','Medium'],['2','High']])quality.append(new Option(t,v));quality.onchange=()=>ENV.modules.optics?.setTier(quality.value==='auto'?'auto':Number(quality.value));
  const inspect=el('button','Inspect next world click');inspect.type='button';inspect.className='btn';inspect.setAttribute('aria-pressed','false');
  let armed=false;inspect.onclick=()=>{armed=!armed;inspect.setAttribute('aria-pressed',String(armed));status.textContent=armed?'Click a world cell to inspect':'Inspector disarmed';};
  const result=el('pre','No cell selected');result.style.whiteSpace='pre-wrap';
  const hud=el('pre','');hud.style.whiteSpace='pre-wrap';hud.id='xo-env-hud';
  cvs.addEventListener('pointerdown',e=>{if(!armed)return;const r=cvs.getBoundingClientRect();if(!r.width||!r.height)return;const x=Math.floor((e.clientX-r.left)*W/r.width),y=Math.floor((e.clientY-r.top)*H/r.height);if(!inb(x,y))return;selectedCell={x,y};armed=false;inspect.setAttribute('aria-pressed','false');e.preventDefault();e.stopImmediatePropagation();refresh();},true);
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
ENV.register('env-ui',{mount});
