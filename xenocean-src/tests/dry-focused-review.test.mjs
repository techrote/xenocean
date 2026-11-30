// Focused isolated regression against actual function bodies; not a browser simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../env/'+f,import.meta.url),'utf8');
const s=read('dry.js'),start=s.indexOf('// self-rescue:'),end=s.indexOf('// low-g fall',start);
const r=new Function(`const world=[1],DP={digRate:1},st={stats:{rescues:0}},inb=(x,y)=>x===0&&y===0,ix=()=>0,isSolid=v=>v===1,costOf=()=>.24,findPose=()=>null,excavateCell=i=>{world[i]=0;return 1};function rescue(c){const d=c.dr;`+s.slice(start,end)+`}
const c={s:{ox:0,oy:0,w:1,h:1,area:1},x:0,y:0,dr:{cap:2,power:1,work:0,inv:[],rescueCount:0}};const trace=[];for(let t=0;t<5;t++){rescue(c);trace.push({work:c.dr.work,solid:world[0],carried:c.dr.inv.length});}return {trace,rescues:st.stats.rescues,active:c.dr.rescue,rescueCount:c.dr.rescueCount};`)();
assert.ok(r.trace[0].work>0&&r.trace[2].work>r.trace[0].work);assert.ok(r.trace[3].solid===0&&r.trace[3].carried===1);assert.ok(r.rescues===1&&!r.active&&r.rescueCount===0);console.log(r);
