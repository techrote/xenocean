// Shared CI entry point. Never writes tracked or legacy HTML. Existing assertions are not weakened.
// Isolated and browser results are distinct; an absent specialist module is reported as outside scope.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)), src=path.resolve(here,'..'), root=path.resolve(src,'..');
const evidence=path.join(root,'ci-evidence'), html=path.join(evidence,'xenocean-v6.html');
fs.mkdirSync(evidence,{recursive:true});
const args=process.argv.slice(2), isStatic=args.includes('--static'), engine=args[args.indexOf('--browser')+1];
if(!isStatic&&!['chromium','firefox'].includes(engine))throw Error('Specify --static or --browser chromium|firefox');
const modules=JSON.parse(fs.readFileSync(path.join(src,'env/manifest.json'),'utf8')).modules.filter(m=>fs.existsSync(path.join(src,'env',m.file))).map(m=>m.file);
const results=[];
function run(name,args,timeout=20*60*1000,validate=null,extraEnv={}){
  const started=Date.now();
  const r=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout,maxBuffer:24*1024*1024,env:{...process.env,...extraEnv}});
  const log=(r.stdout||'')+'\n'+(r.stderr||'')+(r.error?'\n'+r.error.message:'');
  fs.writeFileSync(path.join(evidence,name+'.log'),log);
  const ok=r.status===0&&!r.error&&(!validate||validate(log));
  results.push({name,ok,status:r.status,signal:r.signal,seconds:(Date.now()-started)/1000});
  console.log((ok?'PASS ':'FAIL ')+name);if(!ok)console.log(log.slice(-10000));
  return ok;
}
const built=run('build',[path.join(src,'build.mjs'),'--out',html],60000);
if(built&&isStatic){
 const second=path.join(evidence,'repeat-build.html');
 const again=run('build-repeat',[path.join(src,'build.mjs'),'--out',second],60000);
 const same=again&&fs.readFileSync(html).equals(fs.readFileSync(second));
 results.push({name:'deterministic HTML identity',ok:same});
 if(again)fs.rmSync(second);
}
const tests=fs.readdirSync(here).filter(f=>f.endsWith('.test.mjs')).sort();
const focused=tests.filter(f=>f.endsWith('-focused-review.test.mjs'));
const browser=tests.filter(f=>!focused.includes(f));
const browserArgs=engine==='firefox'?['--firefox']:[];
if(built&&isStatic){
 for(const test of focused)run(test,[path.join(here,test)],120000);
 for(const test of ['living-organisms.test.mjs','living-physics.test.mjs'])run(test,[path.join(here,test)],120000);
 for(const test of ['test_biome_presets.js','test_critter_behaviors.js','test_water_overlay.js'])run('generated-'+test,[path.join(root,'tools',test)],120000,null,{XO_APPLICATION:html});
 for(const test of tests)run('syntax-'+test,['--check',path.join(here,test)],60000);
 run('syntax-ci-browser',['--check',path.join(here,'ci-browser.mjs')],60000);
 for(const [module,required] of [['fields.js','fields-focused-review.test.mjs'],['ecology.js','ecology-focused-review.test.mjs'],['fluids.js','fluids-focused-review.test.mjs'],['dry.js','dry-focused-review.test.mjs'],['scenes.js','scenes-review.test.mjs'],['optics.js','optics-review.test.mjs']]){
   if(modules.includes(module)&&!tests.includes(required))results.push({name:'required test '+required,ok:false,reason:'present module has no required review test'});
 }
}
if(built&&!isStatic){
 run('strict-browser',[path.join(here,'ci-browser.mjs'),html,engine,evidence],30*60*1000);
 for(const test of browser)run(test,[path.join(here,test),html,...browserArgs]);
 if(modules.includes('optics.js')&&fs.existsSync(path.join(here,'optics-harness.mjs'))){
   run('optics-gallery',[path.join(here,'optics-harness.mjs'),html,'--out',path.join(evidence,'optics'),...browserArgs],10*60*1000,log=>/^errors: \[\]$/m.test(log));
 }
}
const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const hash=built?createHash('sha256').update(fs.readFileSync(html)).digest('hex'):null;
const summary={sha,mode:isStatic?'static':engine,modules,sha256:hash,results,scope:'Present workstreams only; integration and physical visual acceptance remain separate.'};
fs.writeFileSync(path.join(evidence,'summary.json'),JSON.stringify(summary,null,2)+'\n');
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Xenocean '+summary.mode+'\nCommit: '+sha+'\n\nModules: '+modules.join(', ')+'\n\n'+results.map(r=>'- '+(r.ok?'PASS':'FAIL')+' '+r.name).join('\n')+'\n');
console.log(JSON.stringify(summary,null,2));
process.exitCode=results.every(x=>x.ok)?0:1;
