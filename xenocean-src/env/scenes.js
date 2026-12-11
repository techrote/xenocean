// ============================================================================
// SCENES (A1) — versioned declarative scene catalogue + atomic loader (issue #19).
// Contract: xenocean-src/ARCHITECTURE.md §scenes. Recipes live in scenes-local.js,
// scenes-exo.js and scenes-lua.js; the panel in scene-ui.js.
//
// Load pipeline (load(id,opts)):
//   validate → resolve params DEF → look → scene params → derived(W,H) → user override
//   → lock preflight → STAGE: build(ctx) into private buffers (no live mutation)
//   → COMMIT (paused): checkpoint → sceneUnload → params → grid → clear layers/actors/fire/
//     coolant/timers → regions → copy buffers → deferred plants/critters → sceneBuild(ctx)
//   → recount → sceneLoaded → unpause.
// Recipes are deterministic in (id, version, seed, W, H): they use ctx.rng / ctx noise only.
// ============================================================================
const SCHEMA = 'xenocean.scene.v1';
const STORE = 'xenocean.scenes.v1';
const CLASSES = ['LOCAL', 'EXO', 'EXPERIMENTAL'];
const EVIDENCE = {
  'observed': 'Observed',
  'strongly-inferred': 'Strongly inferred',
  'hypothetical': 'Hypothetical',
  'engineered': 'Engineered (fictional)',
};
const FLUIDS = {
  water: 'Water analogue (legacy coolant)',
  brine: 'Salty water / brine analogue',
  hydrocarbon: 'Methane/ethane analogue (not water)',
  continuum: 'Supercritical continuum (legacy fallback approximation)',
  none: 'No open liquid (dry)',
};
const TYPES = {EMPTY, SOIL, SAND, WATER, SEED, STEM, FROND, BLOOM, ROCK, VINE, GLOW, FUNGUS, CACTUS, REED, CRYSTAL, PETAL, POD, CORAL, TENDRIL, LILY, THORN};
const TYPE_NAMES = Object.keys(TYPES);
const isLife = t => t === SEED || (t >= STEM && t <= THORN && t !== ROCK);
const isSubstrate = t => t === SOIL || t === SAND || t === ROCK;
// Session keys survive a scene load (display/runtime preferences, not world identity).
const SESSION_KEYS = new Set(['speed', 'renderFps', 'maxSteps', 'autoFit', 'targetCells', 'gridW', 'gridH', 'brush', 'pbrOn', 'plasmaThemeFade']);
const GRID_KEYS = new Set(['autoFit', 'targetCells', 'gridW', 'gridH']);
const DEFAULT_HABITAT_EXCLUDE = ['sky', 'vacuum', 'exterior', 'hull', 'structure', 'corridor', 'bedrock'];

// ---------- scene-specific substances (shared baseline lives in env-core) ----------
const S = (k, d) => ENV.defineSubstance(k, d);
// Backdrop substances are EMPTY-typed: render-base tints open cells that carry them (sky, haze, strata fog).
S('vacuum', {name: 'vacuum (backdrop)', type: EMPTY, rgb: [5, 6, 11], mix: .93, grain: .05, tags: ['backdrop']});
S('starfield', {name: 'vacuum star (backdrop)', type: EMPTY, rgb: [150, 160, 190], mix: .7, grain: .3, tags: ['backdrop']});
S('titan_haze_hi', {name: 'tholin haze (backdrop)', type: EMPTY, rgb: [150, 96, 44], mix: .62, grain: .04, tags: ['backdrop']});
S('titan_haze_lo', {name: 'thin haze (backdrop)', type: EMPTY, rgb: [96, 62, 40], mix: .45, grain: .04, tags: ['backdrop']});
S('toi_upper', {name: 'H2-rich envelope (backdrop)', type: EMPTY, rgb: [70, 58, 120], mix: .38, grain: .06, tags: ['backdrop', 'continuum']});
S('toi_mid', {name: 'mixed envelope (backdrop)', type: EMPTY, rgb: [40, 62, 118], mix: .46, grain: .06, tags: ['backdrop', 'continuum']});
S('toi_deep', {name: 'dense deep envelope (backdrop)', type: EMPTY, rgb: [20, 34, 80], mix: .58, grain: .06, tags: ['backdrop', 'continuum']});
S('red_glow', {name: 'red-dwarf light (backdrop)', type: EMPTY, rgb: [120, 44, 30], mix: .28, grain: .03, tags: ['backdrop', 'light']});
S('packed_regolith', {name: 'cohesive regolith', type: ROCK, rgb: [118, 118, 124], grain: .22, tags: ['solid', 'dry', 'regolith', 'cohesive', 'diggable']});
S('compact_rock', {name: 'compacted regolith layer', type: ROCK, rgb: [92, 92, 100], grain: .18, tags: ['solid', 'dry', 'regolith', 'compact', 'diggable']});
S('crater_rim', {name: 'crater rim breccia', type: ROCK, rgb: [168, 168, 172], grain: .2, tags: ['solid', 'dry', 'regolith']});
S('surface_dust', {name: 'surface dust', type: SAND, rgb: [178, 178, 182], grain: .14, tags: ['granular', 'dry', 'regolith']});
S('nest_resin', {name: 'colony nest lining (fictional)', type: ROCK, rgb: [176, 140, 92], grain: .1, emissive: .2, tags: ['solid', 'structure', 'nest']});
S('europa_ice', {name: 'europan shell ice', type: ROCK, rgb: [176, 204, 222], grain: .1, tags: ['ice', 'solid', 'meltable']});
S('fracture_ice', {name: 'fractured brine-veined ice', type: ROCK, rgb: [96, 130, 168], grain: .14, tags: ['ice', 'solid', 'meltable']});
S('vent_rock', {name: 'hydrothermal rock', type: ROCK, rgb: [70, 52, 46], grain: .16, tags: ['rock', 'solid']});
S('titan_bedrock', {name: 'water-ice bedrock', type: ROCK, rgb: [92, 80, 86], grain: .12, tags: ['ice', 'solid']});
S('titan_sediment', {name: 'tholin sediment', type: SOIL, rgb: [88, 62, 44], grain: .14, tags: ['granular', 'organic']});
S('red_sediment', {name: 'shore sediment', type: SOIL, rgb: [118, 70, 54], grain: .14, tags: ['granular']});
S('red_sand', {name: 'shore sand', type: SAND, rgb: [170, 104, 72], grain: .14, tags: ['granular']});
S('lhs_silt', {name: 'glacial silt', type: SOIL, rgb: [80, 104, 116], grain: .12, tags: ['granular']});
S('glacier', {name: 'glacier ice', type: ROCK, rgb: [206, 230, 242], grain: .07, tags: ['ice', 'solid', 'meltable']});
S('deep_boundary', {name: 'model boundary (not a seabed)', type: ROCK, rgb: [26, 34, 64], grain: .1, tags: ['solid', 'boundary']});
S('anchor_rock', {name: 'suspended anchor scaffold', type: ROCK, rgb: [82, 76, 112], grain: .12, tags: ['solid', 'structure']});
S('lamp', {name: 'lamp housing', type: ROCK, rgb: [250, 236, 180], grain: 0, emissive: .9, mix: .95, tags: ['solid', 'structure', 'lamp']});
S('hull_dark', {name: 'hull frame', type: ROCK, rgb: [44, 48, 56], grain: .03, tags: ['solid', 'structure']});
S('reservoir', {name: 'reservoir tank wall', type: ROCK, rgb: [96, 140, 160], grain: .02, mix: .8, tags: ['solid', 'structure', 'glass']});
S('collector', {name: 'solar collector (fictional)', type: ROCK, rgb: [60, 76, 120], grain: .02, emissive: .2, tags: ['solid', 'structure']});

// ---------- small deterministic helpers ----------
const ihash = (a, b, c) => { let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
const fade = t => t * t * (3 - 2 * t);
function makeNoise(seed) {
  const n1 = (x, salt = 0) => { const i = Math.floor(x), f = fade(x - i); return ihash(seed + salt, i, 7) * (1 - f) + ihash(seed + salt, i + 1, 7) * f; };
  const n2 = (x, y, salt = 0) => {
    const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j), s = seed + salt;
    const a = ihash(s, i, j), b = ihash(s, i + 1, j), c = ihash(s, i, j + 1), d = ihash(s, i + 1, j + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  const fbm1 = (x, oct = 3, salt = 0) => { let s = 0, a = 1, t = 0, f = 1; for (let o = 0; o < oct; o++) { s += a * n1(x * f, salt + o * 31); t += a; a *= .5; f *= 2.03; } return s / t; };
  const fbm2 = (x, y, oct = 3, salt = 0) => { let s = 0, a = 1, t = 0, f = 1; for (let o = 0; o < oct; o++) { s += a * n2(x * f, y * f, salt + o * 31); t += a; a *= .5; f *= 2.03; } return s / t; };
  return {n1, n2, fbm1, fbm2};
}
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
const plain = v => v && typeof v === 'object' && !Array.isArray(v);

// ---------- catalogue ----------
const catalogue = new Map();
const aliases = new Map([['lua-lab', 'lua-facility']]);
const warnings = [];
let lastLoad = null, checkpoint = null, lastOverride = {};
const genomeIndex = () => { const m = new Map(); genome.forEach((g, i) => m.set(g.name.toLowerCase(), i)); return m; };
function resolveGenome(name, fallback = 0, warn) {
  if (Number.isInteger(name) && name >= 0 && name < genome.length) return name;
  const i = genomeIndex().get(String(name || '').toLowerCase());
  if (i != null) return i;
  warn?.(`genome "${name}" unknown; using ${genome[fallback]?.name || 0}`);
  return Number.isInteger(fallback) ? clamp(fallback, 0, genome.length - 1) : resolveGenome(fallback, 0, warn);
}
const SPECIES_FALLBACK = {burrower: 'orbitgrub', crawler: 'scuttlebot', swimmer: 'pixelfry', drifter: 'driftjelly'};
function resolveSpecies(id, warn) {
  if (crTypes.some(t => t.id === id)) return id;
  const kind = /mole|grub|badger|burrow/.test(String(id)) ? 'burrower' : /crab|snail|bot|crawl/.test(String(id)) ? 'crawler' : /jelly|whale|drift/.test(String(id)) ? 'drifter' : 'swimmer';
  const f = SPECIES_FALLBACK[kind];
  warn?.(`species "${id}" unknown; using ${f}`);
  return crTypes.some(t => t.id === f) ? f : null;
}

// Validate a scene definition. builtin=true allows a build() function; imported scenes are JSON-only.
function validate(raw, {builtin = false} = {}) {
  const errors = [], warns = [], warn = m => warns.push(m);
  if (!plain(raw)) return {errors: ['scene must be an object'], warnings: warns};
  const def = {};
  const id = String(raw.id || '');
  if (!/^[a-z0-9][a-z0-9:_-]{1,47}$/.test(id)) errors.push('invalid id');
  def.id = id;
  def.version = Number.isInteger(raw.version) && raw.version > 0 ? raw.version : (warn('version missing; using 1'), 1);
  def.name = String(raw.name || id).slice(0, 60);
  def.location = String(raw.location || '').slice(0, 80);
  def.variant = String(raw.variant || '').slice(0, 80);
  def.cls = CLASSES.includes(raw.cls) ? raw.cls : (errors.push('cls must be LOCAL|EXO|EXPERIMENTAL'), 'LOCAL');
  def.evidence = EVIDENCE[raw.evidence] ? raw.evidence : (warn('unknown evidence; using hypothetical'), 'hypothetical');
  def.description = String(raw.description || '').slice(0, 600);
  def.assumptions = Array.isArray(raw.assumptions) ? raw.assumptions.filter(a => plain(a) && /^https:\/\/[^\s"'<>]+$/.test(a.url || '')).slice(0, 12).map(a => ({label: String(a.label || a.url).slice(0, 80), url: a.url})) : [];
  def.notes = Array.isArray(raw.notes) ? raw.notes.map(n => String(n).slice(0, 240)).slice(0, 12) : [];
  def.seed = Number.isInteger(raw.seed) ? raw.seed >>> 0 : (ENV.hashSeed(id) & 0xffff);
  def.look = LOOKS.has(raw.look) ? raw.look : (raw.look != null && warn(`look "${raw.look}" unknown; using ${defaultLookName}`), defaultLookName);
  def.fluid = FLUIDS[raw.fluid] ? raw.fluid : 'water';
  // Parameters: keys must exist; values finite and within PARAM bounds (clamped with a warning).
  def.params = {};
  if (raw.params != null && !plain(raw.params)) errors.push('params must be an object');
  for (const [k, v] of Object.entries(raw.params || {})) {
    const p = PARAM_BY_KEY[k];
    if (!p) { warn(`unknown parameter ${k} ignored`); continue; }
    const n = Number(v);
    if (!Number.isFinite(n)) { errors.push(`parameter ${k} is not a finite number`); continue; }
    const b = clamp(n, p.min, p.max);
    if (b !== n) warn(`parameter ${k}=${n} clamped to ${b}`);
    def.params[k] = b;
  }
  if (raw.derived != null) {
    if (typeof raw.derived === 'function' && builtin) def.derived = raw.derived;
    else if (plain(raw.derived)) def.derivedSpec = sanitizeDerived(raw.derived, warn);
    else warn('derived ignored');
  }
  def.policy = {};
  for (const [k, v] of Object.entries(plain(raw.policy) ? raw.policy : {})) {
    if (['dry', 'liquidAllowed', 'containment', 'aquaticSpawn', 'burrowSpawn'].includes(k)) def.policy[k] = !!v;
    else if (k === 'energy' && ['photo', 'chem', 'dry', 'any'].includes(v)) def.policy[k] = v;
    else warn(`policy key ${k} ignored`);
  }
  def.substances = {};
  for (const [t, key] of Object.entries(plain(raw.substances) ? raw.substances : {})) {
    if (!(t in TYPES)) { warn(`substance type ${t} unknown`); continue; }
    const sid = ENV.SUB[String(key).toUpperCase()];
    if (sid == null) { warn(`substance ${key} unknown`); continue; }
    if (ENV.substances[sid].type !== TYPES[t]) { warn(`substance ${key} is not a ${t} variant`); continue; }
    def.substances[t] = String(key).toLowerCase();
  }
  def.features = Array.isArray(raw.features) ? raw.features.filter(f => typeof f === 'string').slice(0, 64) : [];
  def.spawn = {critters: {}, genomes: []};
  if (plain(raw.spawn)) {
    for (const [cid, w] of Object.entries(plain(raw.spawn.critters) ? raw.spawn.critters : {})) {
      const r = resolveSpecies(cid, warn); if (r && Number.isFinite(+w) && +w >= 0) def.spawn.critters[r] = +w;
    }
    def.spawn.genomes = (Array.isArray(raw.spawn.genomes) ? raw.spawn.genomes : []).map(g => resolveGenome(g, 0, warn));
  }
  def.habitat = plain(raw.habitat) ? {exclude: Array.isArray(raw.habitat.exclude) ? raw.habitat.exclude.map(String) : DEFAULT_HABITAT_EXCLUDE, include: Array.isArray(raw.habitat.include) ? raw.habitat.include.map(String) : null} : {exclude: DEFAULT_HABITAT_EXCLUDE, include: null};
  def.target = {populated: [num(raw.target?.populated?.[0], 0, 1, .10), num(raw.target?.populated?.[1], 0, 1, .25)], actors: [num(raw.target?.actors?.[0], 0, 60, 4), num(raw.target?.actors?.[1], 0, 60, 12)]};
  def.env = sanitizeEnv(raw.env, warn);
  def.eras = plain(raw.eras) ? {kinds: (raw.eras.kinds || []).map(String).slice(0, 16), fraction: num(raw.eras.fraction, .05, .35, .18), cooldown: num(raw.eras.cooldown, 5, 3600, 90)} : {kinds: [], fraction: .18, cooldown: 90};
  def.events = plain(raw.events) ? Object.fromEntries(Object.entries(raw.events).filter(([, w]) => Number.isFinite(+w)).map(([k, w]) => [String(k), clamp(+w, 0, 10)])) : {};
  def.base = typeof raw.base === 'string' ? raw.base : null;
  if (raw.ops != null) {
    if (!Array.isArray(raw.ops)) errors.push('ops must be an array');
    else def.ops = sanitizeOps(raw.ops, errors, warn);
  }
  if (builtin && typeof raw.build === 'function') def.build = raw.build;
  else if (raw.build != null) errors.push('executable build code is not accepted in imported scenes');
  if (!def.build && !def.ops && !def.base) errors.push('scene needs build ops or a base scene');
  def.builtin = !!builtin;
  return {def, errors, warnings: warns};
}
function sanitizeDerived(spec, warn) {
  // Declarative derived values: {key: {H: fraction} | {W: fraction}} -> round(dim*fraction)
  const out = {};
  for (const [k, v] of Object.entries(spec)) {
    if (!PARAM_BY_KEY[k] || !plain(v)) { warn(`derived ${k} ignored`); continue; }
    const dim = 'H' in v ? 'H' : 'W' in v ? 'W' : null; if (!dim) continue;
    out[k] = {dim, f: num(v[dim], 0, 1, .5)};
  }
  return out;
}
const DEVICE_TYPES = ['vent', 'lamp', 'pump', 'valve', 'heater', 'cooler', 'condenser', 'shutter', 'injector', 'sluice', 'scaffold'];
function sanitizeEnv(e, warn) {
  const out = {sources: [], devices: [], light: {mode: 'none', dir: [0, 1], color: [255, 255, 255], gradient: 0}, optics: {attenuation: .5, haze: .2, scatter: .2, palette: null}};
  if (!plain(e)) return out;
  for (const s of Array.isArray(e.sources) ? e.sources.slice(0, 48) : []) {
    if (!plain(s) || !['temp', 'chem', 'nutrient', 'light'].includes(s.field)) { warn('env source ignored'); continue; }
    out.sources.push({field: s.field, x: num(s.x, 0, 1, .5), y: num(s.y, 0, 1, .5), r: num(s.r, 0, 1, .05), rate: num(s.rate, -10, 10, .1), region: s.region ? String(s.region) : null, ...(s.budget != null ? {budget: num(s.budget, 0, 1e9, 0)} : {})});
  }
  for (const d of Array.isArray(e.devices) ? e.devices.slice(0, 64) : []) {
    if (!plain(d) || !DEVICE_TYPES.includes(d.type)) { warn('env device ignored'); continue; }
    const o = {}; for (const [k, v] of Object.entries(d)) if (typeof v === 'number' && Number.isFinite(v)) o[k] = v; else if (typeof v === 'string' || typeof v === 'boolean') o[k] = typeof v === 'string' ? v.slice(0, 60) : v;
    o.x = num(d.x, 0, 1, .5); o.y = num(d.y, 0, 1, .5);
    // These are consumed by the existing device engine. Previously the flat
    // scalar-only filter silently discarded pump destinations and schedules.
    if (plain(d.to)) o.to = {x:num(d.to.x,0,1,.5),y:num(d.to.y,0,1,.5)};
    if (plain(d.cycle)) o.cycle = {period:num(d.cycle.period,.1,3600,30),duty:num(d.cycle.duty,0,1,.5),phase:num(d.cycle.phase,0,1,0)};
    out.devices.push(o);
  }
  // Explicit optional capabilities; absent metadata preserves historical worlds.
  if (plain(e.living)) {
    out.living={};
    for(const k of ['enabled','social','sensing','resources','lifecycle','wakes','sediment','resourceTransport'])
      if(k in e.living)out.living[k]=!!e.living[k];
    for(const [k,lo,hi] of [['wakeStrength',0,3],['wakeBudget',0,2048],['sedimentBudget',0,128],['decisionHz',1,30]])
      if(k in e.living)out.living[k]=num(e.living[k],lo,hi,lo);
  }
  if(e.flow==='physical'||e.flow==='legacy')out.flow=e.flow;
  if(plain(e.flowParams)){
    out.flowParams={};
    for(const [k,lo,hi] of [['beta',0,10],['damp',0,10],['iters',1,24],['gain',0,4],['vmax',0,1],['critter',0,4],['speedK',0,8],['follow',0,60]])
      if(k in e.flowParams)out.flowParams[k]=num(e.flowParams[k],lo,hi,lo);
  }
  if(Array.isArray(e.circulation))out.circulation=e.circulation.slice(0,16).filter(plain).map(c=>({
    x:num(c.x,0,1,.5),y:num(c.y,0,1,.5),r:num(c.r,.01,1,.25),strength:num(c.strength,-2,2,.1),
    period:num(c.period,0,3600,0),phase:num(c.phase,-Math.PI*2,Math.PI*2,0)}));
  if (plain(e.light)) {
    const L = e.light;
    out.light = {mode: ['none', 'top', 'side', 'lamps'].includes(L.mode) ? L.mode : 'none', dir: Array.isArray(L.dir) ? [num(L.dir[0], -1, 1, 0), num(L.dir[1], -1, 1, 1)] : [0, 1],
      color: Array.isArray(L.color) ? L.color.slice(0, 3).map(c => num(c, 0, 255, 255)) : [255, 255, 255], gradient: num(L.gradient, 0, 1, 0), intensity: num(L.intensity, 0, 4, 1)};
  }
  if (plain(e.optics)) {
    const O = e.optics;
    out.optics = {attenuation: num(O.attenuation, 0, 1, .5), haze: num(O.haze, 0, 1, .2), scatter: num(O.scatter, 0, 1, .2),
      palette: Array.isArray(O.palette) ? O.palette.slice(0, 8).filter(c => Array.isArray(c)).map(c => c.slice(0, 3).map(v => num(v, 0, 255, 0))) : null,
      ...(O.particles != null ? {particles: num(O.particles, 0, 1, 0)} : {}), ...(O.caustics != null ? {caustics: num(O.caustics, 0, 1, 0)} : {})};
    // The optical engine accepts these structured capabilities. Preserve the
    // historical numeric/array forms unchanged; only explicit new forms opt in.
    const rgb=(v,fallback)=>[0,1,2].map(k=>num(v?.[k],0,255,fallback[k]));
    if(plain(O.palette)){
      out.optics.palette={};
      for(const k of ['deep','haze','shaft','particle'])
        if(Array.isArray(O.palette[k]))out.optics.palette[k]=rgb(O.palette[k],[0,0,0]);
    }
    if(plain(O.haze))out.optics.haze={
      color:rgb(O.haze.color,[214,140,62]),density:num(O.haze.density,0,1,.3),
      top:num(O.haze.top,0,1,0),bottom:num(O.haze.bottom,0,1,.5),
      bands:num(O.haze.bands,0,64,4),drift:num(O.haze.drift,-1,1,.04)};
    if('fromFields' in O)out.optics.fromFields=!!O.fromFields;
    for(const [k,lo,hi,fallback] of [['exposure',0,4,1.08],['inscatter',0,2,.07],['shafts',0,4,.7],['bloom',0,4,.8],['emptyAtt',0,4,1],['waterAtt',0,4,1.15]])
      if(k in O)out.optics[k]=num(O[k],lo,hi,fallback);
    const kinds=['marine','mineral','organic','dust','none'];
    if(typeof O.particles==='string'&&kinds.includes(O.particles))out.optics.particles=O.particles;
    else if(Array.isArray(O.particles))out.optics.particles=[...new Set(O.particles.filter(k=>kinds.includes(k)))].slice(0,4);
  }
  return out;
}
// Declarative ops for imported scenes. Allowlist + schema; coordinates normalised and clamped.
const OP_SCHEMA = {
  fill: {type: 't', sub: 's'},
  rect: {x0: 'n', y0: 'n', x1: 'n', y1: 'n', type: 't', sub: 's', protect: 'b', region: 'r'},
  ellipse: {cx: 'n', cy: 'n', rx: 'n', ry: 'n', type: 't', sub: 's', protect: 'b', region: 'r'},
  polygon: {pts: 'p', type: 't', sub: 's', protect: 'b', region: 'r'},
  strata: {top: 'n', amp: 'n', freq: 'n', type: 't', sub: 's', protect: 'b', region: 'r'},
  carve: {cx: 'n', cy: 'n', rx: 'n', ry: 'n'},
  iceRoof: {base: 'n', amp: 'n', sub: 's', protect: 'b'},
  chimney: {x: 'n', height: 'n', width: 'n', sub: 's'},
  pool: {x0: 'n', x1: 'n', fraction: 'n', sub: 's'},
  seed: {x: 'n', y: 'n', genome: 'g'},
  colony: {x: 'n', y: 'n', genome: 'g', style: 'y', size: 'n'},
  critter: {x: 'n', y: 'n', species: 'c'},
  region: {id: 'i', name: 'i', kind: 'i', x0: 'n', y0: 'n', x1: 'n', y1: 'n', dry: 'b', containment: 'b'},
  protect: {x0: 'n', y0: 'n', x1: 'n', y1: 'n'},
};
const STYLES = ['reef', 'kelp', 'vent', 'mat', 'lily', 'lichen', 'drift', 'hang', 'crystal', 'shrub'];
function sanitizeOps(ops, errors, warn) {
  const out = [];
  if (ops.length > 400) errors.push('too many ops (max 400)');
  for (const raw of ops.slice(0, 400)) {
    if (!plain(raw) || !OP_SCHEMA[raw.op]) { errors.push(`op ${raw?.op} not allowed`); continue; }
    const sch = OP_SCHEMA[raw.op], o = {op: raw.op};
    for (const [k, kind] of Object.entries(sch)) {
      const v = raw[k]; if (v == null) continue;
      if (kind === 'n') { if (!Number.isFinite(+v)) { errors.push(`op ${raw.op}.${k} not finite`); continue; } o[k] = clamp(+v, -.5, 1.5); }
      else if (kind === 't') { if (!(v in TYPES)) { errors.push(`op ${raw.op}: type ${v}`); continue; } o[k] = TYPES[v]; }
      else if (kind === 's') { if (ENV.SUB[String(v).toUpperCase()] == null) { warn(`op ${raw.op}: substance ${v} unknown`); continue; } o[k] = String(v).toLowerCase(); }
      else if (kind === 'b') o[k] = !!v;
      else if (kind === 'r' || kind === 'i') o[k] = String(v).slice(0, 40);
      else if (kind === 'g') o[k] = resolveGenome(v, 0, warn);
      else if (kind === 'c') { const r = resolveSpecies(String(v), warn); if (r) o[k] = r; }
      else if (kind === 'y') o[k] = STYLES.includes(v) ? v : 'kelp';
      else if (kind === 'p') { if (!Array.isArray(v) || v.length < 3 || v.length > 64) { errors.push('polygon pts'); continue; } o[k] = v.map(p => [clamp(+p[0] || 0, -.5, 1.5), clamp(+p[1] || 0, -.5, 1.5)]); }
    }
    out.push(o);
  }
  return out;
}
function runOps(ctx, ops) {
  const regionIdx = new Map();
  for (const o of ops) {
    const sub = o.sub, opt = {protect: o.protect, region: o.region != null ? regionIdx.get(o.region) : undefined};
    switch (o.op) {
      case 'fill': ctx.rect(0, 0, 1, 1, o.type ?? EMPTY, sub, opt); break;
      case 'rect': ctx.rect(o.x0 ?? 0, o.y0 ?? 0, o.x1 ?? 1, o.y1 ?? 1, o.type ?? ROCK, sub, opt); break;
      case 'ellipse': ctx.ellipse(o.cx ?? .5, o.cy ?? .5, o.rx ?? .1, o.ry ?? .1, o.type ?? ROCK, sub, opt); break;
      case 'polygon': if (o.pts) ctx.polygon(o.pts, o.type ?? ROCK, sub, opt); break;
      case 'strata': { const c = ctx.curve(o.top ?? .8, o.amp ?? .03, o.freq ?? 3); ctx.below(c, o.type ?? SOIL, sub, opt); break; }
      case 'carve': ctx.carve(o.cx ?? .5, o.cy ?? .5, o.rx ?? .05, o.ry ?? .05); break;
      case 'iceRoof': ctx.iceRoof({base: o.base ?? .12, amp: o.amp ?? .04, sub: sub || 'ice', protect: o.protect}); break;
      case 'chimney': ctx.chimney(o.x ?? .5, {height: o.height ?? .2, width: o.width ?? .02, sub: sub || 'mineral'}); break;
      case 'pool': ctx.pool(o.x0 ?? 0, o.x1 ?? 1, {fraction: o.fraction ?? .1, sub}); break;
      case 'seed': ctx.seed(ctx.X(o.x ?? .5), ctx.Y(o.y ?? .5), o.genome ?? 0); break;
      case 'colony': ctx.colony(ctx.X(o.x ?? .5), ctx.Y(o.y ?? .5), {g: o.genome ?? 0, style: o.style || 'kelp', size: Math.round((o.size ?? .3) * 200)}); break;
      case 'critter': if (o.species) ctx.critter(ctx.X(o.x ?? .5), ctx.Y(o.y ?? .5), o.species); break;
      case 'region': { const k = ctx.region({id: o.id || 'r' + regionIdx.size, name: o.name || o.id, kind: o.kind || 'zone', bbox: [o.x0 ?? 0, o.y0 ?? 0, o.x1 ?? 1, o.y1 ?? 1], policy: {...(o.dry != null ? {dry: o.dry, liquidAllowed: !o.dry} : {}), ...(o.containment != null ? {containment: o.containment} : {})}}); regionIdx.set(o.id, k); break; }
      case 'protect': ctx.protectRect(o.x0 ?? 0, o.y0 ?? 0, o.x1 ?? 1, o.y1 ?? 1); break;
    }
  }
}

function define(raw) {
  const {def, errors, warnings: w} = validate(raw, {builtin: true});
  if (errors.length) { console.error('scene ' + raw?.id + ' rejected:', errors); return null; }
  if (w.length) warnings.push(...w.map(m => def.id + ': ' + m));
  catalogue.set(def.id, def);
  ui?.refresh?.();
  return def;
}
const resolveId = id => catalogue.has(id) ? id : aliases.get(id) || null;
const getDef = id => catalogue.get(resolveId(id));

// ---------- parameter resolution ----------
function lookValues(name) {
  const L = LOOKS.get(name) || LOOKS.get(defaultLookName);
  return {...L.values, pixelTheme: lookPixels(L.pixels), plasmaTheme: lookBank(L.bank)};
}
function evalDerived(def, w, h) {
  const out = {};
  if (def.derived) {
    let d = {};
    try { d = def.derived(w, h) || {}; } catch (e) { console.error('derived failed', e); }
    for (const [k, v] of Object.entries(d)) { const p = PARAM_BY_KEY[k]; if (p && Number.isFinite(+v)) out[k] = clamp(+v, p.min, p.max); }
  }
  for (const [k, s] of Object.entries(def.derivedSpec || {})) { const p = PARAM_BY_KEY[k]; out[k] = clamp(Math.round((s.dim === 'H' ? h : w) * s.f), p.min, p.max); }
  // Validated: depth-like keys can never exceed the grid.
  if ('seafloorDepth' in out) out.seafloorDepth = clamp(out.seafloorDepth, 1, h - 2);
  return out;
}
// Predict the grid a set of values produces without touching live state.
function predictGrid(values) {
  const keep = {}; for (const k of GRID_KEYS) { keep[k] = P[k]; if (k in values) P[k] = values[k]; }
  let wh;
  try { wh = wantedGrid(false); } finally { Object.assign(P, keep); }
  // Same tolerance as applyGrid(): small differences keep the current grid.
  if (Math.abs(wh[0] - W) < 8 && Math.abs(wh[1] - H) < 8) return [W, H];
  return wh;
}
function resolveParams(def, override = {}, {full = true} = {}) {
  const v = {};
  if (full) for (const k in DEF) if (PARAM_BY_KEY[k] && !SESSION_KEYS.has(k)) v[k] = DEF[k];
  Object.assign(v, lookValues(def.look), def.params);
  const ov = {};
  for (const [k, x] of Object.entries(override || {})) { const p = PARAM_BY_KEY[k]; if (p && Number.isFinite(+x)) ov[k] = clamp(+x, p.min, p.max); }
  Object.assign(v, ov);
  const [w, h] = predictGrid(v);
  const derived = evalDerived(def, w, h);
  for (const k in derived) if (!(k in ov)) v[k] = derived[k];
  return {values: v, grid: [w, h], derived};
}
function lockConflicts(values) {
  const out = [];
  for (const [k, v] of Object.entries(values)) {
    const p = PARAM_BY_KEY[k]; if (!p || !groupLocks[p.g]) continue;
    if (P[k] !== boundedParam(p, v)) out.push({key: k, group: p.g, current: P[k], scene: v});
  }
  return out;
}
function applyResolved(values, lookName, locks) {
  const lifted = [];
  if (locks === 'override') for (const g in groupLocks) if (groupLocks[g]) { groupLocks[g] = false; lifted.push(g); }
  const gridVals = {}, rest = {lookName};
  for (const [k, v] of Object.entries(values)) (GRID_KEYS.has(k) ? gridVals : rest)[k] = v;
  let n = 0;
  try {
    n = applyValues(rest);
    for (const [k, v] of Object.entries(gridVals)) { const p = PARAM_BY_KEY[k]; if (groupLocks[p.g]) continue; P[k] = boundedParam(p, v); refreshRow(k); n++; }
  } finally {
    for (const g of lifted) groupLocks[g] = true;
    if (lifted.length || Object.keys(gridVals).length) refreshLocks();
  }
  return n;
}

// ---------- build context (staging) ----------
function makeCtx(def, seed, w, h) {
  const n = w * h;
  const L = {world: new Uint8Array(n), sub: new Uint8Array(n), prot: new Uint8Array(n), region: new Uint8Array(n), wet: new Uint16Array(n), sun: new Uint16Array(n), gene: new Uint8Array(n), feature: new Uint8Array(n)};
  const subDef = new Uint8Array(32);
  for (const [t, key] of Object.entries(def.substances)) subDef[TYPES[t]] = ENV.SUB[key.toUpperCase()];
  const rngSeed = ENV.hashSeed(def.id, def.version, seed, w, h);
  const rng = ENV.rng(rngSeed);
  const noise = makeNoise(rngSeed & 0x7fffffff);
  const regions = [], deferred = [], after = [], notices = [], warns = [], lights = [];
  let salt = 1;
  const inb2 = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const X = u => clamp(Math.round(u * (w - 1)), 0, w - 1), Y = v => clamp(Math.round(v * (h - 1)), 0, h - 1);
  const subId = (t, key) => key === undefined ? subDef[t] : key ? (ENV.SUB[String(key).toUpperCase()] ?? subDef[t]) : 0;
  const ctx = {
    W: w, H: h, N: n, seed, scene: def, version: def.version, rng, noise, T: TYPES, SUB: ENV.SUB, layers: L, live: false, notices, warnings: warns,
    X, Y, inb: inb2, idx: (x, y) => x + y * w,
    warn: m => warns.push(m), notice: m => notices.push(m),
    // ---- cell writes (staging; ignore protection on purpose: builders own the scene) ----
    setCell(x, y, t, key, o) {
      if (!inb2(x, y)) return false;
      const i = x + y * w;
      if (L.prot[i] && !(o && o.force)) return false;
      L.world[i] = t; L.sub[i] = subId(t, key); L.gene[i] = o?.gene ?? 0; L.wet[i] = o?.wet ?? 0; L.sun[i] = o?.sun ?? 0;
      L.feature[i] = o?.feature ? 1 : 0;
      if (o?.force) L.prot[i] = o.protect ? 1 : 0; else if (o?.protect) L.prot[i] = 1;
      if (o?.region != null) L.region[i] = o.region;
      return true;
    },
    get: (x, y) => inb2(x, y) ? L.world[x + y * w] : ROCK,
    open: (x, y) => inb2(x, y) && (L.world[x + y * w] === EMPTY || L.world[x + y * w] === WATER),
    empty: (x, y) => inb2(x, y) && L.world[x + y * w] === EMPTY,
    // ---- shapes (normalised coordinates) ----
    rect(x0, y0, x1, y1, t, key, o) { for (let y = Y(Math.min(y0, y1)); y <= Y(Math.max(y0, y1)); y++) for (let x = X(Math.min(x0, x1)); x <= X(Math.max(x0, x1)); x++) ctx.setCell(x, y, t, key, o); },
    cellRect(x0, y0, x1, y1, t, key, o) { for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) ctx.setCell(x, y, t, key, o); },
    ellipse(cx, cy, rx, ry, t, key, o = {}) {
      const ax = rx * w, ay = ry * h, x0 = cx * w, y0 = cy * h, jag = o.jag || 0, sl = salt++;
      for (let y = Math.floor(y0 - ay - 2); y <= Math.ceil(y0 + ay + 2); y++) for (let x = Math.floor(x0 - ax - 2); x <= Math.ceil(x0 + ax + 2); x++) {
        if (!inb2(x, y)) continue;
        const dx = (x - x0) / Math.max(.5, ax), dy = (y - y0) / Math.max(.5, ay);
        const lim = 1 + (jag ? jag * (noise.n2(x * .15, y * .15, sl) - .5) : 0);
        if (dx * dx + dy * dy <= lim * lim && (!o.only || o.only(L.world[x + y * w]))) ctx.setCell(x, y, t, key, o);
      }
    },
    polygon(pts, t, key, o = {}) {
      const P2 = pts.map(([u, v]) => [u * (w - 1), v * (h - 1)]);
      const ys = P2.map(p => p[1]), ymin = Math.max(0, Math.floor(Math.min(...ys))), ymax = Math.min(h - 1, Math.ceil(Math.max(...ys)));
      for (let y = ymin; y <= ymax; y++) {
        const xs = [];
        for (let k = 0; k < P2.length; k++) { const [ax, ay] = P2[k], [bx, by] = P2[(k + 1) % P2.length]; if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + (y - ay) * (bx - ax) / (by - ay)); }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(w - 1, Math.floor(xs[k + 1])); x++) if (!o.only || o.only(L.world[x + y * w])) ctx.setCell(x, y, t, key, o);
      }
    },
    // curve(base, amp, freq, oct) → u ↦ v : noise-edged horizontal line in normalised coords
    curve(base, amp = .03, freq = 3, oct = 3) {
      const sl = salt++;
      const b = typeof base === 'function' ? base : () => base;
      return u => b(u) + amp * (noise.fbm1(u * freq, oct, sl * 17) * 2 - 1);
    },
    // Fill every cell below (or above) a curve; between two curves with band().
    below(curve, t, key, o = {}) { for (let x = 0; x < w; x++) { const y0 = Math.round(curve(x / (w - 1)) * (h - 1)); for (let y = Math.max(0, y0); y < h; y++) if (!o.only || o.only(L.world[x + y * w])) ctx.setCell(x, y, t, key, o); } },
    above(curve, t, key, o = {}) { for (let x = 0; x < w; x++) { const y1 = Math.round(curve(x / (w - 1)) * (h - 1)); for (let y = 0; y <= Math.min(h - 1, y1); y++) if (!o.only || o.only(L.world[x + y * w])) ctx.setCell(x, y, t, key, o); } },
    band(top, bot, t, key, o = {}) { for (let x = 0; x < w; x++) { const u = x / (w - 1), a = Math.round(top(u) * (h - 1)), b = Math.round(bot(u) * (h - 1)); for (let y = Math.max(0, a); y <= Math.min(h - 1, b); y++) if (!o.only || o.only(L.world[x + y * w])) ctx.setCell(x, y, t, key, o); } },
    // Speckle a substance through matching cells with 2D noise (lenses, seams, heterogeneity).
    mottle(pred, key, {scale = .08, thresh = .62, t = null, region = null} = {}) {
      const sl = salt++;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = x + y * w; if (L.prot[i] || !pred(L.world[i], x, y, i)) continue; if (noise.fbm2(x * scale, y * scale * 1.6, 3, sl * 13) > thresh) { if (t != null) L.world[i] = t; L.sub[i] = subId(t ?? L.world[i], key); if (region != null) L.region[i] = region; } }
    },
    carve(cx, cy, rx, ry, o = {}) { ctx.ellipse(cx, cy, rx, ry, o.fill ?? EMPTY, o.sub ?? 0, {jag: o.jag ?? .25, only: t => t !== EMPTY || o.fill != null, region: o.region}); },
    // Cell-space tunnel along a polyline [[x,y],...] (cells), radius r.
    tunnel(pts, r = 2, o = {}) {
      for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1], steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
        for (let s = 0; s <= steps; s++) {
          const x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + .5) { const xx = Math.round(x + dx), yy = Math.round(y + dy); if (inb2(xx, yy) && !L.prot[xx + yy * w]) ctx.setCell(xx, yy, o.fill ?? EMPTY, o.sub ?? 0, {region: o.region}); }
        }
      }
    },
    // Ice roof: solid from the top edge down to a noise-edged underside; stalactite drips.
    iceRoof({base = .12, amp = .04, freq = 4, sub = 'ice', protect = false, drips = 0, region, deepSub = null} = {}) {
      const c = ctx.curve(base, amp, freq, 4), sl = salt++;
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1), yb = Math.round(c(u) * (h - 1));
        for (let y = 0; y <= yb; y++) ctx.setCell(x, y, ROCK, deepSub && y < yb * .45 ? deepSub : sub, {protect: protect && y < Math.max(2, yb * .35), region});
        if (drips && ihash(sl, x >> 2, 3) < drips) { const len = Math.round((.02 + .05 * ihash(sl, x >> 2, 5)) * h); for (let d = 1; d <= len; d++) { const wdt = Math.max(0, Math.round((1 - d / len) * 2)); for (let k = -wdt; k <= wdt; k++) if (inb2(x + k, yb + d) && L.world[x + k + (yb + d) * w] === EMPTY) ctx.setCell(x + k, yb + d, ROCK, sub, {region}); } }
      }
      return c;
    },
    // Mineral chimney rising from the ground at normalised x.
    chimney(u, {height = .2, width = .02, sub = 'mineral', region, protectCore = true, feature = true, from = 0} = {}) {
      const x0 = X(u), g = ctx.ground(x0, Y(from)), hh = Math.round(height * h), ww = Math.max(2, Math.round(width * w)), sl = salt++;
      const cells = [];
      for (let d = -2; d < hh; d++) {
        const y = g - d, taper = 1 - d / hh, half = Math.max(1, Math.round(ww * (.35 + .65 * taper) + (noise.n1(d * .3, sl) - .5) * 2));
        const lean = Math.round((noise.n1(d * .05, sl + 9) - .5) * ww * 1.5);
        for (let k = -half; k <= half; k++) { const x = x0 + k + lean; if (!inb2(x, y)) continue; const i = x + y * w; if (L.world[i] !== EMPTY && L.world[i] !== WATER && d >= 0) continue; ctx.setCell(x, y, ROCK, sub, {region, feature: feature && d >= 0, protect: protectCore && Math.abs(k) <= half * .3 && d < hh * .6}); cells.push(i); }
        if (d > 3 && ihash(sl, d, 1) < .18) { const side = ihash(sl, d, 2) < .5 ? -1 : 1, len = 1 + Math.round(ihash(sl, d, 4) * ww); for (let k = 1; k <= len; k++) { const x = x0 + lean + side * (half + k), yy = y - (k >> 1); if (inb2(x, yy) && L.world[x + yy * w] === EMPTY) ctx.setCell(x, yy, ROCK, sub, {region, feature}); } }
      }
      return {x: x0, top: g - hh, base: g, cells};
    },
    // first non-open cell at or below y in column x (returns y of the open cell just above it)
    ground(x, y = 0) { x = clamp(x, 0, w - 1); let yy = clamp(y, 0, h - 1); while (yy < h && !ctx.open(x, yy)) yy++; while (yy < h && ctx.open(x, yy)) yy++; return clamp(yy - 1, 0, h - 1); },
    // surface(x, y): from an open start, walk down to the first solid; return open y above it (or null)
    floorAt(x, y = 0) { x = clamp(x, 0, w - 1); let yy = clamp(y, 0, h - 1); while (yy < h && !ctx.open(x, yy)) yy++; while (yy < h && ctx.open(x, yy)) yy++; return yy - 1 >= 0 && yy - 1 < h && ctx.open(x, yy - 1) ? yy - 1 : null; },
    // substrate-aware variants: plants/water don't count as ground (colonies never stack on colonies)
    soilAt(x, y = 0) { x = clamp(x, 0, w - 1); let yy = clamp(y, 0, h - 1); const sol = k => isSubstrate(L.world[x + k * w]) || L.feature[x + k * w]; while (yy < h && sol(yy)) yy++; while (yy < h && !sol(yy)) yy++; return yy - 1 >= 0 && yy - 1 < h && !sol(yy - 1) ? yy - 1 : null; },
    roofAt(x, y) { x = clamp(x, 0, w - 1); let yy = clamp(y, 0, h - 1); const sol = k => isSubstrate(L.world[x + k * w]) || L.feature[x + k * w]; while (yy >= 0 && !sol(yy)) yy--; return yy + 1 < h && yy >= 0 ? yy + 1 : null; },
    ceilingAt(x, y) { x = clamp(x, 0, w - 1); let yy = clamp(y, 0, h - 1); while (yy >= 0 && ctx.open(x, yy)) yy--; return yy + 1 < h && yy + 1 >= 0 ? yy + 1 : null; },
    // Pool liquid bottom-up between normalised x0..x1: fills supported EMPTY cells, budget = fraction*N cells.
    pool(u0, u1, {fraction = .1, cells = null, sub, region, minY = 0, maxY = 1, within = null} = {}) {
      let budget = cells ?? Math.round(fraction * n), placed = 0;
      const xa = X(Math.min(u0, u1)), xb = X(Math.max(u0, u1)), ylim = Y(maxY), ytop = Y(minY);
      for (let y = h - 1; y >= ytop && budget > 0; y--) {
        if (y > ylim) continue;
        for (let x = xa; x <= xb && budget > 0; x++) {
          const i = x + y * w; if (L.world[i] !== EMPTY || L.prot[i]) continue;
          const below = y + 1 < h ? L.world[i + w] : ROCK;
          if (below === EMPTY || (within != null && L.region[i] !== within)) continue;
          ctx.setCell(x, y, WATER, sub, {region}); placed++; budget--;
        }
      }
      return placed;
    },
    // ---- regions ----
    region(desc, shape) {
      const idx = regions.length + 1;
      if (idx > 255) throw new Error('too many regions');
      regions.push({id: desc.id, name: desc.name || desc.id, kind: desc.kind || 'zone', bbox: desc.bbox || [0, 0, 1, 1], policy: desc.policy || {}, local: desc.local || {}, tags: desc.tags || [], refuge: !!desc.refuge, eligible: desc.eligible !== false, ...(desc.extra || {})});
      if (shape !== false) ctx.mark(idx, shape || {rect: desc.bbox || [0, 0, 1, 1]});
      return idx;
    },
    mark(idx, shape) {
      if (shape.rect) { const [x0, y0, x1, y1] = shape.rect; for (let y = Y(y0); y <= Y(y1); y++) for (let x = X(x0); x <= X(x1); x++) if (!shape.only || shape.only(L.world[x + y * w], x, y)) L.region[x + y * w] = idx; }
      else if (shape.ellipse) { const [cx, cy, rx, ry] = shape.ellipse; for (let y = Y(cy - ry); y <= Y(cy + ry); y++) for (let x = X(cx - rx); x <= X(cx + rx); x++) { const dx = (x / (w - 1) - cx) / rx, dy = (y / (h - 1) - cy) / ry; if (dx * dx + dy * dy <= 1 && (!shape.only || shape.only(L.world[x + y * w], x, y))) L.region[x + y * w] = idx; } }
      else if (shape.where) { const [x0, y0, x1, y1] = shape.bbox || [0, 0, 1, 1]; for (let y = Y(y0); y <= Y(y1); y++) for (let x = X(x0); x <= X(x1); x++) if (shape.where(L.world[x + y * w], x, y, x + y * w)) L.region[x + y * w] = idx; }
    },
    regionIndex: id => regions.findIndex(r => r.id === id) + 1 || 0,
    regions,
    protectRect(x0, y0, x1, y1) { for (let y = Y(y0); y <= Y(y1); y++) for (let x = X(x0); x <= X(x1); x++) L.prot[x + y * w] = 1; },
    protect(pred) { for (let i = 0; i < n; i++) if (pred(L.world[i], i % w, (i / w) | 0, i)) L.prot[i] = 1; },
    feature(x, y) { if (inb2(x, y)) L.feature[x + y * w] = 1; },
    // Authored light: applied after the recipe to non-empty cells (water, seeds, plants, ground) so seeds can
    // compile; open cells are left to the optics/lighting modules (legacy draws sun on EMPTY as a flat wash).
    light(pred, amount) { lights.push([pred, amount]); },
    // ---- life ----
    genome: (name, fallback = 0) => resolveGenome(name, fallback, m => warns.push(m)),
    species: id => resolveSpecies(id, m => warns.push(m)),
    seed(x, y, g, wet = 4) { if (!ctx.empty(x, y)) return false; ctx.setCell(x, y, SEED, null, {gene: typeof g === 'number' ? g : ctx.genome(g), wet}); return true; },
    // Deferred growPlant (classic genomes; already-grown small colony via the core recipe).
    plant(x, y, g) { deferred.push({kind: 'plant', x, y, g: typeof g === 'number' ? g : ctx.genome(g)}); },
    critter(x, y, id, o = {}) { const s = ctx.species(id); if (s) deferred.push({kind: 'critter', x, y, id: s, region: o.region}); },
    after(fn) { after.push(fn); },
    colony: (x, y, o) => stampColony(ctx, x, y, o),
    metrics: () => measure(ctx),
    // Prepopulate: stamp colonies round-robin at spots until populated fraction reaches target.
    grow(spots, {target = .15, max = .24, base = null} = {}) {
      if (!spots.length) return measure(ctx);
      const m0 = measure(ctx), hab = Math.max(1, m0.habitat);
      let pop = m0.populated, round = 0;
      const unit = base ?? Math.max(18, Math.round(Math.sqrt(n) * .55));
      while (pop / hab < target && round < 14) {
        for (const s of spots) {
          if (pop / hab >= target) break;
          if (s.rounds != null && round >= s.rounds) continue;
          const jx = round ? Math.round((rng.float() - .5) * (s.spread ?? .06) * w) : 0;
          const x = clamp(ctx.X(s.x) + jx, 1, w - 2);
          const y = s.y != null ? ctx.Y(s.y) : null;
          const placed = stampColony(ctx, x, y, {g: s.g, style: s.style, size: Math.round(unit * (s.scale ?? 1) * (1 + round * .35)), dir: s.dir, budgetLeft: Math.round(max * hab - pop)});
          pop += placed;
        }
        round++;
      }
      return measure(ctx);
    },
    deferred, afterFns: after,
    applyLights() { for (const [pred, amount] of lights) for (let i = 0; i < n; i++) { if (L.world[i] === EMPTY) continue; const v = pred(i % w, (i / w) | 0, i); if (v > 0) L.sun[i] = Math.min(65535, Math.round(amount * v)); } },
  };
  ctx.excluded = () => {
    const ex = new Uint8Array(256);
    regions.forEach((r, k) => { const kind = r.kind; if (def.habitat.include ? !def.habitat.include.includes(kind) : def.habitat.exclude.includes(kind)) ex[k + 1] = 1; });
    if (def.habitat.include) ex[0] = 1; else if (def.habitat.exclude.includes('world')) ex[0] = 1;
    return ex;
  };
  return ctx;
}
// Habitat footprint = cells not excluded by region kind that are open/life/authored features (not plain substrate).
function measure(ctx) {
  const L = ctx.layers, ex = ctx.excluded();
  let habitat = 0, populated = 0, life = 0, water = 0, open = 0;
  for (let i = 0; i < ctx.N; i++) {
    const t = L.world[i];
    if (t === WATER) water++;
    if (ex[L.region[i]]) continue;
    const f = L.feature[i];
    if (isSubstrate(t) && !f) continue;
    habitat++;
    if (isLife(t)) { life++; populated++; } else if (f) populated++;
    else open++;
  }
  return {habitat, populated, life, water, open, fraction: habitat ? populated / habitat : 0};
}
// Measure the live world with the active scene's habitat rules (used by tests and UI).
function measureLive() {
  if (!ENV.scene) return null;
  const def = ENV.scene, ex = new Uint8Array(256);
  ENV.regions.forEach((r, k) => { if (!k) return; if (def.habitat.include ? !def.habitat.include.includes(r.kind) : def.habitat.exclude.includes(r.kind)) ex[k] = 1; });
  if (def.habitat.include) ex[0] = 1;
  let habitat = 0, populated = 0;
  const feat = lastLoad?.feature && lastLoad.feature.length === N ? lastLoad.feature : null;
  for (let i = 0; i < N; i++) { if (ex[envRegion[i]]) continue; const t = world[i], f = feat ? feat[i] && t === ROCK : 0; if (isSubstrate(t) && !f) continue; habitat++; if (isLife(t) || f) populated++; }
  return {habitat, populated, fraction: habitat ? populated / habitat : 0};
}

// ---------- mature colony stamping (deterministic; writes staging cells with genome ids) ----------
const STYLE_MATS = {
  reef: {stalk: CORAL, leaf: CORAL, tip: GLOW, alt: BLOOM, g: 8},
  kelp: {stalk: STEM, leaf: FROND, tip: BLOOM, alt: VINE, g: 0},
  vent: {stalk: CRYSTAL, leaf: FUNGUS, tip: GLOW, alt: POD, g: 5},
  mat: {stalk: FROND, leaf: FROND, tip: PETAL, alt: GLOW, g: 3},
  lily: {stalk: REED, leaf: LILY, tip: PETAL, alt: FROND, g: 9},
  lichen: {stalk: FUNGUS, leaf: CRYSTAL, tip: GLOW, alt: POD, g: 6},
  drift: {stalk: TENDRIL, leaf: POD, tip: GLOW, alt: PETAL, g: 7},
  hang: {stalk: TENDRIL, leaf: GLOW, tip: BLOOM, alt: VINE, g: 7},
  crystal: {stalk: CRYSTAL, leaf: CRYSTAL, tip: GLOW, alt: POD, g: 5},
  shrub: {stalk: CACTUS, leaf: THORN, tip: BLOOM, alt: PETAL, g: 1},
};
function stampColony(ctx, x, y, {g, style = 'kelp', size = 40, dir = null, budgetLeft = Infinity} = {}) {
  const M = STYLE_MATS[style] || STYLE_MATS.kelp, w = ctx.W, h = ctx.H, L = ctx.layers, rng = ctx.rng;
  const gene = g == null ? M.g : (typeof g === 'number' ? g : ctx.genome(g));
  const geneCell = gene < PLANT_BASE_GENES ? gene : M.g; // programmed genomes only grow from seeds
  const hang = style === 'hang' || dir === 'down';
  const drift = style === 'drift';
  // anchor: on the floor (or ceiling for hanging styles) of the column
  if (y == null) {
    if (hang) { let yy = 0; while (yy < h && !ctx.open(x, yy)) yy++; y = yy; }
    else { const f = ctx.soilAt(x, Math.round(h * .02)); if (f == null) return 0; y = f; }
  } else if (!drift) {
    if (hang) { const c = ctx.roofAt(x, y); if (c == null) return 0; y = c; }
    else { const f = ctx.soilAt(x, y); if (f == null) return 0; y = f; }
  }
  const budget = Math.min(size, budgetLeft);
  if (budget <= 0) return 0;
  let placed = 0;
  const put = (xx, yy, t) => {
    if (placed >= budget || !ctx.inb(xx, yy)) return false;
    const i = xx + yy * w, cur = L.world[i];
    if ((cur !== EMPTY && cur !== WATER) || L.prot[i]) return false;
    L.world[i] = t; L.sub[i] = 0; L.gene[i] = geneCell; L.wet[i] = 20; L.feature[i] = 0; placed++; return true;
  };
  const up = hang ? 1 : -1;
  if (style === 'mat' || style === 'lichen') {
    // spreading low layer that hugs open cells adjacent to solid within a radius
    const R = Math.max(4, Math.round(Math.sqrt(budget) * 1.6));
    for (let pass = 0; pass < 3 && placed < budget; pass++) for (let dy = -R; dy <= R && placed < budget; dy++) for (let dx = -R; dx <= R && placed < budget; dx++) {
      const xx = x + dx, yy = y + dy; if (!ctx.open(xx, yy) || dx * dx + dy * dy > R * R) continue;
      const solid = (a, b) => ctx.inb(a, b) && isSubstrate(L.world[a + b * w]);
      const touch = solid(xx, yy + 1) || solid(xx - 1, yy) || solid(xx + 1, yy) || (style === 'lichen' && solid(xx, yy - 1));
      if (!touch || rng.float() > (pass ? .35 : .7)) continue;
      put(xx, yy, rng.float() < .78 ? M.stalk : rng.float() < .6 ? M.leaf : M.tip);
    }
    return placed;
  }
  if (drift) {
    // irregular suspended clump: noisy body + a few trailing strands
    const R = Math.max(3, Math.round(Math.sqrt(budget) * .75)), sl = rng.int(1e6);
    for (let dy = -R; dy <= R && placed < budget; dy++) for (let dx = -2 * R; dx <= 2 * R && placed < budget; dx++) {
      const d = Math.hypot(dx / 1.5, dy) / R, nz = ctx.noise.n2((x + dx) * .25, (y + dy) * .25, sl);
      if (d > .35 + .75 * nz) continue;
      if (rng.float() > .62 - .3 * d) continue;
      put(x + dx, y + dy, d < .25 && rng.float() < .5 ? M.tip : rng.float() < .55 ? M.leaf : rng.float() < .5 ? M.alt : M.stalk);
    }
    for (let k = 0; k < 3 && placed < budget; k++) { let fx = x + (rng.float() - .5) * R, fy = y + R * .6; const a = (rng.float() - .5) * .9; for (let q = 0; q < R * 1.5; q++) { put(Math.round(fx), Math.round(fy), M.stalk); fx += a + (rng.float() - .5) * .8; fy += .9; } }
    return placed;
  }
  if (style === 'reef') {
    // coral mound: overlapping blobs hugging the ground, glowing crowns
    const blobs = Math.max(1, Math.round(budget / 22)), span = Math.min(w * .06, 3 + blobs * 2.5);
    for (let b = 0; b < blobs && placed < budget; b++) {
      const bx = Math.round(x + (rng.float() - .5) * 2 * span), f = hang ? y : ctx.soilAt(clamp(bx, 0, w - 1), Math.max(0, y - 8));
      if (f == null) continue;
      const r = 2 + rng.int(3), by = f - Math.round(r * .5) - (b % 3 ? 0 : rng.int(r + 2));
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy * 1.4 <= r * r && rng.float() < .82) put(bx + dx, by + dy, dy <= -r + 1 ? (rng.float() < .5 ? M.tip : M.alt) : M.stalk);
    }
    return placed;
  }
  // branching stalks with leaves; tips glow. Stalk length is capped so colonies stay lacy, not towers.
  const maxLen = Math.max(5, Math.round(h * ({vent: .11, crystal: .1, shrub: .08, lily: .14, hang: .13}[style] ?? .17)));
  const per = Math.min(maxLen, Math.max(4, Math.round(Math.sqrt(budget) * 1.4)));
  const stalks = Math.max(1, Math.round(budget / (per * 1.9)));
  const spread = Math.min(w * .045, 2 + stalks * 1.6);
  for (let s = 0; s < stalks && placed < budget; s++) {
    // find a free base cell near the anchor (existing stalks occupy earlier bases)
    let cx = x, cy = y, found = false;
    for (let tries = 0; tries < 8 && !found; tries++) {
      const tx = clamp(Math.round(x + (rng.float() - .5) * 2 * (spread + tries * 1.5)), 0, w - 1);
      const f = hang ? ctx.roofAt(tx, y + 4) : ctx.soilAt(tx, Math.max(0, y - 8));
      if (f != null && Math.abs(f - y) < 10 + tries * 2 && ctx.open(tx, f)) { cx = tx; cy = f; found = true; }
    }
    if (!found) continue;
    const len = Math.max(3, Math.round(per * (.55 + rng.float() * .45))), lean = (rng.float() - .5) * .6;
    let fx = cx;
    for (let k = 0; k < len && placed < budget; k++) {
      if (!put(Math.round(fx), cy, M.stalk) && k > 0 && !ctx.open(Math.round(fx), cy)) break;
      if (k > 1 && rng.float() < .5) {
        const side = rng.float() < .5 ? -1 : 1, ll = 1 + rng.int(2);
        for (let q = 1; q <= ll; q++) put(Math.round(fx) + side * q, cy - up * (q >> 1), q === ll && rng.float() < .3 ? M.alt : M.leaf);
      }
      fx += lean + (rng.float() - .5) * .9; cy += up;
    }
    put(Math.round(fx), cy, M.tip); put(Math.round(fx) + 1, cy - up, M.tip);
  }
  return placed;
}

// ---------- commit helpers ----------
function clearLive() {
  rainTicks = 0; simulationAccumulator = 0; lastLoopAt = 0;
  globalThis.crCensus = null; globalThis.crOutbreakMaterial = -1;
  coolantStock = null; coolantDrinkPending = 0; coolantDrinkRate = 0;
  world.fill(0); age.fill(0); wet.fill(0); sun.fill(0); gene.fill(0); vx.fill(0); vy.fill(0); moved.fill(0); score = 0; frame = 0;
  crReset(); burnReset(); burnTimer.fill(0); plantInst.length = 0;
  envSub.fill(0); envProt.fill(0); envRegion.fill(0); envSubDef.fill(0);
  ENV.modules.eras?.cancelAll?.();
}
function snapshot() {
  if (!N) return null;
  const actors=crActors.map(a=>({...a,...(a.dr?{dr:{...a.dr,inv:a.dr.inv?.slice()||[]}}:{}),
    ...(a.crSweep?{crSweep:{...a.crSweep,seen:new Set(a.crSweep.seen)}}:{})}));
  const actorMap=new Map(crActors.map((a,i)=>[a,actors[i]]));
  for(const a of actors){a.prey=actorMap.get(a.prey)||null;a.huntTarget=actorMap.get(a.huntTarget)||null;}
  const era=crEra?{...crEra,notices:[...crEra.notices],due:new Map(crActors.filter(a=>crEra.due?.has(a)).map(a=>[actorMap.get(a),crEra.due.get(a)]))}:null;
  return {W, H, scene: ENV.scene, seed: ENV.seed, policy: {...ENV.policy}, regions: ENV.regions.map(r => ({...r, policy: {...r.policy}})),
    layers: cellLayers().map(a => a.slice()), P: {...P}, subDef: envSubDef.slice(), actors, plants: plantInst.slice(), simTime: ENV.simTime, tick: ENV.tick, lastLoad, lastOverride, backdrop: backdrop?.slice() || null, backdropCursor, ledger: [...ENV.ledger].map(([k,v]) => [k,{total:v.total,byCause:{...v.byCause}}]), frame, score, rainTicks, coolantStock, coolantDrinkPending, coolantDrinkRate, crKills, effects:crEffects.map(e=>({...e})), burnActive: burnActive.slice(), burnOwner: burnOwner.slice(), burnMaterial: burnMaterial.slice(), burnFireCount, seen: [...crSeen], crEra:era};
}
// Restore the core checkpoint without pretending that destroyed specialist state is restored.
// Specialist systems do not yet implement transactional snapshot/restore; hold a restored
// specialist scene paused and require an explicit rebuild before continuing its dynamics.
function restoreCore(c) {
  ENV.emit('sceneUnload', ENV.scene);
  if (c.W !== W || c.H !== H) allocate(c.W, c.H);
  clearLive();
  applyResolved(Object.fromEntries(Object.entries(c.P).filter(([k]) => PARAM_BY_KEY[k])), c.P.lookName, 'override');
  syncGravity();
  cellLayers().forEach((dst, j) => dst.set(c.layers[j]));
  envSubDef.set(c.subDef);
  ENV.scene = c.scene; ENV.seed = c.seed; ENV.policy = c.policy; ENV.regions = c.regions;
  ENV.simTime = c.simTime; ENV.tick = c.tick; ENV.ledger.clear();
  for (const [k,v] of c.ledger) ENV.ledger.set(k,v);
  crActors.push(...c.actors); plantInst.push(...c.plants); lastLoad = c.lastLoad; lastOverride = c.lastOverride;
  backdrop = c.backdrop; backdropCursor = c.backdropCursor;
  frame = c.frame; score = c.score; rainTicks = c.rainTicks; coolantStock = c.coolantStock; crKills=c.crKills; crEffects.push(...c.effects);
  coolantDrinkPending = c.coolantDrinkPending; coolantDrinkRate = c.coolantDrinkRate;
  burnActive.push(...c.burnActive); burnOwner.push(...c.burnOwner); burnMaterial.push(...c.burnMaterial); burnFireCount = c.burnFireCount;
  for (const k of c.seen) crSeen.add(k);
  crEra = c.crEra;
  const specialistStateLost = !!c.scene && ['fields','devices','ecology','eras','fluids','dry','aquatic','facility'].some(k => ENV.modules[k]);
  if (specialistStateLost) {
    // Old actor dry attachments reference a destroyed graph. Never resume them implicitly.
    for (const actor of crActors) delete actor.dr;
  }
  ENV.modules.ecology?.refresh?.(); ENV.syncWaterComposition();
  ENV.recoveryRequired = specialistStateLost;
  return !specialistStateLost;
}
function syncPauseButton() { const button = document.getElementById('pause'); if (button) {button.textContent = paused ? '▶ Unpause' : 'Ⅱ Pause'; button.setAttribute('aria-pressed',String(paused));} }
function undo() {
  const c = checkpoint; if (!c) return {ok:false,error:'no checkpoint'};
  const was = paused; paused = true;
  try {
    const complete = restoreCore(c);
    checkpoint = null;
    paused = complete ? was : true;
    syncPauseButton();
    try { render(); } catch (e) {}
    ui?.refresh?.();
    toast(complete ? 'Restored the world from before the last scene load.' : 'Core world restored; specialist state needs scene rebuild.');
    return {ok:complete,restoredCore:true,needsRebuild:!complete,error:complete ? undefined : 'Specialist state requires a scene rebuild'};
  } catch (e) { ENV.recoveryRequired = true; paused = true; syncPauseButton(); return {ok:false,error:'restore failed: '+e.message}; }
}

// ---------- the loader ----------
function stage(def, seed, grid) {
  const [w, h] = grid;
  const ctx = makeCtx(def, seed, w, h);
  if (def.base) {
    const base = getDef(def.base);
    if (!base || base.id === def.id) throw new Error('base scene ' + def.base + ' unavailable');
    if (base.build) base.build(ctx);
    if (base.ops) runOps(ctx, base.ops);
  }
  if (def.build) def.build(ctx);
  if (def.ops) runOps(ctx, def.ops);
  ctx.applyLights();
  // validation of staged output
  const L = ctx.layers;
  for (let i = 0; i < ctx.N; i++) if (L.world[i] > THORN) throw new Error('invalid material in staged world');
  ctx.stats = measure(ctx);
  return ctx;
}
function seedOf(v, d) { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 4294967295 ? Math.floor(n) >>> 0 : d; }

function load(id, opts = {}) {
  const t0 = performance.now();
  const def = getDef(id);
  if (!def) return {ok: false, error: 'unknown scene ' + id};
  const seed = seedOf(opts.seed, def.seed);
  const override = plain(opts.override) ? opts.override : {};
  if (opts.paramsOnly) return applyParamsOnly(def, override);
  const keepParams = !!opts.keepParams;
  const res = keepParams ? {values: evalDerived(def, ...predictGrid({})), grid: predictGrid({})} : resolveParams(def, override);
  const conflicts = lockConflicts(res.values);
  const locks = opts.locks || 'respect';
  if (conflicts.length && locks === 'cancel') return {ok: false, cancelled: true, conflicts};
  // Values that will actually apply (locked groups keep their values unless overridden).
  const applied = locks === 'override' ? res.values : Object.fromEntries(Object.entries(res.values).filter(([k]) => !groupLocks[PARAM_BY_KEY[k]?.g]));
  const grid = predictGrid({...applied});
  let ctx;
  try { ctx = stage(def, seed, grid); }
  catch (e) { console.error('scene stage failed', e); return {ok: false, error: 'build failed: ' + e.message}; }
  const tStage = performance.now();
  // A rollback checkpoint is mandatory even when the caller opts out of user Undo.
  let rollback;
  try { rollback = snapshot(); if (!rollback) throw new Error('checkpoint unavailable'); }
  catch (e) { return {ok:false,error:'checkpoint failed: '+e.message}; }
  const previousCheckpoint = checkpoint;
  const was = paused; paused = true;
  try {
    ENV.emitStrict('sceneUnload', ENV.scene);
    applyResolved(res.values, keepParams ? P.lookName : def.look, locks);
    const [w, h] = ctx.W === W && ctx.H === H ? [W, H] : [ctx.W, ctx.H];
    if (w !== W || h !== H) allocate(w, h);
    syncGravity();
    clearLive();
    for (const [t, key] of Object.entries(def.substances)) envSubDef[TYPES[t]] = ENV.SUB[key.toUpperCase()];
    ENV.scene = def; ENV.seed = seed; ENV.policy = {...def.policy};
    ENV.resetRegions();
    for (const r of ctx.regions) ENV.defineRegion({...r});
    ENV.ledger.clear(); ENV.simTime = 0; ENV.tick = 0;
    const L = ctx.layers;
    backdrop = null; backdropCursor = 0;
    for (let i = 0; i < L.world.length; i++) if (L.world[i] === EMPTY && L.sub[i]) { backdrop = new Uint8Array(L.world.length); for (let j = i; j < L.world.length; j++) if (L.world[j] === EMPTY) backdrop[j] = L.sub[j]; break; }
    world.set(L.world); envSub.set(L.sub); envProt.set(L.prot); envRegion.set(L.region); wet.set(L.wet); sun.set(L.sun); gene.set(L.gene);
    for (let i = 0; i < N; i++) if (world[i]) age[i] = 200; // authored cells are mature, not freshly-painted
    // deferred life: plants first (they need terrain), then actors
    const placedActors = [];
    for (const d of ctx.deferred) if (d.kind === 'plant') { if (inb(d.x, d.y) && world[ix(d.x, d.y)] === EMPTY) growPlant(d.x, d.y, d.g); }
    for (const d of ctx.deferred) if (d.kind === 'critter') {
      let ok = false;
      const reach = Math.max(12, Math.round(Math.min(W, H) * .12));
      for (let k = 0; k < 64 && !ok; k++) {
        const a = k * 2.399963, r = k ? reach * Math.sqrt(k / 63) : 0;
        const x = Math.round(d.x + Math.cos(a) * r), y = Math.round(d.y + Math.sin(a) * r * .7);
        if (!inb(x, y)) continue;
        if (d.region != null && envRegion[ix(x, y)] !== d.region) continue;
        const before=crActors.length;
        ok = PlayerAPI.critter(x, y, d.id);
        if(ok&&crActors.length>before)crActors[crActors.length-1].arrival=null;
      }
      placedActors.push({id: d.id, ok});
    }
    ctx.live = true; ctx.liveLayers = {world, envSub, envProt, envRegion, wet, sun, gene};
    ENV.emitStrict('sceneBuild', ctx);
    for (const fn of ctx.afterFns) fn(ctx);
    ENV.recountRegions();
    lastLoad = {id: def.id, seed, W, H, ms: 0, stageMs: tStage - t0, stats: ctx.stats, notices: ctx.notices, warnings: ctx.warnings, conflicts, actors: placedActors, feature: L.feature, override, layout: ctx.layout || null};
    ENV.emitStrict('sceneLoaded', def);
  } catch (e) {
    let restored = false, complete = false, rollbackError = null;
    try { complete = restoreCore(rollback); restored = true; } catch (r) { rollbackError = r.message; }
    ENV.recoveryRequired = !complete;
    checkpoint = restored ? previousCheckpoint : rollback;
    paused = restored && complete ? was : true;
    syncPauseButton();
    try { render(); } catch (r) {}
    ui?.refresh?.();
    return {ok:false,error:'commit failed: '+e.message,restoredCore:restored,needsRebuild:!complete,rollbackError};
  }
  ENV.recoveryRequired = false;
  checkpoint = opts.checkpoint === false ? previousCheckpoint : rollback;
  paused = was;
  syncPauseButton();
  lastOverride = override;
  lastLoad.ms = performance.now() - t0;
  lastLoad.liveActors = crActors.filter(c => !c.dead).length;
  persist({last: {id: def.id, seed}});
  if (!opts.silent) toast(def.name + ' loaded · seed ' + seed + (conflicts.length ? ' · ' + conflicts.length + ' locked value(s) kept' : '') + (ctx.notices.length ? ' · ' + ctx.notices[0] : ''));
  try { render(); } catch (e) {}
  ui?.refresh?.();
  return {ok: true, id: def.id, seed, W, H, ms: +lastLoad.ms.toFixed(1), conflicts, stats: ctx.stats, notices: ctx.notices, warnings: ctx.warnings, actors: lastLoad.liveActors};
}
function applyParamsOnly(def, override) {
  const res = resolveParams(def, override);
  const values = Object.fromEntries(Object.entries(res.values).filter(([k]) => !GRID_KEYS.has(k)));
  const conflicts = lockConflicts(values);
  const n = applyResolved(values, def.look, 'respect');
  toast(def.name + ' parameters applied (' + n + ' values' + (conflicts.length ? ', ' + conflicts.length + ' locked kept' : '') + '); world unchanged.');
  ui?.refresh?.();
  return {ok: true, paramsOnly: true, applied: n, conflicts};
}
// Replays the active recipe (generic reboot routes here via env-core's setup()).
function rebuild(opts = {}) {
  if (!ENV.scene) { ENV.legacySetup(); return {ok: true, legacy: true}; }
  return load(ENV.scene.id, {seed: opts.seed ?? ENV.seed, keepParams: true, locks: 'respect', checkpoint: opts.checkpoint ?? true, silent: opts.silent});
}
function reroll(opts = {}) {
  if (!ENV.scene) return {ok: false, error: 'no active scene'};
  const seed = ENV.hashSeed(ENV.seed, ENV.tick, performance.now() | 0, Math.random()) & 0xfffff;
  return rebuild({...opts, seed});
}
// Factory: the original v2 tank with factory parameters (session keys and locks respected).
function factory({params = true} = {}) {
  const was = paused; paused = true;
  try {
    checkpoint = snapshot();
    if (params) { const v = {}; for (const k in DEF) if (PARAM_BY_KEY[k] && !SESSION_KEYS.has(k)) v[k] = DEF[k]; applyValues({...v, lookName: DEF.lookName}); }
    ENV.legacySetup();
    lastLoad = null;
  } finally { paused = was; }
  persist({last: {id: 'factory', seed: 0}});
  ui?.refresh?.();
  return {ok: true, legacy: true};
}

// ---------- backdrop upkeep ----------
// EMPTY-typed backdrop substances (sky, haze, strata fog) are carried along by swap() when grains or
// drops move through them. Amortised restore: each tick re-stamps 1/16 of the grid's open cells.
let backdrop = null, backdropCursor = 0;
ENV.on('postStep', () => {
  if (!ENV.scene || !backdrop) return;
  if (backdrop.length !== N) { backdrop = null; return; }
  const n = Math.ceil(N / 16), end = Math.min(N, backdropCursor + n);
  for (let i = backdropCursor; i < end; i++) if (world[i] === EMPTY && envSub[i] !== backdrop[i]) envSub[i] = backdrop[i];
  backdropCursor = end >= N ? 0 : end;
});
ENV.on('sceneUnload', () => { backdrop = null; });

// ---------- persistence, URL, export/import ----------
function readStoreS() { try { const s = JSON.parse(localStorage.getItem(STORE)); return plain(s) ? s : {}; } catch (e) { return {}; } }
function persist(patch) { try { const s = {v: 1, ...readStoreS(), ...patch}; localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} }
function parseURL(search = location.search) {
  let q; try { q = new URLSearchParams(search); } catch (e) { return null; }
  const id = q.get('scene'); if (!id) return null;
  if (!/^[a-z0-9][a-z0-9:_-]{1,47}$/.test(id)) return null;
  if (id === 'factory') return {id};
  const rid = resolveId(id); if (!rid) return null;
  const seedRaw = q.get('seed');
  const seed = seedRaw != null && /^\d{1,10}$/.test(seedRaw) ? seedOf(seedRaw, undefined) : undefined;
  return {id: rid, seed};
}
function shareURL() {
  try { const u = new URL(location.href); u.search = ''; if (ENV.scene) { u.searchParams.set('scene', ENV.scene.id); u.searchParams.set('seed', String(ENV.seed)); } return u.href; } catch (e) { return ''; }
}
const EXPORT_FIELDS = ['id', 'version', 'name', 'location', 'variant', 'cls', 'evidence', 'description', 'assumptions', 'notes', 'seed', 'look', 'fluid', 'params', 'policy', 'substances', 'features', 'eras', 'events', 'env', 'habitat', 'target'];
function exportScene(id = ENV.scene?.id) {
  const def = getDef(id); if (!def) return null;
  const out = {schema: SCHEMA};
  for (const k of EXPORT_FIELDS) if (def[k] !== undefined) out[k] = JSON.parse(JSON.stringify(def[k]));
  out.base = def.builtin ? def.id : def.base;
  if (def.derivedSpec) out.derived = def.derivedSpec && Object.fromEntries(Object.entries(def.derivedSpec).map(([k, s]) => [k, {[s.dim]: s.f}]));
  if (def.ops) out.ops = def.ops.map(o => ({...o}));
  if (ENV.scene?.id === def.id) {
    out.seed = ENV.seed;
    // user tuning relative to the scene's resolved values travels as params
    const res = resolveParams(def, {});
    for (const [k, v] of Object.entries(res.values)) if (!(k in res.derived) && P[k] !== v && !SESSION_KEYS.has(k)) out.params[k] = P[k];
  }
  if (def.builtin) out.id = 'user-' + def.id;
  return JSON.stringify(out, null, 1);
}
function importScene(text, {save = true} = {}) {
  let raw;
  try { raw = typeof text === 'string' ? JSON.parse(text) : JSON.parse(JSON.stringify(text)); } catch (e) { return {ok: false, errors: ['not valid JSON']}; }
  if (!plain(raw) || raw.schema !== SCHEMA) return {ok: false, errors: ['schema must be "' + SCHEMA + '"']};
  if (typeof raw.id === 'string' && !raw.id.startsWith('user-')) raw.id = 'user-' + raw.id;
  if (raw.base && !getDef(raw.base)?.builtin) return {ok: false, errors: ['base must be a built-in scene id']};
  const base = raw.base ? getDef(raw.base) : null;
  // imported scenes inherit undeclared metadata from their base
  const merged = base ? {...Object.fromEntries(EXPORT_FIELDS.map(k => [k, base[k]])), ...raw, params: {...base.params, ...(raw.params || {})}, base: base.id} : raw;
  if (base?.derived && !raw.derived) merged.derived = undefined;
  const {def, errors, warnings: w} = validate(merged, {builtin: false});
  if (errors.length) return {ok: false, errors, warnings: w};
  if (base?.derived && !raw.derived) def.derived = base.derived; // the built-in's own derived rule (trusted code, not imported)
  def.imported = true;
  catalogue.set(def.id, def);
  if (save) { const s = readStoreS(); s.user = {...(s.user || {}), [def.id]: raw}; persist({user: s.user}); }
  ui?.refresh?.();
  return {ok: true, id: def.id, warnings: w};
}
function removeUser(id) {
  const def = catalogue.get(id); if (!def?.imported) return false;
  catalogue.delete(id); const s = readStoreS(); if (s.user) { delete s.user[id]; persist({user: s.user}); }
  ui?.refresh?.(); return true;
}

// ---------- boot: URL scene, restore user scenes ----------
let ui = null;
let booted = false;
const prevSetup = setup;
setup = function () {
  if (!booted) {
    booted = true;
    const s = readStoreS();
    for (const raw of Object.values(plain(s.user) ? s.user : {})) importScene(raw, {save: false});
    const q = parseURL();
    // An explicit URL (including ?scene=factory) takes precedence over the new default.
    if (q?.id !== 'factory') { const r = load(q?.id || globalThis.XO_PRODUCT?.defaultScene || 'trappist1e-terminator', {seed: q?.seed, checkpoint: false}); if (r.ok || r.needsRebuild) return; }
  }
  return prevSetup();
};

const api = ENV.register('scenes', {
  SCHEMA, STORE, EVIDENCE, FLUIDS, CLASSES,
  define, load, rebuild, reroll, factory, undo,
  list: () => [...catalogue.values()].map(d => ({id: d.id, name: d.name, cls: d.cls, location: d.location, variant: d.variant, evidence: d.evidence, evidenceLabel: EVIDENCE[d.evidence], fluid: d.fluid, fluidLabel: FLUIDS[d.fluid], seed: d.seed, look: d.look, description: d.description, assumptions: d.assumptions, notes: d.notes, imported: !!d.imported})),
  get: id => getDef(id),
  current: () => ENV.scene,
  last: () => lastLoad,
  hasCheckpoint: () => !!checkpoint,
  resolveParams: (id, override) => { const d = getDef(id); return d ? resolveParams(d, override) : null; },
  preflight(id, opts = {}) {
    const d = getDef(id); if (!d) return null;
    const r = resolveParams(d, opts.override || {});
    return {conflicts: lockConflicts(r.values), grid: r.grid, derived: r.derived, destructive: !opts.paramsOnly};
  },
  validate: raw => { const r = validate(raw, {builtin: false}); return {ok: !r.errors.length, errors: r.errors, warnings: r.warnings}; },
  exportScene, importScene, removeUser, parseURL, shareURL,
  measure: measureLive,
  stored: readStoreS,
  warnings,
  setUI: u => { ui = u; },
  _stage: (id, seed, w, h) => stage(getDef(id), seed ?? getDef(id).seed, [w ?? W, h ?? H]),
});
