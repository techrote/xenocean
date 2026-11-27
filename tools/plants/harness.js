// Usage: node harness.js <module.js> [programIndex] [seedX]
// Module sets global PLANT_PROGRAMS entries. Prints ASCII render + stats.
const fs=require('fs');
const W=120,H=70,floorTop=60;
const MATS={EMPTY:0,SOIL:1,SAND:2,WATER:3,SEED:4,STEM:5,FROND:6,BLOOM:7,ROCK:8,VINE:9,GLOW:10,FUNGUS:11,CACTUS:12,REED:13,CRYSTAL:14,PETAL:15,POD:16,CORAL:17,TENDRIL:18,LILY:19,THORN:20};
const CH='.#s~*|FBRVGfCrcPpoCTLT';
global.PLANT_PROGRAMS=[];
require(require('path').resolve(process.argv[2]));
const world=new Uint8Array(W*H);
for(let y=floorTop;y<H;y++)for(let x=0;x<W;x++)world[y*W+x]=1;
const inb=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const a={W,H,mats:MATS,
  empty:(x,y)=>inb(x,y)&&world[y*W+x]===0,
  at:(x,y)=>inb(x,y)?world[y*W+x]:8,
  put(x,y,t){x=Math.round(x);y=Math.round(y);if(inb(x,y)&&world[y*W+x]===0){world[y*W+x]=t;return true;}return false;},
  rand:n=>Math.floor(Math.random()*n)};
const which=+(process.argv[3]||0), sx=+(process.argv[4]||60);
const out=[];
for(const prog of PLANT_PROGRAMS.slice(which===-1?0:which, which===-1?undefined:which+1)){
  world.fill(0);for(let y=floorTop;y<H;y++)for(let x=0;x<W;x++)world[y*W+x]=1;
  const p={x:sx,y:floorTop-1,g:12,age:0,cells:0,s:{}};
  const put0=a.put;let cnt=0;
  a.put=(x,y,t)=>{const r=put0(x,y,t);if(r){cnt++;p.cells=cnt;}return r;};
  prog.init&&prog.init(p,a);
  let steps=0,alive=true;const max=prog.maxCells||400;
  while(alive&&steps<3000&&cnt<max){p.age+=prog.every||6;alive=prog.step(p,a)!==false;steps++;}
  let minx=W,maxx=0,miny=H,maxy=0;
  for(let y=0;y<floorTop;y++)for(let x=0;x<W;x++)if(world[y*W+x]){minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);}
  console.log('== '+prog.name+' steps='+steps+' cells='+cnt+' bbox x'+minx+'-'+maxx+' y'+miny+'-'+maxy+' (w'+(maxx-minx+1)+' h'+(maxy-miny+1)+') finished='+!alive);
  const y0=Math.max(0,miny-1);
  for(let y=y0;y<=floorTop;y++){let s='';for(let x=Math.max(0,minx-2);x<=Math.min(W-1,maxx+2);x++)s+=world[y*W+x]?CH[world[y*W+x]]:' ';console.log(s);}
  a.put=put0;
}
