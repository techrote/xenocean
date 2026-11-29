// A3 ecology policy tests. Usage: node xenocean-src/tests/ecology.test.mjs [--firefox] [--ticks 5000]
import {args, build, buildBaseline, open, check, done} from './eco-harness.mjs';

const firefox = args.includes('--firefox');
const TICKS = +(args[args.indexOf('--ticks') + 1] || 0) || 5000;
const full = build();

// ---------------------------------------------------------------- 1. legacy unchanged (no scene)
{
  const base = buildBaseline();
  const run = async file => {
    const s = await open(file, {deterministic: true, firefox});
    const r = await s.page.evaluate(() => {
      XO.paused = false;
      for (let k = 0; k < 2500; k++) {
        if (k === 100) document.getElementById('rain').click();
        if (k === 300) document.getElementById('surprise').click();
        if (k === 400) PlayerAPI.water(100, 60, 10, 1);
        if (k === 450) PlayerAPI.critter(200, 150);
        XO.step();
        if (k % 100 === 0) XO.render();
      }
      XO.paused = true;
      return {hash: XO.ENV.hashWorld(), census: XO.ENV.census(), actors: XO.crActors.length,
        actorHash: XO.crActors.map(c => c.s.id + ':' + c.x.toFixed(3) + ',' + c.y.toFixed(3)).join('|').length};
    });
    await s.close();
    return {r, errors: s.errors};
  };
  const a = await run(base), b = await run(full);
  check('legacy: world hash identical with/without ecology+eras (2500 ticks, rain+surprise+water+critter)', a.r.hash === b.r.hash && a.r.actors === b.r.actors,
    {baseline: a.r.hash, withModules: b.r.hash, actors: [a.r.actors, b.r.actors], water: [a.r.census[3], b.r.census[3]]});
  check('legacy: no page errors', !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].slice(0, 3));
}

const s = await open(full, {firefox});
const {page} = s;

// ---------------------------------------------------------------- 2. profiles
{
  const r = await page.evaluate(() => {
    const E = XO.ENV;
    const missing = [...XO.crTypes.map(t => t.id), ...XO.genome.map((_, i) => 'genome:' + i)].filter(k => !E.speciesProfiles.has(k));
    const sample = Object.fromEntries(['pixelfry', 'quasarmole', 'crystalcrab', 'genome:1', 'genome:33'].map(k => [k, E.speciesProfiles.get(k)]));
    return {missing, n: E.speciesProfiles.size, sample};
  });
  check('profiles: every critter type and genome has a species profile', r.missing.length === 0, {count: r.n, missing: r.missing});
  const dry=await page.evaluate(()=>{
    const E=XO.ENV,ids=['dustmule','pillarpede'];
    const types=()=>ids.map(id=>({id,weight:XO.crTypes.find(t=>t.id===id)?.spawnWeight,profile:E.speciesProfiles.get(id)}));
    const before=types();
    E.modules.eras.dev.legacyRegions({scene:true,wall:true});
    PlayerAPI.critter(20,20);const after=types();
    E.legacySetup();
    return {before,after,reset:types()};
  });
  check('late dry species have dry-only profiles and keep zero finite legacy spawn weights through admission/reset',
    [dry.before,dry.after,dry.reset].every(a=>a.every(t=>t.weight===0&&t.profile?.dry&&t.profile.aquatic===false&&t.profile.needsLiquid===false)),dry);
}

// shared in-page driver: runs ticks with rain, surprise, director auto and PlayerAPI.water pressure
const PRESSURE = `(opts) => {
  const E = XO.ENV, T = XO.T, eco = E.modules.ecology;
  Player.autoRate = 2; Player.setVibe(1, .6);
  for (const t of Player.tools) Player.setMode(t.id, 'auto');
  let fired = 0; const prev = Player.hooks.onEvent; Player.hooks.onEvent = (...a) => { fired++; try { prev?.(...a); } catch (e) {} };
  const inDry = i => eco.isDry(i);
  let maxDryWater = 0, maxRain = 0, wetActorsInDry = 0, waterCalls = 0;
  XO.paused = false;
  for (let k = 0; k < opts.ticks; k++) {
    if (k % 500 === 0) { document.getElementById('rain').click(); document.getElementById('surprise').click(); }
    if (k % 25 === 0) { PlayerAPI.water(Math.random() * XO.W, Math.random() * XO.H * .7, 14, 1); waterCalls++; }
    XO.step(); Player.update(1 / 60); PlayerAPI.update(1 / 60);
    maxRain = Math.max(maxRain, XO.rainTicks);
    if (k % 50 === 0) {
      XO.render();
      let w = 0; const world = XO.world; for (let i = 0; i < XO.N; i++) if (world[i] === T.WATER && inDry(i)) w++;
      maxDryWater = Math.max(maxDryWater, w);
      for (const c of XO.crActors) { if (c.dead || c.fade) continue; const x = Math.floor(c.x), y = Math.floor(c.y);
        if (x >= 0 && y >= 0 && x < XO.W && y < XO.H && inDry(x + y * XO.W) && E.speciesProfiles.get(c.s.id)?.needsLiquid) wetActorsInDry++; }
    }
  }
  XO.paused = true;
  Player.hooks.onEvent = prev;
  let totalWater = 0, wetWater = 0; for (let i = 0; i < XO.N; i++) if (XO.world[i] === T.WATER) { totalWater++; if (!inDry(i)) wetWater++; }
  return {maxDryWater, totalWater, wetWater, maxRain, fired, waterCalls, wetActorsInDry, actors: XO.crActors.length,
    stats: JSON.parse(JSON.stringify(eco.stats)), seeds: XO.ENV.census()[T.SEED]};
}`;

// ---------------------------------------------------------------- 3. dry scene (whole world)
{
  const r = await page.evaluate(`(() => {
    const E = XO.ENV, T = XO.T;
    E.modules.eras.dev.legacyRegions({scene: true, scenePolicy: {dry: true, liquidAllowed: false, aquaticSpawn: false}, refuge: false});
    for (let i = 0; i < XO.N; i++) if (XO.world[i] === T.WATER) XO.world[i] = T.EMPTY;
    XO.crActors.length = 0;
    const r = (${PRESSURE})({ticks: ${TICKS}});
    r.paintWater = E.modules.ecology.paintAllowed(XO.W * 100 + 50, 'water');
    r.paintSoil = E.modules.ecology.paintAllowed(XO.W * 100 + 50, 'soil');
    r.liveSpecies = [...new Set(XO.crActors.map(c => c.s.id))];
    return r;
  })()`);
  check(`dry scene: zero WATER cells over ${TICKS} ticks (rain, surprise, director auto, PlayerAPI.water)`, r.totalWater === 0 && r.maxDryWater === 0,
    {maxDryWater: r.maxDryWater, total: r.totalWater, directorEventsFired: r.fired, waterCalls: r.waterCalls, refused: r.stats.refusedWater, rainSuppressed: r.stats.rainSuppressed});
  check('dry scene: storm never started (rainTicks stayed 0)', r.maxRain === 0, {maxRain: r.maxRain});
  check('dry scene: director actually ran events during the test', r.fired > 0, {fired: r.fired});
  check('dry scene: no liquid-dependent species admitted', r.wetActorsInDry === 0 && r.liveSpecies.every(id => !['pixelfry', 'mossmunch', 'bloomboing', 'driftjelly', 'coilviper', 'glitchgator', 'voidwhale', 'sparkshrimp', 'vinevac'].includes(id)),
    {species: r.liveSpecies, reasons: r.stats.reasons, admitted: r.stats.spawnAdmitted});
  check('dry scene: paint filter refuses WATER, allows soil', r.paintWater === false && r.paintSoil === true);
  check('dry scene: dry energy hook active / dry compile path', r.stats.dryEnergy >= 0 && r.stats.trickleSuppressed > 0, {dryEnergy: +r.stats.dryEnergy.toFixed(2), dryCompiled: r.stats.dryCompiled, trickleSuppressed: r.stats.trickleSuppressed});
}

// ---------------------------------------------------------------- 4. dry region (left half) next to a wet region
{
  await page.evaluate(() => { XO.ENV.modules.eras.dev.clear(); });
  const r = await page.evaluate(`(() => {
    const E = XO.ENV, T = XO.T;
    E.modules.eras.dev.legacyRegions({scene: true, scenePolicy: {}, dryLeft: true, wall: true});
    for (let i = 0; i < XO.N; i++) if (XO.world[i] === T.WATER && E.modules.ecology.isDry(i)) XO.world[i] = T.EMPTY;
    const before = JSON.parse(JSON.stringify(E.modules.ecology.stats));
    const r = (${PRESSURE})({ticks: ${TICKS}});
    r.refusedDelta = r.stats.refusedWater - before.refusedWater;
    return r;
  })()`);
  check(`dry region: zero WATER in dry left half over ${TICKS} ticks while right half stays wet`, r.maxDryWater === 0 && r.wetWater > 0,
    {maxDryWater: r.maxDryWater, wetSideWater: r.wetWater, refusedWrites: r.refusedDelta, fired: r.fired});
  check('dry region: no swimmers/drifters inside the dry region', r.wetActorsInDry === 0, {reasons: r.stats.reasons});
}

// ---------------------------------------------------------------- 5. containment of PlayerAPI + director events
{
  await page.evaluate(() => { XO.ENV.modules.eras.dev.clear(); });
  const r = await page.evaluate(() => {
    const E = XO.ENV, T = XO.T, d = E.modules.eras.dev.legacyRegions({contain: true, wall: true});
    const snap = () => { let h = 2166136261 >>> 0; const w = XO.world, s = XO.sun; for (let i = 0; i < XO.N; i++) if (XO.envRegion[i] === d.left || XO.envProt[i]) { h ^= w[i] | (s[i] << 8); h = Math.imul(h, 16777619) >>> 0; } return h; };
    const h0 = snap();
    const x = d.mid + 6, y = Math.round(XO.H * .6);
    // direct PlayerAPI calls centred in the right compartment with radii that cross the wall
    PlayerAPI.water(x, y, 40, 1); PlayerAPI.soil(x, y - 30, 30); PlayerAPI.erase(x, XO.H - 10, 30); PlayerAPI.sun(x, y, 40, 1);
    PlayerAPI.vortex(x, y, 40, 3); PlayerAPI.blow(x, y, -5, -2, 1); PlayerAPI.seed(x, y);
    const h1 = snap();
    // every director event, started and ticked inside the right compartment next to the wall
    let ran = 0, failed = [];
    for (const def of SHOWCASE_EVENTS) {
      const ev = {id: def.id, name: def.name, trigger: 'click', duration: def.duration ?? 12, x, y, path: [{x, y}, {x: d.mid - 40, y}], dir: {x: -1, y: 0}, power: 1, vibe: Player.vibe, t: 0, s: {}, muse: true};
      try { def.start?.(ev, PlayerAPI); for (let k = 0; k < 90; k++) { ev.t += 1 / 30; def.tick?.(ev, PlayerAPI, 1 / 30); } def.end?.(ev, PlayerAPI); ran++; } catch (e) { failed.push(def.id + ':' + e.message); }
    }
    const h2 = snap();
    // the right compartment did receive writes (positive control)
    let rightWater = 0; for (let i = 0; i < XO.N; i++) if (XO.envRegion[i] === d.right && XO.world[i] === T.WATER) rightWater++;
    return {h0, h1, h2, ran, failed, rightWater, clip: E.modules.ecology.stats.refusedClip};
  });
  check('containment: PlayerAPI water/soil/erase/sun/vortex/blow/seed never cross the compartment wall', r.h0 === r.h1, {before: r.h0, after: r.h1, refusedClip: r.clip});
  check(`containment: ${r.ran} director events started+ticked next to the wall leave the other compartment untouched`, r.h1 === r.h2 && r.ran > 10, {after: r.h2, failed: r.failed.slice(0, 3)});
  check('containment: writes still land inside the anchor compartment', r.rightWater > 0, {rightWater: r.rightWater});
}

// ---------------------------------------------------------------- 6. abiotic mode
{
  await page.evaluate(() => { XO.ENV.modules.eras.dev.clear(); });
  const r = await page.evaluate(() => {
    const E = XO.ENV, T = XO.T;
    E.setFeature('abiotic', true);
    XO.crActors.length = 0;
    const bio = () => { const c = E.census(); let n = 0; for (let t = 4; t <= 20; t++) if (t !== T.ROCK) n += c[t]; return n; };
    const b0 = bio();
    XO.paused = false;
    for (let k = 0; k < 1500; k++) { if (k % 300 === 0) document.getElementById('surprise').click(); if (k % 100 === 0) { PlayerAPI.seed(50 + k % 200, 100); PlayerAPI.critter(150, 150); PlayerAPI.plant(200, 0, 3); } XO.step(); }
    XO.paused = true;
    const b1 = bio(), actors = XO.crActors.length, water = E.census()[T.WATER];
    E.setFeature('abiotic', false);
    return {b0, b1, actors, water, refused: E.modules.ecology.stats.refusedAbiotic};
  });
  check('abiotic: no spawns, no new seeds/plants; geology/fluids keep running', r.actors === 0 && r.b1 <= r.b0 && r.water > 0, r);
}

check('no page errors during policy tests', !s.errors.length, s.errors.slice(0, 5));
await s.close();
done();
