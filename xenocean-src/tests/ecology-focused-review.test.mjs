// Isolated regression of actual function bodies; not a full browser simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../env/'+f,import.meta.url),'utf8');
const eco=read('ecology.js'),eras=read('eras.js'),core=read('env-core.js');
const randCore=core.slice(core.indexOf('E.hashSeed ='),core.indexOf('// ---------- substances'));
const dry=eco.slice(eco.indexOf('eco.dryCompile ='),eco.indexOf('let compileCursor'));
const p=eras.match(/function pickRegion\(kind, opts\) \{[\s\S]*?\n\}/)[0];
const r=new Function('const E={};'+randCore+`
const ENV=Object.assign(E,{seed:42,tick:13,regions:[{kind:'plain',cells:100},{kind:'vent',cells:100},{kind:'vent',cells:100},{kind:'plain',cells:100}]});const W=100,genomeProf=[{dry:true},{dry:false}],gene=new Uint8Array(1000),eco={sample:()=>1},cfg={minCells:4};let nextId=1;`+dry+p+`
const samples=()=>Array.from({length:1000},(_,i)=>eco.dryCompile(i));const first=samples(),second=samples();ENV.seed=43;const third=samples();gene[0]=1;const a=pickRegion({id:'test',prefer:['vent']},{}),b=pickRegion({id:'test',prefer:['vent']},{});return {repeat:JSON.stringify(first)===JSON.stringify(second),changed:JSON.stringify(first)!==JSON.stringify(third),count:first.filter(Boolean).length,wet:eco.dryCompile(0),order:a,repeatOrder:JSON.stringify(a)===JSON.stringify(b)};`)();
assert.ok(r.repeat&&r.changed);assert.ok(r.count>=240&&r.count<=460);assert.ok(!r.wet);assert.ok(r.repeatOrder&&r.order.slice(0,2).every(i=>i===1||i===2));console.log(r);
