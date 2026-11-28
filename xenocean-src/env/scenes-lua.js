// SCENES (A1) — EXPERIMENTAL lunar recipes: Lua Facility (#21) and Lua Crustdust (#22).
// Both are fictional engineered settings: no natural lunar liquid, no native lunar life.
const SC = ENV.modules.scenes;
if (!SC) throw new Error('scenes.js must load before scenes-lua.js');
const MOON = {label: 'NASA: Moon facts', url: 'https://science.nasa.gov/moon/facts/'};

// Shared: black vacuum sky with a sparse star field above a surface curve.
function vacuumSky(c, surf) {
  for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
    if (y >= c.Y(surf(x / (c.W - 1)))) continue;
    const h = ((Math.imul(x + 7, 0x2c1b3c6d) ^ Math.imul(y + 3, 0x297a2d39) ^ c.seed) >>> 0) % 1000;
    c.setCell(x, y, EMPTY, h < 4 ? 'starfield' : 'vacuum');
  }
}

// ---------------------------------------------------------------------------
SC.define({
  id: 'lua-facility', version: 1, name: 'Lua Facility', location: 'Moon (fictional station)', variant: 'Lunar xenobiology facility with research chambers',
  cls: 'EXPERIMENTAL', evidence: 'engineered', fluid: 'water', seed: 21000021, look: 'Glacier moon',
  description: 'An orthographic cutaway of a fictional research station buried in lunar regolith. Four sealed chambers run different engineered ecosystems: A photonic nursery (lamps, water, plants, a small school), B dark chemotrophic vent culture, C dry regolith specimen chamber, D sealed thermal/phase lab. Liquids exist only inside the chambers and reservoirs.',
  assumptions: [MOON, {label: 'Issue #21: Lua Facility', url: 'https://github.com/techrote/techrote.github.io/issues/21'}],
  notes: ['Engineered fiction: no claim of natural lunar liquid or life.', 'Per-chamber physics uses shared global parameters plus local sources/devices until regional physics exists.',
    'coolantTrickleOn=0 / coolantEvapRate=0: the coolant target (.18) only sized the initial chamber fill.', 'Narrow grids fall back to a 3-module layout (chamber D omitted) with an on-screen notice.'],
  params: {gravityMode: 0, gravSolid: .075, gravWater: .036, currentStrength: 1.4, currentUpwell: .3, seafloorDepth: 14, bankHeight: 3, coolantTarget: .18,
    growthMul: 1.15, crSpawn: .015, crCap: 45, eraWipeFraction: .38, soilFraction: .48, rockChance: .11, pbrAmbient: .55, sunPaint: 140, fireOn: 0,
    coolantTrickleOn: 0, coolantEvapRate: 0, rainPerTick: 0},
  policy: {dry: true, liquidAllowed: false, aquaticSpawn: false, containment: true},
  substances: {ROCK: 'packed_regolith', SOIL: 'regolith', SAND: 'dust'},
  features: ['chambers', 'lamps', 'reservoirs', 'protected-architecture', 'containment', 'dry-chamber', 'phase-lab'],
  spawn: {critters: {pixelfry: 2, sparkshrimp: 2, orbitgrub: 2, driftjelly: 1}, genomes: ['neon fern', 'glassroot', 'moon lily']},
  habitat: {include: ['chamber']},
  eras: {kinds: ['chamber-cycle', 'lamp-schedule', 'vent-pulse', 'phase-cycle', 'dry-excavation'], fraction: .2, cooldown: 120},
  env: {
    sources: [{field: 'light', x: .27, y: .3, r: .15, rate: .9, region: 'chamber-a'}, {field: 'chem', x: .73, y: .5, r: .1, rate: .5, region: 'chamber-b'},
      {field: 'temp', x: .73, y: .55, r: .08, rate: .4, region: 'chamber-b'}, {field: 'temp', x: .73, y: .9, r: .1, rate: .5, region: 'chamber-d'},
      {field: 'temp', x: .73, y: .68, r: .1, rate: -.4, region: 'chamber-d'}, {field: 'nutrient', x: .27, y: .5, r: .1, rate: .2, region: 'chamber-a'}],
    devices: [
      {type: 'lamp', x: .16, y: .27, region: 'chamber-a', label: 'Grow lamp A1', rate: .8}, {type: 'lamp', x: .27, y: .27, region: 'chamber-a', label: 'Grow lamp A2', rate: .8}, {type: 'lamp', x: .38, y: .27, region: 'chamber-a', label: 'Grow lamp A3', rate: .8},
      {type: 'injector', x: .42, y: .5, region: 'chamber-a', label: 'Nutrient injector A'},
      {type: 'vent', x: .73, y: .54, region: 'chamber-b', label: 'Mineral chimney B', rate: .5}, {type: 'pump', x: .9, y: .5, region: 'chamber-b', label: 'Filtration loop B'},
      {type: 'heater', x: .73, y: .92, region: 'chamber-d', label: 'Heater plate D', rate: .5}, {type: 'condenser', x: .73, y: .66, region: 'chamber-d', label: 'Condenser coil D', rate: .5},
      {type: 'valve', x: .5, y: .42, region: 'corridor', label: 'Reservoir valve 1'}, {type: 'valve', x: .5, y: .82, region: 'corridor', label: 'Reservoir valve 2'},
      {type: 'shutter', x: .27, y: .25, region: 'chamber-a', label: 'Lamp shutter A'},
    ],
    light: {mode: 'lamps', dir: [0, 1], color: [255, 236, 190], gradient: .4, intensity: 1},
    optics: {attenuation: .3, haze: .05, scatter: .15, palette: [[6, 8, 12], [120, 130, 150], [255, 236, 190]]},
  },
  build(c) {
    const {rng, W, H} = c, g = c.genome;
    const narrow = W / H < 1.1 || W < 176;
    c.layout = narrow ? {modules: 3, fallback: true} : {modules: 4, fallback: false};
    if (narrow) c.notice('Narrow grid: 3-module fallback (thermal lab D omitted)');
    // ---- exterior: vacuum, regolith, bedrock ----
    const surf = c.curve(.14, .012, 5);
    vacuumSky(c, surf);
    c.below(surf, ROCK, 'packed_regolith');
    c.band(surf, u => surf(u) + .015, SAND, 'dust');
    c.mottle(t => t === ROCK, 'compact_rock', {scale: .06, thresh: .6});
    c.mottle(t => t === ROCK, 'basalt', {scale: .1, thresh: .74});
    c.rect(0, .975, 1, 1, ROCK, 'bedrock', {protect: true});
    // ---- facility shell ----
    const t = Math.max(2, Math.round(W / 140));
    const fx0 = Math.round(W * .05), fx1 = Math.round(W * .95), fy0 = Math.round(H * .23), fy1 = Math.round(H * .955);
    c.cellRect(fx0 - 1, fy0 - 1, fx1 + 1, fy1 + 1, ROCK, 'hull_dark', {protect: true});
    c.cellRect(fx0, fy0, fx1, fy1, ROCK, 'metal', {protect: true});
    // access shaft to the surface + airlock cap
    const ax = Math.round(W * .5), sy = c.Y(surf(.5));
    c.cellRect(ax - 3, sy - 3, ax + 3, fy0, ROCK, 'metal', {protect: true});
    c.cellRect(ax - 1, sy - 1, ax + 1, fy0 + t, EMPTY, 0, {force: true});
    c.cellRect(ax - 4, sy - 4, ax + 4, sy - 3, ROCK, 'glass', {protect: true, force: true});
    // solar collectors on the surface
    for (const u of [.12, .86]) { const x = c.X(u), y = c.Y(surf(u)) - 1; for (let k = -7; k <= 7; k++) c.setCell(x + k, y - 4 - (k >> 2), ROCK, 'collector', {protect: true, feature: true}); for (let d = 0; d < 4; d++) c.setCell(x, y - d, ROCK, 'metal', {protect: true}); }
    // ---- layout ----
    const cw = Math.max(4, Math.round(W * .03)), cx = narrow ? fx1 - t - cw : Math.round(W * .5);
    const chambers = [];
    const ch = (id, name, role, x0, y0, x1, y1, policy, extra) => chambers.push({id, name, role, x0, y0, x1, y1, policy, extra});
    if (!narrow) {
      const my = Math.round((fy0 + fy1) / 2), dh = Math.max(2, Math.round(H * .015));
      ch('chamber-a', 'A · Photonic nursery', 'photonic-nursery', fx0 + t, fy0 + t, cx - cw - t, my - dh - t, {dry: false, liquidAllowed: true, aquaticSpawn: true, energy: 'photo'});
      ch('chamber-b', 'B · Chemotrophic vent culture', 'chemotrophic-vent', cx + cw + t, fy0 + t, fx1 - t, my - dh - t, {dry: false, liquidAllowed: true, aquaticSpawn: true, energy: 'chem'});
      ch('chamber-c', 'C · Dry regolith specimens', 'dry-specimen', fx0 + t, my + dh + t, cx - cw - t, fy1 - t, {dry: true, liquidAllowed: false, aquaticSpawn: false, burrowSpawn: true, energy: 'dry'});
      ch('chamber-d', 'D · Thermal / phase lab', 'phase-lab', cx + cw + t, my + dh + t, fx1 - t, fy1 - t, {dry: false, liquidAllowed: true, aquaticSpawn: true, energy: 'any'});
      // horizontal utility deck with conduits
      for (let k = -dh + 1; k < dh; k += 2) c.cellRect(fx0 + t, my + k, fx1 - t, my + k, ROCK, 'pipe', {protect: true, force: true});
    } else {
      const span = fy1 - fy0, hh = Math.floor(span / 3);
      ch('chamber-a', 'A · Photonic nursery', 'photonic-nursery', fx0 + t, fy0 + t, cx - cw - t, fy0 + hh - t, {dry: false, liquidAllowed: true, aquaticSpawn: true, energy: 'photo'});
      ch('chamber-b', 'B · Chemotrophic vent culture', 'chemotrophic-vent', fx0 + t, fy0 + hh + t, cx - cw - t, fy0 + 2 * hh - t, {dry: false, liquidAllowed: true, aquaticSpawn: true, energy: 'chem'});
      ch('chamber-c', 'C · Dry regolith specimens', 'dry-specimen', fx0 + t, fy0 + 2 * hh + t, cx - cw - t, fy1 - t, {dry: true, liquidAllowed: false, aquaticSpawn: false, burrowSpawn: true, energy: 'dry'});
    }
    // corridor (vertical service shaft) with conduits and rungs
    c.cellRect(cx - cw + 1, fy0 + t, cx + cw - 1, fy1 - t, EMPTY, 0, {force: true});
    for (let y = fy0 + t; y <= fy1 - t; y++) { c.setCell(cx - cw + 1, y, ROCK, 'pipe', {protect: true, force: true}); c.setCell(cx + cw - 1, y, ROCK, 'pipe', {protect: true, force: true}); if (y % 4 === 0) for (let x = cx - 1; x <= cx + 1; x++) c.setCell(x, y, ROCK, 'pipe', {protect: true, force: true}); }
    c.cellRect(ax - 1, fy0, ax + 1, fy0 + t, EMPTY, 0, {force: true});
    // reservoirs in the corridor: glass-walled tanks with water
    const resv = [];
    for (const f of [.35, .78]) {
      const ry = Math.round(fy0 + (fy1 - fy0) * f), rx0 = cx - cw + 3, rx1 = cx + cw - 3, rh = Math.max(5, Math.round(H * .05));
      c.cellRect(rx0, ry - rh, rx1, ry, ROCK, 'reservoir', {protect: true, force: true});
      c.cellRect(rx0 + 1, ry - rh + 1, rx1 - 1, ry - 1, EMPTY, 0, {force: true});
      resv.push([rx0 + 1, ry - rh + 1, rx1 - 1, ry - 1]);
    }
    // ---- chambers: carve interiors, glass viewports, regions ----
    const T0 = c.regions.length;
    for (const k of chambers) {
      c.cellRect(k.x0, k.y0, k.x1, k.y1, EMPTY, 0, {force: true});
      // glass viewport in the wall facing the corridor
      const vx = k.x1 < cx ? k.x1 + 1 : k.x0 - t, vh = Math.round((k.y1 - k.y0) * .4), vy = Math.round((k.y0 + k.y1) / 2 - vh / 2);
      c.cellRect(vx, vy, vx + t - 1, vy + vh, ROCK, 'glass', {protect: true, force: true});
      k.idx = c.region({id: k.id, name: k.name, kind: 'chamber', bbox: [k.x0 / (W - 1), k.y0 / (H - 1), k.x1 / (W - 1), k.y1 / (H - 1)], policy: {containment: true, ...k.policy}, local: {role: k.role}, extra: {chamber: k.id.slice(-1).toUpperCase(), role: k.role}});
    }
    c.region({id: 'corridor', name: 'Utility corridor', kind: 'corridor', bbox: [(cx - cw) / (W - 1), fy0 / (H - 1), (cx + cw) / (W - 1), fy1 / (H - 1)]});
    resv.forEach((r, k) => c.region({id: 'reservoir-' + (k + 1), name: 'Reservoir ' + (k + 1), kind: 'reservoir', bbox: [r[0] / (W - 1), r[1] / (H - 1), r[2] / (W - 1), r[3] / (H - 1)], policy: {dry: false, liquidAllowed: true, containment: true}}));
    c.region({id: 'hull', name: 'Hull & structure', kind: 'hull', bbox: [fx0 / (W - 1), fy0 / (H - 1), fx1 / (W - 1), fy1 / (H - 1)], refuge: true}, {where: (tt, x, y, i) => c.layers.prot[i] && tt === ROCK, bbox: [0, 0, 1, 1]});
    c.region({id: 'vacuum', name: 'Vacuum', kind: 'vacuum', bbox: [0, 0, 1, .15]}, {where: tt => tt === EMPTY, bbox: [0, 0, 1, .2]});
    c.region({id: 'exterior', name: 'Exterior regolith', kind: 'exterior', bbox: [0, .12, 1, 1], policy: {dry: true, liquidAllowed: false}}, {where: (tt, x, y, i) => !c.layers.prot[i] && (x < fx0 - 1 || x > fx1 + 1 || y < fy0 - 1 || y > fy1 + 1) && !(tt === EMPTY && y < c.Y(surf(x / (W - 1)))), bbox: [0, 0, 1, 1]});
    // fill reservoirs (finite stock)
    resv.forEach((r, k) => c.pool(r[0] / (W - 1), r[2] / (W - 1), {cells: (r[2] - r[0] + 1) * Math.round((r[3] - r[1] + 1) * .7), within: c.regionIndex('reservoir-' + (k + 1))}));
    const area = k => (k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1);
    const byId = id => chambers.find(k => k.id === id);
    // A: photonic nursery — sediment bed, water, lamps, plants, school
    {
      const A = byId('chamber-a');
      c.cellRect(A.x0, A.y1 - 2, A.x1, A.y1, SOIL, 'sediment', {region: A.idx});
      c.pool(A.x0 / (W - 1), A.x1 / (W - 1), {cells: Math.round(area(A) * .42), within: A.idx});
      for (const f of [.2, .5, .8]) { const lx = Math.round(A.x0 + (A.x1 - A.x0) * f); c.cellRect(lx - 2, A.y0, lx + 2, A.y0, ROCK, 'metal', {protect: true}); c.cellRect(lx - 1, A.y0 + 1, lx + 1, A.y0 + 1, ROCK, 'lamp', {protect: true, feature: true}); }
      c.light((x, y) => (x >= A.x0 && x <= A.x1 && y >= A.y0 && y <= A.y1) ? 1 - .5 * (y - A.y0) / (A.y1 - A.y0 + 1) : 0, 140);
    }
    // B: dark chemotrophic vent chamber — rock floor, mineral chimney, deep water
    {
      const B = byId('chamber-b');
      c.cellRect(B.x0, B.y1 - 2, B.x1, B.y1, ROCK, 'vent_rock', {region: B.idx});
      B.vent = c.chimney((B.x0 + (B.x1 - B.x0) * .45) / (W - 1), {height: (B.y1 - B.y0) * .55 / H, width: .012, sub: 'mineral', from: B.y0 / (H - 1), region: B.idx});
      c.pool(B.x0 / (W - 1), B.x1 / (W - 1), {cells: Math.round(area(B) * .62), within: B.idx});
    }
    // C: dry regolith specimen chamber — cohesive bed (ROCK-typed) + granular top, nest + tunnel
    {
      const C = byId('chamber-c'), bedTop = Math.round(C.y0 + (C.y1 - C.y0) * .45);
      c.cellRect(C.x0, bedTop, C.x1, C.y1, ROCK, 'packed_regolith', {region: C.idx});
      c.cellRect(C.x0, bedTop - 3, C.x1, bedTop - 1, SOIL, 'regolith', {region: C.idx});
      const nx = Math.round(C.x0 + (C.x1 - C.x0) * .3), ny = Math.round((bedTop + C.y1) / 2), rx = Math.max(6, Math.round((C.x1 - C.x0) * .12)), ry = Math.max(4, Math.round((C.y1 - bedTop) * .25));
      c.tunnel([[nx - rx, ny], [nx + rx, ny]], ry);
      c.tunnel([[nx + rx, ny], [Math.round(C.x0 + (C.x1 - C.x0) * .7), ny + 2], [Math.round(C.x0 + (C.x1 - C.x0) * .85), bedTop + 2]], 2);
      c.tunnel([[nx, ny - ry], [nx - 2, bedTop]], 2);
      for (let k = 0; k < 5; k++) c.ellipse((C.x0 + (C.x1 - C.x0) * (.15 + .7 * rng.float())) / (W - 1), (bedTop + (C.y1 - bedTop) * (.3 + .6 * rng.float())) / (H - 1), .006, .006, ROCK, 'mineral', {feature: true, only: tt => tt === ROCK});
      C.nest = [nx, ny]; C.bedTop = bedTop;
      if (ENV.modules.dry?.populate) { try { ENV.modules.dry.populate(c, C.idx, {mode: 'specimen-chamber', nest: C.nest}); } catch (e) { c.warn('dry.populate failed: ' + e.message); } }
    }
    // D: sealed thermal/phase lab — water + headspace, heater plate, condenser coil
    const D = byId('chamber-d');
    if (D) {
      c.cellRect(D.x0, D.y1, D.x1, D.y1, ROCK, 'pipe', {protect: true, feature: true});
      for (let x = D.x0 + 3; x <= D.x1 - 3; x++) { const y = D.y0 + 2 + ((x >> 2) & 1) * 2; c.setCell(x, y, ROCK, 'pipe', {protect: true, feature: true}); }
      c.pool(D.x0 / (W - 1), D.x1 / (W - 1), {cells: Math.round(area(D) * .35), within: D.idx});
    }
    // ---- life: modest chamber populations, plenty of empty test space ----
    const A = byId('chamber-a'), B = byId('chamber-b'), C = byId('chamber-c');
    const fx = (k, f) => (k.x0 + (k.x1 - k.x0) * f) / (W - 1), fy = (k, f) => (k.y0 + (k.y1 - k.y0) * f) / (H - 1);
    const spots = [
      {x: fx(A, .12), y: fy(A, .5), style: 'kelp', g: g('neon fern'), scale: .9, spread: .03}, {x: fx(A, .4), y: fy(A, .5), style: 'lily', g: g('moon lily'), scale: .9, spread: .03},
      {x: fx(A, .7), y: fy(A, .5), style: 'kelp', g: g('signal reed'), scale: .9, spread: .03}, {x: fx(A, .9), y: fy(A, .5), style: 'reef', g: g('xenocoral'), scale: .7, spread: .02},
      {x: fx(B, .2), y: fy(B, .5), style: 'vent', g: g('glassroot'), scale: .8, spread: .02}, {x: fx(B, .75), y: fy(B, .5), style: 'vent', g: g('spore tower'), scale: .8, spread: .02},
      {x: C.nest[0] / (W - 1), y: C.nest[1] / (H - 1), style: 'lichen', g: g('spore tower'), scale: .5, spread: .02},
    ];
    if (D) spots.push({x: fx(D, .3), y: fy(D, .5), style: 'drift', g: g('plasma moss'), scale: .5, spread: .02}, {x: fx(D, .75), y: fy(D, .85), style: 'crystal', g: g('glassroot'), scale: .5, spread: .02});
    c.grow(spots, {target: .14});
    for (let k = 0; k < 6; k++) { const x = Math.round(A.x0 + (A.x1 - A.x0) * (.1 + .8 * rng.float())), y = c.floorAt(x, A.y0 + 2); if (y != null && y <= A.y1) c.seed(x, y, [g('neon fern'), g('moon lily'), g('Lace Spleenwort')][k % 3], 12); }
    for (let k = 0; k < 3; k++) c.critter(Math.round(A.x0 + (A.x1 - A.x0) * (.35 + .12 * k)), Math.round(A.y0 + (A.y1 - A.y0) * .7), 'pixelfry', {region: A.idx});
    c.critter(Math.round(B.x0 + (B.x1 - B.x0) * .25), Math.round(B.y0 + (B.y1 - B.y0) * .65), 'sparkshrimp', {region: B.idx});
    c.critter(Math.round(B.x0 + (B.x1 - B.x0) * .7), Math.round(B.y0 + (B.y1 - B.y0) * .7), 'sparkshrimp', {region: B.idx});
    c.critter(C.nest[0] - 3, C.nest[1], 'orbitgrub', {region: C.idx}); c.critter(C.nest[0] + 4, C.nest[1], 'orbitgrub', {region: C.idx}); c.critter(C.nest[0], C.nest[1], 'quasarmole', {region: C.idx});
    if (D) c.critter(Math.round(D.x0 + (D.x1 - D.x0) * .5), Math.round(D.y0 + (D.y1 - D.y0) * .75), 'driftjelly', {region: D.idx});
    // adopt shared region models when the specialist modules exist (post-commit, live layers)
    c.after(cc => {
      ENV.modules.dry?.adoptRegion?.(C.idx, {mode: 'specimen-chamber', nest: C.nest, scene: 'lua-facility'});
      if (D) ENV.modules.fluids?.adoptRegion?.(D.idx, {mode: 'sealed-subcritical', headspace: true, scene: 'lua-facility'});
    });
  },
});

// ---------------------------------------------------------------------------
SC.define({
  id: 'lua-crustdust', version: 1, name: 'Lua Crustdust', location: 'Moon (lunar crust)', variant: 'Dry lunar regolith, burrowing colonies',
  cls: 'EXPERIMENTAL', evidence: 'engineered', fluid: 'none', seed: 22000022, look: 'Glacier moon',
  description: 'A genuinely dry cross-section of the lunar crust: black vacuum over a silver-grey cratered surface, deep heterogeneous regolith with basalt lenses, mineral seams and protected bedrock. Two to three colonies of fictional dry-adapted burrowers start in sparse tunnels and nests; most of the substrate is unexplored.',
  assumptions: [MOON, {label: 'Issue #22: Lua Crustdust', url: 'https://github.com/techrote/techrote.github.io/issues/22'}],
  notes: ['Engineered fiction: no native lunar biology is implied.', 'Cohesive regolith layers are ROCK-typed so tunnels stay open; collapse/excavation belongs to the dry module.', 'No rain, trickle, drinking or aquatic spawn (dry policy).'],
  params: {gravityMode: 0, simHz: 60, gravSolid: .055, gravWater: .025, currentsOn: 0, currentStrength: 0, currentUpwell: 0, bankHeight: 8, coolantTarget: 0,
    coolantTrickleOn: 0, coolantRate: 0, coolantEvapRate: 0, rainPerTick: 0, rainTicks: 0, crDrink: 0, growthMul: .60, crSpawn: .024, crCap: 70, crExcavateMult: 1.8,
    eraWipeFraction: .25, soilFraction: .30, rockChance: .13, pbrAmbient: .26, pbrEmit: 1.5, fireOn: 0},
  derived: (W, H) => ({seafloorDepth: Math.round(H * .60)}),
  policy: {dry: true, liquidAllowed: false, aquaticSpawn: false, burrowSpawn: true, energy: 'dry'},
  substances: {ROCK: 'packed_regolith', SOIL: 'regolith', SAND: 'surface_dust'},
  features: ['dry', 'regolith', 'burrowers', 'tunnels', 'bedrock', 'mineral-seams'],
  spawn: {critters: {grubzilla: 3, quasarmole: 3, ionbadger: 2, orbitgrub: 4}, genomes: ['glassroot', 'spore tower', 'hex succulent']},
  habitat: {exclude: ['vacuum', 'bedrock', 'structure', 'regolith-mass']},
  target: {populated: [.10, .25], actors: [8, 16]},
  eras: {kinds: ['tunnel-collapse', 'colony-expansion', 'seam-discovery', 'dust-impulse'], fraction: .15, cooldown: 120},
  env: {
    sources: [{field: 'chem', x: .3, y: .7, r: .2, rate: .2, region: 'seams'}, {field: 'temp', x: .5, y: 1, r: .5, rate: .08}],
    devices: [{type: 'scaffold', x: .1, y: .37, region: 'station', label: 'Solar collector (fictional)'}, {type: 'scaffold', x: .6, y: .37, region: 'station', label: 'Resource collector (fictional)'}],
    light: {mode: 'side', dir: [.8, .35], color: [255, 252, 240], gradient: .1, intensity: 1},
    optics: {attenuation: 0, haze: 0, scatter: .05, palette: [[0, 0, 0], [150, 150, 156], [240, 240, 236]]},
  },
  build(c) {
    const {rng, W, H} = c, g = c.genome;
    // cratered surface at ~1 - .60 of the height (validated derived depth)
    const base = 1 - Math.round(H * .60) / H;
    const craters = [[.3, .1, .07], [.73, .065, .045], [.93, .03, .02]];
    const prof = u => { let s = base; for (const [cu, cr, cd] of craters) { const d = Math.abs(u - cu); if (d < cr) s += cd * (1 - (d / cr) ** 2); else if (d < cr * 1.4) s -= cd * .35 * (1 - (d - cr) / (cr * .4)); } return s; };
    const surf = c.curve(prof, .006, 9);
    vacuumSky(c, surf);
    // strata: dust, granular regolith, cohesive (ROCK-typed) regolith, compact bands, bedrock
    c.below(surf, ROCK, 'packed_regolith');
    c.band(surf, u => surf(u) + .012, SAND, 'surface_dust');
    c.band(u => surf(u) + .012, u => surf(u) + .085, SOIL, 'regolith');
    for (const [v, th] of [[.62, .012], [.74, .016], [.84, .01]]) { const cv = c.curve(v, .025, 3); c.band(cv, u => cv(u) + th, ROCK, 'compact_rock', {only: t => t === ROCK}); }
    c.mottle((t, x, y) => t === ROCK && y > c.Y(surf(x / (W - 1)) + .09), 'compact_rock', {scale: .05, thresh: .64});
    // crater rims are coherent breccia
    for (const [cu, cr] of craters) for (let x = c.X(cu - cr * 1.45); x <= c.X(cu + cr * 1.45); x++) { const u = x / (W - 1), d = Math.abs(u - cu); if (d < cr * .75) continue; const y0 = c.Y(surf(u)); for (let y = y0; y < y0 + Math.round(H * .025); y++) if (c.get(x, y) !== EMPTY) c.setCell(x, y, ROCK, 'crater_rim'); }
    // basalt lenses and mineral seams
    for (let k = 0; k < 7; k++) c.ellipse(.05 + .9 * rng.float(), .58 + .3 * rng.float(), .03 + .04 * rng.float(), .012 + .012 * rng.float(), ROCK, 'basalt', {jag: .5, only: t => t === ROCK});
    const seams = [];
    for (let k = 0; k < 4; k++) {
      let x = c.X(.08 + .84 * rng.float()), y = c.Y(.55 + .3 * rng.float()); const pts = [[x, y]], dx = rng.float() < .5 ? -1 : 1;
      for (let s = 0; s < 5; s++) { x += dx * Math.round(W * (.03 + .03 * rng.float())); y += Math.round(H * (rng.float() - .35) * .06); pts.push([x, y]); }
      c.tunnel(pts, 1, {fill: ROCK, sub: 'mineral'}); seams.push(pts);
    }
    const bed = c.curve(.94, .012, 5);
    c.below(bed, ROCK, 'bedrock', {protect: true});
    // surface station: collectors + resource nodules (fictional charged mineral)
    for (const u of [.1, .6]) { const x = c.X(u), y = c.Y(surf(u)) - 1; for (let k = -6; k <= 6; k++) c.setCell(x + k, y - 4 - (k >> 2), ROCK, 'collector', {protect: true}); for (let d = 0; d < 4; d++) c.setCell(x, y - d, ROCK, 'metal', {protect: true}); }
    for (let k = 0; k < 6; k++) { const u = .04 + .92 * rng.float(), x = c.X(u), y = c.Y(surf(u)); c.cellRect(x - 1, y - 1, x + 1, y, ROCK, 'mineral', {feature: true}); }
    // regions first (habitat measurement and colonies need them)
    c.region({id: 'vacuum', name: 'Vacuum', kind: 'vacuum', bbox: [0, 0, 1, .45]}, {where: (t, x, y) => y < c.Y(surf(x / (W - 1))), bbox: [0, 0, 1, .55]});
    c.region({id: 'station', name: 'Surface station', kind: 'structure', bbox: [0, .3, 1, .45], refuge: true}, {where: (t, x, y, i) => c.layers.prot[i] && t === ROCK && y < H * .6, bbox: [0, .2, 1, .6]});
    c.region({id: 'surface', name: 'Surface dust band', kind: 'surface', bbox: [0, .35, 1, .5]}, {where: (t, x, y) => { const s = c.Y(surf(x / (W - 1))); return y >= s && y < s + Math.round(H * .085); }, bbox: [0, .3, 1, .6]});
    c.region({id: 'regolith', name: 'Deep regolith', kind: 'regolith', bbox: [0, .45, 1, .94]}, {where: (t, x, y) => y >= c.Y(surf(x / (W - 1)) + .085) && y < c.Y(bed(x / (W - 1))), bbox: [0, .4, 1, 1]});
    c.region({id: 'seams', name: 'Mineral seams', kind: 'mineral-seam', bbox: [0, .5, 1, .94]}, {where: (t, x, y, i) => t === ROCK && c.layers.sub[i] === ENV.SUB.MINERAL && y > H * .45, bbox: [0, .45, 1, .95]});
    c.region({id: 'bedrock', name: 'Protected bedrock', kind: 'bedrock', bbox: [0, .93, 1, 1], refuge: true}, {where: (t, x, y) => y >= c.Y(bed(x / (W - 1))), bbox: [0, .9, 1, 1]});
    // colonies: nest chamber + sparse tunnels + entrance to the granular band
    const colonies = [
      {id: 'colony-1', u: .14, v: .64, crew: ['grubzilla', 'grubzilla', 'orbitgrub', 'orbitgrub', 'grubzilla']},
      {id: 'colony-2', u: .52, v: .72, crew: ['quasarmole', 'quasarmole', 'orbitgrub', 'quasarmole', 'orbitgrub']},
      {id: 'colony-3', u: .85, v: .62, crew: ['ionbadger', 'orbitgrub', 'ionbadger', 'orbitgrub', 'quasarmole']},
    ];
    const dry = ENV.modules.dry;
    for (const col of colonies) {
      const nx = c.X(col.u), ny = c.Y(col.v), rx = Math.max(9, Math.round(W * .03)), ry = Math.max(6, Math.round(H * .028));
      const idx = c.region({id: col.id, name: 'Colony ' + col.id.slice(-1), kind: 'colony', bbox: [col.u - .09, col.v - .14, col.u + .09, col.v + .1], extra: {catchment: 'tunnel-catchment'}, policy: {dry: true, liquidAllowed: false}}, false);
      col.idx = idx; col.nest = [nx, ny];
      let delegated = false;
      if (dry?.populate) { try { delegated = !!dry.populate(c, idx, {nest: [nx, ny], radius: [rx, ry], species: col.crew}); } catch (e) { c.warn('dry.populate failed: ' + e.message); } }
      if (!delegated) {
        c.ellipse(col.u, col.v, rx / W, ry / H, EMPTY, 0, {jag: .3, region: idx});
        // nest lining (fictional resin) — persistent architecture
        for (let y = ny - ry - 2; y <= ny + ry + 2; y++) for (let x = nx - rx - 2; x <= nx + rx + 2; x++) {
          if (!c.inb(x, y) || c.get(x, y) !== ROCK || c.layers.prot[x + y * W]) continue;
          const nearOpen = c.empty(x + 1, y) || c.empty(x - 1, y) || c.empty(x, y + 1) || c.empty(x, y - 1);
          if (nearOpen && ihashL(x, y, c.seed) < .55) c.setCell(x, y, ROCK, 'nest_resin', {feature: true, region: idx});
        }
        // sparse tunnels: two lateral galleries and an entrance up to the granular band
        for (let k = 0; k < 3; k++) {
          let x = nx + (k - 1) * rx, y = ny; const pts = [[x, y]], dx = k === 1 ? (rng.float() < .5 ? -1 : 1) : (k - 1);
          const up = k === 1;
          for (let s = 0; s < (up ? 6 : 4); s++) {
            if (up) { y -= Math.round(H * .035); x += Math.round((rng.float() - .5) * W * .02); }
            else { x += dx * Math.round(W * (.025 + .02 * rng.float())); y += Math.round((rng.float() - .5) * H * .04); }
            pts.push([x, y]);
            if (up && y <= c.Y(surf(x / (W - 1)) + .07)) break;
          }
          c.tunnel(pts, 2, {region: idx});
        }
      }
      c.mark(idx, {where: (t, x, y) => t === EMPTY && y > c.Y(surf(x / (W - 1)) + .02), bbox: [col.u - .1, col.v - .16, col.u + .1, col.v + .1]});
    }
    // a few unexplored natural voids
    for (let k = 0; k < 4; k++) { const u = .05 + .9 * rng.float(), v = .76 + .12 * rng.float(); c.carve(u, v, .012 + .015 * rng.float(), .01 + .008 * rng.float(), {jag: .5}); }
    c.region({id: 'caves', name: 'Natural voids', kind: 'cave', bbox: [0, .7, 1, .93]}, {where: (t, x, y, i) => t === EMPTY && c.layers.region[i] === c.regionIndex('regolith'), bbox: [0, .7, 1, .94]});
    // lichens/crystal mats lining nests and voids (populated 10-25% of open subsurface habitat)
    c.grow([
      ...colonies.map(col => ({x: col.u, y: col.v, style: 'lichen', g: g(col.id === 'colony-2' ? 'glassroot' : 'spore tower'), scale: .55, spread: .015})),
      {x: .5, y: .82, style: 'crystal', g: g('glassroot'), scale: .3, rounds: 2, spread: .2},
    ], {target: .15, base: Math.max(12, Math.round(Math.sqrt(c.N) * .25))});
    // a few dormant seeds in the granular band (dry-compatible genomes; wake only via dry energy/photons)
    for (let k = 0; k < 6; k++) { const x = c.X(.05 + .9 * rng.float()), y = c.Y(surf(x / (W - 1))) - 1; c.seed(x, y, [g('hex succulent'), g('glassroot')][k % 2], 0); }
    // 8–16 dry burrowers in three colonies, placed in their nests
    for (const col of colonies) col.crew.forEach((id, k) => c.critter(col.nest[0] + (k - 2) * 4, col.nest[1] + ((k & 1) ? 1 : -1), id));
    c.after(() => {
      const r = c.regionIndex('regolith');
      ENV.modules.dry?.adoptRegion?.(r, {mode: 'crustdust', colonies: colonies.map(col => ({region: col.idx, nest: col.nest})), scene: 'lua-crustdust'});
    });
  },
});
function ihashL(x, y, s) { let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ s; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h >>> 0) % 1000) / 1000; }
