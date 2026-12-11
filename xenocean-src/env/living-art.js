// Living Worlds optical detail. This pass reads real plant materials and actual
// thermal/chemical/disturbance fields; it never moves material or adds particles.
// Sparse plant indices and vent windows keep normal rendering bounded. Native
// creature drawing and the existing depth/light compositors still run after it.
const options={enabled:true,flora:true,plumes:true,turbidity:true};
const metrics={plantCells:0,luminousCells:0,plumeCells:0,turbidCells:0,renderMs:0,cacheMs:0};
const floraTypes=new Set([STEM,FROND,BLOOM,VINE,GLOW,FUNGUS,CACTUS,REED,CRYSTAL,PETAL,POD,CORAL,TENDRIL,LILY,THORN]);
const indices=[],lumens=[],windows=[],palette=new Map(),halo=[];
let sceneId=null,lastScan=-Infinity,baseTemp=null,baseChem=null,theme=-1;
const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
const active=()=>!!sceneId&&ENV.scene?.id===sceneId&&options.enabled&&!ENV.recoveryRequired;
for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++){const r=Math.hypot(x,y);if(r<=5)halo.push([x,y,(1-r/5)**2]);}
function clear(){indices.length=lumens.length=windows.length=0;palette.clear();baseTemp=baseChem=null;sceneId=null;lastScan=-Infinity;theme=-1;Object.assign(metrics,{plantCells:0,luminousCells:0,plumeCells:0,turbidCells:0,renderMs:0,cacheMs:0});}
function colors(){
  palette.clear();theme=P.pixelTheme;
  for(const s of ENV.substances){
    if(!s.key.startsWith('living_')||!s.rgb||!floraTypes.has(s.type))continue;
    let rgb=s.rgb;
    // Keep the selected colourway meaningful while preserving authored identity.
    try{const mapped=pixelRGB('#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''));rgb=rgb.map((v,k)=>v+(mapped[k]-v)*.28);}catch(e){}
    palette.set(s.id,{rgb,type:s.type});
  }
}
function scan(){
  const t0=performance.now();indices.length=lumens.length=0;
  for(let i=0;i<N;i++){
    const p=palette.get(envSub[i]);if(!p||!floraTypes.has(world[i]))continue;
    if(indices.length<18000)indices.push(i);
    if(world[i]===GLOW&&lumens.length<192)lumens.push(i);
  }
  lastScan=ENV.tick;metrics.plantCells=indices.length;metrics.luminousCells=lumens.length;metrics.cacheMs=performance.now()-t0;
}
function load(){
  clear();Object.assign(options,{enabled:true,flora:true,plumes:true,turbidity:true});
  if(!ENV.scene?.id.startsWith('living-'))return;sceneId=ENV.scene.id;colors();scan();
  const f=ENV.modules.fields,t=f?.get('temp'),c=f?.get('chem');
  if(t)baseTemp=new Float32Array(t);if(c)baseChem=new Float32Array(c);
  // Device sources already point at the physical outlet, including grid scaling.
  for(const d of ENV.modules.devices?.list?.()||[]){
    if(d.type!=='vent')continue;const s=f?.source?.(d.srcT);if(!s)continue;
    const x=Math.round(s.x*(W-1)),y=Math.round(s.y*(H-1));
    windows.push({id:d.id,x,y,x0:Math.max(0,Math.floor(x-W*.12)),x1:Math.min(W-1,Math.ceil(x+W*.12)),y0:Math.max(0,Math.floor(y-H*.39)),y1:Math.min(H-1,y+Math.ceil(H*.045))});
  }
}
function add(d,i,r,g,b,k){const p=i*4;d[p]+=r*k;d[p+1]+=g*k;d[p+2]+=b*k;}
function pass(d){
  if(!active())return;const t0=performance.now(),f=ENV.modules.fields,realism=ENV.features.realism!==false;
  if(theme!==P.pixelTheme)colors();if(ENV.tick-lastScan>=90)scan();
  const cs=f?.cs||4,fw=f?.fw||1,fh=f?.fh||1,nutrient=f?.get('nutrient'),light=f?.get('light');
  const cell=(x,y)=>Math.min(fh-1,Math.floor(y/cs))*fw+Math.min(fw-1,Math.floor(x/cs));
  if(options.flora){
    for(const i of indices){
      const t=world[i],p=palette.get(envSub[i]);if(!p||!floraTypes.has(t))continue;
      const x=i%W,y=(i-x)/W,k=i*4,j=cell(x,y),bloom=t===BLOOM&&p.type!==BLOOM;
      // Native pollination changes FROND/CORAL directly to BLOOM while retaining
      // substance lineage. A brighter related hue keeps that real transition
      // readable instead of reverting the entire frond to the generic palette.
      const energy=realism ? .88+.10*bound(light?.[j]||0,0,1.5)+.04*bound(nutrient?.[j]||0,0,1) : 1;
      const shade=energy*(.96+((Math.imul(i,2654435761)>>>28)&15)*.005),mix=bloom?.86:.35;
      for(let c=0;c<3;c++){
        const col=bloom?p.rgb[c]*.82+[174,218,193][c]*.18:p.rgb[c];
        d[k+c]+=(col*shade-d[k+c])*mix;
      }
    }
    if(ENV.features.flashy!==false)for(const i of lumens){
      if(world[i]!==GLOW||!palette.has(envSub[i]))continue;
      const x=i%W,y=(i-x)/W,j=cell(x,y),power=.30+.18*bound(nutrient?.[j]||0,0,1);
      for(const [dx,dy,a]of halo){
        const xx=x+dx,yy=y+dy;if(!inb(xx,yy))continue;const q=xx+yy*W;
        if(envProt[q]||world[q]!==WATER||envRegion[q]!==envRegion[i])continue;
        // Check the short ray so local radiance never shines through a wall.
        let blocked=false;const n=Math.max(Math.abs(dx),Math.abs(dy));
        for(let z=1;z<n;z++){const b=Math.round(x+dx*z/n)+Math.round(y+dy*z/n)*W;if(world[b]===ROCK){blocked=true;break;}}
        if(!blocked)add(d,q,8,31,27,a*power);
      }
    }
  }
  metrics.plumeCells=0;
  if(options.plumes&&realism&&f?.active&&baseTemp&&baseChem){
    const heat=f.get('temp'),chem=f.get('chem');
    for(const w of windows){
      const dev=ENV.modules.devices?.get?.(w.id);if(!dev)continue;
      for(let y=w.y0;y<=w.y1;y++)for(let x=w.x0;x<=w.x1;x++){
        const i=x+y*W;if(world[i]!==WATER||envProt[i])continue;
        const j=cell(x,y),thermal=Math.max(0,heat[j]-baseTemp[j]),dissolved=Math.max(0,chem[j]-baseChem[j]);
        const level=bound(thermal*.42+dissolved*.32,0,.65);if(level<.004)continue;
        // Warm suspended mineral load follows the solver's concentration, not a
        // prescribed animated silhouette. The existing optics shade this later.
        add(d,i,69,32,10,level);metrics.plumeCells++;
      }
    }
  }
  metrics.turbidCells=0;
  if(options.turbidity&&realism&&ENV.modules.livingPhysics){
    const p=ENV.modules.livingPhysics;
    // A bounded neighbourhood around native bottom workers; no full-grid scan.
    let workers=0;for(const a of crActors){
      if(a.dead||a.fade||!['scavenger','burrower','grazer'].includes(a.living?.role))continue;
      if(++workers>32)break;const x=Math.floor(a.x),y=Math.floor(a.y+a.s.bottom);
      for(let dy=-3;dy<=3;dy++)for(let dx=-6;dx<=6;dx++){
        const xx=x+dx,yy=y+dy;if(!inb(xx,yy))continue;const i=xx+yy*W;
        if(world[i]!==WATER||envProt[i])continue;
        const z=p.disturbanceAt(xx,yy);if(z<.015)continue;const q=bound(z*.12,0,.10),k=i*4;
        d[k]+=(96-d[k])*q;d[k+1]+=(87-d[k+1])*q;d[k+2]+=(106-d[k+2])*q;metrics.turbidCells++;
      }
    }
  }
  metrics.renderMs+=.1*(performance.now()-t0-metrics.renderMs);
}
ENV.on('sceneLoaded',load,80);ENV.on('sceneUnload',clear,80);ENV.on('alloc',clear,80);ENV.on('reset',clear,80);
ENV.on('render',pass,3);
ENV.register('livingArt',{options,active,setOption(key,value){if(!(key in options))return false;options[key]=!!value;return true;},snapshot:()=>({active:active(),...options,...metrics,ventWindows:windows.length}),refresh:()=>{if(sceneId){colors();scan();}}});
