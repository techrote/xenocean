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
defineSub('living_gate',ROCK,[135,174,175],['solid','structure'],{detail:'metal',grain:.04,emissive:.08});
defineSub('living_coolant',WATER,[28,94,92],['liquid'],{grain:.025,mix:.35});
defineSub('living_haze',EMPTY,[18,30,45],['backdrop'],{grain:.03,mix:.7});
defineSub('living_ribbon',FROND,[81,149,112],['flora'],{grain:.035});
defineSub('living_ribbon_edge',FROND,[129,178,130],['flora'],{grain:.025});
defineSub('living_grass',FROND,[62,126,117],['flora'],{grain:.04});
defineSub('living_fan',CORAL,[147,86,139],['flora'],{grain:.045});
defineSub('living_fan_tip',FROND,[164,136,176],['flora'],{grain:.035});
defineSub('living_filament',TENDRIL,[103,140,166],['flora'],{grain:.025});
defineSub('living_reed',REED,[59,122,109],['flora'],{grain:.035});
defineSub('living_lumen_vine',VINE,[111,151,176],['flora'],{grain:.025});
defineSub('living_cold_lumen',GLOW,[167,199,211],['flora','bioluminescent'],{emissive:.26,grain:.02});
defineSub('living_ice_deep',ROCK,[106,149,177],['ice','solid'],{detail:'ice',grain:.03,detailAmt:.6});
defineSub('living_ice_lit',ROCK,[142,183,201],['ice','solid'],{detail:'ice',grain:.025,detailAmt:.45});
defineSub('living_vent_crest',ROCK,[165,112,76],['rock','mineral'],{detail:'mineral',grain:.09,detailAmt:.6});
defineSub('living_raft',ROCK,[84,118,105],['rock','solid'],{grain:.08});
defineSub('living_raft_edge',ROCK,[116,145,119],['rock','solid'],{grain:.06});

const WET={dry:false,liquidAllowed:true,aquaticSpawn:true,burrowSpawn:false,containment:false,energy:'any'};
const DRY={dry:true,liquidAllowed:false,aquaticSpawn:false,burrowSpawn:true,containment:true,energy:'dry'};
const baseParams={gravityMode:0,gravSolid:.055,gravWater:.018,coolantTrickleOn:0,coolantEvapRate:0,crDrink:0,
  crOn:1,crCap:68,crSpawn:.004,crDrain:0,crHunt:0,eraOn:0,crSpeed:.85,fireOn:0,plasmaOn:0,
  pixelTheme:0,waterQuality:2,waterStrength:.38,pbrOn:0,crRimLight:.48,detailStrength:.18,
  surfaceEdge:.12,surfaceStrength:.42,shoreFoamStrength:.10,waterEdgeStrength:.12,waterHighlightStrength:.55,
  currentCoolantWeight:.6,currentSeedWeight:.5,currentSedimentWeight:.12,growthMul:.42};
const living={enabled:true,social:true,sensing:true,resources:true,lifecycle:false,wakes:true,sediment:false,resourceTransport:true};
const wetProfile=(rgb,overrides={})=>({surface:.075,haze:.07,atten:.30,rgb,nutrient:.55,temp:.48,chem:.26,
  kinds:[0,2,3],count:48,jets:[],source:null,tide:0,surfaceLight:true,softRim:true,...overrides});
const source=(field,x,y,rate,budget,region,r=.10)=>({field,x,y,rate,budget,region,r});
const habitats=[];
let dryOverrides=null;
let floraReceipt={scene:null,requested:0,accepted:0,roots:[]};
function restoreDrySettings(){if(!dryOverrides)return;const D=ENV.modules.dry;if(D)for(const [key,value]of Object.entries(dryOverrides))D.set(key,value);dryOverrides=null;}
ENV.on('sceneUnload',restoreDrySettings,-20);ENV.on('reset',restoreDrySettings,-20);
function habitat(d){
  const def=SC.define({version:1,cls:'EXPERIMENTAL',evidence:'engineered',fluid:'water',look:'Midnight reef',
    location:'Xenocean · Living Worlds',policy:WET,params:baseParams,
    notes:['Original speculative ecology in dimensionless simulation units.','Water, sediment and organisms use the native material and creature engines.','Managed large-organism lifecycle is off by default; native arrivals and microbial ecology continue. Finite nutrient supplies are explicit.'],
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
function bough(c,x,y,side,span,rise,g,phase){
  // A connected lateral crown. Its changing pitch makes a loose overhang and
  // sheltered pockets without turning the swimming nave into a solid thicket.
  const n=Math.max(8,Math.round(span)),spacing=Math.max(5,Math.round(c.H*.028));
  let px=x,py=y;
  for(let j=1;j<=n;j++){
    const q=j/n,xx=x+side*span*q,yy=y-rise*Math.sin(q*Math.PI*.5)+Math.sin(q*3+phase)*q*1.5;
    line(c,px,py,xx,yy,STEM,'living_stem',g);px=xx;py=yy;
    if(j%spacing===0&&q<.94){
      const k=(j/spacing)|0,leafSide=k%2?side:-side;
      const reach=(3+c.W*.018*Math.sin(q*Math.PI))*(.85+.15*Math.sin(k+phase));
      const tip=blade(c,xx,yy,leafSide,reach,c.H*.026,Math.max(.8,c.H*.006),g);
      if(k%3===1)lumen(c,tip[0],tip[1],g);
    }
  }
  lumen(c,px,py,g);
}
function frond(c,u,height,lean=0,variant=0,crown=null){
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
    if(crown&&j===Math.round(len*crown.at))bough(c,x,y,crown.side,c.W*crown.span,len*crown.rise,g,phase);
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
function ribbon(c,u,height,lean=0){
  const x0=c.X(u),y0=c.soilAt(x0,c.Y(.25));if(y0==null)return;
  const g=c.genome('Dragonfold kelp'),len=Math.max(9,Math.round(c.H*height)),phase=c.rng.float()*6.28;
  // The broad twisted blade has a continuous native midrib and a tapered edge.
  // Its silhouette is material, not an optical sway displacing collision ink.
  let px=x0,py=y0;
  for(let j=0;j<len;j++){
    const q=j/len,x=x0+lean*j+Math.sin(q*7+phase)*q*c.W*.012,y=y0-j;
    line(c,px,py,x,y,STEM,'living_stem',g);px=x;py=y;
    const half=Math.max(0,Math.sin(q*Math.PI)**.7*c.W*.007*(.45+.55*Math.abs(Math.sin(q*7+phase))));
    for(let dx=-Math.ceil(half);dx<=Math.ceil(half);dx++)if(Math.abs(dx)<=half+.25)
      plantCell(c,x+dx,y,FROND,dx>half-.8?'living_ribbon_edge':'living_ribbon',g);
  }
  lumen(c,px,py,g);
}
function meadow(c,u,spread,height,count=7,start=.45){
  const g=c.genome('signal reed');
  for(let k=0;k<count;k++){
    const q=count===1?.5:k/(count-1),x=c.X(u+(q-.5)*spread),y=c.soilAt(x,c.Y(start));if(y==null)continue;
    const len=Math.max(3,c.H*height*(.55+.45*c.rng.float())),lean=(q-.5)*1.1;
    let px=x,py=y;
    for(let j=0;j<len;j++){
      const f=j/len,xx=x+lean*j+Math.sin(f*3+k)*f*1.5,yy=y-j;
      line(c,px,py,xx,yy,FROND,'living_grass',g);px=xx;py=yy;
      if(j<len*.65)plantCell(c,xx+1,yy,FROND,'living_grass',g);
    }
  }
}
function laceFan(c,u,height,spread=1){
  const x=c.X(u),y=c.soilAt(x,c.Y(.35));if(y==null)return;
  const g=c.genome('xenocoral'),len=Math.max(8,c.H*height),n=7;
  for(let k=0;k<n;k++){
    const a=-Math.PI*.86+k/(n-1)*Math.PI*.72,reach=len*(.72+.28*Math.sin((k+1)*Math.PI/(n+1)));
    let px=x,py=y;
    for(let j=0;j<=reach;j++){
      const q=j/reach,xx=x+Math.cos(a)*j*spread+Math.sin(q*3)*Math.sign(k-3)*2,yy=y+Math.sin(a)*j;
      line(c,px,py,xx,yy,CORAL,'living_fan',g);px=xx;py=yy;
      if(j>reach*.27&&j%Math.max(3,Math.round(c.H*.018))===0){
        const turn=(k<3?-1:1)*.65,twig=reach*(.10+.12*Math.sin(q*Math.PI));
        line(c,xx,yy,xx+Math.cos(a+turn)*twig,yy+Math.sin(a+turn)*twig,FROND,'living_fan_tip',g);
      }
    }
    if(k%2===0)lumen(c,px,py,g);
  }
}
function filament(c,u,v,height,hanging=false){
  const x=c.X(u),y=v==null?c.soilAt(x,c.Y(.3)):c.Y(v);if(y==null)return;
  const g=c.genome('coilvine'),sign=hanging?1:-1;
  for(let k=-2;k<=2;k++){
    const len=Math.max(5,c.H*height*(.75+.25*c.rng.float()));let px=x,py=y;
    for(let j=0;j<len;j++){
      const q=j/len,xx=x+k*q*2.4+Math.sin(q*5+k)*q*2,yy=y+sign*j;
      line(c,px,py,xx,yy,TENDRIL,'living_filament',g);px=xx;py=yy;
      if(j>len*.45&&j%7===0)line(c,xx,yy,xx+k*.65,yy+sign*2,FROND,'living_fan_tip',g);
    }
    if(k%2===0)lumen(c,px,py,g);
  }
}
function surfaceTint(c,types,key,depth=1){
  const ids=new Set(types.map(s=>ENV.SUB[s.toUpperCase()]));
  for(let y=1;y<c.H-1;y++)for(let x=1;x<c.W-1;x++){
    const i=x+y*c.W;if(c.layers.world[i]!==ROCK||!ids.has(c.layers.sub[i]))continue;
    if(c.layers.world[i-c.W]===EMPTY||c.layers.world[i-c.W]===WATER){
      for(let k=0;k<depth;k++){const j=i+k*c.W;if(j<c.N&&c.layers.world[j]===ROCK&&ids.has(c.layers.sub[j]))c.layers.sub[j]=ENV.SUB[key.toUpperCase()];}
    }
  }
}
function livingRoots(c,specs){
  c.after(()=>{
    floraReceipt={scene:c.scene.id,requested:specs.length,accepted:0,roots:[]};
    const F=ENV.modules.livingFlora;if(!F?.plant)return;
    for(const s of specs.slice(0,24)){
      const x0=c.X(s.u),start=c.Y(s.v??.50),ceiling=s.direction?.[1]>0;
      let result=null,target=null,attempts=0;
      // Bounded native root admission searches the actual post-load substrate.
      // Bodies and region/protection policies are checked by the flora writer.
      for(let radius=0;radius<=Math.max(4,Math.round(c.W*.018))&&!result?.ok&&attempts<4;radius++){
        for(const side of radius?[-1,1]:[1]){
          const x=x0+radius*side;if(x<1||x>=c.W-1)continue;
          const end=Math.min(c.H-2,start+Math.round(c.H*(s.range??.48)));
          for(let y=Math.max(1,start);y<=end;y++){
            const i=x+y*c.W,anchor=i+(ceiling?-c.W:c.W);
            if(world[i]!==WATER&&world[i]!==EMPTY||envProt[i]||![SOIL,SAND,ROCK].includes(world[anchor]))continue;
            const palettes={kelp:{REED:'living_reed',FROND:'living_ribbon'},fan:{CORAL:'living_fan'},
              filament:{VINE:'living_vine',TENDRIL:'living_filament'},seagrass:{REED:'living_reed',FROND:'living_grass'},
              lumen:{VINE:'living_lumen_vine',GLOW:'living_cold_lumen'}};
            if(attempts++>=4)break;
            const r=F.plant(x,y,{kind:s.kind,maxCells:s.maxCells??140,height:Math.max(8,Math.round(c.H*(s.height??.16))),direction:s.direction||[s.lean??0,-1],substances:palettes[s.kind]});
            if(r?.ok){result=r;target=[x,y];break;}
          }
          if(result?.ok)break;
        }
      }
      if(result?.ok)floraReceipt.accepted++;
      floraReceipt.roots.push({kind:s.kind,ok:!!result?.ok,...(target?{at:target,id:result.id}:{reason:'No eligible bounded substrate attachment'})});
    }
  });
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
    // Reserve both poses, just as fits() checks both. Two asymmetric silhouettes
    // may otherwise overlap immediately when one native actor turns around.
    for(const p of s.pixels)for(const px of [p.x,s.w-1-p.x]){const x=found[0]-s.ox+px,y=found[1]-s.oy+p.y;reserved[x+y*c.W]=1;}
  }
}
function causticLight(c,strength=70){c.light((x,y)=>Math.max(0,1-y/c.H)*(.80+.15*Math.sin(x*.025)),strength);}
function externalSupplyNote(c){c.notice('Finite nutrient inlets are recorded in the environment ledger.');}

habitat({
  id:'living-kelp-cathedral',name:'Kelp Cathedral',seed:6201201,variant:'Luminous fronds · mixed shoals · sheltered understory',
  description:'Asymmetric jade groves rise from a terraced root bank, with luminous lateral crowns sheltering a clear central swimming nave. Ribbonrays ride the slow circulation above companion shoals, lanternbells filter transported resources, a Nibblebyte grazes the understory and siltcombs work the soft bed. Every frond and sheltered pocket belongs to the physical habitat. A finite nutrient seep supplies the exhibition.',
  mechanism:'Mixed-species habitat selection and bidirectional wakes around a planted nave',
  features:['living-world','kelp','schooling','physical-wakes','nutrient-inlet','shelter'],
  params:{crOutbreakShare:0},
  spawn:{critters:{ribbonray:2.8,guppy:3,seahorse:1.2,clownfish:1.5,lanternbell:1.4,siltcomb:1.5,mossballfish:1,decactopus:.4,mossmunch:.4},genomes:['neon fern','signal reed','Dragonfold kelp','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.22,speedK:.8,critter:.2,gain:.22},
    circulation:[{x:.47,y:.48,r:.52,strength:.15}],
    sources:[source('nutrient',.12,.77,.055,180,'cathedral',.13)],
    light:{mode:'top',dir:[.18,1],color:[159,222,207],intensity:.85},
    optics:{attenuation:.14,haze:{density:.055,color:[31,96,78],top:.08,bottom:1,bands:0,drift:0},scatter:.12,particles:'none',caustics:.18,
      palette:{deep:[11,58,62],haze:[31,96,78],shaft:[124,204,173]},exposure:1.18,shafts:.30,bloom:.50},living:{sediment:true}},
  build(c){
    base(c,u=>.90-.095*Math.exp(-Math.pow((u-.16)/.14,2))-.040*Math.exp(-Math.pow((u-.88)/.12,2))-.018*Math.exp(-Math.pow((u-.30)/.07,2)),'sediment',.035);
    const plasma=c.scene.id==='living-plasma-grove';
    const r=plasma?c.region({id:'cathedral',name:'Plasma grove',kind:'aquatic-water',bbox:[0,.075,1,.94],policy:WET},{rect:[0,.075,1,.94],only:t=>t!==ROCK}):wet(c,'cathedral',[0,.075,1,.94],wetProfile([15,77,92],{count:58,nutrient:.62,atten:.28}));
    if(plasma)c.pool(0,1,{fraction:.05,within:r,region:r,minY:.075,maxY:.94});
    // Uneven heights, a broad left root bank and connected mid-height crowns
    // create foreground, shelter and open water; the central nave stays clear.
    for(const [u,h,l,v,crown]of [
      [.04,.32,.05,1],[.09,.53,.09,0],[.155,.66,.03,0,{at:.43,side:1,span:.15,rise:.21}],
      [.225,.40,-.04,1],[.285,.24,.04,0],
      [.77,.34,.02,1],[.87,.64,-.07,0,{at:.40,side:-1,span:.11,rise:.18}],[.955,.45,-.05,0]
    ])frond(c,u,h,l,v,crown);
    for(const [u,h,l]of [[.065,.29,.045],[.195,.38,-.025],[.815,.27,.025],[.925,.34,-.045]])ribbon(c,u,h,l);
    laceFan(c,.35,.145,.85);fan(c,.69,null,.095);filament(c,.22,null,.085);
    meadow(c,.39,.055,.035,6);meadow(c,.63,.075,.045,8);meadow(c,.80,.04,.05,5);
    c.ellipse(.065,.84,.035,.025,ROCK,'living_fossil',{jag:.3});
    c.ellipse(.94,.89,.045,.03,ROCK,'living_fossil',{jag:.3});
    admit(c,[['ribbonray',.36,.25],['ribbonray',.48,.31],['ribbonray',.61,.25],['guppy',.40,.48],['guppy',.49,.53],['guppy',.58,.46],
      ['seahorse',.24,.47],['seahorse',.76,.51],['clownfish',.31,.66],['clownfish',.64,.68],['lanternbell',.40,.65],['lanternbell',.61,.56],
      ['mossballfish',.25,.25],['decactopus',.76,.72],['siltcomb',.34,.85,true],['siltcomb',.61,.85,true],['mossmunch',.70,.79]],r);
    causticLight(c,72);externalSupplyNote(c);
    livingRoots(c,[{u:.43,kind:'seagrass',height:.07,maxCells:90},{u:.64,kind:'fan',height:.13},{u:.80,kind:'lumen',height:.16},
      {u:.72,kind:'kelp',height:.26},{u:.29,kind:'filament',height:.10},{u:.07,kind:'kelp',height:.31},{u:.92,kind:'kelp',height:.25}]);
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
    devices:[{type:'vent',x:.30,y:.60,r:.055,heat:.72,chem:.65,region:'emberwell',label:'West mineral vent'},
      {type:'vent',x:.71,y:.54,r:.05,heat:.65,chem:.72,region:'emberwell',label:'East mineral vent'}],
    light:{mode:'none',color:[235,153,105],intensity:.2},
    optics:{attenuation:.32,haze:{density:.14,color:[78,42,51],top:.22,bottom:1,bands:0,drift:0},scatter:.16,particles:'none',caustics:0,
      palette:{deep:[35,23,48],haze:[78,42,51],particle:[190,134,97]},exposure:1.12,shafts:0,bloom:.65},living:{sediment:true}},
  build(c){
    base(c,u=>.89+.025*Math.sin(u*9),'living_silt',.05);
    const towers=[];
    for(const [u,h,w]of [[.30,.28,.032],[.71,.34,.036],[.12,.13,.026]])towers.push(c.chimney(u,{height:h,width:w,sub:'mineral',protectCore:true}));
    for(const [u,h,w]of [[.27,.12,.018],[.74,.15,.017],[.78,.07,.02]])c.chimney(u,{height:h,width:w,sub:'mineral',protectCore:true});
    surfaceTint(c,['mineral'],'living_vent_crest',2);
    const r=wet(c,'emberwell',[0,.075,1,.95],wetProfile([39,41,72],{surface:.075,haze:.16,atten:.42,temp:.6,chem:.65,kinds:[1,1,3],count:64,surfaceLight:false}));
    for(const [u,h]of [[.045,.12],[.43,.15],[.59,.11],[.91,.14]])laceFan(c,u,h,.7);
    filament(c,.17,null,.10);filament(c,.85,null,.085);
    for(const u of [.2,.82])c.colony(c.X(u),null,{g:c.genome('glassroot'),style:'crystal',size:Math.round(c.H*.7)});
    admit(c,[['lanternbell',.18,.40],['lanternbell',.45,.33],['lanternbell',.79,.30],['lanternbell',.87,.53],
      ['sparkshrimp',.42,.62],['sparkshrimp',.52,.66],['sparkshrimp',.60,.56],['sparkshrimp',.11,.66],
      ['currentmender',.51,.44],['driftjelly',.19,.23],['catfish',.52,.77],['siltcomb',.45,.86,true],['siltcomb',.80,.84,true]],r);
    const mouths=towers.slice(0,2).map(t=>{
      let min=c.H,sum=0,n=0;for(const i of t.cells){const y=Math.floor(i/c.W);if(y<min){min=y;sum=i%c.W;n=1;}else if(y===min){sum+=i%c.W;n++;}}
      return {x:sum/Math.max(1,n)/(c.W-1),y:Math.max(1,min-2)/(c.H-1)};
    });
    c.after(()=>{
      // Seeded chimneys lean and change height. Recreate each native vent at its
      // actual open mouth through the device API, before any source has run.
      const D=ENV.modules.devices,vents=D.list().filter(d=>d.type==='vent');
      for(let k=0;k<Math.min(2,vents.length);k++)D.place('vent',{...c.scene.env.devices[k],id:vents[k].id,...mouths[k],region:'emberwell'});
    });
    c.light((x,y)=>.18+mouths.reduce((a,p)=>a+.40*Math.exp(-Math.hypot(x/c.W-p.x,y/c.H-p.y)*8),0),60);
    livingRoots(c,[{u:.08,kind:'filament',height:.12},{u:.21,kind:'lumen',height:.12},{u:.42,kind:'fan',height:.13},
      {u:.60,kind:'filament',height:.11},{u:.85,kind:'lumen',height:.15},{u:.94,kind:'fan',height:.10}]);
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
    optics:{attenuation:.10,haze:{density:.035,color:[39,94,133],top:.1,bottom:1,bands:0,drift:0},scatter:.08,particles:'none',caustics:.15,
      palette:{deep:[12,50,89],shaft:[150,201,233]},exposure:1.17,shafts:.33,bloom:.30}},
  build(c){
    base(c,u=>.92-.05*Math.exp(-Math.pow((u-.16)/.14,2))-.04*Math.exp(-Math.pow((u-.85)/.12,2)),'living_sand',.018);
    c.ellipse(.52,.67,.055,.10,ROCK,'living_basalt',{jag:.22});
    c.ellipse(.48,.84,.045,.06,ROCK,'living_basalt',{jag:.16});
    c.polygon([[.49,.70],[.54,.73],[.54,.79],[.52,.86],[.51,.915],[.47,.915],[.48,.82]],ROCK,'living_basalt');
    surfaceTint(c,['living_basalt'],'living_fossil',1);
    const r=wet(c,'migration',[0,.06,1,.96],wetProfile([18,74,111],{surface:.06,haze:.035,atten:.20,count:36,nutrient:.54}));
    laceFan(c,.11,.10,.85);fan(c,.88,null,.09);frond(c,.025,.20,0,1);frond(c,.975,.25,0,1);
    meadow(c,.21,.11,.045,9);meadow(c,.75,.08,.04,7);ribbon(c,.94,.18,-.04);
    const list=[];
    for(let k=0;k<6;k++)list.push(['guppy',.13+k*.125,.29+(k%2)*.07]);
    for(let k=0;k<5;k++)list.push(['ribbonray',.15+k*.16,.50+(k%2)*.07]);
    for(let k=0;k<4;k++)list.push(['angelfish',.24+k*.16,.72-(k%2)*.06]);
    list.push(['nanoshark',.62,.18],['lanternbell',.82,.63]);admit(c,list,r);causticLight(c,70);
    livingRoots(c,[{u:.06,kind:'kelp',height:.17},{u:.19,kind:'seagrass',height:.06,maxCells:90},
      {u:.77,kind:'seagrass',height:.05,maxCells:90},{u:.91,kind:'fan',height:.09}]);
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
    optics:{attenuation:.30,haze:{density:.16,color:[67,46,82],top:.34,bottom:1,bands:0,drift:0},scatter:.12,particles:'none',caustics:0,
      palette:{deep:[27,25,50],haze:[67,46,82]},exposure:1.23,shafts:0,bloom:.42},living:{sediment:true}},
  build(c){
    const bed=base(c,.94,'living_silt',.135);
    c.band(()=>.80,()=>.825,SAND,'living_sand',{only:t=>t===SOIL});
    // Fossil ribs shelter pockets without dividing the continuous silt floor.
    for(const [u,rx,ry]of [[.16,.035,.12],[.25,.032,.075],[.78,.038,.10],[.88,.028,.15]]){
      c.ellipse(u,.79,rx,ry,ROCK,'living_fossil',{jag:.12});
      c.ellipse(u+.008,.79,rx*.65,ry*.82,EMPTY,0);
      // Broken fossil crescents remain embedded in the bed, with worn open
      // tips instead of a repeated row of perfect oval rings.
      c.polygon([[u,.79-ry*.95],[u+rx,.79-ry*.72],[u+rx,.79+ry*.10],[u+.006,.79-ry*.20]],EMPTY,0);
    }
    const r=wet(c,'silt',[0,.08,1,.96],wetProfile([32,37,69],{surface:.08,haze:.17,atten:.44,nutrient:.60,temp:.36,chem:.45,kinds:[1,3,2],count:40,surfaceLight:false}));
    filament(c,.045,null,.09);filament(c,.96,null,.10);laceFan(c,.31,.07,.8);
    meadow(c,.42,.06,.028,7);meadow(c,.64,.055,.035,7);
    for(const u of [.33,.67])c.colony(c.X(u),null,{g:c.genome('spore tower'),style:'mat',size:Math.round(c.H*.3)});
    admit(c,[['siltcomb',.12,.80,true],['siltcomb',.37,.80,true],['siltcomb',.57,.80,true],['siltcomb',.82,.80,true],
      ['microcrab',.47,.80,true],['microcrab',.72,.80,true],['starfish',.91,.80,true],
      ['catfish',.28,.69],['catfish',.65,.68],['ratfish',.54,.51],['lanternbell',.22,.36],['lanternbell',.77,.37]],r);
    c.light(()=>.22,52);
    livingRoots(c,[{u:.07,kind:'lumen',height:.09},{u:.32,kind:'filament',height:.08},
      {u:.43,kind:'seagrass',height:.05,maxCells:90},{u:.63,kind:'fan',height:.06},{u:.94,kind:'filament',height:.10}]);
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
    optics:{attenuation:.22,haze:{density:.055,color:[96,142,160],top:.12,bottom:1,bands:0,drift:0},scatter:.12,particles:'none',caustics:.04,
      palette:{deep:[20,56,84],shaft:[142,207,221]},exposure:1.20,shafts:.18,bloom:.48}},
  build(c){
    base(c,.92,'lhs_silt',.025);
    c.iceRoof({base:.12,amp:.025,freq:6,sub:'living_ice',deepSub:'living_ice_deep',protect:true,drips:.08});
    c.polygon([[.45,.10],[.58,.10],[.57,.28],[.54,.45],[.56,.59],[.52,.69],[.47,.60],[.49,.40],[.44,.26]],ROCK,'living_ice',{protect:true});
    for(const [u,v,rx,ry]of [[.03,.60,.05,.25],[.97,.68,.06,.20],[.30,.91,.08,.04],[.72,.90,.1,.05]])c.ellipse(u,v,rx,ry,ROCK,'living_ice',{jag:.12,protect:true});
    // Substances tint existing native ice; geometry and protected cells stay
    // authoritative. Inclined mineral seams reveal the vault's frozen layers.
    const ice=ENV.SUB.LIVING_ICE;
    for(let y=0;y<c.H;y++)for(let x=0;x<c.W;x++){
      const i=x+y*c.W;if(c.layers.sub[i]!==ice||c.layers.world[i]!==ROCK)continue;
      const q=y+x*.14+Math.sin(x*.025+y*.007)*9+Math.sin(x*.08)*2;
      if(q%29<.8)c.layers.sub[i]=ENV.SUB.LIVING_ICE_LIT;
      else if(q%29>25)c.layers.sub[i]=ENV.SUB.LIVING_ICE_DEEP;
    }
    // A real trapped-air expansion space lies beneath the ice roof. Growing
    // submerged tissue can displace water into it through connected liquid.
    const r=wet(c,'reservoir',[0,.15,1,.96],wetProfile([22,55,94],{surface:.15,haze:.05,atten:.31,nutrient:.58,temp:.35,chem:.32,kinds:[1,0,3],count:45,surfaceLight:false}));
    filament(c,.15,null,.12);filament(c,.82,null,.13);laceFan(c,.22,.075,.55);
    meadow(c,.41,.045,.04,5);meadow(c,.60,.045,.035,5);
    for(const u of [.39,.63])c.colony(c.X(u),null,{g:c.genome('glassroot'),style:'crystal',size:Math.round(c.H*.35)});
    admit(c,[['lanternbell',.19,.36],['lanternbell',.80,.39],['ribbonray',.30,.51],['ribbonray',.69,.57],
      ['seahorse',.18,.66],['seahorse',.85,.69],['guppy',.36,.30],['guppy',.67,.28],['guppy',.61,.76],['ratfish',.43,.80],['siltcomb',.68,.87,true]],r);
    causticLight(c,38);
    livingRoots(c,[{u:.16,kind:'lumen',height:.12},{u:.35,kind:'filament',height:.08},
      {u:.63,kind:'lumen',height:.10},{u:.86,kind:'filament',height:.14}]);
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
  env:{light:{mode:'side',dir:[.9,.32],color:[225,203,172],intensity:.8},
    optics:{attenuation:0,haze:{density:.025,color:[124,110,100],top:0,bottom:.36,bands:0,drift:0},scatter:.04,particles:'none',caustics:0,
      palette:{deep:[43,39,45]},exposure:1.08,shafts:.08,bloom:.25},living:{wakes:false,sediment:true,resourceTransport:false}},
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
    for(const [u,v]of nests){c.carve(u,v,.092,Math.max(.065,10/c.H));c.tunnel([[c.X(u-.10),c.Y(v+.02)],[c.X(u),c.Y(v)],[c.X(u+.12),c.Y(v-.025)]],Math.max(4,Math.round(c.H*.018)),{region:r});}
    // Finite local spoil alcoves are real excavated volumes below the approach
    // lip. Native workers must reach the dock and deposit carried grains into
    // connected empty space; a full pit cannot accept an unlimited inventory.
    for(const [u,v]of nests)c.carve(u-.115,v+.075,.045,.055,{region:r});
    // Native bodies retain their pixel footprint at every world size. These
    // entrance apertures admit the broad excavators rather than only a point.
    const entranceRadius=Math.max(6,Math.round(c.H*.026));
    c.tunnel([[c.X(.24),c.Y(.65)],[c.X(.32),c.Y(.52)],[c.X(.37),c.Y(.40)]],entranceRadius,{region:r});
    c.tunnel([[c.X(.68),c.Y(.66)],[c.X(.74),c.Y(.49)],[c.X(.78),c.Y(.37)]],entranceRadius,{region:r});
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
    for(const [x,y,s]of lining){
      c.setCell(x,y,ROCK,s,{region:r});
      if(s!=='crd_reinforced')continue;
      // A thick load-bearing arch is actual high-cohesion material, not an
      // invisible no-collapse region. It does not fill an open travel cell.
      for(let k=1;k<6;k++){
        const yy=y-k,i=x+yy*c.W;if(yy<0||c.layers.region[i]!==r||c.layers.prot[i]||c.layers.world[i]!==ROCK||!cohesive.has(c.layers.sub[i]))break;
        c.setCell(x,yy,ROCK,'crd_reinforced',{region:r});
      }
    }
    // Exposed finite seams follow the actual seeded chamber floor at every
    // grid size. A fixed normalized depth could hide them beneath several
    // native cells of rock even when the recipe looked close in a diagram.
    for(const [u,v]of nests){
      const x0=c.X(u+.032),half=Math.max(2,Math.min(4,Math.round(c.W*.008)));
      for(let dx=-half;dx<=half;dx++){
        const x=x0+dx,floor=c.floorAt(x,c.Y(v));if(floor==null||floor>c.Y(v+.18))continue;
        const depth=Math.abs(dx)===half?1:Math.abs(dx)===half-1?2:3;
        for(let k=1;k<=depth;k++){
          const y=floor+k,i=x+y*c.W;if(!c.inb(x,y)||c.layers.prot[i]||c.layers.region[i]!==r||c.layers.world[i]!==ROCK||!cohesive.has(c.layers.sub[i]))continue;
          c.setCell(x,y,ROCK,'crd_ore',{region:r});
        }
      }
    }
    const service=nests.map(([u,v])=>{
      const x=c.X(u),floor=c.floorAt(x,c.Y(v));
      if(floor==null)throw new Error('Dry colony service floor is absent');
      // A flush three-cell floor inlay marks the physical store interface.
      // It adds no wall/plinth across the lane and does not raise the floor.
      for(let dx=-1;dx<=1;dx++){
        const i=x+dx+(floor+1)*c.W;
        if(c.layers.world[i]===ROCK&&!c.layers.prot[i]&&cohesive.has(c.layers.sub[i]))c.setCell(x+dx,floor+1,ROCK,'crd_collector',{region:r});
      }
      return [x,Math.max(c.Y(v),floor-2)];
    });
    // Adopt the already staged cavities without changing a material cell.
    // Existing dry authority owns finite stores, excavation, hauling and support.
    const path=pts=>pts.map(([u,v])=>[c.X(u),c.Y(v)]);
    const colonies=[
      {name:'Ochre colony',nest:[c.X(.24),c.Y(.65)],service:service[0],paths:[path([[.14,.67],[.24,.65],[.36,.625]]),path([[.24,.65],[.32,.52],[.37,.40]])],
        collector:[c.X(.37),c.Y(.40)],spoilSites:[{dock:[c.X(.178),c.Y(.682)],pit:[c.X(.125),c.Y(.725)],bounds:[Math.floor(c.W*.080),Math.floor(c.H*.670),Math.ceil(c.W*.170),Math.ceil(c.H*.780)]}],crew:['quasarmole','orbitgrub','dustmule','pillarpede','grubzilla'],store:42,bank:3},
      {name:'Cobalt colony',nest:[c.X(.68),c.Y(.66)],service:service[1],paths:[path([[.58,.68],[.68,.66],[.80,.635]]),path([[.68,.66],[.74,.49],[.78,.37]])],
        collector:[c.X(.78),c.Y(.37)],spoilSites:[{dock:[c.X(.618),c.Y(.692)],pit:[c.X(.565),c.Y(.735)],bounds:[Math.floor(c.W*.520),Math.floor(c.H*.680),Math.ceil(c.W*.610),Math.ceil(c.H*.790)]}],crew:['quasarmole','orbitgrub','dustmule','pillarpede','ionbadger'],store:42,bank:3}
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
  id:'living-research-station',name:'Xenobiological Station',seed:6201207,variant:'Culture chambers · return pumps · controlled transfer gate',
  description:'An abandoned environmental station remains inhabited. Two culture chambers have real water surfaces and empty return plenums: pumps lift actual coolant, which falls back into the habitat. A retractable transfer gate joins the chambers for controlled mixing. Currentmenders patrol the flow; protected walls contain it. Open the gate and change lamps or pumps from Living controls.',
  mechanism:'Conservative pump returns, a real retractable gate and living mechanical circulation',
  features:['living-world','pumps','gate','engineered','synthetic-organisms','protected-architecture'],
  policy:DRY,params:{crSpawn:.002,crCap:52,currentSedimentWeight:0},
  spawn:{critters:{currentmender:3,guppy:2,clownfish:1,lanternbell:2,seahorse:1,siltcomb:1},genomes:['signal reed','glassroot','xenocoral']},
  env:{flow:'physical',flowParams:{vmax:.18,speedK:.65,gain:.2,critter:.15},
    devices:[
      {type:'pump',x:.13,y:.75,to:{x:.36,y:.265},r:.035,rate:14,label:'West return pump'},
      {type:'pump',x:.87,y:.75,to:{x:.64,y:.265},r:.035,rate:14,label:'East return pump'},
      {type:'sluice',id:'station-transfer-gate',x:.50,y:.565,len:.12,orient:'v',travel:.05,sub:'living_gate',region:'station-channel',label:'Transfer gate'},
      {type:'lamp',x:.24,y:.33,r:.30,intensity:.8,region:'station-west',label:'Culture lamp'},
      {type:'lamp',x:.76,y:.33,r:.25,intensity:.5,region:'station-east',label:'Observation lamp'},
      {type:'heater',x:.79,y:.76,r:.08,rate:.04,budget:180,region:'station-east',label:'Culture heater'}],
    sources:[source('nutrient',.20,.35,.04,130,'station-west',.12),source('chem',.74,.68,.04,130,'station-east',.12),source('nutrient',.78,.43,.04,130,'station-east',.10)],
    light:{mode:'lamps',color:[185,222,213],intensity:.25},
    optics:{attenuation:.10,haze:{density:.025,color:[56,94,91],top:.2,bottom:.86,bands:0,drift:0},scatter:.08,particles:'none',caustics:.04,
      palette:{deep:[16,44,49]},exposure:1.2,shafts:.10,bloom:.38}},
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
    const gateY=c.Y(.565),gateHeight=Math.max(2,Math.round(.12*c.H)),gateBottom=(gateY+gateHeight-1)/(c.H-1);
    c.cellRect(c.X(.43),gateY,c.X(.57),gateY+gateHeight-1,EMPTY,0,{force:true});
    // Empty return plenums permit real pump transfer and gravity-driven return.
    // They accept liquid but never seed aquatic life in the air above the pool.
    for(const [id,x0,x1]of [['west',.055,.455],['east',.545,.945]])c.region({id:'station-'+id+'-plenum',name:id+' return plenum',kind:'engineered-air',bbox:[x0,.20,x1,.31],policy:{...WET,aquaticSpawn:false,containment:false}}, {rect:[x0,.20,x1,.31]});
    const a=wet(c,'station-west',[.055,.31,.455,.86],wetProfile([20,87,93],{surface:.31,haze:.045,atten:.23,count:25,nutrient:.58,temp:.45}),{sub:'living_coolant'});
    const b=wet(c,'station-east',[.545,.31,.945,.86],wetProfile([56,49,92],{surface:.31,haze:.12,atten:.31,count:25,nutrient:.58,temp:.59,chem:.65,kinds:[1,2,3],surfaceLight:false}),{sub:'living_coolant'});
    const channel=wet(c,'station-channel',[.43,.565,.57,gateBottom],wetProfile([37,69,87],{surface:.31,haze:.06,atten:.25,count:0,nutrient:.5,temp:.52,chem:.4,source:null,surfaceLight:false}),{sub:'living_coolant'});
    // Gate inventory is initialized by the native device module in these EMPTY
    // authored cells. Opening retracts real structure into its finite housing.
    c.cellRect(c.X(.5),gateY,c.X(.5),gateY+gateHeight-1,EMPTY,0,{force:true,region:channel});
    frond(c,.10,.27,.01,1);ribbon(c,.40,.23,-.02);filament(c,.60,null,.10);laceFan(c,.90,.12,.65);
    meadow(c,.30,.065,.045,7);meadow(c,.70,.055,.035,6);
    admit(c,[['currentmender',.20,.34],['currentmender',.35,.57],['guppy',.25,.48],['guppy',.36,.38],['clownfish',.18,.65],['seahorse',.35,.70],['siltcomb',.26,.80,true]],a);
    admit(c,[['currentmender',.67,.34],['currentmender',.81,.57],['lanternbell',.64,.61],['lanternbell',.86,.34],['guppy',.73,.48],['siltcomb',.78,.80,true]],b);
    c.light((x,y)=>.28+.3*(x/c.W<.5),45);
    livingRoots(c,[{u:.12,kind:'kelp',height:.19},{u:.29,kind:'seagrass',height:.06,maxCells:90},
      {u:.61,kind:'filament',height:.11},{u:.87,kind:'lumen',height:.15}]);
  }
});

habitat({
  id:'living-colonial-gardens',name:'Suspended Colonial Gardens',seed:6201208,variant:'Anchored mats · trailing roots · vertical resource lanes',
  description:'Suspended mineral rafts support luminous mats and trailing root fans above a deep open basin. Lanternbells drift between the colonies, mossball symbionts linger near growth, a Nibblebyte browses trailing tissue and ribbonrays pass below. The rafts are fixed physical structures; transported resources and the native living populations evolve around them.',
  mechanism:'Vertical habitat structure, resource transport and complementary ecological roles',
  features:['living-world','colonies','anchored-gardens','symbiosis','vertical-flow'],
  params:{crSpawn:.003,growthMul:.35,crOutbreakShare:0},
  spawn:{critters:{mossballfish:3,lanternbell:3,ribbonray:2,seahorse:2,guppy:2,siltcomb:1,mossmunch:.4},genomes:['coilvine','plasma moss','moon lily','signal reed']},
  env:{flow:'physical',flowParams:{vmax:.19,speedK:.7,gain:.22,critter:.2},
    circulation:[{x:.30,y:.55,r:.43,strength:.13},{x:.75,y:.50,r:.40,strength:-.12}],
    sources:[source('nutrient',.12,.70,.045,200,'gardens',.14)],
    light:{mode:'top',dir:[-.12,1],color:[198,224,171],intensity:.95},
    optics:{attenuation:.15,haze:{density:.075,color:[60,106,77],top:.15,bottom:1,bands:0,drift:0},scatter:.10,particles:'none',caustics:.13,
      palette:{deep:[17,63,54],haze:[60,106,77],shaft:[174,215,159]},exposure:1.19,shafts:.24,bloom:.55}},
  build(c){
    base(c,.93,'sediment',.03);
    const rafts=[[.18,.27,.105],[.48,.37,.09],[.80,.25,.11]];
    for(const [u,v,rx]of rafts){
      c.ellipse(u,v,rx,.028,ROCK,'living_raft',{jag:.18,protect:true});
      c.polygon([[u-rx*.60,v+.012],[u+rx*.45,v+.014],[u+rx*.20,v+.062],[u-rx*.22,v+.045]],ROCK,'living_raft',{protect:true});
      // Loose growth substrate sits on the real top of the protected raft.
      // Starting inside the rock would make soilAt skip to the distant seabed.
      for(let x=c.X(u-rx*.62);x<=c.X(u+rx*.62);x++){
        const y=c.soilAt(x,c.Y(v-.07));if(y==null)continue;c.setCell(x,y,SOIL,'sediment');
        if(x%11===0)c.seed(x,y-1,c.genome('plasma moss'),35);
      }
    }
    // A lower feeding terrace places genuinely growing edible plants within
    // the Nibblebyte's native middle/deep browsing band. Keep an open approach
    // above and around the physical ledge; no food or animal is moved at runtime.
    c.ellipse(.72,.74,.065,.019,ROCK,'living_raft',{jag:.12,protect:true});
    surfaceTint(c,['living_raft'],'living_raft_edge',1);
    const r=wet(c,'gardens',[0,.055,1,.96],wetProfile([21,73,82],{surface:.055,haze:.055,atten:.26,count:54,nutrient:.62,kinds:[0,0,2,3]}));
    for(const [u,v]of rafts){
      const g=c.genome('coilvine');
      for(let k=-2;k<=2;k++){
        const x=c.X(u)+k*Math.max(3,Math.round(c.W*.012)),y=c.Y(v)+2,len=c.H*(.11+.055*c.rng.float());
        for(let j=0;j<len;j++)plantCell(c,x+Math.sin(j*.17+k)*2,y+j,TENDRIL,'living_tendril',g);
        lumen(c,x+Math.sin(len*.17+k)*2,y+len,g);
      }
      c.colony(c.X(u),c.Y(v-.07),{g:c.genome('plasma moss'),style:'mat',size:Math.round(c.H*.6)});
      meadow(c,u,.08,.045,9,Math.max(.05,v-.10));
      filament(c,u-.045,v+.026,.125,true);filament(c,u+.04,v+.025,.10,true);
    }
    frond(c,.04,.23,0,1);ribbon(c,.96,.30,-.03);laceFan(c,.57,.10,.8);
    meadow(c,.22,.11,.045,10);meadow(c,.81,.09,.04,9);
    admit(c,[['mossballfish',.19,.17],['mossballfish',.47,.27],['mossballfish',.81,.15],['lanternbell',.30,.46],['lanternbell',.65,.40],['lanternbell',.84,.56],
      ['ribbonray',.30,.70],['ribbonray',.64,.71],['seahorse',.18,.55],['seahorse',.79,.48],['guppy',.41,.57],['guppy',.56,.53],['siltcomb',.46,.88,true],['mossmunch',.76,.63]],r);
    causticLight(c,68);
    livingRoots(c,[{u:.12,v:.18,range:.15,kind:'fan',height:.09},{u:.47,v:.28,range:.16,kind:'lumen',height:.10},
      {u:.85,v:.16,range:.15,kind:'seagrass',height:.07,maxCells:90},
      {u:.16,v:.27,range:.13,kind:'filament',height:.14,direction:[-.15,1]},
      {u:.50,v:.37,range:.13,kind:'filament',height:.16,direction:[.12,1]},
      {u:.82,v:.25,range:.13,kind:'lumen',height:.15,direction:[.1,1]},
      {u:.10,kind:'kelp',height:.16},{u:.77,kind:'fan',height:.09},
      {u:.70,v:.63,range:.14,kind:'kelp',height:.15},{u:.75,v:.63,range:.14,kind:'seagrass',height:.12,maxCells:90}]);
  }
});

// One plasma-first variation, using the existing cathedral geometry and native
// particle solver. The fully submerged Cathedral and every other habitat remain selectable.
{
  const old=SC.get('living-kelp-cathedral');
  habitat({id:'living-plasma-grove',name:'Plasma Grove',seed:6201201,variant:'Classic plasma currents · open space · coolant storms',
    description:'The Cathedral garden with sparse mobile coolant instead of a full water grid. Classic animated plasma bands drive real droplets; rainfall, seeds and vegetation share the original sandbox.',
    mechanism:'Original plasma-gradient currents and real coolant storms',
    features:['living-world','kelp','plasma','physical-wakes'],look:'Neon night',
    params:{...old.params,plasmaOn:1,plasmaTheme:11,pixelTheme:0,plasmaAmount:1,plasmaVoidWeight:.45,plasmaCoolantWeight:.5,plasmaEmittersWeight:.6,plasmaFoliageWeight:0,
      gravWater:.055,gravSolid:.115,currentsOn:1,currentStrength:3,currentUpwell:0,currentCoolantWeight:.72,currentSeedWeight:.12,currentSedimentWeight:.04,
      coolantEntrainment:.92,coolantMoveChance:.50,coolantTarget:.05,coolantTrickleOn:1,coolantRate:2,coolantEvapBand:.01,coolantEvapRate:.002,rainPerTick:850,rainTicks:3,waterFX:0,growthMul:1.5,detailOn:0},
    spawn:old.spawn,env:{flow:'legacy',sources:[source('nutrient',.12,.77,.055,180,'cathedral',.13)],light:{mode:'top',dir:[0,1],color:[255,255,255],intensity:1},living:{...living,sediment:false}},
    build:old.build});
}


/* DUNCAN — a single authored exhibition. Native WATER is only a sparse
 * circulating coolant stock; the luminous open plasma field is the medium.
 * No synthetic fish overlay, no flooded optical region, no roof lip. */
defineSub('duncan_charcoal',ROCK,[29,37,45],['rock','solid'],{grain:.055,mix:.97});
defineSub('duncan_brass',ROCK,[155,121,72],['solid','structure'],{grain:.025,mix:.97});
defineSub('duncan_steel',ROCK,[75,94,108],['solid','structure'],{grain:.04,mix:.96});
defineSub('duncan_coolant',WATER,[54,151,166],['liquid'],{grain:.035,mix:.78,emissive:.04});
habitat({
 id:'living-duncans-barbershop',name:"Duncan's Barbershop Fishtank",seed:62120413,
 variant:'Cuttlefish or crayfish · silver shoal · luminous coolant',
 description:'A restrained, charcoal-and-brass exhibition reef. Choose a pearl cuttlefish or copper crayfish as the centerpiece, with three coral shrimp and six silver-blue shoalers moving through soft tropical planting and the open plasma field. A small real coolant stock circulates, with the original storm controls retained.',
 mechanism:'Native plasma-driven coolant circulation, curated native animals and selective soft foliage traversal',
 look:'Midnight reef',location:"Duncan's Barbershop · bespoke exhibition",
 features:['living-world','bespoke-exhibit','plasma','soft-flora','schooling'],
 notes:['Speculative digital aquarium; not real animal husbandry. The open plasma medium supports the exhibit species.','Soft foliage is passable only for creatures, not liquid or terrain. Protected and rigid geometry remains solid.','Recruitment, predation, lifecycle and drinking are off by default to retain the curated cast.'],
 target:{actors:[10,10],populated:[.025,.20]},
 params:{crCap:10,crSpawn:0,crOutbreakShare:0,crDrain:0,crHunt:0,crGraze:0,crPoll:0,crDrink:0,eraOn:0,crSoftFlora:1,crSpeed:.83,crRimLight:.88,
  plasmaOn:1,plasmaTheme:1,pixelTheme:0,plasmaAmount:1.25,plasmaVoidWeight:.44,plasmaCoolantWeight:1.05,plasmaEmittersWeight:.42,plasmaFoliageWeight:.03,plasmaHueShiftSpeed:.45,
  gravityMode:0,gravSolid:.115,gravWater:.008,currentsOn:1,currentStrength:4.4,currentUpwell:.12,currentCoolantWeight:.90,currentSeedWeight:.10,currentSedimentWeight:.04,
  coolantEntrainment:1.02,coolantMoveChance:.68,coolantTarget:.12,coolantTrickleOn:1,coolantRate:18,coolantEvapBand:.015,coolantEvapRate:.004,
  rainPerTick:520,rainTicks:3,waterFX:0,growthMul:.28,detailOn:0,pbrOn:0},
 substances:{WATER:'duncan_coolant',ROCK:'duncan_charcoal'},
 spawn:{critters:{duncan_cuttlefish:0,duncan_crayfish:0,duncan_coralshrimp:0,duncan_silverfin:0},genomes:['neon fern','signal reed','Dragonfold kelp']},
 env:{flow:'legacy',light:{mode:'top',dir:[0,1],color:[222,239,247],intensity:.86},
  sources:[source('nutrient',.21,.80,.022,120,'duncan-reef',.12),source('nutrient',.79,.80,.022,120,'duncan-reef',.12)],
  living:{...living,wakes:false,sediment:false,lifecycle:false}},
 build(c){
  // A low, dark layered plinth, rather than a picture frame that catches rain.
  const bed=c.curve(u=>.91-.045*Math.exp(-Math.pow((u-.15)/.13,2))-.033*Math.exp(-Math.pow((u-.84)/.15,2)),.007,5);
  c.below(bed,ROCK,'duncan_charcoal');
  c.band(u=>bed(u)-.022,bed,SOIL,'living_silt');
  c.rect(0,.965,1,.975,ROCK,'duncan_brass',{protect:true});
  c.rect(0,.978,1,1,ROCK,'duncan_charcoal',{protect:true});
  c.ellipse(.10,.865,.08,.055,ROCK,'duncan_charcoal',{jag:.14});
  c.ellipse(.21,.884,.058,.033,ROCK,'duncan_steel',{jag:.18});
  c.ellipse(.83,.889,.10,.037,ROCK,'duncan_charcoal',{jag:.13});
  c.ellipse(.92,.861,.058,.052,ROCK,'duncan_steel',{jag:.15});
  const r=c.region({id:'duncan-reef',name:'Open coolant reef',kind:'aquatic-water',bbox:[0,.015,1,.96],policy:WET},{rect:[0,.015,1,.96],only:t=>t!==ROCK});
  // Tropical asymmetry and taper. Only low foreground planting near the nave.
  for(const [u,h,lean,v] of [[.055,.35,.025,1],[.105,.53,.025,0],[.18,.43,-.025,0],[.255,.21,.05,1],[.77,.24,-.035,1],[.86,.48,-.035,0],[.935,.39,-.025,0]])frond(c,u,h,lean,v);
  for(const [u,h,lean]of [[.075,.25,.03],[.205,.32,.035],[.815,.29,-.035],[.955,.27,-.035]])ribbon(c,u,h,lean);
  meadow(c,.31,.07,.045,5);meadow(c,.68,.07,.035,5);
  filament(c,.13,null,.075);filament(c,.88,null,.085);
  // A bounded physical charge: a shallow bed stock and suspended droplets in loose wave bands.
  // Every droplet is a native WATER cell, transported by the existing plasma-current solver.
  c.pool(0,1,{fraction:.03,within:r,region:r,minY:.02,maxY:.96,sub:'duncan_coolant'});
  let suspended=Math.round(c.N*.09);
  for(let k=0;k<c.N*5&&suspended>0;k++){
    const x=c.X(.025+.95*c.rng.float()),y=c.Y(.055+.73*c.rng.float()),i=x+y*c.W;
    const u=x/c.W,v=y/c.H,band=.36+.64*Math.pow(.5+.5*Math.sin(u*16-v*21+Math.sin(v*12)),2);
    if(c.layers.region[i]===r&&c.empty(x,y)&&c.rng.float()<band&&c.setCell(x,y,WATER,'duncan_coolant',{region:r}))suspended--;
  }
  // Reserve the seabed lane for the alternative large crayfish, even on the 192x120 grid.
   admit(c,[['duncan_cuttlefish',.48,.43],
    ['duncan_coralshrimp',.29,.61],['duncan_coralshrimp',.54,.62],['duncan_coralshrimp',.75,.60],
    ['duncan_silverfin',.36,.27],['duncan_silverfin',.43,.24],['duncan_silverfin',.50,.29],
    ['duncan_silverfin',.57,.25],['duncan_silverfin',.64,.30],['duncan_silverfin',.70,.23]],r);
  c.after(()=>{let k=0;for(const a of crActors)if(a.s.id==='duncan_coralshrimp')a.duncanTint=k++%3;});
  causticLight(c,48);
  c.notice('Curated cast: one pearl cuttlefish, three coral shrimp, six silver-blue shoalers. Original coolant storms remain available.');
 }
});


const duncanHeroes=Object.freeze({cuttlefish:'duncan_cuttlefish',crayfish:'duncan_crayfish'});
const duncanActive=()=>ENV.scene?.id==='living-duncans-barbershop';
function duncanHero(){
  if(!duncanActive())return null;
  const c=crActors.find(c=>!c.dead&&!c.fade&&Object.values(duncanHeroes).includes(c.s.id));
  return c?Object.keys(duncanHeroes).find(k=>duncanHeroes[k]===c.s.id):null;
}
function chooseDuncanHero(choice){
  if(!duncanActive())return {ok:false,error:'Load Duncan’s habitat first'};
  if(!Object.hasOwn(duncanHeroes,choice))return {ok:false,error:'Unknown centerpiece'};
  const r=crReplaceExhibitHero(Object.values(duncanHeroes),duncanHeroes[choice]);
  if(r.ok){ENV.emit('duncanHeroChanged',choice);render();}
  return r;
}
ENV.register('duncanExhibit',{active:duncanActive,hero:duncanHero,choose:chooseDuncanHero});

ENV.on('sceneUnload',()=>{floraReceipt={scene:null,requested:0,accepted:0,roots:[]};});
ENV.register('livingScenes',{ids:habitats.map(h=>h.id),list:()=>habitats.map(h=>({...h})),flagship:'living-kelp-cathedral',flora:()=>({...floraReceipt,roots:floraReceipt.roots.map(r=>({...r}))})});
