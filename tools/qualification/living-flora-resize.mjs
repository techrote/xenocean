// Actual browser witness for paid native tissue during grid remapping.
// Deliberate fixture interventions are recorded separately from simulation.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-flora-resize.json')),engine=arg('--engine','chromium');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.XO_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),engine,version:browser.version(),method:'Fresh deterministic runtime; two same-genome colonies grow using the real native programmed-plant writer. Native applyValues performs all remaps. Explicit post-crop wet refill tests whether a removed root can resurrect at its old coordinate. The refill is recorded as external fixture input, never claimed as conserved simulation water.',rows:[],errors:[]};
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});let seed=520411;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};try{localStorage.clear();}catch{}});
  await page.goto(pathToFileURL(html).href+'?scene=factory');
  const result=await page.evaluate(()=>{
    const X=XO,E=X.ENV,F=E.modules.fields,L=E.modules.livingFlora,T=X.T;
    E.modules.scenes.define({id:'living-flora-remap-fixture',version:1,name:'Native aquatic remap fixture',cls:'EXPERIMENTAL',fluid:'water',policy:{dry:false,liquidAllowed:true,aquaticSpawn:true,containment:false,energy:'any'},env:{light:{mode:'top',intensity:1,ambient:1},sources:[],living:{enabled:false}},build(){}});
    const load=E.modules.scenes.load('living-flora-remap-fixture',{seed:520411,locks:'override',silent:true,override:{autoFit:0,gridW:192,gridH:120,crOn:0,crSpawn:0,crOutbreakShare:0,pbrOn:0}});if(!load.ok)throw Error(JSON.stringify(load));
    E.modules.livingPhysics.enable(false);E.modules.organisms.setOption('enabled',false);X.crActors.length=0;
    for(const s of F.sources())F.removeSource(s.id);
    for(const name of ['nutrient','chem','temp'])Object.assign(F.def(name),{diffuse:0,decay:0,advect:false,leak:0,leach:0});
    F.setFlowMode('legacy');F.setLight({mode:'top',intensity:1,ambient:1,k:{water:0,solid:0,plant:0}});
    Object.assign(X.P,{crOn:0,crSpawn:0,crOutbreakShare:0,crDrink:0,crDrain:0,crHunt:0,crPoll:0,eraOn:0,fireOn:0,rainTicks:0,rainPerTick:0,coolantTrickleOn:0,coolantEvapRate:0,currentsOn:0,currentStrength:0,gravityMode:0,gravSolid:0,gravWater:0,growthMul:1});
    X.world.fill(T.EMPTY);X.gene.fill(0);X.age.fill(0);X.envSub.fill(0);X.envProt.fill(0);X.envRegion.fill(0);X.vx.fill(0);X.vy.fill(0);X.wet.fill(0);X.sun.fill(0);
    for(let y=10;y<110;y++)for(let x=0;x<X.W;x++)X.world[y*X.W+x]=T.WATER;
    for(let y=110;y<X.H;y++)for(let x=0;x<X.W;x++){X.world[y*X.W+x]=T.ROCK;X.envProt[y*X.W+x]=1;}
    F.get('nutrient').fill(.8);F.get('light').fill(1);
    const admissions=[L.plant(144,109,{kind:'kelp',height:26,maxCells:90,direction:[-1,0]}),L.plant(160,109,{kind:'kelp',height:26,maxCells:90,direction:[-1,0]})];
    if(admissions.some(r=>!r.ok))throw Error('Fixture admission failed: '+JSON.stringify(admissions));
    const gid=admissions[0].gene,rootId=admissions[1].id;
    const rows=[],water=()=>X.world.reduce((n,t)=>n+(t===T.WATER),0),nativeCells=()=>X.world.reduce((n,t,i)=>n+(t!==T.WATER&&t!==T.EMPTY&&X.gene[i]===gid),0);
    const snap=()=>({W:X.W,H:X.H,water:water(),nativeCells:nativeCells(),flora:L.snapshot()});
    const run=n=>{X.paused=false;for(let i=0;i<n;i++){__clock+=1000/60;X.step();}X.paused=true;};
    run(2400);const grown=snap();
    rows.push({name:'same-gene native growth',pass:admissions[0].gene===admissions[1].gene&&grown.flora.colonies.every(c=>c.cells>5)&&grown.flora.ownedCells===grown.nativeCells&&Math.abs(grown.flora.resourceResidual)<1e-8,admissions,snapshot:grown});
    function resize(w,h){
      const before=snap(),ow=X.W,oh=X.H,dx=Math.trunc((w-ow)/2),dy=X.P.gravityMode?Math.trunc((h-oh)/2):h-oh;
      const cells=[];let expectedWater=0;for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
        const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const i=y*ow+x;
        cells.push([xx,yy,X.world[i],X.gene[i],X.envSub[i],X.envProt[i],X.envRegion[i]]);if(X.world[i]===T.WATER)expectedWater++;
      }
      X.applyValues({autoFit:0,gridW:w,gridH:h});
      const after=snap(),changed=cells.filter(([x,y,...v])=>[X.world[y*X.W+x],X.gene[y*X.W+x],X.envSub[y*X.W+x],X.envProt[y*X.W+x],X.envRegion[y*X.W+x]].some((a,i)=>a!==v[i])).length;
      return {before,after,dx,dy,expectedWater,changed,pass:X.W===w&&X.H===h&&changed===0&&after.water===expectedWater&&Math.abs(after.flora.resourceResidual)<1e-8};
    }
    const expanded=resize(224,136);rows.push({name:'expansion preserves translated material records',...expanded});
    const expansionLedger=L.snapshot();L.remap();L.remap();const repeatedExpansion=L.snapshot();
    rows.push({name:'repeated remap does not duplicate ownership or export',pass:JSON.stringify(expansionLedger)===JSON.stringify(repeatedExpansion),before:expansionLedger,after:repeatedExpansion});
    const back=resize(192,120);rows.push({name:'return translation preserves both same-genome colonies',...back});
    const cropped=resize(128,120);rows.push({name:'crop exports only removed native tissue',...cropped});
    const croppedColony=cropped.after.flora.colonies.find(c=>c.id===rootId),prior=cropped.before.flora.colonies.find(c=>c.id===rootId);
    rows.push({name:'cropped root retains its true off-grid coordinate',pass:croppedColony.x===128&&croppedColony.cells>0&&croppedColony.cells<prior.cells&&cropped.after.flora.ownedCells===cropped.after.nativeCells,colony:croppedColony,prior});
    const cropLedger=L.snapshot();L.remap();L.remap();const repeatedCrop=L.snapshot();
    rows.push({name:'crop settlement is exactly once',pass:JSON.stringify(cropLedger)===JSON.stringify(repeatedCrop),before:cropLedger,after:repeatedCrop});
    // No simulation steps occur between crops: all observed exports are native
    // grid losses, not unrelated fluid/material changes.
    const restored=resize(192,120);rows.push({name:'re-expansion preserves retained orphan tissue',...restored});
    const root=L.snapshot().colonies.find(c=>c.id===rootId),ri=root.y*X.W+root.x,rootMaterialBefore=X.world[ri];
    let refill=0;for(let y=10;y<110;y++)for(let x=128+32;x<X.W;x++){const i=y*X.W+x;if(X.world[i]===T.EMPTY){X.world[i]=T.WATER;refill++;}}
    F.get('nutrient').fill(.8);F.get('light').fill(1);const beforeRecovery=snap();run(1200);const afterRecovery=snap(),afterColony=afterRecovery.flora.colonies.find(c=>c.id===rootId);
    rows.push({name:'cropped root cannot resurrect after wet re-expansion',pass:rootMaterialBefore===T.EMPTY&&X.world[ri]!==T.REED&&X.gene[ri]!==gid&&afterColony.cells<=root.cells,externalWaterRefill:refill,rootMaterialBefore,rootMaterialAfter:X.world[ri],rootGeneAfter:X.gene[ri],croppedRootGene:gid,before:beforeRecovery,after:afterRecovery});
    // These are direct callback adversaries, not claimed autonomous meals.
    // Actor creation still uses native Player admission and its real receiver.
    const O=E.modules.organisms;O.setOption('enabled',true);O.setOption('resources',false);O.setOption('lifecycle',false);X.P.crOn=1;X.P.crGraze=0;
    let admitted=false;for(let x=40;x<=90&&!admitted;x+=10)admitted=PlayerAPI.critter(x,105,'mossmunch');
    if(!admitted)throw Error('No valid native receiver admission');O.beginTick(1/60);const actor=X.crActors[0];
    const receipt=()=>({flora:L.snapshot(),organisms:O.snapshot(),reserve:actor.living.reserve});
    const choose=()=>{for(let i=0;i<X.N;i++)if(X.gene[i]===gid&&X.world[i]===T.FROND)return i;return -1;};
    // The cropped right colony grew left from x160; the healthy neighbour
    // started at x144 and also grew left. This surviving interval therefore
    // belongs to the cropped-root colony, despite their shared genome.
    let target=-1;for(let i=0;i<X.N;i++)if(X.gene[i]===gid&&X.world[i]===T.FROND&&i%X.W>145&&i%X.W<160){target=i;break;}
    if(target<0)throw Error('No retained orphan frond for duplicate callback witness');
    const initialReceipt=receipt(),early=L.nativeInteraction(actor,target,T.FROND,gid,'graze');
    X.world[target]=T.EMPTY;X.gene[target]=0;
    const mismatch=L.nativeInteraction(actor,target,T.FROND,gid+1,'graze'),accepted=L.nativeInteraction(actor,target,T.FROND,gid,'graze'),firstReceipt=receipt();
    const duplicate=[];for(let i=0;i<10;i++)duplicate.push(L.nativeInteraction(actor,target,T.FROND,gid,'graze'));L.remap();L.remap();const finalReceipt=receipt();
    const transfer=finalReceipt.flora.consumerTransfer-initialReceipt.flora.consumerTransfer;
    const orphanBefore=initialReceipt.flora.colonies.find(c=>c.id===rootId),orphanAfter=finalReceipt.flora.colonies.find(c=>c.id===rootId);
    rows.push({name:'retained orphan tissue credits one finite resource packet',pass:orphanBefore.rootCropped===true&&orphanAfter.cells===orphanBefore.cells-1&&early===0&&mismatch===0&&accepted>0&&duplicate.every(v=>v===0)&&transfer===accepted&&finalReceipt.organisms.materialUptake-initialReceipt.organisms.materialUptake===accepted&&Math.abs(finalReceipt.reserve-initialReceipt.reserve-accepted*.7)<1e-9&&JSON.stringify(firstReceipt)===JSON.stringify(finalReceipt)&&Math.abs(finalReceipt.flora.resourceResidual)<1e-8&&Math.abs(finalReceipt.organisms.reserveResidual)<1e-8,target,early,mismatch,accepted,duplicate,initial:initialReceipt,final:finalReceipt});
    const transformed=choose(),transformBefore=receipt();if(transformed<0)throw Error('No second paid frond');
    X.world[transformed]=T.BLOOM;const pollinate=L.nativeInteraction(actor,transformed,T.FROND,gid,'pollinate');L.remap();
    X.world[transformed]=T.FROND;const bloomGraze=L.nativeInteraction(actor,transformed,T.BLOOM,gid,'graze');L.remap();const transformAfter=receipt();
    rows.push({name:'pollination and bloom conversion retain the same paid store',pass:pollinate===0&&bloomGraze===0&&JSON.stringify(transformBefore)===JSON.stringify(transformAfter),target:transformed,before:transformBefore,after:transformAfter});
    const currentRoots=L.snapshot().colonies;let replacement=-1;
    for(let x=5;x<X.W-5;x++){
      const i=109*X.W+x;
      if(X.gene[i]===gid&&X.world[i]!==T.WATER&&X.world[i]!==T.EMPTY&&X.world[i+X.W]===T.ROCK&&currentRoots.every(c=>Math.abs(c.x-x)>=5)){replacement=i;break;}
    }
    if(replacement<0)throw Error('No substrate-attached same-gene replacement target');
    const replaceBefore=receipt();X.world[replacement]=T.EMPTY;X.gene[replacement]=0;
    const replacementRoot=L.plant(replacement%X.W,109,{kind:'kelp',height:18,maxCells:50,direction:[0,-1]}),replaceAfter=receipt();
    L.remap();L.remap();const repeatedReplacement=receipt();
    rows.push({name:'same-gene replacement settles the former owner exactly once',pass:replacementRoot.ok&&replaceAfter.flora.colonies.length===replaceBefore.flora.colonies.length+1&&replaceAfter.flora.ownedCells===replaceBefore.flora.ownedCells&&replaceAfter.flora.lostCells===replaceBefore.flora.lostCells+1&&replaceAfter.flora.exportedResource>replaceBefore.flora.exportedResource&&Math.abs(replaceAfter.flora.resourceResidual)<1e-8&&JSON.stringify(replaceAfter)===JSON.stringify(repeatedReplacement),target:replacement,replacementRoot,before:replaceBefore,after:replaceAfter});
    X.P.crOn=0;F.get('nutrient').fill(0);run(600);const afterReplacementAudit=receipt();
    rows.push({name:'former same-gene controller cannot reclaim replacement tissue',pass:afterReplacementAudit.flora.ownedCells===replaceAfter.flora.ownedCells&&afterReplacementAudit.flora.exportedResource===replaceAfter.flora.exportedResource&&afterReplacementAudit.flora.lostCells===replaceAfter.flora.lostCells&&Math.abs(afterReplacementAudit.flora.resourceResidual)<1e-8,after:afterReplacementAudit});
    return {product:X.product,admissions,rows};
  });
  report.product=result.product;report.rows=result.rows;for(const r of report.rows)console.log(JSON.stringify({name:r.name,pass:r.pass,changed:r.changed,rootMaterialAfter:r.rootMaterialAfter}));
  await page.close();report.pass=!report.errors.length&&report.rows.every(r=>r.pass);
}catch(e){report.pass=false;report.errors.push(e.stack||String(e));console.error(e.message);}
finally{await browser.close();fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
