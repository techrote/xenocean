// Regression for the owner-reported upper-waterline growth/settlement defect.
// Uses real native ticks and cell layers; no renderer masking or cleanup.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const engine=arg('--engine','chromium'),html=path.resolve(arg('--html','xenocean-v6.html')),out=arg('--out','ci-evidence/surface.json');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch();
const receipt={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),rows:[],errors:[]};
const probe=({scene='living-kelp-cathedral',grid=[192,120],mode='settle'})=>{
  const X=XO,E=X.ENV,T=X.T;
  let s=6201201;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
  const loaded=E.modules.scenes.load(scene,{seed:6201201,locks:'override',silent:true,override:{autoFit:0,gridW:grid[0],gridH:grid[1],pbrOn:0}});
  if(!loaded.ok)throw Error('scene load failed: '+loaded.error);
  const W=X.W,H=X.H,x=W>>1,y=Math.max(4,Math.ceil(H*.075)-1),at=(xx,yy)=>xx+yy*W;
  function advance(n){X.paused=false;for(let k=0;k<n;k++)X.step();X.paused=true;}
  function put(xx,yy,t,prot=0,g=0){const i=at(xx,yy);X.world[i]=t;X.envProt[i]=prot;X.envSub[i]=0;X.gene[i]=g;X.wet[i]=0;X.sun[i]=0;X.vx[i]=X.vy[i]=0;X.age[i]=0;return i;}
  const plant=t=>t>=T.STEM&&t!==T.ROCK;
  const head=()=>{let plants=0,seeds=0,water=0;for(let i=0;i<W*Math.ceil(H*.075);i++){const t=X.world[i];plants+=+plant(t);seeds+=+(t===T.SEED);water+=+(t===T.WATER);}return {plants,seeds,water};};
  if(mode==='natural'){
    const start=head(),initialFlora=E.modules.livingFlora.snapshot().growth,samples=[];
    for(let k=0;k<3;k++){advance(1800);samples.push({tick:E.tick,...head(),flora:E.modules.livingFlora.snapshot().growth,actors:X.crActors.length});}
    X.render();return {mode,scene,grid:[W,H],start,samples,initialFlora};
  }
  Object.assign(X.P,{crOn:0,currentsOn:0,coolantMoveChance:0,gravWater:0,gravSolid:.115,compileAge:10000,compileAgeRand:1,growthMul:0});
  E.modules.livingFlora.setOption('enabled',false);
  const bottom=y+15;
  for(let yy=y-2;yy<=bottom;yy++){
    put(x-1,yy,T.ROCK,1);put(x+1,yy,T.ROCK,1);
    put(x,yy,yy===bottom?T.ROCK:yy>y?T.WATER:T.EMPTY,yy===bottom?1:0);
  }
  const i=put(x,y,T.SEED);X.gene[i]=0;X.wet[i]=100;X.age[i]=100;
  const col=()=>Array.from({length:bottom-y+3},(_,k)=>X.world[at(x,y-2+k)]);
  const before=col();
  if(mode==='protected'){X.envProt[at(x,y+1)]=1;X.P.compileAge=0;}
  advance(60);
  const after=col(),seedAt=after.indexOf(T.SEED)<0?null:after.indexOf(T.SEED)+y-2;
  const row={mode,scene,grid:[W,H],startY:y,bottom,seedAt,before,after,waterBefore:before.filter(t=>t===T.WATER).length,waterAfter:after.filter(t=>t===T.WATER).length,plantsInColumn:after.filter(plant).length,protectedWater:mode==='protected'&&X.envProt[at(x,y+1)]===1&&X.world[at(x,y+1)]===T.WATER};
  if(mode==='settle'){
    X.P.compileAge=0;X.P.growthMul=1;advance(3);row.rootType=X.world[at(x,bottom-1)];row.rooted=plant(row.rootType);row.seedStillInColumn=col().includes(T.SEED);
  }
  return row;
};
try{
  const cases=[{mode:'settle'},{mode:'protected'},{mode:'settle',grid:[384,240]},{mode:'protected',grid:[384,240]},{mode:'settle',scene:'aquatic-critter-cove'},{mode:'natural'}];
  for(const spec of cases){
    const page=await browser.newPage({viewport:{width:1024,height:768}});
    page.on('pageerror',e=>receipt.errors.push(String(e)));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;Object.defineProperty(performance,'now',{value:()=>100000});});
    try{
      await page.goto(pathToFileURL(html).href);await page.waitForFunction(()=>globalThis.XO?.N>0);
      const row=await page.evaluate(probe,spec);receipt.rows.push(row);
      if(row.mode==='natural'){
        assert.ok(row.samples.every(r=>r.plants<=row.start.plants),'headspace accumulated new vegetation at fixed owner-regression seed');
        assert.ok(row.samples.at(-1).flora>row.initialFlora,'native underwater growth must continue');
        assert.ok(row.samples.at(-1).actors>0);
      }else{
        assert.equal(row.waterAfter,row.waterBefore,'settlement must conserve water');
        assert.equal(row.plantsInColumn,0,'no unrooted compilation during settling');
        if(row.mode==='protected'){assert.equal(row.seedAt,row.startY);assert.equal(row.protectedWater,true);}
        else if(spec.scene==='aquatic-critter-cove'){assert.equal(row.seedAt,row.startY,'historical tank semantics preserved');assert.equal(row.rooted,false);}
        else{assert.equal(row.seedAt,row.bottom-1,'seed reaches real substrate');assert.equal(row.rooted,true,'germination still works on real mineral support');}
      }
      console.log('PASS '+JSON.stringify(row));
    }finally{await page.close();}
  }
  assert.deepEqual(receipt.errors,[]);receipt.pass=true;
}catch(e){receipt.pass=false;receipt.failure=e.stack||String(e);throw e;}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(receipt,null,2)+'\n');await browser.close();}
