// Run with: node tools/test_critter_behaviors.js
// Exercise the actual inline critter code in a small, deterministic empty tank.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const html=fs.readFileSync(process.env.XO_APPLICATION||path.join(__dirname,'../xenocean.html'),'utf8');
const between=(start,end)=>{
  const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
  if(a<0||b<0)throw Error('Could not find critter test boundaries: '+start);
  return html.slice(a,b);
};
const critters=between('// ---------- critters (entities, not grid cells) ----------','function crTick(currentsActive)');
const fullTick=between('function crTick(currentsActive)','// Only the drawing is flexed');
const pose=between('function crPreparePose(c)','function crDraw()');
const math=Object.create(Math);math.random=()=>.5;
const context={assert,console,Math:math,Uint8Array,Uint16Array,Int8Array,Int32Array,DataView,Set,Map,WeakMap};

vm.runInNewContext(`
  const EMPTY=0,SOIL=1,SAND=2,WATER=3,SEED=4,STEM=5,FROND=6,BLOOM=7,ROCK=8,
    VINE=9,GLOW=10,FUNGUS=11,CACTUS=12,REED=13,CRYSTAL=14,PETAL=15,POD=16,
    CORAL=17,TENDRIL=18,LILY=19,THORN=20;
  const W=240,H=200,N=W*H,world=new Uint8Array(N);
  // Inert environment hook fixtures for the generated v3 core; v2 ignores them.
  const envEco=null,envProt=new Uint8Array(N),envSub=new Uint8Array(N);
  const ix=(x,y)=>x+y*W,inb=(x,y)=>x>=0&&x<W&&y>=0&&y<H;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const rand=n=>Math.floor(Math.random()*n);
  const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const P={eraOn:0,crOn:1,crHunt:1,crFerocity:1,crSpeed:1,simHz:60,crGraze:1,crPoll:1};
  const radialPlants=()=>false,plantFrame=()=>({sx:1,sy:0}),toast=()=>{};
  let score=0,frame=0;
  ${critters}
  ${fullTick}
  ${pose}

  const type=id=>crTypes.find(s=>s.id===id);
  const actor=(id,x=100,y=90)=>crMakeActor(type(id),x,y,0,1);
  const reset=()=>{
    crActors.length=0;crEffects.length=0;world.fill(EMPTY);crKills=0;
    P.crHunt=1;P.crFerocity=1;P.crSpeed=1;
  };
  const tick=(count=1)=>{
    for(let n=0;n<count;n++){
      for(const c of crActors)if(!c.dead&&!c.fade)c.age+=1/P.simHz;
      crBuckets();
      for(const c of crActors)if(!c.dead&&!c.fade)crSteer(c,false);
      for(const c of crActors)if(!c.dead&&!c.fade)crMove(c);
      for(const c of crActors)if(!c.dead&&!c.fade)crAttack(c);
      crEffectsTick(1/P.simHz);
    }
  };

  for(const id of ['coilviper','glitchgator','auroraeel','razorfin']){
    assert.ok(type(id).hunt,id+' has a hunting profile');
    assert.equal(crEraRoles.get(type(id)),'hunter',id+' participates in hunter eras');
  }

  // Hunting off prevents even overlapping animals from being eaten; turning
  // it on lets a locked target be caught and emits short-lived bite sparks.
  reset();P.crSpeed=0;P.crHunt=0;
  let hunter=actor('razorfin'),prey=actor('pixelfry',108,90);
  crActors.push(hunter,prey);tick(90);
  assert.equal(prey.dead,false);assert.equal(crKills,0);
  P.crHunt=1;tick(30);
  assert.equal(prey.dead,true);assert.equal(crKills,1);
  assert.ok(hunter.huntCooldown>0);assert.ok(crEffects.length>0);
  crEffectsTick(1);assert.equal(crEffects.length,0);

  // A hunter cannot consume a whole overlapping shoal in one attack.
  reset();P.crSpeed=0;
  hunter=actor('razorfin');
  const shoal=[actor('pixelfry',108,90),actor('pixelfry',108,90),actor('pixelfry',108,90)];
  crActors.push(hunter,...shoal);tick(90);
  assert.equal(shoal.filter(c=>c.dead).length,1);
  tick(240);assert.ok(shoal.filter(c=>c.dead).length>=2);

  // Find eligible prey beyond the old 20-cell neighbour radius.
  reset();hunter=actor('razorfin');prey=actor('pixelfry',140,90);
  crActors.push(hunter,prey);crBuckets();crSteer(hunter,false);
  assert.equal(hunter.prey,prey);

  reset();hunter=actor('razorfin');prey=actor('pixelfry',110,90);
  crActors.push(hunter,prey);hunter.facing=-1;hunter.huntPhase='windup';
  hunter.huntTime=0;hunter.huntTarget=prey;crBuckets();crSteer(hunter,false);
  assert.equal(hunter.huntPhase,'strike');assert.equal(hunter.facing,1);

  // Prey recognises a new carnivore even without a hard-coded flee entry.
  reset();hunter=actor('razorfin',110,90);prey=actor('pixelfry');
  prey.motionPhase=0;prey.bendTicks=9999;
  crActors.push(hunter,prey);crBuckets();
  for(let n=0;n<20;n++){prey.age+=1/60;crSteer(prey,false);}
  assert.ok(prey.dx<0,'fry should turn away from a razorfin');

  // Disabling hunting cancels a lunge, and hard terrain blocks a bite.
  reset();hunter=actor('razorfin');prey=actor('pixelfry',108,90);
  crActors.push(hunter,prey);hunter.huntPhase='strike';hunter.huntTime=1;hunter.huntTarget=prey;
  P.crHunt=0;crBuckets();crSteer(hunter,false);crAttack(hunter);
  assert.equal(hunter.huntPhase,'');assert.equal(prey.dead,false);
  P.crHunt=1;hunter.huntPhase='strike';hunter.huntTarget=prey;
  world[ix(102,90)]=ROCK;crAttack(hunter);assert.equal(prey.dead,false);
  world[ix(102,90)]=EMPTY;crAttack(hunter);assert.equal(prey.dead,true);

  // Ferocity changes both burst speed and recovery, without ignoring the
  // existing speed and hunting switches.
  const burst=ferocity=>{
    reset();P.crFerocity=ferocity;
    const h=actor('razorfin'),p=actor('pixelfry',110,90);
    crActors.push(h,p);h.huntPhase='strike';h.huntTime=1;h.huntTarget=p;
    crBuckets();crSteer(h,false);const speed=h.speed;crRecover(h);
    return {speed,cooldown:h.huntCooldown};
  };
  const mild=burst(.25),fierce=burst(3);
  assert.ok(fierce.speed>mild.speed);assert.ok(fierce.cooldown<mild.cooldown);
  reset();P.crFerocity=3;P.crSpeed=0;
  hunter=actor('razorfin');prey=actor('pixelfry',110,90);
  crActors.push(hunter,prey);hunter.huntPhase='strike';hunter.huntTime=1;hunter.huntTarget=prey;
  crBuckets();crSteer(hunter,false);assert.equal(hunter.speed,0);

  // Pulses really vary propulsion, and the eel's drawn tail flexes over time.
  reset();const jelly=actor('belljelly');jelly.motionPhase=0;jelly.bendTicks=9999;
  crActors.push(jelly);crBuckets();const speeds=[];
  for(let n=0;n<240;n++){jelly.age+=1/60;crSteer(jelly,false);if(n>30)speeds.push(jelly.speed);}
  assert.ok(Math.max(...speeds)>Math.min(...speeds)*1.5);
  const eel=actor('auroraeel');eel.motionPhase=0;eel.age=.2;crPreparePose(eel);
  const first=[...eel.poseWave];eel.age=.7;crPreparePose(eel);
  assert.notDeepEqual([...eel.poseWave],first);
  const ray=actor('moonmanta');ray.motionPhase=0;ray.age=0;crPreparePose(ray);
  const wing=ray.s.pixels.find(p=>p.y===0),open=crVisualIndex(ray,wing);
  ray.age=.7;crPreparePose(ray);assert.notEqual(crVisualIndex(ray,wing),open);
  // Full tick: cap retirement must not award a kill or energy, and normal kills still count.
  reset();P.crSpeed=0;P.crCap=1;P.crSpawn=0;P.crDrain=0;P.crDrink=0;
  hunter=actor('razorfin');prey=actor('pixelfry',108,90);
  crActors.push(hunter,prey);hunter.huntPhase='strike';hunter.huntTime=1;hunter.huntTarget=prey;hunter.prey=prey;
  crTick(false);
  assert.equal(crActors.length,1);assert.equal(crActors[0],hunter);
  assert.equal(prey.dead,true);assert.equal(hunter.huntTarget,null);assert.equal(hunter.prey,null);
  assert.equal(crKills,0);assert.equal(hunter.energy,18);
  reset();P.crSpeed=0;P.crCap=2;
  hunter=actor('razorfin');prey=actor('pixelfry',108,90);
  crActors.push(hunter,prey);hunter.huntPhase='strike';hunter.huntTime=1;hunter.huntTarget=prey;
  crTick(false);assert.equal(crKills,1);assert.equal(hunter.energy,26);assert.equal(crActors.length,1);
  assert.ok(hunter.huntCooldown>0);
  // Retirement also clears scheduled era appointments and stale targets.
  reset();hunter=actor('razorfin');prey=actor('pixelfry',108,90);crActors.push(hunter,prey);
  crEra={due:new WeakMap([[prey,1]])};hunter.huntPhase='windup';hunter.huntTarget=prey;hunter.prey=prey;
  crPrune((c,i)=>i===0);assert.equal(crEra.due.has(prey),false);assert.equal(hunter.huntTarget,null);assert.equal(hunter.prey,null);
  crEra=null;
  console.log('Critter behavior checks passed: hunting, cooldowns, fleeing, ferocity and motion.');
`,context,{timeout:10000});
