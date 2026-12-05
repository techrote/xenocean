// Unofficial Warframe-inspired pixel-art habitat pack; original native actors.
// Reference for species/habitat grouping: https://wiki.warframe.com/w/Fishing
// No extracted art, models, network assets, or game simulation.
const SC=ENV.modules.scenes;
if(!SC)throw Error('Warframe habitats require scenes.js');
const reference={label:'Warframe Wiki: Fishing',url:'https://wiki.warframe.com/w/Fishing'};
// Individual hand-authored pixel silhouettes: name, motion, speed, school,
// abundance, three pigment colours, transparent-dot pixel rows (face right).
const batches=[
 {id:'wf-eidolon-lake',name:'Gara Toht Lake',location:'Plains of Eidolon · Earth',family:'earth',shape:'lake',seed:1101,look:'Tidepool dusk',light:[188,231,205],water:[39,91,92],description:'Reedy freshwater lake beneath weathered Orokin-inspired silhouettes and wooded hills.',fish:[
 ['Mawfish','glide',.37,.45,3,'344e49 819e8a e1dab0','........aa../..a...abbbb./.ababaabbbbc/aaabbbbbcccc/..aaaaaab.../...aa.......'],
 ['Charc Eel','serpentine',.46,.15,3,'1b2925 4a6750 e6c276','...........aa/.....aaaaabbb/..aaabbbcbbbc/abbbabbaa..../baa..........'],
 ['Norg','pulse',.22,.05,1,'592e3a a64e55 f5a19a','........a../.....abbba./....abbbbc./.a.abbbbbb./aababbbba../.a..abaaa../.....a.a.../....a...a..']]},
 {id:'wf-eidolon-pond',name:'Eidolon Reed Ponds',location:'Plains of Eidolon · Earth',family:'earth',shape:'pond',seed:1102,look:'Amber depths',light:[235,213,144],water:[74,91,52],description:'Sheltered mossy landlocked pool with reeds, muddy ledges and rounded stone banks.',fish:[
 ['Yogwun','glide',.31,.38,3,'233b42 4a8181 d6a776','......aa.../...aabbb.../a.aabbbbcaa/abbbbbbbbca/.aaabbbbaa./...aaa.....'],
 ['Khut-Khut','dart',.42,.4,3,'34352b 88784e d2b881','......aaa.../..aabbbbbb../aabbbbaabbbc/.aaaabbbbaa./......aa....'],
 ['Mortus Lungfish','prowl',.28,.1,2,'682e46 bd889a f1d9d2','.......a...../...aabbbba../a.abcbcbcbca/abbbbbbbbbbc/.aabcbcbcaa./...a.a.a....'],
 ['Cuthol','pulse',.24,.05,1,'514434 bca77a f9e5c4','....aaaaaa.../..aabbbbbba../aaabbbbbbcca/.aabbbbbbaa./..a.a.a.c.c./.a..a..c.c../a........c..']]},
 {id:'wf-eidolon-coast',name:'Cetus Ocean Coast',location:'Plains of Eidolon · Earth',family:'earth',shape:'coast',seed:1103,look:'Midnight reef',light:[146,214,236],water:[21,72,113],description:'Sloping tidal shelf, sandy seabed, distant sea stacks and deep ocean beyond.',fish:[
 ['Goopolla','dart',.53,.45,3,'663c2e b67a4a ffc27d','.......a...../a....abbba.../aba.abbbbbcaa/aabbbbbbbbccc/..aaaaaaab.../......aaa....'],
 ['Tralok','surge',.48,.22,2,'25333e 53768c c5e5ec','.......aa.../..a...abbb../aba.abbbbbca/aabbbbbbbbbc/..aaaaabbba./.....aaa....'],
 ['Sharrac','surge',.55,.1,2,'3c4b6f 7499ae e3d6dd','.........a.../......aaba../a..aaabbbba./abbbbbbbbbcc/.aaabbbbaa../.....a..a.../....a....a..'],
 ['Karkina','prowl',.28,.05,2,'352d2a 8f7652 ead2a5','..a.....a.../...aaaaaa../a.abbbbba.a/abbbbbbbbca/.a.a.a.a.a./a..a.a..a..'],
 ['Murkray','ray',.33,.09,1,'333b36 797c67 d0b99b','......aa...../.....abbaa.../a...abbbbba../abbbbbbbbbbc./.aaabbbbbbaa./....aa..aa.../...a......a..'],
 ['Glappid','glide',.19,.03,1,'344b6e 759cae bde9df','........aaaa...../.....aabbbbbba../a..aabbbbbbbbca./abbbbbbbbbbbbbbca/.aaaabbbbbbbbbaa./......aa..a.....']]},
 {id:'wf-vallis-lake',name:'Coolant Reservoir Lake',location:'Orb Vallis · Venus',family:'venus',shape:'reservoir',seed:2201,look:'Glacier moon',light:[170,229,255],water:[35,111,135],description:'Turquoise coolant below snowy industrial shorelines, radiator frames and a Fortuna-inspired structure.',fish:[
 ['Echowinder','serpentine',.35,.12,3,'3a3530 b77937 f9d084','.........aa../..aa..aabbbba/abbcabbabbbbc/.aa..aa..aaa./.............'],
 ['Kriller','dart',.54,.25,2,'4a3130 c07a3c ffe9a0','.....aa...../.a.abbbba.../abbbbbbbbcaa/.aa.aabbbcca/.....aa.....'],
 ['Sapcaddy','glide',.24,.2,3,'45362b b48247 f9d68f','.....aaa.../a..abbbba../aaabbbbbbc./.aabbbbbba./...aabaa.../.....a.....'],
 ['Longwinder','serpentine',.39,.05,1,'343538 8d989b f5a34d','...........aaa../.....aa...abbba./aaabbbcaabbbbbc./.aa..aaaaaa.aa../................']]},
 {id:'wf-vallis-pond',name:'Vallis Coolant Ponds',location:'Orb Vallis · Venus',family:'venus',shape:'coolant-pond',seed:2202,look:'Glacier moon',light:[200,235,253],water:[32,87,112],description:'Small coolant pond amid snowy rock, giant mushroom silhouettes and obsolete mining equipment.',fish:[
 ['Eye-Eye','pulse',.43,.36,3,'344753 799bad a8f6ff','...aaa.../...aba.../aabbbbcaa/.abbbcba./...aba.../...aaa...'],
 ['Tink','dart',.53,.6,3,'153c4c 31a9bb a6f8ef','..a...a../..ba.aba./aabbbbbca/.aabbbba./...a.a...'],
 ['Brickie','glide',.25,.08,3,'354c68 98b8ce e6a74e','....aa..../.a.abba.../.baabca.a./..abbcaba./..abbcbba./.a.abca.a./.b.aaaa.../....bb....'],
 ['Recaster','pulse',.29,.1,2,'4a2949 ac477d ff9cd1','......a..../.aaabbbb.../abbbbbbbca./.aabbbbbaa./....ab.a.../....ab.a...'],
 ['Tromyzon','ray',.24,.05,1,'402347 9a548d f5d3c1','..aaa..aaa../.abbb.aabba./.a.aabbbaca./aabbbbbbbbca/.aaa...aaaa./...a...a....']]},
 {id:'wf-vallis-caves',name:'Vallis Coolant Caverns',location:'Orb Vallis · Venus',family:'venus',shape:'ice-cave',seed:2203,look:'Glacier moon',light:[107,198,240],water:[24,77,106],description:'Blue rock and industrial conduits arch over dark coolant; inspection lamps punctuate mineral seams.',fish:[
 ['Scrubber','glide',.29,.32,3,'31463a 789645 d7f79d','..a.a.a.a.../.abbbbbbbba./abcbcbcbcbca/.aaaaaaaaaa./..a.a.a.a...'],
 ['Mirewinder','serpentine',.35,.22,3,'274635 83ac39 d7ff8c','.........aa.../..a.a.a.abba../abbbbbbbbbbbca/.aaaaaaaaaa.../..............'],
 ['Charamote','ray',.27,.05,1,'632631 b93d4b ffd8a0','....a..a...../...ab..ba.../a..abbbba.../abbbbbbbbcca/.aaaabbaa.../...a..a..a../..a....a....'],
 ['Synathid','pulse',.21,.05,1,'492d51 a54758 8af7ff','..a.......a../...a.aaa.a.../a..abbbba..a./.aabbbbcbba../...abcbba..../..a.a.a.a..../.a..a.a..a...']]},
 {id:'wf-deimos-surface',name:'Cambion Drift Exocrine',location:'Cambion Drift · Deimos',family:'deimos',shape:'exocrine',seed:3301,look:'Orchid ink',light:[255,147,107],water:[101,44,62],description:'Warm exocrine beneath infested roots, luminous nodules and a distant coiled wyrm silhouette.',fish:[
 ['Kymaeros','pulse',.29,.3,3,'572b39 c66c67 ffe4b9','.....aaa.../....abbbca./.a..abbbba./..aabbbba../a..abbba.../.a..aba..a./..a.a.a.a..'],
 ['Cryptosuctus','serpentine',.45,.4,3,'75484c d9978c ffdac8','..a........./...a....a.../aaabcbcbcbca/.aaabababbaa/....a....a../.....a......'],
 ['Lobotriscid','glide',.36,.25,3,'293d45 577273 8df6c6','a.a....aaa.../.a.a..abbba../..abbbbbbbbca/a.abbbbbbbbba/.a.aaaabaaa../a...a........'],
 ['Ostimyr','serpentine',.42,.13,2,'4e3434 a58b68 ffe6bb','........aaa.../a..a...abcbba./.abbbabbbbbbca/a..aaaabaaa.../.....a...a....'],
 ['Glutinox','ray',.25,.04,2,'543b3f a68c70 9ff4e9','...a.....a.../....a.a.a..../a...abbbba.../.aabbbbbbbcca/..abcbcbba.../...a.a.a..a../..a...a....a.'],
 ['Aquapulmo','pulse',.22,.06,1,'633c56 9b7b99 d6e7bd','.....aa..../...aabbba../..abbbbcca./a..abbbba../.a.abbaa.../..a.aba..a./.a..a..a.../a....a..a..'],
 ['Flagellocanth','surge',.48,.08,1,'282a32 70696c e3a17e','.........aa.../a..a..aabbbba/ababbbbbbbbbc/.aaaabbbbaa../..a..a.a...../a....a..a....']]},
 {id:'wf-deimos-caves',name:'Cambion Drift Deep Caves',location:'Cambion Drift · Deimos',family:'deimos',shape:'infested-cave',seed:3302,look:'Orchid ink',light:[130,214,190],water:[54,35,67],description:'Deep organic grotto with ribs, suspended pods, exposed veins and cool luminous exocrine.',fish:[
 ['Barbisteo','dart',.42,.35,3,'5b3e46 9b9f8e f7a699','a...a....a../.aabbbabbaa./abbbbbbbbcaa/.aa..aaa..a./..a.a...a...'],
 ['Amniophysi','pulse',.23,.3,3,'795046 c88d74 ffc0a6','a.........a/..a.aaa.a../...abbbca../a..abbbba.a/.a..aba..a./...a.a.a.../..a.....a..'],
 ['Vitreospina','serpentine',.38,.1,2,'353d43 989b8e d8e8d8','.........a../a..a..aabbaa/.abbbabbbbbc/a.aababbaaa./...a..a.....'],
 ['Duroid','ray',.27,.11,2,'484434 b9a267 fef2c9','..a....a..../...a..aba.../a..abbbbba../.abbbbbbbbca/..aabbbbaa../...a.a..a.../..a...a.....'],
 ['Chondricord','serpentine',.35,.09,2,'292e33 a29c73 78e9df','..........a../a.a...a..aba./.abbbabbbbbca/a..aaabcbbaa./.....a..a..a./....a....a...'],
 ['Myxostomata','glide',.24,.04,1,'542c34 b07e65 f4e9b8','...........aa.../a..aa...aabbbb../.aabbbabbbbbbbca/abbbbbbbbbbbccca/.aaaabbbbbbaaa../......a..a..a.../.....a....a.....']]},
 {id:'wf-duviri-pools',name:'Duviri Maw Pools',location:'Duviri · floating islands',family:'duviri',shape:'duviri',seed:4401,look:'Nebula ink',light:[235,220,174],water:[65,112,117],description:'Impossible garden pool bordered by pale island fragments and gold-accented arches; inspired by Maw Feeding.',fish:[
 ['Seonn','ray',.34,.22,3,'3c5266 94a9bc f3dfaa','.....aa.../....abba../a..abbbca./abbbbbbbca/.aabbbbaa./....a.a...'],
 ['Xiran','dart',.52,.65,3,'413e59 a27ea0 f8cdae','.....a..../a..abbaa../abbbbbbbca/.aaaabaaa./.....a....'],
 ['Haav','prowl',.33,.08,2,'4e5045 85917b e5ceaa','......aaaa.../a...abbbbbb./abbbbbbbbbca/.aaabbbbbcca/......aa....'],
 ['Namaes','surge',.44,.13,2,'463e62 8886b2 f1c888','aa.........../.ab..aaabbba./abbbbbbbbbcca/.ab..aaaaaa../aa.....a.....'],
 ['Inaak','glide',.19,.06,1,'4f665f a1aa81 f4dc9e','.....aaaaa..../...aabbbbbaa../a.abcbcbcbba../abbbbbbbbbbbca/.a..aaaaaa..a./a............a']]}
];
const ids=[];
function compile(row,b) {
 const [name,motion,speed,schooling,weight,colors,art]=row;
 const id='wf-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
 const rows=art.split('/'),w=Math.max(...rows.map(s=>s.length)),h=rows.length,ox=w>>1,oy=h>>1;
 const sprite=rows.map(s=>s.padEnd(w,'.'));
 const [a,bb,c]=colors.split(' ').map(x=>'#'+x),palette={a,b:bb,c},rgb={a:hex(a),b:hex(bb),c:hex(c)},pixels=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const col=rgb[sprite[y][x]];if(col)pixels.push({x,y,col});}
 if(!pixels.length||crTypes.some(t=>t.id===id))throw Error('Invalid/duplicate species '+id);
 const tips=Array.from({length:8},(_,k)=>{
  const dx=Math.round(Math.cos(k*Math.PI/4)),dy=Math.round(Math.sin(k*Math.PI/4));let best=null,front=-Infinity,side=Infinity;
  for(const p of pixels){const x=p.x-(w-1)/2,y=p.y-(h-1)/2,f=x*dx+y*dy,s=Math.abs(x*dy-y*dx);if(f>front||(f===front&&s<side)){best=p;front=f;side=s;}}return best;
 });
 // Peaceful long-lived exhibition cast; no forced predation or coolant consumption.
 const type={id,name,kind:'swimmer',sprite,palette,rgb,w,h,ox,oy,right:w-1-ox,bottom:h-1-oy,area:w*h,pixels,tips,
  motion,speed,turnRate:motion==='dart'?.20:.12,schooling,currentFollow:b.family==='venus'?.12:.25,
  depth:motion==='prowl'?[.55,.82]:[.34,.77],spawnWeight:0,maxCount:weight===1?3:8,lifespanSec:420,
  drinks:0,drinkPerSec:0,eats:[],fleesFrom:[],diet:new Set(),food:new Set(),threats:new Set(),hunt:null,
  plantEffect:'none',effectRate:0,blurb:name+' — unofficial pixel-art interpretation of '+b.name+'.',habitat:b.id,source:'Warframe-inspired'};
 crTypes.push(type);crEraRoles.set(type,motion==='pulse'?'drift':schooling>.4?'shoal':'other');
 ENV.setSpeciesProfile(id,{energy:'any',aquatic:true,needsLiquid:true,dry:false,temp:[0,1],kind:'swimmer',habitat:b.id});
 ids.push(id);return{id,weight,name};
}
for(const b of batches)b.species=b.fish.map(row=>compile(row,b));
// Native material layers; all geometry is built from cells, not flattened art.
function mat(key,type,rgb,extra={}){ENV.defineSubstance(key,{name:key.replace(/^wf-/,'').replace(/-/g,' '),type,rgb,mix:.96,grain:.12,...extra});return key;}
const paletteRows={
 earth:[[81,119,115],[48,76,69],[84,87,65],[101,94,59],[151,146,110],[173,221,198]],
 venus:[[99,135,160],[66,97,122],[56,77,101],[177,208,221],[100,138,153],[111,240,247]],
 deimos:[[102,45,62],[66,27,46],[75,33,48],[112,49,68],[164,100,93],[246,147,103]],
 duviri:[[133,148,144],[89,111,113],[119,123,104],[146,136,95],[204,192,151],[245,204,112]]
};
const mats=Object.fromEntries(Object.entries(paletteRows).map(([k,p])=>[k,{
 sky:mat('wf-'+k+'-sky',EMPTY,p[0]),far:mat('wf-'+k+'-distance',EMPTY,p[1]),
 rock:mat('wf-'+k+'-rock',ROCK,p[2],{detail:'rock'}),
 soil:mat('wf-'+k+'-sediment',SOIL,p[3],{detail:'strata'}),
 accent:mat('wf-'+k+'-relic',ROCK,p[4],{detail:k==='venus'?'metal':'rock'}),
 glow:mat('wf-'+k+'-glow',ROCK,p[5],{emissive:.55})}]));
const fixture={protect:true,feature:true};
function art(c,b,m){
 const rect=(x,y,x2,y2,k=m.accent)=>c.rect(x,y,x2,y2,ROCK,k,fixture);
 const poly=(p,k=m.accent)=>c.polygon(p,ROCK,k,fixture);
 const oval=(x,y,rx,ry,k=m.accent)=>c.ellipse(x,y,rx,ry,ROCK,k,fixture);
 const arch=(x,y,w,h)=>{
  rect(x-w,y-h*.75,x-w+.012,y);rect(x+w-.012,y-h*.75,x+w,y);
  poly([[x-w,y-h*.75],[x-w*.5,y-h],[x+w*.5,y-h],[x+w,y-h*.75],[x+w-.012,y-h*.63],[x+w*.42,y-h*.86],[x-w*.42,y-h*.86],[x-w+.012,y-h*.63]]);
  rect(x-.009,y-h,x+.009,y-h*.9,m.glow);
 };
 switch(b.shape){
  case 'lake':arch(.10,.36,.07,.22);poly([[.77,.32],[.81,.14],[.83,.11],[.85,.32]],m.accent);break;
  case 'pond':for(const x of [.035,.065,.10,.9,.94,.97]){rect(x,.20,x+.005,.38,m.rock);oval(x+.002,.20,.009,.018,m.accent);}oval(.15,.34,.065,.035,m.rock);oval(.88,.33,.05,.04,m.rock);break;
  case 'coast':poly([[.02,.58],[.04,.14],[.08,.1],[.11,.22],[.12,.58]],m.rock);poly([[.82,.29],[.86,.13],[.91,.16],[.94,.29]],m.rock);break;
  case 'reservoir':rect(.05,.15,.17,.38);rect(.075,.10,.145,.15,m.rock);rect(.08,.19,.14,.205,m.glow);for(const x of [.72,.76,.80,.84,.88])rect(x,.27,x+.018,.41);rect(.70,.255,.92,.27,m.glow);break;
  case 'coolant-pond':for(const x of [.07,.21,.84,.94]){rect(x,.20,x+.009,.39,m.rock);oval(x+.005,.19,.04,.018);}rect(.79,.30,.97,.32);rect(.82,.32,.84,.42);rect(.92,.32,.94,.42);break;
  case 'ice-cave':for(const [x,y] of [[.12,.22],[.3,.20],[.72,.20],[.89,.24]])poly([[x-.026,y-.1],[x+.033,y-.1],[x+.008,y+.14]]);rect(.02,.30,.055,.70);rect(.05,.30,.19,.32);rect(.055,.34,.068,.39,m.glow);rect(.93,.34,.97,.73);rect(.91,.43,.94,.47,m.glow);break;
  case 'exocrine':for(const x of [.025,.12,.88,.98]){poly([[x-.025,.83],[x+.025,.83],[x+.035,.45],[x-.015,.23],[x-.027,.43]]);oval(x,.44,.018,.035,m.glow);}for(let i=0;i<9;i++){const x=.28+i*.054,y=.15+.04*Math.sin(i*.62);oval(x,y,.028,.038,m.rock);oval(x,y-.007,.012,.012);}break;
  case 'infested-cave':for(const [x,h] of [[.08,.23],[.19,.16],[.82,.16],[.94,.23]]){poly([[x-.06,.12],[x+.055,.12],[x+.02,.12+h],[x-.01,.12+h*.8]]);oval(x,.12+h*.7,.017,.029,m.glow);}oval(.06,.68,.04,.065,m.glow);oval(.94,.65,.035,.05,m.glow);break;
  case 'duviri':arch(.12,.38,.085,.28);arch(.87,.37,.07,.25);for(const [x,y] of [[.35,.13],[.58,.18],[.68,.10]]){poly([[x-.06,y],[x+.055,y],[x+.022,y+.075],[x-.02,y+.11]],m.rock);rect(x-.05,y,x+.044,y+.015);}break;
 }
}
const recipes={
 lake:{floor:u=>.88-.11*Math.exp(-u*10)-.09*Math.exp((u-1)*10),roof:0,level:.36,plants:'kelp',cover:.055},
 pond:{floor:u=>.88-.38*Math.pow(Math.abs(u-.5)*2,3),roof:0,level:.39,plants:'lily',cover:.07},
 coast:{floor:u=>.57+.35*Math.min(1,u*1.7),roof:0,level:.30,plants:'reef',cover:.035},
 reservoir:{floor:u=>.90-.20*Math.pow(Math.abs(u-.5)*2,8),roof:0,level:.39,plants:'crystal',cover:.025},
 'coolant-pond':{floor:u=>.88-.25*Math.pow(Math.abs(u-.5)*2,4),roof:0,level:.40,plants:'crystal',cover:.025},
 'ice-cave':{floor:u=>.86+.025*Math.sin(u*13),roof:.17,level:.35,plants:'crystal',cover:.025},
 exocrine:{floor:u=>.89+.035*Math.sin(u*16),roof:0,level:.38,plants:'reef',cover:.06},
 'infested-cave':{floor:u=>.90-.04*Math.sin(u*12),roof:.15,level:.36,plants:'vent',cover:.05},
 duviri:{floor:u=>.88-.18*Math.pow(Math.abs(u-.5)*2,6),roof:0,level:.39,plants:'lily',cover:.05}
};
const plantFor=b=>b.family==='deimos'?'xenocoral':b.family==='venus'?'glassroot':'moon lily';
function build(c,b,water){
 const m=mats[b.family],r=recipes[b.shape],floor=c.curve(r.floor,.013,7);
 c.rect(0,0,1,1,EMPTY,m.sky);
 c.band(c.curve(u=>r.level-.05-.045*Math.sin(u*13),.035,5),()=>r.level,EMPTY,m.far);
 c.below(floor,ROCK,m.rock);c.band(u=>floor(u)-.025,floor,SOIL,m.soil,{only:t=>t===EMPTY||t===ROCK});
 c.rect(0,.98,1,1,ROCK,m.rock,{protect:true});
 if(r.roof)c.above(c.curve(u=>r.roof+.04*Math.cos(u*11),.025,7),ROCK,m.rock,{protect:true});
 art(c,b,m);
 const waterY=c.Y(r.level);
 for(let y=waterY;y<c.H;y++)for(let x=0;x<c.W;x++)if(c.empty(x,y))c.setCell(x,y,WATER,water);
 c.region({id:'sky',name:'Sky / cave headspace',kind:'sky',bbox:[0,0,1,r.level],policy:{aquaticSpawn:false}},{where:(t,x,y)=>y<waterY,bbox:[0,0,1,r.level]});
 const pool=c.region({id:'pool',name:b.name,kind:'open-water',bbox:[0,r.level,1,1],policy:{species:b.species.map(s=>s.id)}},{rect:[0,r.level,1,1]});
 const spots=[.17,.35,.65,.83].map((x,i)=>({x,y:Math.max(r.level+.08,floor(x)-.13),style:r.plants,g:c.genome(plantFor(b)),scale:i%2?.6:1,rounds:2}));
 c.grow(spots,{target:r.cover,max:r.cover+.02});
 // Stage common and rare specimens at disjoint clear footprints. Existing
 // deferred admission checks them again at scene commit. Bounded retries.
 const occupied=[];
 for(const s of b.species){
  const t=crTypes.find(t=>t.id===s.id),count=s.weight===1?1:2;
  for(let n=0;n<count;n++){
   let placed=false;
   for(let attempt=0;attempt<160&&!placed;attempt++){
    const x=c.X(.12+.76*c.rng.float()),lo=r.level+.08,hi=Math.min(.78,floor(x/(c.W-1))-.09);
    if(hi<=lo)continue;
    const y=c.Y(lo+(hi-lo)*c.rng.float());
    if(x-t.ox-1<0||x+t.right+1>=c.W||y-t.oy-1<waterY||y+t.bottom+1>=c.H)continue;
    if(occupied.some(o=>Math.abs(o.x-x)<o.rx+t.ox+3&&Math.abs(o.y-y)<o.ry+t.oy+3))continue;
    let free=true;
    for(let dy=-t.oy-1;dy<=t.bottom+1&&free;dy++)for(let dx=-t.ox-1;dx<=t.right+1;dx++)if(c.get(x+dx,y+dy)!==WATER){free=false;break;}
    if(free){c.critter(x,y,s.id,{region:pool});occupied.push({x,y,rx:Math.max(t.ox,t.right),ry:Math.max(t.oy,t.bottom)});placed=true;}
   }
   if(!placed)c.warn('Insufficient free footprint for '+s.name);
  }
 }
}
for(const b of batches){
 const water=mat(b.id+'-liquid',WATER,b.water,{detail:'none',grain:.025}),r=recipes[b.shape],m=mats[b.family];
 const def=SC.define({id:b.id,version:1,name:'WF · '+b.name,location:b.location,variant:'Unofficial pixel-art facsimile',
  cls:'EXPERIMENTAL',evidence:'engineered',fluid:'water',seed:b.seed,look:b.look,
  description:b.description+' Includes '+b.species.map(s=>s.name).join(', ')+'. Unofficial Warframe-inspired scene; all time-cycle variants shown together.',
  assumptions:[reference],notes:['Original hand-drawn pixel silhouettes; no game art, models or textures.','Showcase combines day/night, weather, bait or Fass/Vome variants; not a fishing simulator.','Coolant and exocrine use Xenocean’s water analogue.'],
  policy:{energy:'any'},substances:{ROCK:m.rock,SOIL:m.soil,WATER:water},
  params:{gravityMode:0,gravSolid:.05,gravWater:.02,currentStrength:.65,currentUpwell:.15,crOn:1,crCap:32,crSpawn:.022,crDrain:.05,crSpeed:.9,crDrink:0,crHunt:0,eraOn:0,fireOn:0,coolantTrickleOn:0,coolantEvapRate:0,coolantTarget:.5,growthMul:.35,waterFX:0,plasmaAmount:.15,pbrAmbient:.52},
  target:{populated:[0,.25],actors:[b.species.length,32]},habitat:{exclude:['sky','bedrock']},
  features:['warframe-inspired',b.family,b.shape],
  spawn:{critters:Object.fromEntries(b.species.map(s=>[s.id,s.weight])),genomes:[plantFor(b)]},
  env:{light:{mode:r.roof?'lamps':'top',dir:[.15,1],color:b.light,gradient:.3,intensity:1},optics:{attenuation:.18,haze:.035,scatter:.12,caustics:.35}},
  build(c){build(c,b,water);}
 });
 if(!def)throw Error('Failed to register '+b.id);
}
ENV.register('warframeHabitats',{batches:batches.map(b=>({id:b.id,name:b.name,species:b.species.map(s=>s.id)})),species:ids.slice()});
