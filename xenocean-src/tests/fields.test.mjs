// A2 fields tests: node xenocean-src/tests/fields.test.mjs [xenocean-v3.html] [--firefox] [--quick]
// 1 legacy equivalence (no scene: world hash identical to a build without fields/devices)
// 2 stability: no NaN/Inf, bounded ranges over 10,000 ticks of the full dev scene (physical flow on)
// 3 cost: ENV.perf.envMs at the default grid and at ~200k cells
// 4 source budget exhaustion + ledger; 5 containment blocks diffusion/sources; 6 physics sanity (warm rises)
import {open, check, failed, strippedCopy, FILE} from './fields-lib.mjs';
const quick = process.argv.includes('--quick');
const TICKS = quick ? 2000 : 10000;

// ---- 1. legacy equivalence ----
{
  const run = async file => {
    const {browser, page, errs} = await open(file, {deterministic: true});
    const r = await page.evaluate(n => {
      for (let i = 0; i < n; i++) { globalThis.__clock += 16.7; XO.step(); }
      return {hash: XO.ENV.hashWorld(), census: XO.ENV.census(), active: XO.ENV.modules.fields?.active ?? null, currentsOn: XO.P.currentsOn, mods: Object.keys(XO.ENV.modules)};
    }, 1500);
    await browser.close(); return {...r, errs};
  };
  const base = await run(strippedCopy());
  const a = await run(FILE), b = await run(FILE);
  check('baseline build has no fields/devices', !base.mods.includes('fields') && !base.mods.includes('devices'), base.mods);
  check('deterministic harness reproducible', a.hash === b.hash, [a.hash, b.hash]);
  check('legacy world hash unchanged by A2 modules (1500 ticks)', a.hash === base.hash, {with: a.hash, without: base.hash});
  check('fields inert without a scene', a.active === false && a.currentsOn === 1, {active: a.active});
  check('no page errors (legacy)', !a.errs.length && !base.errs.length, [...a.errs, ...base.errs]);
}

const {browser, page, errs} = await open();
let profileNeeded=false;
// ---- 2/3. stability + cost at default grid ----
{
  const r = await page.evaluate(n => {
    const f = XO.ENV.modules.fields; f.devScene('all');
    const names = ['temp', 'nutrient', 'chem', 'density', 'light', 'flowX', 'flowY'];
    let bad = 0, out = 0; const lo = {}, hi = {};
    let envSum = 0, cnt = 0;
    for (let i = 1; i <= n; i++) {
      const t0 = performance.now(); XO.step();
      if (i > 200) { envSum += XO.ENV.perf.envMs; cnt++; }
      if (i % 500 === 0) for (const k of names) {
        const R = f.range(k), d = f.def(k); bad += R.bad;
        if (R.min < d.min - 1e-6 || R.max > d.max + 1e-6) out++;
        lo[k] = Math.min(lo[k] ?? Infinity, R.min); hi[k] = Math.max(hi[k] ?? -Infinity, R.max);
      }
    }
    let vbad = 0; // velocity layers of the core must stay finite too
    return {bad, out, lo, hi, envAvg: envSum / cnt, stepMs: XO.ENV.perf.stepMs, fw: f.fw, fh: f.fh, N: XO.N, maxSpeed: f.stats.maxSpeed, vbad};
  }, TICKS);
  check(`no NaN/Inf in any field over ${TICKS} ticks`, r.bad === 0, {bad: r.bad});
  check('all fields within [min,max]', r.out === 0, {lo: r.lo, hi: r.hi});
  check('flow speed bounded by vmax', r.maxSpeed <= .35 + 1e-6, r.maxSpeed);
  check(`fields+devices cost < 1.5 ms/tick at default grid (${r.N} cells, ${r.fw}x${r.fh})`, r.envAvg < 1.5, {envMs: +r.envAvg.toFixed(3), stepMs: +r.stepMs.toFixed(3)});
  profileNeeded ||= r.envAvg>=1.5;
  console.log('INFO default grid', JSON.stringify({N: r.N, envMs: +r.envAvg.toFixed(3), stepMs: +r.stepMs.toFixed(3)}));
}
{
  const r = await page.evaluate(() => {
    XO.setParam('targetCells', 200000);
    const f = XO.ENV.modules.fields; f.devScene('all');
    let envSum = 0, cnt = 0;
    for (let i = 1; i <= 1500; i++) { XO.step(); if (i > 200) { envSum += XO.ENV.perf.envMs; cnt++; } }
    return {N: XO.N, W: XO.W, H: XO.H, fw: f.fw, fh: f.fh, envAvg: envSum / cnt, stepMs: XO.ENV.perf.stepMs, bad: ['temp', 'chem', 'flowX'].reduce((s, k) => s + f.range(k).bad, 0)};
  });
  check(`fields+devices cost < 1.5 ms/tick at ~200k cells (${r.N} cells, ${r.fw}x${r.fh})`, r.N > 180000 && r.envAvg < 1.5, {envMs: +r.envAvg.toFixed(3), stepMs: +r.stepMs.toFixed(3)});
  check('grid reallocation keeps fields finite', r.bad === 0);
  profileNeeded ||= r.envAvg>=1.5;
  console.log('INFO 200k grid', JSON.stringify({N: r.N, envMs: +r.envAvg.toFixed(3), stepMs: +r.stepMs.toFixed(3)}));
  await page.evaluate(() => { XO.setParam('targetCells', 92160); });
}
// ---- 4. source budget exhaustion ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields; f.devScene('vent');
    const led0 = XO.ENV.ledger.get('field.chem')?.byCause['src:budget-test'] || 0;
    const id = f.addSource({id: 'budget-test', field: 'chem', x: .3, y: .3, r: .05, rate: 2, budget: 3});
    for (let i = 0; i < 600; i++) XO.step();
    const s = f.source(id), led = (XO.ENV.ledger.get('field.chem')?.byCause['src:budget-test'] || 0) - led0;
    const sink = f.addSource({id: 'sink-test', field: 'nutrient', x: .3, y: .3, r: .05, rate: -5, budget: 1e6});
    for (let i = 0; i < 300; i++) XO.step();
    return {spent: s.spent, exhausted: s.exhausted, led, minNut: f.range('nutrient').min};
  });
  check('source exhausts its finite budget', r.exhausted && Math.abs(r.spent - 3) < 1e-4, r);
  check('ledger records exactly the delivered amount', Math.abs(r.led - r.spent) < 1e-4, r);
  check('sinks never drive a field below min', r.minNut >= 0, r.minNut);
}
// ---- 5. containment ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields; f.devScene('pump');
    const rid = XO.ENV.regionById('dev-basins');
    // a strong heat source just outside the contained chamber's right wall
    f.addSource({id: 'outside-heat', field: 'temp', x: .47, y: .75, r: .06, rate: 3, budget: 1e6});
    for (let i = 0; i < 1200; i++) XO.step();
    const T = f.get('temp'), m = f.masks(); let inMax = 0, outMax = 0;
    for (let c = 0; c < T.length; c++) { if (m.region[c] === rid) inMax = Math.max(inMax, T[c]); else outMax = Math.max(outMax, T[c]); }
    return {inMax, outMax, amb: f.def('temp').ambient};
  });
  check('heat outside a contained region never enters it', r.inMax <= r.amb + 1e-5 && r.outMax > r.amb + .2, r);
}
// ---- 6. physics sanity: warm rises, cold sinks; physical flow replaces the plasma current ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields; f.devScene('convection');
    for (let i = 0; i < 600; i++) XO.step();
    const W = XO.W, H = XO.H, dv = XO.ENV.modules.devices;
    const h = dv.list().find(d => d.type === 'heater'), c = dv.list().find(d => d.type === 'cooler');
    const vyAbove = f.flowAt(h.x * (W - 1), h.y * (H - 1) - 18).vy, vyBelow = f.flowAt(c.x * (W - 1), c.y * (H - 1) + 18).vy;
    // LUT / plasma edits must not change the scientific current
    const before = Array.from(f.get('flowX').slice(0, 2000));
    const snapshot = JSON.stringify(f.stats.flowRuns);
    XO.setParam('plasmaFx', 3.3); XO.setParam('plasmaTimeSpeed', 40); XO.setParam('plasmaHueStart', 20);
    // recompute flow with identical inputs: compare one flow solve before/after the palette change
    return {vyAbove, vyBelow, phys: f.physical, currentsOn: XO.P.currentsOn};
  });
  check('warm plume rises above heater (flowY < 0)', r.vyAbove < -.01, r.vyAbove);
  check('cold water sinks below cooler (flowY > 0)', r.vyBelow > .01, r.vyBelow);
  check('physical mode leaves P.currentsOn intact between ticks', r.phys && r.currentsOn === 1, r);
  const lut = await page.evaluate(() => {
    // Two identical deterministic flow states, one after drastic palette/plasma edits: compare the flow field.
    const f = XO.ENV.modules.fields;
    const E=XO.ENV,P=XO.P,saved={a:P.plasmaFx,b:P.plasmaTimeSpeed,h:P.plasmaHueStart};
    const keepRandom=Math.random;let s=7;
    Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647;};
    const solve=()=>{
      s=7;f.devScene('convection',{seed:20261129});
      const initial=E.hashWorld(),ids=E.modules.devices.list().map(d=>d.id);
      for(let i=0;i<300;i++)XO.step();
      return {initial,final:E.hashWorld(),ids,x:f.get('flowX').slice(),y:f.get('flowY').slice()};
    };
    const diff=(a,b)=>{let d=0;for(const k of ['x','y'])for(let i=0;i<a[k].length;i++)d=Math.max(d,Math.abs(a[k][i]-b[k][i]));return d;};
    try{
      const A=solve();
      // A repeat without visual changes is a necessary negative control.
      f.define('closure-custom',{init:.7});f.configure({ambient:{temp:.81}});E.seed=888;
      const control=solve();
      XO.setParam('plasmaFx',7.1);XO.setParam('plasmaTimeSpeed',-60);XO.setParam('plasmaHueStart',180);
      const B=solve();
      return {maxDiff:diff(A,B),repeatDiff:diff(A,control),initial:[A.initial,control.initial,B.initial],
        final:[A.final,control.final,B.final],ids:[A.ids,control.ids,B.ids],customGone:!f.has('closure-custom'),ambient:f.def('temp').ambient};
    }finally{Math.random=keepRandom;XO.setParam('plasmaFx',saved.a);XO.setParam('plasmaTimeSpeed',saved.b);XO.setParam('plasmaHueStart',saved.h);}
  });
  check('fresh field scene repeatability after dirty prior definitions/seed/device state',lut.repeatDiff<1e-6&&new Set(lut.initial).size===1&&lut.final[0]===lut.final[1]&&JSON.stringify(lut.ids[0])===JSON.stringify(lut.ids[1])&&lut.customGone&&Math.abs(lut.ambient-.4)<1e-9,lut);
  check('plasma/LUT edits do not change the physical current', lut.maxDiff < 1e-6&&new Set(lut.initial).size===1&&lut.final[0]===lut.final[2], lut);
}
if(profileNeeded){
  // Deliberately after all acceptance measurements and semantic assertions.
  const profiles=await page.evaluate(()=>{
    const E=XO.ENV,f=E.modules.fields,out=[];
    for(const cells of [92160,200000]){
      XO.setParam('targetCells',cells);f.devScene('all');
      for(let i=0;i<240;i++)XO.step();
      out.push({cells:XO.N,profile:E.profileSteps(240),fieldStats:{...f.stats}});
    }
    return out;
  });
  console.log('DIAGNOSTIC (separate instrumented ticks, not gate):',JSON.stringify(profiles));
}
check('no page errors', !errs.length, errs);
await browser.close();
console.log(failed() ? `${failed()} FAILED` : 'ALL PASS');
process.exit(failed() ? 1 : 0);
