// Run with: node tools/test_biome_presets.js
// Exercise the actual preset definitions and handlers with isolated storage.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const html=fs.readFileSync(process.env.XO_APPLICATION||path.join(__dirname,'../xenocean.html'),'utf8');
function section(start,end,includeEnd=false){
  const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
  if(a<0||b<0)throw Error('Preset test boundary not found: '+start);
  return html.slice(a,b+(includeEnd?end.length:0));
}
const params=section('const PLASMA_THEMES=[','const P={...DEF};',true);
const apply=section('function applyValues(obj){','function makePlasmaThemeRow(');
const presets=section('// ---------- presets ----------','// ---------- PLASMA LUT:');
const actions=section('// ---------- presets panel ----------','// ---------- pointer ----------');

vm.runInNewContext(`
  function plasmaBankNames(){return PLASMA_THEMES.map(x=>x[0]);}
  ${params}
  const groupLocks={},clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const boundedParam=(p,v)=>clamp(p.step===1?Math.round(v):v,p.min,p.max);
  let gridChanges=0,setupCalls=0,lastToast='',fpsSyncs=0;
  const syncFps=()=>fpsSyncs++;
  function setup(){setupCalls++}
  function applyGrid(){gridChanges++}
  const refreshRow=()=>{},syncCellDetail=()=>{},buildPalette=()=>{},refreshPlasmaSettings=()=>{};
  const refreshLocks=()=>{},gridKey=k=>['autoFit','targetCells','gridW','gridH'].includes(k);
  function toast(message){lastToast=message}
  class FakeOption{constructor(text,value){this.textContent=text;this.value=value;this.title='';}}
  class FakeGroup{
    constructor(){this.label='';this.children=[]}
    append(o){o.parentElement=this;this.children.push(o)}
  }
  class FakeSelect{
    constructor(){this.children=[];this._value=''}
    replaceChildren(){this.children=[];this._value=''}
    append(o){o.parentElement=this;this.children.push(o)}
    get options(){return this.children.flatMap(o=>o instanceof FakeGroup?o.children:[o])}
    get value(){return this.options.some(o=>o.value===this._value)?this._value:(this.options[0]?.value||'')}
    set value(v){this._value=String(v)}
    addEventListener(k,fn){this[k]=fn}
  }
  const Option=FakeOption,select=new FakeSelect();
  const dom={
    '#presetSel':select,'#presetDescription':{textContent:''},'#presetDel':{disabled:false},
    '#presetLoad':{},'#presetSave':{},'#presetName':{value:''},'#resetAll':{},
    '#tipsToggle':{addEventListener(){}},'#lookSelect':{value:''}
  };
  const $=s=>dom[s],document={createElement:()=>new FakeGroup(),body:{classList:{toggle(){}}}};
  const initial={
    'Moonlit Sanctuary':{crFerocity:3,lookBankName:'Aurora',lookPixelName:'Candy'},
    'FACTORY':{waterQuality:0},
    'builtin:moonlit-sanctuary':{crHunt:0}
  };
  const localStorage={data:{'xenoflora.presets.v1':JSON.stringify(initial)},writes:0,fail:false,
    getItem(k){return this.data[k]??null},
    setItem(k,v){if(this.fail)throw Error('storage denied');this.data[k]=v;this.writes++}
  };
  ${apply}
  ${presets}
  ${actions}

  assert.equal(BIOME_PRESETS.length,14);
  assert.equal(new Set(BIOME_PRESETS.map(p=>p.id)).size,BIOME_PRESETS.length);
  assert.equal(new Set(BIOME_PRESETS.map(p=>p.name)).size,BIOME_PRESETS.length);
  const metadata=new Set(['lookName','lookBankName','lookPixelName']);
  const protectedKeys=['crOn','crCap','autoFit','targetCells','gridW','gridH'];
  for(const preset of BIOME_PRESETS){
    assert.ok(preset.description&&LOOKS.size);
    assert.ok(PLASMA_THEMES.some(([name])=>name===preset.values.lookBankName),preset.name+' plasma bank');
    assert.ok(PIXEL_THEMES.some(theme=>theme.name===preset.values.lookPixelName),preset.name+' colourway');
    for(const key of protectedKeys)assert.equal(Object.hasOwn(preset.values,key),false,preset.name+' preserves '+key);
    for(const [key,value] of Object.entries(preset.values)){
      if(metadata.has(key))continue;
      const p=PARAM_BY_KEY[key];
      assert.ok(p,preset.name+' unknown setting '+key);
      assert.ok(Number.isFinite(value)&&value>=p.min&&value<=p.max,preset.name+' range: '+key);
      if(value!==p.d){
        const step=(value-p.min)/p.step;
        assert.ok(Math.abs(step-Math.round(step))<1e-7,preset.name+' slider step: '+key);
      }
    }
  }

  listPresets(select);
  assert.ok(select.options.some(o=>o.value==='builtin:moonlit-sanctuary'));
  assert.ok(select.options.some(o=>o.value==='saved:Moonlit Sanctuary'));
  assert.ok(select.options.some(o=>o.value==='saved:FACTORY'));
  assert.ok(select.options.some(o=>o.value==='saved:builtin:moonlit-sanctuary'));
  const originalBytes=localStorage.getItem(STORE_KEY);
  P.crOn=0;P.crCap=333;P.autoFit=0;P.gridW=512;P.gridH=320;
  for(const preset of BIOME_PRESETS){
    select.value='builtin:'+preset.id;presetDescription();
    assert.equal(dom['#presetDescription'].textContent,preset.description);
    assert.equal(dom['#presetDel'].disabled,true);
    dom['#presetLoad'].onclick();
    assert.equal(P.crOn,0);assert.equal(P.crCap,333);
    assert.equal(P.autoFit,0);assert.equal(P.gridW,512);assert.equal(P.gridH,320);
    assert.equal(P.pixelTheme,lookPixels(preset.values.lookPixelName),preset.name+' applied colourway');
    assert.equal(P.plasmaTheme,lookBank(preset.values.lookBankName),preset.name+' applied plasma bank');
    assert.equal(P.growthMul,preset.values.growthMul,preset.name+' applied growth');
    assert.equal(P.waterQuality,preset.values.waterQuality,preset.name+' applied water');
    assert.equal(P.crHunt,preset.values.crHunt,preset.name+' applied hunting');
  }
  assert.equal(setupCalls,0);assert.equal(gridChanges,0);
  P.renderFps=120;let calls=fpsSyncs;
  applyValues({renderFps:60});assert.equal(P.renderFps,60);assert.equal(fpsSyncs,calls+1);
  groupLocks.Simulation=true;calls=fpsSyncs;
  applyValues({renderFps:120});assert.equal(P.renderFps,60);assert.equal(fpsSyncs,calls);
  groupLocks.Simulation=false;
  assert.equal(localStorage.getItem(STORE_KEY),originalBytes);

  // Presets start from a common baseline, not the previously loaded recipe.
  select.value='builtin:glitch-bloom';dom['#presetLoad'].onclick();assert.equal(P.xhaosOn,1);
  select.value='builtin:moonlit-sanctuary';dom['#presetLoad'].onclick();assert.equal(P.xhaosOn,0);
  select.value='builtin:phosphor-terminal';dom['#presetLoad'].onclick();assert.equal(P.waterFX,0);
  select.value='builtin:stormglass';dom['#presetLoad'].onclick();assert.equal(P.waterFX,1);

  // Group locks still apply when a built-in loads.
  P.crHunt=0;P.crFerocity=.5;groupLocks.Critters=true;
  select.value='builtin:abyssal-hunt';dom['#presetLoad'].onclick();
  assert.equal(P.crHunt,0);assert.equal(P.crFerocity,.5);
  assert.equal(P.waterStrength,1.3);groupLocks.Critters=false;

  // Built-ins cannot be deleted, and identical saved names remain separate.
  const writes=localStorage.writes;
  select.value='builtin:moonlit-sanctuary';dom['#presetDel'].onclick();
  select.value='FACTORY';dom['#presetDel'].onclick();
  assert.equal(localStorage.writes,writes);assert.equal(localStorage.getItem(STORE_KEY),originalBytes);
  select.value='saved:Moonlit Sanctuary';listPresets(select);
  assert.equal(select.value,'saved:Moonlit Sanctuary');presetDescription();
  assert.equal(dom['#presetDel'].disabled,false);dom['#presetLoad'].onclick();
  assert.equal(P.crFerocity,3);assert.equal(P.pixelTheme,lookPixels('Candy'));

  // Special names are stored as own properties and only our new entry is removed.
  dom['#presetName'].value='__proto__';dom['#presetSave'].onclick();
  assert.ok(Object.hasOwn(JSON.parse(localStorage.getItem(STORE_KEY)),'__proto__'));
  assert.equal(select.value,'saved:__proto__');dom['#presetDel'].onclick();
  assert.deepEqual(JSON.parse(localStorage.getItem(STORE_KEY)),initial);
  select.value='saved:FACTORY';dom['#presetDel'].onclick();
  assert.ok(select.options.some(o=>o.value==='FACTORY'));
  assert.equal(Object.hasOwn(JSON.parse(localStorage.getItem(STORE_KEY)),'FACTORY'),false);
  localStorage.fail=true;dom['#presetName'].value='not-written';dom['#presetSave'].onclick();
  assert.match(lastToast,/storage is unavailable/i);
`,{assert},{timeout:10000});
console.log('Biome preset checks passed: 14 recipes, locks, preserved worlds and saved-name collisions.');
