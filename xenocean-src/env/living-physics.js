// LIVING-ENVIRONMENT-RENAISSANCE-002 — bounded organism/material interaction.
// Native falling-sand movement and creature collision remain authoritative.
// Velocities are the engine's cells/tick units; impulses are illustrative forces,
// integrated over simulated seconds, not calibrated hydrodynamics. There is no
// claim of momentum conservation: animal propulsion is an explicit energy input.
// No global function wrapping. Core calls afterMove once after native movement.
const DEFAULTS = Object.freeze({wakes:true, sediment:true, resourceTransport:true,
  strength:1, maxWrites:512, maxSediment:24, maxActors:512, maxVelocity:1.2});
const settings = {...DEFAULTS};
const finite = (n,f=0) => Number.isFinite(n) ? n : f;
const bound = (n,a,b) => Math.max(a,Math.min(b,finite(n,a)));
let forced = null, generation = 1, cursor = 0, lastTick = -1, states = new WeakMap();
let transportTime=0;
let dw=0,dh=0,disturbance=new Float32Array(0),disturbanceOn=new Uint8Array(0),disturbanceCells=new Int32Array(0),disturbanceCount=0;
let ow=0,occupied=new Uint32Array(0),occupancyGeneration=0,currentCast=null;
const DCS=8, HASH=8192, stamps=new Uint32Array(HASH), keys=new Int32Array(HASH), kickX=new Float32Array(HASH), kickY=new Float32Array(HASH);
const STENCIL_X=Int8Array.of(-1,0,1,-1,0,1,-1,0,1), STENCIL_Y=Int8Array.of(-1,-1,-1,0,0,0,1,1,1);
const SAMPLE_X=Int8Array.of(0,1,-1,0,0,1,-1,1,-1), SAMPLE_Y=Int8Array.of(0,0,0,1,-1,1,1,-1,-1);
const sense={wet:0,fraction:0,u:0,v:0,gx:0,gy:0,disturbance:0,disturbanceX:0,disturbanceY:0,nutrient:0};
const metrics={};
function resetMetrics(){Object.assign(metrics,{ticks:0,actorsVisited:0,wakeEvents:0,liquidWrites:0,
  liquidWritesThisTick:0,peakWrites:0,sedimentMoves:0,dryMoves:0,sedimentThisTick:0,
  resourcePairs:0,resourceMoved:0,resourceDrift:0,refusedProtection:0,refusedBoundary:0,
  budgetDeferred:0,peakVelocity:0,sensed:0,impulseX:0,impulseY:0,impulseMagnitude:0,
  motionWork:0,ms:0,wakeMs:0,sedimentMs:0,transportMs:0});}
resetMetrics();
const active=()=>{
  if(forced!==null)return forced;
  const q=ENV.scene?.env?.living??ENV.scene?.living;
  return !!q&&(typeof q!=='object'||q.enabled!==false);
};
function setOption(k,v){
  if(k==='enabled'){forced=!!v;return true;}
  k=({wakeStrength:'strength',wakeBudget:'maxWrites',sedimentBudget:'maxSediment'})[k]||k;
  if(!(k in DEFAULTS))return false;
  if(typeof DEFAULTS[k]==='boolean')settings[k]=!!v;
  else if(k==='strength')settings[k]=bound(v,0,2);
  else if(k==='maxVelocity')settings[k]=bound(v,.05,1.8);
  else if(k==='maxWrites')settings[k]=Math.round(bound(v,0,2048));
  else if(k==='maxSediment')settings[k]=Math.round(bound(v,0,128));
  else if(k==='maxActors')settings[k]=Math.round(bound(v,16,2048));
  return true;
}
function configure(o={}){for(const k of Object.keys(o))setOption(k,o[k]);return {...settings};}
function allocate(){
  dw=Math.ceil(W/DCS);dh=Math.ceil(H/DCS);
  disturbance=new Float32Array(dw*dh);disturbanceOn=new Uint8Array(dw*dh);disturbanceCells=new Int32Array(dw*dh);
  ow=Math.ceil(W/2);occupied=new Uint32Array(ow*Math.ceil(H/2));
  reset();
}
function reset(){
  cursor=0;lastTick=-1;states=new WeakMap();generation=1;stamps.fill(0);
  disturbance.fill(0);disturbanceOn.fill(0);disturbanceCount=0;resetMetrics();
  occupied.fill(0);occupancyGeneration=0;currentCast=null;
}
function sceneReset(){forced=null;Object.assign(settings,DEFAULTS);configure(ENV.scene?.env?.living||{});reset();}
const at=(x,y)=>Number.isFinite(x+y)&&x>=0&&y>=0&&x<W&&y<H ? Math.floor(x)+Math.floor(y)*W : -1;
function sameDomain(a,b){
  if(a<0||b<0||a>=N||b>=N)return false;
  const ar=envRegion[a],br=envRegion[b];
  return ar===br||(!ENV.regions[ar]?.policy?.containment&&!ENV.regions[br]?.policy?.containment);
}
function writable(i,anchor){
  if(i<0||i>=N||envProt[i]){metrics.refusedProtection++;return false;}
  if(!sameDomain(anchor,i)||envEco?.writeAllowed&&!envEco.writeAllowed(i,envRegion[anchor])){metrics.refusedBoundary++;return false;}
  return true;
}
function clearSegment(x,y,xx,yy,anchor,waterOnly=false){
  const steps=Math.ceil(Math.max(Math.abs(xx-x),Math.abs(yy-y)));
  for(let j=1;j<=steps;j++){
    const i=at(Math.round(x+(xx-x)*j/steps),Math.round(y+(yy-y)*j/steps));
    if(i<0||envProt[i]||!sameDomain(anchor,i)||(waterOnly?world[i]!==WATER:world[i]!==EMPTY&&world[i]!==WATER))return false;
  }return true;
}
function disturbanceAt(x,y){
  if(x<0||y<0||x>=W||y>=H)return 0;
  return disturbance[Math.floor(x/DCS)+Math.floor(y/DCS)*dw]||0;
}
function stir(x,y,amount){
  if(x<0||y<0||x>=W||y>=H||!(amount>0))return;
  const k=Math.floor(x/DCS)+Math.floor(y/DCS)*dw;
  if(!disturbanceOn[k]){disturbanceOn[k]=1;disturbanceCells[disturbanceCount++]=k;}
  disturbance[k]=Math.min(1,disturbance[k]+amount);
}
function decay(dt){
  const keep=Math.exp(-dt*.72);let n=0;
  for(let j=0;j<disturbanceCount;j++){
    const k=disturbanceCells[j],v=disturbance[k]*keep;
    if(v<.0005){disturbance[k]=0;disturbanceOn[k]=0;}
    else{disturbance[k]=v;disturbanceCells[n++]=k;}
  }disturbanceCount=n;
}
// Sample actual WATER, not an authored floor curve or the visual aquatic mask.
// A caller-owned output object avoids allocations in the intelligence hot path.
function sampleAt(x,y,rOrOut=4,out,details=true){
  const r=typeof rOrOut==='object'?4:bound(rOrOut,1,16);
  out=(typeof rOrOut==='object'?rOrOut:out)||{};
  let n=0,u=0,v=0,gx=0,gy=0;
  const ax=Math.floor(x),ay=Math.floor(y),anchor=at(ax,ay);
  if(anchor>=0)for(let k=0;k<9;k++){
    const xx=Math.round(ax+SAMPLE_X[k]*r),yy=Math.round(ay+SAMPLE_Y[k]*r),i=at(xx,yy);
    if(i<0||world[i]!==WATER||!sameDomain(anchor,i)||!clearSegment(ax,ay,xx,yy,anchor))continue;
    n++;u+=finite(vx[i]);v+=finite(vy[i]);gx+=SAMPLE_X[k];gy+=SAMPLE_Y[k];
  }
  out.wet=out.fraction=n/9;out.u=n?u/n:0;out.v=n?v/n:0;out.gx=gx/9;out.gy=gy/9;
  out.disturbance=disturbanceAt(ax,ay);
  out.disturbanceX=out.disturbanceY=0;
  // Four coarse-neighbour probes point only toward reachable quieter space.
  // A strong stimulus across a wall must not invent an escape path through it.
  // Liquid transport opts out because it needs velocity, not behavioral detail.
  if(details&&anchor>=0&&out.disturbance>.001)for(let k=1;k<=4;k++){
    const xx=ax+SAMPLE_X[k]*DCS,yy=ay+SAMPLE_Y[k]*DCS,i=at(xx,yy);
    if(i<0||!sameDomain(anchor,i)||!clearSegment(ax,ay,xx,yy,anchor))continue;
    const lower=Math.max(0,out.disturbance-disturbanceAt(xx,yy));
    out.disturbanceX+=SAMPLE_X[k]*lower;out.disturbanceY+=SAMPLE_Y[k]*lower;
  }
  const f=ENV.modules.fields;
  out.nutrient=anchor>=0&&f?.active&&f.has?.('nutrient')?bound(f.at('nutrient',x,y),0,1):0;
  metrics.sensed++;return out;
}
const sample=(c,out)=>sampleAt(c.x,c.y,Math.max(2,Math.min(8,(c.s?.w||8)*.35)),out);
function profile(c){return ENV.modules.organisms?.profileFor?.(c.s)||c.s?.livingProfile||null;}
function activeLife(c){const o=ENV.modules.organisms;return o?.handles&&!o.handles(c)?null:c.living;}
function state(c){let s=states.get(c);if(!s){s={lastWake:ENV.simTime,lastSediment:ENV.simTime,wakes:0,writes:0,sediment:0};states.set(c,s);}return s;}
// A fixed open-addressed scratch table tracks the cumulative per-cell kick for
// this tick. O(maxWrites) storage/work; no grid scan or per-write allocation.
function slot(i){
  let k=(Math.imul(i,2654435761)>>>0)&(HASH-1);
  while(stamps[k]===generation&&keys[k]!==i)k=(k+1)&(HASH-1);
  if(stamps[k]!==generation){stamps[k]=generation;keys[k]=i;kickX[k]=kickY[k]=0;}
  return k;
}
// Do not clamp down a larger velocity introduced by the native engine. A living
// impulse cannot increase it further; inward impulses can dissipate it normally.
function boundedAdd(v,d,lo,hi){return Math.max(Math.min(v,lo),Math.min(Math.max(v,hi),v+d));}
function impulse(i,dx,dy,dt){
  const k=slot(i),limit=.30*Math.min(2,dt*30);
  const nx=bound(kickX[k]+dx,-limit,limit),ny=bound(kickY[k]+dy,-limit,limit);
  dx=nx-kickX[k];dy=ny-kickY[k];kickX[k]=nx;kickY[k]=ny;
  const x0=finite(vx[i]),y0=finite(vy[i]),side=Math.min(settings.maxVelocity,Math.max(0,finite(P.vMaxSide,settings.maxVelocity))),
    up=Math.min(settings.maxVelocity,Math.max(0,finite(P.vMaxUp,settings.maxVelocity))),down=Math.min(settings.maxVelocity,Math.max(0,finite(P.vMaxDown,settings.maxVelocity)));
  vx[i]=boundedAdd(x0,dx,-side,side);vy[i]=boundedAdd(y0,dy,-up,down);
  const ax=vx[i]-x0,ay=vy[i]-y0;
  metrics.impulseX+=ax;metrics.impulseY+=ay;metrics.impulseMagnitude+=Math.hypot(ax,ay);
  metrics.motionWork+=Math.max(0,(vx[i]*vx[i]+vy[i]*vy[i]-x0*x0-y0*y0)*.5);
  metrics.peakVelocity=Math.max(metrics.peakVelocity,Math.hypot(vx[i],vy[i]));
}
// Physical wake replaces neither propulsion nor liquid dynamics. A tail/jet
// pushes backwards, lateral fin lobes cancel, and pumping/pulsing is a dipole.
function wake(c,p,s,dt){
  const mode=p.wake||'tail';if(mode==='none')return false;
  const speed=Math.hypot(finite(c.vx),finite(c.vy)),pumping=mode==='pump'||mode==='pulse';
  const life=activeLife(c),effort=bound(life?.effort??(.18+speed),0,1.5);
  let ux=finite(life?.propulsionX),uy=finite(life?.propulsionY),norm=Math.hypot(ux,uy);
  // Net displacement can be tiny while fins actively paddle, particularly for
  // large slow filter feeders or stationkeeping against a current. Persistent
  // propulsion and effort describe that work; passive resting still injects none.
  if((speed<.018&&!pumping&&(!life||norm<.001))||effort<.018)return false;
  const period=mode==='jet'?.15:mode==='pulse'?.18:.10,elapsed=ENV.simTime-s.lastWake;
  if(elapsed+1e-9<period)return false;
  // Backlogged actors receive bounded effort, with the missed work reported;
  // an overloaded cast never releases a large delayed impulse burst.
  const integrated=Math.min(elapsed,period*2);
  if(elapsed>period*2+dt)metrics.budgetDeferred++;
  s.lastWake=ENV.simTime;
  if(norm<.001){ux=speed>.018?finite(c.vx)/speed:Math.cos(finite(c.heading));uy=speed>.018?finite(c.vy)/speed:Math.sin(finite(c.heading));}
  else{ux/=norm;uy/=norm;}
  const r=Math.max(2,Math.min(8,(c.s.ox||c.s.w*.5||4)*.80)),centerX=c.x-ux*r,centerY=c.y-uy*r,
    strength=bound(p.impulse??.12,0,1)*settings.strength*integrated*2.6*effort,
    anchor=at(c.x,c.y),phase=Math.sin(finite(c.age)*9+finite(c.motionPhase));
  if(anchor<0||!(strength>0))return false;
  let writes=0;
  for(let k=0;k<9&&metrics.liquidWritesThisTick<settings.maxWrites;k++){
    const sk=settings.maxWrites<9?(k+s.wakes)%9:k;
    const a=STENCIL_X[sk],b=STENCIL_Y[sk],xx=Math.round(centerX+ux*a*2-uy*b*2),yy=Math.round(centerY+uy*a*2+ux*b*2),i=at(xx,yy);
    if(i<0||world[i]!==WATER||!writable(i,anchor)||ENV.policyAt?.(i)?.dry||!clearSegment(c.x,c.y,xx,yy,anchor))continue;
    let along=mode==='jet'?-1.6:mode==='fin'||mode==='wing'?-.55:-.9,side=b*.32;
    if(mode==='fin'||mode==='wing')side=b*.8*phase;
    if(mode==='pump'){along=-b*.65;side=a*.9;}
    if(mode==='pulse'){along=a*.75;side=b*.75;}
    let dx=(ux*along-uy*side)*strength,dy=(uy*along+ux*side)*strength;
    if(mode==='stir')dy-=strength*.40;
    impulse(i,dx,dy,dt);metrics.liquidWritesThisTick++;metrics.liquidWrites++;writes++;
  }
  if(writes){s.wakes++;s.writes+=writes;metrics.wakeEvents++;stir(centerX,centerY,Math.min(.15,strength*1.2));
    if(settings.resourceTransport){const t=performance.now();transport(centerX,centerY,integrated,anchor);transportTime+=performance.now()-t;}
  }
  return writes>0;
}
function granular(i){
  if(i<0||i>=N||(world[i]!==SOIL&&world[i]!==SAND)||envProt[i])return false;
  const sub=envSub[i];return !sub||ENV.subHas(sub,'granular');
}
function exchange(a,b){
  // Region/protection layers are spatial ownership; material state moves.
  for(const layer of [world,age,wet,sun,gene,vx,vy,moved,burnTimer,envSub]){
    const q=layer[a];layer[a]=layer[b];layer[b]=q;
  }
}
// Lazily stamp conservative 2x2 actor bounds once on a sediment-active tick.
// This avoids depositing spoil inside any native collision footprint without
// an all-pairs scan for each grain. It is derived occupancy, not actor authority.
function actorOccupied(x,y){
  if(occupancyGeneration!==generation){
    occupancyGeneration=generation;
    for(const c of currentCast||[]){
      if(c.dead||c.fade||!Number.isFinite(c.x+c.y))continue;
      const x0=Math.max(0,Math.floor((Math.floor(c.x)-c.s.ox)/2)),y0=Math.max(0,Math.floor((Math.floor(c.y)-c.s.oy)/2)),
        x1=Math.min(ow-1,Math.floor((Math.floor(c.x)-c.s.ox+c.s.w-1)/2)),y1=Math.min(Math.ceil(H/2)-1,Math.floor((Math.floor(c.y)-c.s.oy+c.s.h-1)/2));
      for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++)occupied[xx+yy*ow]=generation;
    }
  }
  return occupied[Math.floor(x/2)+Math.floor(y/2)*ow]===generation;
}
// The grain and the displaced water/air exchange complete records. No deletion,
// material creation, structural excavation or hidden sediment reservoir.
function sediment(c,p,s,dt){
  if(!p.sediment||p.sediment==='none'||!settings.maxSediment)return false;
  const now=ENV.simTime,period=p.sediment==='burrow'?.26:.40;
  if(now-s.lastSediment+1e-9<period)return false;
  s.lastSediment=now;
  const life=activeLife(c);if(life?.activity==='rest'||life?.activity==='shelter')return false;
  const anchor=at(c.x,c.y),x=Math.floor(c.x),y=Math.floor(c.y+(c.s.bottom||1)),facing=c.facing<0?-1:1;
  if(anchor<0)return false;
  const dry=ENV.policyAt?.(anchor)?.dry||ENV.modules.dry?.isDry?.(anchor)||false;
  let a=-1,b=-1;
  // Bounded contact neighbourhood. Native dry excavators own cohesive walls;
  // this mechanism only clears loose spoil at their feet/mouth and makes tracks.
  for(let k=0;k<12;k++){
    const dx=(k%4)-1,dy=1+Math.floor(k/4),i=at(x+dx*facing,y+dy);
    if(!granular(i)||!sameDomain(anchor,i))continue;
    const sx=i%W,sy=Math.floor(i/W);
    for(let j=0;j<10;j++){
      const tx=sx+(j<5?-facing:facing)*(2+j%5),ty=sy-1-(j%2),q=at(tx,ty);
      if(q<0||envProt[q]||(world[q]!==EMPTY&&world[q]!==WATER))continue;
      if(actorOccupied(tx,ty))continue;
      if(dry&&world[q]!==EMPTY)continue;
      if(!dry&&world[q]!==WATER)continue;
      if(!writable(i,anchor)||!writable(q,anchor)||!sameDomain(i,q)||envEco?.canMove&&!envEco.canMove(i,q))continue;
      // Do not reach through a structural roof into a disconnected pocket.
      const middle=at(sx,sy-1);if(middle<0||envProt[middle]||(world[middle]!==EMPTY&&world[middle]!==WATER&&middle!==q)||!clearSegment(sx,sy-1,tx,ty,anchor))continue;
      a=i;b=q;break;
    }if(a>=0)break;
  }
  if(a<0)return false;
  exchange(a,b);
  // Modest displacement velocity lets ordinary gravity/collision deposit it.
  vx[b]=bound(vx[b]-facing*.12,-.45,.45);vy[b]=bound(vy[b]-(dry?.16:.24),-.45,.45);
  s.sediment++;metrics.sedimentMoves++;metrics.sedimentThisTick++;if(dry)metrics.dryMoves++;
  stir(b%W,Math.floor(b/W),dry?.18:.28);
  ENV.account('living.sediment',0,dry?'dry-full-record-exchange':'wet-full-record-exchange');
  return true;
}
// Redistribute an existing coarse nutrient quantity along sampled liquid flow.
// A paired transfer is conservative apart from measured Float32 round-off. This
// is local entrainment, not a replacement for fields' regional flow solver.
function transport(x,y,elapsed,anchor){
  const f=ENV.modules.fields;if(!f?.active||!f.has?.('nutrient'))return;
  sampleAt(x,y,2,sense,false);if(sense.wet<.2)return;
  const mag=Math.hypot(sense.u,sense.v);if(mag<.002)return;
  const horizontal=Math.abs(sense.u)>=Math.abs(sense.v),delta=horizontal?Math.sign(sense.u):Math.sign(sense.v),cs=f.cs;
  const ax=Math.floor(x/cs)*cs+Math.floor(cs*.5),ay=Math.floor(y/cs)*cs+Math.floor(cs*.5),
    bx=ax+(horizontal?delta*cs:0),by=ay+(horizontal?0:delta*cs),a=at(ax,ay),b=at(bx,by);
  if(a<0||b<0||world[a]!==WATER||world[b]!==WATER||!writable(a,anchor)||!writable(b,anchor)||!sameDomain(a,b))return;
  for(let k=1;k<cs;k++){
    const i=at(ax+(horizontal?delta*k:0),ay+(horizontal?0:delta*k));
    if(i<0||world[i]!==WATER||envProt[i]||!sameDomain(a,i))return;
  }
  const arr=f.get('nutrient'),ca=f.coarseIndex(ax,ay),cb=f.coarseIndex(bx,by);
  if(ca<0||cb<0||ca===cb||ca>=arr.length||cb>=arr.length)return;
  const owners=f.masks?.().region;
  if(owners&&(owners[ca]!==envRegion[a]||owners[cb]!==envRegion[b]))return;
  const va=arr[ca],vb=arr[cb],amount=Math.min(va,1-vb,Math.max(0,mag*elapsed*.18*va));if(!(amount>0))return;
  arr[ca]=va-amount;const removed=va-arr[ca];arr[cb]=vb+removed;const added=arr[cb]-vb;
  metrics.resourcePairs++;metrics.resourceMoved+=removed;metrics.resourceDrift+=added-removed;
  ENV.account('field.nutrient',-removed,'living:transport-out');ENV.account('field.nutrient',added,'living:transport-in');
}
function afterMove(actors,dt){
  if(!active()||!P.crOn||ENV.features.abiotic||lastTick===ENV.tick)return;
  lastTick=ENV.tick;dt=bound(dt,0,.2);if(!dt)return;
  const started=performance.now();metrics.ticks++;metrics.liquidWritesThisTick=metrics.sedimentThisTick=0;transportTime=0;
  if(++generation===0xffffffff){generation=1;stamps.fill(0);}decay(dt);
  if(!(P.crSpeed>0)||!actors.length)return;
  currentCast=actors;
  const n=actors.length,cap=Math.min(n,settings.maxActors),start=cursor%n;
  let used=0,wakeTime=0,sedimentTime=0;
  for(;used<cap;used++){
    const index=(start+used)%n,c=actors[index];if(c.dead||c.fade||!Number.isFinite(c.x+c.y))continue;
    const p=profile(c);if(!p)continue;
    metrics.actorsVisited++;const s=state(c);
    if(settings.wakes&&metrics.liquidWritesThisTick<settings.maxWrites){const t=performance.now();wake(c,p,s,dt);wakeTime+=performance.now()-t;}
    if(settings.sediment&&metrics.sedimentThisTick<settings.maxSediment){const t=performance.now();sediment(c,p,s,dt);sedimentTime+=performance.now()-t;}
    // Resume from the next actor on the next tick, preventing prefix privilege.
    // Reserve a complete nine-cell stencil whenever the configured budget
    // allows one. Otherwise an even cast with a 10-write budget would forever
    // give alternate animals nine writes and one write, despite equal events.
    const wakeFull=settings.wakes&&settings.maxWrites>0&&(metrics.liquidWritesThisTick>=settings.maxWrites||settings.maxWrites>=9&&metrics.liquidWritesThisTick>settings.maxWrites-9);
    if(wakeFull||settings.sediment&&settings.maxSediment>0&&metrics.sedimentThisTick>=settings.maxSediment){used++;break;}
  }
  cursor=(start+(used===n?1:Math.max(1,used)))%n;
  if(used<n)metrics.budgetDeferred+=n-used;
  metrics.peakWrites=Math.max(metrics.peakWrites,metrics.liquidWritesThisTick);
  metrics.wakeMs+=(wakeTime-transportTime-metrics.wakeMs)*.05;metrics.sedimentMs+=(sedimentTime-metrics.sedimentMs)*.05;
  metrics.transportMs+=(transportTime-metrics.transportMs)*.05;
  metrics.ms+=(performance.now()-started-metrics.ms)*.05;
  currentCast=null;
}
const api={settings,config:settings,options:settings,configure,setOption,active,isActive:active,
  enable(v=true){forced=!!v;return active();},sample,sampleAt,afterMove,reset,
  disturbanceAt,disturb:(x,y,power=.2)=>{if(active())stir(x,y,bound(power,0,1));},
  actorStats:c=>{const s=states.get(c);return s?{wakes:s.wakes,writes:s.writes,sediment:s.sediment,lastWake:s.lastWake}:null;},
  snapshot:()=>({...metrics,active:active(),settings:{...settings},disturbanceCells:disturbanceCount,cursor}),stats:metrics};
ENV.on('alloc',allocate);ENV.on('sceneLoaded',sceneReset,50);ENV.on('sceneUnload',()=>{forced=null;reset();});ENV.on('reset',sceneReset);
if(typeof W==='number'&&W>0)allocate();
ENV.register('livingPhysics',api);
envLivingPhysics=api;
