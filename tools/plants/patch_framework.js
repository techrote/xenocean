const fs=require('fs');let s=fs.readFileSync('C:/temp/xenocean.html','utf8');
function rep(a,b){const n=s.split(a).length-1;if(n!==1)throw new Error('expected 1 match, got '+n+' for: '+a.slice(0,70));s=s.replace(a,()=>b);}
// A: registry after genome
rep("{name:'hex succulent',seed:'#9fbd79'}\n];\n",
"{name:'hex succulent',seed:'#9fbd79'}\n];\n"+
"// ---------- programmed plants (space-filling curves, vines, patterns) ----------\n"+
"const PLANT_PROGRAMS=[];\n/*__PLANT_MODULES__*/\n"+
"const PLANT_BASE_GENES=genome.length;\n"+
"PLANT_PROGRAMS.forEach(p=>{p.gid=genome.length;genome.push({name:p.name,seed:p.seed,prog:p});});\n"+
"let plantInst=[],plantCur=null;\n");
// B: growPlant hook
rep("  set(x,y,EMPTY); // Consume the seed (g was captured by the caller) so the recipe can place its root.\n",
"  set(x,y,EMPTY); // Consume the seed (g was captured by the caller) so the recipe can place its root.\n  if(genome[g]&&genome[g].prog){plantSpawn(x,y,g);score+=10;if(Math.random()<.3)toast(genome[g].name+' has compiled into the biome.');return;}\n");
// C: framework functions before physics section
rep("// ---------- physics ----------\n",
`// ---------- programmed plant runtime ----------
const plantA={
  get W(){return W;},get H(){return H;},
  mats:{STEM,FROND,VINE,TENDRIL,REED,CORAL,CRYSTAL,THORN,GLOW,PETAL,LILY,POD,BLOOM,CACTUS,FUNGUS},
  empty:(x,y)=>empty(Math.round(x),Math.round(y)),
  at:(x,y)=>{x=Math.round(x);y=Math.round(y);return inb(x,y)?world[ix(x,y)]:ROCK;},
  put:(x,y,t)=>{
    const c=plantCur;if(!c||c.cells>=c.max)return false;
    x=Math.round(x);y=Math.round(y);
    if(!inb(x,y)||world[ix(x,y)]!==EMPTY)return false;
    set(x,y,t,c.g);c.cells++;c.idle=0;return true;
  },
  rand:n=>rand(n)
};
function plantSpawn(x,y,g){
  const prog=genome[g].prog;
  if(plantInst.length>=48)plantInst.shift();
  const p={x,y,g,prog,s:{},cells:0,max:prog.maxCells||400,every:Math.max(1,prog.every||6),acc:0,idle:0,age:0};
  plantCur=p;
  try{if(prog.init)prog.init(p,plantA);}catch(e){return;}
  plantInst.push(p);
}
function plantTick(){
  for(let k=plantInst.length-1;k>=0;k--){
    const p=plantInst[k];
    p.acc+=P.growthMul;
    let alive=true,guard=0;
    while(alive&&p.acc>=p.every&&guard++<3){
      p.acc-=p.every;p.age+=p.every;plantCur=p;p.idle++;
      try{alive=p.prog.step(p,plantA)!==false;}catch(e){alive=false;}
      if(p.cells>=p.max||p.idle>60)alive=false;
    }
    if(!alive){plantInst[k]=plantInst[plantInst.length-1];plantInst.pop();}
  }
  plantCur=null;
}

// ---------- physics ----------
`);
// D: reset
rep("  crReset();\n  burnReset();\n","  crReset();\n  burnReset();\n  plantInst.length=0;\n");
// E: generic growth guard + F: triangle removal
rep("    else if(t===STEM||t===REED||t===CACTUS||t===FUNGUS||t===CRYSTAL){\n",
"    else if(gene[i]>=PLANT_BASE_GENES&&crPlants.has(t)){/* programmed plant cell: grows only via its program */}\n    else if(t===STEM||t===REED||t===CACTUS||t===FUNGUS||t===CRYSTAL){\n");
rep("      if(age[i]>45&&Math.random()<pr(P.emitRate*P.growthMul)){const d=Math.random()<.5?-1:1;if(empty(x+d,y-1))set(x+d,y-1,t===FUNGUS?POD:FROND,gene[i]);}\n",
"      if(t===FUNGUS&&age[i]>45&&Math.random()<pr(P.emitRate*P.growthMul)){const d=Math.random()<.5?-1:1;if(empty(x+d,y-1))set(x+d,y-1,POD,gene[i]);}\n");
rep("      if(age[i]>65&&Math.random()<pr(P.vineRate*P.growthMul)){const d=Math.random()<.5?-1:1;if(empty(x+d,y-1))set(x+d,y-1,t,gene[i]);}\n",
"      // Tip-only growth: a cell with a same-kind cell above it rarely branches, so vines wander instead of fanning into a cone.\n      if(age[i]>65&&Math.random()<pr(P.vineRate*P.growthMul)){\n        const tip=world[ix(x-1,y-1)]!==t&&world[ix(x,y-1)]!==t&&world[ix(x+1,y-1)]!==t;\n        if(tip||Math.random()<.03){const d=Math.random()<.5?-1:1;if(empty(x+d,y-1))set(x+d,y-1,t,gene[i]);}\n      }\n");
fs.writeFileSync('C:/temp/xenocean.html',s);console.log('patched');
