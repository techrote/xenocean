// Ordinary LIVING controls for the native aquatic growth mechanism.
let section=null,armed=false,refresh=()=>{};
function mount(){
  const host=document.getElementById('xo-living-controls');if(!host||section?.isConnected)return;
  const make=(tag,text,parent=section)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;parent?.append(e);return e;};
  section=make('section',null,host);section.id='xo-flora-controls';section.setAttribute('aria-label','Living flora');
  make('div','Living flora').className='xl-subhead';
  const label=make('label'),enabled=make('input',null,label);enabled.type='checkbox';enabled.id='xo-flora-enabled';label.append(document.createTextNode(' Submerged plant growth'));
  const note=make('p','New roots grow into the real habitat, using light and nutrients. Plant beside bare rock, soil or sand with room for displaced water.');note.className='xl-note';
  const select=make('select');select.id='xo-flora-kind';select.setAttribute('aria-label','Aquatic plant');
  for(const d of ENV.modules.livingFlora.definitions()){const o=make('option',d.name,select);o.value=d.kind;}
  const actions=make('div');actions.className='xl-actions';const plant=make('button','Root selected flora',actions);plant.type='button';plant.id='xo-flora-plant';plant.setAttribute('aria-pressed','false');
  const status=make('p','Choose a plant, then click beside a suitable underwater surface.');status.id='xo-flora-status';status.className='xl-note';status.setAttribute('role','status');
  const stats=make('p');stats.className='xl-note';stats.id='xo-flora-stats';
  const stop=()=>{armed=false;plant.setAttribute('aria-pressed','false');};
  enabled.onchange=()=>{ENV.modules.livingFlora.setOption('enabled',enabled.checked);status.textContent=enabled.checked?'Submerged growth resumed.':'Growth paused; existing plants remain in the habitat.';refresh();};
  plant.onclick=()=>{
    if(armed){envPointerDisarm();return;}
    armed=true;plant.setAttribute('aria-pressed','true');
    envPointerArm({label:'Root aquatic flora',clear:stop,apply:(x,y)=>{
      const L=ENV.modules.livingFlora,candidates=[];let result=null;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(dx*dx+dy*dy<=9)candidates.push({x:Math.round(x)+dx,y:Math.round(y)+dy,d:dx*dx+dy*dy});
      candidates.sort((a,b)=>a.d-b.d);
      for(const c of candidates){
        if(!inb(c.x,c.y))continue;
        const nearby=[[0,-1],[0,1],[-1,0],[1,0]].find(([dx,dy])=>inb(c.x+dx,c.y+dy)&&[SOIL,SAND,ROCK].includes(world[(c.y+dy)*W+c.x+dx]));
        if(!nearby)continue;
        result=L.plant(c.x,c.y,{kind:select.value,direction:[-nearby[0],-nearby[1]]});if(result.ok)break;
      }
      status.textContent=result?.ok?'Root attached. Watch it develop as light, nutrients and space allow.':'No root was placed. Try a bare underwater surface with space, nutrients and an open water path.';
      refresh();return status.textContent;
    }});
    status.textContent='Click beside an underwater surface. Escape cancels planting.';
  };
  refresh=()=>{const s=ENV.modules.livingFlora.snapshot();enabled.checked=s.enabled;plant.disabled=!s.enabled||ENV.features.abiotic;stats.textContent=s.colonies.length+' rooted colonies · '+s.colonies.reduce((n,c)=>n+c.cells,0)+' living cells · '+s.regrowth+' repaired cells · nutrient used '+s.resourceUptake.toFixed(3);};
  refresh();
}
mount();ENV.on('ui',mount,130);ENV.on('sceneLoaded',()=>{armed=false;refresh();},130);ENV.on('postStep',()=>{if(ENV.tick%60===0&&openMenu==='env')refresh();},130);
