// Real native grid reconstruction must retain organism stores and identity.
// Compare inactive legacy hooks in independent runtimes, including native RNG.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const html=path.resolve(opt('--html','xenocean-v6.html')),engine=opt('--engine','chromium'),out=path.resolve(opt('--out','ci-evidence/living-organism-remap.json'));
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'loader.cjs'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),
  method:'Actual generated standalone and native applyValues/grid remap path. Field-fed reserves arise during thirty simulated seconds of ordinary native behavior; no synthetic reserve assignment. Exact translations, unchanged paid reserves, identity, temperament and remembered food/school facts are checked immediately across repeated native crop/expand operations. Two independent legacy runs compare hooks enabled vs absent with matched clock/RNG.',rows:[],errors:[]};
try{
  for(const condition of ['living','legacy-hooks','legacy-without-hooks']){
    const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;globalThis.__seed=7321;Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296;};globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});try{localStorage.clear();}catch{}});
    try{
      await page.goto(pathToFileURL(html).href+'?scene=factory');await page.waitForFunction(()=>globalThis.XO?.ENV.modules.organisms);
      const row=await page.evaluate(condition=>{
        __seed=7321;__clock=100000;
        const X=XO,E=X.ENV,O=E.modules.organisms,living=condition==='living';
        const loaded=E.modules.scenes.load(living?'living-kelp-cathedral':'aquatic-critter-cove',{seed:71237,locks:'override',silent:true,override:{autoFit:0,gridW:256,gridH:160,pbrOn:0,crSpawn:0,crOutbreakShare:0,crHunt:0,eraOn:0,simHz:60}});
        if(!loaded.ok)throw Error('Scene did not load: '+JSON.stringify(loaded));
        if(!living)O.setOption('enabled',false);
        if(condition==='legacy-without-hooks'){O.beforeGridRemap=undefined;O.afterGridRemap=undefined;}
        const run=n=>{X.paused=false;for(let k=0;k<n;k++){__clock+=1000/60;X.step();}X.paused=true;};run(1800);
        const hash=a=>{let h=2166136261;for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619);return h>>>0;};
        const capture=()=>({grid:[X.W,X.H],world:hash(X.world),sub:hash(X.envSub),gene:hash(X.gene),prot:hash(X.envProt),vx:hash(X.vx),vy:hash(X.vy),rng:__seed,
          cast:X.crActors.map(c=>({species:c.s.id,x:c.x,y:c.y,energy:c.energy,heading:c.heading,living:!!c.living})),organisms:O.snapshot()});
        const initial=capture(),transforms=[];
        for(const [newW,newH] of [[288,176],[320,192],[192,128],[256,160],[320,184],[256,160]]){
          const oldW=X.W,oldH=X.H,dx=Math.trunc((newW-oldW)/2),dy=X.P.gravityMode?Math.trunc((newH-oldH)/2):newH-oldH;
          const before=O.snapshot(),actors=X.crActors.map(c=>({c,l:c.living,state:c.living?{...c.living,trail:Array.from(c.living.trail)}:null}));
          X.applyValues({autoFit:0,gridW:newW,gridH:newH});
          const mismatches=[],check=(ok,message)=>{if(!ok)mismatches.push(message);},inside=(x,y)=>x>=0&&x<X.W&&y>=0&&y<X.H,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
          let expectedExport=0,retained=0,foodMemories=0,schoolMemories=0;
          for(const q of actors){const {c,l,state:s}=q;if(!s)continue;
            if(!X.crActors.includes(c)){expectedExport+=s.reserve;continue;}retained++;
            check(c.living===l&&l.id===s.id,'identity');check(l.reserve===s.reserve,'reserve');
            for(const k of ['boldness','sociability','exploration','hunger','fatigue','nextBreed','births','observedNativeMeals'])check(l[k]===s[k],k);
            check(l.homeX===clamp(s.homeX+dx,c.s.ox,X.W-1-c.s.right)&&l.homeY===clamp(s.homeY+dy,c.s.oy,X.H-1-c.s.bottom),'home');
            check(l.foodX===s.foodX+dx&&l.foodY===s.foodY+dy,'food translation');
            check(l.foodSeen===(inside(l.foodX,l.foodY)?s.foodSeen:-Infinity),'food validity');
            check(l.schoolX===s.schoolX+dx&&l.schoolY===s.schoolY+dy,'school translation');
            check(l.schoolSeen===(inside(l.schoolX,l.schoolY)?s.schoolSeen:-Infinity),'school validity');
            check(l.routeLength===0&&l.grazeI===-1,'stale geometry discarded');check(l.lastX===c.x&&l.lastY===c.y,'native movement origin');
            check(l.trailCount<=8&&l.trail.length===24,'bounded place memory');
            if(Number.isFinite(l.foodSeen))foodMemories++;if(Number.isFinite(l.schoolSeen))schoolMemories++;
          }
          const after=O.snapshot();check(after.initialReserve===before.initialReserve,'no new admission reserve');
          check(after.materialUptake===before.materialUptake&&after.resourceUptake===before.resourceUptake,'no new feeding receipt');
          check(Math.abs(after.exported-before.exported-expectedExport)<1e-12,'only pruned reserves exported');
          check(Math.abs(after.reserveResidual)<1e-8,'reserve account');
          transforms.push({oldW,oldH,newW,newH,dx,dy,retained,foodMemories,schoolMemories,expectedExport,reserve:after.reserve,residual:after.reserveResidual,mismatches});
        }
        const afterTransforms=capture();
        let dormant=null;
        if(living){const c=X.crActors.find(c=>c.living),l=c.living,reserve=O.snapshot().reserve;O.setOption('enabled',false);X.applyValues({autoFit:0,gridW:288,gridH:176});
          dormant={sameState:c.living===l,reserveBefore:reserve,reserveAfter:O.snapshot().reserve,disabled:!O.isActive()};O.setOption('enabled',true);}
        run(120);const final=capture();
        return {condition,product:globalThis.XO_PRODUCT||null,initial,transforms,afterTransforms,dormant,final};
      },condition);
      report.rows.push(row);console.log(JSON.stringify({condition,initialActors:row.initial.cast.length,transforms:row.transforms.length,mismatches:row.transforms.reduce((n,r)=>n+r.mismatches.length,0),reserve:row.final.organisms.reserve,residual:row.final.organisms.reserveResidual}));
    }finally{await page.close();}
  }
  const [living,legacy,absent]=report.rows,equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  report.witnesses={actualFieldFedReserve:living.initial.organisms.resourceUptake>0,
    repeatedNativeTransforms:living.transforms.every(r=>r.retained>0&&r.mismatches.length===0),
    actualObservedMemoriesSurvive:living.transforms.some(r=>r.foodMemories>0&&r.schoolMemories>0),
    dormantStateAndStoresSurvive:living.dormant.sameState&&living.dormant.disabled&&living.dormant.reserveBefore===living.dormant.reserveAfter,
    continuedNumericalAccount:Math.abs(living.final.organisms.reserveResidual)<1e-8&&living.final.cast.every(c=>Number.isFinite(c.x+c.y+c.energy)),
    legacyMatchedInitial:equal(legacy.initial,absent.initial),legacyExactAfterTransforms:equal(legacy.afterTransforms,absent.afterTransforms),legacyExactAfterResumption:equal(legacy.final,absent.final)};
  report.pass=Object.values(report.witnesses).every(Boolean)&&report.errors.length===0;console.log(JSON.stringify({pass:report.pass,witnesses:report.witnesses}));
}catch(e){report.pass=false;report.failure=e.stack||String(e);console.error(report.failure);}
finally{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');await browser.close();}
if(!report.pass)process.exitCode=1;
