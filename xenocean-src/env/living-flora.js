// Living Worlds 003: explicitly aquatic native programmed plants.
// New tissue occupies the same material arrays as historical plants. Every
// displaced water cell follows a bounded connected-water path to real EMPTY.
// No hidden water reservoir, decorative growth layer, or global pathfinder.
const F=()=>ENV.modules.fields;
const colonies=new Map(),programs=new Map(),cellOwners=new Map();
let ownershipW=0,ownershipH=0;
const cfg={enabled:true,maxColonies:24,maxPathNodes:2048,maxPlacementsPerTick:8};
const metrics={};let sequence=0,budgetTick=-1,placements=0,visits=0,seen=new Uint32Array(0),parents=new Int32Array(0),stamp=0;
const limit=(v,d,lo,hi)=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),lo,hi):d;
const defs={
  kelp:{name:'Tideglass ribbon kelp',seed:'#56b794',every:22,height:52,spread:16,tissue:FROND,root:REED,cost:.0014,light:.018},
  fan:{name:'Veinlight branching fan',seed:'#c58bab',every:26,height:34,spread:28,tissue:CORAL,root:CORAL,cost:.0016,light:.012},
  filament:{name:'Currentlace filament colony',seed:'#71b5c1',every:18,height:23,spread:25,tissue:TENDRIL,root:VINE,cost:.0009,light:.010},
  seagrass:{name:'Siltroot meadow grass',seed:'#94ae69',every:24,height:28,spread:12,tissue:FROND,root:REED,cost:.0011,light:.022},
  lumen:{name:'Lanternvein luminous frond',seed:'#b3c6d4',every:30,height:31,spread:20,tissue:VINE,root:VINE,cost:.0015,light:.006}
};
function resetMetrics(){for(const k of ['growth','regrowth','waterDisplaced','displacementSteps','refusedSpace','refusedPolicy','refusedNutrient','refusedLight','refusedAttachment','refusedCapacity','pathQueries','pathVisits','peakPathVisits','resourceUptake','tissueResource','exportedResource','consumerTransfer','consumedCells','lostCells','rootAdmissions','budgetDeferred'])metrics[k]=0;}
resetMetrics();
function point(c,n){const x=Math.round(c.x+n.dx),y=Math.round(c.y+n.dy);return inb(x,y)?y*W+x:-1;}
function key(c,x,y){return (x-Math.round(c.x))+','+(y-Math.round(c.y));}
function state(c){return c.s.aquatic;}
// Region admission is checked independently of global event anchors. The
// native ecology gate remains authoritative for every biological write.
function allowed(i,c){
  if(i<0||i>=N||envProt[i]||ENV.features.abiotic)return false;
  const root=Math.round(c.y)*W+Math.round(c.x),r=envRegion[root];
  const policy=ENV.regionPolicy?.(envRegion[i])||ENV.regions[envRegion[i]]?.policy||ENV.policy;
  if(policy?.dry||policy?.liquidAllowed===false)return false;
  return (!envEco||envEco.writeAllowed(i,r))&&(!envEco||envEco.canMove(root,i));
}
function substrate(c){
  const x=Math.round(c.x),y=Math.round(c.y),opts=state(c).options;
  for(const [dx,dy]of [[0,1],[0,-1],[-1,0],[1,0]]){
    const xx=x+dx,yy=y+dy;if(!inb(xx,yy))continue;
    const i=yy*W+xx,t=world[i];
    if((t===SOIL||t===SAND||t===ROCK)&&(!opts.substrate||opts.substrate.includes(t)))return i;
  }
  return -1;
}
function syncOwnership(){
  if(ownershipW===W&&ownershipH===H)return;
  ownershipW=W;ownershipH=H;cellOwners.clear();
  for(const c of colonies.values())for(const n of state(c).nodes.values()){
    const i=point(c,n);if(!n.lost&&i>=0&&world[i]===n.t&&gene[i]===c.g&&!cellOwners.has(i))cellOwners.set(i,{c,n});
  }
}
function live(c,n){syncOwnership();const i=point(c,n),o=cellOwners.get(i);return i>=0&&o?.c===c&&o.n===n&&world[i]===n.t&&gene[i]===c.g;}
function lose(c,n,consumer=null){
  if(n.lost)return 0;
  n.lost=true;c.cells=Math.max(0,c.cells-1);metrics.lostCells++;
  const i=point(c,n),owner=cellOwners.get(i);if(owner?.c===c&&owner.n===n)cellOwners.delete(i);
  const amount=n.cost;n.cost=0;metrics.tissueResource-=amount;
  let transferred=0;
  if(consumer&&amount>0){
    const receipt=ENV.modules.organisms?.receiveOrganicResource?.(consumer,amount);
    transferred=Number.isFinite(receipt)?clamp(receipt,0,amount):0;
  }
  metrics.consumerTransfer+=transferred;metrics.exportedResource+=amount-transferred;
  ENV.account('flora.tissueResource',-amount,consumer?'native grazing':'tissue loss');
  ENV.account('flora.consumerTransfer',transferred,'native grazing');
  ENV.account('flora.exportedResource',amount-transferred,consumer?'unaccepted native grazing':'tissue loss');
  return transferred;
}
function nativeInteraction(consumer,i,oldType,oldGene,mode){
  syncOwnership();const owner=cellOwners.get(i);if(!owner||owner.c.g!==oldGene||owner.n.t!==oldType||owner.n.lost)return 0;
  if(world[i]===EMPTY&&mode==='graze'){metrics.consumedCells++;return lose(owner.c,owner.n,consumer);}
  // Pollination and bloom grazing transform one surviving native tissue cell.
  // Its paid store remains with that cell; no biomass is invented or removed.
  if(gene[i]===oldGene&&crPlants.has(world[i]))owner.n.t=world[i];
  return 0;
}
function supported(c,n){
  const s=state(c);let guard=0;
  while(n&&guard++<=c.max){if(!live(c,n))return false;if(n.parent===null)return substrate(c)>=0;n=s.nodes.get(n.parent);}
  return false;
}
function neighbour(c,x,y){
  const s=state(c);for(const [dx,dy]of [[0,1],[0,-1],[-1,0],[1,0],[-1,1],[1,1],[-1,-1],[1,-1]]){
    const n=s.nodes.get(key(c,x+dx,y+dy));if(n&&supported(c,n))return n;
  }return null;
}
function canPlace(c,x,y){
  if(!cfg.enabled||!state(c)||state(c).rootCropped||!inb(x,y)||!allowed(y*W+x,c))return false;
  for(const a of crActors){
    if(a.dead||a.fade)continue;
    const left=Math.floor(a.x)-a.s.ox,top=Math.floor(a.y)-a.s.oy;
    if(x>=left&&x<left+a.s.w&&y>=top&&y<top+a.s.h)return false;
  }
  const t=world[y*W+x];
  if(t===WATER)return true;
  return t===EMPTY&&[[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>inb(x+dx,y+dy)&&world[(y+dy)*W+x+dx]===WATER);
}
function pathToAir(start,c){
  if(world[start]===EMPTY)return [start];
  if(seen.length!==N){seen=new Uint32Array(N);parents=new Int32Array(N);stamp=0;}
  stamp=(stamp+1)>>>0;if(!stamp){seen.fill(0);stamp=1;}
  // Best-first ascent follows hydrostatic displacement towards a free surface.
  // A heap bounds obstacle detours without flood-filling the entire aquarium.
  const heap=[start],scores=[0];seen[start]=stamp;parents[start]=-1;
  const rootX=start%W,rootY=Math.floor(start/W),g=plantFrame(rootX,rootY);
  const score=i=>{const x=i%W-rootX,y=Math.floor(i/W)-rootY;return -(x*g.ux+y*g.uy)+.07*Math.abs(x*g.sx+y*g.sy);};
  function push(i){let at=heap.length;heap.push(i);scores.push(score(i));while(at){const p=(at-1)>>1;if(scores[p]<=scores[at])break;[heap[p],heap[at]]=[heap[at],heap[p]];[scores[p],scores[at]]=[scores[at],scores[p]];at=p;}}
  function pop(){const i=heap[0],last=heap.pop(),v=scores.pop();if(heap.length){heap[0]=last;scores[0]=v;let at=0;for(;;){let b=at,l=at*2+1,r=l+1;if(l<heap.length&&scores[l]<scores[b])b=l;if(r<heap.length&&scores[r]<scores[b])b=r;if(b===at)break;[heap[b],heap[at]]=[heap[at],heap[b]];[scores[b],scores[at]]=[scores[at],scores[b]];at=b;}}return i;}
  let examined=0,finish=-1;metrics.pathQueries++;
  const remaining=Math.min(cfg.maxPathNodes,cfg.maxPathNodes*2-visits);
  while(heap.length&&examined<remaining){
    examined++;
    const i=pop();if(world[i]===EMPTY){finish=i;break;}
    const x=i%W,y=Math.floor(i/W);
    for(const [dx,dy]of [[0,-1],[-1,0],[1,0],[0,1]]){
      const xx=x+dx,yy=y+dy;if(!inb(xx,yy))continue;
      const j=yy*W+xx;if(seen[j]===stamp||!allowed(j,c)||(world[j]!==WATER&&world[j]!==EMPTY)||envEco&&!envEco.canMove(i,j))continue;
      seen[j]=stamp;parents[j]=i;push(j);
    }
  }
  metrics.pathVisits+=examined;metrics.peakPathVisits=Math.max(metrics.peakPathVisits,examined);visits+=examined;
  if(finish<0)return null;
  const path=[];for(let i=finish;i>=0;i=parents[i]){path.push(i);if(path.length>cfg.maxPathNodes)return null;}
  return path.reverse();
}
function exchange(a,b){
  // These are material-attached records. Protection and region ownership are
  // spatial records and remain in place; every endpoint was checked above.
  for(const ar of [world,age,wet,sun,gene,vx,vy,moved,burnTimer,envSub]){const v=ar[a];ar[a]=ar[b];ar[b]=v;}
}
function consumeAt(x,y,amount){
  const f=F(),arr=f?.get?.('nutrient');if(!f?.active||!arr)return null;
  const i=f.coarseIndex(x,y),before=arr[i];if(!Number.isFinite(before)||before<amount)return null;
  arr[i]=before-amount;
  return {arr,i,before,used:before-arr[i]};
}
function place(c,x,y,t){
  syncOwnership();
  const s=state(c);if(!s||!canPlace(c,x,y))return false;
  if(budgetTick!==ENV.tick){budgetTick=ENV.tick;placements=0;visits=0;}
  if(placements>=cfg.maxPlacementsPerTick||visits>=cfg.maxPathNodes*2){metrics.budgetDeferred++;return false;}
  const i=y*W+x,k=key(c,x,y),root=k==='0,0',old=s.nodes.get(k);
  if(!old&&s.nodes.size>=c.max){metrics.refusedCapacity++;return false;}
  const parent=root?null:neighbour(c,x,y);
  if(substrate(c)<0||(!root&&!parent)){metrics.refusedAttachment++;return false;}
  const f=F(),light=Math.max(0,Number(f?.at?.('light',x,y))||0);
  if(!root&&light<s.def.light){metrics.refusedLight++;return false;}
  const cost=s.def.cost*(t===GLOW?1.5:1),nutrient=f?.get?.('nutrient'),ci=f?.coarseIndex?.(c.x,c.y);
  if(!f?.active||!nutrient||nutrient[ci]<cost){metrics.refusedNutrient++;return false;}
  const path=pathToAir(i,c);if(!path){metrics.refusedSpace++;return false;}
  const uptake=consumeAt(c.x,c.y,cost);if(!uptake){metrics.refusedNutrient++;return false;}
  // Vacancy propagation moves each water cell one adjacent step. The reverse
  // operation restores the exact records if the native biological writer refuses.
  for(let z=path.length-1;z>0;z--)exchange(path[z],path[z-1]);
  set(x,y,t,c.g);
  if(world[i]!==t||gene[i]!==c.g){for(let z=1;z<path.length;z++)exchange(path[z-1],path[z]);uptake.arr[uptake.i]=uptake.before;metrics.refusedPolicy++;return false;}
  // A previous colony may have lost this cell since its bounded audit. Settle
  // its store once before another same-gene colony owns the replacement.
  const former=cellOwners.get(i);if(former)lose(former.c,former.n);
  const tissueName=Object.keys(plantA.mats).find(name=>plantA.mats[name]===t);
  const substance=s.options.substances?.[tissueName]||s.substance;
  const sub=substance?ENV.SUB[String(substance).toUpperCase()]:undefined;
  if(Number.isInteger(sub)&&ENV.substances[sub]?.type===t)envSub[i]=sub;
  let n=old;
  if(!n){n={dx:x-Math.round(c.x),dy:y-Math.round(c.y),t,parent:parent?key(c,c.x+parent.dx,c.y+parent.dy):null,cost:0,lost:false};s.nodes.set(k,n);}
  if(n.lost){metrics.regrowth++;n.lost=false;}
  n.cost+=uptake.used;n.t=t;n.parent=parent?key(c,c.x+parent.dx,c.y+parent.dy):null;cellOwners.set(i,{c,n});
  c.cells++;c.idle=0;placements++;metrics.growth++;metrics.waterDisplaced+=path.length>1?1:0;metrics.displacementSteps+=path.length-1;
  metrics.resourceUptake+=uptake.used;metrics.tissueResource+=uptake.used;
  ENV.account('flora.nutrient',-uptake.used,'aquatic tissue growth');ENV.account('flora.tissueResource',uptake.used,'aquatic tissue growth');
  ENV.account('field.nutrient',-uptake.used,'living flora uptake');
  s.lastGrowth=ENV.simTime;return true;
}
function audit(c){
  const s=state(c),nodes=[...s.nodes.values()];let repairs=0;
  for(let z=0;z<Math.min(8,nodes.length);z++){
    const n=nodes[(s.audit++)%nodes.length];if(live(c,n))continue;
    if(!n.lost)lose(c,n);
    if(s.rootCropped||repairs||n.parent!==null&&!supported(c,s.nodes.get(n.parent)))continue;
    const i=point(c,n);if(i>=0&&place(c,i%W,Math.floor(i/W),n.t))repairs++;
  }
  return repairs;
}
function nativeStep(p,a){
  const s=p.s.aquatic,c=s.owner;if(!c||!cfg.enabled)return true;
  if(audit(c)||s.rootCropped||c.cells>=c.max||!supported(c,s.nodes.get('0,0')))return true;
  // Ribbon lamina develops in later native turns: each added side cell pays
  // its own material-space/resource transaction. Never paint a whole blade.
  s.turn++;
  if(s.blades.length&&(s.turn%3!==0||s.tips.every(t=>t.done))){
    const b=s.blades.shift(),x=Math.round(c.x)+b.x,y=Math.round(c.y)+b.y;
    if(place(c,x,y,FROND))return true;
    if(++b.tries<8&&!s.nodes.has(key(c,x,y)))s.blades.push(b);
  }
  // One tip, bounded alternatives, one successful tissue placement per turn.
  const tip=s.tips[s.cursor++%s.tips.length];if(!tip||tip.done)return true;
  const f=F(),rx=Math.round(c.x),ry=Math.round(c.y),dir=s.direction,side=[-dir[1],dir[0]],n=tip.steps+1;
  if(n>tip.length){tip.done=true;return true;}
  const w=tip.order?tip.slope*n+(s.kind==='filament'?Math.sin(n*.62+s.phase+tip.slope)*1.4:0):Math.sin(n*.21+s.phase)*(s.kind==='kelp'?2:s.kind==='filament'?3:1.2);
  const flowX=f?.flowAt?.(rx+tip.x,ry+tip.y)?.vx||0,flowY=f?.flowAt?.(rx+tip.x,ry+tip.y)?.vy||0;
  const current=clamp((flowX*side[0]+flowY*side[1])*3,-1,1);
  const idealX=tip.ox+dir[0]*n+side[0]*(w+current),idealY=tip.oy+dir[1]*n+side[1]*(w+current);
  let dx=Math.sign(idealX-tip.x),dy=Math.sign(idealY-tip.y);
  if(!dx&&!dy){dx=dir[0];dy=dir[1];}
  let choices=[[dx,dy],[dir[0],dir[1]],[side[0],side[1]],[-side[0],-side[1]]];
  // Low light biases growth toward the brighter adjacent candidate. Scores do
  // not create photons or override obstacle, root, resource or region gates.
  choices=choices.map(([xx,yy],order)=>({xx,yy,order,light:f?.at?.('light',rx+tip.x+xx,ry+tip.y+yy)||0})).sort((a,b)=>(b.light-a.light)*2+a.order-b.order);
  let advanced=false;
  for(const v of choices){
    const nx=tip.x+v.xx,ny=tip.y+v.yy;
    if(Math.abs(nx*side[0]+ny*side[1])>s.spread||Math.abs(nx*dir[0]+ny*dir[1])>s.height)continue;
    const t=s.kind==='lumen'&&n%7===0?GLOW:tip.order?s.def.tissue:s.def.root;
    const conduit=s.nodes.get(key(c,rx+nx,ry+ny)),existing=conduit&&supported(c,conduit);
    // A bud may advance one adjacent step through its own connected paid
    // tissue. Expanded ribbon lamina must not imprison its growing tip.
    if(!existing&&!place(c,rx+nx,ry+ny,t))continue;
    tip.x=nx;tip.y=ny;tip.steps++;tip.blocked=0;advanced=true;
    if(!existing&&s.kind==='kelp'&&!tip.order&&n>3&&n<s.height-2&&s.blades.length<48){
      const twist=Math.sin(n*.24+s.phase)>=0?1:-1,width=n<s.height*.75&&n%4!==0?2:1;
      for(let w=1;w<=width;w++)s.blades.push({x:nx+side[0]*twist*w,y:ny+side[1]*twist*w,tries:0});
      if(n%3===0)s.blades.push({x:nx-side[0]*twist,y:ny-side[1]*twist,tries:0});
    }
    const interval=s.kind==='fan'?7:s.kind==='filament'?5:s.kind==='seagrass'?5:9;
    if(!tip.order&&n%interval===0&&s.tips.length<12){
      const sign=((n/interval|0)&1)?-1:1,len=Math.max(3,Math.floor((s.height-n)*(s.kind==='fan'?.65:.26)));
      s.tips.push({x:nx,y:ny,ox:nx,oy:ny,steps:0,length:len,slope:sign*(s.kind==='fan'?1.1:s.kind==='filament'?1.7:.8),order:1,blocked:0,done:false});
    }
    if(s.kind==='filament'&&tip.order===1&&n%6===0&&s.tips.length<12){
      // Short native branchlets turn the two founding filaments into a loose
      // colony. They use the same one-cell light/resource/water transaction.
      s.tips.push({x:nx,y:ny,ox:nx,oy:ny,steps:0,length:Math.max(3,Math.min(7,tip.length-n+2)),slope:-Math.sign(tip.slope)*.65,order:2,blocked:0,done:false});
    }
    break;
  }
  if(!advanced&&++tip.blocked>18){tip.blocked=0;s.cursor++;}
  return true;
}
for(const [kind,d]of Object.entries(defs)){
  const prog={name:d.name,seed:d.seed,every:d.every,maxCells:420,aquatic:true,
    init(p){const o=p.s.options||{},v=o.direction||[0,-1],horizontal=Math.abs(v[0])>Math.abs(v[1]);
      p.s.aquatic={kind,def:d,options:o,owner:null,nodes:new Map(),blades:[],turn:0,tips:[{x:0,y:0,ox:0,oy:0,steps:0,length:limit(o.height,d.height,6,120),slope:0,order:0,blocked:0,done:false}],
        direction:horizontal?[Math.sign(v[0])||1,0]:[0,Math.sign(v[1])||-1],height:limit(o.height,d.height,6,120),spread:limit(o.spread,d.spread,4,50),
        phase:Math.random()*Math.PI*2,cursor:0,audit:0,rootCropped:false,lastGrowth:ENV.simTime,substance:o.substance||null};
      const s=p.s.aquatic;
      if(kind==='seagrass')s.tips=[-.38,-.19,0,.19,.38].map(slope=>({x:0,y:0,ox:0,oy:0,steps:0,length:Math.round(s.height*(1-Math.abs(slope)*.5)),slope,order:1,blocked:0,done:false}));
      if(kind==='filament')s.tips=[-1.65,1.65].map(slope=>({x:0,y:0,ox:0,oy:0,steps:0,length:Math.round(s.height*.72),slope,order:1,blocked:0,done:false}));
    },step:nativeStep};
  prog.gid=genome.length;genome.push({name:d.name,seed:d.seed,prog});PLANT_PROGRAMS.push(prog);programs.set(kind,prog);
  ENV.setSpeciesProfile('genome:'+prog.gid,{name:d.name,energy:'photo',aquatic:true,needsLiquid:true,dry:false,temp:[.03,.95],substrate:'surface',habitat:'water',kind:'programmed-plant'});
}
ENV.modules.ecology?.refresh();
function admit(c){
  if(colonies.size>=cfg.maxColonies)return false;
  const s=state(c);s.owner=c;s.id=++sequence;
  if(!s.options.direction){const f=plantFrame(c.x,c.y);s.direction=Math.abs(f.ux)>Math.abs(f.uy)?[Math.sign(f.ux),0]:[0,Math.sign(f.uy)];}
  if(!place(c,Math.round(c.x),Math.round(c.y),s.def.root))return false;
  // Stagger native growth clocks so equally aged colonies do not all compete
  // for the first frame's bounded displacement budget on every growth turn.
  c.acc=((s.id*.61803398875)%1)*c.every;
  colonies.set(s.id,c);metrics.rootAdmissions++;return true;
}
function plant(x,y,o={}){
  x=Math.round(x);y=Math.round(y);const prog=programs.get(o.kind||'kelp');
  if(!prog||!inb(x,y)||colonies.size>=cfg.maxColonies)return {ok:false,reason:'colony limit or invalid seed'};
  const c=plantSpawn(x,y,prog.gid,o);if(!c)return {ok:false,reason:'native spacing or instance limit'};
  return {ok:true,id:state(c).id,gene:c.g};
}
function reset(){colonies.clear();cellOwners.clear();ownershipW=W;ownershipH=H;sequence=0;budgetTick=-1;resetMetrics();}
function remap(){
  // Called after native layer translation and true aquatic-anchor translation.
  // Cropped cells are settled once; an out-of-grid root never snaps to an edge.
  ownershipW=ownershipH=0;syncOwnership();
  for(const c of colonies.values()){
    const s=state(c);
    // Cropping removes the native root, rather than storing a dormant seed.
    // Retained orphan tissue keeps its finite edible store, but expanding the
    // viewport later cannot author a replacement root at the old coordinate.
    if(!inb(Math.round(c.x),Math.round(c.y)))s.rootCropped=true;
    for(const n of s.nodes.values())if(!n.lost&&!live(c,n))lose(c,n);
  }
}
ENV.on('sceneUnload',reset,-10);ENV.on('reset',reset,-10);
const api={plant,admit,canPlace,place,nativeInteraction,remap,config:cfg,setOption(k,v){if(k==='enabled')cfg.enabled=!!v;},
  snapshot(){const rows=[];for(const [id,c]of colonies){const s=state(c);rows.push({id,kind:s.kind,x:c.x,y:c.y,cells:c.cells,max:c.max,attached:!s.rootCropped&&substrate(c)>=0,rootCropped:s.rootCropped,lastGrowth:s.lastGrowth,height:s.height});}
    return {...metrics,enabled:cfg.enabled,colonies:rows,ownedCells:cellOwners.size,resourceResidual:metrics.resourceUptake-metrics.tissueResource-metrics.exportedResource-metrics.consumerTransfer,
      limits:{pathNodes:cfg.maxPathNodes,placementsPerTick:cfg.maxPlacementsPerTick,colonies:cfg.maxColonies},waterReservoir:0};},
  definitions:()=>Object.entries(defs).map(([kind,d])=>({kind,name:d.name,gene:programs.get(kind).gid}))};
envLivingFlora=api;ENV.register('livingFlora',api);
