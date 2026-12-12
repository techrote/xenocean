// LIVING WORLDS — original native species. These are ordinary crTypes; the
// existing movement, contact, placement, population and rendering paths remain
// authoritative. The collision ink is compiled once and never animated.
const originals = [
  {
    id:'ribbonray', name:'Ribbonray', kind:'swimmer', motion:'ray',
    sprite:[
      '........b.........',
      '.......bab........',
      '......bdab........',
      'bb...bdddab.......',
      'aabbbbaadaabbbb...',
      '.aaeddaadcaaaacbb.',
      'aabbbbeaeaabbbb...',
      'bb...beeeab.......',
      '......beab........',
      '.......bab........',
      '........b.........'
    ],
    palette:{a:'#5cb4be',b:'#d0ecd6',c:'#26374f',d:'#86c7bb',e:'#4d8c9c'},
    speed:.24, turnRate:.10, spawnWeight:0, maxCount:12, lifespanSec:2600,
    schooling:.65, currentFollow:.50, depth:[.20,.78], eats:['PETAL'],
    fleesFrom:['glitchgator','coilviper'], plantEffect:'none', effectRate:0,
    blurb:'Broad luminous fins fold around the current; loose groups reform after obstacles.',
    livingProfile:{role:'school',family:'pelagic',social:.75,flow:.65,forage:'nutrient',wake:'fin',impulse:.32,sediment:'none',shelter:.22,curiosity:.35,rest:.24,depth:[.22,.74],period:7}
  },
  {
    id:'lanternbell', name:'Lanternbell', kind:'drifter', motion:'pulse',
    sprite:[
      '....bbb....',
      '..bbdadbb..',
      '.baddddaab.',
      'baabdaaabab',
      'beaacacaaeb',
      '.bbbeeebbb.',
      '..b.b.b.b..',
      '..a.a.a.a..',
      '.a..a.a..a.',
      '.b...b...b.',
      '..a..a..a..',
      '..b.....b..'
    ],
    palette:{a:'#a98bdc',b:'#e1caed',c:'#3a4563',d:'#c5acd9',e:'#826ba8'},
    speed:.11, turnRate:.055, spawnWeight:0, maxCount:12, lifespanSec:2800,
    schooling:.08, currentFollow:.84, depth:[.28,.88], eats:['SEED'],
    fleesFrom:['glitchgator'], plantEffect:'none', effectRate:0,
    blurb:'A gentle pulsing filter feeder that gathers at transported nutrient patches.',
    livingProfile:{role:'filter',family:'lantern',social:.12,flow:.9,forage:'nutrient',wake:'pulse',impulse:.25,sediment:'none',shelter:.3,curiosity:.1,rest:.4,depth:[.26,.84],period:9}
  },
  {
    id:'siltcomb', name:'Siltcomb', kind:'crawler', motion:'starstep',
    sprite:[
      '....bbb......',
      '..bbdadbbbb..',
      '.bdabdabaacb.',
      'beabeabeacabb',
      '.beaeaeaeab..',
      'b.a.a.a.a.a.b',
      '.b.b.b.b.b.b.'
    ],
    palette:{a:'#a77d96',b:'#e2c398',c:'#303b53',d:'#c499a4',e:'#846879'},
    speed:.072, turnRate:.085, spawnWeight:0, maxCount:12, lifespanSec:3000,
    schooling:0, currentFollow:.015, depth:[.72,1], eats:['SEED'],
    fleesFrom:[], plantEffect:'none', effectRate:0,
    blurb:'A many-legged detritivore whose mouth comb exchanges loose silt with nearby water.',
    livingProfile:{role:'scavenger',family:'benthos',social:.05,flow:0,forage:'detritus',wake:'stir',impulse:.16,sediment:'sift',territory:.18,shelter:.3,curiosity:.12,rest:.35,depth:[.78,.98],period:6}
  },
  {
    id:'currentmender', name:'Currentmender', kind:'swimmer', motion:'finglide',
    sprite:[
      '..b.......b....',
      '.bab.....bab...',
      '..ab.bbb.ba....',
      'bbbbdadadabbb..',
      'baabcabacaaacb.',
      'bbbbeaeaebbbb..',
      '..ab.bbb.ba....',
      '.bab.....bab...',
      '..b.......b....'
    ],
    palette:{a:'#6fa9a7',b:'#e7bb72',c:'#28374a',d:'#a4c8b5',e:'#4c7f87'},
    speed:.16, turnRate:.10, spawnWeight:0, maxCount:10, lifespanSec:3600,
    schooling:.18, currentFollow:.18, depth:[.20,.86], eats:[],
    fleesFrom:[], plantEffect:'none', effectRate:0,
    blurb:'An articulated synthetic organism that holds against flow while pumping its surroundings.',
    livingProfile:{role:'engineer',family:'synthetic',social:.16,flow:-.35,forage:'chem',wake:'pump',impulse:.42,sediment:'none',territory:.32,shelter:.1,curiosity:.45,rest:.2,depth:[.20,.84],period:8}
  }
];


/* Duncan exhibit: authored native sprites. They use the same actor engine as
 * the Living Worlds species, but are adapted to the open coolant/plasma
 * display rather than requiring a completely liquid-filled tank. */
const exhibitSpecies=[
 {
  id:'duncan_cuttlefish',name:'Pearl cuttlefish',kind:'swimmer',motion:'cuttlehover',coolantDisplay:true,
  sprite:[
   '.........bbbbbbbbbb',
   '.....bbbbdddddddddbbb',
   '...bbdaadaadaadaadaaabb',
   '..bdaeaadaadaadeadaaaab',
   '.bdaaadaaeadaadaaaaabbb..b',
   'bdaaadaadaadeadaaaabdcab.bbb',
   'baeaadaadaadaadaaaabccaaaaabb',
   'bdaaadaadeadaadaaabdaacaaaaab',
   '.bdaadaadaadaadaaaabaaaa.bbb',
   '..bdaaedaadaadaaaabb.ab..ab',
   '...bbdaadaadaaddbb...a.b...b',
   '.....bbdddddbbbb......b..b',
   '.........bbbbbb'
  ],palette:{a:'#c99d75',b:'#f2dbc0',c:'#252838',d:'#f1c59e',e:'#785c63'},
  speed:.17,turnRate:.075,spawnWeight:0,maxCount:1,lifespanSec:86400,
  schooling:0,currentFollow:.035,depth:[.25,.70],eats:[],fleesFrom:[],plantEffect:'none',effectRate:0,
  blurb:'A pearl-and-copper mantle, gently rippling fins and long periods of hovering in the open nave.',
  livingProfile:{role:'shelter',family:'cephalopod',social:.03,flow:.05,forage:'none',wake:'fin',impulse:.12,territory:.64,shelter:.12,curiosity:.68,rest:.52,depth:[.23,.70],period:22}
 },{
  id:'duncan_coralshrimp',name:'Candy-striped shrimp',kind:'swimmer',motion:'shrimpjet',coolantDisplay:true,
  sprite:[
   '........................fffffff',
   '......................ff.......',
   '....................ff.........',
   '...................f.bbbbbb....',
   '.............bbbdddbb.bb...bb..',
   '.e.......bdddbbbddicdb.......bb',
   '.dee..ebbbbaabbbddccdge........',
   'eeddeddbbbbaabbbddddde.........',
   '.ededaabbbbaabbaabdae..........',
   '..edeeeabbbabbaeffff...........',
   '..ddeeffeeaaaaff.bh.ffff.......',
   '.ddeee..ffffffe...hbb..........',
   '.eeee.....hfh..fff.hhhh........',
   '............fff................'
  ],palette:{"a":"#cb3d2b","b":"#ffead0","c":"#101a25","d":"#ff8756","e":"#76222c","f":"#e9b4a4","g":"#f9b964","h":"#65434b","i":"#fffcdf"},
  speed:0.62,turnRate:0.55,spawnWeight:0,maxCount:4,lifespanSec:86400,
  schooling:0,currentFollow:0.02,depth:[0.43,0.88],eats:[],fleesFrom:[],plantEffect:'none',effectRate:0,
  blurb:'Restless striped shrimp with long antennae, rapid tail flicks and explosive evasive darts.',
  livingProfile:{"role":"scavenger","family":"shrimp","social":0.12,"flow":0.02,"forage":"none","wake":"jet","impulse":0.1,"sediment":"none","territory":0.18,"shelter":0.15,"curiosity":0.9,"rest":0.25,"depth":[0.43,0.88],"period":8}
 },{
  id:'duncan_crayfish',name:'Grumpy copper crayfish',kind:'crawler',motion:'craystep',coolantDisplay:true,
  sprite:[
   '....................................fffffb.....',
   '.................................fff......ffff.',
   '................................f....eeeee.....',
   '..............................ff.eeedddddeee...',
   '.......................a.....f..eeddaaaaeeeff..',
   '...................aggggdaa.f.ffeaaaaeeeee...ff',
   '..................aaddddggee.f.eaaeeeaaaeee....',
   '..............eeeeadddaaadcceeeaaa...eeeeaee...',
   '.e.......eeeeeedeaaaaaaaacciccaaa..eeeee..e....',
   '.dee...eeeaededaeaaaaadaaaccceaa.eeadddgeee....',
   'eedaaeaaededaedaaeaaaaaadaaaeeeeeaddddddddaee..',
   'eeadaeaedaedaaeaaeaaaaaaaeeeeddaaaaadaeeeeeee..',
   '.eeadeaedaaeaaeaaaeeeeeeeeaddaaddaaaace....e...',
   '..adaeeeeeaeaaaaaaaeeeeeeeeaaaaaeeeaaaaeeeagae.',
   '.edaeee.eeeeeeaaaaaaeeeeeeeeeaee...eaadaaadde..',
   '.deeee......edeeeeeeeeeeeee.e.......eeedddeee..',
   'e...........ed.ed.ed.ed.ed..............e......',
   '............ed.ed.ed.ed.ed.....................',
   '.............dd.dd.dd.dd.dd....................',
   '..............e..e..e..e..e....................'
  ],palette:{"a":"#cb3d2b","b":"#ffead0","c":"#101a25","d":"#ff8756","e":"#76222c","f":"#e9b4a4","g":"#f9b964","h":"#65434b","i":"#fffcdf"},
  speed:0.12,turnRate:0.08,spawnWeight:0,maxCount:1,lifespanSec:86400,
  schooling:0,currentFollow:0,depth:[0.71,1],eats:[],fleesFrom:[],plantEffect:'none',effectRate:0,
  blurb:'Heavy segmented shell, angry eyes and two articulated pincers. Threatens shrimp but cannot catch them.',
  livingProfile:{"role":"scavenger","family":"crayfish","social":0,"flow":0,"forage":"none","wake":"none","impulse":0,"sediment":"none","territory":0.2,"shelter":0.15,"curiosity":0.7,"rest":0.3,"depth":[0.72,0.98],"period":14}
 },{
  id:'duncan_silverfin',name:'Silver-blue shoaler',kind:'swimmer',motion:'tailwag',coolantDisplay:true,
  sprite:[
   'b....bbb',
   'ab.bbdddbb',
   'bbaadddacbb',
   'abaeeaaadbb',
   'b....bbb'
  ],palette:{a:'#6c9bc7',b:'#cfeaf5',c:'#243755',d:'#f0f6ff',e:'#436b99'},
  speed:.28,turnRate:.13,spawnWeight:0,maxCount:7,lifespanSec:86400,
  schooling:.9,currentFollow:.045,depth:[.20,.62],eats:[],fleesFrom:[],plantEffect:'none',effectRate:0,
  blurb:'A bright silver flank, deep blue shadow and a compact, coordinated shoal.',
  livingProfile:{role:'school',family:'silverfin',social:1.25,flow:.04,forage:'none',wake:'tail',impulse:.055,territory:0,shelter:.08,curiosity:.43,rest:.18,depth:[.19,.60],period:10}
 }
];
for(const s of exhibitSpecies){
 const width=Math.max(...s.sprite.map(row=>row.length));s.sprite=s.sprite.map(row=>row.padEnd(width,'.'));
}

function compile(s) {
  const h=s.sprite.length,w=s.sprite[0].length,ox=w>>1,oy=h>>1;
  if(!s.sprite.every(row=>row.length===w))throw new Error('Nonrectangular living sprite: '+s.id);
  const rgb=Object.fromEntries(Object.entries(s.palette).map(([key,value])=>[key,hex(value)]));
  const pixels=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const col=rgb[s.sprite[y][x]];if(!col)continue;
    const rim=col===rgb.b&&(y===0||y===h-1||x===0||x===w-1||s.sprite[y-1]?.[x]==='.'||s.sprite[y+1]?.[x]==='.'||s.sprite[y][x-1]==='.'||s.sprite[y][x+1]==='.');
    pixels.push(rim?{x,y,col,reefRim:true}:{x,y,col});
  }
  const tips=Array.from({length:8},(_,k)=>{
    const dx=Math.round(Math.cos(k*Math.PI/4)),dy=Math.round(Math.sin(k*Math.PI/4));
    let best=null,front=-Infinity,side=Infinity;
    for(const p of pixels){const x=p.x-(w-1)/2,y=p.y-(h-1)/2,f=x*dx+y*dy,b=Math.abs(x*dy-y*dx);if(f>front||(f===front&&b<side)){best=p;front=f;side=b;}}
    return best;
  });
  const food=new Set(s.eats.filter(k=>Object.prototype.hasOwnProperty.call(crMaterials,k)).map(k=>crMaterials[k]));
  return {...s,livingCritter:true,rgb,w,h,ox,oy,right:w-1-ox,bottom:h-1-oy,area:w*h,pixels,tips,
    maxCount:s.coolantDisplay?s.maxCount:Math.max(1,Math.round(s.maxCount*CR_ABUNDANCE)),drinkPerSec:0,
    reefRoutine:null,reefModes:null,hunt:null,diet:new Set(s.eats),food,threats:new Set(s.fleesFrom)};
}
for(const species of [...originals,...exhibitSpecies]){
  if(crTypes.some(t=>t.id===species.id))continue;
  const t=compile(species);crTypes.push(t);
  crEraRoles.set(t,t.kind==='crawler'?'graze':t.kind==='drifter'?'drift':t.schooling>.4?'shoal':'other');
  ENV.setSpeciesProfile(t.id,{aquatic:true,needsLiquid:!t.coolantDisplay,dry:false,energy:t.id==='currentmender'?'chem':'any',temp:[.08,.9],kind:t.kind,substrate:t.kind==='crawler'?'surface':null,habitat:t.kind==='crawler'?'surface':'water'});
}
ENV.register('livingSpecies',{ids:originals.map(s=>s.id),list:()=>originals.map(s=>({id:s.id,name:s.name,kind:s.kind,role:s.livingProfile.role,description:s.blurb}))});

ENV.register('duncanSpecies',{ids:exhibitSpecies.map(s=>s.id),list:()=>exhibitSpecies.map(s=>({id:s.id,name:s.name,description:s.blurb}))});
