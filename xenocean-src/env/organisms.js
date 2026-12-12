// Living Worlds — reusable intelligence for the native creature engine.
// Decisions produce desired motion; crMove remains the only collision/movement
// authority. No scene-name or investigative content-pack dependency is needed.
// Units: native velocities are cells/tick, decisions use simulated seconds.
const DEFAULTS = Object.freeze({enabled:true,social:true,sensing:true,resources:true,lifecycle:false});
const config = {...DEFAULTS};
const CAP = 72, CELL = 16, NAV_CAP = 128, NAV_TOTAL = 512;
const clamp01 = v => clamp(v,0,1);
const TAU = Math.PI*2;
const MODE_PACE=Object.freeze({rest:.12,hover:.25,filter:.38,drift:.42,bask:.35,sift:.45,burrow:.72,inspect:.65,browse:.7,return:.8,feed:.82,school:1,rejoin:.92,ride:.8,patrol:1.1,circulate:.68,refuge:.75,shelter:.9,evade:1.35});
const STROKE_RATE=Object.freeze({cuttlehover:2.0,shrimpjet:3.3,craystep:2.6,hover:9,tailwag:6,finglide:3,puff:2.8,loach:5,whisker:4,ratglide:3,fluff:2,sharkglide:4,octopulse:3,starstep:2.1,serpentine:5.2,pulse:3,ray:2.2});
const AVOID_TURNS=Float64Array.of(Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2,Math.PI);
const profiles = new WeakMap();
const roles = {
  school:{family:'pelagic',social:.9,flow:.28,forage:'nutrient',wake:'tail',impulse:.11,curiosity:.18,territory:0,shelter:.2,rest:.25,period:10},
  grazer:{family:'garden',social:.3,flow:.16,forage:'nutrient',wake:'fin',impulse:.08,curiosity:.25,territory:.25,shelter:.4,rest:.35,period:12},
  filter:{family:'drift',social:.12,flow:.85,forage:'nutrient',wake:'pulse',impulse:.10,curiosity:.05,territory:0,shelter:.05,rest:.2,period:16},
  scavenger:{family:'bottom',social:.25,flow:.05,forage:'detritus',wake:'stir',impulse:.07,sediment:'sift',curiosity:.4,territory:.15,shelter:.35,rest:.45,period:13},
  patrol:{family:'patrol',social:.08,flow:-.24,forage:'nutrient',wake:'tail',impulse:.16,curiosity:.8,territory:.25,shelter:.05,rest:.15,period:18},
  shelter:{family:'reef',social:.18,flow:.08,forage:'nutrient',wake:'fin',impulse:.05,curiosity:.2,territory:.8,shelter:.85,rest:.55,period:15},
  engineer:{family:'synthetic',social:.4,flow:-.32,forage:'chem',wake:'pump',impulse:.14,curiosity:.5,territory:.3,shelter:.1,rest:.2,period:16},
  burrower:{family:'substrate',social:.08,flow:0,forage:'detritus',wake:'none',impulse:0,sediment:'burrow',curiosity:.35,territory:.4,shelter:.4,rest:.5,period:18},
  symbiont:{family:'garden',social:.3,flow:.65,forage:'photo',wake:'pulse',impulse:.045,curiosity:.15,territory:.2,shelter:.35,rest:.4,period:20}
};
// The familiar species retain their native sprites, collision footprints and
// locomotion families. These profiles add ecological and social identity.
const species = {
  seahorse:{role:'shelter',family:'kelp',territory:.9,flow:.12,rest:.65,period:18},
  starfish:{role:'scavenger',social:0,territory:.6,wake:'none',sediment:'none',rest:.75,period:24},
  angelfish:{role:'school',family:'pelagic',social:.72,wake:'fin',flow:-.15,period:14},
  bugeyedgoldfish:{role:'grazer',family:'curious',curiosity:.9,territory:.1,social:.38,period:10},
  pufferfish:{role:'shelter',family:'shy',territory:.5,shelter:.8,social:.05,wake:'pulse',rest:.6,period:16},
  clownloach:{role:'scavenger',family:'bottom',social:.72,flow:-.12,wake:'tail',period:11},
  clownfish:{role:'shelter',family:'clown',social:.55,territory:.75,shelter:.75,rest:.35,period:12},
  microcrab:{role:'scavenger',family:'bottom',social:.1,curiosity:.65,territory:.4,period:9},
  catfish:{role:'scavenger',family:'bottom',social:.15,curiosity:.75,shelter:.65,period:17},
  ratfish:{role:'patrol',family:'bottom',social:.08,curiosity:.6,flow:-.2,wake:'fin',period:21},
  mossballfish:{role:'symbiont',family:'garden',flow:.9,rest:.7,period:23},
  skunkclown:{role:'shelter',family:'clown',social:.65,territory:.6,curiosity:.55,period:11},
  threebandanemonefish:{role:'shelter',family:'clown',social:.7,territory:.85,shelter:.9,period:15},
  guppy:{role:'school',family:'pelagic',social:1.12,curiosity:.6,flow:.3,rest:.15,period:8},
  nanoshark:{role:'patrol',family:'patrol',social:.16,curiosity:1,flow:-.4,period:20},
  decactopus:{role:'shelter',family:'shy',social:.03,territory:.6,shelter:.95,wake:'jet',impulse:.18,period:19},
  driftjelly:{role:'filter'},belljelly:{role:'filter',period:22},
  voidwhale:{role:'filter',family:'host',wake:'fin',impulse:.18,period:28},
  trenchleviathan:{role:'filter',family:'host',wake:'fin',impulse:.22,period:32},
  reefback:{role:'grazer',family:'host',social:.06,territory:.4,period:26},
  moonmanta:{role:'school',social:.3,wake:'fin',flow:.55,period:20},
  scuttlebot:{role:'engineer',sediment:'sift',wake:'stir',flow:0},
  crystalcrab:{role:'scavenger',sediment:'sift'},lanternsnail:{role:'grazer',social:0,wake:'none'},
  sparkshrimp:{role:'scavenger',social:.45,curiosity:.8,wake:'jet',impulse:.12},
  mossmunch:{role:'grazer',social:.45,forage:'none'},bloomboing:{role:'school',family:'garden',social:.7},
  pixelfry:{role:'school',social:1.15},vinevac:{role:'school',family:'garden',social:1.2},
  thornmower:{role:'engineer',wake:'none',sediment:'sift',flow:0}
};
function profileFor(s) {
  if(!s||s.livingProfile===false)return null;
  let p=profiles.get(s);if(p)return p;
  const explicit=s.livingProfile&&typeof s.livingProfile==='object'?s.livingProfile:{};
  const def=species[s.id]||{},role=explicit.role||def.role||(s.kind==='burrower'?'burrower':s.hunt?'patrol':s.kind==='crawler'?'scavenger':s.kind==='drifter'?'filter':s.schooling>.4?'school':'grazer');
  p={role,sediment:'none',...roles[role]||roles.grazer,...def,...explicit};
  const band=Array.isArray(p.depth)?p.depth:(s.depth||[.1,.9]);
  const low=clamp(Number.isFinite(Number(band[0]))?Number(band[0]):s.depth?.[0]??.1,0,1);
  const high=clamp(Number.isFinite(Number(band[1]))?Number(band[1]):s.depth?.[1]??.9,low,1);
  p.depth=Object.freeze([low,high]);
  p.dry=typeof explicit.dry==='boolean'?explicit.dry:s.kind==='burrower'||!!ENV.speciesProfiles.get(s.id)?.dry;
  // Display-native synthetic species inhabit the plasma medium, not a water column.
  // They remain non-dry animals; only wet-refuge preference is disabled.
  p.aquatic=!p.dry&&s.kind!=='burrower'&&!s.coolantDisplay;
  p.social=clamp(Number(p.social)||0,0,1.5);p.flow=clamp(Number(p.flow)||0,-1,1);
  p.period=clamp(Number(p.period)||12,4,60);p.impulse=clamp(Number(p.impulse)||0,0,1);
  for(const key of ['territory','shelter','curiosity','rest'])p[key]=clamp(Number(p[key])||0,0,1);
  p.family=typeof p.family==='string'&&p.family?p.family.slice(0,64):p.role;
  p=Object.freeze(p);profiles.set(s,p);return p;
}
let enabledScene=false,manualEnabled=null,serial=0,stepDt=1/60,navBudget=NAV_TOTAL,breedCursor=0,gridRemap=null;
let counts=new Int32Array(0),starts=new Int32Array(0),writeAt=new Int32Array(0),members=new Int32Array(0);
let cols=0,rows=0,live=0,indexedTick=-1;
const qBuckets=new Int32Array(81),qCount=new Int32Array(81),qUsed=new Int32Array(81),qStart=new Int32Array(81);
const roundedValue=new Float32Array(1),roundedBits=new Uint32Array(roundedValue.buffer);
const navQueue=new Int16Array(289),navParent=new Int16Array(289),navDepth=new Int16Array(289),navVisited=new Uint32Array(289);
let navStamp=0;
const metrics={};
const stateActors=new Map();
const speciesPopulation=new Map();
function resetMetrics(){Object.assign(metrics,{ticks:0,decisions:0,candidateVisits:0,peakCandidates:0,socialDecisions:0,mixedDecisions:0,modeChanges:0,refugeQueries:0,refugeFound:0,routeQueries:0,routesFound:0,routeArrivals:0,routeBlocked:0,detourRoutes:0,detourReversals:0,homeReturns:0,schoolRejoins:0,foodSearches:0,patchReturns:0,foodDepletions:0,navNodes:0,peakNavNodes:0,flowResponses:0,resourceUptake:0,materialUptake:0,respired:0,initialReserve:0,births:0,deaths:0,exported:0,returned:0,nativeMeals:0,nativeMealEnergy:0,grazingIntents:0,gridRemaps:0,remapRetirements:0,homesClamped:0,memoriesCropped:0});}
resetMetrics();
const isActive=()=>!!(config.enabled&&(manualEnabled??enabledScene)&&!ENV.features.abiotic&&!ENV.recoveryRequired);
const handles=c=>isActive()&&!c.dead&&!c.fade&&!!profileFor(c.s);
function sceneOptions(){const v=ENV.scene?.env?.living;return v&&typeof v==='object'?v:{};}
function reset(){
  for(const c of stateActors.values())delete c.living;
  stateActors.clear();speciesPopulation.clear();serial=0;breedCursor=0;indexedTick=-1;live=0;manualEnabled=null;gridRemap=null;
  const v=ENV.scene?.env?.living;
  enabledScene=!!v&&(typeof v!=='object'||v.enabled!==false);
  Object.assign(config,DEFAULTS);
  for(const [k,v] of Object.entries(sceneOptions()))if(k in DEFAULTS&&typeof v==='boolean')config[k]=v;
  resetMetrics();
}
// A native resize translates retained material and actors. It is not a new
// admission or a new ecological episode. The core brackets allocate()/copy
// with these hooks; ordinary scene allocation still performs a full reset.
function beforeGridRemap(meta){
  if(!stateActors.size)return false;
  if(!meta||!['oldW','oldH','newW','newH','dx','dy'].every(k=>Number.isInteger(meta[k]))||meta.newW<8||meta.newH<8)return false;
  gridRemap={oldW:meta.oldW,oldH:meta.oldH,newW:meta.newW,newH:meta.newH,dx:meta.dx,dy:meta.dy};
  return true;
}
function afterGridRemap(){
  const m=gridRemap;if(!m)return false;gridRemap=null;
  const retained=new Set(crActors),inside=(x,y)=>x>=0&&x<m.newW&&y>=0&&y<m.newH;
  indexedTick=-1;speciesPopulation.clear();live=0;metrics.gridRemaps++;
  for(const [id,c] of stateActors){
    const l=c.living;
    if(!retained.has(c)){
      // Only actors actually removed by the native core are retired. Native
      // edge-clamped survivors keep their finite paid reserves unchanged.
      metrics.exported+=l.reserve;metrics.remapRetirements++;metrics.deaths++;
      ENV.account('organism.reserve',-l.reserve,'organisms:resize retirement');
      ENV.account('organic.exported',l.reserve,'organisms:resize retirement');
      l.reserve=0;stateActors.delete(id);delete c.living;continue;
    }
    const hx=l.homeX+m.dx,hy=l.homeY+m.dy;
    l.homeX=clamp(hx,c.s.ox,m.newW-1-c.s.right);l.homeY=clamp(hy,c.s.oy,m.newH-1-c.s.bottom);
    if(l.homeX!==hx||l.homeY!==hy)metrics.homesClamped++;
    for(const [x,y] of [['goalX','goalY'],['exploreX','exploreY']]){
      l[x]=clamp(l[x]+m.dx,c.s.ox,m.newW-1-c.s.right);l[y]=clamp(l[y]+m.dy,c.s.oy,m.newH-1-c.s.bottom);
    }
    l.schoolX+=m.dx;l.schoolY+=m.dy;
    if(!inside(l.schoolX,l.schoolY)){if(Number.isFinite(l.schoolSeen))metrics.memoriesCropped++;l.schoolSeen=-Infinity;l.rejoining=false;}
    l.foodX+=m.dx;l.foodY+=m.dy;
    if(!inside(l.foodX,l.foodY)){if(Number.isFinite(l.foodSeen))metrics.memoriesCropped++;l.foodSeen=-Infinity;l.followingFood=l.foodSearching=false;}
    l.blockedX+=m.dx;l.blockedY+=m.dy;
    if(!inside(l.blockedX,l.blockedY))l.blockedUntil=0;
    let count=0;
    for(let k=0;k<l.trailCount;k++){
      const x=l.trail[k*3]+m.dx,y=l.trail[k*3+1]+m.dy;
      if(!inside(x,y))continue;
      l.trail[count*3]=x;l.trail[count*3+1]=y;l.trail[count*3+2]=l.trail[k*3+2];count++;
    }
    l.trailCount=count;l.trailCursor=count%8;
    l.routeLength=l.routeIndex=0;l.routePurpose='';l.nextNav=ENV.simTime;l.detourUntil=0;
    l.grazeI=-1;l.grazeUntil=0;l.grazing=false;if('forageI' in c)c.forageI=-1;
    l.nextDecision=-1;l.goalUntil=0;l.stall=0;l.lastX=c.x;l.lastY=c.y;
    // Cached vectors and environmental samples refer to pre-resize geometry.
    // Preserve appetite, personality, commitment, school/food facts and stores;
    // refresh the actual local conditions on the next ordinary decision.
    l.socialX=l.socialY=l.threatX=l.threatY=l.flowU=l.flowV=l.disturbanceX=l.disturbanceY=0;
    l.neighbours=l.mixed=0;
    if(!c.dead&&!c.fade){live++;speciesPopulation.set(c.s,(speciesPopulation.get(c.s)||0)+1);}
  }
  return true;
}
function onAllocation(){if(!gridRemap)reset();else indexedTick=-1;}
function setOption(key,value){
  if(!(key in DEFAULTS)||typeof value!=='boolean')return false;
  config[key]=value;if(key==='enabled')manualEnabled=value;
  // A disabled subsystem loses its cached influence immediately.
  for(const c of stateActors.values())if(c.living){
    const l=c.living;l.nextDecision=-1;l.commitUntil=0;l.goalUntil=0;
    if(key==='social'&&!value){l.socialX=l.socialY=0;l.neighbours=l.mixed=0;l.schoolSeen=-Infinity;}
    if(key==='sensing'&&!value){l.flowU=l.flowV=l.disturbanceX=l.disturbanceY=0;l.routeLength=0;l.alarm=0;}
    if(key==='resources'&&!value){l.foodSeen=-Infinity;l.foodSearching=l.followingFood=false;}
  }
  return true;
}
function setConfig(patch){for(const [k,v] of Object.entries(patch||{}))setOption(k,v);return {...config};}
function initialise(c,reserve=.18,transferred=false){
  const id=++serial,p=profileFor(c.s),h=ENV.hashSeed(ENV.seed,c.s.id,id);
  const l=c.living={id,role:p.role,activity:'explore',mode:'explore',since:ENV.simTime,commitUntil:0,nextDecision:-1,decision:0,
    boldness:((h>>>1)&255)/255,sociability:((h>>>9)&255)/255,exploration:((h>>>17)&255)/255,
    hunger:.22+(h%101)/500,fatigue:.06+((h>>>9)%101)/500,alarm:0,effort:0,turn:0,strokePhase:c.motionPhase||0,
    homeX:c.x,homeY:c.y,goalX:c.x,goalY:c.y,goalScore:0,goalUntil:0,neighbours:0,mixed:0,socialX:0,socialY:0,threatX:0,threatY:0,
    wet:1,flowU:0,flowV:0,nutrient:0,disturbance:0,disturbanceX:0,disturbanceY:0,propulsionX:0,propulsionY:0,driveX:c.vx||0,driveY:c.vy||0,
    lastX:c.x,lastY:c.y,stall:0,routeLength:0,routeIndex:0,route:null,routePurpose:'',nextNav:0,nextBreed:ENV.simTime+45+(h%25),
    schoolX:c.x,schoolY:c.y,schoolVX:0,schoolVY:0,schoolSeen:-Infinity,returning:false,rejoining:false,
    trail:new Float32Array(24),trailCount:0,trailCursor:0,nextTrail:0,blockedX:c.x,blockedY:c.y,blockedUntil:0,
    exploreX:c.x,exploreY:c.y,exploreUntil:0,
    detourSide:(h&1)?1:-1,detourUntil:0,
    foodX:c.x,foodY:c.y,foodSeen:-Infinity,foodValue:0,localFood:0,foodSearching:false,followingFood:false,
    grazeI:-1,grazeUntil:0,grazing:false,
    reserve,starvation:0,births:0,seenTick:ENV.tick,observedEnergy:c.energy,observedNativeMeals:c.nativeMeals||0,sample:{wet:1,fraction:1,u:0,v:0,gx:0,gy:0,disturbance:0,disturbanceX:0,disturbanceY:0,nutrient:0}};
  stateActors.set(id,c);
  if(!transferred){metrics.initialReserve+=reserve;ENV.account('organism.reserve',reserve,'organisms:admission');}
  return l;
}
function beginTick(dt){
  if(!isActive())return;
  stepDt=clamp(Number(dt)||1/60,1/240,.1);navBudget=NAV_TOTAL;metrics.ticks++;
  cols=Math.ceil(W/CELL);rows=Math.ceil(H/CELL);const cells=cols*rows;
  if(counts.length!==cells){counts=new Int32Array(cells);starts=new Int32Array(cells+1);writeAt=new Int32Array(cells);}
  if(members.length<crActors.length)members=new Int32Array(Math.max(64,2**Math.ceil(Math.log2(crActors.length))));
  counts.fill(0);speciesPopulation.clear();live=0;
  for(let j=0;j<crActors.length;j++){
    const c=crActors[j];if(c.dead||c.fade||!profileFor(c.s)||!Number.isFinite(c.x+c.y))continue;
    if(!c.living)initialise(c);c.living.seenTick=ENV.tick;
    const b=clamp(Math.floor(c.x/CELL),0,cols-1)+clamp(Math.floor(c.y/CELL),0,rows-1)*cols;
    counts[b]++;speciesPopulation.set(c.s,(speciesPopulation.get(c.s)||0)+1);live++;
  }
  starts[0]=0;for(let b=0;b<cells;b++){starts[b+1]=starts[b]+counts[b];writeAt[b]=starts[b];}
  for(let j=0;j<crActors.length;j++){
    const c=crActors[j];if(c.dead||c.fade||!c.living||c.living.seenTick!==ENV.tick||!Number.isFinite(c.x+c.y))continue;
    const b=clamp(Math.floor(c.x/CELL),0,cols-1)+clamp(Math.floor(c.y/CELL),0,rows-1)*cols;
    members[writeAt[b]++]=j;
  }
  indexedTick=ENV.tick;
}
function fieldAt(name,x,y){
  const f=ENV.modules.fields;return f?.active&&f.has?.(name)?Math.max(0,Number(f.at(name,x,y))||0):0;
}
function fieldWrite(f,name,x,y,amount){
  // The historical fields.add returns its pre-Float32 arithmetic difference.
  // Read the stored cell on both sides so this account includes quantisation.
  const layer=f.get?.(name),index=layer&&f.coarseIndex?.(x,y);
  if(layer&&Number.isInteger(index)&&index>=0&&index<layer.length){
    const before=layer[index];f.add(name,x,y,amount);
    const delta=layer[index]-before;
    // Round toward no exchange when Float32 rounding would exceed the
    // available reserve/rate budget. Nutrient/chemical fields are nonnegative.
    if((amount>0&&delta>amount)||(amount<0&&delta<amount)){
      roundedValue[0]=layer[index];roundedBits[0]+=amount>0?-1:1;layer[index]=roundedValue[0];
    }
    return layer[index]-before;
  }
  return f.add(name,x,y,amount);
}
function sample(c,l){
  const physics=ENV.modules.livingPhysics,p=profileFor(c.s);
  if(physics?.sample)physics.sample(c,l.sample);
  else{
    const o=l.sample,x=Math.floor(c.x),y=Math.floor(c.y),r=Math.max(3,Math.round(Math.min(c.s.w,c.s.h)*.4));
    let wet=0,u=0,v=0,gx=0,gy=0;
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const xx=x+k*r,yy=y+j*r;if(!inb(xx,yy))continue;const i=ix(xx,yy);
      if(world[i]!==WATER)continue;wet++;u+=vx[i]||0;v+=vy[i]||0;gx+=k;gy+=j;
    }
    o.wet=o.fraction=wet/9;o.u=wet?u/wet:0;o.v=wet?v/wet:0;o.gx=gx/9;o.gy=gy/9;o.disturbance=o.disturbanceX=o.disturbanceY=0;
    o.nutrient=fieldAt('nutrient',c.x,c.y);
  }
  l.wet=clamp01(Number(l.sample.wet??l.sample.fraction)||0);
  l.flowU=clamp(Number(l.sample.u)||0,-2,2);l.flowV=clamp(Number(l.sample.v)||0,-2,2);
  l.nutrient=Math.max(0,Number(l.sample.nutrient)||0);l.disturbance=clamp01(Number(l.sample.disturbance)||0);
  l.disturbanceX=clamp(Number(l.sample.disturbanceX)||0,-1,1);l.disturbanceY=clamp(Number(l.sample.disturbanceY)||0,-1,1);
  if(config.resources&&p.forage!=='none'){
    const light=p.forage==='photo'?clamp01(fieldAt('light',c.x,c.y)):1;
    l.localFood=fieldAt(p.forage==='chem'?'chem':'nutrient',c.x,c.y)*light;
    const nearMemory=Math.hypot(c.x-l.foodX,c.y-l.foodY)<8;
    // Only a place actually perceived is remembered. We do not inspect its
    // remote field again until the actor physically returns to that patch.
    if(l.localFood>.055&&(nearMemory||l.localFood>=l.foodValue*.8||ENV.simTime-l.foodSeen>60)){
      if(l.followingFood&&nearMemory){metrics.patchReturns++;l.followingFood=false;}
      l.foodX=c.x;l.foodY=c.y;l.foodSeen=ENV.simTime;l.foodValue=l.localFood;
    }else if(nearMemory&&l.localFood<.015&&Number.isFinite(l.foodSeen)){
      l.foodSeen=-Infinity;l.foodValue=0;l.followingFood=false;metrics.foodDepletions++;
    }
  }else l.localFood=0;
}
function materialOpen(c,t){return crPassMaterial(t)||(profileFor(c.s).dry&&c.s.kind==='burrower'&&(t===SOIL||t===SAND));}
// The native exact hard-box query rejects structural obstacles inside the
// silhouette; centre/tips also reject protected cells and climbable growth.
// Navigation can never grant the native movement code permission to cross.
function anchorOpen(c,x,y,wet=false){
  const s=c.s,bx=Math.floor(x),by=Math.floor(y);
  if(bx<s.ox||bx>W-1-s.right||by<s.oy||by>H-1-s.bottom)return false;
  const i=ix(bx,by);if(envProt[i]||!materialOpen(c,world[i])||(wet&&world[i]!==WATER))return false;
  if(envEco?.reefVisit&&!envEco.reefVisit(c,bx,by))return false;
  if(s.kind!=='burrower'&&crHardBox(s,bx,by))return false;
  const tips=s.tips||s.pixels;
  for(let n=0;n<tips.length;n++){
    const q=crPixelIndex(s,bx,by,c.facing<0,tips[n]);
    if(q<0||envProt[q]||!materialOpen(c,world[q]))return false;
  }
  return true;
}
function segmentOpen(c,x0,y0,x1,y1){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));
  if(n>40)return false;
  for(let j=1;j<=n;j++)if(!anchorOpen(c,x0+(x1-x0)*j/n,y0+(y1-y0)*j/n))return false;
  return true;
}
function wetEnough(c,x,y){
  if(!anchorOpen(c,x,y,true))return false;
  const r=Math.max(2,Math.floor(Math.min(c.s.w,c.s.h)*.3));let n=0;
  for(let k=0;k<5;k++){
    const xx=Math.floor(x)+(k===1?r:k===2?-r:0),yy=Math.floor(y)+(k===3?r:k===4?-r:0);
    if(inb(xx,yy)&&world[ix(xx,yy)]===WATER)n++;
  }
  return n>=3;
}
function recentVisit(l,x,y){
  let cost=0;
  for(let k=0;k<l.trailCount;k++){
    const age=ENV.simTime-l.trail[k*3+2];if(age>40)continue;
    const d2=(x-l.trail[k*3])**2+(y-l.trail[k*3+1])**2;
    if(d2<196)cost+=(1-d2/196)*(1-age/40);
  }
  if(ENV.simTime<l.blockedUntil){const d2=(x-l.blockedX)**2+(y-l.blockedY)**2;if(d2<100)cost+=3*(1-d2/100);}
  return cost;
}
// Every admitted link checks native geometry and region policy. Queries stay
// local, share one population budget, and retain their actual waypoints. This
// is also used when a remembered home lies behind a short obstruction.
function findRoute(c,l,purpose,tx=c.x,ty=c.y){
  if(navBudget<=0||ENV.simTime<l.nextNav)return false;
  l.nextNav=ENV.simTime+.6+(l.id%5)*.07;
  const refuge=purpose==='refuge',escape=purpose==='escape',aquatic=profileFor(c.s).aquatic;
  if(refuge)metrics.refugeQueries++;else metrics.routeQueries++;
  const side=17,mid=8,origin=mid+mid*side,stride=4;
  const x0=c.x,y0=c.y,d0=Math.hypot(tx-x0,ty-y0);
  const disturbanceAt=ENV.modules.livingPhysics?.disturbanceAt;
  let tail=1,head=0,found=-1,visited=0,best=-Infinity,bestGain=0;
  let detourPositive=-1,detourNegative=-1,positiveScore=-Infinity,negativeScore=-Infinity;
  const detourEligible=!refuge&&!escape&&d0>6;
  navStamp=(navStamp+1)>>>0;if(navStamp===0){navVisited.fill(0);navStamp=1;}
  navQueue[0]=origin;navVisited[origin]=navStamp;navParent[origin]=-1;navDepth[origin]=0;
  while(head<tail&&visited<NAV_CAP&&navBudget>0){
    const q=navQueue[head++],qx=q%side,qy=Math.floor(q/side),x=x0+(qx-mid)*stride,y=y0+(qy-mid)*stride;
    visited++;navBudget--;
    if(q!==origin){
      if(refuge&&wetEnough(c,x,y)){found=q;break;}
      if(!refuge&&(!escape||!aquatic||world[ix(Math.floor(x),Math.floor(y))]===WATER)){
        const gain=d0-Math.hypot(tx-x,ty-y),quiet=escape&&disturbanceAt?l.disturbance-disturbanceAt(x,y):0;
        const score=gain*(escape?.35:1)+quiet*36-navDepth[q]*.45-recentVisit(l,x,y)*(purpose==='home'?.15:1.1);
        if(score>best){best=score;found=q;bestGain=gain;}
        if(detourEligible){
          const tangent=((x-x0)*(y0-ty)+(y-y0)*(tx-x0))/d0;
          const cost=gain*.12-navDepth[q]*.25-recentVisit(l,x,y)*.8;
          if(tangent>6&&tangent*.85+cost>positiveScore){positiveScore=tangent*.85+cost;detourPositive=q;}
          if(tangent<-6&&-tangent*.85+cost>negativeScore){negativeScore=-tangent*.85+cost;detourNegative=q;}
        }
        if(!escape&&Math.hypot(tx-x,ty-y)<3)break;
      }
    }
    const rotation=(l.id+l.decision)%4;
    for(let k=0;k<4;k++){
      const d=(k+rotation)%4,xx=qx+(d===0?1:d===1?-1:0),yy=qy+(d===2?1:d===3?-1:0);
      if(xx<0||xx>=side||yy<0||yy>=side)continue;
      const n=xx+yy*side;if(navVisited[n]===navStamp)continue;
      const nx=x0+(xx-mid)*stride,ny=y0+(yy-mid)*stride;
      if(!segmentOpen(c,x,y,nx,ny))continue;
      // A failed edge does not poison the node: another side may reach it.
      navVisited[n]=navStamp;navParent[n]=q;navDepth[n]=navDepth[q]+1;navQueue[tail++]=n;
    }
  }
  metrics.navNodes+=visited;metrics.peakNavNodes=Math.max(metrics.peakNavNodes,visited);
  // A distance-only local objective cannot leave a deep U-shaped alcove: its
  // necessary first trip is away from home. Retain one tangential side across
  // several bounded queries, reverse at a real dead end, and release it as
  // soon as the direct approach becomes clear. No obstacle is modified.
  if(detourEligible&&(bestGain<5||ENV.simTime<l.detourUntil&&bestGain<18)){
    const preferred=l.detourSide>0?detourPositive:detourNegative,alternative=l.detourSide>0?detourNegative:detourPositive;
    if(preferred>=0){found=preferred;best=1;l.detourUntil=ENV.simTime+25;metrics.detourRoutes++;}
    else if(alternative>=0){found=alternative;best=1;l.detourSide=-l.detourSide;l.detourUntil=ENV.simTime+25;metrics.detourRoutes++;metrics.detourReversals++;}
  }
  if(found<0||!refuge&&best<.25){l.routeLength=0;return false;}
  if(!l.route)l.route=new Float32Array(2*NAV_CAP);
  let n=0,q=found;
  while(q!==origin&&q>=0&&n<NAV_CAP){l.route[2*n]=x0+(q%side-mid)*stride;l.route[2*n+1]=y0+(Math.floor(q/side)-mid)*stride;n++;q=navParent[q];}
  // Reverse to a forward route. The first waypoint is always reachable.
  for(let a=0,b=n-1;a<b;a++,b--){let v=l.route[2*a];l.route[2*a]=l.route[2*b];l.route[2*b]=v;v=l.route[2*a+1];l.route[2*a+1]=l.route[2*b+1];l.route[2*b+1]=v;}
  l.routeLength=n;l.routeIndex=0;l.routePurpose=purpose;
  if(refuge)metrics.refugeFound++;else metrics.routesFound++;
  return true;
}
function findRefuge(c,l){return findRoute(c,l,'refuge');}
function followRoute(c,l){
  if(!l.routeLength)return false;
  while(Math.hypot(l.route[l.routeIndex*2]-c.x,l.route[l.routeIndex*2+1]-c.y)<2.5){
    if(l.routeIndex+1===l.routeLength){l.routeLength=0;metrics.routeArrivals++;return false;}
    l.routeIndex++;
  }
  const x=l.route[2*l.routeIndex],y=l.route[2*l.routeIndex+1];
  if(!segmentOpen(c,c.x,c.y,x,y)){l.routeLength=0;metrics.routeBlocked++;l.nextNav=ENV.simTime;return false;}
  l.goalX=x;l.goalY=y;return true;
}
function visibleNeighbour(c,o){
  const ax=Math.floor(c.x),ay=Math.floor(c.y),bx=Math.floor(o.x),by=Math.floor(o.y);
  if(!inb(ax,ay)||!inb(bx,by))return false;
  if(envEco?.reefVisit&&!envEco.reefVisit(c,bx,by))return false;
  // Visibility is a centre ray, not a movement grant. Hard terrain occludes
  // affiliation/threat perception; kelp can still be seen through. The query
  // length is bounded by the fixed 42-cell neighbourhood radius.
  const n=Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay)));
  for(let k=1;k<n;k++){
    const x=Math.round(ax+(bx-ax)*k/n),y=Math.round(ay+(by-ay)*k/n),i=ix(x,y);
    if(P.crSoftFlora?crActorCellFlag(i)===2:!!(crCellFlags[world[i]]&2))return false;
  }
  return true;
}
function neighbours(c,l,p){
  l.socialX=l.socialY=l.threatX=l.threatY=0;l.neighbours=l.mixed=0;
  if((!config.social&&!config.sensing)||indexedTick!==ENV.tick)return;
  const range=42,x0=Math.max(0,Math.floor((c.x-range)/CELL)),x1=Math.min(cols-1,Math.floor((c.x+range)/CELL)),
    y0=Math.max(0,Math.floor((c.y-range)/CELL)),y1=Math.min(rows-1,Math.floor((c.y+range)/CELL));
  let buckets=0;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const b=x+y*cols,n=counts[b];if(!n)continue;
    qBuckets[buckets]=b;qCount[buckets]=n;qUsed[buckets]=0;buckets++;
  }
  if(!buckets)return;
  const stride=Math.max(1,Math.floor(CAP/buckets));
  for(let k=0;k<buckets;k++)qStart[k]=(l.id+l.decision*stride+qBuckets[k])%qCount[k];
  let seen=0,remaining=true,sx=0,sy=0,ax=0,ay=0,cx=0,cy=0,cvx=0,cvy=0,weight=0,sepX=0,sepY=0,threat=0,interest=null,interestD=Infinity;
  // Round-robin cells prevent a crowded first bucket consuming the whole cap.
  // Within each bucket a rotating contiguous window eventually visits everyone.
  const first=(l.id+l.decision)%buckets;
  while(seen<CAP&&remaining){
    remaining=false;
    for(let n=0;n<buckets&&seen<CAP;n++){
      const k=(first+n)%buckets;if(qUsed[k]>=qCount[k])continue;
      remaining=true;const j=members[starts[qBuckets[k]]+(qStart[k]+qUsed[k]++)%qCount[k]],o=crActors[j];seen++;
      if(!o||o===c||o.dead||o.fade)continue;
      const dx=o.x-c.x,dy=o.y-c.y,d2=dx*dx+dy*dy;if(d2>range*range)continue;
      const d=Math.sqrt(d2),q=profileFor(o.s);if(!q||!visibleNeighbour(c,o))continue;
      const ox=d>.001?dx/d:(l.id<(o.living?.id||0)?1:-1),oy=d>.001?dy/d:0;
      const spacing=clamp((c.s.w+o.s.w)*.29+(c.s.h+o.s.h)*.10,4,18);
      if(config.sensing){
        const predator=!!(P.crHunt&&o.s.hunt&&o.s.diet?.has(c.s.id));
        const startle=q.role==='patrol'&&p.role!=='patrol'&&(p.family==='shy'||p.role==='school')&&d<24;
        if(predator||startle){const a=(predator?1:.5)*Math.max(0,1-d/(predator?42:24));l.threatX-=ox*a;l.threatY-=oy*a;threat=Math.max(threat,a);}
      }
      if(!config.social)continue;
      if(d<spacing){const k=(1-d/spacing)*1.5;sepX-=ox*k;sepY-=oy*k;if(p.family==='shy')threat=Math.max(threat,.45*(1-d/spacing));}
      const same=o.s===c.s,affinity=same?1:q.family===p.family?.72:((p.role==='school'&&q.role==='filter')||(p.role==='filter'&&q.role==='school'))?.25:0;
      if(affinity&&d>spacing*.7){
        const w=affinity*(1-d/range),v=Math.hypot(o.vx,o.vy)||1;
        sx+=ox*w;sy+=oy*w;ax+=(o.vx||0)/v*w;ay+=(o.vy||0)/v*w;
        cx+=o.x*w;cy+=o.y*w;cvx+=(o.vx||0)*w;cvy+=(o.vy||0)*w;weight+=w;l.neighbours++;if(!same)l.mixed++;
      }
      // Cleaners escort a larger host, while curious patrol fish inspect an
      // unfamiliar neighbour from outside its personal-space radius.
      if(d>spacing+3&&d<30&&d<interestD&&((p.curiosity>.6&&!same)||(p.role==='scavenger'&&q.family==='host'))){interest=o;interestD=d;}
    }
  }
  if(weight>0){
    const bond=p.social*(.7+.6*l.sociability);
    l.socialX=bond*(sx/weight*.8+ax/weight*.55);l.socialY=bond*(sy/weight*.8+ay/weight*.55);
    l.schoolX=cx/weight;l.schoolY=cy/weight;l.schoolVX=cvx/weight;l.schoolVY=cvy/weight;l.schoolSeen=ENV.simTime;
    if(l.rejoining){l.rejoining=false;metrics.schoolRejoins++;l.commitUntil=0;}
    metrics.socialDecisions++;if(l.mixed)metrics.mixedDecisions++;
  }
  if(interest){l.socialX+=(interest.x-c.x)/interestD*p.curiosity*.4;l.socialY+=(interest.y-c.y)/interestD*p.curiosity*.4;}
  l.socialX=clamp(l.socialX+sepX,-2,2);l.socialY=clamp(l.socialY+sepY,-2,2);
  l.alarm=Math.max(l.alarm,threat);metrics.candidateVisits+=seen;metrics.peakCandidates=Math.max(metrics.peakCandidates,seen);
}
function shelterAt(x,y){
  let cover=0;
  for(let k=0;k<8;k++){
    const a=k*TAU/8,xx=Math.round(x+Math.cos(a)*12),yy=Math.round(y+Math.sin(a)*12);
    if(!inb(xx,yy)){cover+=.5;continue;}
    const t=world[ix(xx,yy)];if(!crOpen(t))cover+=crPlants.has(t)?1:.65;
  }
  return cover/8;
}
function floorAt(x,y){
  for(let j=3;j<=22;j+=3){const yy=Math.floor(y+j);if(!inb(Math.floor(x),yy))return 1-j/24;const t=world[ix(Math.floor(x),yy)];if(t===SOIL||t===SAND||t===ROCK)return 1-j/24;}
  return 0;
}
function chooseMode(c,l,p){
  const emergency=config.sensing&&((p.aquatic&&l.wet<.34)||l.alarm>.36);
  const homeDistance=Math.hypot(c.x-l.homeX,c.y-l.homeY);
  // A territorial trip remains a trip after a brief interruption. Arrival,
  // real hunger or danger can release it; a periodic idle cycle cannot.
  if(l.returning&&homeDistance<7){l.returning=false;metrics.homeReturns++;l.commitUntil=0;}
  const biologicalBreak=config.resources&&p.forage!=='none'&&(l.hunger>.72||c.energy<8||l.mode==='feed'&&l.hunger>.3)||l.fatigue>.8||l.mode==='rest'&&l.fatigue>.25;
  if(!emergency&&l.returning&&!biologicalBreak){
    if(l.mode!=='return'){l.mode=l.activity='return';l.since=ENV.simTime;metrics.modeChanges++;}
    return;
  }
  if(!emergency&&ENV.simTime<l.commitUntil)return;
  const phase=(ENV.simTime+(l.id%13)*1.37)/(p.period*(.85+.3*l.exploration)),part=phase-Math.floor(phase);
  let mode='explore';
  if(config.sensing&&p.aquatic&&l.wet<.34)mode='refuge';
  else if(config.sensing&&l.alarm>.28)mode=p.shelter>.7?'shelter':'evade';
  else if(l.fatigue>.78-.2*p.rest||(l.mode==='rest'&&l.fatigue>.25))mode='rest';
  else if(config.resources&&p.forage!=='none'&&(l.hunger>.53||c.energy<10||l.mode==='feed'&&l.hunger>.3))mode='feed';
  else if(config.sensing&&p.territory>.45&&homeDistance>18+36*(1-p.territory))mode='return';
  else if(config.social&&p.role==='school'&&!l.neighbours&&ENV.simTime-l.schoolSeen<12)mode='rejoin';
  else if(p.role==='filter')mode=part<.7?'filter':'drift';
  else if(p.role==='engineer')mode=part<.72?'circulate':'inspect';
  else if(p.role==='symbiont')mode=part<.65?'bask':'drift';
  else if(p.role==='burrower')mode=part<.68?'burrow':'rest';
  else if(p.role==='scavenger')mode=part<.65?'sift':'inspect';
  else if(p.role==='patrol')mode=part<.7?'patrol':'inspect';
  else if(p.role==='shelter')mode=part<.36?'return':part<.67?'hover':'browse';
  else if(p.role==='school')mode=config.social&&l.neighbours?'school':Math.abs(p.flow)>.4?'ride':'explore';
  else mode=part<.7?'browse':'explore';
  if(mode!==l.mode){l.since=ENV.simTime;metrics.modeChanges++;}
  l.mode=l.activity=mode;
  if(mode==='return'&&homeDistance>9)l.returning=true;
  if(mode==='rejoin')l.rejoining=true;
  l.commitUntil=ENV.simTime+(emergency?.45:mode==='rest'?2:1.8+((l.id+l.decision)%7)*.3);
}
function chooseGoal(c,l,p){
  const ground=c.s.kind==='crawler',home=l.mode==='return'||l.mode==='hover'||l.mode==='rest';
  const escape=config.sensing&&(l.mode==='shelter'||l.mode==='evade');
  const rejoin=config.social&&l.mode==='rejoin';
  const foodLow=config.resources&&p.forage!=='none'&&l.mode==='feed'&&l.localFood<.04;
  const rememberedFood=foodLow&&ENV.simTime-l.foodSeen<60&&Math.hypot(c.x-l.foodX,c.y-l.foodY)>8;
  const purpose=l.mode==='refuge'?'refuge':escape?'escape':home?'home':rejoin?'school':rememberedFood?'food':'explore';
  if(foodLow&&!l.foodSearching)metrics.foodSearches++;
  l.foodSearching=foodLow;l.followingFood=rememberedFood;
  if(l.mode==='feed')l.activity=foodLow?'forage':'feed';
  if(l.routePurpose!==purpose){l.routeLength=0;l.detourUntil=0;l.routePurpose=purpose;}
  if(config.sensing&&followRoute(c,l))return;
  if(config.sensing&&purpose==='refuge'&&findRefuge(c,l)&&followRoute(c,l))return;
  const curious=(.7+.6*l.exploration)*p.curiosity;
  const exploring=!home&&!escape&&!rejoin&&!rememberedFood&&(foodLow||l.mode==='explore'||l.mode==='patrol'||l.mode==='inspect'||l.mode==='browse');
  if(exploring&&(ENV.simTime>=l.exploreUntil||Math.hypot(l.exploreX-c.x,l.exploreY-c.y)<8)){
    const angle=(l.id*.61803398875+l.decision*.271828+l.exploration)*TAU;
    const distance=38+48*curious;
    l.exploreX=clamp(c.x+Math.cos(angle)*distance,c.s.ox+4,W-5-c.s.right);
    l.exploreY=ground?c.y:clamp(c.y+Math.sin(angle)*distance*.7,c.s.oy+4,H-5-c.s.bottom);
    l.exploreUntil=ENV.simTime+18+12*l.exploration;
  }
  let tx=home?l.homeX:exploring?l.exploreX:c.x,ty=home?l.homeY:exploring?l.exploreY:c.y;
  if(rememberedFood){tx=l.foodX;ty=l.foodY;}
  if(rejoin){
    const elapsed=Math.min(3,Math.max(0,ENV.simTime-l.schoolSeen));
    tx=l.schoolX+clamp(l.schoolVX*60*elapsed,-12,12);ty=l.schoolY+clamp(l.schoolVY*60*elapsed,-12,12);
  }
  if(escape){
    const d=Math.hypot(l.threatX,l.threatY);
    tx=c.x+(d>.01?l.threatX/d:Math.cos(c.heading))*24;
    ty=ground?c.y:c.y+(d>.01?l.threatY/d:Math.sin(c.heading))*24;
  }
  if(ground)ty=c.y;
  const dx=tx-c.x,dy=ty-c.y,d=Math.hypot(dx,dy);
  const approach=home||rejoin||rememberedFood;
  let ax=approach?tx:c.x,ay=approach?ty:c.y;
  if(approach&&d>24){ax=c.x+dx*24/d;ay=c.y+dy*24/d;}
  const directApproach=approach&&segmentOpen(c,c.x,c.y,ax,ay);
  if(directApproach)l.detourUntil=0;
  // Search only when the intended direct approach is actually obstructed or
  // a current disturbance has no immediate clear exit. Each path is cached.
  if(config.sensing&&!ground&&d>5&&
      (approach&&!directApproach||escape&&(Math.hypot(l.threatX,l.threatY)<.15||!segmentOpen(c,c.x,c.y,tx,ty)))){
    if(findRoute(c,l,purpose,tx,ty)&&followRoute(c,l))return;
  }
  const radius=(l.mode==='patrol'?40:p.role==='school'?30:p.role==='burrower'?20:22)*(1-p.territory*.35);
  let best=-Infinity,bx=c.x,by=c.y;
  const depth=(p.depth[0]+p.depth[1])*.5*H;
  const disturbanceAt=ENV.modules.livingPhysics?.disturbanceAt;
  for(let k=0;k<10;k++){
    const angle=(l.id*.61803398875+l.decision*.38196601125+k*.61803398875)*TAU;
    const r=k===0?0:radius*(.45+.55*(k%3)/2);
    const x=clamp(ax+Math.cos(angle)*r,c.s.ox,W-1-c.s.right);
    const y=ground?c.y:clamp(ay+Math.sin(angle)*r*.7,c.s.oy,H-1-c.s.bottom);
    if(!anchorOpen(c,x,y)||!segmentOpen(c,c.x,c.y,x,y))continue;
    let score=-Math.abs(y-depth)/Math.max(24,H)*.4+Math.cos(angle-c.heading)*.18;
    if(approach)score-=Math.hypot(x-tx,y-ty)*(rejoin||rememberedFood||l.returning?.065:.03);
    else score+=Math.min(20,Math.hypot(x-c.x,y-c.y))*.012;
    if(exploring)score+=(d-Math.hypot(x-tx,y-ty))*.03-recentVisit(l,x,y)*(.18+.18*l.exploration);
    if(config.sensing){
      if(p.aquatic)score+=world[ix(Math.floor(x),Math.floor(y))]===WATER?.7:-1.5;
      if(p.shelter>.3||l.mode==='shelter'||l.mode==='rest')score+=shelterAt(x,y)*(l.mode==='shelter'?3:p.shelter);
      if(p.role==='scavenger'||p.role==='burrower')score+=floorAt(x,y)*1.35;
      if(escape){score+=((x-c.x)*l.threatX+(y-c.y)*l.threatY)*.12;if(disturbanceAt)score-=disturbanceAt(x,y)*3;}
    }
    if(config.resources&&p.forage!=='none'&&(l.mode==='feed'||l.mode==='filter'||l.mode==='browse'||l.mode==='bask'||l.mode==='sift')){
      score+=fieldAt(p.forage==='chem'?'chem':'nutrient',x,y)*(l.mode==='feed'?6:2);
      if(p.forage==='photo')score+=fieldAt('light',x,y)*.8;
      if(l.mode==='browse')score+=shelterAt(x,y)*.5;
    }
    if(score>best){best=score;bx=x;by=y;}
  }
  if(config.sensing&&exploring&&!ground&&ENV.simTime<l.blockedUntil&&findRoute(c,l,'explore',tx,ty)&&followRoute(c,l))return;
  l.goalX=bx;l.goalY=by;l.goalScore=Number.isFinite(best)?best:0;
}

function decide(c,l,p){
  if(config.sensing||config.resources)sample(c,l);
  else{l.flowU=l.flowV=l.disturbance=l.disturbanceX=l.disturbanceY=0;l.wet=1;l.nutrient=0;}
  if(config.sensing)l.alarm=Math.max(l.alarm,l.disturbance*(p.shelter>.5?.65:.35)*(1.1-.2*l.boldness));
  neighbours(c,l,p);
  if(config.sensing&&l.disturbance>.03){
    // Physics supplies a four-probe vector toward quieter reachable material.
    // A disturbance therefore has a legible escape direction, while the same
    // threat steering and native collision still handle the actual movement.
    const d=Math.hypot(l.disturbanceX,l.disturbanceY),k=d>1?1/d:1;
    l.threatX+=l.disturbanceX*k;l.threatY+=l.disturbanceY*k;
  }
  const oldMode=l.mode;chooseMode(c,l,p);
  // Perception refreshes faster than intentions. Re-picking a random waypoint
  // at perception frequency makes a lively organism merely jitter in place.
  if(oldMode!==l.mode||l.mode==='refuge'||ENV.simTime>=l.goalUntil||Math.hypot(l.goalX-c.x,l.goalY-c.y)<3||!anchorOpen(c,l.goalX,l.goalY)||config.sensing&&!segmentOpen(c,c.x,c.y,l.goalX,l.goalY)){
    chooseGoal(c,l,p);l.goalUntil=ENV.simTime+clamp(p.period*.4,3,9);
  }
  l.decision++;l.nextDecision=ENV.simTime+.15+(l.id%7)*.009;metrics.decisions++;
}
function edibleTarget(c,i){
  if(!Number.isInteger(i)||i<0||i>=N||envProt[i]||!c.s.food.has(world[i]))return false;
  const x=i%W,y=Math.floor(i/W),dx=x-c.x,dy=y-c.y;
  const anchor=ix(Math.floor(c.x),Math.floor(c.y));
  if(dx*dx+dy*dy>26*26||envEco&&!envEco.canMove(anchor,i))return false;
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
  // This is visibility for an existing native food sample, not a second
  // neighbourhood scan or permission to move through material. crTouch and
  // crMove still decide whether a real bite or translation can happen.
  for(let k=1;k<n;k++){
    const q=ix(Math.floor(c.x+dx*k/n),Math.floor(c.y+dy*k/n)),t=world[q];
    if(envProt[q]||envEco&&!envEco.canMove(anchor,q)||!crOpen(t)&&!c.s.food.has(t))return false;
  }
  return true;
}
function nativeForage(c,l){
  if(c.s.plantEffect!=='graze'||!(P.crGraze>0)||l.alarm>.25||l.mode==='refuge'||l.hunger<.3&&c.energy>=16){
    l.grazeI=-1;l.grazing=false;if(l.activity==='graze')l.activity=l.mode==='feed'&&l.foodSearching?'forage':l.mode;return false;
  }
  if(ENV.simTime>l.grazeUntil||!edibleTarget(c,l.grazeI))l.grazeI=-1;
  if(edibleTarget(c,c.forageI)){
    const fresh=c.forageI,old=l.grazeI;
    if(old<0||(fresh%W-c.x)**2+(Math.floor(fresh/W)-c.y)**2<.75*((old%W-c.x)**2+(Math.floor(old/W)-c.y)**2)){
      l.grazeI=fresh;l.grazeUntil=ENV.simTime+1.5+l.boldness;
    }
  }
  const active=l.grazeI>=0;
  if(active&&!l.grazing)metrics.grazingIntents++;
  l.grazing=active;
  if(active)l.activity='graze';
  else if(l.activity==='graze')l.activity=l.mode==='feed'&&l.foodSearching?'forage':l.mode;
  return active;
}
function steer(c,dt=stepDt){
  if(!handles(c))return;
  const l=c.living||initialise(c),p=profileFor(c.s);dt=clamp(Number(dt)||stepDt,1/240,.1);
  if(ENV.simTime>=l.nextDecision)decide(c,l,p);
  l.alarm=Math.max(0,l.alarm-dt*.35);
  l.hunger=clamp01(l.hunger+dt*(.004+.003*l.effort));
  l.fatigue=clamp01(l.fatigue+dt*(l.mode==='rest'?-(.032+.018*p.rest):l.mode==='hover'?-.012:.0025*l.effort*(.5+p.rest)));
  const beforeX=c.dx||0,beforeY=c.dy||0,ground=c.s.kind==='crawler';
  if(P.crSpeed<=0){c.dx=c.dy=l.propulsionX=l.propulsionY=0;l.effort=0;return;}
  // Preserve the native hunter's committed wind-up, strike and recovery.
  if(c.prey||c.huntPhase){l.activity=c.huntPhase||'hunt';l.propulsionX=beforeX;l.propulsionY=beforeY;l.effort=clamp01(Math.hypot(beforeX,beforeY)/Math.max(.05,c.s.speed*P.crSpeed));return;}
  const grazing=nativeForage(c,l),targetX=grazing?l.grazeI%W:l.goalX,targetY=grazing?Math.floor(l.grazeI/W):l.goalY;
  let dx=targetX-c.x,dy=ground?0:targetY-c.y,d=Math.hypot(dx,dy),sx=d>.5?dx/d:Math.cos(c.heading)*.2,sy=d>.5?dy/d:0;
  let pace=(MODE_PACE[l.mode]||.85)*(.9+.2*l.boldness);
  if(grazing)pace=Math.max(pace,.7);
  if((l.mode==='rest'||l.mode==='hover')&&d<5)pace*=.4;
  if(config.social){const influence=l.routeLength||grazing?.16:.75;sx+=l.socialX*influence;sy+=l.socialY*influence;}
  if(config.sensing){
    if(l.alarm>.1&&!l.routeLength){sx+=l.threatX*3;sy+=l.threatY*3;}
    if(p.aquatic&&l.wet<.55){sx+=(l.sample.gx||0)*1.8;sy+=(l.sample.gy||0)*1.8;}
    if(Math.hypot(l.flowU,l.flowV)>.02)metrics.flowResponses++;
    sx+=l.flowU*p.flow*.8;sy+=l.flowV*p.flow*.8;
    // Social alignment must not pin an entire school against the tank edge.
    // Restore a smooth habitat envelope inside this steering vector, since
    // the native desired velocity is intentionally replaced for these actors.
    const margin=6;
    sx+=.18*(Math.max(0,margin-(c.x-c.s.ox))-Math.max(0,margin-(W-1-c.s.right-c.x)));
    if(!ground){
      sy+=.18*(Math.max(0,margin-(c.y-c.s.oy))-Math.max(0,margin-(H-1-c.s.bottom-c.y)));
      if(!l.routeLength&&!grazing&&l.mode!=='refuge'&&l.mode!=='evade'&&l.mode!=='shelter'){
        const lo=clamp(p.depth[0]*H,c.s.oy,H-1-c.s.bottom),hi=clamp(p.depth[1]*H,lo,H-1-c.s.bottom);
        sy+=clamp((clamp(c.y,lo,hi)-c.y)*.11,-1.4,1.4);
      }
    }
  }
  const len=Math.hypot(sx,sy)||1,base=Math.max(.01,c.s.speed*P.crSpeed),rhythm=clamp((c.speed||base)/base,.5,1.4);
  let px=sx/len*base*pace*rhythm,py=ground?0:sy/len*base*pace*rhythm;
  // Look ahead using current material geometry. Steering slows before a wall;
  // the native entering-edge collision query still performs the final check.
  const lookAhead=l.routeLength?4:10;
  if(config.sensing&&!grazing&&!anchorOpen(c,c.x+px*lookAhead,c.y+py*lookAhead)){
    const a=Math.atan2(py,px),side=((l.id+l.decision)&1)?1:-1;
    let clear=false;
    for(const turn of AVOID_TURNS){
      const x=Math.cos(a+turn*side),y=ground?0:Math.sin(a+turn*side);
      if(anchorOpen(c,c.x+x*5,c.y+y*5)){px=x*base*.55;py=y*base*.55;clear=true;break;}
    }
    if(!clear){px*=.1;py*=.1;}
    l.nextDecision=Math.min(l.nextDecision,ENV.simTime+.06);
  }
  const smooth=1-Math.exp(-dt*(l.alarm>.25?9:4));
  l.driveX+=(px-l.driveX)*smooth;l.driveY+=(py-l.driveY)*smooth;
  l.propulsionX=l.driveX;l.propulsionY=ground?0:l.driveY;
  c.dx=l.propulsionX;c.dy=l.propulsionY;
  // Drift is explicitly one-way coupling to measured material velocity. It
  // can be disabled independently from physics wake generation.
  if(config.sensing&&p.aquatic){c.dx+=l.flowU*Math.max(0,p.flow)*.16;c.dy+=l.flowV*Math.max(0,p.flow)*.16;}
  const speed=Math.hypot(c.dx,c.dy),limit=Math.max(.08,Math.min(2.1,base*2.6));
  if(speed>limit){c.dx*=limit/speed;c.dy*=limit/speed;}
  if(ground)c.dy=0;
  const target=Math.atan2(c.dy,c.dx),delta=Math.atan2(Math.sin(target-c.heading),Math.cos(target-c.heading));
  l.turn=delta;c.heading+=clamp(delta,-c.s.turnRate*dt*60,c.s.turnRate*dt*60);
  const propulsion=Math.hypot(l.propulsionX,l.propulsionY);
  l.effort+=clamp01(1-Math.exp(-dt*5))*(clamp01(propulsion/base)-l.effort);
  const strokeHz=STROKE_RATE[c.s.motion]||3;
  l.strokePhase+=dt*strokeHz*(.35+.9*l.effort);c.reefAlarm=l.alarm;
}
function feed(c,l,p,dt){
  if(!config.resources||p.forage==='none'||l.hunger<.12)return;
  const f=ENV.modules.fields;if(!f?.active||!anchorOpen(c,c.x,c.y))return;
  if(p.aquatic&&l.wet<.15)return;
  if(!['feed','filter','sift','browse','bask','circulate','burrow'].includes(l.mode))return;
  const name=p.forage==='chem'?'chem':'nutrient';if(!f.has?.(name))return;
  const light=p.forage==='photo'?clamp(fieldAt('light',c.x,c.y),0,1):1;
  const amount=Math.min(fieldAt(name,c.x,c.y),dt*(p.role==='filter'?.012:.008)*light);
  if(amount<=0)return;
  const used=-fieldWrite(f,name,c.x,c.y,-amount);if(!(used>0))return;
  ENV.account('field.'+name,-used,'organisms:feeding');
  const assimilated=Math.min(used*.7,Math.max(0,.8-l.reserve)),respired=used-assimilated;
  l.reserve+=assimilated;metrics.resourceUptake+=used;metrics.respired+=respired;
  ENV.account('organism.reserve',assimilated,'organisms:assimilation');ENV.account('organic.respired',respired,'organisms:feeding');
  l.hunger=clamp01(l.hunger-used*8);c.energy=clamp(c.energy+used*18,0,36);
}
// Called only after the native authority consumes a paid aquatic tissue cell.
// The flora owner debits its finite stored cost exactly once, and exports any
// amount this receiver refuses. The numeric return is total accepted input,
// including respiration; the field-resource switch does not suppress food.
function receiveOrganicResource(c,amount){
  if(!Number.isFinite(amount)||!(amount>0)||!c||!handles(c))return 0;
  const l=c.living||initialise(c),assimilated=Math.min(amount*.7,Math.max(0,.8-l.reserve)),respired=amount-assimilated;
  l.reserve+=assimilated;metrics.materialUptake+=amount;metrics.respired+=respired;
  ENV.account('organism.reserve',assimilated,'organisms:native-tissue assimilation');
  ENV.account('organic.respired',respired,'organisms:native-tissue digestion');
  return amount;
}
function afterMove(c,dt=stepDt){
  if(!handles(c)||!c.living)return;const l=c.living,p=profileFor(c.s);
  dt=clamp(Number(dt)||stepDt,1/240,.1);
  const moved=Math.hypot(c.x-l.lastX,c.y-l.lastY);
  l.stall=Math.hypot(l.propulsionX,l.propulsionY)>.04&&moved<.008?l.stall+dt:Math.max(0,l.stall-dt*2);
  if(l.stall>.6){
    l.blockedX=l.goalX;l.blockedY=l.goalY;l.blockedUntil=ENV.simTime+12;
    l.nextDecision=-1;l.commitUntil=0;l.goalUntil=0;l.routeLength=0;l.nextNav=ENV.simTime;l.stall=0;metrics.routeBlocked++;
  }
  if(ENV.simTime>=l.nextTrail&&(l.trailCount===0||moved>.001)){
    const k=l.trailCursor*3;l.trail[k]=c.x;l.trail[k+1]=c.y;l.trail[k+2]=ENV.simTime;
    l.trailCursor=(l.trailCursor+1)%8;l.trailCount=Math.min(8,l.trailCount+1);l.nextTrail=ENV.simTime+4;
  }
  l.lastX=c.x;l.lastY=c.y;
  // Native material grazing and predation already award native energy. They
  // also satisfy appetite, without inventing a second payment for that meal.
  const nativeGain=Math.max(0,c.energy-l.observedEnergy),nativeMeals=Math.max(0,(c.nativeMeals||0)-l.observedNativeMeals);
  if(nativeMeals||nativeGain>.001){
    l.hunger=clamp01(l.hunger-Math.max(nativeMeals*.07,nativeGain*.035));
    metrics.nativeMeals+=nativeMeals||1;metrics.nativeMealEnergy+=nativeGain;
  }
  l.observedNativeMeals=c.nativeMeals||0;
  feed(c,l,p,dt);
  l.observedEnergy=c.energy;
  if(config.lifecycle){
    const used=Math.min(l.reserve,dt*(.00012+.00016*l.effort));l.reserve-=used;metrics.respired+=used;
    ENV.account('organism.reserve',-used,'organisms:maintenance');ENV.account('organic.respired',used,'organisms:maintenance');
    c.energy=Math.max(0,c.energy-dt*(.008+(l.reserve<.005?.075:0)));
    l.observedEnergy=c.energy;
    l.starvation=l.reserve<.003&&l.hunger>.95?l.starvation+dt:Math.max(0,l.starvation-dt*2);
    if(l.starvation>90&&c.energy<2&&!c.fade){c.fade=crFadeSec;l.activity='starving';}
  }
}
function releaseReserve(c,l){
  if(!(l.reserve>0))return;
  const f=ENV.modules.fields,x=clamp(Math.floor(c.x),0,W-1),y=clamp(Math.floor(c.y),0,H-1);
  const amount=config.lifecycle&&f?.active&&f.has?.('nutrient')&&!envProt[ix(x,y)]?Math.max(0,fieldWrite(f,'nutrient',x,y,l.reserve)):0;
  if(amount){ENV.account('field.nutrient',amount,'organisms:decomposition');metrics.returned+=amount;}
  metrics.exported+=l.reserve-amount;ENV.account('organism.reserve',-l.reserve,'organisms:retirement');
  if(l.reserve>amount)ENV.account('organic.exported',l.reserve-amount,'organisms:retirement');
  l.reserve=0;
}
function birthFootprint(c,x,y){
  for(const pixel of c.s.pixels){
    const i=crPixelIndex(c.s,x,y,c.facing<0,pixel);
    if(i<0||envProt[i]||!materialOpen(c,world[i]))return false;
    if(envEco?.reefVisit&&!envEco.reefVisit(c,i%W,Math.floor(i/W)))return false;
  }
  return true;
}
function finishStep(){
  if(!isActive())return;
  // The map is bounded by live population plus actors awaiting this cleanup.
  for(const c of stateActors.values())if(c.dead||ENV.tick-c.living.seenTick>1){
    releaseReserve(c,c.living);stateActors.delete(c.living.id);metrics.deaths++;
  }
  if(!config.lifecycle||!crActors.length)return;
  const cap=Math.max(0,Math.floor(P.crCap));if(crActors.length>=cap)return;
  // One rotating candidate per tick, one admission maximum. The child uses
  // the same native footprint and ecology birth checks as ordinary placement.
  const c=crActors[breedCursor++%crActors.length],l=c?.living;
  if(!l||c.dead||c.fade||c.age<30||ENV.simTime<l.nextBreed||l.hunger>.35||l.reserve<.28||c.energy<18)return;
  l.nextBreed=ENV.simTime+20;
  const population=speciesPopulation.get(c.s)||0;
  if(population>=c.s.maxCount)return;
  for(let k=0;k<8;k++){
    const angle=(k+(l.id%8))*TAU/8,r=Math.max(c.s.w,c.s.h)+3,x=c.x+Math.cos(angle)*r,y=c.y+Math.sin(angle)*r;
    if(!anchorOpen(c,x,y,profileFor(c.s).aquatic)||!segmentOpen(c,c.x,c.y,x,y)||!birthFootprint(c,x,y)||envEco?.birth&&!envEco.birth(c.s,Math.floor(x),Math.floor(y),c.facing))continue;
    const child=crMakeActor(c.s,x,y,c.heading,c.facing);child.energy=c.energy*.5;c.energy-=child.energy;l.observedEnergy=c.energy;
    l.reserve-=.2;const n=initialise(child,.16,true);n.hunger=.15;n.fatigue=0;n.homeX=x;n.homeY=y;
    metrics.respired+=.04;ENV.account('organism.reserve',-.04,'organisms:reproduction');ENV.account('organic.respired',.04,'organisms:reproduction');
    crActors.push(child);speciesPopulation.set(c.s,population+1);l.births++;metrics.births++;l.nextBreed=ENV.simTime+75;break;
  }
}
function pose(c){
  const l=c.living;if(!isActive()||!l)return;
  const amp=.3+.7*l.effort,phase=l.strokePhase;
  if(c.s.reefCritter||c.s.livingCritter)c.poseFin=Math.round(Math.sin(phase)*amp);
  if(c.s.motion==='pulse')c.poseSway=phase;
  if(c.s.motion==='ray')c.poseFlap=Math.max(0,Math.sin(phase*.7))*(.35+1.05*l.effort);
  if(c.s.motion==='serpentine'&&c.poseWave)for(let x=0;x<c.s.w;x++)c.poseWave[x]=Math.round(Math.sin(phase-x*.48)*(1-x/Math.max(1,c.s.w-1))*(.6+1.2*l.effort));
}
function inspect(c){
  if(typeof c==='number')c=stateActors.get(c);if(!c||!c.living)return null;
  const l=c.living,p=profileFor(c.s);
  const active=isActive();
  return {id:l.id,species:c.s.id,name:c.s.name,role:p.role,family:p.family,activity:active?l.activity:'native movement',mode:active?l.mode:'native',dormant:!active,x:c.x,y:c.y,
    energy:c.energy,age:c.age,hunger:l.hunger,fatigue:l.fatigue,alarm:l.alarm,effort:l.effort,wet:l.wet,
    flowU:l.flowU,flowV:l.flowV,nutrient:l.nutrient,disturbance:l.disturbance,disturbanceX:l.disturbanceX,disturbanceY:l.disturbanceY,
    neighbours:l.neighbours,mixed:l.mixed,goalX:l.goalX,goalY:l.goalY,homeDistance:Math.hypot(c.x-l.homeX,c.y-l.homeY),
    temperament:{boldness:l.boldness,sociability:l.sociability,exploration:l.exploration},routePurpose:l.routeLength?l.routePurpose:null,
    schoolMemorySeconds:Math.max(0,12-(ENV.simTime-l.schoolSeen)),recentPlaces:l.trailCount,
    localFood:l.localFood,foodMemorySeconds:Math.max(0,60-(ENV.simTime-l.foodSeen)),followingFood:l.followingFood,
    grazing:l.grazing,nativeFood:l.grazing?{x:l.grazeI%W,y:Math.floor(l.grazeI/W),material:world[l.grazeI]}:null,
    reserve:l.reserve,births:l.births,readiness:clamp01((l.reserve-.16)/.12)*clamp01(c.energy/18)*clamp01(c.age/30),commitRemaining:Math.max(0,l.commitUntil-ENV.simTime),routeRemaining:Math.max(0,l.routeLength-l.routeIndex)};
}
function nearest(x,y,r=18){let best=null,d2=r*r;for(const c of stateActors.values())if(!c.dead&&!c.fade){const q=(c.x-x)**2+(c.y-y)**2;if(q<d2){d2=q;best=c;}}return best?inspect(best):null;}
function snapshot(){
  const population={},activities={};let reserve=0,hungry=0;
  for(const c of stateActors.values()){
    reserve+=c.living.reserve;
    if(!c.dead&&!c.fade){population[c.s.id]=(population[c.s.id]||0)+1;activities[c.living.activity]=(activities[c.living.activity]||0)+1;if(c.living.hunger>.7)hungry++;}
  }
  const reserveResidual=metrics.initialReserve+metrics.resourceUptake+metrics.materialUptake-reserve-metrics.respired-metrics.exported-metrics.returned;
  return {...metrics,active:isActive(),config:{...config},population,activities,reserve,reserveResidual,hungry,live,tracked:stateActors.size,bounds:{candidates:CAP,navigationPerQuery:NAV_CAP,navigationPerTick:NAV_TOTAL}};
}
ENV.on('sceneLoaded',reset,40);ENV.on('sceneUnload',reset,-20);ENV.on('alloc',onAllocation);ENV.on('reset',reset);
ENV.on('postStep',finishStep,35);
const api={version:2,config,options:config,setOption,setConfig,isActive,handles,profileFor,beginTick,steer,afterMove,pose,receiveOrganicResource,beforeGridRemap,afterGridRemap,inspect,nearest,snapshot,reset,
  // Bounded geometric diagnostics are useful for reproducible laboratory tests.
  navigation:{anchorOpen,segmentOpen,findRefuge:(c)=>findRefuge(c,c.living||initialise(c)),
    findLocalRoute:(c,x,y,purpose='home')=>findRoute(c,c.living||initialise(c),purpose,x,y)}};
envOrganisms=api;ENV.register('organisms',api);
