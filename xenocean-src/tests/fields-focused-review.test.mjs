// Focused isolated regression against actual function bodies; not a browser simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../env/'+f,import.meta.url),'utf8');
const s=read('fields.js');const code=s.slice(s.indexOf('function tickFields()'),s.indexOf('// ---------- physical flow',s.indexOf('function tickFields()')));
const result=new Function(code+`
const F={active:true,fw:20,fh:20,workCap:100,intervals:{field:2,light:3,flow:4},stats:{jobs:0,work:0}};
const ENV={tick:0};let job=null,jobIdx=0,lastTick={},actual=0;const completed={field:0,light:0,flow:0};
const scanTick=()=>{},jobList=()=>['temp','light','flow'];
function* rows(k,cost){for(let i=0;i<12;i++){yield cost;actual+=cost;}completed[k]++;}
const fieldJob=()=>rows('field',23),lightJob=()=>rows('light',37),flowJob=()=>rows('flow',49);
let max=0,consistent=true;for(let t=1;t<=100;t++){ENV.tick=t;actual=0;tickFields();max=Math.max(max,actual);consistent&&=actual===F.stats.work&&actual<=F.workCap;}
return {completed,max,consistent};`)();
assert.ok(result.consistent&&result.max<=100);assert.ok(Object.values(result.completed).every(x=>x>0));console.log(result);
