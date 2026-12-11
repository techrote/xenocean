// XENOCEAN v6 / Living Worlds — original deterministic environmental recipes.
// The physical material grid, native actors and existing fields/ecology remain
// authoritative. Every wet habitat contains real WATER cells as well as its
// authored optical medium; no sprite or preview pretends to be fluid motion.
const SC=ENV.modules.scenes;
if(!SC)throw new Error('scenes.js must precede scenes-living.js');
const defineSub=(id,type,rgb,tags,extra={})=>ENV.defineSubstance(id,{type,rgb,tags,mix:.88,grain:.10,...extra});
defineSub('living_basalt',ROCK,[49,64,72],['rock','solid']);
defineSub('living_fossil',ROCK,[103,112,111],['rock','solid'],{grain:.17});
defineSub('living_silt',SOIL,[107,82,103],['granular'],{grain:.15});
defineSub('living_sand',SAND,[142,117,100],['granular'],{grain:.16});
defineSub('living_stem',STEM,[47,115,108],['flora']);
defineSub('living_frond',FROND,[74,171,126],['flora']);
defineSub('living_lumen',GLOW,[161,219,156],['flora','bioluminescent'],{emissive:.38,grain:.03});
defineSub('living_bloom',BLOOM,[157,206,181],['flora','bioluminescent'],{emissive:.20,grain:.04});
defineSub('living_vine',VINE,[60,134,122],['flora'],{grain:.05});
defineSub('living_coral',CORAL,[178,100,150],['flora']);
defineSub('living_tendril',TENDRIL,[118,116,181],['flora']);
defineSub('living_ice',ROCK,[125,167,190],['ice','solid'],{detail:'ice',grain:.06});
defineSub('living_coolant',WATER,[28,94,92],['liquid'],{grain:.025,mix:.35});
defineSub('living_haze',EMPTY,[18,30,45],['backdrop'],{grain:.03,mix:.7});

const WET={dry:false,liquidAllowed:true,aquaticSpawn:true,burrowSpawn:false,containment:false,energy:'any'};
const DRY={dry:true,liquidAllowed:false,aquaticSpawn:false,burrowSpawn:true,containment:true,energy:'dry'};
const baseParams={gravityMode:0,gravSolid:.055,gravWater:.018,coolantTrickleOn:0,coolantEvapRate:0,crDrink:0,
  crOn:1,crCap:68,crSpawn:.004,crDrain:0,crHunt:0,eraOn:0,crSpeed:.85,fireOn:0,plasmaOn:0,
  pixelTheme:0,waterQuality:2,waterStrength:.38,pbrOn:0,crRimLight:.42,
  surfaceEdge:.12,surfaceStrength:.42,shoreFoamStrength:.10,waterEdgeStrength:.12,waterHighlightStrength:.55,
  currentCoolantWeight:.6,currentSeedWeight:.5,currentSedimentWeight:.12,growthMul:.42};
const living={enabled:true,social:true,sensing:true,resources:true,lifecycle:false,wakes:true,sediment:false,resourceTransport:true};
const wetProfile=(rgb,overrides={})=>({surface:.075,haze:.07,atten:.30,rgb,nutrient:.55,temp:.48,chem:.26,
  kinds:[0,2,3],count:48,jets:[],source:null,tide:0,surfaceLight:true,softRim:true,...overrides});
const source=(field,x,y,rate,budget,region,r=.10)=>({field,x,y,rate,budget,region,r});
const habitats=[];
let dryOverrides=null;
function restoreDrySettings(){if(!dryOverrides)return;const D=ENV.modules.dry;if(D)for(const [key,value]of Object.entries(dryOverrides))D.set(key,value);dryOverrides=null;}
ENV.on('sceneUnload',restoreDrySettings,-20);ENV.on('reset',restoreDrySettings,-20);
function habitat(d){
  const def=SC.define({version:1,cls:'EXPERIMENTAL',evidence:'engineered',fluid:'water',look:'Midnight reef',
    location:'Xenocean · Living Worlds',policy:WET,params:baseParams,
    notes:['Original speculative ecology in dimensionless simulation units.','Water, sediment and organisms use the native material and creature engines.','Exhibition defaults preserve the cast; finite environmental nutrient supplies are explicit.'],
    target:{actors:[12,40],populated:[.04,.22]},...d,
    params:{...baseParams,...d.params},
    substances:{STEM:'living_stem',FROND:'living_frond',GLOW:'living_lumen',BLOOM:'living_bloom',VINE:'living_vine',CORAL:'living_coral',TENDRIL:'living_tendril',...d.substances},
    env:{...d.env,living:{...living,...d.env?.living}}});
  if(def)habitats.push({id:def.id,name:def.name,description:def.description,mechanism:d.mechanism||def.variant});
  return def;
}
function base(c,floor=.87,soil='sediment',thick=.035){
  const line=typeof floor==='function'?floor:()=>floor;
  const bed=c.curve(line,.012,7);
  c.below(bed,ROCK,'living_basalt');
  c.band(u=>bed(u)-thick,bed,SOIL,soil);
  c.rect(0,.98,1,1,ROCK,'bedrock',{protect:true});
  return bed;
}
function wet(c,id,bbox,p,options={}){
  const r=c.region({id,name:options.name||id.replaceAll('-',' '),kind:'aquatic-water',bbox,
    policy:{...WET,containment:!!options.containment},local:{aquatic:p,living:options.living||{}}},
    {rect:bbox,only:t=>t!==ROCK});
  // Supported bottom-up filling; walls and plant/solid materials are untouched.
  c.pool(bbox[0],bbox[2],{cells:c.N,within:r,region:r,minY:bbox[1],maxY:bbox[3],sub:options.sub});
  return r;
}
function plantCell(c,x,y,type,sub,g){
  x=Math.round(x);y=Math.round(y);
  if(!c.inb(x,y)||!c.open(x,y))return false;
  return c.setCell(x,y,type,sub,{gene:g,wet:35});
}
function line(c,x0,y0,x1,y1,type,sub,g){
  const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));
  for(let k=0;k<=n;k++)plantCell(c,x0+(x1-x0)*k/n,y0+(y1-y0)*k/n,type,sub,g);
}
function lumen(c,x,y,g){
  x=Math.round(x);y=Math.round(y);if(!c.inb(x,y))return;
  const i=x+y*c.W,t=c.layers.world[i];
  if(c.open(x,y)||!c.layers.prot[i]&&c.layers.gene[i]===g&&[STEM,FROND,CORAL,TENDRIL].includes(t))c.setCell(x,y,GLOW,'living_lumen',{gene:g,wet:35});
}
function blade(c,x,y,side,reach,rise,width,g){
  // A continuous tapered native-material leaf, with a narrow structural midrib.
  // The ink is real plant matter: animals must move around it and may graze it.
  const n=Math.max(4,Math.ceil(reach*1.6));
  for(let k=0;k<=n;k++){
    const t=k/n,xx=x+side*reach*t,yy=y-rise*(t*.65+t*t*.35),half=Math.sin(Math.PI*t)*width;
    plantCell(c,xx,yy,STEM,'living_stem',g);
    for(let a=1;a<=Math.ceil(half);a++){
      if(a>half+.25)continue;
      plantCell(c,xx,yy-a,FROND,'living_frond',g);plantCell(c,xx,yy+a,FROND,'living_frond',g);
    }
  }
  return [x+side*reach,y-rise];
}
function frond(c,u,height,lean=0,variant=0){
  const x0=c.X(u),y0=c.soilAt(x0,c.Y(.15));if(y0==null)return;
  const g=c.genome(variant?'signal reed':'neon fern'),len=Math.max(12,Math.round(c.H*height));
  const sway=.015*c.W*(.7+c.rng.float()*.6),phase=c.rng.float()*6.28;
  let px=x0,py=y0;
  const spacing=Math.max(6,Math.round(c.H*(variant?.032:.041)));
  for(let j=0;j<len;j++){
    const q=j/len,x=x0+lean*j+sway*Math.sin(q*5+phase)*q,y=y0-j;
    line(c,px,py,x,y,STEM,'living_stem',g);px=x;py=y;
    if(j<len*.12)plantCell(c,x-1,y,STEM,'living_stem',g);
    if(j>spacing&&j%spacing===0){
      const leaf=(j/spacing)|0,side=leaf%2?1:-1;
      const reach=(3+Math.sin(q*Math.PI)*c.W*.033)*(variant?.70:1)*(1+.11*Math.sin(leaf*2.4+phase));
      const tip=blade(c,x,y,side,reach,len*(variant?.049:.061),Math.max(.9,c.H*.009)*(variant?.55:1),g);
      if(leaf%3===0)lumen(c,tip[0],tip[1],g);
    }
  }
  lumen(c,px,py,g);
}
function fan(c,u,v,radius,kind='coral'){
  const x=c.X(u),y=v==null?c.soilAt(x,c.Y(.3)):c.Y(v);if(y==null)return;
  const g=c.genome(kind==='coral'?'xenocoral':'coilvine'),n=kind==='coral'?7:5,rad=Math.max(7,c.H*radius);
  for(let j=0;j<n;j++){
    const a=-Math.PI*.92+j/(n-1)*Math.PI*.84,len=rad*(.75+c.rng.float()*.25);
    const xx=x+Math.cos(a)*len,yy=y+Math.sin(a)*len;
    line(c,x,y,xx,yy,kind==='coral'?CORAL:TENDRIL,kind==='coral'?'living_coral':'living_tendril',g);
    for(let k=1;k<4;k++){const p=k/4,bx=x+(xx-x)*p,by=y+(yy-y)*p,s=j%2?1:-1;
      line(c,bx,by,bx+Math.cos(a+s*.6)*len*.23,by+Math.sin(a+s*.6)*len*.23,FROND,'living_frond',g);}
    lumen(c,xx,yy,g);
  }
}
function admit(c,placements,region){
  const reserved=new Uint8Array(c.N);
  const fits=(s,x,y,r)=>{
    if(x<s.ox+1||x>c.W-s.right-2||y<s.oy+1||y>c.H-s.bottom-2)return false;
    for(const p of s.pixels)for(const px of [p.x,s.w-1-p.x]){
      const xx=x-s.ox+px,yy=y-s.oy+p.y,i=xx+yy*c.W;
      if(!c.open(xx,yy)||c.layers.prot[i]||reserved[i]||(r&&c.layers.region[i]!==r))return false;
    }
    return true;
  };
  for(const [id,u,v,ground=false]of placements){
    const s=crTypes.find(t=>t.id===id);if(!s){c.warn('Living species missing: '+id);continue;}
    const r=typeof region==='function'?region(u,v):region,x0=c.X(u),y0=c.Y(v);
    let found=null;
    // The recipe does bounded staging search, never a runtime pathfinder.
    for(let radius=0;radius<Math.max(c.W,c.H)&&!found;radius+=2){
      for(let dy=ground?0:-radius;dy<=(ground?0:radius)&&!found;dy+=2){
        for(let dx=-radius;dx<=radius;dx+=2){
          if(radius&&Math.abs(dx)!==radius&&Math.abs(dy)!==radius)continue;
          const x=x0+dx;if(x<0||x>=c.W)continue;
          const y=ground?(c.floorAt(x,Math.max(s.oy+1,y0-Math.ceil(c.H*.15)))??-100)-s.bottom:y0+dy;
          if(!fits(s,x,y,r))continue;
          if(ground&&!Array.from({length:s.w},(_,k)=>c.get(x-s.ox+k,y+s.bottom+1)).some(t=>t!==EMPTY&&t!==WATER))continue;
          found=[x,y];break;
        }
      }
    }
    if(!found){c.warn('No full footprint for '+id);continue;}
    c.critter(found[0],found[1],id,{region:r||undefined});
    for(const p of s.pixels){const x=found[0]-s.ox+p.x,y=found[1]-s.oy+p.y;reserved[x+y*c.W]=1;}
  }
}
function causticLight(c,strength=70){c.light((x,y)=>Math.max(0,1-y/c.H)*(.80+.15*Math.sin(x*.025)),strength);}
function externalSupplyNote(c){c.notice('Finite nutrient inlets are recorded in the environment ledger.');}

habitat({
  id:'living-kelp-cathedral',name:'Kelp Cathedral',seed:6201201,variant:'Luminous fronds · mixed shoals · sheltered understory',
  description:'A cathedral of tall jade fronds frames a clear central swimming nave. Ribbonrays ride the slow circulation above companion shoals, lanternbells filter transported resources, and siltcombs work the soft bed. The side groves provide real obstacles and shelter. A finite nutrient seep supplies the exhibition.',
  mechanism:'Mixed-species habitat selection and bidirectional wakes around a planted nave',
  features:['living-world','kelp','schooling','physical-wakes','nutrient-inlet','shelter'],
  spawn:{critters:{ribbonray:2.8,guppy:3,seahorse:1.2,clownfish:1.5,lanternbell:1.4,siltcomb:1.5,mossballfish:1,decactopus:.4},genomes:['neon fern','signal reed','Dragonfold kelp','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.22,speedK:.8,critter:.2,gain:.22},
    circulation:[{x:.47,y:.48,r:.52,strength:.15}],
    sources:[source('nutrient',.12,.77,.055,180,'cathedral',.13)],
    light:{mode:'top',dir:[.18,1],color:[159,222,207],intensity:.85},
    optics:{attenuation:.14,haze:.04,scatter:.12,particles:.05,caustics:.22},living:{sediment:true}},
  build(c){
    base(c,u=>.88-.035*Math.exp(-Math.pow((u-.10)/.12,2))-.025*Math.exp(-Math.pow((u-.89)/.1,2)),'sediment',.035);
    const r=wet(c,'cathedral',[0,.075,1,.94],wetProfile([15,77,92],{count:58,nutrient:.62,atten:.28}));
    // Side groves leave the central nave open at every supported grid size.
    for(const [u,h,l,v]of [[.055,.50,.08,0],[.12,.64,.02,0],[.20,.48,-.05,1],[.78,.43,.03,1],[.865,.62,-.04,0],[.945,.50,-.06,0]])frond(c,u,h,l,v);
    for(const u of [.29,.69])fan(c,u,null,.12);
    c.ellipse(.07,.87,.035,.025,ROCK,'living_fossil',{jag:.3});
    c.ellipse(.92,.89,.045,.03,ROCK,'living_fossil',{jag:.3});
    admit(c,[['ribbonray',.36,.25],['ribbonray',.48,.31],['ribbonray',.61,.25],['guppy',.40,.48],['guppy',.49,.53],['guppy',.58,.46],
      ['seahorse',.24,.47],['seahorse',.76,.51],['clownfish',.31,.66],['clownfish',.64,.68],['lanternbell',.40,.65],['lanternbell',.61,.56],
      ['mossballfish',.25,.25],['decactopus',.76,.72],['siltcomb',.34,.85,true],['siltcomb',.61,.85,true]],r);
    causticLight(c,72);externalSupplyNote(c);
  }
});

habitat({
  id:'living-vent-basin',name:'Emberwell Chimneys',seed:6201202,variant:'Hydrothermal upwelling · chemotrophic colonies',
  description:'Rust-red chimneys divide a dark mineral basin into cool refuges and warm ascending plumes. Real vent devices supply heat and chemical energy; circulation carries the resulting resources through lanternbell and shrimp habitats. Amber mineral crowns and violet colonies make the physical channels legible.',
  mechanism:'Vent-driven heat, chemical supply and regional circulation',
  look:'Amber depths',features:['living-world','vent','upwelling','chemotrophy','physical-wakes'],
  spawn:{critters:{lanternbell:3,sparkshrimp:3,driftjelly:1.5,siltcomb:2,currentmender:1,catfish:1},genomes:['glassroot','xenocoral','spore tower']},
  env:{flow:'physical',flowParams:{beta:1.9,gain:.45,vmax:.28,speedK:1.0,critter:.2},
    circulation:[{x:.28,y:.47,r:.32,strength:.17},{x:.73,y:.50,r:.31,strength:-.17}],
    sources:[source('nutrient',.48,.75,.065,170,'emberwell',.13)],
    devices:[{type:'vent',x:.31,y:.74,r:.055,heat:.72,chem:.65,label:'West mineral vent'},
      {type:'vent',x:.70,y:.68,r:.05,heat:.65,chem:.72,label:'East mineral vent'}],
    light:{mode:'none',color:[235,153,105],intensity:.2},
    optics:{attenuation:.32,haze:.16,scatter:.16,particles:.08,caustics:0},living:{sediment:true}},
  build(c){
    base(c,u=>.89+.025*Math.sin(u*9),'living_silt',.05);
    for(const [u,h,w]of [[.30,.28,.032],[.71,.34,.036],[.12,.13,.026]])c.chimney(u,{height:h,width:w,sub:'mineral',protectCore:true});
    const r=wet(c,'emberwell',[0,.075,1,.95],wetProfile([39,41,72],{surface:.075,haze:.16,atten:.42,temp:.6,chem:.65,kinds:[1,1,3],count:64,surfaceLight:false}));
    for(const [u,h]of [[.045,.12],[.43,.15],[.59,.11],[.91,.14]])fan(c,u,null,h,'tendril');
    for(const u of [.2,.82])c.colony(c.X(u),null,{g:c.genome('glassroot'),style:'crystal',size:Math.round(c.H*.7)});
    admit(c,[['lanternbell',.18,.40],['lanternbell',.45,.33],['lanternbell',.79,.30],['lanternbell',.87,.53],
      ['sparkshrimp',.42,.62],['sparkshrimp',.52,.66],['sparkshrimp',.60,.56],['sparkshrimp',.11,.66],
      ['currentmender',.51,.44],['driftjelly',.19,.23],['catfish',.52,.77],['siltcomb',.45,.86,true],['siltcomb',.80,.84,true]],r);
    c.light((x,y)=>.18+.45*Math.exp(-Math.hypot(x/c.W-.31,y/c.H-.73)*7)+.38*Math.exp(-Math.hypot(x/c.W-.70,y/c.H-.68)*7),60);
  }
});

habitat({
  id:'living-migration-corridor',name:'Azure Migration',seed:6201203,variant:'Open pelagic lanes · large mixed shoals',
  description:'A wide, clear migratory passage with a low scalloped reef and a split-flow basalt island. Ribbonrays, guppies and angelfish organise into loose moving groups while solitary patrol organisms cross their route. Open water makes the difference between social and individual behaviour easy to observe.',
  mechanism:'Mixed shoal formation, obstacle avoidance and sustained current riding',
  features:['living-world','pelagic','schooling','physical-wakes','comparison'],
  params:{crCap:96,crSpawn:.006,crSpeed:1.0},
  spawn:{critters:{ribbonray:3,guppy:5,angelfish:3,nanoshark:.6,lanternbell:.8},genomes:['neon fern','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.25,speedK:.9,critter:.18,gain:.25},
    circulation:[{x:.5,y:.47,r:.65,strength:.19}],
    sources:[source('nutrient',.06,.45,.05,220,'migration',.12)],
    light:{mode:'side',dir:[1,.24],color:[152,205,235],intensity:.95},
    optics:{attenuation:.10,haze:.035,scatter:.08,particles:.02,caustics:.2}},
  build(c){
    base(c,u=>.92-.05*Math.exp(-Math.pow((u-.16)/.14,2))-.04*Math.exp(-Math.pow((u-.85)/.12,2)),'living_sand',.018);
    c.ellipse(.52,.67,.055,.10,ROCK,'living_basalt',{jag:.22});
    const r=wet(c,'migration',[0,.06,1,.96],wetProfile([18,74,111],{surface:.06,haze:.035,atten:.20,count:36,nutrient:.54}));
    fan(c,.11,null,.10);fan(c,.88,null,.09);frond(c,.025,.20,0,1);frond(c,.975,.25,0,1);
    const list=[];
    for(let k=0;k<6;k++)list.push(['guppy',.13+k*.125,.29+(k%2)*.07]);
    for(let k=0;k<5;k++)list.push(['ribbonray',.15+k*.16,.50+(k%2)*.07]);
    for(let k=0;k<4;k++)list.push(['angelfish',.24+k*.16,.72-(k%2)*.06]);
    list.push(['nanoshark',.62,.18],['lanternbell',.82,.63]);admit(c,list,r);causticLight(c,70);
  }
});

habitat({
  id:'living-silt-garden',name:'Abyssal Silt Garden',seed:6201204,variant:'Soft sediment · detritivores · fossil ribs',
  description:'Low violet light falls over a broad, deep silt bed and the weathered ribs of an ancient mineral structure. Siltcombs, catfish and microcrabs forage along the sediment surface, physically exchanging loose grains with nearby water. Lanternbells respond to the transported nutrient field above them.',
  mechanism:'Bottom feeding, conservative sediment displacement and disturbance transport',
  features:['living-world','sediment','detritivores','physical-wakes','resource-transport'],
  params:{crSpeed:.65,crSpawn:.002,currentSedimentWeight:.04,growthMul:.25},
  spawn:{critters:{siltcomb:4,catfish:2,microcrab:2,lanternbell:2,ratfish:1,starfish:1},genomes:['glassroot','spore tower','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.10,speedK:.35,gain:.10,critter:.12},
    circulation:[{x:.50,y:.47,r:.60,strength:.075}],
    sources:[source('nutrient',.50,.79,.032,140,'silt',.28)],
    light:{mode:'none',color:[155,150,210],intensity:.16},
    optics:{attenuation:.30,haze:.16,scatter:.12,particles:.1,caustics:0},living:{sediment:true}},
  build(c){
    const bed=base(c,.94,'living_silt',.135);
    c.band(()=>.80,()=>.825,SAND,'living_sand',{only:t=>t===SOIL});
    // Fossil ribs shelter pockets without dividing the continuous silt floor.
    for(const [u,rx,ry]of [[.16,.035,.12],[.25,.032,.075],[.78,.038,.10],[.88,.028,.15]]){
      c.ellipse(u,.79,rx,ry,ROCK,'living_fossil',{jag:.12});
      c.ellipse(u+.008,.79,rx*.65,ry*.82,EMPTY,0);
    }
    const r=wet(c,'silt',[0,.08,1,.96],wetProfile([32,37,69],{surface:.08,haze:.17,atten:.44,nutrient:.60,temp:.36,chem:.45,kinds:[1,3,2],count:40,surfaceLight:false}));
    fan(c,.045,null,.09,'tendril');fan(c,.96,null,.10,'tendril');
    for(const u of [.33,.67])c.colony(c.X(u),null,{g:c.genome('spore tower'),style:'mat',size:Math.round(c.H*.3)});
    admit(c,[['siltcomb',.12,.80,true],['siltcomb',.37,.80,true],['siltcomb',.57,.80,true],['siltcomb',.82,.80,true],
      ['microcrab',.47,.80,true],['microcrab',.72,.80,true],['starfish',.91,.80,true],
      ['catfish',.28,.69],['catfish',.65,.68],['ratfish',.54,.51],['lanternbell',.22,.36],['lanternbell',.77,.37]],r);
    c.light(()=>.22,52);
  }
});

habitat({
  id:'living-subglacial-reservoir',name:'Glassdark Reservoir',seed:6201205,variant:'Ice vaults · connected passages · sheltered pools',
  description:'Two broad blue ice vaults connect through a narrow lower waterway beneath a suspended glacial keel. Sparse luminous root fans mark the passage and sheltered pockets. Organisms must negotiate the actual ice geometry; local water on the far side of a wall is not a direct route.',
  mechanism:'Wet refuge and obstacle-aware movement in connected ice chambers',
  features:['living-world','ice','connected-chambers','navigation','refuge'],
  params:{crSpeed:.75,crSpawn:.002},
  spawn:{critters:{lanternbell:3,ribbonray:2,seahorse:2,guppy:2,ratfish:1,siltcomb:1},genomes:['glassroot','moon lily','coilvine']},
  env:{flow:'physical',flowParams:{vmax:.14,speedK:.5,gain:.15,critter:.2},
    circulation:[{x:.27,y:.52,r:.31,strength:.12},{x:.75,y:.52,r:.3,strength:-.10}],
    sources:[source('nutrient',.13,.69,.042,180,'reservoir',.12),source('temp',.5,.20,-.04,200,'reservoir',.30)],
    light:{mode:'top',dir:[.1,1],color:[151,192,231],intensity:.35},
    optics:{attenuation:.22,haze:.04,scatter:.12,particles:.02,caustics:.05}},
  build(c){
    base(c,.92,'lhs_silt',.025);
    c.iceRoof({base:.12,amp:.025,freq:6,sub:'living_ice',protect:true});
    c.polygon([[.45,.10],[.58,.10],[.57,.28],[.54,.45],[.56,.59],[.52,.69],[.47,.60],[.49,.40],[.44,.26]],ROCK,'living_ice',{protect:true});
    for(const [u,v,rx,ry]of [[.03,.60,.05,.25],[.97,.68,.06,.20],[.30,.91,.08,.04],[.72,.90,.1,.05]])c.ellipse(u,v,rx,ry,ROCK,'living_ice',{jag:.12,protect:true});
    const r=wet(c,'reservoir',[0,.10,1,.96],wetProfile([22,55,94],{surface:.10,haze:.05,atten:.31,nutrient:.58,temp:.35,chem:.32,kinds:[1,0,3],count:45,surfaceLight:false}));
    fan(c,.15,null,.12,'tendril');fan(c,.82,null,.13,'tendril');
    for(const u of [.39,.63])c.colony(c.X(u),null,{g:c.genome('glassroot'),style:'crystal',size:Math.round(c.H*.35)});
    admit(c,[['lanternbell',.19,.36],['lanternbell',.80,.39],['ribbonray',.30,.51],['ribbonray',.69,.57],
      ['seahorse',.18,.66],['seahorse',.85,.69],['guppy',.36,.30],['guppy',.67,.28],['guppy',.61,.76],['ratfish',.43,.80],['siltcomb',.68,.87,true]],r);
    causticLight(c,38);
  }
});

habitat({
  id:'living-regolith-colony',name:'Regolith Burrow Colony',seed:6201206,fluid:'none',look:'Glacier moon',
  variant:'Dry cutaway · finite spoil · persistent excavated routes',
  description:'A dry cutaway beneath a fractured crater rim. Native excavators, scouts, haulers and constructors move real regolith into finite inventories, extend tunnels and deposit spoil. Cohesive layers support persistent chambers while loose surface dust falls and shifts. This is a fictional engineered colony, with no aquatic life or hidden water supply.',
  mechanism:'Dry excavation, stored spoil, support and persistent colony infrastructure',
  features:['living-world','dry','regolith','excavation','conservative-spoil','persistent-tunnels'],
  policy:DRY,params:{crCap:48,crSpawn:0,crDrain:0,crDrink:0,coolantTarget:0,coolantRate:0,rainPerTick:0,rainTicks:0,currentsOn:0,currentStrength:0,currentUpwell:0,gravSolid:.045,crSpeed:.85,growthMul:.2},
  spawn:{critters:{quasarmole:3,orbitgrub:3,ionbadger:1,dustmule:2,pillarpede:2,grubzilla:1},genomes:['glassroot','hex succulent']},
  habitat:{exclude:['vacuum','bedrock','structure']},
  env:{light:{mode:'side',dir:[.9,.32],color:[225,203,172],intensity:.8},optics:{attenuation:0,haze:.02,scatter:.04,particles:0,caustics:0},living:{wakes:false,sediment:true,resourceTransport:false}},
  build(c){
    c.rect(0,0,1,1,EMPTY,'vacuum');
    const surface=c.curve(u=>.38+.065*Math.exp(-Math.pow((u-.40)/.14,2))-.04*Math.exp(-Math.pow((u-.78)/.10,2)),.008,7);
    c.below(surface,ROCK,'crd_regolith');c.band(surface,u=>surface(u)+.025,SAND,'dust');
    c.band(u=>surface(u)+.025,u=>surface(u)+.085,SOIL,'regolith');
    c.band(c.curve(.72,.025,5),c.curve(.75,.025,5),ROCK,'crd_compact');
    c.below(c.curve(.95,.008,4),ROCK,'bedrock',{protect:true});
    for(const [u,v,rx,ry]of [[.15,.66,.06,.03],[.55,.81,.08,.035],[.83,.56,.055,.025]])c.ellipse(u,v,rx,ry,ROCK,'basalt',{jag:.30});
    for(let k=0;k<7;k++)c.ellipse(.10+.8*c.rng.float(),.55+.3*c.rng.float(),.014,.009,ROCK,k%2?'crd_ore':'crd_seam',{jag:.3,only:t=>t===ROCK});
    const r=c.region({id:'colony-regolith',name:'Dry colony regolith',kind:'regolith',bbox:[0,.28,1,.96],policy:DRY},{rect:[0,.28,1,.96]});
    c.region({id:'vacuum',name:'Vacuum',kind:'vacuum',bbox:[0,0,1,.38],policy:DRY},{where:(t,x,y)=>y<c.Y(surface(x/(c.W-1))),bbox:[0,0,1,.50]});
    const nests=[[.24,.65],[.68,.66]];
    for(const [u,v]of nests){c.carve(u,v,.092,.065);c.tunnel([[c.X(u-.10),c.Y(v+.02)],[c.X(u),c.Y(v)],[c.X(u+.12),c.Y(v-.025)]],Math.max(4,Math.round(c.H*.018)),{region:r});}
    c.tunnel([[c.X(.24),c.Y(.65)],[c.X(.32),c.Y(.52)],[c.X(.37),c.Y(.40)]],Math.max(3,Math.round(c.H*.018)),{region:r});
    c.tunnel([[c.X(.68),c.Y(.66)],[c.X(.74),c.Y(.49)],[c.X(.78),c.Y(.37)]],Math.max(3,Math.round(c.H*.018)),{region:r});
    // The entrance routes are established colony infrastructure. Compact their
    // actual material boundaries and reinforce the ceiling rather than relying
    // on a hidden no-collapse flag. Outer regolith remains native excavatable,
    // collapsible substrate. No open cell or protected basalt is replaced.
    const cohesive=new Set(['CRD_REGOLITH','CRD_COMPACT','CRD_SETTLED'].map(k=>ENV.SUB[k]));
    const lining=[];
    for(let y=c.Y(.36);y<c.Y(.80);y++)for(let x=1;x<c.W-1;x++){
      const i=x+y*c.W;if(c.layers.region[i]!==r||c.layers.prot[i]||c.layers.world[i]!==ROCK||!cohesive.has(c.layers.sub[i]))continue;
      let adjacent=false,roof=false;
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        if(Math.abs(dx)+Math.abs(dy)>2)continue;const j=x+dx+(y+dy)*c.W;
        if(c.layers.region[j]===r&&c.layers.world[j]===EMPTY){adjacent=true;if(dy>0&&Math.abs(dx)<2)roof=true;}
      }
      if(adjacent)lining.push([x,y,roof?'crd_reinforced':'crd_compact']);
    }
    for(const [x,y,s]of lining)c.setCell(x,y,ROCK,s,{region:r});
    // Adopt the already staged cavities without changing a material cell.
    // Existing dry authority owns finite stores, excavation, hauling and support.
    const path=pts=>pts.map(([u,v])=>[c.X(u),c.Y(v)]);
    const colonies=[
      {name:'Ochre colony',nest:[c.X(.24),c.Y(.65)],paths:[path([[.14,.67],[.24,.65],[.36,.625]]),path([[.24,.65],[.32,.52],[.37,.40]])],
        collector:[c.X(.37),c.Y(.40)],crew:['quasarmole','orbitgrub','dustmule','pillarpede','grubzilla'],store:42,bank:3},
      {name:'Cobalt colony',nest:[c.X(.68),c.Y(.66)],paths:[path([[.58,.68],[.68,.66],[.80,.635]]),path([[.68,.66],[.74,.49],[.78,.37]])],
        collector:[c.X(.78),c.Y(.37)],crew:['quasarmole','orbitgrub','dustmule','pillarpede','ionbadger'],store:42,bank:3}
    ];
    c.after(()=>{
      const D=ENV.modules.dry;if(!D?.adoptAuthoredRegion)throw new Error('Authored dry adoption is unavailable');
      dryOverrides=Object.fromEntries(['erasOn','population','disturbance'].map(k=>[k,D.DP[k]]));
      D.set('erasOn',0);D.set('population',.55);D.set('disturbance',.18);
      const result=D.adoptAuthoredRegion(r,{seed:c.seed,colonies,mineralUnits:16});
      if(result.colonies!==2)throw new Error('Authored dry colonies could not be admitted');
    });
    causticLight(c,45);
  }
});

habitat({
  id:'living-research-station',name:'Xenobiological Station',seed:6201207,variant:'Culture chambers · transfer pumps · synthetic organisms',
  description:'An abandoned environmental station remains inhabited. Two sealed culture chambers contain contrasting biological communities; paired transfer pumps circulate actual coolant within each chamber. Currentmenders hold against the flow while companion organisms feed in the planted pockets. The protected central service spine stays dry.',
  mechanism:'Protected architecture, independently pumped habitats and living mechanical circulation',
  features:['living-world','pumps','engineered','synthetic-organisms','protected-architecture'],
  policy:DRY,params:{crSpawn:.002,crCap:52,currentSedimentWeight:0},
  spawn:{critters:{currentmender:3,guppy:2,clownfish:1,lanternbell:2,seahorse:1,siltcomb:1},genomes:['signal reed','glassroot','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.18,speedK:.65,gain:.2,critter:.15},
    devices:[
      {type:'pump',x:.13,y:.75,to:{x:.36,y:.31},r:.035,rate:12,region:'station-west',label:'West return pump'},
      {type:'pump',x:.87,y:.75,to:{x:.64,y:.31},r:.035,rate:12,region:'station-east',label:'East return pump'},
      {type:'lamp',x:.24,y:.20,r:.30,intensity:.8,region:'station-west',label:'Culture lamp'},
      {type:'lamp',x:.76,y:.20,r:.25,intensity:.5,region:'station-east',label:'Observation lamp'},
      {type:'heater',x:.79,y:.76,r:.08,rate:.04,budget:180,region:'station-east',label:'Culture heater'}],
    sources:[source('nutrient',.20,.35,.04,130,'station-west',.12),source('chem',.74,.68,.04,130,'station-east',.12),source('nutrient',.78,.43,.04,130,'station-east',.10)],
    light:{mode:'lamps',color:[185,222,213],intensity:.25},
    optics:{attenuation:.10,haze:.02,scatter:.08,particles:.02,caustics:.04}},
  build(c){
    c.rect(0,0,1,1,EMPTY,'living_haze');
    c.rect(.03,.15,.97,.92,ROCK,'metal',{protect:true});
    c.rect(.055,.20,.455,.86,EMPTY,0,{force:true});c.rect(.545,.20,.945,.86,EMPTY,0,{force:true});
    // Thick protected frames; visual glazing is structural and deliberately opaque.
    for(const [x0,x1]of [[.055,.455],[.545,.945]]){
      c.rect(x0,.83,x1,.86,SOIL,'sediment',{force:true});
      c.rect(x0,.88,x1,.895,ROCK,'pipe',{protect:true});
    }
    c.rect(.48,.11,.52,.95,ROCK,'hull_dark',{protect:true});
    for(const v of [.20,.36,.52,.68,.84])c.rect(.49,v,.51,v+.025,ROCK,'lamp',{protect:true,force:true});
    const a=wet(c,'station-west',[.055,.20,.455,.86],wetProfile([20,87,93],{surface:.20,haze:.045,atten:.23,count:27,nutrient:.58,temp:.45}),{containment:true,sub:'living_coolant'});
    const b=wet(c,'station-east',[.545,.20,.945,.86],wetProfile([56,49,92],{surface:.20,haze:.12,atten:.31,count:28,nutrient:.58,temp:.59,chem:.65,kinds:[1,2,3],surfaceLight:false}),{containment:true,sub:'living_coolant'});
    frond(c,.10,.27,.01,1);frond(c,.40,.23,-.02,1);fan(c,.60,null,.10,'tendril');fan(c,.90,null,.12,'tendril');
    admit(c,[['currentmender',.20,.34],['currentmender',.35,.57],['guppy',.25,.48],['guppy',.36,.38],['clownfish',.18,.65],['seahorse',.35,.70],['siltcomb',.26,.80,true]],a);
    admit(c,[['currentmender',.67,.34],['currentmender',.81,.57],['lanternbell',.64,.61],['lanternbell',.86,.34],['guppy',.73,.48],['siltcomb',.78,.80,true]],b);
    c.light((x,y)=>.28+.3*(x/c.W<.5),45);
  }
});

habitat({
  id:'living-colonial-gardens',name:'Suspended Colonial Gardens',seed:6201208,variant:'Anchored mats · trailing roots · vertical resource lanes',
  description:'Suspended mineral rafts support luminous mats and trailing root fans above a deep open basin. Lanternbells drift between the colonies, mossball symbionts linger near growth and ribbonrays pass below. The rafts are fixed physical structures; transported resources and the native living populations evolve around them.',
  mechanism:'Vertical habitat structure, resource transport and complementary ecological roles',
  features:['living-world','colonies','anchored-gardens','symbiosis','vertical-flow'],
  params:{crSpawn:.003,growthMul:.35},
  spawn:{critters:{mossballfish:3,lanternbell:3,ribbonray:2,seahorse:2,guppy:2,siltcomb:1},genomes:['coilvine','plasma moss','moon lily','signal reed']},
  env:{flow:'physical',flowParams:{vmax:.19,speedK:.7,gain:.22,critter:.2},
    circulation:[{x:.30,y:.55,r:.43,strength:.13},{x:.75,y:.50,r:.40,strength:-.12}],
    sources:[source('nutrient',.12,.70,.045,200,'gardens',.14)],
    light:{mode:'top',dir:[-.12,1],color:[198,224,171],intensity:.95},
    optics:{attenuation:.15,haze:.055,scatter:.10,particles:.035,caustics:.13}},
  build(c){
    base(c,.93,'sediment',.03);
    for(const [u,v,rx]of [[.18,.27,.105],[.48,.37,.09],[.80,.25,.11]]){
      c.ellipse(u,v,rx,.028,ROCK,'living_fossil',{jag:.25,protect:true});
      c.rect(u-rx*.65,v-.018,u+rx*.65,v-.005,SOIL,'sediment');
    }
    const r=wet(c,'gardens',[0,.055,1,.96],wetProfile([21,73,82],{surface:.055,haze:.055,atten:.26,count:54,nutrient:.62,kinds:[0,0,2,3]}));
    for(const [u,v]of [[.18,.27],[.48,.37],[.80,.25]]){
      const g=c.genome('coilvine');
      for(let k=-2;k<=2;k++){
        const x=c.X(u)+k*Math.max(3,Math.round(c.W*.012)),y=c.Y(v)+2,len=c.H*(.11+.055*c.rng.float());
        for(let j=0;j<len;j++)plantCell(c,x+Math.sin(j*.17+k)*2,y+j,TENDRIL,'living_tendril',g);
        lumen(c,x+Math.sin(len*.17+k)*2,y+len,g);
      }
      c.colony(c.X(u),c.Y(v)-3,{g:c.genome('plasma moss'),style:'mat',size:Math.round(c.H*.6)});
    }
    frond(c,.04,.23,0,1);frond(c,.96,.30,-.03,1);fan(c,.57,null,.10);
    admit(c,[['mossballfish',.19,.17],['mossballfish',.47,.27],['mossballfish',.81,.15],['lanternbell',.30,.46],['lanternbell',.65,.40],['lanternbell',.84,.56],
      ['ribbonray',.30,.70],['ribbonray',.64,.71],['seahorse',.18,.55],['seahorse',.79,.48],['guppy',.41,.57],['guppy',.56,.53],['siltcomb',.46,.88,true]],r);
    causticLight(c,68);
  }
});

ENV.register('livingScenes',{ids:habitats.map(h=>h.id),list:()=>habitats.map(h=>({...h})),flagship:'living-kelp-cathedral'});
