// A2 devices tests: node xenocean-src/tests/devices.test.mjs [xenocean-v3.html] [--firefox]
import {open, check, failed} from './fields-lib.mjs';
const {browser, page, errs} = await open();

// Close the world to every legacy water source/sink so pump conservation can be checked exactly.
const CLOSED = `XO.applyValues({coolantTrickleOn:0, coolantEvapRate:0, crOn:0, rainPerTick:0});`;
const countWater = `(() => { let n = 0, r = 0; const w = XO.world, R = XO.envRegion, rid = XO.ENV.regionById('dev-basins'); for (let i = 0; i < XO.N; i++) if (w[i] === XO.T.WATER) { n++; if (R[i] === rid) r++; } return {n, r}; })()`;

// ---- pump: exact conservation, valve gating, depletion ----
{
  const r = await page.evaluate(`(() => {
    ${CLOSED}
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('pump');
    const p = dv.list().find(d => d.type === 'pump'), v = dv.get('dev-valve');
    const w0 = ${countWater}; const right0 = (() => { let n = 0; const xs = Math.round(.25 * (XO.W - 1)); for (let i = 0; i < XO.N; i++) if (XO.world[i] === XO.T.WATER && (i % XO.W) > xs && XO.envRegion[i] === XO.ENV.regionById('dev-basins')) n++; return n; })();
    const samples = []; let gatedMoves = 0, prevMoved = 0;
    for (let i = 0; i < 2400; i++) {
      XO.step();
      if (v.pos === 0 && p.moved > prevMoved) gatedMoves += p.moved - prevMoved;
      prevMoved = p.moved;
      if (i % 400 === 0) samples.push(${countWater}.n);
    }
    const w1 = ${countWater};
    const right1 = (() => { let n = 0; const xs = Math.round(.25 * (XO.W - 1)); for (let i = 0; i < XO.N; i++) if (XO.world[i] === XO.T.WATER && (i % XO.W) > xs && XO.envRegion[i] === XO.ENV.regionById('dev-basins')) n++; return n; })();
    return {w0, w1, samples, moved: p.moved, right0, right1, gatedMoves, ledger: XO.ENV.ledger.get('water.transfer')?.total, valveStates: v.state, desc: dv.describe(p.id)};
  })()`);
  check('pump moved water', r.moved > 100, {moved: r.moved});
  check('pump conserves water exactly (world total unchanged)', r.w0.n === r.w1.n && r.samples.every(n => n === r.w0.n), {before: r.w0, after: r.w1, samples: r.samples});
  check('pumped water arrives in the outlet basin', r.right1 - r.right0 >= r.moved * .9, {right0: r.right0, right1: r.right1});
  check('closed valve stops the pump circuit', r.gatedMoves === 0, r.gatedMoves);
  check('transfer ledger matches moves', r.ledger === r.moved, {ledger: r.ledger});
  check('describe() returns an inspector record', r.desc && r.desc.lines.length >= 2 && r.desc.region === 'dev-basins' && r.desc.contained, r.desc);
}
// ---- containment: outlet outside a contained region is never used ----
{
  const r = await page.evaluate(`(() => {
    ${CLOSED}
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('pump');
    const leak = dv.place('pump', {id: 'leak', x: .12, y: .86, to: {x: .7, y: .5}, r: .03, rate: 30, region: 'dev-basins'});
    const lamp = dv.place('lamp', {id: 'probe-lamp', x: .24, y: .3, r: .5, angle: Math.PI / 2, cone: .6, intensity: 2});
    const w0 = ${countWater};
    for (let i = 0; i < 600; i++) XO.step();
    const w1 = ${countWater};
    const L = f.get('light'), m = f.masks(), rid = XO.ENV.regionById('dev-basins');
    // light inside the contained basin region comes from the sky only (lamp emitter cannot cross containment)
    let lampInside = 0; dv.toggle('probe-lamp', false); for (let i = 0; i < 12; i++) XO.step();
    const sky = L.slice(); dv.toggle('probe-lamp', true); for (let i = 0; i < 12; i++) XO.step();
    for (let c = 0; c < L.length; c++) if (m.region[c] === rid) lampInside = Math.max(lampInside, L[c] - sky[c]);
    let lampOutside = 0; for (let c = 0; c < L.length; c++) if (m.region[c] !== rid) lampOutside = Math.max(lampOutside, L[c] - sky[c]);
    return {leakMoved: leak.moved, leakState: leak.state, regionWater: [w0.r, w1.r], lampInside, lampOutside};
  })()`);
  check('pump cannot export water across a containment boundary', r.leakMoved === 0 && r.leakState === 'outlet blocked' && r.regionWater[0] === r.regionWater[1], r);
  check('lamp light does not cross containment', r.lampInside < 1e-3 && r.lampOutside > .3, r);
}
// ---- vent: heat + chem plume, cyclic valve, chimney precipitation ledger ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('vent');
    const v = dv.list().find(d => d.type === 'vent'); const states = new Set(); let minE = Infinity, maxE = 0, boundedPlume=true, emitted=0, output=0;
    for (let i = 0; i < 4200; i++) { XO.step(); states.add(v.state); minE = Math.min(minE, v.energy); maxE = Math.max(maxE, v.energy); boundedPlume&&=v.plumeScale>=0&&v.plumeScale<=1; emitted+=v.plumeScale; output+=v.level; }
    let mineral = 0; const MIN = XO.ENV.SUB.MINERAL; for (let i = 0; i < XO.N; i++) if (XO.world[i] === XO.T.ROCK && XO.envSub[i] === MIN) mineral++;
    const x = v.x * (XO.W - 1), y = v.y * (XO.H - 1);
    return {deposited: v.deposited, mineral, ledger: XO.ENV.ledger.get('mineral')?.total, states: [...states], minE, maxE,
      tNear: f.at('temp', x, y - 6), tFar: f.at('temp', 20, 20), cNear: f.at('chem', x, y - 6), cFar: f.at('chem', 20, 20),
      outlet:{heat:f.source(v.srcT),chem:f.source(v.srcC),baseY:v.y},
      heatLedger:XO.ENV.ledger.get('field.temp')?.byCause['vent:'+v.id],boundedPlume,emitted,output,jet:f.emitters().find(e=>e.id===v.em)?.scale,level:v.level,plume:v.plumeScale,
      throat:v.chimney.every(i=>i%XO.W!==Math.round(x)||Math.floor(i/XO.W)<Math.round(f.source(v.srcT).y*(XO.H-1))-2||Math.floor(i/XO.W)>Math.round(y))};
  });
  check('vent heats and enriches its plume', r.tNear > r.tFar + .1 && r.cNear > r.cFar + .1, r);
  check('vent heat and chemistry originate above the base with finite source budgets',r.outlet.heat.y<r.outlet.baseY&&r.outlet.chem.y===r.outlet.heat.y&&r.outlet.heat.spent>0&&r.outlet.heat.spent<=r.outlet.heat.budget&&Math.abs(r.heatLedger-r.outlet.heat.spent)<1e-6,r.outlet);
  check('residual plume is bounded by valve output history, and sealed jet is off',r.boundedPlume&&r.emitted<=r.output+1e-6&&r.level===0&&r.jet===0&&r.plume>0,r);
  check('chimney does not block the protected outlet throat',r.throat,r);
  check('vent cycles open/sealed with pressure depletion and recharge', r.states.includes('venting') && r.states.some(s => s.startsWith('sealed')) && r.maxE - r.minE > 20, {states: r.states, minE: r.minE, maxE: r.maxE});
  check('chimney grows as ledgered mineral cells (capped)', r.deposited > 3 && r.deposited <= 70 && r.ledger === r.deposited && r.mineral >= r.deposited, r);
}
// ---- injector (seed budget), sluice conservation, shutter, lamp → seeds ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('lamp');
    XO.applyValues({crOn: 0});
    const inj = dv.place('injector', {id: 'seeder', x: .5, y: .3, mode: 'seed', rate: 4, budget: 12, r: .03});
    const sl = dv.place('sluice', {id: 'gate', x: .3, y: .6, len: .15, orient: 'v', travel: .05});
    const total0 = sl.present + sl.stock;
    for (let i = 0; i < 400; i++) XO.step();
    const seedLedger = XO.ENV.ledger.get('seed')?.total;
    dv.toggle('gate', false); for (let i = 0; i < 600; i++) XO.step();
    const opened = {present: sl.present, stock: sl.stock, state: sl.state};
    dv.toggle('gate', true); for (let i = 0; i < 600; i++) XO.step();
    const closed = {present: sl.present, stock: sl.stock, state: sl.state};
    // lamp feeds sun[] to seeds inside its cone; shutter blocks light below it
    const lamp = dv.list().find(d => d.type === 'lamp'), sh = dv.list().find(d => d.type === 'shutter');
    let lit = lamp.lit;
    const below = (sh.x) * (XO.W - 1), by = sh.y * (XO.H - 1) + 8;
    dv.set(sh.id, {cycle: null}); dv.toggle(sh.id, false); for (let i = 0; i < 200; i++) XO.step(); const Lopen = f.at('light', below, by);
    dv.toggle(sh.id, true); for (let i = 0; i < 200; i++) XO.step(); const Lclosed = f.at('light', below, by);
    return {placed: inj.placed, injState: inj.state, seedLedger, total0, opened, closed, lit, Lopen, Lclosed, lampState: lamp.state};
  });
  check('seed injector stops at its budget; ledger matches', r.placed === 12 && r.injState === 'empty' && r.seedLedger === 12, r);
  check('sluice retracts and re-extends without creating cells', r.opened.present === 0 && r.opened.present + r.opened.stock === r.total0 && r.closed.present + r.closed.stock === r.total0 && r.closed.present > 0, r);
  check('shutter occludes the lamp beam', r.Lclosed < r.Lopen * .5 && r.Lopen > .15, {open: r.Lopen, closed: r.Lclosed});
}
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('lamp'); XO.applyValues({crOn: 0});
    const lamp = dv.list().find(d => d.type === 'lamp');
    // sprinkle seeds into the cone, then count how many receive photon energy
    const cx = Math.round(lamp.x * (XO.W - 1)), cy = Math.round(lamp.y * (XO.H - 1));
    const ids = []; for (let k = 0; k < 20; k++) { const x = cx - 10 + k, y = cy + 30; const i = x + y * XO.W; if (XO.world[i] === 0) { XO.world[i] = XO.T.SEED; ids.push(i); } }
    XO.applyValues({gravSolid: 0}); for (let i = 0; i < 16; i++) XO.step(); XO.applyValues({gravSolid: .115});
    return {lit: lamp.lit, seedsWithSun: ids.filter(i => XO.sun[i] > 0 || XO.world[i] !== XO.T.SEED).length};
  });
  check('lamp delivers legacy photon energy (sun[]) to seeds in its cone', r.lit > 0, r);
}
// ---- toggle / setRate / at / remove; legacy reset clears devices and deactivates fields ----
{
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields, dv = XO.ENV.modules.devices; f.devScene('convection');
    const h = dv.list().find(d => d.type === 'heater');
    const hit = dv.at(h.x * (XO.W - 1) + 1, h.y * (XO.H - 1));
    dv.setRate(h.id, .1); const rate = f.source(h.src).rate;
    dv.toggle(h.id, false); for (let i = 0; i < 20; i++) XO.step(); const st = h.state;
    XO.ENV.legacySetup();
    return {hit: hit && hit.id === h.id, rate, st, after: dv.list().length, active: f.active, phys: f.physical, srcs: f.sources().length};
  });
  check('at() hit-test, setRate and toggle work', r.hit && Math.abs(r.rate - .1) < 1e-9 && r.st === 'off', r);
  check('generic reboot removes devices and returns fields to inert', r.after === 0 && !r.active && !r.phys && r.srcs === 0, r);
}
check('no page errors', !errs.length, errs);
await browser.close();
console.log(failed() ? `${failed()} FAILED` : 'ALL PASS');
process.exit(failed() ? 1 : 0);
