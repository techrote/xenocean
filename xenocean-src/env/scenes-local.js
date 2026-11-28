// SCENES (A1) — Solar System ocean-world recipes: Enceladus, Europa, Titan (issue #19).
// Stylised local hypotheses, not measured cross-sections. Parameter overrides are the
// dimensionless tuning values from the #19 table (gS/gW, curr/up, depth/bank, target, growth,
// spawn/cap, retire) plus the per-scene spatial-start extras.
const SC = ENV.modules.scenes;
if (!SC) throw new Error('scenes.js must load before scenes-local.js');
const NASA_OW = {label: 'NASA: ocean worlds', url: 'https://science.nasa.gov/solar-system/ocean-worlds/'};

// ---------------------------------------------------------------------------
SC.define({
  id: 'enceladus-vents', version: 1, name: 'Enceladus Vents', location: 'Enceladus (Saturn II)', variant: 'Mineral vents beneath ice',
  cls: 'LOCAL', evidence: 'strongly-inferred', fluid: 'brine', seed: 20050714, look: 'Amber depths',
  description: 'A cold ice shell roofs a dark salty ocean. Two mineral chimney clusters on an irregular rocky floor feed a few established vent colonies; the rest of the water column is open and dim. The ocean and hydrothermal activity are strongly inferred from Cassini plume data; every organism here is speculative.',
  assumptions: [NASA_OW, {label: 'Cassini: hydrothermal activity', url: 'https://science.nasa.gov/missions/cassini/hydrothermal-activity/'}],
  notes: ['Life shown is a hypothesis, not a detection.', 'Vent heat/chemistry is a local source proxy (fields module), not a calibrated thermal model.', 'Ice shell thickness is compressed for the cutaway.'],
  params: {gravityMode: 0, gravSolid: .025, gravWater: .012, currentStrength: 2.8, currentUpwell: 1.2, seafloorDepth: 18, bankHeight: 5, coolantTarget: .24,
    growthMul: .75, crSpawn: .010, crCap: 45, eraWipeFraction: .32, soilFraction: .42, rockChance: .12, pbrAmbient: .14, pbrEmit: 1.6, fireOn: 0},
  policy: {energy: 'chem'},
  substances: {ROCK: 'vent_rock', SOIL: 'sediment', WATER: 'brine'},
  features: ['ice-roof', 'hydrothermal-vents', 'brine-trails', 'chem-energy'],
  spawn: {critters: {driftjelly: 3, sparkshrimp: 3, lanternsnail: 2, crystalcrab: 1}, genomes: ['glassroot', 'plasma moss', 'Seep colony']},
  eras: {kinds: ['vent-pulse', 'plume-shift', 'ice-calving', 'brine-trail'], fraction: .18, cooldown: 120},
  env: {
    sources: [
      {field: 'temp', x: .27, y: .62, r: .06, rate: .5, region: 'vent-w'}, {field: 'chem', x: .27, y: .6, r: .08, rate: .4, region: 'vent-w'},
      {field: 'temp', x: .70, y: .58, r: .06, rate: .55, region: 'vent-e'}, {field: 'chem', x: .70, y: .56, r: .08, rate: .45, region: 'vent-e'},
      {field: 'temp', x: .5, y: .1, r: .5, rate: -.15, region: 'ice-shell'},
      {field: 'nutrient', x: .5, y: .9, r: .4, rate: .05},
    ],
    devices: [{type: 'vent', x: .27, y: .6, region: 'vent-w', label: 'West chimney field', rate: .5}, {type: 'vent', x: .70, y: .56, region: 'vent-e', label: 'East chimney field', rate: .55}],
    light: {mode: 'none', dir: [0, 1], color: [255, 170, 90], gradient: 0},
    optics: {attenuation: .82, haze: .22, scatter: .35, particles: .4, palette: [[18, 10, 6], [92, 48, 20], [255, 160, 60]]},
  },
  build(c) {
    const {rng} = c;
    // irregular dark rocky floor with sediment in the lows
    const floor = c.curve(u => .855 - .035 * Math.sin(u * Math.PI * 2.3 + .7), .05, 5);
    c.below(floor, ROCK, 'vent_rock');
    c.mottle(t => t === ROCK, 'basalt', {scale: .07, thresh: .6});
    c.band(u => floor(u) - .018, u => floor(u) + .012, SOIL, 'sediment', {only: t => t === EMPTY || t === ROCK});
    c.rect(0, .975, 1, 1, ROCK, 'bedrock', {protect: true});
    // ice shell with brine-ice keel and drips
    c.iceRoof({base: .12, amp: .045, freq: 5, sub: 'ice', deepSub: 'brine_ice', protect: true, drips: .12});
    // two chimney clusters
    const vents = [];
    for (const [u, hs] of [[.27, [.30, .2, .14]], [.70, [.34, .22, .17]]]) {
      hs.forEach((ht, k) => vents.push(c.chimney(u + (k ? (k === 1 ? -1 : 1) * (.035 + rng.float() * .02) : 0), {height: ht, width: .014 + .006 * (2 - k), sub: 'mineral'})));
    }
    // salty water pooled in the floor (brine trails get entrained by the strong currents)
    c.pool(0, 1, {fraction: .07});
    // semantic regions (eras select by kind)
    c.region({id: 'ocean', name: 'Open ocean', kind: 'open-water', bbox: [0, .14, 1, .9]}, {rect: [0, .14, 1, .95], only: t => t === EMPTY || t === WATER});
    c.region({id: 'vent-w', name: 'West vent watershed', kind: 'vent-watershed', bbox: [.12, .4, .42, 1], tags: ['hydrothermal']});
    c.region({id: 'vent-e', name: 'East vent watershed', kind: 'vent-watershed', bbox: [.55, .38, .86, 1], tags: ['hydrothermal']});
    c.region({id: 'plume-w', name: 'West plume', kind: 'thermal-front', bbox: [.22, .2, .32, .55]});
    c.region({id: 'plume-e', name: 'East plume', kind: 'thermal-front', bbox: [.65, .18, .75, .52]});
    c.region({id: 'ice-shell', name: 'Ice shell', kind: 'ice-band', bbox: [0, 0, 1, .2], tags: ['ice']}, {rect: [0, 0, 1, .24], only: t => t === ROCK});
    c.region({id: 'refuge-w', name: 'West chimney refuge', kind: 'refuge', bbox: [.24, .62, .30, .9], refuge: true});
    c.region({id: 'refuge-e', name: 'East chimney refuge', kind: 'refuge', bbox: [.67, .58, .73, .88], refuge: true});
    c.region({id: 'bedrock', name: 'Bedrock', kind: 'bedrock', bbox: [0, .975, 1, 1], refuge: true});
    // established vent colonies + dim floor reefs + hanging ice-underside tendrils
    const g = c.genome;
    c.grow([
      ...vents.slice(0, 3).map(v => ({x: v.x / (c.W - 1) + .03, style: 'vent', g: g('glassroot'), scale: 1.1})),
      ...vents.slice(3).map(v => ({x: v.x / (c.W - 1) - .03, style: 'vent', g: g('spore tower'), scale: 1.1})),
      {x: .2, style: 'crystal', g: g('glassroot'), scale: .8}, {x: .78, style: 'reef', g: g('xenocoral'), scale: .9},
      {x: .48, style: 'hang', g: g('coilvine'), scale: .7, rounds: 2}, {x: .9, style: 'hang', g: g('coilvine'), scale: .5, rounds: 1},
      {x: .08, style: 'mat', g: g('plasma moss'), scale: .6, rounds: 2},
    ], {target: .13});
    // luminous seeds across the floor (uncompiled; vents and brine wake them)
    const seeds = [g('glassroot'), g('plasma moss'), g('Seep colony'), g('moore lantern')];
    for (let k = 0; k < 18; k++) { const x = c.X(.04 + .92 * rng.float()), y = c.floorAt(x, c.Y(.3)); if (y != null) c.seed(x, y, seeds[k % 4], 6); }
    // sparse drifting critters, crawlers at chimney bases
    c.critter(c.X(.4), c.Y(.42), 'driftjelly'); c.critter(c.X(.85), c.Y(.33), 'driftjelly');
    c.critter(c.X(.25), c.Y(.48), 'sparkshrimp'); c.critter(c.X(.31), c.Y(.5), 'sparkshrimp'); c.critter(c.X(.72), c.Y(.45), 'sparkshrimp');
    for (const v of [vents[0], vents[3]]) c.critter(v.x + 10, Math.max(0, v.base - 4), 'lanternsnail');
    c.critter(vents[4].x - 8, Math.max(0, vents[4].base - 4), 'crystalcrab');
  },
});

// ---------------------------------------------------------------------------
SC.define({
  id: 'europa-abyss', version: 1, name: 'Europa Abyss', location: 'Europa (Jupiter II)', variant: 'Dark brine under fractured ice',
  cls: 'LOCAL', evidence: 'strongly-inferred', fluid: 'brine', seed: 19790305, look: 'Midnight reef',
  description: 'A massive, fractured ice ceiling over a layered blue-black ocean. A shallow rocky shelf on one side carries isolated seed patches and dim mature reefs; the centre is left open for swimming. No natural sunlight reaches below the ice; use the photon tool as an artificial probe lamp.',
  assumptions: [NASA_OW, {label: 'NASA: Europa', url: 'https://science.nasa.gov/jupiter/moons/europa/'}],
  notes: ['Life shown is a hypothesis, not a detection.', 'Ice fractures are stylised brine-veined bands; ice melt/refreeze needs the fluids module.', 'Photon tool stands in for an artificial probe light.'],
  params: {gravityMode: 0, gravSolid: .065, gravWater: .030, currentStrength: 1.7, currentUpwell: .45, seafloorDepth: 20, bankHeight: 7, coolantTarget: .28,
    growthMul: .55, crSpawn: .009, crCap: 45, eraWipeFraction: .28, soilFraction: .45, rockChance: .09, pbrAmbient: .10, pbrEmit: 1.5, fireOn: 0},
  policy: {energy: 'chem'},
  substances: {ROCK: 'basalt', SOIL: 'sediment', WATER: 'brine'},
  features: ['ice-roof', 'ice-fractures', 'layered-brine', 'no-sunlight'],
  spawn: {critters: {pixelfry: 3, coilviper: 1, driftjelly: 3, voidwhale: .3}, genomes: ['xenocoral', 'moon lily', 'Firefly Crozier']},
  eras: {kinds: ['fracture-melt', 'brine-plume', 'reef-bleach', 'ice-calving'], fraction: .16, cooldown: 140},
  env: {
    sources: [{field: 'nutrient', x: .3, y: .3, r: .05, rate: .2, region: 'fracture-1'}, {field: 'nutrient', x: .66, y: .34, r: .05, rate: .2, region: 'fracture-2'},
      {field: 'chem', x: .2, y: .64, r: .08, rate: .2, region: 'shelf'}, {field: 'temp', x: .5, y: .25, r: .6, rate: -.2, region: 'ice-shell'}],
    devices: [],
    light: {mode: 'none', dir: [0, 1], color: [120, 170, 255], gradient: 0},
    optics: {attenuation: .9, haze: .12, scatter: .25, particles: .25, palette: [[2, 6, 18], [14, 40, 90], [90, 170, 255]]},
  },
  build(c) {
    const {rng} = c, g = c.genome;
    // massive irregular ice ceiling
    const roof = c.iceRoof({base: .27, amp: .08, freq: 3, sub: 'europa_ice', protect: true, drips: .05});
    c.mottle((t, x, y) => t === ROCK && y < c.H * .38, 'brine_ice', {scale: .09, thresh: .64});
    // fractures: wavy brine-veined columns through the shell
    const fr = [];
    for (const u of [.3, .66, .88]) {
      const x0 = c.X(u); fr.push(x0);
      for (let y = 0; y < c.H * .42; y++) { const x = x0 + Math.round(Math.sin(y * .21 + u * 9) * 2.5); for (let k = -1; k <= 1; k++) if (c.get(x + k, y) === ROCK) c.setCell(x + k, y, ROCK, 'fracture_ice', {protect: y < c.H * .08}); }
    }
    // shallow rocky/sediment shelf on the left, abyss floor on the right
    const shelf = u => u < .34 ? .63 + .05 * u : u < .44 ? .65 + (u - .34) * 2.6 : .92;
    const floor = c.curve(shelf, .02, 6);
    c.below(floor, ROCK, 'basalt');
    c.band(u => floor(u) - .015, u => floor(u) + .01, SOIL, 'sediment', {only: t => t !== WATER});
    c.mottle((t, x, y) => t === ROCK && y > c.H * .5, 'vent_rock', {scale: .1, thresh: .66});
    c.rect(0, .98, 1, 1, ROCK, 'bedrock', {protect: true});
    // layered blue-black water: brine pooled in the abyss
    c.pool(.42, 1, {fraction: .07});
    c.region({id: 'ocean', name: 'Open ocean', kind: 'open-water', bbox: [0, .25, 1, .95]}, {rect: [0, .2, 1, .97], only: t => t === EMPTY || t === WATER});
    c.region({id: 'ice-shell', name: 'Ice shell', kind: 'ice-band', bbox: [0, 0, 1, .38], tags: ['ice']}, {rect: [0, 0, 1, .42], only: t => t === ROCK});
    fr.forEach((x, k) => c.region({id: 'fracture-' + (k + 1), name: 'Fracture ' + (k + 1), kind: 'fracture', bbox: [x / c.W - .03, 0, x / c.W + .03, .45], tags: ['ice']}, {rect: [x / c.W - .03, 0, x / c.W + .03, .45], only: t => t === ROCK}));
    c.region({id: 'shelf', name: 'Rocky shelf', kind: 'shore-band', bbox: [0, .5, .44, .8]});
    c.region({id: 'abyss', name: 'Abyss floor', kind: 'sediment', bbox: [.44, .82, 1, .98]});
    c.region({id: 'reef-refuge', name: 'Shelf reef refuge', kind: 'refuge', bbox: [.06, .52, .16, .66], refuge: true});
    c.region({id: 'bedrock', name: 'Bedrock', kind: 'bedrock', bbox: [0, .98, 1, 1], refuge: true});
    // dim mature reefs on the shelf and abyss floor; hanging tendrils at fractures; open centre
    c.grow([
      {x: .1, style: 'reef', g: g('xenocoral'), scale: 1.2}, {x: .24, style: 'reef', g: g('xenocoral'), scale: .9},
      {x: .37, style: 'kelp', g: g('moon lily'), scale: .7}, {x: .78, style: 'reef', g: g('xenocoral'), scale: 1}, {x: .94, style: 'kelp', g: g('neon fern'), scale: .8},
      ...fr.map(x => ({x: x / (c.W - 1), style: 'hang', g: g('coilvine'), scale: .8, spread: .02})),
    ], {target: .12});
    // isolated seed patches
    for (const [u, n] of [[.17, 5], [.31, 4], [.86, 5]]) for (let k = 0; k < n; k++) { const x = c.X(u + (rng.float() - .5) * .04), y = c.floorAt(x, c.Y(.45)); if (y != null) c.seed(x, y, [g('Firefly Crozier'), g('moon lily'), g('xenocoral')][k % 3], 8); }
    for (let k = 0; k < 5; k++) c.critter(c.X(.42 + k * .04), c.Y(.5 + (k % 2) * .04), 'pixelfry');
    c.critter(c.X(.6), c.Y(.62), 'coilviper');
    c.critter(c.X(.3), c.Y(.48), 'driftjelly'); c.critter(c.X(.75), c.Y(.5), 'driftjelly');
    c.critter(c.X(.55), c.Y(.45), 'voidwhale');
  },
});

// ---------------------------------------------------------------------------
SC.define({
  id: 'titan-kraken', version: 1, name: 'Titan · Kraken Mare', location: 'Titan (Saturn VI)', variant: 'Hydrocarbon bay, dunes and low haze',
  cls: 'LOCAL', evidence: 'observed', fluid: 'hydrocarbon', seed: 20050114, look: 'Orchid ink',
  description: 'An asymmetric shoreline: organic sand dunes over water-ice bedrock slope into a basin of dark methane/ethane analogue under an orange tholin haze. The seas are observed; the sparse cryogenic colonies and the crawling probes are speculative props.',
  assumptions: [NASA_OW, {label: 'NASA: Titan', url: 'https://science.nasa.gov/saturn/moons/titan/'}],
  notes: ['The liquid is a methane/ethane analogue rendered with the legacy coolant solver, not water.', 'Cryogenic life is purely hypothetical.', 'Haze is a static backdrop proxy until the optics module provides scattering.'],
  params: {gravityMode: 0, gravSolid: .067, gravWater: .032, currentStrength: .85, currentUpwell: .10, seafloorDepth: 15, bankHeight: 8, coolantTarget: .20,
    growthMul: .35, crSpawn: .006, crCap: 30, eraWipeFraction: .36, soilFraction: .30, rockChance: .045, coolantMoveChance: .30, coolantEvapRate: .001,
    rainPerTick: 240, rainTicks: 4, pbrAmbient: .35, fireOn: 0},
  policy: {energy: 'chem'},
  substances: {ROCK: 'titan_bedrock', SOIL: 'titan_sediment', SAND: 'organic_sand', WATER: 'hydrocarbon'},
  features: ['hydrocarbon-sea', 'dunes', 'haze', 'methane-rain'],
  spawn: {critters: {scuttlebot: 2, driftjelly: 2, mossmunch: 2, lanternsnail: 1}, genomes: ['moon lily', 'glassroot', 'Lace Spleenwort']},
  habitat: {exclude: ['sky', 'bedrock']},
  eras: {kinds: ['methane-storm', 'shore-retreat', 'dune-migration', 'haze-dim'], fraction: .15, cooldown: 150},
  env: {
    sources: [{field: 'temp', x: .5, y: .2, r: .6, rate: -.25}, {field: 'chem', x: .72, y: .85, r: .12, rate: .12, region: 'sea'}],
    devices: [{type: 'lamp', x: .2, y: .42, region: 'dunes', label: 'Probe lamp (fictional)', rate: .3}],
    light: {mode: 'top', dir: [.3, 1], color: [255, 170, 90], gradient: .7, intensity: .35},
    optics: {attenuation: .55, haze: .75, scatter: .6, particles: .2, palette: [[40, 24, 14], [150, 96, 44], [230, 170, 90]]},
  },
  build(c) {
    const {rng} = c, g = c.genome;
    // haze sky backdrop (EMPTY-typed substances, stratified)
    const sky = c.curve(.33, .02, 2);
    for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) { const v = y / (c.H - 1), s = sky(x / (c.W - 1)); if (v < s) c.setCell(x, y, EMPTY, v < s * .55 || (v < s * .75 && c.noise.n2(x * .08, y * .2, 3) > .55) ? 'titan_haze_hi' : 'titan_haze_lo'); }
    // asymmetric terrain: dune field (left), steep shore, deep basin (right)
    const surf = c.curve(u => u < .42 ? .5 + .1 * u / .42 - .035 * Math.abs(Math.sin(u * 22)) : u < .58 ? .6 + (u - .42) * 1.75 : .89 - .1 * Math.max(0, u - .9) * 8, .015, 7);
    const bed = c.curve(u => Math.min(.97, surf(u) + (u < .5 ? .13 : .03)), .025, 4);
    c.below(bed, ROCK, 'titan_bedrock');
    c.band(surf, bed, SAND, 'organic_sand', {only: t => t === EMPTY || t === ROCK});
    for (let x = 0; x < c.W; x++) { const u = x / (c.W - 1); if (u > .52) { const y0 = c.Y(surf(u)); for (let y = y0; y < y0 + 3; y++) if (c.get(x, y) === SAND) c.setCell(x, y, SOIL, 'titan_sediment'); } }
    c.mottle((t, x, y) => t === ROCK, 'ice', {scale: .14, thresh: .78});
    c.rect(0, .975, 1, 1, ROCK, 'bedrock', {protect: true});
    // probe lander on the dunes (protected landmark)
    const px = c.X(.2), py = c.ground(px, c.Y(.38));
    c.cellRect(px - 5, py - 4, px + 5, py - 2, ROCK, 'metal', {feature: true, protect: true}); c.cellRect(px - 3, py - 6, px + 3, py - 5, ROCK, 'glass', {feature: true, protect: true});
    c.setCell(px - 5, py - 1, ROCK, 'metal', {feature: true, protect: true}); c.setCell(px + 5, py - 1, ROCK, 'metal', {feature: true, protect: true}); c.setCell(px, py - 7, ROCK, 'lamp', {feature: true, protect: true});
    // hydrocarbon sea pooled in the basin
    c.pool(.45, 1, {fraction: .12});
    c.region({id: 'sky', name: 'Haze', kind: 'sky', bbox: [0, 0, 1, .34]}, {where: (t, x, y) => y < c.Y(sky(x / (c.W - 1))), bbox: [0, 0, 1, .4]});
    c.region({id: 'dunes', name: 'Dune field', kind: 'dunes', bbox: [0, .34, .5, .7]}, {where: (t, x, y) => y >= c.Y(sky(x / (c.W - 1))), bbox: [0, .3, .5, .75]});
    c.region({id: 'shore', name: 'Shore band', kind: 'shore-band', bbox: [.45, .5, .62, .92]});
    c.region({id: 'sea', name: 'Kraken basin', kind: 'open-water', bbox: [.6, .5, 1, .97]}, {where: (t, x, y) => y >= c.Y(sky(x / (c.W - 1))), bbox: [.6, .3, 1, .97]});
    c.region({id: 'probe', name: 'Probe landing site', kind: 'refuge', bbox: [.17, .3, .23, .5], refuge: true});
    c.region({id: 'bedrock', name: 'Bedrock', kind: 'bedrock', bbox: [0, .975, 1, 1], refuge: true});
    // sparse speculative cryogenic colonies
    c.grow([
      {x: .5, style: 'lily', g: g('moon lily'), scale: .9}, {x: .56, style: 'mat', g: g('plasma moss'), scale: .9},
      {x: .7, style: 'crystal', g: g('glassroot'), scale: .9}, {x: .86, style: 'reef', g: g('xenocoral'), scale: .8},
      {x: .33, style: 'shrub', g: g('hex succulent'), scale: .6}, {x: .95, style: 'mat', g: g('plasma moss'), scale: .7},
    ], {target: .11});
    for (let k = 0; k < 10; k++) { const x = c.X(.46 + .5 * rng.float()), y = c.floorAt(x, c.Y(.5)); if (y != null) c.seed(x, y, [g('moon lily'), g('Lace Spleenwort'), g('glassroot')][k % 3], 6); }
    c.critter(c.X(.12), c.Y(.45), 'scuttlebot'); c.critter(c.X(.36), c.Y(.5), 'scuttlebot');
    c.critter(c.X(.7), c.Y(.62), 'driftjelly'); c.critter(c.X(.88), c.Y(.66), 'driftjelly');
    c.critter(c.X(.78), c.Y(.75), 'mossmunch'); c.critter(c.X(.82), c.Y(.78), 'mossmunch');
  },
});
