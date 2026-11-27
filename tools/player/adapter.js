// Paste in the game script after the genome, critters and parameter tables exist.
const PlayerAPI=(() => {
  const num=(v,f=0)=>Number.isFinite(v)?v:f;
  const X=v=>clamp(Math.round(num(v)),0,W-1), Y=v=>clamp(Math.round(num(v)),0,H-1);
  const R=v=>clamp(num(v),0,Math.hypot(W,H)), gid=v=>clamp(Math.round(num(v)),0,genome.length-1);
  const groups={
    curve:'Lace Spleenwort|Firefly Crozier|peano tide loom|moore lantern|gosper sporeveil|Dragonfold kelp|Lévy lyrebloom|Gasket chalice|Bitlace pinnae|Hilbert dust|Vaulted reliquary|Seep colony',
    vine:'gale pennant|spindle braid|ratchet briar|tidal selvedge|shoreline crozier',
    pattern:'Beacon ladder|Heliac pinwheel|Quill candelabra|Lozenge lantern|Tidal aster'
  };
  const all=genome.map((_,i)=>i),genes={all,classic:all.slice(0,Math.min(12,PLANT_BASE_GENES))};
  for(const [key,names] of Object.entries(groups)){
    const wanted=new Set(names.toLowerCase().split('|'));
    genes[key]=all.filter(i=>genome[i].prog&&wanted.has(genome[i].name.toLowerCase()));
  }
  const species=crTypes.map(s=>({id:s.id,role:crEraRoles.get(s)||'other'}));
  const terrain=t=>t===SOIL||t===SAND||t===ROCK;
  function ground(x){
    x=X(x);let y=H-1;
    while(y>=0&&!terrain(world[ix(x,y)]))y--;
    if(y<0)y=H-1;
    while(y>0&&!empty(x,y))y--;
    return y;
  }
  function disc(x,y,r,visit){
    x=X(x);y=Y(y);r=R(r);
    for(let yy=Math.max(0,Math.ceil(y-r));yy<=Math.min(H-1,y+r);yy++){
      const dy=yy-y,half=Math.floor(Math.sqrt(Math.max(0,r*r-dy*dy)));
      for(let xx=Math.max(0,x-half);xx<=Math.min(W-1,x+half);xx++)visit(xx,yy,ix(xx,yy),xx-x,dy);
    }
  }
  // crSpawn only admits edge entrants. Use its actor schema and footprint test at the requested spot.
  function critter(x,y,id){
    if(!P.crOn||crActors.length>=P.crCap)return false;
    let s,total=0;
    for(const t of crTypes){
      if((id!=null&&t.id!==id)||t.w>W||t.h>H||crActors.filter(c=>c.s===t).length>=t.maxCount)continue;
      const weight=id==null?t.spawnWeight*crEraWeight(t):1;
      if(weight>0&&Math.random()*(total+=weight)<weight)s=t;
    }
    if(!s)return false;
    x=clamp(X(x),s.ox,W-1-s.right);y=clamp(Y(y),s.oy,H-1-s.bottom);
    const facing=rand(2)?1:-1,heading=facing>0?0:Math.PI;
    if(s.kind==='crawler'){
      let surface=crSurface(s,x,y,6);
      if(!Number.isFinite(surface))surface=crSurface(s,x,clamp(ground(x)-s.bottom,s.oy,H-1-s.bottom),6);
      if(!Number.isFinite(surface))return false;
      y=surface;
    }
    for(const p of s.pixels){const t=world[crPixelIndex(s,x,y,facing<0,p)];
      if(!crOpen(t)&&!(s.kind==='burrower'&&(t===SOIL||t===SAND)))return false;}
    crActors.push({s,x,y,heading,vx:0,vy:0,age:0,energy:18,outbreak:false,facing,reverseTicks:0,faceLock:0,speed:0,
      wander:heading,bend:0,bendGoal:0,bendTicks:0,avoid:0,leg:0,rest:60+rand(241),goalX:x,goalY:y,terrainClip:false,
      fade:0,dead:false,next:-1,prey:null,rolled:false});
    if(!crSeen.has(s.id)){crSeen.add(s.id);crEraNotice(s.name+': '+s.blurb);}return true;
  }
  // A permanent write starts a new baseline. Timed writes are leases in insertion order.
  const leases=new Map(),glows=[];
  function param(key,value,sec=0){
    if(key==='plasmaSpeed')key='plasmaTimeSpeed';
    if(typeof key!=='string'||!Object.prototype.hasOwnProperty.call(PARAM_BY_KEY,key)||!Number.isFinite(value))return;
    const v=boundedParam(PARAM_BY_KEY[key],value);
    if(num(sec)>0){
      let group=leases.get(key);if(!group)leases.set(key,group={base:P[key],holders:[]});
      group.holders.push({v,left:sec});
    }else leases.delete(key);
    setParam(key,v); // includes refreshRow and afterChange
  }
  function update(seconds){
    const dt=Math.max(0,num(seconds));
    for(const [key,g] of leases){
      const prev=g.holders[g.holders.length-1];g.holders=g.holders.filter(h=>(h.left-=dt)>0);
      const top=g.holders[g.holders.length-1];if(!top)leases.delete(key);
      if(prev!==top)setParam(key,top?top.v:g.base);
    }
    for(let i=glows.length-1;i>=0;i--)if((glows[i].t+=dt)>=glows[i].dur)glows.splice(i,1);
  }
  return {
    get W(){return W;},get H(){return H;},rand:n=>rand(Math.max(0,Math.floor(num(n)))),rnd:Math.random,
    genes,species,ground,get:(x,y)=>world[ix(X(x),Y(y))],toast:t=>{if(typeof t==='string')toast(t);},
    plant(x,y,g){x=X(x);const floor=ground(x);y=Math.min(Y(num(y,floor)),floor);if(!empty(x,y))y=floor;if(empty(x,y))growPlant(x,y,gid(g));},
    seed(x,y,g){x=X(x);y=Y(y);if(empty(x,y)){set(x,y,SEED,gid(g));wet[ix(x,y)]=4;}},
    water(x,y,r,amount=1){const p=clamp(num(amount),0,1);disc(x,y,r,(x,y)=>{if(Math.random()<p)put(x,y,WATER,0);});},
    soil:(x,y,r)=>disc(x,y,r,(x,y)=>put(x,y,SOIL,0)),erase:(x,y,r)=>disc(x,y,r,(x,y)=>set(x,y,EMPTY)),
    sun(x,y,r,amount=1){const p=clamp(num(amount),0,1);if(p)disc(x,y,r,(x,y,i)=>{sun[i]=Math.min(65535,sun[i]+P.sunPaint*p);if(world[i]===SEED)wet[i]=Math.max(wet[i],Math.round(22*p));});},
    blow(x,y,dx,dy,power=1){const p=clamp(num(power),0,1);if(p)blow(X(x),Y(y),num(dx)*p,num(dy)*p);},
    vortex(x,y,r,strength){r=R(r);const s=clamp(num(strength),-P.windCap,P.windCap),v=P.windVMax;
      disc(x,y,r,(x,y,i,dx,dy)=>{const d=Math.hypot(dx,dy);if(!d||!loose(world[i]))return;
        const kick=s*(1-d/(r+1))/d;vx[i]=clamp(vx[i]-dy*kick,-v,v);vy[i]=clamp(vy[i]+dx*kick,-v,v);});},
    critter,era(i){if(!P.eraOn||!P.crOn)return;crEraEnter(i==='next'?((crEra?.index??-1)+1)%crEraRows.length:clamp(Math.round(num(i)),0,crEraRows.length-1));},
    fire(x,y){let best=Infinity,bx,by;disc(x,y,10,(xx,yy,i,dx,dy)=>{const d=dx*dx+dy*dy;
      if(d<best&&burnIsVine(world[i])&&!burnTimer[i]){best=d;bx=xx;by=yy;}});return best<Infinity&&burnIgnite(bx,by);},
    param,plasmaTheme:(i,s)=>param('plasmaTheme',clamp(Math.round(num(i)),0,7),s),pixelTheme:(i,s)=>param('pixelTheme',clamp(Math.round(num(i)),0,7),s),
    glows,glow(x,y,r,color,sec){if(num(sec)>0)glows.push({x:X(x),y:Y(y),r:R(r),color:typeof color==='string'?color:'#fff',t:0,dur:sec});},update
  };
})();
