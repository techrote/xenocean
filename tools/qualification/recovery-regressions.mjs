import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const manifest={
 'README.md':'9b6703d6358fad8550774b4df6b4add6664f9aa0',
 'xenocean.html':'5d84771a0cc4bf88545568917cc46a02dfa5ab01',
 'tools/test_biome_presets.js':'b809b8a28a45ab4dddb5a79eab23bf1c881e937a',
 'tools/test_critter_behaviors.js':'b4ac463ceec1934a97872a82c055419ec4b352d0',
 'tools/test_water_overlay.js':'0b67b0d161a7734fbaaf8f5051ce3bf7667e4672'};
// Immutable recovery witness, distinct from current-source regression tests.
// Only the recovery PR requires this ancestor (subsequent PRs need not pin HEAD).
if(process.argv.includes('--verify-recovery')){
 const recovery='63116e3062ce136e82481c623b5e259d61449674';
 execFileSync('git',['merge-base','--is-ancestor',recovery,'HEAD']);
 for(const [file,sha] of Object.entries(manifest)){
  assert.equal(execFileSync('git',['rev-parse',recovery+':'+file],{encoding:'utf8'}).trim(),sha,file);
 }
 console.log('Immutable recovery ancestor and five original blobs verified.');
}
for(const file of ['test_biome_presets.js','test_critter_behaviors.js','test_water_overlay.js']){
 execFileSync(process.execPath,['tools/'+file],{stdio:'inherit'});
}
let count=0;
for(const file of ['elements','fauna','flora','spectacle']){
 const result=execFileSync(process.execPath,['tools/player/test_events.js','tools/player/events_'+file+'.js'],{encoding:'utf8'});
 const lines=result.trim().split(/\r?\n/).filter(Boolean);
 assert.ok(lines.length);
 for(const line of lines){const r=JSON.parse(line.slice(line.indexOf('{')));assert.ok(Number.isInteger(r.ticks)&&r.ticks>0&&Number.isFinite(r.seconds)&&r.calls);count++;}
 console.log(file+': '+lines.length+' invocations');
}
assert.equal(count,60);
console.log('Current-source regressions and all 60 event invocations verified.');
