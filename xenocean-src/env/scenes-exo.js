// SCENES (A1) — extrasolar recipes: TRAPPIST-1 e, LHS 1140 b, TOI-270 d (issue #19).
// Candidate oceans and all biology here are hypotheses, not detections.
const SC = ENV.modules.scenes;
if (!SC) throw new Error('scenes.js must load before scenes-exo.js');

// ---------------------------------------------------------------------------
SC.define({
  id: 'trappist1e-terminator', version: 1, name: 'TRAPPIST-1 e · Terminator', location: 'TRAPPIST-1 e', variant: 'Red-dwarf-lit coastal / ice margin',
  cls: 'EXO', evidence: 'hypothetical', fluid: 'water', seed: 20170222, look: 'Amber depths',
  description: 'A hypothetical sea at the day–night terminator. Red-dwarf light pours in from one side over a shallow shore thick with photosensitive mats and kelp; across the terminator the water deepens into shadow with sparse organisms and a cold ice edge. Atmosphere, ocean and ecosystem are all assumptions.',
  assumptions: [{label: 'Webb: TRAPPIST-1 system', url: 'https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/'}],
  notes: ['Neither an ocean nor an atmosphere is confirmed for TRAPPIST-1 e.', 'Side light is pre-seeded photon light plus optics data; lamps/lighting fields replace it when present.'],
  params: {gravityMode: 0, gravSolid: .095, gravWater: .048, currentStrength: 2.4, currentUpwell: .5, seafloorDepth: 18, bankHeight: 8, coolantTarget: .23,
    growthMul: 1.10, crSpawn: .015, crCap: 60, eraWipeFraction: .38, soilFraction: .68, rockChance: .055, pbrAmbient: .32, sunPaint: 105, fireOn: 0},
  policy: {energy: 'photo'},
  substances: {SOIL: 'red_sediment', SAND: 'red_sand', ROCK: 'basalt'},
  features: ['side-light', 'terminator', 'ice-edge', 'photosynthesis'],
  spawn: {critters: {bloomboing: 3, mossmunch: 3, pixelfry: 2, scuttlebot: 1, coilviper: .6, seahorse: 2, starfish: 1.5, angelfish: 2.5, bugeyedgoldfish: 2.5}, genomes: ['neon fern', 'signal reed', 'Heliac pinwheel']},
  eras: {kinds: ['flare', 'terminator-drift', 'ice-advance', 'upwelling'], fraction: .2, cooldown: 100},
  env: {
    sources: [{field: 'light', x: 0, y: .35, r: .55, rate: .8, region: 'lit-shore'}, {field: 'temp', x: .15, y: .5, r: .35, rate: .25, region: 'lit-shore'},
      {field: 'temp', x: .9, y: .3, r: .3, rate: -.3, region: 'ice-edge'}, {field: 'nutrient', x: .52, y: .8, r: .12, rate: .2, region: 'terminator'}],
    devices: [],
    light: {mode: 'side', dir: [1, .35], color: [255, 112, 72], gradient: .85, intensity: 1},
    optics: {attenuation: .45, haze: .18, scatter: .4, caustics: .5, palette: [[30, 8, 6], [170, 60, 40], [255, 150, 90]]},
  },
  build(c) {
    const {rng} = c, g = c.genome;
    // land/beach on the far left sloping to a shallow shelf, then deep shadowed water to the right
    const surf = c.curve(u => u < .16 ? .5 + .2 * u : u < .48 ? .53 + (u - .16) * .9 : .82 + .06 * Math.sin((u - .48) * 6), .018, 6);
    c.below(surf, SOIL, 'red_sediment');
    c.band(u => surf(u) - .004, u => surf(u) + .02, SAND, 'red_sand', {only: t => t !== EMPTY, region: undefined});
    const deep = c.curve(u => Math.min(.97, surf(u) + .1), .03, 4);
    c.below(deep, ROCK, 'basalt');
    c.mottle(t => t === SOIL, 'sediment', {scale: .1, thresh: .7});
    c.rect(0, .98, 1, 1, ROCK, 'bedrock', {protect: true});
    // cold edge: grounded ice foot with a calving face on the right
    const iceTop = c.curve(u => .34 + .6 * Math.max(0, .92 - u), .02, 6);
    const faceC = c.curve(.84, .03, 9);
    for (let x = c.X(.76); x < c.W; x++) { const u = x / (c.W - 1); for (let y = c.Y(iceTop(u)); y < c.Y(surf(u)) + 2; y++) if (u >= faceC(y / (c.H - 1))) c.setCell(x, y, ROCK, y < c.Y(.55) ? 'ice' : 'brine_ice', {protect: y < c.Y(iceTop(u)) + 2}); }
    // sea level shared across the basin
    c.pool(.12, .95, {fraction: .16});
    // ice floes riding the waterline on the cold side
    let wl = c.H - 1; for (let y = 0; y < c.H; y++) if (c.get(c.X(.65), y) === WATER) { wl = y; break; }
    for (const [u, r] of [[.6, .028], [.69, .02], [.76, .014]]) c.ellipse(u, (wl - 1) / (c.H - 1), r, .011, ROCK, 'ice', {jag: .3});
    // red light falling from the left: photon light layer with a horizontal gradient
    c.light((x, y) => { const u = x / (c.W - 1); return u < .55 ? (1 - u / .55) * (1 - .4 * y / c.H) : 0; }, 105);
    c.region({id: 'sea', name: 'Open sea', kind: 'open-water', bbox: [.1, .3, .93, .95]}, {rect: [.1, .0, .93, .97], only: t => t === EMPTY || t === WATER});
    c.region({id: 'lit-shore', name: 'Lit shore', kind: 'shore-band', bbox: [0, .3, .36, .8], tags: ['photic'], policy: {energy: 'photo'}});
    c.region({id: 'terminator', name: 'Terminator', kind: 'thermal-front', bbox: [.42, .2, .6, .95]});
    c.region({id: 'night-side', name: 'Night side', kind: 'shadow', bbox: [.6, .2, .93, .95]});
    c.region({id: 'ice-edge', name: 'Cold ice edge', kind: 'ice-band', bbox: [.7, 0, 1, .9], tags: ['ice']}, {where: t => t === ROCK, bbox: [.7, 0, 1, .9]});
    c.region({id: 'photo-refuge', name: 'Shore kelp refuge', kind: 'refuge', bbox: [.14, .45, .22, .65], refuge: true});
    c.region({id: 'bedrock', name: 'Bedrock', kind: 'bedrock', bbox: [0, .98, 1, 1], refuge: true});
    // dense on the lit side, sparse in the shadow
    c.grow([
      {x: .04, style: 'mat', g: g('plasma moss'), scale: 1.1}, {x: .1, style: 'shrub', g: g('ironbloom'), scale: .7},
      {x: .18, style: 'kelp', g: g('neon fern'), scale: 1.3}, {x: .25, style: 'kelp', g: g('signal reed'), scale: 1.2},
      {x: .32, style: 'kelp', g: g('neon fern'), scale: 1.1}, {x: .4, style: 'reef', g: g('xenocoral'), scale: .8},
      {x: .66, style: 'vent', g: g('glassroot'), scale: .5, rounds: 2}, {x: .84, style: 'crystal', g: g('glassroot'), scale: .4, rounds: 2},
    ], {target: .15});
    for (let k = 0; k < 14; k++) { const x = c.X(.05 + .5 * rng.float() * rng.float()), y = c.floorAt(x, c.Y(.3)); if (y != null) c.seed(x, y, [g('neon fern'), g('signal reed'), g('Heliac pinwheel')][k % 3], 12); }
    for (const [u, v, id] of [[.2, .62, 'bloomboing'], [.26, .6, 'bloomboing'], [.32, .66, 'bloomboing'], [.22, .7, 'mossmunch'], [.3, .72, 'mossmunch'], [.38, .7, 'mossmunch'], [.08, .45, 'scuttlebot'], [.75, .75, 'coilviper']]) c.critter(c.X(u), c.Y(v), id);
  },
});

// ---------------------------------------------------------------------------
SC.define({
  id: 'lhs1140b-eyeball', version: 1, name: 'LHS 1140 b · Eyeball', location: 'LHS 1140 b', variant: 'Open substellar water beside glacier',
  cls: 'EXO', evidence: 'hypothetical', fluid: 'water', seed: 20240701, look: 'Tidepool dusk',
  description: 'A model-dependent "eyeball" ocean: bright open substellar water meets a glacier wall. An overhanging ice shelf shelters a marginal nursery; the glacier interior is dark and creviced, and high-pressure-ice analogue forms the deep substrate instead of an exposed rocky floor.',
  assumptions: [{label: 'LHS 1140 b JWST spectroscopy (arXiv:2406.15136)', url: 'https://arxiv.org/abs/2406.15136'}],
  notes: ['An ocean on LHS 1140 b is one of several viable models (others: mini-Neptune).', 'High-pressure ice is a labelled analogue substrate.'],
  params: {gravityMode: 0, gravSolid: .150, gravWater: .072, currentStrength: 1.8, currentUpwell: .4, seafloorDepth: 22, bankHeight: 6, coolantTarget: .30,
    growthMul: .85, crSpawn: .012, crCap: 55, eraWipeFraction: .30, soilFraction: .52, rockChance: .04, pbrAmbient: .38, sunPaint: 95, fireOn: 0},
  policy: {energy: 'photo'},
  substances: {SOIL: 'lhs_silt', ROCK: 'hp_ice', SAND: 'sediment'},
  features: ['glacier', 'substellar-light', 'ice-margin-nursery', 'hp-ice'],
  spawn: {critters: {pixelfry: 3, bloomboing: 2, driftjelly: 1, lanternsnail: 1, mossmunch: 1, seahorse: 2, starfish: 1.5, angelfish: 2.5, bugeyedgoldfish: 2.5}, genomes: ['moon lily', 'signal reed', 'Tidal aster']},
  eras: {kinds: ['calving', 'meltwater-pulse', 'bloom', 'ice-advance'], fraction: .17, cooldown: 120},
  env: {
    sources: [{field: 'light', x: .25, y: 0, r: .45, rate: .7, region: 'substellar'}, {field: 'temp', x: .25, y: .2, r: .4, rate: .2, region: 'substellar'},
      {field: 'temp', x: .82, y: .5, r: .35, rate: -.35, region: 'glacier'}, {field: 'nutrient', x: .55, y: .3, r: .08, rate: .2, region: 'nursery'}],
    devices: [],
    light: {mode: 'top', dir: [-.3, 1], color: [255, 214, 170], gradient: .6, intensity: 1},
    optics: {attenuation: .35, haze: .1, scatter: .3, caustics: .7, palette: [[16, 24, 40], [120, 150, 190], [255, 220, 190]]},
  },
  build(c) {
    const {rng} = c, g = c.genome;
    // deep high-pressure-ice analogue substrate, glacial silt over it under the open water
    const hp = c.curve(u => .9 - .05 * u, .02, 4);
    c.below(hp, ROCK, 'hp_ice');
    const silt = c.curve(u => u < .6 ? .84 + .04 * Math.sin(u * 7) : .86, .015, 6);
    c.band(silt, hp, SOIL, 'lhs_silt', {only: t => t === EMPTY});
    c.rect(0, .985, 1, 1, ROCK, 'bedrock', {protect: true});
    // glacier: wall from the right with a calving face, an overhanging shelf at the top
    const face = c.curve(u => u, .025, 6);
    const shelfB = c.curve(.13, .015, 7);
    for (let y = 0; y < c.H; y++) {
      const v = y / (c.H - 1), fx = .62 + .05 * Math.sin(v * 9) + (face(v) - v);
      for (let x = 0; x < c.W; x++) {
        const u = x / (c.W - 1);
        const inGlacier = u > fx || (v < shelfB(u) && u > .44 - .04 * v);
        if (inGlacier && c.get(x, y) === EMPTY) c.setCell(x, y, ROCK, v > .62 ? 'hp_ice' : 'glacier', {protect: y < 2});
      }
    }
    c.mottle((t, x, y) => t === ROCK && x > c.W * .6 && y < c.H * .75, 'ice', {scale: .09, thresh: .62});
    // dark crevasse caves inside the glacier
    for (const [u, v, rx, ry] of [[.8, .32, .05, .04], [.9, .55, .04, .05], [.74, .62, .035, .03]]) c.carve(u, v, rx, ry, {jag: .35});
    c.pool(0, .66, {fraction: .19});
    c.light((x, y) => { const u = x / (c.W - 1), v = y / (c.H - 1); return u < .6 ? Math.max(0, 1 - Math.hypot(u - .25, v) * 1.6) : 0; }, 95);
    c.region({id: 'substellar', name: 'Substellar open water', kind: 'open-water', bbox: [0, 0, .62, .9], tags: ['photic'], policy: {energy: 'photo'}}, {rect: [0, 0, .7, .92], only: t => t === EMPTY || t === WATER});
    c.region({id: 'nursery', name: 'Ice-margin nursery', kind: 'refuge', bbox: [.44, .12, .62, .45], refuge: true}, {rect: [.44, .12, .62, .45], only: t => t === EMPTY || t === WATER});
    c.region({id: 'glacier', name: 'Glacier', kind: 'ice-band', bbox: [.56, 0, 1, .9], tags: ['ice']}, {where: t => t === ROCK, bbox: [.4, 0, 1, .9]});
    c.region({id: 'margin', name: 'Ice margin', kind: 'shore-band', bbox: [.52, .1, .66, .9]}, {where: t => t === EMPTY || t === WATER, bbox: [.52, .1, .7, .9]});
    c.region({id: 'crevasse', name: 'Crevasses', kind: 'cave', bbox: [.7, .25, .96, .7]}, {where: t => t === EMPTY, bbox: [.68, .2, 1, .72]});
    c.region({id: 'hp-floor', name: 'High-pressure ice analogue', kind: 'sediment', bbox: [0, .84, 1, .98]}, {where: t => t !== EMPTY && t !== WATER, bbox: [0, .8, 1, .985]});
    c.region({id: 'bedrock', name: 'Bedrock', kind: 'bedrock', bbox: [0, .985, 1, 1], refuge: true});
    c.grow([
      {x: .5, style: 'hang', g: g('coilvine'), scale: 1, spread: .05}, {x: .57, style: 'lily', g: g('moon lily'), scale: .9},
      {x: .06, style: 'kelp', g: g('neon fern'), scale: 1}, {x: .16, style: 'reef', g: g('xenocoral'), scale: .9},
      {x: .3, style: 'kelp', g: g('signal reed'), scale: 1}, {x: .44, style: 'mat', g: g('plasma moss'), scale: .8},
      {x: .82, y: .32, style: 'crystal', g: g('glassroot'), scale: .4, rounds: 2, spread: 0},
    ], {target: .14});
    for (let k = 0; k < 12; k++) { const x = c.X(.03 + .55 * rng.float()), y = c.floorAt(x, c.Y(.2)); if (y != null) c.seed(x, y, [g('moon lily'), g('signal reed'), g('Tidal aster')][k % 3], 10); }
    for (const [u, v, id] of [[.22, .5, 'pixelfry'], [.26, .52, 'pixelfry'], [.3, .48, 'pixelfry'], [.34, .54, 'pixelfry'], [.12, .6, 'bloomboing'], [.4, .58, 'bloomboing'], [.52, .3, 'driftjelly'], [.2, .84, 'lanternsnail']]) c.critter(c.X(u), c.Y(v), id);
  },
});

// ---------------------------------------------------------------------------
SC.define({
  id: 'toi270d-continuum', version: 1, name: 'TOI-270 d · Continuum', location: 'TOI-270 d', variant: 'Depth-graded fluid column, no fixed surface',
  cls: 'EXO', evidence: 'hypothetical', fluid: 'continuum', seed: 20190807, look: 'Nebula ink',
  description: 'A local vertical slice through a hypothetical H2-rich, water-bearing envelope: broad density stratification, strong circulation cells, and suspended growth structures on anchored scaffolds. There is no seabed and no liquid surface. This legacy view is an approximation; the fluids module replaces it with a mass-accounted continuum.',
  assumptions: [{label: 'TOI-270 d interior alternatives (MNRAS 545, staf1969)', url: 'https://academic.oup.com/mnras/article/545/1/staf1969/8340351'}],
  notes: ['LEGACY FALLBACK APPROXIMATION: stratification is a backdrop proxy; the coolant target (.12) is kept as data only and the trickle is disabled so no hard liquid line forms.',
    'The bottom band is a model boundary, not a seabed.', 'Life in hot high-pressure fluid is not implied; suspended structures are fictional scaffolds.'],
  params: {gravityMode: 0, gravSolid: .13, gravWater: .063, currentStrength: 3.0, currentUpwell: 1.0, seafloorDepth: 10, bankHeight: 2, coolantTarget: .12,
    growthMul: .45, crSpawn: .007, crCap: 35, eraWipeFraction: .42, soilFraction: .25, rockChance: .02, pbrAmbient: .16, pbrEmit: 1.8, coolantMoveChance: .65, fireOn: 0,
    coolantTrickleOn: 0},
  policy: {energy: 'chem'},
  substances: {ROCK: 'anchor_rock', SOIL: 'sediment', WATER: 'supercritical'},
  features: ['continuum', 'stratification', 'circulation-cells', 'no-surface'],
  spawn: {critters: {driftjelly: 3, voidwhale: .4, sparkshrimp: 2, vinevac: 1}, genomes: ['Bitlace pinnae', 'coilvine', 'plasma moss']},
  habitat: {exclude: ['bedrock', 'boundary']},
  eras: {kinds: ['convective-overturn', 'density-inversion', 'scaffold-shear'], fraction: .2, cooldown: 90},
  env: {
    sources: [{field: 'temp', x: .5, y: 1, r: .7, rate: .5, region: 'stratum-deep'}, {field: 'chem', x: .5, y: .55, r: .3, rate: .2, region: 'stratum-mid'}, {field: 'temp', x: .5, y: 0, r: .5, rate: -.2, region: 'stratum-upper'}],
    devices: [],
    light: {mode: 'top', dir: [0, 1], color: [190, 170, 255], gradient: .9, intensity: .25},
    optics: {attenuation: .7, haze: .6, scatter: .55, particles: .7, palette: [[10, 14, 40], [60, 80, 150], [190, 170, 255]]},
  },
  build(c) {
    const {rng} = c, g = c.genome;
    // stratified envelope backdrop with noisy density boundaries
    const b1 = c.curve(.33, .04, 3), b2 = c.curve(.67, .05, 3);
    for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
      const u = x / (c.W - 1), v = y / (c.H - 1), n = (c.noise.fbm2(x * .05, y * .12, 3, 5) - .5) * .06;
      c.setCell(x, y, EMPTY, v + n < b1(u) ? 'toi_upper' : v + n < b2(u) ? 'toi_mid' : 'toi_deep');
    }
    // model boundary (not a seabed)
    const edge = c.curve(.955, .01, 5);
    c.below(edge, ROCK, 'deep_boundary', {protect: true});
    // anchored suspended scaffolds
    const anchors = [];
    const spots = [[.14, .28], [.4, .2], [.72, .3], [.25, .55], [.58, .5], [.86, .6], [.42, .78]];
    for (const [u, v] of spots) {
      const ju = u + (rng.float() - .5) * .04, jv = v + (rng.float() - .5) * .04;
      c.ellipse(ju, jv, .018 + .012 * rng.float(), .012 + .01 * rng.float(), ROCK, 'anchor_rock', {jag: .4, feature: true});
      c.ellipse(ju, jv, .006, .006, ROCK, 'mineral', {feature: true, protect: true});
      anchors.push([ju, jv]);
    }
    c.region({id: 'stratum-upper', name: 'Upper envelope', kind: 'density-layer', bbox: [0, 0, 1, .33]}, {where: (t, x, y) => y / (c.H - 1) < b1(x / (c.W - 1)), bbox: [0, 0, 1, .45]});
    c.region({id: 'stratum-mid', name: 'Mixed envelope', kind: 'density-layer', bbox: [0, .33, 1, .67]}, {where: (t, x, y) => { const u = x / (c.W - 1), v = y / (c.H - 1); return v >= b1(u) && v < b2(u); }, bbox: [0, .2, 1, .8]});
    c.region({id: 'stratum-deep', name: 'Dense deep envelope', kind: 'density-layer', bbox: [0, .67, 1, .95]}, {where: (t, x, y) => y / (c.H - 1) >= b2(x / (c.W - 1)), bbox: [0, .5, 1, 1]});
    for (let k = 0; k < 3; k++) c.region({id: 'cell-' + (k + 1), name: 'Circulation cell ' + (k + 1), kind: 'circulation-cell', bbox: [k / 3, .05, (k + 1) / 3, .93]}, false);
    c.region({id: 'anchors', name: 'Anchor scaffolds', kind: 'refuge', bbox: [0, .1, 1, .85], refuge: true}, {where: t => t === ROCK, bbox: [0, .1, 1, .88]});
    c.region({id: 'boundary', name: 'Model boundary', kind: 'boundary', bbox: [0, .94, 1, 1], refuge: true}, {where: t => t === ROCK, bbox: [0, .92, 1, 1]});
    // suspended growth on and around the scaffolds; free-floating drift clusters
    const gs = [];
    anchors.forEach(([u, v], k) => {
      gs.push({x: u, y: v - .05, style: 'kelp', g: g(k % 2 ? 'signal reed' : 'neon fern'), scale: .7, spread: .01});
      gs.push({x: u, y: v + .04, style: 'hang', g: g('coilvine'), scale: .6, spread: .01});
    });
    for (const [u, v] of [[.08, .45], [.3, .38], [.52, .32], [.66, .7], [.9, .4], [.2, .8], [.8, .82]]) gs.push({x: u, y: v, style: 'drift', g: g('plasma moss'), scale: .55, spread: .05});
    c.grow(gs, {target: .12});
    // suspended particles/seeds (they drift in the circulation cells)
    for (let k = 0; k < 26; k++) c.seed(c.X(.03 + .94 * rng.float()), c.Y(.1 + .7 * rng.float()), [g('Bitlace pinnae'), g('coilvine'), g('plasma moss')][k % 3], 4);
    for (const [u, v, id] of [[.2, .4, 'driftjelly'], [.55, .62, 'driftjelly'], [.85, .3, 'driftjelly'], [.45, .4, 'voidwhale'], [.3, .7, 'sparkshrimp'], [.7, .45, 'sparkshrimp'], [.62, .2, 'vinevac'], [.12, .66, 'vinevac']]) c.critter(c.X(u), c.Y(v), id);
  },
});
