// Focused isolated regression against actual function bodies; not a browser simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../env/'+f,import.meta.url),'utf8');
const s=read('fluids.js');const extract=n=>s.match(new RegExp('function '+n+'\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}'))[0];
const f=new Function(`const W=4,H=4,CS=4,fw=1,fh=1,envProt=new Uint8Array(16),envRegion=Uint8Array.from({length:16},(_,i)=>i%4<2?1:2),regionDom=[0,1,0],world=new Uint8Array(16).fill(3),WATER=3,G={on:true},D=[null,{closed:true,lg:{refused:0}}],memberDom=i=>regionDom[envRegion[i]];
`+['mixedDomains','permitsSwap','perturb','setPath'].map(extract).join('\n')+`
return {mixed:[...mixedDomains([2])].sort(),local:permitsSwap(0,1),cross:permitsSwap(0,2),refused:D[1].lg.refused,zero:perturb(0,0,0),nan:perturb(NaN,0,5),bad:(()=>{try{setPath({}, {pts:[{dur:0,T:.3}]});return false}catch(e){return true}})(),zone:(()=>{try{setPath({}, {pts:[{dur:1,T:.3}]},{zone:{cx:0,cy:0,r:0}});return false}catch(e){return true}})()};`)();
assert.deepEqual(f.mixed,[-1,1]);assert.ok(f.local&&!f.cross&&f.refused===1);assert.ok(f.zero===0&&f.nan===0);assert.ok(f.bad&&f.zone);console.log(f);
