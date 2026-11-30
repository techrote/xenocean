// A3 spatial era tests. Usage: node xenocean-src/tests/eras.test.mjs [--firefox] [--shots C:/temp/xo-notes]
import {args, build, open, check, done} from './eco-harness.mjs';
import path from 'node:path';

const firefox = args.includes('--firefox');
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const full = build();
const s = await open(full, {firefox});
const {page} = s;
const shot = async name => { if (shots) { await page.evaluate(() => XO.render()); await page.screenshot({path: path.join(shots, `a3-era-${name}${firefox ? '-ff' : ''}.png`)}); } };

// shared in-page helpers
await page.evaluate(() => {
  globalThis.A3 = {
    run(n, eraOnly = false) { XO.paused = false; for (let k = 0; k < n; k++) { if (eraOnly) XO.ENV.emit('postStep', 1 / 60); else XO.step(); if (k % 120 === 0) XO.render(); } XO.paused = true; },
    grow() { // populate the legacy tank with plants and actors so eras have something to work on
      // fill the open tank below 35% depth with coolant (outside dry regions) so swimmers can drink
      const eco = XO.ENV.modules.ecology;
      for (let i = Math.floor(XO.H * .35) * XO.W; i < XO.N; i++) if (XO.world[i] === XO.T.EMPTY && !eco.isDry(i)) XO.world[i] = XO.T.WATER;
      for (let x = 12; x < XO.W - 12; x += 9) PlayerAPI.plant(x, undefined, [0, 2, 3, 4, 8, 9, 1, 5][(x / 9 | 0) % 8]);
      A3.run(900);
      for (let k = 0; k < 40; k++) PlayerAPI.critter(10 + Math.random() * (XO.W - 20), XO.H * (.3 + .55 * Math.random()));
    },
    L: () => XO.ENV.modules.eras.dev.layers(),
    snap() { const L = A3.L(); return {world: XO.world.slice(), vx: L.vx.slice(), vy: L.vy.slice(), prot: XO.envProt.slice()}; },
  };
});

// ---------------------------------------------------------------- 1. legacy: no scene => no automatic events, ever
{
  const r = await page.evaluate(() => { A3.run(3000); const i = XO.ENV.modules.eras.inspect(); return {active: i.active.length, history: i.history.length}; });
  check('legacy (no scene): 3000 ticks, scheduler never starts an event', r.active === 0 && r.history === 0, r);
}

// ---------------------------------------------------------------- 2. exact locality (eras-only ticks, physics frozen)
{
  const r = await page.evaluate(() => {
    const E = XO.ENV, eras = E.modules.eras;
    const d = eras.dev.legacyRegions({wall: true});
    A3.grow();
    const sid = eras.sanctuary.add(d.mid + 20, Math.round(XO.H * .55), d.mid + 60, XO.H - 1);
    const before = A3.snap();
    const ev = eras.trigger('disturbance-patch', {region: 'right', fraction: .22});
    if (!ev) return {err: eras.lastError()};
    const id = ev.id, total = ev.total, info0 = eras.inspect(id);
    const fp = new Set(info0.cells);
    let ticks = 0; while (eras.active().length && ticks < 10000) { A3.run(1, true); ticks++; }
    const fin = eras.inspect(id);
    const L = A3.L();
    let outside = 0, outsideV = 0, inside = 0, prot = 0, sanctTouched = 0, foreign = 0, inSanct = 0, inRefuge = 0;
    for (let i = 0; i < XO.N; i++) {
      const changed = XO.world[i] !== before.world[i];
      const vchg = L.vx[i] !== before.vx[i] || L.vy[i] !== before.vy[i];
      if (fp.has(i)) { if (changed) inside++; if (eras.sanctuary.has(i)) inSanct++; if (XO.envRegion[i] !== d.right) foreign++; if (XO.envRegion[i] === d.refuge) inRefuge++; }
      else { if (changed) outside++; if (vchg) outsideV++; }
      if (before.prot[i] && (changed || !XO.envProt[i])) prot++;
      if (eras.sanctuary.has(i) && changed) sanctTouched++;
    }
    eras.sanctuary.remove(sid);
    return {id, total, simSec: ticks / 60, selected: info0.footprint.selected, eligible: info0.footprint.eligible, fraction: info0.footprint.fraction,
      inside, reportedChanged: fin.changed, outside, outsideV, prot, sanctTouched, inSanct, inRefuge, foreign, state: fin.state, stats: fin.stats, ledger: E.diag().ledger};
  });
  if (r.err) check('locality: event started', false, r);
  else {
    check('locality: footprint is 10-35% of eligible habitat of one region, excludes sanctuary/refuge/protected', r.fraction >= .1 && r.fraction <= .35 && !r.inSanct && !r.inRefuge && !r.foreign,
      {selected: r.selected, eligible: r.eligible, fraction: r.fraction});
    check('locality: zero cells changed outside the footprint (world + velocities, physics frozen)', r.outside === 0 && r.outsideV === 0,
      {outsideWorld: r.outside, outsideVel: r.outsideV, insideChanged: r.inside, reportedChanged: r.reportedChanged});
    check('locality: selected area vs actually changed cells reported separately', r.reportedChanged === r.inside && r.inside > 0 && r.inside < r.selected, {selected: r.selected, changed: r.inside});
    check('locality: protected wall + user sanctuary intact', r.prot === 0 && r.sanctTouched === 0, {prot: r.prot, sanct: r.sanctTouched});
    check('locality: event completes within its declared duration', r.state === 'done' && r.simSec <= r.total + 2 / 60, {simSec: +r.simSec.toFixed(2), total: r.total});
    check('locality: matter recorded in ledger (retire -> seed bank / remineralised), seeds placed', r.stats.retiredPlants + r.stats.seedBanked > 0 && (r.ledger.nutrient || 0) === r.stats.retiredPlants,
      {stats: r.stats, ledger: r.ledger});
  }
}

// ---------------------------------------------------------------- 3. full physics: thermal front, survivors, outside-change vs control
{
  const r = await page.evaluate(async () => {
    const E = XO.ENV, eras = E.modules.eras, eco = E.modules.ecology;
    eras.dev.clear();
    const d = eras.dev.legacyRegions({wall: true});
    A3.grow();
    const T = 60 * 30;   // control window
    const outsideDiff = (a, mask) => { let n = 0; for (let i = 0; i < XO.N; i++) if (!mask[i] && XO.world[i] !== a[i]) n++; return n; };
    const ev = eras.trigger('thermal-front', {region: 'right', fraction: .2, transition: 12, recovery: 18});
    if (!ev) return {err: eras.lastError()};
    const id = ev.id; const info = eras.inspect(id);
    // footprint + 3-cell margin
    const mask = new Uint8Array(XO.N);
    for (const i of info.cells) { const x = i % XO.W, y = (i / XO.W) | 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < XO.W && yy < XO.H) mask[xx + yy * XO.W] = 1; } }
    eras.cancel(id, 'restart');
    // control window (same mask, no event)
    let w0 = XO.world.slice(); A3.run(T); const control = outsideDiff(w0, mask);
    // event window
    const actors0 = new Set(XO.crActors.filter(c => !c.dead && !c.fade));
    const ev2 = eras.trigger('thermal-front', {region: 'right', x: info.footprint.bbox[0] + 4, y: XO.H * .7, fraction: .2, transition: 12, recovery: 18, force: true});
    if (!ev2) return {err: 'second ' + eras.lastError()};
    const info2 = eras.inspect(ev2.id);
    const mask2 = new Uint8Array(XO.N);
    for (const i of info2.cells) { const x = i % XO.W, y = (i / XO.W) | 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < XO.W && yy < XO.H) mask2[xx + yy * XO.W] = 1; } }
    w0 = XO.world.slice();
    let ticks = 0, tempIn = null;
    XO.paused = false;
    while (eras.active().length && ticks < 60 * 80) { XO.step(); ticks++; if (ticks === Math.round(60 * 6)) { const c = info2.cells[info2.cells.length >> 1]; tempIn = eco.sample('temp', c % XO.W, (c / XO.W) | 0); } if (ticks % 120 === 0) XO.render(); }
    XO.paused = true;
    const withEvent = outsideDiff(w0, mask2);
    const fin = eras.inspect(ev2.id);
    const survivors = [...actors0].filter(c => !c.dead && !c.fade).length, liveEnd = XO.crActors.filter(c => !c.dead && !c.fade).length;
    let keptIn = 0; for (const i of info2.cells) { const t = XO.world[i]; if (t >= 4 && t !== 8) keptIn++; }
    let plantsOutside = 0; for (let i = 0; i < XO.N; i++) { const t = XO.world[i]; if (!mask2[i] && t >= 5 && t !== 8) plantsOutside++; }
    return {control, withEvent, ticks: ticks, total: fin.total, state: fin.state, survivors, liveEnd, keptIn, actors0: actors0.size, plantsOutside, stats: fin.stats, changed: fin.changed,
      selected: fin.footprint.selected, tempIn, tempAfter: eco.sample('temp', info2.cells[0] % XO.W, (info2.cells[0] / XO.W) | 0)};
  });
  if (r.err) check('thermal-front: started', false, r);
  else {
    check('thermal-front: outside footprint+margin changes stay at normal-physics level (event vs control window)', r.withEvent <= r.control * 1.5 + 200,
      {control: r.control, withEvent: r.withEvent, note: 'cells changed by ordinary physics outside footprint+3 over the same number of ticks'});
    check('thermal-front: finished within duration', r.state === 'done' && r.ticks / 60 <= r.total + 2 / 60, {sec: +(r.ticks / 60).toFixed(2), total: r.total});
    check('thermal-front: survivors exist (actors alive, plants outside, growth/seed bank kept inside footprint)', r.liveEnd > 0 && r.plantsOutside > 0 && r.keptIn > 0,
      {survivorsOfInitial: r.survivors, initial: r.actors0, liveEnd: r.liveEnd, plantsOutside: r.plantsOutside, keptInFootprint: r.keptIn, retired: r.stats.retired, migrated: r.stats.migrated});
    check('thermal-front: local temperature front applied during event and released afterwards', r.tempIn !== null && Math.abs(r.tempIn - .5) > .05 && Math.abs(r.tempAfter - .5) < 1e-9,
      {tempDuring: r.tempIn, tempAfter: r.tempAfter, changed: r.changed, selected: r.selected, stats: r.stats});
  }
}

// Integrated fields must be sampled only when active; a temporary modifier is
// relative to the live field rather than the inactive proxy's nominal .5.
{
  const r=await page.evaluate(()=>{
    const E=XO.ENV,eco=E.modules.ecology,F=E.modules.fields;
    E.legacySetup();
    const x=Math.floor(XO.W/2),y=Math.floor(XO.H/2);
    const proxy=eco.sample('temp',x,y),inactive=eco.hasFields();
    F.activate(true,{ambient:{temp:.23}});
    const baseline=F.at('temp',x,y),before=eco.sample('temp',x,y);
    const off=eco.addModifier('temp',()=>.21),during=eco.sample('temp',x,y);
    off();const after=eco.sample('temp',x,y);
    E.legacySetup();const reset=eco.sample('temp',x,y);
    return {proxy,inactive,baseline,before,during,after,reset};
  });
  check('thermal modifier uses active field and cleans up; inactive fields use legacy proxy',
    r.proxy===.5&&!r.inactive&&Math.abs(r.before-r.baseline)<1e-9&&Math.abs(r.during-r.baseline-.21)<1e-9&&Math.abs(r.after-r.baseline)<1e-9&&r.reset===.5,r);
}

// ---------------------------------------------------------------- 4. overlap / busy / clamp / legacy era coupling
{
  const r = await page.evaluate(() => {
    const E = XO.ENV, eras = E.modules.eras;
    eras.dev.clear(); eras.dev.legacyRegions({wall: true}); A3.grow();
    const a = eras.trigger('disturbance-patch', {region: 'right', fraction: .9});
    const busy = eras.trigger('recolonise', {region: 'right', force: true}); const busyErr = eras.lastError();
    const refuge = eras.trigger('recolonise', {region: 'refuge'}); const refugeErr = eras.lastError();
    const era0 = XO.P.eraOn && XO.P.crOn ? 'on' : 'off';
    const wipe0 = XO.P.eraWipeFraction;
    const b = eras.trigger('recolonise', {region: 'left', legacyEra: true});
    let overlap = 0; const ca = new Set(eras.inspect(a.id).cells); for (const i of eras.inspect(b.id).cells) if (ca.has(i)) overlap++;
    const fa = eras.inspect(a.id).footprint;
    const out = {clampFraction: fa.fraction, busy: !!busy, busyErr, refuge: !!refuge, refugeErr, overlap, legacyEra: eras.inspect(b.id).legacyEra, era0, wipeUnchanged: XO.P.eraWipeFraction === wipe0};
    eras.cancelAll();
    return out;
  });
  check('clamp: requested fraction .9 is clamped to <= .35 of eligible habitat', r.clampFraction <= .35 + 1e-9, {fraction: r.clampFraction});
  check('one event per region; refuge regions never selected', !r.busy && r.busyErr === 'region busy' && !r.refuge, r);
  check('concurrent events in different regions never overlap', r.overlap === 0, {overlap: r.overlap});
  check('legacy actor-role era optionally advanced; eraWipeFraction untouched', r.wipeUnchanged && (r.era0 === 'off' || !!r.legacyEra), {legacyEra: r.legacyEra, era: r.era0});
}

// ---------------------------------------------------------------- 5. scheduler + director admission + cancel on scene switch
{
  const r = await page.evaluate(() => {
    const E = XO.ENV, eras = E.modules.eras;
    eras.dev.clear();
    eras.dev.legacyRegions({scene: true, eras: {kinds: ['disturbance-patch', 'thermal-front'], cooldown: 6, transition: [8, 8], recovery: [15, 15], maxActive: 1}});
    // director saturated: 3 live events => scheduler must wait
    const realActive = Player.active; Player.active = () => [{}, {}, {}];
    A3.grow(); A3.run(60 * 15);
    const whileBusy = eras.inspect().active.length + eras.history().filter(h => h.auto).length;
    Player.active = realActive;
    A3.run(60 * 40);
    const ins = eras.inspect();
    const autos = [...ins.active, ...ins.history].filter(h => h.auto);
    // cancel on scene switch: legacy reset emits sceneUnload
    const running = eras.active().length || (eras.trigger('thermal-front', {force: true}) ? 1 : 0);
    A3.run(60);
    XO.setup();
    let owned = 0; for (let i = 0; i < XO.N; i++) if (eras.ownerAt(i)) owned++;
    const after = eras.inspect();
    const temp = E.modules.ecology.sample('temp', 300, 200);
    const h0 = after.history.length;
    A3.run(60 * 20);
    return {whileBusy, autos: autos.length, kinds: autos.map(a => a.kind), running, activeAfter: after.active.length, owned, lastState: after.history[0]?.state,
      temp, staleHistory: eras.history().length - h0, activeLater: eras.active().length, scene: E.scene};
  });
  check('scheduler: waits while the Player director has 3 live events', r.whileBusy === 0, {whileBusy: r.whileBusy});
  check('scheduler: automatic spatial events start per scene.env.eras with cooldowns', r.autos >= 1, {autos: r.autos, kinds: r.kinds});
  check('cancel on scene switch: no active events, no owned cells, modifiers removed, no stale timers', r.running && r.activeAfter === 0 && r.owned === 0 && r.lastState === 'scene-switch' && r.temp === .5 && r.staleHistory === 0 && r.activeLater === 0,
    r);
}

await shot('pre');
// visual witness: before / preview / transform / after
if (shots) {
  await page.evaluate(() => { const eras = XO.ENV.modules.eras; eras.dev.clear(); eras.dev.legacyRegions({wall: true}); A3.grow(); A3.run(600); });
  await shot('1-before');
  await page.evaluate(() => { globalThis.A3.ev = XO.ENV.modules.eras.trigger('disturbance-patch', {region: 'right', fraction: .22, transition: 12, recovery: 20}); A3.run(40); });
  await shot('2-preview');
  await page.evaluate(() => A3.run(60 * 7));
  await shot('3-transform');
  await page.evaluate(() => { while (XO.ENV.modules.eras.active().length) A3.run(60); });
  await shot('4-after');
}
check('no page errors during era tests', !s.errors.length, s.errors.slice(0, 5));
await s.close();
done();
