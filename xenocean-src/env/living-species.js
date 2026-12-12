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
    maxCount:Math.max(1,Math.round(s.maxCount*CR_ABUNDANCE)),drinkPerSec:0,
    reefRoutine:null,reefModes:null,hunt:null,diet:new Set(s.eats),food,threats:new Set(s.fleesFrom)};
}
for(const species of originals){
  if(crTypes.some(t=>t.id===species.id))continue;
  const t=compile(species);crTypes.push(t);
  crEraRoles.set(t,t.kind==='crawler'?'graze':t.kind==='drifter'?'drift':t.schooling>.4?'shoal':'other');
  ENV.setSpeciesProfile(t.id,{aquatic:true,needsLiquid:true,dry:false,energy:t.id==='currentmender'?'chem':'any',temp:[.08,.9],kind:t.kind,substrate:t.kind==='crawler'?'surface':null,habitat:t.kind==='crawler'?'surface':'water'});
}
ENV.register('livingSpecies',{ids:originals.map(s=>s.id),list:()=>originals.map(s=>({id:s.id,name:s.name,kind:s.kind,role:s.livingProfile.role,description:s.blurb}))});
