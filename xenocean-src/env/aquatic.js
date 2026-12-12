// AQUATIC-RENAISSANCE-001 — authored submerged habitats, not a second fluid solver.
// The region mask describes an immersive medium; discrete WATER cells remain legacy coolant.
// Concentration/biomass/temperature are synthetic units, not an oceanographic model.
const F = () => ENV.modules.fields;
const SC = ENV.modules.scenes;
const MAX = 384, FIELD = 'aquaticSuspended';
const bounded = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const unit = v => bounded(v, 0, 1);
const types = [
  {name:'phototrophic drift', rgb:[88,238,176], swim:.12, settle:0, chem:false},
  {name:'chemotrophic lantern', rgb:[191,133,255], swim:.22, settle:.025, chem:true},
  {name:'resource-seeking shoal', rgb:[255,191,110], swim:.70, settle:0, chem:false},
  {name:'sessile colony', rgb:[72,195,242], swim:0, settle:1, chem:true}
];
let active = false, profiles = [], agents = [], rng = null, jets = [], pulses = [], mask = null;
let quality = 'reference', currentGain = 1, probe = null, armed = false, keys = new Set();
let metrics = {}, panel = null, refresh = () => {};
function regionAt(x,y) {
  if (!Number.isFinite(x+y) || x<0 || y<0 || x>=W || y>=H) return 0;
  return envRegion[Math.floor(x)+Math.floor(y)*W];
}
function openAt(x,y,r) {
  const q = regionAt(x,y);
  if (!q || !profiles[q] || (r && r!==q)) return false;
  const i = Math.floor(x)+Math.floor(y)*W;
  return !envProt[i] && (world[i]===EMPTY || world[i]===WATER);
}
function coarse(x,y,r) {
  const f=F(); if (!f?.active || !f.fw || regionAt(x,y)!==r) return -1;
  const c=f.coarseIndex(x,y); return f.masks().region[c]===r ? c : -1;
}
function sample(name,x,y,r,fallback=0) {
  const a=F()?.get(name), c=coarse(x,y,r); return a && c>=0 ? a[c] : fallback;
}
function flux(name,x,y,r,amount,cause) {
  if (!openAt(x,y,r) || coarse(x,y,r)<0 || !Number.isFinite(amount)) return 0;
  const d=F().add(name,x,y,amount); if(d) ENV.account('field.'+name,d,'aquatic:'+cause); return d;
}
function local(x,y) {
  const r=regionAt(x,y), p=profiles[r]; if(!p) return {submerged:false,region:ENV.regions[r]?.id||'world'};
  return {submerged:openAt(x,y,r), region:ENV.regions[r].id, depth:unit((y/H-p.surface)/Math.max(.01,1-p.surface)),
    temp:sample('temp',x,y,r,p.temp), nutrient:sample('nutrient',x,y,r,p.nutrient), chem:sample('chem',x,y,r),
    light:sample('light',x,y,r), turbidity:unit(p.haze*.65+sample(FIELD,x,y,r,p.haze)*.65),
    suspended:sample(FIELD,x,y,r,p.haze), vx:sample('flowX',x,y,r), vy:sample('flowY',x,y,r)};
}
function findOpen(r,anchor=false) {
  const b=ENV.regions[r]?.bbox;if(!b)return null;
  for(let k=0;k<220;k++){
    const x=bounded((b[0]+rng.float()*(b[2]-b[0]))*W,0,W-.001),y=bounded((b[1]+rng.float()*(b[3]-b[1]))*H,0,H-.001);
    if(openAt(x,y,r)&&(!anchor||!openAt(x,y+2,r)))return {x,y};
  }return null;
}
function findLateral(r){
  const b=ENV.regions[r]?.bbox;if(!b)return null;
  const sides=[];if(b[0]<=.08)sides.push(1);if(b[2]>=.92)sides.push(-1);
  if(!sides.length)return null;
  const dir=sides[rng.int(sides.length)], start=dir>0?Math.ceil(b[0]*(W-1)):Math.floor(b[2]*(W-1));
  for(let k=0;k<30;k++){
    const y=bounded((b[1]+rng.float()*(b[3]-b[1]))*H,0,H-.001);
    for(let j=0;j<Math.min(8,Math.max(2,Math.ceil(W*.035)));j++){
      const x=start+dir*j+.5;if(!openAt(x,y,r)||!openAt(x+dir*2,y,r))continue;
      // A sealed chamber's external wall is not an entrance. Residents in
      // those regions remain established; offspring reveal locally.
      const cy=Math.floor(y),cx=Math.floor(x);let clear=true;
      for(let xx=dir>0?0:W-1;dir>0?xx<=cx:xx>=cx;xx+=dir){const i=xx+cy*W;if(envProt[i]||(world[i]!==EMPTY&&world[i]!==WATER)){clear=false;break;}}
      if(clear)return {x,y,entryDir:dir,entryAge:0,entryDuration:1.1+rng.float()*.9};
    }
  }return null;
}
function retire() {
  for(const p of pulses)F()?.removeEmitter(p.id);pulses=[];active=false;profiles=[];agents=[];jets=[];probe=null;armed=false;keys.clear();mask=null;envAquaticMask=null;metrics={};rng=null;refresh();
}
function build() {
  retire();
  profiles=ENV.regions.map((r,i)=>i && r.local?.aquatic && !r.policy.dry && r.policy.liquidAllowed!==false ? r.local.aquatic : null);
  if(!profiles.some(Boolean)||!F()?.active)return;
  active=true;rng=ENV.rng(ENV.hashSeed(ENV.seed,'aquatic-001',W,H));
  metrics={births:0,deaths:0,uptake:0,respiration:0,exported:0,settled:0,feed:0,disturbances:0,currentPulses:0,ticks:0,stepMs:0,renderMs:0};
  const f=F();f.setFlowMode('physical');
  const suspended=f.define(FIELD,{init:0,ambient:0,diffuse:1.1,decay:.025,leak:0,min:0,max:1});
  const nutrient=f.get('nutrient'),chem=f.get('chem'),temp=f.get('temp'),regions=f.masks().region;
  for(let c=0;c<regions.length;c++){
    const p=profiles[regions[c]];if(!p)continue;
    suspended[c]=p.haze;nutrient[c]=p.nutrient;chem[c]=p.chem;temp[c]=p.temp;
  }
  for(let r=1;r<profiles.length;r++){
    const p=profiles[r];if(!p)continue;const b=ENV.regions[r].bbox;
    for(const [u,v,ux,uy] of p.jets||[]){
      const x=u*W,y=v*H, radius=Math.max(4,Math.min(W,H)*.28);
      const id=f.addEmitter('jet',{x,y,r:radius,ux,uy,region:r,scale:1,on:true});jets.push({id,ux,uy,tide:p.tide||0});
    }
    if(p.source){const [x,y]=p.source;f.addSource({field:'nutrient',x,y,r:.09,rate:.08,budget:160,region:r,cause:'aquatic:nutrient-inlet'});}
    if(!ENV.features.abiotic)for(let k=0;k<p.count&&agents.length<MAX;k++){
      const kind=p.kinds[k%p.kinds.length],pos=(kind!==3&&k%3!==0?findLateral(r):null)||findOpen(r,kind===3);if(!pos)continue;
      agents.push({...pos,r,kind,energy:.24+rng.float()*.18,phase:rng.float()*Math.PI*2});
    }
    if(!probe){const pos=findOpen(r);if(pos)probe={...pos,enabled:false};}
  }
  metrics.initial=agents.reduce((s,a)=>s+a.energy,0);mask=new Uint8Array(N);syncComposition();refresh();
}
function syncComposition(){
  if(!active||ENV.recoveryRequired){envAquaticMask=null;return;}
  // New aquatic scenes only. Existing mixed/dry and legacy scenes retain accepted behaviour.
  envWaterAllowed=quality==='regional';
  envAquaticMask=quality==='regional'?mask:null;
}
function move(a,dx,dy){
  // Substeps are bounded, collision tested, and confined to the owning region.
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
  for(let j=0;j<n;j++){
    const x=a.x+dx/n,y=a.y+dy/n;
    if(openAt(x,y,a.r)){a.x=x;a.y=y;}
    else if(openAt(x,a.y,a.r))a.x=x;
    else if(openAt(a.x,y,a.r))a.y=y;
    else break;
  }
}
function stepAquatic(dt){
  if(!active||!F()?.active||ENV.recoveryRequired)return;
  const t0=performance.now();metrics.ticks++;
  dt=bounded(dt,0,.1);
  for(let i=pulses.length-1;i>=0;i--){const p=pulses[i],left=p.until-ENV.simTime;if(left<=0){F().removeEmitter(p.id);pulses.splice(i,1);}else F().updateEmitter(p.id,{scale:Math.min(1,left)});}
  for(const j of jets){const q=currentGain*(j.tide?Math.sin(ENV.simTime*2*Math.PI/j.tide):1);F().updateEmitter(j.id,{ux:j.ux*q,uy:j.uy*q});}
  const next=[];let births=0;
  for(const a of agents){
    const p=profiles[a.r],t=types[a.kind];
    if(!openAt(a.x,a.y,a.r)){
      // A newly occupied cell displaces an organism, but does not teleport it across a wall.
      let found=false;for(let k=0;k<8;k++){const ph=k*Math.PI/4, x=a.x+2*Math.cos(ph), y=a.y+2*Math.sin(ph);if(openAt(x,y,a.r)){a.x=x;a.y=y;found=true;break;}}
      if(!found){metrics.deaths++;metrics.exported+=a.energy;continue;}
    }
    const m=local(a.x,a.y), light=t.chem ? .22+.78*m.chem : .12+.88*unit(m.light);
    const thermal=1-.75*Math.abs(m.temp-(t.chem?.66:.42));
    const uptake=-flux('nutrient',a.x,a.y,a.r,-Math.min(m.nutrient,dt*.048*light*thermal),'uptake');
    metrics.uptake+=uptake;a.energy+=uptake;
    const cost=Math.min(a.energy,dt*(.012+t.swim*.006));a.energy-=cost;metrics.respiration+=cost;
    if(a.energy<=.002){metrics.deaths++;metrics.exported+=a.energy;continue;}
    if(a.entryAge!=null)a.entryAge+=dt;
    if(t.swim){
      a.phase+=dt*(.6+rng.float()*.5);
      let dx=m.vx*dt*32,dy=m.vy*dt*32+t.settle*dt;
      if(a.kind===2){
        const R=F().cs, nx=sample('nutrient',a.x+R,a.y,a.r,m.nutrient)-sample('nutrient',a.x-R,a.y,a.r,m.nutrient),ny=sample('nutrient',a.x,a.y+R,a.r,m.nutrient)-sample('nutrient',a.x,a.y-R,a.r,m.nutrient);
        dx+=nx*dt*12;dy+=ny*dt*12;
      }
      // Incoming shoals traverse actual open habitat, not a cosmetic teleport.
      const entering=a.entryDir&&a.entryAge<2.5;
      if(entering){dx+=a.entryDir*dt*5.5;}
      move(a,bounded(dx+Math.cos(a.phase)*t.swim*dt*5,-4,4),bounded(dy+Math.sin(a.phase)*t.swim*dt*5,-4,4));
    }
    if(a.energy>.82){
      if(!ENV.features.abiotic && agents.length+births<MAX){
        const ph=rng.float()*Math.PI*2,x=a.x+3*Math.cos(ph),y=a.y+3*Math.sin(ph);
        if(openAt(x,y,a.r)&&(a.kind!==3||!openAt(x,y+2,a.r))){a.energy*=.5;next.push({...a,x,y,phase:ph,entryDir:0,entryAge:0,entryDuration:1.3});metrics.births++;births++;}
      }
      // At carrying capacity shed excess into an explicitly tracked settling proxy.
      if(a.energy>1){const shed=a.energy-1;a.energy=1;const d=flux(FIELD,a.x,a.y,a.r,shed,'shedding');metrics.settled+=d;metrics.exported+=shed;}
    }
    next.push(a);
  }
  agents=next;
  if(probe?.enabled){
    const m=local(probe.x,probe.y),r=regionAt(probe.x,probe.y),dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
    const speed=m.submerged?18:31, vx=dx*speed+(m.submerged?m.vx*10:0),vy=dy*speed+(m.submerged?m.vy*10:0);
    // Survey probe may cross region boundaries, including dry, but never solid cells.
    const walk=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&[EMPTY,WATER].includes(world[Math.floor(x)+Math.floor(y)*W])&&!envProt[Math.floor(x)+Math.floor(y)*W];
    const x=probe.x+bounded(vx*dt,-3,3),y=probe.y+bounded(vy*dt,-3,3);
    if(walk(x,probe.y))probe.x=x;if(walk(probe.x,y))probe.y=y;
  }
  metrics.stepMs+=.1*(performance.now()-t0-metrics.stepMs);
  if(ENV.tick%30===0)refresh();
}
// Discrete legacy coolant remains in the cellular simulation. Inside an already
// submerged habitat it should look like a denser part of the same medium, not
// a second bright ocean sitting at the bottom of the first.
function drawMediumBase(d){
  if(!active||ENV.recoveryRequired||quality==='off'||!ENV.features.realism)return;
  for(let i=0;i<N;i++)if(world[i]===WATER&&!envProt[i]){
    const p=profiles[envRegion[i]];if(!p)continue;const k=i*4;
    const ink=p.softRim ? .035 : .13,keep=p.softRim ? .07 : .15;
    for(let c=0;c<3;c++){const background=palBase[c]+p.rgb[c]*ink;d[k+c]=background*(1-keep)+d[k+c]*keep;}
  }
}
function drawAgents(d){
  if(!active||ENV.recoveryRequired)return;
  const dot=(x,y,a,rgb,weight)=>{
    if(!openAt(x,y,a.r))return;const i=x+y*W;if(envSceneArt?.[i])return;
    const k=i*4;for(let c=0;c<3;c++)d[k+c]+=(rgb[c]-d[k+c])*weight;
    if(envSceneArt)envSceneArt[i]=21;
  };
  for(const a of agents){
    if(!openAt(a.x,a.y,a.r))continue;
    const x=Math.floor(a.x),y=Math.floor(a.y),t=types[a.kind],amp=.43+.43*unit(a.energy),rgb=t.rgb.map(v=>v*amp);
    const reveal=a.entryAge==null?1:unit(a.entryAge/a.entryDuration);
    if(reveal<=0)continue;
    const pixel=(xx,yy,weight)=>dot(xx,yy,a,rgb,weight*reveal);
    pixel(x,y,.88);
    if(a.kind===2){const f=a.entryDir&&a.entryAge<2.5?a.entryDir:Math.cos(a.phase)<0?-1:1;pixel(x-f,y,.55);pixel(x-2*f,y+(Math.sin(a.phase)<0?-1:1),.38);}
    if(a.kind===3){pixel(x-1,y,.56);pixel(x+1,y,.56);pixel(x,y-1,.46);}
    if(a.kind===1){pixel(x,y+1,.42);}
  }
}
function draw(d){
  if(!active||ENV.recoveryRequired)return;
  const t0=performance.now(),field=F(),suspended=field.get(FIELD),cs=field.cs,fw=field.fw;
  const regional=quality==='regional';
  if(regional&&(!mask||mask.length!==N))mask=new Uint8Array(N);
  const realism=quality!=='off'&&ENV.features.realism,flashy=quality!=='off'&&ENV.features.flashy;
  if(!regional&&!realism){syncComposition();return;}
  for(let y=0,i=0;y<H;y++){
    const cy=Math.min(field.fh-1,Math.floor(y/cs))*fw;
    for(let x=0;x<W;x++,i++){
      const r=envRegion[i],p=profiles[r],t=world[i],open=!!p&&!envProt[i]&&(t===EMPTY||t===WATER);
      if(regional)mask[i]=open?r:0;if(!p||envProt[i]||!realism)continue;
      // Canvas reference optics: precise region ownership and no screen-wide tint.
      const h=unit(p.haze*.65+(suspended?.[cy+Math.min(fw-1,Math.floor(x/cs))]||0)*.65),depth=unit((y/H-p.surface)/Math.max(.01,1-p.surface));
      // Smooth the optical transition at the Cove's surface, without altering
      // the exact habitat boundary or any physical cell state.
      const q=p.softRim?unit((y-p.surface*(H-1))/Math.max(3,H*.025)):1;
      const blend=q*q*(3-2*q);
      const k=i*4, weight=(open?1:.38)*blend,atten=depth*p.atten*weight*.55, haze=h*(.12+.24*depth)*weight*.45;
      d[k]=d[k]*(1-atten*.64-haze)+p.rgb[0]*haze;
      d[k+1]=d[k+1]*(1-atten*.34-haze)+p.rgb[1]*haze;
      d[k+2]=d[k+2]*(1-atten*.18-haze)+p.rgb[2]*haze;
      if(open&&flashy&&p.surfaceLight&&depth<.55){const wave=Math.max(0,Math.sin(x*.17+y*.11+ENV.simTime*.7)+Math.sin(x*.077-y*.19-ENV.simTime*.43)-1.35);d[k+1]+=wave*10*(1-depth)*blend;d[k+2]+=wave*14*(1-depth)*blend;}
    }
  }
  syncComposition();metrics.renderMs+=.1*(performance.now()-t0-metrics.renderMs);
}
function action(x,y,mode){
  if(!active||ENV.recoveryRequired)return false;const r=regionAt(x,y);if(!openAt(x,y,r))return false;
  if(mode==='feed'){let total=0;for(let dy=-8;dy<=8;dy+=4)for(let dx=-8;dx<=8;dx+=4)total+=flux('nutrient',x+dx,y+dy,r,.12,'user-feed');metrics.feed+=total;return total>0;}
  if(mode==='disturb'){let total=0;for(let dy=-8;dy<=8;dy+=4)for(let dx=-8;dx<=8;dx+=4)total+=flux(FIELD,x+dx,y+dy,r,.17,'user-disturbance');if(total)metrics.disturbances++;return total>0;}
  return false;
}
// The default un-equipped gesture is deliberately causal, not a decorative ring.
// Disturbance includes a region-confined, expiring jet in the existing fields solver.
function gesture(type,path,dir,power){
  if(!active||ENV.recoveryRequired)return 'Aquatic tools unavailable; rebuild the scene.';
  const p=path[0];if(!p||!openAt(p.x,p.y))return 'Aquatic tool refused — choose open water.';
  if(type==='click')return action(p.x,p.y,'feed')?'Nutrients added to local water.':'Feed refused — local nutrient capacity or boundary.';
  if(type!=='drag')return 'Drag to stir the water.';
  const r=regionAt(p.x,p.y),len=Math.hypot(dir?.x||0,dir?.y||0)||1;
  if(pulses.length>=8){F().removeEmitter(pulses.shift().id);}
  const strength=.18+.14*unit(power||0);
  const id=F().addEmitter('jet',{x:p.x,y:p.y,r:Math.max(8,Math.min(24,H*.16)),ux:(dir?.x||0)/len*strength,uy:(dir?.y||0)/len*strength,region:r,scale:1,on:true});
  pulses.push({id,until:ENV.simTime+2.5});metrics.currentPulses++;
  action(p.x,p.y,'disturb');return 'Local current pulse and suspended-matter disturbance applied.';
}
// Explicit aquatic adapters for manual tools whose legacy implementation only
// moves loose cellular grains or rains from the sky. Auto events are unchanged.
function manualTool(id,type,path,dir,power){
  if(!['vortex','tidal-surge','coolant-rain'].includes(id))return null;
  const p=path[0];if(!p||!openAt(p.x,p.y))return 'Tool refused — choose open water.';
  if(id==='coolant-rain'){
    const r=regionAt(p.x,p.y),x=Math.floor(p.x),y=Math.floor(p.y),radius=2+Math.round(unit(power||0)*3);
    let n=0;for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
      if(dx*dx+dy*dy>radius*radius||!openAt(x+dx,y+dy,r))continue;
      const i=ix(x+dx,y+dy);if(world[i]!==EMPTY)continue;set(x+dx,y+dy,WATER,0);if(world[i]===WATER)n++;
    }
    if(n)ENV.account('water',n,'aquatic:manual-coolant');
    return n?'Coolant introduced locally — '+n+' cells.':'No empty water-region cells available.';
  }
  if(id==='vortex'){
    // Four tangent jets create a bounded circulation disturbance without the
    // existing global vorticity emitter's cross-region footprint.
    const r=regionAt(p.x,p.y),radius=Math.max(5,Math.min(12,H*.08));let count=0;
    for(let k=0;k<4;k++){
      const a=k*Math.PI*.5,x=p.x+Math.cos(a)*radius,y=p.y+Math.sin(a)*radius;
      if(!openAt(x,y,r))continue;
      if(pulses.length>=8)F().removeEmitter(pulses.shift().id);
      const strength=.22+.10*unit(power||0),j=F().addEmitter('jet',{x,y,r:radius,ux:-Math.sin(a)*strength,uy:Math.cos(a)*strength,region:r,scale:1,on:true});pulses.push({id:j,until:ENV.simTime+2.5});count++;
    }
    if(count){metrics.currentPulses+=count;action(p.x,p.y,'disturb');return 'Local circulation pulse applied.';}
  }
  return gesture('drag',path,dir,power);
}
function stats(){
  const reserve=agents.reduce((s,a)=>s+a.energy,0),byKind=types.map((t,i)=>({name:t.name,count:agents.filter(a=>a.kind===i).length}));
  return {active,quality,currentGain,population:agents.length,byKind,reserve,regions:profiles.filter(Boolean).length,invalid:agents.filter(a=>!openAt(a.x,a.y,a.r)||!Number.isFinite(a.energy)||a.energy<0).length,
    balance:active?metrics.initial+metrics.uptake-metrics.respiration-metrics.exported-reserve:0,...metrics,probe:probe?{...probe,environment:local(probe.x,probe.y)}:null};
}
function setProbe(x,y){
  if(!active||ENV.recoveryRequired||!Number.isFinite(x+y)||x<0||y<0||x>=W||y>=H)return false;
  const i=Math.floor(x)+Math.floor(y)*W;if(envProt[i]||![EMPTY,WATER].includes(world[i]))return false;
  probe={x,y,enabled:true};return true;
}
function setQuality(v){if(!['regional','reference','off'].includes(v))return false;quality=v;syncComposition();return true;}
ENV.on('sceneBuild',build,90);ENV.on('sceneLoaded',syncComposition,1100);ENV.on('featureChange',syncComposition,1100);
ENV.on('sceneUnload',retire);ENV.on('reset',retire);ENV.on('alloc',()=>{if(active)retire();},1100);
ENV.on('postStep',stepAquatic,30);ENV.on('render',drawMediumBase,2);ENV.on('render',drawAgents,4);ENV.on('render',draw,15);
ENV.on('overlay',(ctx,s)=>{if(!active||!probe?.enabled)return;ctx.save();ctx.fillStyle=local(probe.x,probe.y).submerged?'#7df6e2':'#ffca91';const x=Math.floor(probe.x),y=Math.floor(probe.y);for(const [dx,dy] of [[-2,-2],[2,-2],[-2,2],[2,2],[-1,-2],[1,-2],[-1,2],[1,2],[-2,-1],[2,-1],[-2,1],[2,1]])ctx.fillRect(Math.round((x+dx)*s),Math.round((y+dy)*s),Math.max(1,Math.round(s)),Math.max(1,Math.round(s)));ctx.restore();},30);
ENV.register('aquatic',{stats,isActive:()=>active,gesture,manualTool,inspect:local,action,setQuality,setProbe,setCurrentGain:v=>{if(Number.isFinite(v))currentGain=bounded(v,0,2);},positions:()=>agents.map(a=>({...a})),maskAt:(x,y)=>openAt(x,y)?regionAt(x,y):0});
function mount(host){
  if(!host||panel?.isConnected)return;panel=document.createElement('div');panel.className='card';panel.id='xo-aquatic';host.append(panel);
  const el=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;panel.append(e);return e;};
  el('div','Aquatic survey · synthetic environmental model').className='card-h';
  const select=el('select','');select.id='xo-aquatic-quality';for(const [v,n] of [['regional','Masked WaterField + regional optics'],['reference','Canvas reference'],['off','No added aquatic optics']])select.append(new Option(n,v));select.onchange=()=>setQuality(select.value);
  el('label','Current forcing ×');const gain=el('input','');gain.type='range';gain.min='0';gain.max='2';gain.step='.1';gain.value='1';gain.oninput=()=>{currentGain=gain.valueAsNumber;};
  const probeBtn=el('button','Toggle survey probe (arrow keys)');probeBtn.className='btn';probeBtn.onclick=()=>{if(probe)probe.enabled=!probe.enabled;keys.clear();refresh();};
  el('p','Player Vibe-pick: click to feed; drag to stir water. LAB: material brushes. Select a survey tool below to override either mode for one click.');
  for(const [mode,name] of [['inspect','Inspect next click'],['feed','Feed at next click'],['disturb','Disturb at next click']]){const b=el('button',name);b.className='btn';b.setAttribute('aria-pressed','false');b.onclick=()=>{
    if(armed===mode){envPointerDisarm();return;}
    envPointerArm({label:name,clear:()=>{armed=false;b.setAttribute('aria-pressed','false');refresh();},apply:(x,y)=>{const ok=mode==='inspect'?setProbe(x,y):action(x,y,mode);refresh();return ok?(mode==='inspect'?'Survey probe positioned.':mode==='feed'?'Nutrients added to local water.':'Suspended matter added to local water.'):'Tool refused — choose eligible open water or unsaturated field.';}});
    armed=mode;b.setAttribute('aria-pressed','true');refresh();
  };}
  const out=el('pre','');out.style.whiteSpace='pre-wrap';out.id='xo-aquatic-status';
  refresh=()=>{panel.hidden=!active;if(!active)return;select.value=quality;const s=stats();out.textContent='Population '+s.population+' / '+MAX+' · '+s.byKind.map(k=>k.count).join(' / ')+'\nUptake '+s.uptake.toFixed(2)+' · feed '+s.feed.toFixed(2)+'\n'+(armed?'Next click: '+armed+'\n':'')+(probe?.enabled?JSON.stringify(s.probe.environment,null,2):'Survey probe off');};

  window.addEventListener('keydown',e=>{if(!active||!probe?.enabled||!e.key.startsWith('Arrow')||e.target.closest?.('input,select,textarea'))return;keys.add(e.key);e.preventDefault();});
  window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>keys.clear());refresh();
}
ENV.on('ui',hosts=>mount(hosts?.env));mount(document.getElementById('envHost'));
// Six distinct authored regimes. Region geometry and existing cell state are authoritative.
const profile=(surface,haze,atten,rgb,nutrient,temp,chem,kinds,count,jets,source,tide=0,surfaceLight=true)=>({surface,haze,atten,rgb,nutrient,temp,chem,kinds,count,jets,source,tide,surfaceLight});
const wetPolicy={dry:false,liquidAllowed:true,aquaticSpawn:true,containment:true,energy:'any'};
const specs=[
 {id:'aquatic-luminous-abyss',name:'Luminous Abyss',look:'Midnight reef',seed:71231,desc:'A deep, dim chemotrophic basin with luminous vents and drifting lantern colonies.',zones:[['abyss',[.02,.08,.98,.94],profile(.08,.18,.85,[14,42,89],.42,.62,.7,[1,1,3,0],160,[[.27,.70,.03,-.21],[.74,.38,-.18,.08]],[.28,.68],0,false)]],floor:.87,roof:true,reef:'vent',color:[80,125,190],light:'none'},
 {id:'aquatic-spectral-reef',name:'Spectral Reef',look:'Amber depths',seed:71232,desc:'A clear, brightly lit shelf supports branching reef flora and resource-seeking shoals.',zones:[['reef',[.02,.16,.98,.96],profile(.16,.06,.26,[22,111,137],.55,.44,.25,[0,2,3],132,[[.25,.44,.22,.02],[.75,.68,-.16,-.03]],[.23,.44])]],floor:.82,reef:'reef',color:[160,245,221],light:'top'},
 {id:'aquatic-tidal-estuary',name:'Tidal Estuary',look:'Amber depths',seed:71233,desc:'A shallow turbid inlet bordered by an exposed dry bank; oscillatory jets stir suspended matter.',zones:[['estuary',[.02,.39,.75,.96],profile(.39,.72,.52,[106,95,49],.65,.54,.22,[0,2,0,3],118,[[.28,.54,.22,.03]],[.24,.55],16)]],floor:.76,estuary:true,reef:'mat',color:[252,219,154],light:'top'},
 {id:'aquatic-plankton-weather',name:'Plankton Weather',look:'Midnight reef',seed:71234,desc:'An open water column with opposed currents and resource patches that organise pelagic populations.',zones:[['pelagic',[.02,.1,.98,.95],profile(.10,.22,.48,[32,100,133],.50,.42,.15,[0,0,2,1],270,[[.24,.33,.28,.12],[.72,.61,-.22,-.1]],[.22,.33],26)]],floor:.93,reef:'drift',color:[115,202,251],light:'side'},
 {id:'aquatic-submerged-facility',name:'Submerged Facility',look:'Midnight reef',seed:71235,desc:'Two isolated culture chambers with contrasting turbidity and a dry utility corridor.',zones:[['clear-chamber',[.05,.20,.45,.88],profile(.20,.04,.28,[20,90,121],.45,.38,.18,[0,2,3],75,[[.23,.44,.18,.03]],[.23,.44])],['dark-chamber',[.55,.20,.95,.88],profile(.20,.66,.62,[92,44,74],.62,.64,.8,[1,3,1],90,[[.74,.58,-.16,-.14]],[.74,.58],0,false)]],floor:.90,facility:true,reef:'reef',color:[174,224,255],light:'top'},
 {id:'aquatic-vortex-garden',name:'Vortex Garden',look:'Midnight reef',seed:71236,desc:'An obstacle garden of alternating circulation jets, coral ridges and bright drifting colonies.',zones:[['garden',[.02,.10,.98,.96],profile(.10,.25,.40,[27,80,126],.58,.52,.52,[0,1,2,3],190,[[.35,.25,.25,0],[.68,.41,0,.25],[.62,.73,-.25,0],[.30,.61,0,-.25]],[.35,.25])]],floor:.87,vortex:true,reef:'kelp',color:[156,214,254],light:'top'}
];
for(const s of specs)SC.define({id:s.id,name:s.name,version:1,seed:s.seed,look:s.look,location:'Synthetic aquatic laboratory',variant:s.name,cls:'EXPERIMENTAL',evidence:'engineered',fluid:'water',description:s.desc,
 notes:['Authored submerged habitat is a dimensionless medium; discrete coolant cells are a separate material.', 'Existing field transport and ecology; no calibrated hydrodynamics.'],
 params:{gravityMode:0,gravSolid:.04,gravWater:.018,coolantTrickleOn:0,coolantEvapRate:0,crDrink:0,crCap:24,crSpawn:.006,fireOn:0,plasmaOn:0,waterQuality:2,waterStrength:.65,pbrOn:0},
 policy:{dry:true,liquidAllowed:false,aquaticSpawn:false,containment:true,energy:'dry'},features:['aquatic-regions','bounded-biomass','physical-fields','masked-optics'],
 spawn:{critters:{driftjelly:2,pixelfry:3,sparkshrimp:2,
    ...(['aquatic-spectral-reef','aquatic-tidal-estuary','aquatic-vortex-garden','aquatic-submerged-facility'].includes(s.id)?
      {seahorse:2,starfish:1.8,angelfish:2.5,bugeyedgoldfish:2.5}:{})},genomes:['xenocoral','glassroot','Dragonfold kelp']},
 env:{light:{mode:s.light,dir:s.light==='side'?[1,.25]:[0,1],color:s.color,intensity:s.light==='none'?.1:.9},optics:{attenuation:.12,haze:0,scatter:0,particles:0,caustics:0},devices:s.facility?[{type:'lamp',x:.23,y:.30,r:.2,rate:.7,region:'clear-chamber'},{type:'heater',x:.75,y:.68,r:.12,rate:.18,budget:100,region:'dark-chamber'}]:[]},
 build(c){
   const floor=c.curve(u=>s.floor+(s.estuary?-.34*Math.max(0,(u-.55)/.45):.028*Math.sin(u*12)),.022,4);
   c.below(floor,ROCK,'basalt');c.band(u=>floor(u)-.017,floor,SOIL,'sediment');c.rect(0,.975,1,1,ROCK,'bedrock',{protect:true});
   if(s.roof){c.iceRoof({base:.08,amp:.025,freq:4,sub:'ice',protect:true});for(const u of [.26,.72])c.chimney(u,{height:.24,width:.023,sub:'mineral'});}
   if(s.facility){for(const u of [.03,.47,.53,.97])c.rect(u,.16,u+.018,.92,ROCK,'metal',{protect:true});c.rect(.03,.16,.97,.18,ROCK,'glass',{protect:true});c.rect(.03,.90,.97,.92,ROCK,'metal',{protect:true});}
   if(s.vortex)for(const [u,v,rx,ry] of [[.35,.5,.04,.12],[.65,.58,.06,.1],[.5,.78,.09,.05]])c.ellipse(u,v,rx,ry,ROCK,'mineral',{protect:true});
   for(const [id,b,p] of s.zones){
     const r=c.region({id,name:id.replaceAll('-',' '),kind:'aquatic-water',bbox:b,policy:wetPolicy,local:{aquatic:p}},{rect:b,only:t=>t!==ROCK});
     c.pool(b[0],b[2],{fraction:s.facility?.045:.10,within:r,region:r,minY:b[1],maxY:b[3]});
     const spots=Array.from({length:s.facility?3:9},(_,k)=>({x:b[0]+(b[2]-b[0])*(k+1)/(s.facility?4:10),style:s.reef,g:c.genome(s.reef==='vent'?'glassroot':s.reef==='kelp'?'Dragonfold kelp':'xenocoral'),scale:s.reef==='drift'?.5:1,rounds:2}));
     for(const q of spots){const x=c.X(q.x),y=s.reef==='drift'?c.Y(.22+c.rng.float()*.5):c.soilAt(x,c.Y(b[1]));if(y!=null&&c.layers.region[c.idx(x,y)]===r)c.colony(x,y,{g:q.g,style:q.style,size:Math.round(Math.sqrt(c.N)*.55*q.scale)});}
     for(let k=0;k<3;k++)c.critter(c.X(b[0]+(b[2]-b[0])*(k+1)/4),c.Y(b[1]+(b[3]-b[1])*.35),k===0?'driftjelly':'pixelfry',{region:r});
      if(s.id==='aquatic-spectral-reef'){
        for(const [u,v,id] of [[.23,.56,'seahorse'],[.43,.38,'angelfish'],[.65,.42,'bugeyedgoldfish'],[.78,.77,'starfish']])
          c.critter(c.X(u),c.Y(v),id,{region:r});
      }
   }
 }
});


// Critter Cove is an authored fantasy aquarium, not a claim of biological compatibility.
// The roster is the same native sprite catalogue used by the placement picker.
const coveCast=crTypes.filter(t=>t.reefCritter);
SC.define({
  id:'aquatic-critter-cove',name:'Critter Cove',version:2,seed:71237,
  look:'Amber depths',location:'Xenocean fantasy aquarium',variant:'Sixteen-species aquarium',
  cls:'EXPERIMENTAL',evidence:'engineered',fluid:'water',
  description:'A calm, colourful aquarium with all sixteen new pixel-art companions, open swimming lanes, kelp and a flat sandy seabed.',
  notes:['Fantasy mixed-species aquarium; not real-world fishkeeping guidance.','Predation and era retirements are off by default to preserve the collection.'],
  params:{gravityMode:0,gravSolid:.04,gravWater:.018,coolantTrickleOn:0,coolantEvapRate:0,
    crOn:1,crCap:64,crSpawn:.012,crDrain:0,crDrink:0,crHunt:0,eraOn:0,crSpeed:.85,
    fireOn:0,plasmaOn:0,pixelTheme:0,waterQuality:2,waterStrength:.52,pbrOn:0,
    crRimLight:.42,surfaceEdge:.12,surfaceStrength:.42,shoreFoamStrength:.16,
    waterEdgeStrength:.15,waterHighlightStrength:.72},
  policy:{dry:true,liquidAllowed:false,aquaticSpawn:false,containment:true,energy:'dry'},
  features:['aquatic-regions','bounded-biomass','physical-fields','masked-optics','reef-companions'],
  spawn:{critters:Object.fromEntries(coveCast.map(t=>[t.id,t.spawnWeight])),genomes:['xenocoral','glassroot','Dragonfold kelp']},
  target:{actors:[16,40]},
  env:{light:{mode:'top',dir:[0,1],color:[185,233,255],intensity:.85},
    optics:{attenuation:.08,haze:0,scatter:0,particles:0,caustics:0}},
  build(c){
    const floor=c.Y(.88);
    c.rect(0,.90,1,1,ROCK,'basalt');c.rect(0,.88,1,.90,SOIL,'sediment');
    c.rect(0,.98,1,1,ROCK,'bedrock',{protect:true});
    const bbox=[0,.07,1,.90];
    const r=c.region({id:'cove',name:'Critter Cove water',kind:'aquatic-water',bbox,policy:wetPolicy,
      local:{aquatic:{...profile(.07,.035,.18,[19,86,112],.65,.50,.30,[0,2,3],72,
        [[.25,.4,.07,.015],[.75,.65,-.06,-.015]],[.5,.35]),softRim:true}}},{rect:bbox,only:t=>t!==ROCK});
    c.pool(0,1,{fraction:.05,within:r,region:r,minY:.07,maxY:.88});
    // Keep the centre and both crawling lanes open. Sparse decorative colonies at the ends.
    for(const [u,g,style] of [[.035,'Dragonfold kelp','kelp'],[.095,'xenocoral','reef'],[.905,'xenocoral','reef'],[.965,'Dragonfold kelp','kelp']]){
      const x=c.X(u),y=c.soilAt(x,c.Y(.65));
      if(y!=null)c.colony(x,y,{g:c.genome(g),style,size:Math.max(8,Math.round(Math.sqrt(c.N)*.10))});
    }
    const swimmers=coveCast.filter(t=>t.kind!=='crawler'),bottom=coveCast.filter(t=>t.kind==='crawler');
    // Explicit deferred admissions. Check both facing footprints before handing off
    // to the ordinary scene loader; no bypass of ecology, protection or actor caps.
    const fits=(t,x,y)=>t.pixels.every(p=>[p.x,t.w-1-p.x].every(px=>{
      const xx=x-t.ox+px,yy=y-t.oy+p.y;
      return c.inb(xx,yy)&&c.open(xx,yy)&&c.layers.region[c.idx(xx,yy)]===r&&!c.layers.prot[c.idx(xx,yy)];
    }));
    const place=(t,x,y,ground=false)=>{
      for(let k=0;k<Math.max(1,c.W);k++){
        const dx=k===0?0:(k%2?1:-1)*Math.ceil(k/2);
        const xx=x+dx;
        if(fits(t,xx,y)&&(!ground||Array.from({length:t.w},(_,i)=>c.get(xx-t.ox+i,y+t.bottom+1)).some(v=>v!==EMPTY&&v!==WATER))){
          c.critter(xx,y,t.id,{region:r});return;
        }
      }
      // The normal bounded loader can still seek a nearby valid position.
      c.critter(x,y,t.id,{region:r});
    };
    // Start with neighbours in thematic habitats, not a uniform grid.
    const slots={seahorse:[.15,.43],angelfish:[.44,.30],bugeyedgoldfish:[.70,.48],
      pufferfish:[.83,.45],clownloach:[.30,.73],clownfish:[.22,.49],catfish:[.40,.75],
      ratfish:[.68,.69],mossballfish:[.15,.25],skunkclown:[.31,.43],
      threebandanemonefish:[.23,.60],guppy:[.55,.32],nanoshark:[.74,.22],decactopus:[.86,.68]};
    for(const t of swimmers){const [u,v]=slots[t.id];place(t,c.X(u),c.Y(v));}
    for(let k=0;k<bottom.length;k++){
      const t=bottom[k];place(t,c.X(.26+.48*(k+.5)/bottom.length),floor-1-t.bottom,true);
    }
    // Seven extra individuals give real companion groups at startup.
    for(const [id,u,v] of [['angelfish',.49,.23],['guppy',.61,.25],['guppy',.59,.40],
      ['clownfish',.15,.55],['clownloach',.21,.71],['bugeyedgoldfish',.61,.53],
      ['mossballfish',.23,.22]]){
      const t=coveCast.find(s=>s.id===id);place(t,c.X(u),c.Y(v));
    }
  }
});
