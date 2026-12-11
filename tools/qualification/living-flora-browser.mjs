// Fresh native material fixtures for aquatic programmed flora. This checks
// actual occupied cells, liquid records and field deltas, not labels alone.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
const file=path.resolve(arg('--html','xenocean-v6.html')),out=path.resolve(arg('--out','ci-evidence/living-flora.json')),engine=arg('--engine','chromium');
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||process.cwd(),'x.js'))('playwright');
const browser=await pw[engine].launch(engine==='chromium'?{...(process.env.XO_CHROMIUM?{executablePath:process.env.XO_CHROMIUM}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
const report={engine,version:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),method:'Each fixture starts in a fresh runtime with native scene policy/fields, controlled arrays and deterministic RNG/clock. Full native steps drive the real programmed-plant runtime. External field injection/decay/transport and creature arrivals are disabled to isolate water and resource accounting. Field depletion and tissue removal in adverse cases are explicit fixture interventions.',rows:[],errors:[]};
try{for(const mode of ['growth','dark','depleted','sealed','protected','obstacle','regrowth','detached','contained']){
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>report.errors.push({mode,error:e.message}));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;globalThis.__clock=100000;Object.defineProperty(performance,'now',{value:()=>__clock});let seed=4451;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};try{localStorage.clear();}catch{}});
  try{await page.goto(pathToFileURL(file).href+'?scene=factory');
    const row=await page.evaluate(mode=>{
      const X=XO,E=X.ENV,F=E.modules.fields,L=E.modules.livingFlora,T=X.T;
      // A dedicated native scene avoids retaining Kelp's authored root
      // controllers when fixture material arrays are installed below.
      E.modules.scenes.define({id:'living-flora-fixture',version:1,name:'Native aquatic flora fixture',cls:'EXPERIMENTAL',fluid:'water',policy:{dry:false,liquidAllowed:true,aquaticSpawn:true,containment:false,energy:'any'},env:{light:{mode:'top',intensity:1,ambient:1},sources:[],living:{enabled:false}},build(){}});
      const load=E.modules.scenes.load('living-flora-fixture',{seed:91243,locks:'override',silent:true,override:{autoFit:0,gridW:192,gridH:120,crOn:0,crSpawn:0,crOutbreakShare:0,pbrOn:0}});if(!load.ok)throw Error(JSON.stringify(load));
      E.modules.livingPhysics.enable(false);E.modules.organisms.setOption('enabled',false);X.crActors.length=0;
      for(const s of F.sources())F.removeSource(s.id);
      for(const name of ['nutrient','chem','temp'])Object.assign(F.def(name),{diffuse:0,decay:0,advect:false,leak:0,leach:0});
      F.setFlowMode('legacy');F.setLight({mode:'top',intensity:1,ambient:1,k:{water:0,solid:0,plant:0}});
      // This fixture's floor and obstacle are horizontal. Override factory's
      // default radial gravity so the tested growth direction is truly up.
      Object.assign(X.P,{crOn:0,crSpawn:0,crOutbreakShare:0,crDrink:0,crDrain:0,crHunt:0,eraOn:0,fireOn:0,rainTicks:0,rainPerTick:0,coolantTrickleOn:0,coolantEvapRate:0,currentsOn:0,currentStrength:0,gravityMode:0,gravSolid:0,gravWater:0,growthMul:1});
      X.world.fill(T.EMPTY);X.gene.fill(0);X.age.fill(0);X.envSub.fill(0);X.envProt.fill(0);X.envRegion.fill(0);X.vx.fill(0);X.vy.fill(0);X.wet.fill(0);X.sun.fill(0);
      for(let y=10;y<110;y++)for(let x=0;x<X.W;x++){const i=y*X.W+x;X.world[i]=T.WATER;X.age[i]=i%173;X.wet[i]=i%61;X.sun[i]=i%53;X.gene[i]=i%7;}
      for(let y=110;y<X.H;y++)for(let x=0;x<X.W;x++){X.world[y*X.W+x]=T.ROCK;X.envProt[y*X.W+x]=1;}
      F.get('nutrient').fill(.8);F.get('light').fill(1);
      if(mode==='sealed')for(let i=0;i<10*X.W;i++)X.world[i]=T.WATER;
      if(mode==='protected')for(let x=16;x<180;x+=32)X.envProt[109*X.W+x]=1;
      if(mode==='contained'){
        // A protected solid lid makes the lower contained region a full tank.
        for(let x=0;x<X.W;x++){const i=50*X.W+x;X.world[i]=T.ROCK;X.envProt[i]=1;}
      }
      const obstacleY=101;if(mode==='obstacle')for(let x=14;x<=18;x++){X.world[obstacleY*X.W+x]=T.ROCK;X.envProt[obstacleY*X.W+x]=1;}
      const count=t=>X.world.reduce((n,v)=>n+(v===t),0),sum=a=>a.reduce((x,y)=>x+y,0);
      const waterRecords=()=>[X.age,X.wet,X.sun,X.gene,X.vx,X.vy,X.envSub].map(a=>{let n=0;for(let i=0;i<X.N;i++)if(X.world[i]===T.WATER)n+=a[i];return n;});
      const waterBefore=count(T.WATER),recordsBefore=waterRecords(),nutrientBefore=sum(F.get('nutrient')),protectedBefore=[];
      for(let i=0;i<X.N;i++)if(X.envProt[i])protectedBefore.push([i,X.world[i],X.envSub[i]]);
      const kinds=['kelp','fan','filament','seagrass','lumen'],admissions=kinds.map((kind,n)=>L.plant(16+n*32,109,{kind,height:28,maxCells:100}));
      const recordsAfter=waterRecords(),initial=L.snapshot();
      if(mode==='dark'){F.setLight({mode:'none',intensity:0,ambient:0});F.get('light').fill(0);}
      if(mode==='depleted')F.get('nutrient').fill(0);
      if(mode==='detached')for(let x=16;x<180;x+=32){const i=110*X.W+x;X.world[i]=T.EMPTY;X.envProt[i]=0;}
      X.paused=false;const run=n=>{for(let i=0;i<n;i++){__clock+=1000/60;X.step();}};run(mode==='regrowth'?1200:2400);
      let regrowth=null;
      if(mode==='regrowth'){
        const root=initial.colonies[0],gid=admissions[0].gene;let target=-1;
        for(let y=108;y>80&&target<0;y--)for(let x=12;x<23;x++)if(X.gene[y*X.W+x]===gid&&X.world[y*X.W+x]!==T.WATER){target=y*X.W+x;break;}
        const before=L.snapshot();if(target>=0){X.world[target]=T.EMPTY;X.gene[target]=0;}run(2400);
        regrowth={target,before:before.regrowth,after:L.snapshot().regrowth,regrown:target>=0&&X.gene[target]===gid&&X.world[target]!==T.WATER};
      }
      const final=L.snapshot(),nutrientAfter=sum(F.get('nutrient')),native=[];
      for(let n=0;n<kinds.length;n++){const g=admissions[n].gene,coords=[];if(g!==undefined)for(let i=0;i<X.N;i++)if(X.gene[i]===g&&X.world[i]>=5&&X.world[i]!==8)coords.push([i%X.W,Math.floor(i/X.W)]);native.push({kind:kinds[n],cells:coords.length,minY:coords.length?Math.min(...coords.map(x=>x[1])):null,width:coords.length?Math.max(...coords.map(x=>x[0]))-Math.min(...coords.map(x=>x[0]))+1:0});}
      return {mode,admissions,waterBefore,waterAfter:count(T.WATER),recordsPreserved:JSON.stringify(recordsBefore)===JSON.stringify(recordsAfter),nutrientBefore,nutrientAfter,measuredUptake:nutrientBefore-nutrientAfter,initial,final,native,regrowth,
        protectedChanges:protectedBefore.filter(([i,t,s])=>!(mode==='detached'&&Math.floor(i/X.W)===110)&& (X.world[i]!==t||X.envSub[i]!==s)).length,
        finite:[X.vx,X.vy,F.get('nutrient')].every(a=>a.every(Number.isFinite))};
    },mode);
    const common=row.waterBefore===row.waterAfter&&row.protectedChanges===0&&row.finite&&Math.abs(row.final.resourceResidual)<1e-7&&row.recordsPreserved;
    let outcome=true;
    if(mode==='growth')outcome=row.native.every(x=>x.cells>=12)&&Math.abs(row.measuredUptake-row.final.resourceUptake)<1e-5;
    if(['dark','depleted','detached'].includes(mode))outcome=row.final.growth===row.initial.growth;
    if(['sealed','protected','contained'].includes(mode))outcome=row.admissions.every(x=>!x.ok)&&row.final.resourceUptake===0;
    if(mode==='obstacle')outcome=row.native[0].minY<101&&row.native[0].cells>=12;
    if(mode==='regrowth')outcome=row.regrowth?.regrown&&row.regrowth.after>row.regrowth.before;
    row.pass=common&&outcome;report.rows.push(row);console.log(JSON.stringify({mode,pass:row.pass,water:[row.waterBefore,row.waterAfter],growth:row.final.growth,resourceResidual:row.final.resourceResidual,native:row.native,regrowth:row.regrowth}));
  }catch(e){report.errors.push({mode,error:e.stack||String(e)});console.error(mode+': '+e.message);}finally{await page.close();}
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
}}finally{await browser.close();report.pass=report.errors.length===0&&report.rows.length===9&&report.rows.every(r=>r.pass);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
if(!report.pass)process.exitCode=1;
