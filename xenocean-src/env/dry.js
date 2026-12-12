// ============================================================================
// dry.js — LUA CRUSTDUST dry regolith ecology (workstream C1, issue #22).
// Owner: C1. Public API: ENV.modules.dry (see bottom). Everything here is gated on
// *adopted* regions (adoptRegion / populate / testScene); with no adopted region every
// rebound core function falls straight through to legacy behaviour.
//
// Model summary (dimensionless, not calibrated lunar physics):
//  * Substrate tiers are substances. Cohesive tiers are ROCK-typed (hold tunnels open);
//    loose tiers are legacy SAND/SOIL (fall, slide at ~45 deg, ballistic in low g).
//  * Actors in adopted regions excavate real cells from the face in front of their sprite
//    footprint into a finite inventory, and deposit them elsewhere (surface fountains,
//    backfill sites, pillars). solid cells + carried + limbo is conserved exactly.
//  * Support: coarse (cs=4) span/roof-thickness score, amortised; unsupported cohesive
//    ceilings loosen gradually (become legacy loose cells that really fall).
//  * Dry energy: collectors -> routed pulses along built filament edges -> nest stores;
//    mineral seams; depth temperature; dormancy. No water anywhere.
// ============================================================================
const TAU = Math.PI * 2;
const S = ENV.SUB;
const def = (k, d) => ENV.defineSubstance(k, d);
// ---------- substances ----------
const SUB = {
  dust: S.DUST, loose: S.REGOLITH, basalt: S.BASALT, bedrock: S.BEDROCK,
  coh: def('crd_regolith', {name: 'granular regolith (cohesive)', type: ROCK, rgb: [128, 126, 132], tags: ['dry', 'regolith', 'solid', 'cohesive'], grain: .16}),
  settled: def('crd_settled', {name: 'settled spoil', type: ROCK, rgb: [140, 134, 128], tags: ['dry', 'regolith', 'solid', 'cohesive'], grain: .2}),
  compact: def('crd_compact', {name: 'compacted regolith', type: ROCK, rgb: [98, 97, 106], tags: ['dry', 'regolith', 'solid', 'cohesive', 'compact'], grain: .1}),
  reinforced: def('crd_reinforced', {name: 'reinforced wall (colony-built)', type: ROCK, rgb: [150, 124, 88], tags: ['dry', 'solid', 'structure'], grain: .08}),
  rooted: def('crd_rooted', {name: 'root-bound regolith', type: ROCK, rgb: [120, 122, 96], tags: ['dry', 'solid', 'cohesive'], grain: .14}),
  filament: def('crd_filament', {name: 'conductive filament lining', type: ROCK, rgb: [70, 150, 168], tags: ['dry', 'solid', 'conductive'], grain: .05, emissive: .3}),
  seam: def('crd_seam', {name: 'mineral seam', type: ROCK, rgb: [196, 146, 82], tags: ['dry', 'solid', 'mineral'], grain: .25, emissive: .15}),
  hidden: def('crd_hidden', {name: 'hidden vein (unexposed)', type: ROCK, rgb: [128, 126, 132], tags: ['dry', 'solid', 'mineral', 'hidden'], grain: .16}),
  ore: def('crd_ore', {name: 'charged ore (hypothetical)', type: ROCK, rgb: [96, 196, 220], tags: ['dry', 'solid', 'mineral', 'charged'], grain: .2, emissive: .35}),
  grit: def('crd_oregrit', {name: 'ore grit (loose)', type: SAND, rgb: [150, 170, 168], tags: ['dry', 'granular'], grain: .25}),
  rubble: def('crd_rubble', {name: 'basalt rubble (loose)', type: SAND, rgb: [70, 70, 80], tags: ['dry', 'granular'], grain: .2}),
  collector: def('crd_collector', {name: 'artificial solar collector (engineered)', type: ROCK, rgb: [64, 84, 132], tags: ['solid', 'structure', 'device'], grain: .02}),
  lumen: def('crd_lumen', {name: 'dry lumen growth (synthetic biomass)', type: ROCK, rgb: [196, 236, 150], tags: ['biomass'], grain: .1, emissive: .5}),
};
// per-substance physical tables (index = substance id)
const COST = new Float32Array(256).fill(-1), COH = new Float32Array(256), LT = new Uint8Array(256), LS = new Uint8Array(256);
const SLUMP = new Uint8Array(256), SUBSTRATE = new Uint8Array(256), RGB = new Uint8Array(256 * 3);
function tab(sub, cost, coh, lt, ls, slump) { COST[sub] = cost; COH[sub] = coh; LT[sub] = lt; LS[sub] = ls; SLUMP[sub] = slump ? 1 : 0; SUBSTRATE[sub] = 1; }
tab(SUB.coh, 1.0, 1.0, SOIL, SUB.loose, 1);
tab(SUB.settled, .6, .55, SOIL, SUB.loose, 1);
tab(SUB.compact, 2.2, 2.3, SOIL, SUB.loose, 1);
tab(SUB.reinforced, 4.2, 5.0, SOIL, SUB.loose, 1);
tab(SUB.rooted, 2.6, 3.2, SOIL, SUB.loose, 1);
tab(SUB.filament, 3.0, 2.6, SOIL, SUB.loose, 1);
tab(SUB.seam, 2.4, 3, SAND, SUB.grit, 0);
tab(SUB.hidden, 2.4, 3, SAND, SUB.grit, 0);
tab(SUB.ore, .8, 2, SAND, SUB.grit, 0);
tab(SUB.basalt, 9, 7, SAND, SUB.rubble, 0);
tab(SUB.bedrock, -1, 9, 0, 0, 0);
tab(SUB.collector, -1, 9, 0, 0, 0);
COST[SUB.lumen] = -1; COH[SUB.lumen] = 2;
for (const s of [SUB.dust, SUB.loose, SUB.grit, SUB.rubble, 0]) SUBSTRATE[s] = 1;
SUBSTRATE[SUB.lumen] = 0;
const PAL = {
  [SUB.coh]: [132, 130, 136], [SUB.settled]: [146, 140, 132], [SUB.compact]: [100, 99, 110], [SUB.reinforced]: [156, 126, 86],
  [SUB.rooted]: [122, 126, 96], [SUB.filament]: [64, 150, 170], [SUB.seam]: [204, 150, 80], [SUB.hidden]: [132, 130, 136],
  [SUB.ore]: [92, 200, 226], [SUB.grit]: [156, 174, 170], [SUB.rubble]: [72, 72, 84], [SUB.collector]: [60, 82, 140],
  [SUB.lumen]: [196, 240, 150], [SUB.basalt]: [62, 64, 76], [SUB.bedrock]: [38, 38, 46], [SUB.dust]: [178, 178, 184], [SUB.loose]: [150, 146, 146],
};
for (const k in PAL) RGB.set(PAL[k], +k * 3);
const isMineral = s => s === SUB.seam || s === SUB.hidden || s === SUB.ore;

// ---------- parameters (controls card) ----------
const DP = {
  hardness: 1, compaction: 1, digRate: 1, payload: 1, support: 1, resource: 1, population: 1, disturbance: .35,
  activation: 1, eject: 1, openBoundary: 0, life: 1, eraScale: 1, erasOn: 1, bodyClearance:1, physicalGuides:1,
};
const DP_META = [
  ['hardness', 'Substrate hardness', .3, 3, .05], ['compaction', 'Compaction / cohesion', .3, 3, .05],
  ['digRate', 'Excavation rate', 0, 4, .05], ['payload', 'Payload capacity', .25, 4, .05],
  ['support', 'Support threshold (span tolerance)', .3, 3, .05], ['resource', 'Resource abundance', 0, 3, .05],
  ['population', 'Colony population', 0, 3, .05], ['activation', 'Dry activation (energy gain)', 0, 3, .05],
  ['disturbance', 'Disturbance intensity', 0, 1, .01], ['eraScale', 'Dry era duration scale', .2, 4, .05],
];
// species dry profiles. role: ex (excavator) haul build scout nurse
const PROF = {
  quasarmole: {role: 'ex', power: 1.7, maxCost: 5, cap: 32, temp: [.1, .85]},
  ionbadger: {role: 'ex', power: 2.8, maxCost: 10, cap: 44, temp: [.05, .9]},
  orbitgrub: {role: 'scout', power: 1.1, maxCost: 3, cap: 14, temp: [.15, .8]},
  grubzilla: {role: 'nurse', power: .8, maxCost: 3, cap: 10, temp: [.2, .75]},
  dustmule: {role: 'haul', power: .9, maxCost: 3, cap: 64, temp: [.05, .9]},
  pillarpede: {role: 'build', power: 1.2, maxCost: 4.5, cap: 24, temp: [.1, .85]},
};
const ROLE_NAMES = {ex: 'excavator', haul: 'hauler', build: 'constructor', scout: 'scout', nurse: 'nursery'};

// ---------- new dry species (appended to crTypes with legacy spawnWeight 0) ----------
const NEW_SPECIES = [
  {id: 'dustmule', name: 'Dustmule', kind: 'burrower', sprite: ['.bbbb.', 'abbbbc', 'aaaaac', '.a..a.'],
    palette: {a: '#c9b48a', b: '#7fd6ff', c: '#fff1c2'}, speed: .11, turnRate: .1, spawnWeight: 0, drySpawnWeight: 2, maxCount: 10,
    lifespanSec: 1600, schooling: 0, currentFollow: 0, depth: [.85, 1], eats: [], fleesFrom: [], plantEffect: 'none', effectRate: 0,
    blurb: 'Hauls spoil to the surface in tidy low-gravity arcs. Engineered, not native.'},
  {id: 'pillarpede', name: 'Pillarpede', kind: 'burrower', sprite: ['..c....', 'abababc', 'a.a.a..'],
    palette: {a: '#e0a060', b: '#8b6cff', c: '#fffbe0'}, speed: .1, turnRate: .1, spawnWeight: 0, drySpawnWeight: 1.5, maxCount: 8,
    lifespanSec: 1800, schooling: 0, currentFollow: 0, depth: [.85, 1], eats: [], fleesFrom: [], plantEffect: 'none', effectRate: 0,
    blurb: 'Packs tunnel ceilings, raises pillars and threads conductive filament.'},
];
function compileType(s) {
  // mirrors the core crTypes construction (core.html) so appended types are first-class
  const h = s.sprite.length, w = s.sprite[0].length, ox = w >> 1, oy = h >> 1;
  const rgb = {a: hex(s.palette.a), b: hex(s.palette.b), c: hex(s.palette.c)};
  const pixels = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = rgb[s.sprite[y][x]]; if (col) pixels.push({x, y, col}); }
  const tips = Array.from({length: 8}, (_, k) => {
    const dx = Math.round(Math.cos(k * TAU / 8)), dy = Math.round(Math.sin(k * TAU / 8));
    let best = null, front = -Infinity, side = Infinity;
    for (const p of pixels) { const x = p.x - (w - 1) / 2, y = p.y - (h - 1) / 2, f = x * dx + y * dy, b = Math.abs(x * dy - y * dx); if (f > front || (f === front && b < side)) { best = p; front = f; side = b; } }
    return best;
  });
  return {...s, rgb, w, h, ox, oy, right: w - 1 - ox, bottom: h - 1 - oy, area: w * h, pixels, tips, drinkPerSec: 0,
    diet: new Set(s.eats), food: new Set(), threats: new Set(s.fleesFrom), hunt:null, motion:'dig'};
}
const priorDryProfiles=new Map();
function dryProfile(t){
  return {...ENV.speciesProfiles.get(t.id),energy:'dry',aquatic:false,needsLiquid:false,dry:true,temp:PROF[t.id].temp,substrate:'regolith',role:PROF[t.id].role,kind:t.kind,habitat:'substrate'};
}
for (const s of NEW_SPECIES) {
  let t=crTypes.find(t=>t.id===s.id);
  if(!t){t=compileType(s);crTypes.push(t);crEraRoles.set(t,'dig');}
  // Publish the catalogue entry at registration, even before any dry scene is adopted.
  if(!ENV.speciesProfiles.has(t.id))ENV.setSpeciesProfile(t.id,dryProfile(t));
}
const typeById = id => crTypes.find(t => t.id === id);

// ---------- state ----------
const regionFlag = new Uint8Array(256);
let adoptedCount = 0, worldDry = false;
const st = {};
function freshState() {
  Object.assign(st, {
    regions: [], nodes: [], edges: [], buckets: new Map(), colonies: [], collectors: [], pulses: [], rings: [], limbo: [],
    tracked: new Set(), stats: {excavated: 0, deposited: 0, slumped: 0, consolidated: 0, rescues: 0, reroutes: 0, ejected: 0, escaped: 0,
      waterRefused: 0, waterSeen: 0, pillars: 0, reinforced: 0, filamentBuilt: 0, lumen: 0, recruited: 0, deaths: 0, transfers: 0, seamsFound: 0, oreDelivered: 0, authoredRelief:0, gripAssists:0,
      deliveryTrips:0, oreCollected:0, mineralSpilled:0, routeRepairs:0, blockedRescues:0, localPlans:0, localPlanNodes:0, localPlanDeferred:0, localSpoilDeposits:0, serviceEnergy:0, serviceRecoveries:0, bodyRefusals:0, bodyIntrusionTicks:0, bodyIntrusionCells:0, spoilRetries:0, fetchRetargets:0, nurseEnergy:0, projectedGuides:0, guideProbes:0, guideDeferred:0},
    energy: {collector: 0, mineral: 0, imported: 0, metabolism: 0, dig: 0, build: 0, growth: 0, dissipated: 0, initial: 0},
    era: null, eraLog: [], seismic: null, migration: null, sweep: 0, csweep: 0, rowSweep: 0, edgeSweep: 0, tick: 0,
    fw: 0, fh: 0, support: new Float32Array(0), costG: new Float32Array(0), light: new Float32Array(0),
    cellRes: new Uint8Array(N), fract: new Uint8Array(N), rest: new Uint8Array(N), surfY: new Int16Array(W).fill(-1),
    critMask: new Uint8Array(N), hiddenCells: [], rng: ENV.rng(ENV.hashSeed('dry', ENV.seed, W, H)), dims: [W, H], built: false,
    diag: {support: false, cost: false, territory: false, paths: false, veins: false}, authoredReliefTick:-1, authoredReliefProbes:0, localPlanTick:-1, localPlanBudget:0,
    bodyMask:new Uint32Array(N),bodyGeneration:0,bodyActive:0,bodyMarked:0,
  });
  const cs = 4; st.cs = cs; st.fw = Math.ceil(W / cs); st.fh = Math.ceil(H / cs);
  st.support = new Float32Array(st.fw * st.fh).fill(1); st.costG = new Float32Array(st.fw * st.fh); st.light = new Float32Array(st.fw * st.fh);
}
freshState();
const R = () => st.rng.float();
const dryAt = i => regionFlag[envRegion[i]] === 1;
const dryXY = (x, y) => inb(x, y) && regionFlag[envRegion[ix(x, y)]] === 1;

// Native granular movement runs before creature movement. Stamp the actual full
// current collision boxes once before that material pass, with no grid clear or
// per-grain actor scan. Only authored dry actors participate; legacy worlds
// continue through their original native swap path unchanged.
ENV.on('preStep',()=>{
  st.bodyActive=0;st.bodyMarked=0;
  if(!adoptedCount||!DP.bodyClearance)return;
  st.bodyGeneration=(st.bodyGeneration+1)>>>0;if(!st.bodyGeneration){st.bodyMask.fill(0);st.bodyGeneration=1;}
  for(const c of crActors){
    if(!c.dr?.authored||c.dead||c.fade||!Number.isFinite(c.x+c.y))continue;
    st.bodyActive++;const x0=Math.max(0,Math.floor(c.x)-c.s.ox),y0=Math.max(0,Math.floor(c.y)-c.s.oy),
      x1=Math.min(W,Math.floor(c.x)-c.s.ox+c.s.w),y1=Math.min(H,Math.floor(c.y)-c.s.oy+c.s.h);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=ix(x,y);if(st.bodyMask[i]!==st.bodyGeneration){st.bodyMask[i]=st.bodyGeneration;st.bodyMarked++;}}
  }
},90);
const nativeMaterialSwap=swap;
swap=function(a,b){
  if(DP.bodyClearance&&st.bodyActive&&((world[a]===SOIL||world[a]===SAND)&&st.bodyMask[b]===st.bodyGeneration||(world[b]===SOIL||world[b]===SAND)&&st.bodyMask[a]===st.bodyGeneration)){
    st.stats.bodyRefusals++;return false;
  }
  return nativeMaterialSwap(a,b);
};

// ---------- cell helpers ----------
function writeCell(i, t, sub) { world[i] = t; envSub[i] = sub; age[i] = 0; wet[i] = 0; vx[i] = 0; vy[i] = 0; gene[i] = 0; st.cellRes[i] = 0; }
function costOf(i) {
  const t = world[i];
  if (t === EMPTY) return 0;
  if (envProt[i] || t === WATER) return -1;
  if (t === SOIL || t === SAND) return .3 * (t === SAND ? .8 : 1);
  if (t === ROCK) { const s = envSub[i]; const c = s ? COST[s] : 9; return c < 0 ? -1 : c * DP.hardness; }
  if (t === SEED) return .2;
  return .8; // legacy plants: chewable
}
const encode = (t, s, r) => t | (s << 8) | (Math.min(255, r) << 16);
const itemT = v => v & 255, itemS = v => (v >> 8) & 255, itemR = v => (v >> 16) & 255;
function excavateCell(i) { // cell -> inventory item (loose form)
  const t = world[i], s = envSub[i];
  let item;
  if (t === ROCK) item = encode(LT[s] || SOIL, LT[s] ? LS[s] : SUB.loose, isMineral(s) ? st.cellRes[i] : 0);
  else item = encode(t, s, 0);
  st.stats.oreCollected += itemR(item);
  writeCell(i, EMPTY, 0);
  st.stats.excavated++;
  return item;
}
function depositItem(i, item, vxv = 0, vyv = 0) {
  const t = itemT(item); writeCell(i, t, itemS(item)); vx[i] = vxv; vy[i] = vyv;
  if (itemR(item)) { ENV.account('dry-mineral', -itemR(item), 'spilled-with-spoil'); st.stats.mineralSpilled += itemR(item); }
  st.stats.deposited++;
}
const isSolid = t => t !== EMPTY && t !== WATER;
const substrateCell = i => { const t = world[i]; return (t === SOIL || t === SAND || t === ROCK) && SUBSTRATE[envSub[i]] === 1; };

// ---------- regions ----------
function regionBox(idx) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) { const row = y * W; for (let x = 0; x < W; x++) if (envRegion[row + x] === idx) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return x1 < 0 ? null : [x0, y0, x1, y1];
}
function adopt(idx, opts = {}) {
  if (st.dims[0] !== W || st.dims[1] !== H || st.cellRes.length !== N) freshState();
  if (!regionFlag[idx]) { regionFlag[idx] = 1; adoptedCount++; }
  if (idx === 0) worldDry = true;
  const box = idx === 0 ? [0, 0, W - 1, H - 1] : regionBox(idx);
  let reg = st.regions.find(r => r.idx === idx);
  if (!reg) st.regions.push(reg = {idx, box, opts, chamber: idx !== 0});
  reg.box = box; reg.opts = {...reg.opts, ...opts};
  const r = ENV.regions[idx];
  if (r) { r.policy = {...r.policy, dry: true, liquidAllowed: false, aquaticSpawn: false, burrowSpawn: true, energy: 'dry'}; r.local = {...r.local, dry: {adopted: true}}; }
  if (idx === 0) ENV.policy = {...ENV.policy, dry: true, liquidAllowed: false, aquaticSpawn: false, energy: 'dry'};
  st.built = true;
  for(const t of crTypes)if(PROF[t.id]){
    if(!priorDryProfiles.has(t.id))priorDryProfiles.set(t.id,ENV.speciesProfiles.get(t.id));
    ENV.setSpeciesProfile(t.id,dryProfile(t));
  }
  ENV.modules.ecology?.registerDryHook?.(api.energyHook);
  return reg;
}
function unadoptAll() {
  for(const [id,profile] of priorDryProfiles){
    if(profile)ENV.speciesProfiles.set(id,profile);else ENV.speciesProfiles.delete(id);
  }
  priorDryProfiles.clear();
  regionFlag.fill(0); adoptedCount = 0; worldDry = false;
  for (const c of crActors) if (c.dr) delete c.dr;
  freshState();
}
ENV.on('sceneUnload', unadoptAll);
ENV.on('reset', () => { if (adoptedCount) unadoptAll(); });
ENV.on('alloc', () => {
  if (!adoptedCount) { freshState(); return; }
  // grid resized under an adopted region: keep architecture data that is still in bounds
  const old = st.dims; if (old[0] === W && old[1] === H) return;
  const keep = {regions: st.regions.map(r => r.idx)};
  unadoptAll(); for (const idx of keep.regions) adopt(idx);
});

// ---------- water policy (dry regions never receive liquid) ----------
const baseSet = set;
set = function (x, y, t, g) {
  if (t === WATER && adoptedCount && inb(x, y) && regionFlag[envRegion[ix(x, y)]]) { st.stats.waterRefused++; return; }
  return baseSet(x, y, t, g);
};
const prevPaintFilter = envPaintFilter;
envPaintFilter = (i, tool) => {
  if (adoptedCount && regionFlag[envRegion[i]] && (tool === WATER || tool === 'water')) { st.stats.waterRefused++; return false; }
  return prevPaintFilter ? prevPaintFilter(i, tool) : true;
};

// ---------- architecture graph ----------
const bkey = (x, y) => (x >> 4) + (y >> 4) * 4096;
function addNode(x, y, kind, col) {
  if (st.nodes.length >= 1200) return -1;
  const id = st.nodes.length;
  st.nodes.push({id, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, kind, col, edges: [], buried: false, born: ENV.tick, era: st.era?.id || 'founding', res: 0});
  const k = bkey(x | 0, y | 0); let b = st.buckets.get(k); if (!b) st.buckets.set(k, b = []); b.push(id);
  return id;
}
function nearestNode(x, y, maxR, filter) {
  let best = -1, bd = maxR * maxR;
  const bx0 = (Math.max(0, x - maxR) | 0) >> 4, bx1 = (Math.min(W - 1, x + maxR) | 0) >> 4, by0 = (Math.max(0, y - maxR) | 0) >> 4, by1 = (Math.min(H - 1, y + maxR) | 0) >> 4;
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) {
    const b = st.buckets.get(bx + by * 4096); if (!b) continue;
    for (const id of b) { const n = st.nodes[id]; if (filter && !filter(n)) continue; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = id; } }
  }
  return best;
}
function segmentOpen(x0, y0, x1, y1, tol = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); let bad = 0;
  for (let k = 0; k <= n; k++) { const x = Math.floor(x0 + (x1 - x0) * k / n), y = Math.floor(y0 + (y1 - y0) * k / n); if (!inb(x, y) || isSolid(world[ix(x, y)])) bad++; }
  return bad <= tol;
}
function link(a, b, built = 0) {
  if (a < 0 || b < 0 || a === b) return -1;
  const na = st.nodes[a], nb = st.nodes[b];
  for (const e of na.edges) { const E = st.edges[e]; if (E.a === b || E.b === b) return e; }
  if (st.edges.length >= 2400) return -1;
  const id = st.edges.length;
  st.edges.push({id, a, b, len: Math.hypot(na.x - nb.x, na.y - nb.y), built, broken: false, flow: 0, born: ENV.tick});
  na.edges.push(id); nb.edges.push(id);
  return id;
}
const other = (e, n) => e.a === n ? e.b : e.a;
function route(from, to, allowBroken) {
  if (from < 0 || to < 0) return null;
  if (from === to) return [from];
  const prev = new Map([[from, -1]]), q = [from];
  for (let h = 0; h < q.length && h < 1500; h++) {
    const n = q[h];
    for (const eid of st.nodes[n].edges) {
      const e = st.edges[eid]; if (e.broken && !allowBroken) continue;
      const m = other(e, n); if (prev.has(m)) continue; if (st.nodes[m].buried && m !== to && !allowBroken) continue;
      prev.set(m, n); if (m === to) { const p = [m]; let k = n; while (k >= 0) { p.push(k); k = prev.get(k); } return p.reverse(); }
      q.push(m);
    }
  }
  return allowBroken ? null : route(from, to, true);
}
function conductingFrom(start) { // nodes reachable over built, unbroken filament edges
  const seen = new Map([[start, -1]]), q = [start];
  for (let h = 0; h < q.length && h < 2000; h++) {
    const n = q[h];
    for (const eid of st.nodes[n].edges) { const e = st.edges[eid]; if (e.broken || e.built < 1) continue; const m = other(e, n); if (!seen.has(m)) { seen.set(m, n); q.push(m); } }
  }
  return seen;
}

// ---------- colonies ----------
const COL_HUES = [[255, 186, 110], [120, 230, 255], [210, 150, 255], [150, 255, 160]];
function makeColony(nest, entrance, opts = {}) {
  const id = st.colonies.length;
  const col = {id, name: opts.name || ['Ashfall', 'Lanternrim', 'Quietvein', 'Brasshollow'][id % 4] + ' colony', rgb: COL_HUES[id % 4], nest, entrance,
    cache: opts.cache ?? -1, store: opts.store ?? 30, bank: opts.bank ?? 4, charge: 0, targets: [], spoil: [], members: 0, dormant: false,
    region: opts.region ?? 0, lastRecruit: 0, chambers: opts.chambers || [], born: ENV.tick, oldNests: []};
  st.colonies.push(col); st.energy.initial += col.store;
  return col;
}
function colonyOf(c) { return st.colonies[c.dr?.col] || null; }
function serviceNode(col) { return st.nodes[col.authored&&Number.isInteger(col.service)?col.service:col.nest]; }
function nearestColony(x, y, regionIdx) {
  let best = null, bd = Infinity;
  for (const col of st.colonies) { if (regionIdx != null && col.region !== regionIdx) continue; const n = st.nodes[col.nest]; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = col; } }
  return best;
}

// ---------- signals / rings ----------
function ring(x, y, strength, kind = 'dig') {
  if (st.rings.length > 60) st.rings.shift();
  const cx = clamp((x / st.cs) | 0, 0, st.fw - 1), cy = clamp((y / st.cs) | 0, 0, st.fh - 1);
  const c = st.costG[cx + cy * st.fw] || 1; // attenuation: loose regolith damps faster than compact rock
  st.rings.push({x, y, t: 0, strength, kind, att: clamp(6 + 5 * c, 6, 40)});
}

// ---------- temperature by depth & daylight ----------
function daylight() {
  const per = 300; // compressed lunar day (sim seconds); dormancy era imposes an eclipse
  const d = .5 + .5 * Math.sin(TAU * (ENV.simTime / per) + 1.2);
  const ecl = st.era?.id === 'dormancy' ? .12 : 1;
  return clamp(d * 1.3 - .15, 0, 1) * ecl;
}
function tempAt(x, y) {
  const f = ENV.modules.fields; if (f?.has?.('temp')) { const v = f.at('temp', x, y); if (Number.isFinite(v)) return v; }
  const s = st.surfY[clamp(x | 0, 0, W - 1)] ?? 0; const depth = Math.max(0, y - Math.max(0, s));
  const surf = .15 + .7 * daylight();
  return surf + (.45 - surf) * (1 - Math.exp(-depth / 18)); // surface swings, depth relaxes to a stable mild value
}

// ---------- actor setup ----------
function initActor(c, colId) {
  const p = PROF[c.s.id] || {role: c.s.kind === 'burrower' ? 'ex' : 'haul', power: .8, maxCost: 3, cap: 12, temp: [0, 1]};
  const col = colId != null ? st.colonies[colId] : nearestColony(c.x, c.y, envRegion[ix(c.x | 0, c.y | 0)]);
  c.dr = {role: p.role, col: col ? col.id : -1, authored:!!col?.authored, inv: [], cap: Math.max(2, Math.round(p.cap * DP.payload)), power: p.power, maxCost: p.maxCost,
    temp: p.temp, mode: 'idle', way: [], goal: null, task: null, work: 0, prog: 0, fall: 0, axis: 0, axisN: 0, detour: 0, detourT: 0, stuck: 0,
    lay: -1, dormant: false, idleT: 0, dug: 0, last: [c.x, c.y], born: ENV.tick};
  c.dr.lay = nearestNode(c.x, c.y, 10);
  c.x = Math.floor(c.x) + .5; c.y = Math.floor(c.y) + .5;
  st.tracked.add(c);
}
function makeActor(s, x, y, energy, colId) {
  const facing = R() < .5 ? 1 : -1, heading = facing > 0 ? 0 : Math.PI;
  const c = {s, x: Math.floor(x) + .5, y: Math.floor(y) + .5, heading, vx: 0, vy: 0, age: 0, energy, outbreak: false, facing, reverseTicks: 0, faceLock: 0, speed: 0,
    wander: heading, bend: 0, bendGoal: 0, bendTicks: 0, avoid: 0, leg: 0, rest: 60, goalX: x, goalY: y, terrainClip: false, fade: 0, dead: false, next: -1, prey: null, rolled: false,
    motionPhase:0,huntPhase:'',huntTime:0,huntCooldown:0,huntTarget:null,trailWait:0,biteFlash:0};
  crActors.push(c); initActor(c, colId);
  if (!crSeen.has(s.id)) { crSeen.add(s.id); crEraNotice(s.name + ': ' + s.blurb); }
  return c;
}
function footprintOpen(s, x, y) {
  const x0 = Math.floor(x) - s.ox, y0 = Math.floor(y) - s.oy;
  for (let yy = y0; yy < y0 + s.h; yy++) for (let xx = x0; xx < x0 + s.w; xx++) { if (!dryXY(xx, yy)) return false; if (world[ix(xx, yy)] !== EMPTY) return false; }
  return true;
}
function findPose(s, x, y, r) { // bounded local search for a free footprint (spawn / rescue)
  for (let rr = 0; rr <= r; rr++) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
    if (footprintOpen(s, x + dx, y + dy)) return [Math.floor(x + dx) + .5, Math.floor(y + dy) + .5];
  }
  return null;
}

// ---------- movement / excavation ----------
const FACE = new Int32Array(64); let FACE_N = 0;
function faceCost(c, sx, sy) {
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy, mc = c.dr.maxCost * (DP.hardness > 1 ? 1 : 1);
  let cost = 0; FACE_N = 0;
  const probe = (x, y) => {
    if (!inb(x, y)) return -1; const i = ix(x, y);
    if (!regionFlag[envRegion[i]]) return -1;
    if(c.dr.authored&&envEco&&!envEco.canMove(ix(Math.floor(c.x),Math.floor(c.y)),i))return -1;
    const k = costOf(i); if (k < 0 || k > mc * Math.max(1, DP.hardness)) return -1;
    if (k > 0) { FACE[FACE_N++] = i; cost += k; }
    return 0;
  };
  if (sx) { const fx = sx > 0 ? x0 + s.w : x0 - 1; for (let y = y0; y < y0 + s.h; y++) if (probe(fx, y) < 0) return -1; }
  else { const fy = sy > 0 ? y0 + s.h : y0 - 1; for (let x = x0; x < x0 + s.w; x++) if (probe(x, fy) < 0) return -1; }
  return cost;
}
function contact(c) { // grip: any solid cell touching the footprint (below, sides or ceiling)
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  const solidAt = (x, y) => !inb(x, y) || isSolid(world[ix(x, y)]) || !regionFlag[envRegion[ix(x, y)]];
  for (let x = x0; x < x0 + s.w; x++) if (solidAt(x, y0 + s.h)) return 2;
  for (let y = y0; y < y0 + s.h; y++) if (solidAt(x0 - 1, y) || solidAt(x0 + s.w, y)) return 1;
  for (let x = x0; x < x0 + s.w; x++) if (solidAt(x, y0 - 1)) return 1;
  // Authored colonies may give articulated limbs a short reach beyond the
  // collision box. Without it a single upward step in a sloping passage can
  // lose immediate contact and fall back forever before the sideways step.
  // Require actual nearby solid, never a graph node or an invisible floor.
  // Legacy colonies have no gripReach and keep the exact predecessor rule.
  const reach=c.dr.authored?(colonyOf(c)?.gripReach||0):0;
  if(!reach)return 0;
  const gripAt=(x,y)=>inb(x,y)&&dryAt(ix(x,y))&&isSolid(world[ix(x,y)]);
  for(let r=1;r<=reach;r++){
    for(let x=x0;x<x0+s.w;x++)if(gripAt(x,y0+s.h+r)||gripAt(x,y0-1-r)){st.stats.gripAssists++;return 1;}
    for(let y=y0;y<y0+s.h;y++)if(gripAt(x0-1-r,y)||gripAt(x0+s.w+r,y)){st.stats.gripAssists++;return 1;}
  }
  return 0;
}
function invFull(c) { return c.dr.inv.length >= c.dr.cap; }
function energyUse(c, amount, cause) { const a = Math.min(Math.max(0, c.energy), amount); c.energy -= a; st.energy[cause] += a; }
function tryStep(c, sx, sy) {
  const d = c.dr, cost = faceCost(c, sx, sy);
  if (cost < 0) return -1;
  if (cost > 0) {
    // dig the face: work accumulates from power; each cell removed goes into the finite inventory
    const soft = d.cap + (d.rescue ? c.s.area : 0);
    if (d.inv.length >= soft) return -2;
    d.work += d.power * DP.digRate * (c.energy > 3 ? 1 : .3) * (st.era?.dig || 1) * .055;
    let removed = 0;
    for (let k = 0; k < FACE_N && d.inv.length < soft; k++) {
      const i = FACE[k]; if (world[i] === EMPTY) continue;
      const ck = Math.max(.05, costOf(i)); if (d.work < ck) break;
      d.work -= ck; d.inv.push(excavateCell(i)); removed++; d.dug++;
      energyUse(c, .012 * ck, 'dig');
      if (d.dug % 9 === 0) ring(i % W, (i / W) | 0, .5, 'dig');
    }
    if (removed && R() < .35 * DP.compaction) compactAround(c, sx, sy);
    if (faceCost(c, sx, sy) !== 0) return 0; // still digging
    d.work = 0;
  }
  c.x += sx; c.y += sy;
  if (sx) { c.facing = sx; }
  return 1;
}
function compactAround(c, sx, sy) { // excavators press the new ceiling as they advance (no mass change)
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  const x = sx ? (sx > 0 ? x0 + s.w : x0 - 1) : x0 + ((R() * s.w) | 0), y = y0 - 1;
  if (!inb(x, y)) return; const i = ix(x, y);
  if (world[i] === ROCK && (envSub[i] === SUB.coh || envSub[i] === SUB.settled) && !envProt[i] && dryAt(i)) { envSub[i] = SUB.compact; }
}
function layNode(c) {
  const d = c.dr;
  const ln = d.lay >= 0 ? st.nodes[d.lay] : null;
  if (ln && Math.hypot(ln.x - c.x, ln.y - c.y) < 6) return;
  const near = nearestNode(c.x, c.y, 4);
  if (near >= 0) { if (ln && near !== d.lay && segmentOpen(ln.x, ln.y, st.nodes[near].x, st.nodes[near].y, 1)) link(d.lay, near); d.lay = near; return; }
  const id = addNode(c.x, c.y, 'tunnel', d.col);
  if (id < 0) return;
  if (ln && segmentOpen(ln.x, ln.y, c.x, c.y, 1)) link(d.lay, id);
  d.lay = id;
}
function authoredGripAt(c,x,y) {
  const s=c.s,x0=x-s.ox,y0=y-s.oy,reach=colonyOf(c)?.gripReach||0;
  const solid=(xx,yy)=>inb(xx,yy)&&dryXY(xx,yy)&&isSolid(world[ix(xx,yy)]);
  for(let r=0;r<=reach;r++){
    for(let xx=x0;xx<x0+s.w;xx++)if(solid(xx,y0+s.h+r)||solid(xx,y0-1-r))return true;
    for(let yy=y0;yy<y0+s.h;yy++)if(solid(x0-1-r,yy)||solid(x0+s.w+r,yy))return true;
  }return false;
}
function authoredOpen(c,x,y) {
  if(!footprintOpen(c.s,x+.5,y+.5))return false;
  const anchor=ix(Math.floor(c.x),Math.floor(c.y));if(!envEco)return true;
  for(let yy=y-c.s.oy;yy<y-c.s.oy+c.s.h;yy++)for(let xx=x-c.s.ox;xx<x-c.s.ox+c.s.w;xx++)if(!envEco.canMove(anchor,ix(xx,yy)))return false;
  return true;
}
function authoredRouteStep(c,tx,ty) {
  const d=c.dr,x=Math.floor(c.x),y=Math.floor(c.y),key=tx+','+ty;
  if(d.localGoal!==key){d.localGoal=key;d.localPath=null;d.localAfter=0;}
  const cached=()=>{
    while(d.localPath?.length&&d.localPath[0][0]===x&&d.localPath[0][1]===y)d.localPath.shift();
    const p=d.localPath?.[0];if(!p)return null;
    if(Math.abs(p[0]-x)+Math.abs(p[1]-y)!==1||!authoredOpen(c,p[0],p[1])){d.localPath=null;return null;}
    return [p[0]-x,p[1]-y];
  };
  let step=cached();if(step)return step;
  if(ENV.simTime<(d.localAfter||0))return null;
  if(st.localPlanTick!==ENV.tick){st.localPlanTick=ENV.tick;st.localPlanBudget=384;}
  if(st.localPlanBudget<96){st.stats.localPlanDeferred++;return null;}
  d.localAfter=ENV.simTime+.4;
  // Search only a bounded local patch of genuinely open native body poses.
  // Unsupported poses may fall, but cannot propel horizontally through air.
  // Excavation remains a separate finite-inventory action in tryStep.
  const radius=24,maxNodes=128,region=envRegion[ix(x,y)],reach=colonyOf(c)?.gripReach||0,
    marker=d.way[0]?.[2]>=0,h=(xx,yy)=>Math.abs(xx+.5-tx)+Math.abs(yy+.5-ty),
    nodes=[{x,y,g:0,h:h(x,y),prev:-1,open:true,grip:true}],seen=new Map([[ix(x,y),0]]);
  let best=0,visits=0,finished=false;
  while(visits<maxNodes&&visits<st.localPlanBudget){
    let n=-1,score=Infinity;
    for(let j=0;j<nodes.length;j++)if(nodes[j].open){const f=nodes[j].g+nodes[j].h*1.08;if(f<score){score=f;n=j;}}
    if(n<0)break;const a=nodes[n];a.open=false;visits++;
    if(a.h<nodes[best].h)best=n;
    if(a.h<1||(marker&&Math.abs(a.x+.5-tx)<=c.s.ox+reach&&Math.abs(a.y+.5-ty)<=c.s.oy+reach&&segmentOpen(a.x+.5,a.y+.5,tx,ty,0))){best=n;finished=true;break;}
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      if(!a.grip&&dy!==1)continue;
      const xx=a.x+dx,yy=a.y+dy;
      if(!inb(xx,yy)||Math.abs(xx-x)>radius||Math.abs(yy-y)>radius||envRegion[ix(xx,yy)]!==region)continue;
      const k=ix(xx,yy);if(seen.has(k)||!authoredOpen(c,xx,yy))continue;
      const grip=authoredGripAt(c,xx,yy);if(!grip&&dy<0)continue;
      const j=nodes.length;seen.set(k,j);nodes.push({x:xx,y:yy,g:a.g+1,h:h(xx,yy),prev:n,open:true,grip});
      if(nodes.length>=maxNodes*3)break;
    }
  }
  st.localPlanBudget-=visits;st.stats.localPlans++;st.stats.localPlanNodes+=visits;
  if(best===0||(!finished&&nodes[best].h>=nodes[0].h))return null;
  const path=[];for(let n=best;n>0;n=nodes[n].prev)path.push([nodes[n].x,nodes[n].y]);
  d.localPath=path.reverse();return cached();
}
function supportedAuthoredGuide(c,tx,ty) {
  const d=c.dr,key=tx+','+ty,cached=d.guide;
  if(cached?.key===key&&ENV.simTime<cached.until&&authoredOpen(c,cached.x,cached.y)&&authoredGripAt(c,cached.x,cached.y)&&segmentOpen(tx,ty,cached.x+.5,cached.y+.5,0))return [cached.x+.5,cached.y+.5];
  if(d.guideAttempt===key&&ENV.simTime<(d.guideAfter||0))return null;
  if(st.guideTick!==ENV.tick){st.guideTick=ENV.tick;st.guideBudget=192;}
  if(st.guideBudget<5){st.stats.guideDeferred++;return null;}
  // These are intermediate route guides, not delivery/service locations.
  // Find a real supported full-body pose in the same open vertical section.
  // The worker still follows the ordinary bounded native movement planner;
  // neither its body nor any terrain is repositioned by this query.
  const gx=Math.floor(tx),gy=Math.floor(ty),low=Math.max(0,gy-16),high=Math.min(H-1,gy+16),preferred=clamp(Math.floor(c.y),low,high),region=envRegion[ix(Math.floor(c.x),Math.floor(c.y))];
  for(let r=0;r<=32;r++)for(const sign of r?[1,-1]:[1]){
    const y=preferred+r*sign;if(y<low||y>high)continue;
    for(const dx of [0,-1,1,-2,2]){
      if(st.guideBudget<=0){st.stats.guideDeferred++;return null;}
      st.guideBudget--;st.stats.guideProbes++;const x=gx+dx;
      if(!inb(x,y)||envRegion[ix(x,y)]!==region||!authoredOpen(c,x,y)||!authoredGripAt(c,x,y)||!segmentOpen(tx,ty,x+.5,y+.5,0))continue;
      d.guide={key,x,y,until:ENV.simTime+1};d.guideAttempt=null;st.stats.projectedGuides++;return [x+.5,y+.5];
    }
  }
  d.guideAttempt=key;d.guideAfter=ENV.simTime+.5;d.guide=null;return null;
}
// advance one step toward (tx,ty). returns 1 moved, 0 digging, -1 blocked/stuck, -2 full, 2 arrived
function advance(c, tx, ty) {
  const d=c.dr;
  if(d.authored&&DP.physicalGuides&&d.way.length>1&&d.way[0]?.[2]>=0){const p=supportedAuthoredGuide(c,tx,ty);if(p){tx=p[0];ty=p[1];}}
  const dx = tx - c.x, dy = ty - c.y, adx = Math.abs(dx), ady = Math.abs(dy);
  if (adx < 1 && ady < 1) return 2;
  // A graph marker is a service point, not an invisible platform. Authored
  // workers can touch it with their native body/short articulated limbs while
  // remaining on real support. Requiring their centres to occupy a point in
  // mid-air caused perpetual climb/fall cycles in otherwise open chambers.
  if(d.authored && d.way[0]?.[2]>=0){
    const reach=colonyOf(c)?.gripReach||0;
    if(adx<=c.s.ox+reach && ady<=c.s.oy+reach && segmentOpen(c.x,c.y,tx,ty,0))return 2;
  }
  if(d.authored){
    const p=authoredRouteStep(c,tx,ty);
    if(p){const r=tryStep(c,p[0],p[1]);if(r===1){d.stuck=Math.max(0,d.stuck-1);layNode(c);}return r;}
  }
  if (d.axisN <= 0) { d.axis = R() < adx / (adx + ady + 1e-9) ? 0 : 1; d.axisN = 2 + ((R() * 3) | 0); }
  let sx = 0, sy = 0;
  if (d.detourT > 0) { d.detourT--; if (d.axis === 0) sy = d.detour; else sx = d.detour; }
  else if ((d.axis === 0 && adx >= 1) || ady < 1) sx = Math.sign(dx); else sy = Math.sign(dy);
  let r = tryStep(c, sx, sy);
  if (r === -1) {
    // blocked by hard rock / boundary: other axis toward the target, then a perpendicular detour
    let ox = 0, oy = 0;
    if (sx && ady >= 1) oy = Math.sign(dy); else if (sy && adx >= 1) ox = Math.sign(dx);
    if (ox || oy) r = tryStep(c, ox, oy);
    if (r === -1) {
      if (d.detourT <= 0) { d.detour = R() < .5 ? -1 : 1; d.detourT = 8 + ((R() * 16) | 0); d.axis = sx ? 0 : 1; st.stats.reroutes++; }
      else d.detour = -d.detour;
      d.stuck++;
    }
  }
  if (r === 1) { d.axisN--; d.stuck = Math.max(0, d.stuck - 1); layNode(c); }
  return r;
}

// ---------- tasks ----------
function setWay(c, pts, mode, task) { const d = c.dr; d.way = pts; d.mode = mode; d.task = task || null; d.stuck = 0; d.idleT = 0;d.localGoal=null;d.localPath=null; }
function nodePts(path) { return path ? path.map(id => [st.nodes[id].x, st.nodes[id].y, id]) : []; }
function travelTo(c, x, y, mode, task) { // graph route to the node nearest the target, then a direct (digging) leg
  const from = nearestNode(c.x, c.y, 14, n => !n.buried), to = nearestNode(x, y, 30, n => !n.buried);
  let pts = [];
  if (from >= 0 && to >= 0) {
    const p = route(from, to, false);
    if (p) { pts = nodePts(p); const dTo = Math.hypot(st.nodes[to].x - x, st.nodes[to].y - y); if (dTo < 2) pts[pts.length - 1] = [x, y, to]; else pts.push([x, y, -1]); }
  }
  if (!pts.length) pts = [[x, y, -1]];
  setWay(c, pts, mode, task);
}
function colonyNodes(col, kinds) { const out = []; for (const n of st.nodes) if (n.col === col.id && !n.buried && (!kinds || kinds.includes(n.kind))) out.push(n); return out; }
function pickExplore(c, col, far) {
  const reg = st.regions.find(r => r.idx === col.region) || st.regions[0]; const [bx0, by0, bx1, by1] = reg.box;
  const nest = st.nodes[col.nest];
  for (let k = 0; k < 12; k++) {
    const a = R() * TAU, dist = (far ? 26 : 14) + R() * (far ? 40 : 22);
    const x = clamp(Math.round(c.x + Math.cos(a) * dist * 1.4), bx0 + 6, bx1 - 6), y = clamp(Math.round(c.y + Math.sin(a) * dist * .6), by0 + 4, by1 - 4);
    if (worldDry && y < (st.surfY[x] ?? 0) + 7) continue;
    if (Math.hypot(x - nest.x, y - nest.y) > 110 * Math.max(.6, Math.min(1.6, W / 384))) continue;
    const i = ix(x, y); const k2 = costOf(i); if (k2 < 0 || k2 > c.dr.maxCost) continue;
    return [x, y];
  }
  return null;
}
function decide(c) {
  const d = c.dr, col = colonyOf(c);
  if (!col) { d.mode = 'wander'; return; }
  const nest = serviceNode(col);
  if (st.seismic && st.seismic.stage !== 'settle' && inBox(c.x, c.y, st.seismic.box, 4) && st.seismic.refuge) {
    const rf = st.nodes[st.seismic.refuge]; travelTo(c, rf.x, rf.y, 'flee'); return;
  }
  if (c.energy < 7 && col.store > 1) { travelTo(c, nest.x, nest.y, 'rest'); return; }
  if (d.inv.length >= d.cap * (d.role === 'haul' ? .7 : .85) || (d.inv.length && d.role !== 'ex' && d.role !== 'scout' && d.role !== 'build')) { planUnload(c, col); return; }
  if (d.role === 'nurse') { travelTo(c, nest.x + (d.authored?0:(R() - .5) * 8), nest.y, 'tend'); return; }
  if (d.role === 'haul') {
    let best = null, bd = 160 ** 2;
    for (const o of crActors) { if (!o.dr || o === c || o.dr.col !== d.col || o.dr.inv.length < 6 || o.dr.role === 'haul') continue; const dd = (o.x - c.x) ** 2 + (o.y - c.y) ** 2; if (dd < bd) { bd = dd; best = o; } }
    if (best) { travelTo(c, best.x, best.y, 'fetch', {who: best}); return; }
    const ns = colonyNodes(col); const n = ns[(R() * ns.length) | 0]; if (n) { travelTo(c, n.x, n.y, 'patrol'); return; }
  }
  if (d.role === 'build') { if (planBuild(c, col)) return; }
  if (d.role === 'ex' || d.role === 'scout' || d.role === 'build') {
    // colony targets: seams found by scouts, chamber plans, re-excavation after disturbance
    let tgt = null;
    if (d.role !== 'scout' || d.authored) {
      let bd = Infinity;
      for (const t of col.targets) { if (t.done || (t.who && t.who !== c && !t.who.dead && t.who.dr?.task === t)) continue; const dd = (t.x - c.x) ** 2 + (t.y - c.y) ** 2; if (dd < bd) { bd = dd; tgt = t; } }
    }
    if (tgt) { tgt.who = c; travelTo(c, tgt.x, tgt.y, tgt.kind === 'chamber' ? 'carve' : 'dig', tgt); return; }
    const p = pickExplore(c, col, d.role === 'scout' || st.era?.id === 'excavation');
    if (p) { const from = nearestNode(c.x, c.y, 12); setWay(c, [[p[0], p[1], -1]], d.role === 'scout' ? 'scout' : 'dig', {kind: 'explore', x: p[0], y: p[1]}); d.lay = from; return; }
  }
  const ns = colonyNodes(col); const n = ns[(R() * ns.length) | 0]; if (n) travelTo(c, n.x, n.y, 'patrol');
}
function inBox(x, y, b, pad = 0) { return x >= b[0] - pad && x <= b[2] + pad && y >= b[1] - pad && y <= b[3] + pad; }
function planUnload(c, col) {
  const d = c.dr;
  // nearest backfill site within a short route, else the colony entrance (surface spoil fountain)
  let site = -1, bd = 60 ** 2;
  for (const sid of col.spoil) { const n = st.nodes[sid]; if (n.buried || n.authoredSpill&&ENV.simTime<(n.spillRetryAt||0)) continue; const dd = (n.x - c.x) ** 2 + (n.y - c.y) ** 2; if (dd < bd) { bd = dd; site = sid; } }
  const hasOre = d.inv.some(v => itemR(v) > 0);
  if (hasOre) { const n = serviceNode(col); travelTo(c, n.x, n.y, 'deliver'); return; }
  if (site >= 0 && (d.authored || d.role === 'ex' || d.role === 'scout')) { const n = st.nodes[site]; travelTo(c, n.x, n.y, 'backfill', {site}); return; }
  const e = st.nodes[col.entrance]; travelTo(c, e.x, e.y, 'unload');
}
function rememberAuthoredTask(c) {
  const d=c.dr;
  if(d.authored&&!d.resume&&!['unload','deliver','backfill','rest','fetch'].includes(d.mode))
    d.resume={task:d.task,mode:d.mode,way:d.way.slice()};
}
function resumeAuthoredTask(c) {
  const d=c.dr;
  if(!d.authored||d.inv.length||!d.resume)return false;
  const r=d.resume;d.resume=null;
  if(r.task?.done)return false;
  setWay(c,r.way,r.mode,r.task);return true;
}
function reviewAuthoredTask(c) {
  const d=c.dr,col=colonyOf(c);if(!d.authored||!col||ENV.simTime<(d.reviewAfter||0))return;
  d.reviewAfter=ENV.simTime+.5;
  const returning=['deliver','unload','backfill','rest','flee'].includes(d.mode);
  const nest=serviceNode(col),reserve=Math.min(16,7+Math.hypot(c.x-nest.x,c.y-nest.y)*.055);
  // A finite spoil return can be interrupted by the need to recharge. Waiting
  // until it ends starves workers on long/blocked return routes beside a full
  // nest. Preserve their actual inventory and original interrupted work.
  if(d.mode!=='rest'&&d.mode!=='flee'&&c.energy<reserve&&col.store>1){rememberAuthoredTask(c);travelTo(c,nest.x,nest.y,'rest');return;}
  if(d.mode==='fetch'){
    const o=d.task?.who;
    if(!o||o.dead||!o.dr?.inv.length){d.way=[];d.mode='idle';if(d.inv.length)planUnload(c,col);return;}
    if(Math.hypot(o.x-c.x,o.y-c.y)<=9&&segmentOpen(c.x,c.y,o.x,o.y,0)){d.way=[];return;}
    const last=d.way[d.way.length-1];
    if(!last||Math.hypot(last[0]-o.x,last[1]-o.y)>3){travelTo(c,o.x,o.y,'fetch',{who:o});st.stats.fetchRetargets++;return;}
  }
  if(d.mode==='unload'&&d.inv.length&&col.spoil.some(id=>{const n=st.nodes[id];return n.authoredSpill&&!n.buried&&ENV.simTime>=(n.spillRetryAt||0)&&Math.hypot(n.x-c.x,n.y-c.y)<60;})){planUnload(c,col);return;}
  if(!returning&&d.inv.length>=d.cap*.9){rememberAuthoredTask(c);planUnload(c,col);return;}
  if(!returning&&d.inv.some(v=>itemR(v)>0)&&d.inv.length>=Math.max(2,Math.floor(d.cap*.65))){rememberAuthoredTask(c);planUnload(c,col);return;}
  // A discovered real resource supersedes an unproductive exploratory intent.
  // Otherwise a worker may keep trying to visit a floating point indefinitely.
  if(!returning&&d.task?.kind!=='seam'&&['ex','scout'].includes(d.role)&&col.targets.some(t=>t.kind==='seam'&&!t.done&&(!t.who||t.who===c||t.who.dead))){
    if(d.task?.who===c)d.task.who=null;d.way=[];d.mode='idle';decide(c);return;
  }
  if(d.mode==='dig'&&d.task?.kind==='seam'&&!invFull(c)){
    const s=c.s,x0=Math.floor(c.x)-s.ox-2,y0=Math.floor(c.y)-s.oy-2;
    for(let y=y0;y<y0+s.h+4;y++)for(let x=x0;x<x0+s.w+4;x++){
      if(!dryXY(x,y))continue;const i=ix(x,y);
      if(world[i]===ROCK&&isMineral(envSub[i])&&costOf(i)>=0&&segmentOpen(c.x,c.y,x,y,1)){d.way=[];return;}
    }
  }
  const w=d.way[0];if(!w)return;
  const key=w[0]+','+w[1],dist=Math.hypot(w[0]-c.x,w[1]-c.y);
  if(d.progressGoal!==key||dist<(d.progressBest??Infinity)-.75){d.progressGoal=key;d.progressBest=dist;d.progressAt=ENV.simTime;return;}
  if(ENV.simTime-(d.progressAt||0)<3)return;
  d.progressAt=ENV.simTime;d.localPath=null;d.localAfter=0;d.axisN=0;d.detourT=0;st.stats.reroutes++;
  if(d.task?.kind==='explore'||d.mode==='patrol'||d.mode==='scout'){
    if(d.task?.who===c)d.task.who=null;d.way=[];d.mode='idle';
  }
}
function rechargeAuthored(c,dt) {
  const d=c.dr,col=colonyOf(c);if(!d.authored||!col||col.store<=0||!(d.mode==='rest'||d.dormant||c.energy<7))return;
  const n=serviceNode(col),reach=col.gripReach||0;
  if(Math.abs(c.x-n.x)>c.s.ox+reach||Math.abs(c.y-n.y)>c.s.oy+reach||!segmentOpen(c.x,c.y,n.x,n.y,0))return;
  if(d.mode!=='rest'){rememberAuthoredTask(c);setWay(c,[],'rest');}
  const amount=Math.min(Math.max(0,36-c.energy),col.store,2.5*dt);
  if(amount>0){col.store-=amount;c.energy+=amount;st.stats.serviceEnergy+=amount;d.servicedTick=ENV.tick;}
  if(d.dormant&&c.energy>=8){d.dormant=false;st.stats.serviceRecoveries++;}
}
function planBuild(c, col) {
  const d = c.dr, era = st.era?.id;
  // 1) filament: extend conducting network from collectors / nest
  if (era === 'conductive' || R() < .4) {
    const reach = new Set();
    for (const cl of st.collectors) if (st.nodes[cl.node]?.col === col.id || cl.col === col.id) for (const k of conductingFrom(cl.node).keys()) reach.add(k);
    for (const k of conductingFrom(col.nest).keys()) reach.add(k);
    let best = null, bd = Infinity;
    for (const n of reach) for (const eid of st.nodes[n].edges) {
      const e = st.edges[eid]; if (e.built >= 1 || e.broken || e.claim && e.claim !== c && !e.claim.dead) continue;
      const nn = st.nodes[n]; const dd = (nn.x - c.x) ** 2 + (nn.y - c.y) ** 2 + (st.nodes[other(e, n)].col === col.id ? 0 : 400);
      if (dd < bd) { bd = dd; best = {e, from: n}; }
    }
    if (best) { best.e.claim = c; const a = st.nodes[best.from], b = st.nodes[other(best.e, best.from)]; travelTo(c, a.x, a.y, 'filament', {edge: best.e.id, from: best.from}); d.way.push([b.x, b.y, b.id]); return true; }
  }
  // 2) reinforce the weakest supported spot near colony architecture
  const ns = colonyNodes(col); let worst = null, ws = .75;
  for (let k = 0; k < 10 && ns.length; k++) { const n = ns[(R() * ns.length) | 0]; const sv = supportAt(n.x, n.y - 3); if (sv < ws) { ws = sv; worst = n; } }
  if (worst) { travelTo(c, worst.x, worst.y, 'reinforce', {node: worst.id}); return true; }
  if (era === 'architectural' && R() < .5) { // chamber expansion plan near the nest
    const nest = st.nodes[col.nest];
    if (col.targets.filter(t => t.kind === 'chamber' && !t.done).length < 2) addChamberTarget(col, nest.x + (R() < .5 ? -1 : 1) * (14 + R() * 16), nest.y + (R() - .3) * 10);
  }
  return false;
}
function addChamberTarget(col, x, y, w = 14 + (R() * 8 | 0), h = 6 + (R() * 3 | 0)) {
  x = Math.round(x); y = Math.round(y);
  if (!dryXY(x, y) || (worldDry && y < (st.surfY[clamp(x, 0, W - 1)] ?? 0) + 8)) return null;
  const t = {kind: 'chamber', x, y, w, h, done: false, col: col.id}; col.targets.push(t); return t;
}
function supportAt(x, y) { const cx = clamp((x / st.cs) | 0, 0, st.fw - 1), cy = clamp((y / st.cs) | 0, 0, st.fh - 1); return st.support[cx + cy * st.fw]; }

// ---------- per-mode work at arrival ----------
function workAt(c) {
  const d = c.dr, col = colonyOf(c);
  switch (d.mode) {
    case 'unload': return ejectSpoil(c, col);
    case 'backfill': return backfill(c, col);
    case 'deliver': {
      let res = 0; for (let k = 0; k < d.inv.length; k++) { const r = itemR(d.inv[k]); if (r) { res += r; d.inv[k] = encode(itemT(d.inv[k]), itemS(d.inv[k]), 0); } }
      if (res && col) { const e = res * .6 * DP.activation; col.store += e; st.energy.mineral += e; st.stats.oreDelivered += res; st.stats.deliveryTrips++; col.deliveredUnits=(col.deliveredUnits||0)+res;col.deliveryTrips=(col.deliveryTrips||0)+1; d.deliveries=(d.deliveries||0)+1; ENV.account('dry-mineral', -res, 'delivered-to-nest'); ring(c.x, c.y, .8, 'comm'); }
      if (d.inv.length && col) { if(d.authored)planUnload(c,col);else {const e = st.nodes[col.entrance]; setWay(c, [[e.x, e.y, col.entrance]], 'unload'); travelTo(c, e.x, e.y, 'unload');} return true; }
      return false;
    }
    case 'rest': {
      if (!col) return false;
      const want = d.authored&&d.servicedTick===ENV.tick?0:Math.min(36 - c.energy, col.store, 2.5 / 60 * 60 * (1 / Math.max(1, P.simHz)) * 60);
      if (want > 0) { col.store -= want; c.energy += want; }
      return c.energy < 30 && col.store > .1; // stay while recharging
    }
    case 'tend': return tend(c, col);
    case 'fetch': {
      const o = d.task?.who; if (!o || o.dead || !o.dr) return false;
      if (Math.hypot(o.x - c.x, o.y - c.y) > 9 || d.authored&&!segmentOpen(c.x,c.y,o.x,o.y,0)) { if (d.idleT < 200) { setWay(c, [[o.x, o.y, -1]], 'fetch', d.task); } return d.idleT < 200; }
      let n = 0; while (o.dr.inv.length && d.inv.length < d.cap && n < 3) { d.inv.push(o.dr.inv.pop()); n++; st.stats.transfers++; }
      if (n) return true;
      return false;
    }
    case 'reinforce': return reinforce(c, col);
    case 'filament': {
      const e = st.edges[d.task?.edge]; if (!e || e.broken) return false;
      return false;
    }
    case 'carve': return carve(c, col);
    case 'dig': {
      const t = d.task; if (t && t.kind === 'seam') return mineSeam(c, col, t);
      if (t && t.kind === 'explore' && col && R() < .18 && !col.spoil.includes(d.lay) && d.lay >= 0 && st.nodes[d.lay].edges.length <= 1) col.spoil.push(d.lay);
      if (t) t.done = t.kind !== 'chamber';
      return false;
    }
    case 'scout': return false;
    case 'flee': return st.seismic && st.seismic.stage !== 'settle';
  }
  return false;
}
function ejectSpoil(c, col) {
  const d = c.dr; if (!d.inv.length) return false;
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  // low-g ballistic ejection of real cells from the burrow mouth (vacuum: no wind)
  d.ej = (d.ej || 0) + 1; if (d.ej % 3) return true;
  const side = (d.ej / 3) % 2 ? 1 : -1;
  const cand = [[side > 0 ? x0 + s.w : x0 - 1, y0 - 1], [x0 + (s.w >> 1), y0 - 1], [side > 0 ? x0 + s.w : x0 - 1, y0]];
  for (const [x, y] of cand) {
    if (!dryXY(x, y) || world[ix(x, y)] !== EMPTY) continue;
    if(d.authored&&(envProt[ix(x,y)]||actorOverlap(x,y)))continue;
    const item = d.inv.pop();
    depositItem(ix(x, y), item, side * (.19 + .07 * R()) * DP.eject, -(.55 + .55 * R()) * Math.min(1.6, DP.eject));
    st.stats.ejected++;
    if (st.stats.ejected % 6 === 0) ring(x, y, .35, 'eject');
    return true;
  }
  // mouth choked: dig out to the surface first (the route endpoint is the surface)
  const up = tryStep(c, 0, -1); if (up === -1) { d.stuck++; return d.stuck < 30; }
  return true;
}
// An authored colony may discover that its return route needs excavation after
// a collapse, while its inventory is already full. The old route planner would
// repeatedly choose that blocked route forever. Make room by placing one carried
// grain beside the animal, only through an existing open corridor. This is a
// finite transfer, not destruction or a teleport to a remote spoil reservoir.
// Existing historical dry worlds retain their predecessor behavior.
function relieveAuthoredPayload(c) {
  const d=c.dr,col=colonyOf(c);
  if(!col?.authored||d.inv.length<d.cap||ENV.simTime<(d.reliefAt||0))return false;
  if(st.authoredReliefTick!==ENV.tick){st.authoredReliefTick=ENV.tick;st.authoredReliefProbes=0;}
  // Actors deferred by the shared budget retain eligibility for the next tick;
  // applying a cooldown here would synchronize and privilege the cast prefix.
  if(st.authoredReliefProbes>=64)return false;
  // Retain finite mineral cargo for the colony. Local clearance uses ordinary
  // carried spoil first; a full ore load must find a real return route.
  let payload=-1;for(let k=d.inv.length-1;k>=0;k--)if(!itemR(d.inv[k])){payload=k;break;}
  if(payload<0)return false;
  const s=c.s,x0=Math.floor(c.x)-s.ox,y0=Math.floor(c.y)-s.oy,x1=x0+s.w-1,y1=y0+s.h-1;
  const toward=Math.sign((d.way[0]?.[0]??c.x+c.facing)-c.x)||c.facing||1,region=envRegion[ix(Math.floor(c.x),Math.floor(c.y))];
  for(let k=0;k<24&&st.authoredReliefProbes<64;k++){
    st.authoredReliefProbes++;
    const side=k<12?-toward:toward,r=1+Math.floor(k%12/3),x=side>0?x1+r:x0-r,
      y=k%3===0?y0-1:k%3===1?Math.floor(c.y):y1+1;
    if(!inb(x,y))continue;const i=ix(x,y);
    if(envProt[i]||envRegion[i]!==region||world[i]!==EMPTY||actorOverlap(x,y))continue;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-c.x),Math.abs(y-c.y))));let clear=true;
    for(let j=1;j<=steps;j++){
      const xx=Math.floor(c.x+(x-c.x)*j/steps),yy=Math.floor(c.y+(y-c.y)*j/steps);
      if(xx>=x0&&xx<=x1&&yy>=y0&&yy<=y1)continue;
      if(!inb(xx,yy)){clear=false;break;}const q=ix(xx,yy);
      if(envProt[q]||envRegion[q]!==region||world[q]!==EMPTY){clear=false;break;}
    }
    if(!clear)continue;
    depositItem(i,d.inv.splice(payload,1)[0],side*.26*Math.min(1.6,DP.eject),-.24*Math.min(1.6,DP.eject));
    st.stats.ejected++;st.stats.authoredRelief++;d.reliefAt=ENV.simTime+.08;
    return true;
  }
  d.reliefAt=ENV.simTime+.12;return false;
}
function backfill(c, col) {
  const d = c.dr, site = d.task?.site; if (!d.inv.length) return false;
  const n = st.nodes[site]; if (!n) return false;
  if(d.authored&&n.authoredSpill)return fillAuthoredSpoil(c,col,n);
  // fill the dead-end branch tip: nearest empty cells around the site node that are not under this actor
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  for (let k = 0; k < 24; k++) {
    const x = Math.round(n.x + (R() - .5) * 8), y = Math.round(n.y + (R() - .5) * 6);
    if (x >= x0 - 1 && x <= x0 + s.w && y >= y0 - 1 && y <= y0 + s.h) continue;
    if (!dryXY(x, y) || world[ix(x, y)] !== EMPTY) continue;
    if(d.authored&&(envProt[ix(x,y)]||actorOverlap(x,y)))continue;
    depositItem(ix(x, y), d.inv.pop()); return true;
  }
  // site full: retire it as spoil storage (buried branch = archaeology)
  n.buried = true; col.spoil = col.spoil.filter(id => id !== site);
  for (const eid of n.edges) st.edges[eid].broken = true;
  return false;
}
function fillAuthoredSpoil(c,col,n) {
  const d=c.dr;if(ENV.simTime<(d.spillAfter||0))return true;
  d.spillAfter=ENV.simTime+.08;
  let payload=-1;for(let k=d.inv.length-1;k>=0;k--)if(!itemR(d.inv[k])){payload=k;break;}
  if(payload<0){planUnload(c,col);return 'go';}
  const s=c.s,x0=Math.floor(c.x)-s.ox,y0=Math.floor(c.y)-s.oy,x1=x0+s.w-1,y1=y0+s.h-1,
    side=Math.sign(n.pit[0]-c.x)||-1,region=envRegion[ix(Math.floor(c.x),Math.floor(c.y))];
  for(let r=1;r<=6;r++)for(let down=0;down<5;down++){
    const x=side<0?x0-r:x1+r,y=y1-2+down;
    if(!inb(x,y)||actorOverlap(x,y))continue;const i=ix(x,y);
    if(world[i]!==EMPTY||envProt[i]||envRegion[i]!==region)continue;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-c.x),Math.abs(y-c.y))));let clear=true;
    for(let k=1;k<=steps;k++){
      const xx=Math.floor(c.x+(x-c.x)*k/steps),yy=Math.floor(c.y+(y-c.y)*k/steps);
      if(xx>=x0&&xx<=x1&&yy>=y0&&yy<=y1)continue;
      if(!inb(xx,yy)){clear=false;break;}const q=ix(xx,yy);
      if(world[q]!==EMPTY||envProt[q]||envRegion[q]!==region){clear=false;break;}
    }
    if(!clear)continue;
    depositItem(i,d.inv.splice(payload,1)[0],side*.10,.04);st.stats.localSpoilDeposits++;d.spillBlocked=0;n.spillFailures=0;n.spillRetryAt=0;
    return d.inv.length>0;
  }
  // A temporarily obstructed arm path is not proof that the actual pit is
  // full. Keep the authored dock in the colony graph, but back off with a
  // bounded cooldown. Settling or another worker may make it usable again;
  // every retry must still find an actual empty, reachable native cell.
  d.spillBlocked=(d.spillBlocked||0)+1;
  if(d.spillBlocked<24)return true;
  n.spillFailures=(n.spillFailures||0)+1;n.spillRetryAt=ENV.simTime+Math.min(30,2*n.spillFailures);
  st.stats.spoilRetries++;d.spillBlocked=0;return false;
}
function tend(c, col) {
  if (!col) return false;
  const dt = 1 / Math.max(1, P.simHz), nest = serviceNode(col);
  if (col.store > 6 && col.bank < 10) { const e = Math.min(col.store - 6, .6 * dt); col.store -= e; col.charge += e; st.energy.build += 0; }
  if (col.charge >= 10) { col.charge -= 10; col.bank++; st.energy.growth += 10; ring(nest.x, nest.y, .4, 'comm'); }
  // wake dormant members resting near the nest
  for (const o of crActors) if (o.dr && o.dr.col === col.id && o.dr.dormant && col.store > 4 && Math.hypot(o.x - nest.x, o.y - nest.y) < 14 && (!col.authored||segmentOpen(c.x,c.y,o.x,o.y,0))) { const e = Math.min(4, col.store - 2); col.store -= e; o.energy += e;if(col.authored)st.stats.nurseEnergy+=e; }
  // dry lumen growth in the nest cavity (energy -> biomass, roots bind nearby walls)
  if (col.store > 24 && R() < .02 * DP.activation) growLumen(col, nest);
  return c.dr.idleT < 600;
}
function growLumen(col, n) {
  for (let k = 0; k < 10; k++) {
    const x = Math.round(n.x + (R() - .5) * 18), y = Math.round(n.y + (R() - .5) * 8);
    if (!dryXY(x, y) || world[ix(x, y)] !== EMPTY || col.authored&&envProt[ix(x,y)]) continue;
    let wall = -1; for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { if (inb(x + dx, y + dy) && world[ix(x + dx, y + dy)] === ROCK && SLUMP[envSub[ix(x + dx, y + dy)]] && (!col.authored||!envProt[ix(x+dx,y+dy)])) wall = ix(x + dx, y + dy); }
    if (wall < 0) continue;
    if (actorOverlap(x, y)) continue;
    writeCell(ix(x, y), ROCK, SUB.lumen); col.store -= 1.5; st.energy.growth += 1.5; st.stats.lumen++; ENV.account('biomass', 1, 'dry-lumen');
    envSub[wall] = SUB.rooted; // roots bind the supporting wall (explicit rule: one wall cell per growth)
    return true;
  }
  return false;
}
function actorOverlap(x, y) {
  for (const c of crActors) { if (c.dead) continue; const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy; if (x >= x0 && x < x0 + s.w && y >= y0 && y < y0 + s.h) return true; }
  return false;
}
function reinforce(c, col) {
  const d = c.dr; d.rf = (d.rf || 0) + 1; if (d.rf % 8) return d.rf < 400;
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  // press ceiling and wall cells around the footprint: regolith -> compacted -> reinforced
  for (let k = 0; k < 14; k++) {
    const x = x0 - 3 + ((R() * (s.w + 6)) | 0), y = y0 - 3 + ((R() * 4) | 0);
    if (!dryXY(x, y)) continue; const i = ix(x, y); if (world[i] !== ROCK || envProt[i]) continue;
    const sb = envSub[i]; if (!(sb === SUB.coh || sb === SUB.settled || sb === SUB.compact || sb === SUB.rooted)) continue;
    if (!(inb(x, y + 1) && world[ix(x, y + 1)] === EMPTY) && !(inb(x - 1, y) && world[ix(x - 1, y)] === EMPTY) && !(inb(x + 1, y) && world[ix(x + 1, y)] === EMPTY)) continue;
    const up = sb === SUB.compact || sb === SUB.rooted ? SUB.reinforced : SUB.compact;
    const cost = up === SUB.reinforced ? .5 : .2;
    if (c.energy < 4) return false;
    envSub[i] = up; energyUse(c, cost * DP.compaction, 'build'); st.stats.reinforced++;
    return true;
  }
  // pillar in a wide unsupported chamber, from carried spoil
  if (d.inv.length >= 6 && supportAt(c.x, c.y - 3) < .45) buildPillar(c, x0 + s.w + 1);
  return d.rf < 160;
}
function buildPillar(c, px) {
  const d = c.dr; let y = Math.floor(c.y) + c.s.bottom; let n = 0;
  if (!dryXY(px, y)) return;
  // stack from the floor upward until the ceiling is met
  while (y > 0 && d.inv.length && n < 20) {
    if (!dryXY(px, y)) break; const i = ix(px, y); const t = world[i];if(d.authored&&envProt[i])break;
    if (t === EMPTY) { if (actorOverlap(px, y)) break; depositItem(i, d.inv.pop()); world[i] = ROCK; envSub[i] = SUB.reinforced; vx[i] = vy[i] = 0; n++; }
    else if (t === ROCK && n) break;
    y--;
  }
  if (n) { st.stats.pillars++; ring(px, y, .6, 'build'); }
}
function carve(c, col) {
  const d = c.dr, t = d.task; if (!t) return false;
  // sweep the planned room rectangle: next remaining solid cell nearest to the actor
  let best = -1, bd = Infinity;
  for (let k = 0; k < 40; k++) {
    const x = t.x - (t.w >> 1) + ((R() * t.w) | 0), y = t.y - (t.h >> 1) + ((R() * t.h) | 0);
    if (!dryXY(x, y)) continue; const i = ix(x, y); if (world[i] === EMPTY) continue; const k2 = costOf(i); if (k2 < 0 || k2 > d.maxCost) continue;
    const dd = (x - c.x) ** 2 + (y - c.y) ** 2; if (dd < bd) { bd = dd; best = i; }
  }
  if (best < 0) {
    t.done = true;
    const id = nearestNode(t.x, t.y, 4) >= 0 ? nearestNode(t.x, t.y, 4) : addNode(t.x, t.y, 'chamber', col.id);
    if (id >= 0) { st.nodes[id].kind = 'chamber'; col.chambers.push(id); const nn = nearestNode(t.x, t.y, 14, n => n.id !== id); if (nn >= 0 && segmentOpen(t.x, t.y, st.nodes[nn].x, st.nodes[nn].y, 2)) link(id, nn); }
    return false;
  }
  if (invFull(c)) return false;
  d.way = [[best % W, (best / W) | 0, -1]];
  return 'go';
}
function mineSeam(c, col, t) {
  const d = c.dr; // excavate adjacent seam cells into the payload (finite resource units travel with the item)
  if(d.authored && (invFull(c)||d.inv.some(v=>itemR(v)>0)&&d.inv.length>=Math.max(2,Math.floor(d.cap*.65)))){
    rememberAuthoredTask(c);planUnload(c,col);return 'go';
  }
  const s = c.s, x0 = Math.floor(c.x) - s.ox - 2, y0 = Math.floor(c.y) - s.oy - 2;
  let found = 0;
  for (let y = y0; y < y0 + s.h + 4 && !invFull(c) && (!d.authored||found<2); y++) for (let x = x0; x < x0 + s.w + 4 && !invFull(c); x++) {
    if (!dryXY(x, y)) continue; const i = ix(x, y); if (world[i] !== ROCK || !isMineral(envSub[i])) continue;
    if(d.authored){
      const cost=costOf(i);if(cost<0||cost>d.maxCost*Math.max(1,DP.hardness))continue;
      if(d.work<cost){d.work+=d.power*DP.digRate*.055;return true;}
      d.work-=cost;energyUse(c,.012*cost,'dig');
    }
    d.inv.push(excavateCell(i)); found++; if (found >= 2) break;
  }
  if (found) return true;
  // seam beyond reach: step toward any remaining seam cell near the target
  for (let k = 0; k < 30; k++) {
    const x = Math.round(t.x + (R() - .5) * 16), y = Math.round(t.y + (R() - .5) * 10);
    if (dryXY(x, y) && world[ix(x, y)] === ROCK && isMineral(envSub[ix(x, y)]) && (!d.authored||costOf(ix(x,y))>=0)) { d.way = [[x, y, -1]]; return 'go'; }
  }
  t.done = true; return false;
}

// ---------- per-actor tick ----------
function dryTick(c) {
  const d = c.dr, dt = 1 / Math.max(1, P.simHz);
  // energy: undo the legacy flat drain, apply dry metabolism (temperature stress by depth)
  c.energy += P.crDrain * dt;
  const T = tempAt(c.x, c.y), [lo, hi] = d.temp, stress = 1 + 3 * Math.max(0, lo - T, T - hi);
  const era = st.era; const act = d.dormant ? .04 : (era?.id === 'dormancy' ? .45 : 1);
  energyUse(c, .09 * stress * act * dt, 'metabolism');
  rechargeAuthored(c,dt);
  if (!d.dormant && c.energy < 2.2) { d.dormant = true; d.mode = 'dormant'; ring(c.x, c.y, .25, 'comm'); }
  if (d.dormant) { if (c.energy >= 8) { d.dormant = false; d.mode = 'idle'; } else { c.vx = c.vy = 0; return; } }
  reviewAuthoredTask(c);
  if (era?.id === 'dormancy' && d.role !== 'nurse' && c.energy < 20 && d.mode !== 'rest' && R() < .01) { const col = colonyOf(c); if (col) { const n = st.nodes[col.nest]; travelTo(c, n.x, n.y, 'rest'); } }
  // self-rescue: material (e.g. collapse rubble) inside the footprint is dug out, never teleported through
  const s = c.s, x0 = Math.floor(c.x) - s.ox, y0 = Math.floor(c.y) - s.oy;
  let buried = 0;
  for (let y = y0; y < y0 + s.h; y++) for (let x = x0; x < x0 + s.w; x++) if (inb(x, y) && isSolid(world[ix(x, y)])) buried++;
  if (buried) {
    if(d.authored){st.stats.bodyIntrusionTicks++;st.stats.bodyIntrusionCells+=buried;}
    d.rescue = true;
    if(d.authored&&d.inv.length>=d.cap)relieveAuthoredPayload(c);
    const soft = d.cap + s.area;
    d.work += d.power * DP.digRate * .07;
    rescueScan: for (let y = y0; y < y0 + s.h && d.work > 0; y++) for (let x = x0; x < x0 + s.w && d.work > 0; x++) {
      if (!inb(x, y)) continue; const i = ix(x, y); if (!isSolid(world[i])) continue; const k = costOf(i);
      if (k < 0 || d.inv.length >= soft) {
        // hard material or full: bounded local repair (nearest free pose within 3 cells)
        const p = d.authored ? null : findPose(s, c.x, c.y, 3); if (p) { c.x = p[0]; c.y = p[1]; st.stats.rescues++; d.rescue = false; d.rescueCount = 0; d.work = 0; return; }
        if(d.authored&&!d.blockedRescue){st.stats.blockedRescues++;d.blockedRescue=true;}
        d.work = 0; break rescueScan;
      }
      // Retain accumulated work until the next tick can afford this grain.
      if (d.work < k) break rescueScan;
      d.work -= k; d.inv.push(excavateCell(i));if(d.authored)energyUse(c,.012*k,'dig');
    }
    if (d.work < 0) d.work = 0;
    if (!d.rescueCount) st.stats.rescues++; d.rescueCount = (d.rescueCount || 0) + 1;
    return;
  }
  if (d.rescue) { d.rescue = false; d.rescueCount = 0;d.blockedRescue=false; }
  // low-g fall when nothing is gripped
  if (!contact(c)) {
    d.fall = Math.min(1.2, d.fall + .025);
    if (d.fall >= .5 && faceCost(c, 0, 1) === 0) { c.y += 1; d.fall -= .5; layNode(c); }
    else if (faceCost(c, 0, 1) !== 0) d.fall = 0;
    c.vy = 1; return;
  }
  d.fall = 0;
  if (!d.way.length) {
    if (d.mode !== 'idle' && d.mode !== 'wander') {
      const r = workAt(c);
      if (r === 'go') { /* work produced a new short waypoint */ }
      else if (r) { d.idleT++; return; }
      else d.mode = 'idle';
    }
    if (!d.way.length) { if(!resumeAuthoredTask(c))decide(c); if (!d.way.length) { d.idleT++; return; } }
  }
  // advance along waypoints at species speed; digging is rate-limited by power
  d.prog += s.speed * P.crSpeed * (era?.speed || 1) * 2.2;
  let moves = 0;
  while (d.way.length && moves < 2) {
    const [wx, wy] = d.way[0];
    if (d.prog < 1 && moves === 0) { const r = faceProbe(c, wx, wy); if (r) break; }
    const r = advance(c, wx, wy);
    if (r === 2) { const w = d.way.shift(); if (w[2] >= 0) d.lay = w[2]; continue; }
    if (r === 1) { d.prog -= 1; moves++; energyUse(c, .004, 'metabolism'); if (d.prog < 1) break; continue; }
    if (r === -2) { // payload full mid-dig: unload first, then resume the task
      const col = colonyOf(c), task = d.task, mode = d.mode, way = d.way.slice();
      if(d.authored)rememberAuthoredTask(c);
      if(d.authored)relieveAuthoredPayload(c);
      if (col) { planUnload(c, col); if(!d.authored)d.resume = {task, mode, way}; }
      break;
    }
    if (r === -1 && d.stuck > 40) { st.stats.reroutes++; if (d.task) d.task.done = d.task.kind === 'explore' ? true : d.task.done; if (d.task && d.task.kind !== 'explore') d.task.who = null; d.way.length = 0; d.mode = 'idle'; d.stuck = 0; }
    break;
  }
  if (d.prog > 2) d.prog = 2;
  if (!d.way.length && d.resume && !d.inv.length) { const r = d.resume; d.resume = null; if (r.task && !r.task.done) setWay(c, r.way, r.mode, r.task); }
  if (st.seismic?.stage === 'preview' && d.mode !== 'flee' && st.seismic.refuge != null && inBox(c.x, c.y, st.seismic.box, 4)) { const rf = st.nodes[st.seismic.refuge]; travelTo(c, rf.x, rf.y, 'flee'); }
  // scouts sense veins nearby (bounded sampling) and signal the colony
  if (d.role === 'scout' || (d.role === 'ex' && R() < .2)) senseSeams(c);
  c.vx = c.x - d.last[0]; c.vy = c.y - d.last[1]; d.last[0] = c.x; d.last[1] = c.y;
}
function faceProbe(c, wx, wy) { // returns true when the next step needs digging (digging happens even without movement budget)
  const dx = wx - c.x, dy = wy - c.y; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return false;
  const d = c.dr; const sx = (d.axis === 0 && Math.abs(dx) >= 1) || Math.abs(dy) < 1 ? Math.sign(dx) : 0, sy = sx ? 0 : Math.sign(dy);
  return faceCost(c, sx, sy) === 0;
}
function senseSeams(c) {
  const col = colonyOf(c); if (!col) return;
  for (let k = 0; k < 6; k++) {
    const a = R() * TAU, r = 4 + R() * 18, x = Math.round(c.x + Math.cos(a) * r), y = Math.round(c.y + Math.sin(a) * r);
    if (!dryXY(x, y)) continue; const i = ix(x, y);
    if (world[i] !== ROCK || !isMineral(envSub[i])) continue;
    if (envSub[i] === SUB.hidden && r < 10) { revealVein(x, y, 3); }
    if (col.targets.some(t => t.kind === 'seam' && !t.done && Math.abs(t.x - x) + Math.abs(t.y - y) < 14)) return;
    if (col.targets.filter(t => !t.done).length > 10) return;
    col.targets.push({kind: 'seam', x, y, done: false, col: col.id, found: ENV.tick});
    st.stats.seamsFound++; ring(c.x, c.y, 1, 'comm');
    return;
  }
}
function revealVein(x, y, r) {
  for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (dryXY(xx, yy)) { const i = ix(xx, yy); if (world[i] === ROCK && envSub[i] === SUB.hidden) envSub[i] = SUB.seam; }
}

// ---------- core rebinds (legacy behaviour outside adopted regions) ----------
const AQUATIC = k => k === 'swimmer' || k === 'drifter';
const baseSteer = crSteer;
crSteer = function (c, currentsActive) {
  if (!adoptedCount) return baseSteer(c, currentsActive);
  const i = ix(clamp(c.x | 0, 0, W - 1), clamp(c.y | 0, 0, H - 1));
  if (!regionFlag[envRegion[i]]) { if (c.dr) { st.energy.dissipated += 0; delete c.dr; st.tracked.delete(c); } return baseSteer(c, currentsActive); }
  if (AQUATIC(c.s.kind)) { if (!c.fade) { c.fade = crFadeSec; c.eraRetired = true; } c.dx = c.dy = 0; return; } // dry policy: no swimmers in vacuum
  if (c.s.kind === 'crawler') return baseSteer(c, currentsActive);
  if (!c.dr) { initActor(c); st.energy.imported += Math.max(0, c.energy); }
  c.dx = c.dy = 0;
};
const baseMove = crMove;
crMove = function (c) {
  if (!c.dr) return baseMove(c);
  dryTick(c);
};
const baseExc = crExcavate;
crExcavate = function (c) { if (c.dr) return; return baseExc(c); };
const baseShoal = crShoalSweep;
crShoalSweep = function (c) { if (c.dr) return; return baseShoal(c); };
const baseTouch = crTouch;
crTouch = function (c, i) { if (c.dr) return; return baseTouch(c, i); };
const baseSpawn = crSpawn;
crSpawn = function () { if (worldDry) return; return baseSpawn(); }; // dry recruitment comes from nests (see recruit)
const baseFinish = crEraFinishTick;
crEraFinishTick = function () { if (worldDry && crEra && crEra.announce) crEra.announce = false; return baseFinish(); };
const baseReadout = crEraReadout;
crEraReadout = function () { if (worldDry && st.era) { const left = Math.max(0, Math.ceil(st.era.dur - st.era.t)); return st.era.label + ' · ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); } return baseReadout(); };
const baseDrink = crDrinkTick;
crDrinkTick = function (dt) { if (worldDry) return; return baseDrink(dt); }; // dry actors never drink; chamber actors carry c.dr and drinkPerSec 0

// ---------- recruitment from nests ----------
function recruit(col) {
  if (!P.crOn || !DP.life) return false;
  const cap = Math.round(5 * DP.population) + 1;
  if (col.members >= cap || col.bank < 1 || col.store < 12 || crActors.length >= P.crCap) return false;
  const roleN = {ex: 0, haul: 0, build: 0, scout: 0, nurse: 0};
  for (const o of crActors) if (o.dr && o.dr.col === col.id && !o.dead) roleN[o.dr.role]++;
  const w = st.era?.roles || {ex: 3, haul: 2, build: 1.5, scout: 1, nurse: .6};
  let best = null, bw = 0;
  for (const t of crTypes) {
    const p = PROF[t.id]; if (!p) continue;
    const n = crActors.filter(o => o.s === t && !o.dead).length; if (n >= t.maxCount) continue;
    const ww = (w[p.role] || .5) / (1 + roleN[p.role]) * (t.drySpawnWeight || t.spawnWeight || 1) * (R() + .3);
    if (ww > bw) { bw = ww; best = t; }
  }
  if (!best) return false;
  const nest = st.nodes[col.nest];
  const pose = findPose(best, nest.x, nest.y, 5); if (!pose) return false;
  const e = 12; col.store -= e; col.bank--;
  makeActor(best, pose[0], pose[1], e, col.id);
  st.stats.recruited++; col.lastRecruit = ENV.tick; ring(pose[0], pose[1], .6, 'comm');
  return true;
}

// ---------- per-tick systems ----------
ENV.on('postStep', dt => {
  if (!adoptedCount) return;
  st.tick++;
  if (st.cellRes.length !== N) return;
  trackActors();
  eraTick(dt);
  supportSweep();
  slumpTick();
  consolidateSweep();
  edgeSweep();
  energyTick(dt);
  colonyTick(dt);
  seismicTick(dt);
  for (const r of st.rings) r.t += dt;
  st.rings = st.rings.filter(r => r.t < 2.4);
  drainLimbo();
}, 10);
function trackActors() {
  const stamp = st.tick;
  for (const col of st.colonies) col.members = 0;
  for (const c of crActors) { if (!c.dr) continue; c.dr.seen = stamp; if (!c.dead && !c.fade && st.colonies[c.dr.col]) st.colonies[c.dr.col].members++; }
  for (const c of st.tracked) {
    if (c.dr && c.dr.seen === stamp && !c.dead) continue;
    // removed (death, era retirement, cap truncation): spill its payload where it was, energy dissipates
    const inv = c.dr ? c.dr.inv : []; st.tracked.delete(c); st.stats.deaths++;
    st.energy.dissipated += Math.max(0, c.energy); c.energy = 0;
    spill(c.x, c.y, inv,!!c.dr?.authored); if (c.dr) c.dr.inv = [];
  }
}
function spill(x, y, inv,authored=false) {
  while (inv.length) {
    let placed = false;
    for (let r = 0; r <= 6 && !placed; r++) for (let k = 0; k < 8 && !placed; k++) {
      const xx = Math.round(x + (R() - .5) * 2 * r), yy = Math.round(y + (R() - .5) * 2 * r);
      if (dryXY(xx, yy) && world[ix(xx, yy)] === EMPTY&&(!authored||!envProt[ix(xx,yy)]&&!actorOverlap(xx,yy))) { depositItem(ix(xx, yy), inv.pop()); placed = true; }
    }
    if (!placed) { st.limbo.push(...inv.splice(0)); }
  }
}
function drainLimbo() {
  if (!st.limbo.length || st.tick % 7) return;
  const col = st.colonies[0]; if (!col) return;
  const e = st.nodes[col.entrance];
  const x = Math.round(e.x + (R() - .5) * 6), y = Math.round(e.y - 2 - R() * 3);
  if (dryXY(x, y) && world[ix(x, y)] === EMPTY&&(!col.authored||!envProt[ix(x,y)]&&!actorOverlap(x,y))) depositItem(ix(x, y), st.limbo.pop());
}
// coarse support: span of the open row under a cohesive ceiling vs. cohesion x roof thickness
function ceilingStability(x, y) { // (x,y) = cohesive ceiling cell with open cell beneath
  const i = ix(x, y), sub = envSub[i];
  if (!SLUMP[sub]) return 9;
  let L = 1;
  for (let k = 1; k < 48; k++) { if (!inb(x - k, y + 1) || world[ix(x - k, y + 1)] !== EMPTY) break; L++; }
  for (let k = 1; k < 48; k++) { if (!inb(x + k, y + 1) || world[ix(x + k, y + 1)] !== EMPTY) break; L++; }
  let T = 0, coh = 0;
  for (let k = 0; k < 10; k++) { if (!inb(x, y - k)) break; const j = ix(x, y - k); if (world[j] !== ROCK) break; T++; coh += COH[envSub[j]] || 2; }
  const c0 = COH[sub] * DP.compaction;
  const ext = worldDry && y - (st.surfY[x] ?? 0) < 0 ? .5 : 1;
  return ext * (c0 * 1.3 + (coh / Math.max(1, T)) * .55 * T) * 3.2 * DP.support / L;
}
function supportSweep() {
  const {fw, fh, cs} = st, total = fw * fh, per = Math.max(20, Math.ceil(total / 45));
  for (let n = 0; n < per; n++) {
    const k = st.csweep = (st.csweep + 1) % total;
    const cx = k % fw, cy = (k / fw) | 0, x0 = cx * cs, y0 = cy * cs;
    let minS = 2, costSum = 0, solid = 0, any = false;
    for (let y = y0; y < Math.min(H, y0 + cs); y++) for (let x = x0; x < Math.min(W, x0 + cs); x++) {
      const i = ix(x, y); if (!regionFlag[envRegion[i]]) continue; any = true;
      const t = world[i];
      if (t !== EMPTY) { const c = costOf(i); costSum += c < 0 ? 12 : c; solid++; }
      if (t === ROCK && y + 1 < H && world[i + W] === EMPTY && SLUMP[envSub[i]] && !envProt[i]) { const sv = ceilingStability(x, y); if (sv < minS) minS = sv; }
    }
    if (!any) continue;
    st.costG[k] = solid ? costSum / solid : 0;
    st.support[k] = clamp(minS / 2, 0, 1);
    if (minS < 1 && !st.slumpSet?.has(k)) (st.slumpSet ??= new Set()).add(k);
  }
}
function slumpTick() {
  if (!st.slumpSet?.size) return;
  const budget = st.seismic?.stage === 'transform' ? 0 : 2; // ordinary gradual slumping; seismic has its own budget
  let used = 0;
  for (const k of st.slumpSet) {
    if (used >= budget) break;
    if (R() > .25) continue;
    const cx = k % st.fw, cy = (k / st.fw) | 0, x0 = cx * st.cs, y0 = cy * st.cs;
    let did = false;
    for (let y = y0; y < Math.min(H, y0 + st.cs) && !did; y++) for (let x = x0; x < Math.min(W, x0 + st.cs) && !did; x++) {
      const i = ix(x, y); if (world[i] !== ROCK || !SLUMP[envSub[i]] || envProt[i] || !dryAt(i)) continue;
      if (y + 1 >= H || world[i + W] !== EMPTY) continue;
      if (ceilingStability(x, y) >= 1) continue;
      loosen(i); did = true; used++;
    }
    if (!did) st.slumpSet.delete(k);
  }
}
function loosen(i) {
  const s = envSub[i];
  world[i] = LT[s] || SOIL; envSub[i] = LS[s] || SUB.loose; vx[i] = (R() - .5) * .1; vy[i] = .05; st.stats.slumped++;
  if (st.stats.slumped % 5 === 0) ring(i % W, (i / W) | 0, .9, 'collapse');
}
// spoil consolidation (loose regolith at rest -> settled cohesive). Loose dust stays loose (angle of repose).
function consolidateSweep() {
  const rows = Math.max(2, Math.ceil(H / 40));
  for (let n = 0; n < rows; n++) {
    const y = st.rowSweep = (st.rowSweep + 1) % H; if (y >= H - 1) continue;
    for (let x = 1; x < W - 1; x++) {
      const i = ix(x, y), t = world[i];
      if (t === SEED && dryAt(i)) { drySeed(i, x, y); continue; }
      if (t !== SOIL && t !== SAND) { if (st.rest[i]) st.rest[i] = 0; continue; }
      if (!dryAt(i)) continue;
      // open-boundary dust ledger: grains thrown out of the top of the world are lost to space
      if (DP.openBoundary && y === 0 && vy[i] < -.2) { writeCell(i, EMPTY, 0); ENV.account('dry-dust', -1, 'escaped-open-boundary'); st.stats.escaped++; continue; }
      const sub = envSub[i]; if (sub === SUB.dust || sub === SUB.grit) continue;
      const b = i + W;
      const stable = isSolid(world[b]) && isSolid(world[b - 1]) && isSolid(world[b + 1]) && Math.abs(vy[i]) < .08 && Math.abs(vx[i]) < .08;
      if (!stable) { st.rest[i] = 0; continue; }
      if (++st.rest[i] >= Math.max(2, Math.round(5 / DP.compaction))) {
        world[i] = ROCK; envSub[i] = sub === SUB.rubble ? SUB.basalt === sub ? sub : SUB.settled : SUB.settled; st.rest[i] = 0; st.stats.consolidated++;
      }
    }
  }
}
function drySeed(i, x, y) { // dry seeds compile from resource access, never from wetness
  let access = 0;
  for (let k = 0; k < 8; k++) { const xx = x + ((R() * 9) | 0) - 4, yy = y + ((R() * 9) | 0) - 4; if (inb(xx, yy) && world[ix(xx, yy)] === ROCK && isMineral(envSub[ix(xx, yy)]) && st.cellRes[ix(xx, yy)] > 0) { access = ix(xx, yy); break; } }
  const col = nearestColony(x, y); const nest = col ? st.nodes[col.nest] : null;
  if (!access && !(nest && Math.hypot(nest.x - x, nest.y - y) < 16 && col.store > 15)) return;
  if (access) { st.cellRes[access]--; ENV.account('dry-mineral', -1, 'seed-compile'); } else { col.store -= 1.5; st.energy.growth += 1.5; }
  world[i] = ROCK; envSub[i] = SUB.lumen; vx[i] = vy[i] = 0; ENV.account('biomass', 1, 'dry-seed-compile'); st.stats.lumen++;
}
function edgeSweep() {
  const n = st.edges.length; if (!n) return;
  for (let k = 0; k < 6; k++) {
    const e = st.edges[st.edgeSweep = (st.edgeSweep + 1) % n]; const a = st.nodes[e.a], b = st.nodes[e.b];
    const wasBroken = e.broken; e.broken = !segmentOpen(a.x, a.y, b.x, b.y, Math.ceil(e.len * .3));
    if (e.broken && !wasBroken && e.built >= 1) ring((a.x + b.x) / 2, (a.y + b.y) / 2, .7, 'collapse');
  }
  for (let k = 0; k < 4 && st.nodes.length; k++) {
    const nd = st.nodes[(R() * st.nodes.length) | 0]; if (nd.kind === 'collector') continue;
    let solid = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = Math.floor(nd.x) + dx, y = Math.floor(nd.y) + dy; if (!inb(x, y) || isSolid(world[ix(x, y)])) solid++; }
    if (!nd.spoilSite) nd.buried = solid >= 7;
  }
}
// energy: collectors -> buffer -> routed pulses along conducting edges -> nest stores
function energyTick(dt) {
  const day = daylight();
  for (const cl of st.collectors) {
    const prod = Math.min(cl.cap - cl.buf, cl.rate * day * DP.resource * DP.activation * dt);
    if (prod > 0) { cl.buf += prod; st.energy.collector += prod; }
  }
  if (st.tick % 20 === 0) for (const cl of st.collectors) {
    if (cl.buf < 2) continue;
    const reach = conductingFrom(cl.node); let target = null, low = Infinity;
    for (const col of st.colonies) if (reach.has(col.nest) && col.store < low) { low = col.store; target = col; }
    if (!target) { cl.isolated = true; continue; }
    cl.isolated = false;
    const path = []; let k = target.nest; while (k >= 0) { path.push(k); k = reach.get(k); } path.reverse();
    const amt = Math.min(cl.buf, 5); cl.buf -= amt;
    st.pulses.push({path, seg: 0, t: 0, amt, col: target.id});
    for (let j = 0; j + 1 < path.length; j++) { const e = edgeBetween(path[j], path[j + 1]); if (e) e.flow = Math.min(1, e.flow + .5); }
  }
  for (const e of st.edges) if (e.flow > 0) e.flow = Math.max(0, e.flow - dt * .25);
  const sp = 22 * dt; // cells per tick along filaments
  st.pulses = st.pulses.filter(p => {
    let move = sp;
    while (move > 0 && p.seg + 1 < p.path.length) {
      const a = st.nodes[p.path[p.seg]], b = st.nodes[p.path[p.seg + 1]], e = edgeBetween(p.path[p.seg], p.path[p.seg + 1]);
      if (!e || e.broken || e.built < 1) { st.energy.dissipated += p.amt; ring(a.x, a.y, .5, 'spark'); return false; }
      const len = Math.max(.5, Math.hypot(b.x - a.x, b.y - a.y)), rem = (1 - p.t) * len;
      if (move >= rem) { move -= rem; p.seg++; p.t = 0; } else { p.t += move / len; move = 0; }
    }
    if (p.seg + 1 >= p.path.length) { const col = st.colonies[p.col]; col.store += p.amt; const n = st.nodes[col.nest]; if (st.tick % 3 === 0) ring(n.x, n.y, .3, 'pulse'); return false; }
    return true;
  });
}
function edgeBetween(a, b) { for (const eid of st.nodes[a].edges) { const e = st.edges[eid]; if (e.a === b || e.b === b) return e; } return null; }
function colonyTick(dt) {
  for (const col of st.colonies) {
    // filament building by constructors near their claimed edge
    const wasDormant = col.dormant;
    col.dormant = col.store < 2 && col.members > 0 && crActors.every(o => !o.dr || o.dr.col !== col.id || o.dr.dormant);
    if (wasDormant && !col.dormant) { toast(col.name + ' wakes: energy restored.'); const n = st.nodes[col.nest]; ring(n.x, n.y, 1.4, 'comm'); }
    if (st.tick % 45 === col.id * 7 % 45 && R() < .5 + .5 * DP.population) recruit(col);
  }
  for (const c of crActors) {
    if (!c.dr || c.dr.mode !== 'filament' || c.dr.dormant) continue;
    const e = st.edges[c.dr.task?.edge]; if (!e) continue;
    const a = st.nodes[e.a], b = st.nodes[e.b];
    const dist = segDist(c.x, c.y, a.x, a.y, b.x, b.y);
    if (dist < 4 && e.built < 1 && c.energy > 3) {
      const inc = Math.min(1 - e.built, dt * 2.2 / Math.max(2, e.len) * 6); e.built += inc; energyUse(c, inc * .8, 'build');
      if (e.built >= 1) { e.built = 1; e.claim = null; liningFor(e); st.stats.filamentBuilt++; ring((a.x + b.x) / 2, (a.y + b.y) / 2, .5, 'build'); }
    }
  }
}
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; const t = clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function liningFor(e) { // conductive lining: floor/wall cells along the edge change substance (no mass change)
  const a = st.nodes[e.a], b = st.nodes[e.b], n = Math.ceil(e.len);
  for (let k = 0; k <= n; k += 2) {
    const x = Math.round(a.x + (b.x - a.x) * k / n), y0 = Math.round(a.y + (b.y - a.y) * k / n);
    for (let y = y0; y < y0 + 6 && y < H; y++) { const i = ix(x, y); if (world[i] === ROCK) { if (dryAt(i) && !envProt[i] && SLUMP[envSub[i]]) envSub[i] = SUB.filament; break; } }
  }
}

// ---------- eras (scene-specific dry succession; independent of legacy eraWipeFraction) ----------
const ERAS = [
  {id: 'excavation', label: 'Excavation era', dur: 70, dig: 1.25, speed: 1, roles: {ex: 4, scout: 2, haul: 2, build: 1, nurse: .6}, note: 'Excavation era: scouts and diggers extend routes toward veins.'},
  {id: 'architectural', label: 'Architectural era', dur: 60, dig: 1, speed: 1, roles: {ex: 1.5, haul: 3, build: 4, scout: .5, nurse: .8}, note: 'Architectural era: constructors pack ceilings and carve chambers.'},
  {id: 'conductive', label: 'Conductive era', dur: 60, dig: .9, speed: 1, roles: {ex: 1.5, haul: 2, build: 4.5, scout: 1, nurse: .8}, note: 'Conductive era: filaments extend; energy pulses route to nests.'},
  {id: 'seismic', label: 'Seismic era', dur: 45, dig: .8, speed: 1.1, roles: {ex: 3, haul: 2, build: 2, scout: 1.5, nurse: .5}, note: 'Seismic era: a bounded catchment shakes loose; refuge holds.'},
  {id: 'migration', label: 'Migration era', dur: 55, dig: 1.1, speed: 1.05, roles: {ex: 3, haul: 2, build: 1.5, scout: 2.5, nurse: .6}, note: 'Migration era: a resource shift relocates a nest; old halls stay as ruins.'},
  {id: 'dormancy', label: 'Dormancy era', dur: 45, dig: .5, speed: .6, roles: {ex: .5, haul: .5, build: .5, scout: .3, nurse: 2}, note: 'Dormancy era: eclipse. Colonies conserve energy and wait.'},
];
function eraEnter(k, forced) {
  const e = ERAS[k % ERAS.length];
  const prev = st.era;
  st.era = {...e, idx: k % ERAS.length, t: 0, dur: e.dur * DP.eraScale, n: (prev?.n || 0) + 1};
  st.eraLog.push({id: e.id, tick: ENV.tick, sim: +ENV.simTime.toFixed(1), nodes: st.nodes.length, edges: st.edges.length});
  if (st.eraLog.length > 64) st.eraLog.shift();
  if (worldDry) toast(e.note);
  if (e.id === 'seismic') startSeismic();
  if (e.id === 'migration') startMigration();
  if (prev?.id === 'dormancy') for (const col of st.colonies) { const n = st.nodes[col.nest]; ring(n.x, n.y, 1.2, 'comm'); }
  ENV.emit('dryEra', st.era);
}
function eraTick(dt) {
  if (!DP.erasOn) return;
  if (!st.era) { eraEnter(0); return; }
  st.era.t += dt;
  if (st.era.t >= st.era.dur && !(st.seismic && st.seismic.stage !== 'settle')) eraEnter(st.era.idx + 1);
}
try {
  const ek = ENV.modules.eras;
  if (ek?.defineKind) for (const e of ERAS) ek.defineKind('crustdust-' + e.id, {label: e.label, select: () => adoptedCount > 0, trigger: () => eraEnter(e.idx ?? ERAS.indexOf(e), true), dry: true});
} catch (err) { /* eras module contract may differ; our own scheduler still runs */ }
ENV.on('sceneBuild', () => { // eras module may load after us: register lazily too
  try { const ek = ENV.modules.eras; if (ek?.defineKind && !ek._dryKinds) { ek._dryKinds = true; ERAS.forEach((e, k) => ek.defineKind('crustdust-' + e.id, {label: e.label, select: () => adoptedCount > 0, trigger: () => eraEnter(k, true), dry: true})); } } catch (err) { }
});

// seismic succession: bounded catchment, staged, mass-accounted (cells only change state or fall)
function eligibleHabitat() {
  let n = 0;
  for (const reg of st.regions) { const [x0, y0, x1, y1] = reg.box; for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { const i = ix(x, y); if (!regionFlag[envRegion[i]] || envProt[i]) continue; if (worldDry && y < (st.surfY[x] ?? 0)) continue; n += 4; } }
  return n;
}
function startSeismic(at) {
  if (!st.colonies.length) return null;
  // refuge = nest of the colony with the most members (kept out of the catchment)
  const ref = st.colonies.slice().sort((a, b) => b.members - a.members)[0];
  let seed;
  if (at) seed = {x: at[0], y: at[1]};
  else {
    const cand = st.nodes.filter(n => !n.buried && n.kind !== 'collector' && n.kind !== 'entrance' && Math.hypot(n.x - st.nodes[ref.nest].x, n.y - st.nodes[ref.nest].y) > 40);
    seed = cand.length ? cand[(R() * cand.length) | 0] : st.nodes[st.colonies[st.colonies.length - 1].nest];
  }
  const frac = .10 + .15 * clamp(DP.disturbance, 0, 1), area = eligibleHabitat() * frac;
  const hw = Math.sqrt(area * 1.6) / 2, hh = Math.sqrt(area / 1.6) / 2;
  const reg = st.regions.find(r => r.idx === envRegion[ix(clamp(seed.x | 0, 0, W - 1), clamp(seed.y | 0, 0, H - 1))]) || st.regions[0];
  const b = reg.box;
  let box = [Math.round(clamp(seed.x - hw, b[0], b[2])), Math.round(clamp(seed.y - hh, b[1], b[3])), Math.round(clamp(seed.x + hw, b[0], b[2])), Math.round(clamp(seed.y + hh, b[1], b[3]))];
  const rn = st.nodes[ref.nest];
  // keep the refuge outside the catchment (shrink the box away from it)
  if (inBox(rn.x, rn.y, box, 10)) { if (rn.x < seed.x) box[0] = Math.round(Math.min(seed.x - 4, rn.x + 12)); else box[2] = Math.round(Math.max(seed.x + 4, rn.x - 12)); }
  const fracReal = ((box[2] - box[0]) * (box[3] - box[1])) / Math.max(1, eligibleHabitat());
  st.seismic = {box, stage: 'preview', t: 0, refuge: ref.nest, budget: 0, loosened: 0, exposed: 0, seed: [seed.x, seed.y], frac: +fracReal.toFixed(3),
    before: null, after: null, startTick: ENV.tick};
  toast('Seismic shift: catchment ' + Math.round(fracReal * 100) + '% of habitat; ' + ref.name + ' is the refuge.');
  ring(seed.x, seed.y, 2, 'collapse');
  return st.seismic;
}
function seismicTick(dt) {
  const q = st.seismic; if (!q) return;
  q.t += dt;
  const [x0, y0, x1, y1] = q.box;
  const stages = [['preview', 3], ['ramp', 4], ['transform', 9], ['seed', 2], ['settle', 10]];
  const si = stages.findIndex(s => s[0] === q.stage);
  if (q.t >= stages[si][1]) { q.t = 0; if (si + 1 < stages.length) { q.stage = stages[si + 1][0]; if (q.stage === 'seed') seismicSeed(q); } else { st.seismic = null; st.lastSeismic = q; return; } }
  if (q.stage === 'ramp' && st.tick % 10 === 0) ring(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 1, 'collapse');
  if (q.stage === 'transform') {
    // bounded collapse: cohesive cells next to voids loosen and really fall; reinforced resists; bedrock/basalt never
    const budget = Math.round(10 + 30 * DP.disturbance);
    let used = 0;
    for (let k = 0; k < budget * 12 && used < budget; k++) {
      const x = x0 + ((R() * (x1 - x0 + 1)) | 0), y = y0 + ((R() * (y1 - y0 + 1)) | 0);
      if (!dryXY(x, y)) continue; const i = ix(x, y);
      if (world[i] !== ROCK || envProt[i] || !SLUMP[envSub[i]]) continue;
      const below = y + 1 < H && world[i + W] === EMPTY, side = (x > 0 && world[i - 1] === EMPTY) || (x + 1 < W && world[i + 1] === EMPTY);
      if (!below && !(side && R() < .3)) continue;
      const resist = envSub[i] === SUB.reinforced ? .85 : envSub[i] === SUB.compact || envSub[i] === SUB.rooted ? .45 : 0;
      if (R() < resist) continue;
      // soft boundary: fewer failures toward the edge of the catchment
      const ex = Math.min(x - x0, x1 - x, y - y0, y1 - y) / Math.max(1, Math.min(x1 - x0, y1 - y0) * .25);
      if (R() > clamp(ex, .15, 1)) continue;
      loosen(i); used++; q.loosened++;
    }
  }
}
function seismicSeed(q) {
  const [x0, y0, x1, y1] = q.box;
  // fractures expose hidden veins inside the catchment
  for (let k = 0; k < 400; k++) { const x = x0 + ((R() * (x1 - x0 + 1)) | 0), y = y0 + ((R() * (y1 - y0 + 1)) | 0); if (dryXY(x, y) && world[ix(x, y)] === ROCK && envSub[ix(x, y)] === SUB.hidden) { revealVein(x, y, 4); q.exposed++; } }
  // re-colonisation targets for every colony (nearest first)
  for (const col of st.colonies) {
    const n = st.nodes[col.nest]; const tx = clamp(Math.round((x0 + x1) / 2 + (n.x - (x0 + x1) / 2) * .3), x0, x1), ty = Math.round((y0 + y1) / 2);
    col.targets.push({kind: 'explore-target', x: tx, y: ty, done: false, col: col.id});
  }
  for (const e of st.edges) { const a = st.nodes[e.a]; if (inBox(a.x, a.y, q.box)) e.broken = !segmentOpen(a.x, a.y, st.nodes[e.b].x, st.nodes[e.b].y, Math.ceil(e.len * .3)); }
}
function startMigration() {
  // resource shift: the poorest colony relocates its nest toward its richest known vein (old nest stays as ruins)
  if (!st.colonies.length) return;
  const col = st.colonies.slice().sort((a, b) => a.store - b.store)[0];
  const seam = col.targets.find(t => t.kind === 'seam' && !t.done) || null;
  const n = st.nodes[col.nest];
  const tx = seam ? seam.x : n.x + (R() < .5 ? -1 : 1) * 36, ty = seam ? seam.y - 4 : n.y + 6;
  const t = addChamberTarget(col, tx, ty, 18, 7);
  if (t) { t.relocate = true; st.migration = {col: col.id, target: t, from: col.nest}; toast(col.name + ' plans a new nest; the old halls will remain.'); }
}
// relocation completes when the planned chamber is carved
ENV.on('postStep', () => {
  const m = st.migration; if (!m || !m.target.done) return;
  const col = st.colonies[m.col]; const id = nearestNode(m.target.x, m.target.y, 6);
  if (id >= 0) { col.oldNests.push(col.nest); st.nodes[col.nest].kind = 'ruin-nest'; col.nest = id; st.nodes[id].kind = 'nest'; toast(col.name + ' relocated its nest.'); }
  st.migration = null;
}, 11);

// ---------- populate (Crustdust layout) ----------
function carveRect(cx, cy, w, h, reg, protect) {
  for (let y = Math.round(cy - h / 2); y < Math.round(cy + h / 2); y++) for (let x = Math.round(cx - w / 2); x < Math.round(cx + w / 2); x++) {
    if (!inb(x, y)) continue; const i = ix(x, y); if (envRegion[i] !== reg || envProt[i]) continue; writeCell(i, EMPTY, 0);
  }
}
function wallRing(cx, cy, w, h, reg, sub, thick = 2) {
  for (let y = Math.round(cy - h / 2) - thick; y < Math.round(cy + h / 2) + thick; y++) for (let x = Math.round(cx - w / 2) - thick; x < Math.round(cx + w / 2) + thick; x++) {
    if (!inb(x, y)) continue; const i = ix(x, y); if (envRegion[i] !== reg || envProt[i]) continue; if (world[i] === ROCK && SLUMP[envSub[i]] && envSub[i] !== SUB.reinforced) envSub[i] = sub;
  }
}
function carvePath(pts, reg, col, w = 9, h = 6) { // carve a tunnel along a polyline and lay graph nodes every ~6 cells
  let last = -1; const ids = [];
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let j = 0; j <= n; j++) {
      const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n;
      carveRect(x, y, w, h, reg);
      if (j % 6 === 0 || (k + 1 === pts.length - 1 && j === n)) {
        const id = addNode(x, y, 'tunnel', col); if (id < 0) continue;
        if (last >= 0) link(last, id); last = id; ids.push(id);
      }
    }
  }
  return ids;
}
function populate(ctx, regionIdx = 0, opts = {}) {
  ctx = ctx || {};
  const rng = ctx.rng || ENV.rng(ENV.hashSeed('crustdust', ctx.seed ?? ENV.seed, W, H));
  st.rng = ENV.rng(ENV.hashSeed('dry-sim', ctx.seed ?? ENV.seed, W, H));
  const reg = adopt(regionIdx, opts);
  const [X0, Y0, X1, Y1] = reg.box, RW = X1 - X0 + 1, RH = Y1 - Y0 + 1;
  const chamber = regionIdx !== 0 || opts.chamber;
  const n1 = rng.noise1, n2 = rng.noise2;
  const inReg = i => envRegion[i] === regionIdx && !envProt[i];
  // --- surface profile with craters ---
  const depthFrac = opts.depthFrac ?? (chamber ? .62 : .60);
  const base = Y0 + Math.round(RH * (1 - depthFrac));
  const craters = [];
  const nc = chamber ? 0 : 2 + rng.int(2);
  for (let k = 0; k < nc; k++) craters.push({x: X0 + RW * (.15 + .7 * rng.float()), r: RW * (.05 + .05 * rng.float()), d: 4 + rng.int(6)});
  for (let x = X0; x <= X1; x++) {
    let y = base + Math.round((n1(x * .02) - .5) * (chamber ? 3 : 8) + (n1(x * .11 + 50) - .5) * 2);
    for (const c of craters) { const u = (x - c.x) / c.r; if (Math.abs(u) < 1.5) y += Math.round(Math.abs(u) < 1 ? c.d * (1 - u * u) - 1 : -2.5 * (1.5 - Math.abs(u)) * 2); }
    st.surfY[x] = clamp(y, Y0 + 2, Y1 - 8);
  }
  // --- tiers ---
  const span = Y1 - base;
  for (let x = X0; x <= X1; x++) {
    const sy = st.surfY[x];
    const bedTop = Y1 - Math.round((chamber ? 2 : 6) + n1(x * .03 + 9) * (chamber ? 2 : 6));
    const dustD = 2 + Math.round(n1(x * .07 + 3) * 3);
    for (let y = Y0; y <= Y1; y++) {
      const i = ix(x, y); if (!inReg(i)) continue;
      if (y < sy) { writeCell(i, EMPTY, 0); continue; }
      const d = y - sy, f = d / Math.max(1, span);
      let sub;
      if (y >= bedTop && !chamber) { writeCell(i, ROCK, SUB.bedrock); envProt[i] = 1; continue; }
      if (y >= bedTop) { writeCell(i, ROCK, SUB.compact); continue; }
      if (d < dustD) { writeCell(i, SAND, SUB.dust); continue; }
      const nz = n2(x * .045, y * .06);
      if (f < .22) sub = nz > .78 ? SUB.compact : SUB.coh;
      else if (f < .55) sub = nz + f * .6 > .78 ? SUB.compact : SUB.coh;
      else sub = nz + f * .5 > .62 ? SUB.compact : SUB.coh;
      writeCell(i, ROCK, sub);
      // strata fractures are visual texture only (static, cohesive cells do not move)
      st.fract[i] = (n2(x * .3, y * 1.6) > .86 && rng.chance(.6)) ? 1 : 0;
    }
  }
  // --- basalt lenses (hard, force reroutes) ---
  const nb = chamber ? 1 : 5 + rng.int(4);
  for (let k = 0; k < nb; k++) {
    const cx = X0 + RW * (.06 + .88 * rng.float()), cy = base + span * (.25 + .6 * rng.float()), rx = 6 + rng.float() * (chamber ? 5 : 14), ry = 3 + rng.float() * (chamber ? 2 : 5), a = (rng.float() - .5) * .6;
    for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 3; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
      if (!inb(x, y)) continue; const i = ix(x, y); if (!inReg(i) || world[i] !== ROCK || envSub[i] === SUB.bedrock) continue;
      const u = ((x - cx) * Math.cos(a) + (y - cy) * Math.sin(a)) / rx, v = (-(x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)) / ry;
      // angular lens: L1-ish metric with jagged noise
      if (Math.abs(u) * .7 + u * u * .3 + Math.abs(v) < 1 + (n2(x * .4, y * .4) - .5) * .5) { envSub[i] = SUB.basalt; st.fract[i] = n2(x * .9, y * .9) > .8 ? 1 : 0; }
    }
  }
  // --- mineral seams: mostly hidden veins (random walks), some exposed ---
  const ns = chamber ? 2 : 6 + rng.int(4);
  st.hiddenCells = [];
  for (let k = 0; k < ns; k++) {
    let x = X0 + RW * (.05 + .9 * rng.float()), y = base + span * (.2 + .7 * rng.float()), a = rng.float() * TAU;
    const len = chamber ? 10 + rng.int(10) : 20 + rng.int(40), hidden = rng.chance(chamber ? .3 : .65);
    for (let s = 0; s < len; s++) {
      a += (rng.float() - .5) * .7; x += Math.cos(a); y += Math.sin(a) * .5;
      for (let t = 0; t < 2; t++) {
        const xx = Math.round(x), yy = Math.round(y) + t; if (!inb(xx, yy)) continue; const i = ix(xx, yy);
        if (!inReg(i) || world[i] !== ROCK || !SLUMP[envSub[i]]) continue;
        envSub[i] = hidden ? SUB.hidden : SUB.seam; st.cellRes[i] = Math.min(255, Math.round((14 + rng.int(20)) * DP.resource)) || 1;
        ENV.account('dry-mineral', st.cellRes[i], 'populate');
        if (hidden) st.hiddenCells.push(i);
      }
    }
  }
  // --- charged ore pockets (hypothetical engineered resource) ---
  for (let k = 0; k < (chamber ? 2 : 3); k++) {
    const cx = X0 + RW * (.1 + .8 * rng.float()), cy = base + span * (.45 + .4 * rng.float()), r = 2 + rng.float() * 2.5;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (!inb(x, y) || (x - cx) ** 2 + ((y - cy) * 1.4) ** 2 > r * r) continue; const i = ix(x, y);
      if (!inReg(i) || world[i] !== ROCK || !SLUMP[envSub[i]]) continue;
      envSub[i] = SUB.ore; st.cellRes[i] = Math.min(255, Math.round(40 * DP.resource)) || 1; ENV.account('dry-mineral', st.cellRes[i], 'populate');
    }
  }
  // --- colonies: entrance shaft, sloped access tunnel, nest chamber, cache, collector ---
  const nCol = opts.colonies ?? (chamber ? 1 : RW >= 300 ? 3 : 2);
  const xs = nCol === 1 ? [.5] : nCol === 2 ? [.27, .73] : [.17, .5, .83];
  const colonies = [];
  for (let k = 0; k < nCol; k++) {
    let ex = Math.round(X0 + RW * xs[k] + (rng.float() - .5) * RW * .06);
    for (const c of craters) if (Math.abs(ex - c.x) < c.r * 1.3) ex = Math.round(c.x + (ex < c.x ? -1 : 1) * c.r * 1.4);
    ex = clamp(ex, X0 + 14, X1 - 14);
    const ey = st.surfY[ex];
    const nestY = Math.round(ey + (chamber ? span * .45 : span * (.32 + .12 * rng.float())));
    const dir = k % 2 ? -1 : 1, nestX = clamp(Math.round(ex + dir * (chamber ? RW * .12 : 18 + rng.int(14))), X0 + 16, X1 - 16);
    const midX = Math.round((ex + nestX) / 2 + dir * 6), midY = Math.round(ey + (nestY - ey) * .5);
    // mouth rim of compacted regolith keeps loose dust from pouring in (mound)
    for (let y = ey - 1; y < ey + 6; y++) for (let x = ex - 8; x <= ex + 8; x++) { if (!inb(x, y)) continue; const i = ix(x, y); if (inReg(i) && (world[i] === SAND || (world[i] === EMPTY && y >= ey && false))) writeCell(i, ROCK, SUB.compact); }
    const path = carvePath([[ex, ey - 2], [ex, ey + 6], [midX, midY], [nestX, nestY]], regionIdx, k, chamber ? 8 : 10, chamber ? 5 : 6);
    const entrance = addNode(ex, ey - 3, 'entrance', k); link(entrance, path[0], 1);
    carveRect(nestX, nestY, chamber ? 16 : 26, chamber ? 6 : 8, regionIdx);
    wallRing(nestX, nestY, chamber ? 16 : 26, chamber ? 6 : 8, regionIdx, SUB.compact, 2);
    wallRing(nestX, nestY - 4, chamber ? 16 : 26, 1, regionIdx, SUB.reinforced, 2);
    const nest = nearestNode(nestX, nestY, 6) >= 0 ? nearestNode(nestX, nestY, 6) : addNode(nestX, nestY, 'nest', k);
    st.nodes[nest].kind = 'nest'; if (path.length && path[path.length - 1] !== nest) link(path[path.length - 1], nest);
    // cache chamber beside the nest
    const cx = clamp(nestX + dir * (chamber ? 12 : 20), X0 + 8, X1 - 8), cy = nestY + 3;
    carvePath([[nestX + dir * 8, nestY + 1], [cx, cy]], regionIdx, k, 7, 5);
    carveRect(cx, cy, 10, 5, regionIdx); wallRing(cx, cy, 10, 5, regionIdx, SUB.compact, 1);
    const cache = nearestNode(cx, cy, 5) >= 0 ? nearestNode(cx, cy, 5) : addNode(cx, cy, 'cache', k); st.nodes[cache].kind = 'cache';
    const nn = nearestNode(nestX + dir * 8, nestY + 1, 6, n => n.id !== cache); if (nn >= 0) link(nn, nest); if (nn >= 0) link(nn, cache);
    const col = makeColony(nest, entrance, {region: regionIdx, cache, store: opts.store ?? 36, bank: 4, chambers: [nest, cache]});
    colonies.push(col);
    // surface solar collector (engineered, protected structure) + cable edge to the entrance
    const linkCollector = chamber || k !== nCol - 1 || nCol === 1; // last colony starts isolated (no cable)
    const px = clamp(ex + (dir > 0 ? -16 : 16), X0 + 6, X1 - 6), py = (chamber ? Y0 + 2 : st.surfY[px]) - 1;
    if (!chamber) {
      for (let x = px - 4; x <= px + 4; x++) { const sy = st.surfY[x] ?? py + 1; for (let y = Math.min(py, sy - 1); y < sy; y++) { const i = ix(x, y); if (inb(x, y) && inReg(i) && world[i] === EMPTY && y === Math.min(py, sy - 1)) { } } }
      for (let x = px - 4; x <= px + 4; x++) { const y = Math.min(...[-2, -1, 0, 1, 2].map(o => st.surfY[clamp(px + o, X0, X1)])) - 4; const i = ix(x, y); if (inb(x, y) && inReg(i)) { writeCell(i, ROCK, SUB.collector); envProt[i] = 1; } }
      const top = Math.min(...[-2, -1, 0, 1, 2].map(o => st.surfY[clamp(px + o, X0, X1)])) - 4;
      for (let y = top + 1; y < st.surfY[px] + 1; y++) { const i = ix(px, y); if (inb(px, y) && inReg(i)) { writeCell(i, ROCK, SUB.collector); envProt[i] = 1; } }
      const cn = addNode(px, top - 1.5, 'collector', k);
      st.collectors.push({node: cn, col: k, rate: 1.1, buf: 6, cap: 40, x: px, y: top});
      st.energy.initial += 6;
      if (linkCollector) { const mid = addNode((px + ex) / 2, Math.min(top, ey) - 2.5, 'cable', k); link(cn, mid, 1); link(mid, entrance, 1); for (let j = 0; j < path.length - 1; j++) { const e = edgeBetween(path[j], path[j + 1]); if (e) e.built = 1; } const e2 = edgeBetween(path[path.length - 1], nest); if (e2) e2.built = 1; }
      else { const mid = addNode((px + ex) / 2, Math.min(top, ey) - 2.5, 'cable', k); link(cn, mid, 1); }
    } else {
      // chamber: engineered energy source at the chamber ceiling, cabled to the entrance
      const cn = addNode(clamp(ex - 10, X0 + 3, X1 - 3), st.surfY[ex] - 3, 'collector', k);
      st.collectors.push({node: cn, col: k, rate: .8, buf: 4, cap: 30, x: st.nodes[cn].x, y: st.nodes[cn].y, lamp: true}); st.energy.initial += 4;
      link(cn, entrance, 1); for (let j = 0; j < path.length - 1; j++) { const e = edgeBetween(path[j], path[j + 1]); if (e) e.built = 1; }
      const e2 = edgeBetween(path[path.length - 1], nest); if (e2) e2.built = 1;
    }
    // side branch toward the nearest vein
    const bx = clamp(nestX - dir * 22, X0 + 8, X1 - 8), by = nestY + 6;
    if (!chamber) { const br = carvePath([[nestX - dir * 10, nestY + 2], [bx, by]], regionIdx, k, 7, 5); const n0 = nearestNode(nestX - dir * 10, nestY + 2, 7, n => !br.includes(n.id)); if (n0 >= 0 && br.length) link(n0, br[0]); if (br.length) col.spoil.push(br[br.length - 1]); }
  }
  for (const reg2 of [reg]) for (const e of st.edges) { if (!e.built) e.built = 0; }
  // --- initial populations (8-16 across colonies, valid footprints, species caps respected) ---
  const cast = chamber ? ['quasarmole', 'dustmule', 'pillarpede', 'orbitgrub'] : ['quasarmole', 'ionbadger', 'dustmule', 'pillarpede', 'grubzilla'];
  if (opts.life !== false && DP.life) for (const col of colonies) {
    const n = st.nodes[col.nest];
    for (let k = 0; k < cast.length; k++) {
      const t = typeById(cast[k]); if (!t) continue;
      if (crActors.filter(o => o.s === t).length >= t.maxCount) continue;
      const pose = findPose(t, n.x + (k - cast.length / 2) * 4, n.y, 6); if (!pose) continue;
      makeActor(t, pose[0], pose[1], 22, col.id);
      st.energy.initial += 22;
    }
    if (col.id === 0 && !chamber) { const t = typeById('orbitgrub'); const pose = t && findPose(t, n.x, n.y, 6); if (pose) { makeActor(t, pose[0], pose[1], 22, col.id); st.energy.initial += 22; } }
  }
  st.baseline = solidMass();
  ENV.modules.renderBase?.rebuild?.();
  ENV.emit('dryPopulated', {region: regionIdx, colonies: colonies.length});
  return {colonies: colonies.length, actors: crActors.filter(c => c.dr).length, nodes: st.nodes.length};
}
function adoptRegion(regionIdx, opts = {}) {
  const reg = adopt(regionIdx, opts);
  if (opts.populate !== false && regionIdx !== 0) {
    // chamber-scale adapter: fill an empty chamber with a mini crust unless it already holds substrate
    let solid = 0, cells = 0; const [x0, y0, x1, y1] = reg.box;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = ix(x, y); if (envRegion[i] !== regionIdx) continue; cells++; if (world[i] !== EMPTY) solid++; }
    if (solid < cells * .25) populate({rng: opts.rng, seed: opts.seed}, regionIdx, {...opts, chamber: true});
    else { for (let x = x0; x <= x1; x++) { st.surfY[x] = y0; } }
  }
  return reg;
}

// Living Worlds: activate the established dry colony machinery in authored
// cavities without repainting the world. Unlike populate(), this entrypoint
// writes no material/protection/region cells. Routes are admitted only through
// actual open, same-region cells. Invalid nests/crew are reported, never carved
// into existence or teleported through an obstruction.
function adoptAuthoredRegion(regionIdx, opts = {}) {
  if (!Number.isInteger(regionIdx) || !ENV.regions[regionIdx]) throw new RangeError('Unknown authored dry region');
  const box = regionBox(regionIdx); if (!box) throw new RangeError('Authored dry region has no cells');
  const previous = st.regions.find(r => r.idx === regionIdx);
  if (previous?.authoredReport) return {...previous.authoredReport, reused:true};
  const entries = Array.isArray(opts.colonies) ? opts.colonies.slice(0,8) : [];
  const isOpen = (x,y) => inb(Math.floor(x),Math.floor(y)) && envRegion[ix(Math.floor(x),Math.floor(y))] === regionIdx &&
    world[ix(Math.floor(x),Math.floor(y))] === EMPTY && !envProt[ix(Math.floor(x),Math.floor(y))];
  const point = (p, radius=0) => {
    if (!Array.isArray(p) || p.length<2 || !Number.isFinite(p[0]+p[1])) return null;
    for(let r=0;r<=radius;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
      const x=Math.floor(p[0])+dx+.5,y=Math.floor(p[1])+dy+.5;
      if(isOpen(x,y))return [x,y];
    }return null;
  };
  const openLine = (a,b) => {
    const steps=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])));
    for(let k=0;k<=steps;k++)if(!isOpen(a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps))return false;
    return true;
  };
  const accepted=[],refused=[];
  for(let k=0;k<entries.length;k++){
    const item=entries[k],nest=point(item?.nest,0);
    if(!nest){refused.push({colony:k,reason:'nest is not existing unprotected dry open space'});continue;}
    accepted.push({item,nest,k});
  }
  if(!accepted.length)return {region:regionIdx,colonies:0,actors:0,nodes:0,collectors:0,refused,unchanged:true};
  const reg=adopt(regionIdx,{...opts,populate:false,authored:true});
  st.rng=ENV.rng(ENV.hashSeed('dry-authored-sim',opts.seed??ENV.seed,W,H,regionIdx));
  const beforeNodes=st.nodes.length,beforeActors=crActors.length,beforeCollectors=st.collectors.length;
  const bound=(n,lo,hi,fallback)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback;
  const [x0,y0,x1,y1]=box;
  for(let x=x0;x<=x1;x++){
    let surface=y1;
    for(let y=y0;y<=y1;y++){const i=ix(x,y);if(envRegion[i]===regionIdx&&isSolid(world[i])){surface=y;break;}}
    st.surfY[x]=surface;
  }
  // Optional, finite authored mineral charge. This initializes resource state
  // only; the existing seam material itself is never created or replaced.
  const mineralUnits=Math.round(bound(opts.mineralUnits,0,255,0));
  if(mineralUnits)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=ix(x,y);if(envRegion[i]!==regionIdx||envProt[i]||world[i]!==ROCK||!isMineral(envSub[i])||st.cellRes[i])continue;
    st.cellRes[i]=mineralUnits;ENV.account('dry-mineral',mineralUnits,'authored-initial-reserve');
    if(envSub[i]===SUB.hidden)st.hiddenCells.push(i);
  }
  for(const {item,nest,k} of accepted){
    if(st.nodes.length>=1150||st.colonies.length>=16){refused.push({colony:k,reason:'colony or graph capacity'});continue;}
    const id=st.colonies.length,home=addNode(nest[0],nest[1],'nest',id),localNodes=[home],nodeAt=new Map();
    nodeAt.set(nest.map(Math.floor).join(','),home);
    const node=(p,kind='tunnel')=>{
      const key=p.map(Math.floor).join(',');let n=nodeAt.get(key);
      if(n!==undefined)return n;
      if(localNodes.length>=256)return -1;
      n=addNode(p[0],p[1],kind,id);if(n>=0){nodeAt.set(key,n);localNodes.push(n);}return n;
    };
    // Only graph nodes/edges are added. Existing material is never carved.
    for(const path of (Array.isArray(item.paths)?item.paths:[]).slice(0,8)){
      if(!Array.isArray(path))continue;let last=-1;
      for(let j=0;j+1<Math.min(64,path.length);j++){
        const a=path[j],b=path[j+1];if(!Array.isArray(a)||!Array.isArray(b)||!Number.isFinite(a[0]+a[1]+b[0]+b[1])){last=-1;continue;}
        if(!inb(Math.floor(a[0]),Math.floor(a[1]))||!inb(Math.floor(b[0]),Math.floor(b[1]))){last=-1;continue;}
        const steps=Math.min(256,Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5)));
        for(let z=0;z<=steps;z++){
          const p=point([a[0]+(b[0]-a[0])*z/steps,a[1]+(b[1]-a[1])*z/steps]);
          if(!p){last=-1;continue;}
          const n=node(p);if(n<0){last=-1;continue;}
          if(last>=0&&last!==n){const l=st.nodes[last];if(openLine([l.x,l.y],p))link(last,n,1);}
          last=n;
        }
      }
    }
    // Join close authored path junctions, including their nest. This bounded
    // local graph pass is initialization-only; runtime uses the native graph.
    for(let a=0;a<localNodes.length;a++)for(let b=a+1;b<localNodes.length;b++){
      const A=st.nodes[localNodes[a]],B=st.nodes[localNodes[b]];
      if(Math.hypot(A.x-B.x,A.y-B.y)<=7&&openLine([A.x,A.y],[B.x,B.y]))link(A.id,B.id,1);
    }
    let entrance=home;
    const requested=point(item.entrance,2);
    if(requested){entrance=node(requested,'entrance');if(entrance<0)entrance=home;}
    else for(const n of localNodes)if(st.nodes[n].y<st.nodes[entrance].y)entrance=n;
    if(entrance!==home)st.nodes[entrance].kind='entrance';
    const col=makeColony(home,entrance,{region:regionIdx,name:typeof item.name==='string'?item.name.slice(0,80):undefined,
      store:bound(item.store??opts.store,0,1000,36),bank:Math.round(bound(item.bank??opts.bank,0,32,4)),chambers:[home]});
    col.authored=true;
    col.gripReach=Math.round(bound(item.gripReach??opts.gripReach,0,2,2));
    if(item.service){
      const service=point(item.service,0);
      if(service){
        const n=node(service,'service');if(n>=0){
          let nearest=-1,best=40;
          for(const q of localNodes){if(q===n)continue;const nn=st.nodes[q],dist=Math.hypot(nn.x-service[0],nn.y-service[1]);if(dist<best&&openLine(service,[nn.x,nn.y])){nearest=q;best=dist;}}
          if(nearest>=0){link(n,nearest,1);col.service=n;}else refused.push({colony:k,reason:'service dock is not connected to an open authored route'});
        }
      }else refused.push({colony:k,reason:'service dock is not existing unprotected open space'});
    }
    for(const site of (Array.isArray(item.spoilSites)?item.spoilSites:[]).slice(0,4)){
      const dock=point(site?.dock,0),pit=point(site?.pit,0);if(!dock||!pit){refused.push({colony:k,reason:'spoil dock or pit is not existing open dry space'});continue;}
      const n=node(dock,'spoil');if(n<0)continue;const sn=st.nodes[n];sn.kind='spoil';sn.authoredSpill=true;sn.pit=pit;col.spoil.push(n);
      let nearest=-1,best=24;
      for(const q of localNodes){if(q===n)continue;const nn=st.nodes[q],dist=Math.hypot(nn.x-dock[0],nn.y-dock[1]);if(dist<best&&openLine(dock,[nn.x,nn.y])){nearest=q;best=dist;}}
      if(nearest>=0)link(n,nearest,1);
    }
    const collector=point(item.collector,3);
    if(collector){
      const n=node(collector,'collector');
      if(n>=0){
        let target=-1,dist=Infinity;
        for(const q of localNodes){if(q===n)continue;const p=st.nodes[q],d=Math.hypot(p.x-collector[0],p.y-collector[1]);
          if(d<=16&&d<dist&&openLine(collector,[p.x,p.y])){target=q;dist=d;}}
        if(target>=0)link(n,target,1);
        const buf=bound(item.collectorBuffer,0,40,4);
        st.collectors.push({node:n,col:col.id,rate:bound(item.collectorRate,0,4,.8),buf,cap:40,x:collector[0],y:collector[1],lamp:!!item.artificial,authored:true});
        st.energy.initial+=buf;
      }
    }else if(item.collector)refused.push({colony:k,reason:'collector has no nearby open dry cell'});
    const cast=Array.isArray(item.crew)?item.crew.slice(0,20):['quasarmole','orbitgrub','dustmule','pillarpede'];
    if(opts.life!==false&&DP.life&&P.crOn)for(let j=0;j<cast.length;j++){
      const type=typeById(cast[j]);
      if(!type||!PROF[type.id]){refused.push({colony:k,species:cast[j],reason:'unknown dry species'});continue;}
      if(crActors.length>=Math.max(0,P.crCap)||crActors.filter(c=>c.s===type&&!c.dead).length>=type.maxCount){refused.push({colony:k,species:type.id,reason:'population cap'});continue;}
      let pose=null;
      // Actor footprints must fit and may not initially overlap another actor.
      search:for(let r=0;r<=12;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
        const x=nest[0]+dx,y=nest[1]+dy;if(!footprintOpen(type,x,y))continue;
        const ax=Math.floor(x)-type.ox,ay=Math.floor(y)-type.oy;
        if(crActors.some(c=>!c.dead&&!c.fade&&ax<Math.floor(c.x)-c.s.ox+c.s.w&&ax+type.w>Math.floor(c.x)-c.s.ox&&ay<Math.floor(c.y)-c.s.oy+c.s.h&&ay+type.h>Math.floor(c.y)-c.s.oy))continue;
        pose=[x,y];break search;
      }
      if(!pose){refused.push({colony:k,species:type.id,reason:'no nonoverlapping authored footprint'});continue;}
      const energy=bound(item.actorEnergy,1,40,22);makeActor(type,pose[0],pose[1],energy,col.id);st.energy.initial+=energy;
    }
  }
  st.baseline=solidMass();
  reg.authoredReport={region:regionIdx,colonies:st.colonies.filter(c=>c.region===regionIdx).length,actors:crActors.length-beforeActors,
    nodes:st.nodes.length-beforeNodes,collectors:st.collectors.length-beforeCollectors,refused,unchanged:true};
  ENV.emit('dryPopulated',{region:regionIdx,colonies:reg.authoredReport.colonies,authored:true});
  return {...reg.authoredReport};
}

// ---------- measurement helpers ----------
function solidMass() {
  let cells = 0, carried = 0;
  for (let i = 0; i < N; i++) if (regionFlag[envRegion[i]] && substrateCell(i)) cells++;
  for (const c of crActors) if (c.dr) for (const v of c.dr.inv) if (itemT(v) === SOIL || itemT(v) === SAND || itemT(v) === ROCK) carried++;
  return {cells, carried, limbo: st.limbo.length, total: cells + carried + st.limbo.length};
}
function energyBalance() {
  let held = 0;
  for (const col of st.colonies) held += col.store + col.charge;
  for (const cl of st.collectors) held += cl.buf;
  for (const p of st.pulses) held += p.amt;
  for (const c of crActors) if (c.dr && !c.dead) held += Math.max(0, c.energy);
  const E = st.energy;
  const expected = E.initial + E.imported + E.collector + E.mineral - E.metabolism - E.dig - E.build - E.growth - E.dissipated;
  return {held: +held.toFixed(3), expected: +expected.toFixed(3), residual: +(held - expected).toFixed(4), ...Object.fromEntries(Object.entries(E).map(([k, v]) => [k, +v.toFixed(3)]))};
}
function diag() {
  const actors = crActors.filter(c => c.dr && !c.dead);
  const roles = {}; for (const c of actors) roles[c.dr.role] = (roles[c.dr.role] || 0) + 1;
  let open = 0, water = 0;
  for (let i = 0; i < N; i++) if (regionFlag[envRegion[i]]) { const t = world[i]; if (t === WATER) water++; else if (t === EMPTY && (!worldDry || ((i / W) | 0) >= (st.surfY[i % W] ?? 0))) open++; }
  st.stats.waterSeen = water;
  return {
    adopted: st.regions.map(r => r.idx), era: st.era ? {id: st.era.id, t: +st.era.t.toFixed(1), n: st.era.n} : null, eraLog: st.eraLog.slice(-8),
    actors: actors.length, roles, dormant: actors.filter(c => c.dr.dormant).length, carried: actors.reduce((a, c) => a + c.dr.inv.length, 0),
    colonies: st.colonies.map(c => ({id: c.id, name: c.name, store: +c.store.toFixed(1), bank: c.bank, members: c.members, dormant: c.dormant, deliveredUnits:c.deliveredUnits||0,deliveryTrips:c.deliveryTrips||0,service:c.authored?[serviceNode(c).x,serviceNode(c).y]:undefined, targets: c.targets.filter(t => !t.done).length, connected: st.collectors.some(cl => !cl.isolated && cl.col === c.id) || conductingFrom(c.nest).size > 1 && st.collectors.some(cl => conductingFrom(c.nest).has(cl.node))})),
    nodes: st.nodes.length, edges: st.edges.length, built: st.edges.filter(e => e.built >= 1).length, broken: st.edges.filter(e => e.broken).length,
    pulses: st.pulses.length, rings: st.rings.length, openSub: open, water, mass: solidMass(), energy: energyBalance(), stats: {...st.stats},bodyClearance:{enabled:!!DP.bodyClearance,actors:st.bodyActive,marked:st.bodyMarked},
    seismic: st.seismic ? {stage: st.seismic.stage, box: st.seismic.box, frac: st.seismic.frac, loosened: st.seismic.loosened} : st.lastSeismic ? {done: true, box: st.lastSeismic.box, frac: st.lastSeismic.frac, loosened: st.lastSeismic.loosened, exposed: st.lastSeismic.exposed} : null,
  };
}

// ---------- rendering: cutaway geology, voids, lights ----------
const hash = i => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
function lightGrid() {
  const {fw, fh, cs} = st, L = st.light; L.fill(0);
  const add = (x, y, r, k) => {
    const cx0 = Math.max(0, ((x - r) / cs) | 0), cx1 = Math.min(fw - 1, ((x + r) / cs) | 0), cy0 = Math.max(0, ((y - r) / cs) | 0), cy1 = Math.min(fh - 1, ((y + r) / cs) | 0);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const d = Math.hypot(cx * cs + 2 - x, cy * cs + 2 - y) / r; if (d < 1) L[cx + cy * fw] += k * (1 - d) * (1 - d); }
  };
  for (const col of st.colonies) { const n = st.nodes[col.nest]; add(n.x, n.y, 26, .5 + Math.min(.9, col.store / 60)); for (const id of col.chambers) { const m = st.nodes[id]; if (m && id !== col.nest) add(m.x, m.y, 14, .35); } }
  for (const cl of st.collectors) add(cl.x, cl.y + 2, 16, .35 + .5 * daylight());
  let k = 0; for (const c of crActors) if (c.dr && !c.dormant && (k++ & 1) === 0) add(c.x, c.y, 9, .28);
}
ENV.on('render', d => {
  if (!adoptedCount || st.cellRes.length !== N) return;
  lightGrid();
  const mask = st.critMask; mask.fill(0);
  for (const c of crActors) { if (c.dead) continue; const s = c.s, left = c.facing < 0, x = Math.floor(c.x) - s.ox, y = Math.floor(c.y) - s.oy; for (const p of s.pixels) { const px = x + (left ? s.w - 1 - p.x : p.x), py = y + p.y; if (inb(px, py)) mask[ix(px, py)] = 1; } }
  const fl = ENV.features, flashy = fl.flashy !== false, calm = !!fl.reducedFlash, tt = (ENV.tick / 6) | 0, day = daylight();
  const {fw, cs} = st, L = st.light, surf = st.surfY;
  for (let i = 0; i < N; i++) {
    if (!regionFlag[envRegion[i]] || mask[i]) continue;
    const x = i % W, y = (i - x) / W, t = world[i], k = i * 4, sy = surf[x] >= 0 ? surf[x] : 0, h = hash(i);
    let r, g, b;
    const lit = L[((x / cs) | 0) + ((y / cs) | 0) * fw];
    if (t === EMPTY) {
      if (worldDry && y < sy) { // vacuum sky with sparse stars
        r = 5; g = 7; b = 13;
        if (h % 409 === 0) { const tw = calm || !flashy ? 1 : .6 + .4 * Math.sin(tt * .3 + h); const v = 90 + (h >>> 24) % 120 * tw; r = g = v; b = v + 20; }
        else if (y > sy - 3) { r = 12; g = 13; b = 18; }
      } else { // excavated void: dark back-wall, lit by pools of artificial light
        const back = 16 + ((h >>> 8) & 7) - (((x + y) & 7) === 0 ? 4 : 0);
        const lf = Math.min(1.4, lit);
        r = back + 95 * lf; g = back - 2 + 64 * lf; b = back + 4 + 38 * lf;
      }
    } else if (t === WATER) { r = 255; g = 0; b = 255; } // should never happen in dry regions: make it obvious
    else {
      const sub = envSub[i];
      const base = RGB[sub * 3] || RGB[sub * 3 + 1] ? sub : (t === ROCK ? SUB.basalt : t === SAND ? SUB.dust : SUB.loose);
      r = RGB[base * 3]; g = RGB[base * 3 + 1]; b = RGB[base * 3 + 2];
      const depth = Math.max(0, y - sy);
      // cutaway shading: strata bands, grain, depth darkness, artificial light pools, sunlit crust
      const band = (((y + Math.sin(x * .045) * 5 + Math.sin(x * .013 + 2) * 9) / 7) | 0) & 1 ? 1.06 : .95;
      const grain = .9 + ((h >>> 12) & 31) / 160;
      const sun = worldDry ? Math.max(0, 1 - depth / 7) * (.4 + .6 * day) : 0;
      let f = band * grain * (.36 + .64 * Math.exp(-depth / 55)) + Math.min(.9, lit) * .55 + sun * .35;
      if (st.fract[i] && t === ROCK) f *= .62;
      if (sub === SUB.bedrock && ((x + y) % 7 === 0 || (x - y) % 7 === 0)) f *= .7;
      if (sub === SUB.basalt && ((h >>> 3) & 15) === 0) f *= 1.35;
      r *= f; g *= f; b *= f;
      if ((sub === SUB.seam || sub === SUB.ore) && flashy && !calm && ((h + tt * 7) % 97) === 0) { r = 255; g = 236; b = sub === SUB.ore ? 255 : 170; }
      if (sub === SUB.filament) { const e = .35 + .65 * filamentGlow; r += 30 * e; g += 80 * e; b += 90 * e; }
      if (sub === SUB.lumen) { r += 30; g += 40; b += 20; }
      if (sub === SUB.collector) { const shine = ((x + y) & 1) ? 1.25 : .85; r *= shine; g *= shine; b = b * shine + 40 * day; }
      if ((t === SAND || t === SOIL) && (Math.abs(vy[i]) > .12 || Math.abs(vx[i]) > .2)) { const a = calm ? 18 : 46; r += a; g += a * .9; b += a * .7; } // moving grains: avalanche/fountain fronts
    }
    d[k] = r > 255 ? 255 : r < 0 ? 0 : r; d[k + 1] = g > 255 ? 255 : g < 0 ? 0 : g; d[k + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
  }
  // payload pixels on carriers (one grain-coloured pixel above the back)
  for (const c of crActors) {
    if (!c.dr || !c.dr.inv.length || c.dead) continue;
    const s = c.s, x = Math.floor(c.x) - (c.facing < 0 ? -s.right + 1 : s.ox - 1), y = Math.floor(c.y) - s.oy - 1;
    if (!inb(x, y) || world[ix(x, y)] !== EMPTY) continue;
    const it = c.dr.inv[c.dr.inv.length - 1], sb = itemS(it), k = ix(x, y) * 4, full = c.dr.inv.length / c.dr.cap;
    d[k] = RGB[sb * 3] * (1 + full * .4); d[k + 1] = RGB[sb * 3 + 1] * (1 + full * .4); d[k + 2] = RGB[sb * 3 + 2] * (1 + full * .4);
  }
}, 10);
let filamentGlow = 0;

// ---------- overlay: filaments, pulses, rings, diagnostics ----------
ENV.on('overlay', (g, sc) => {
  if (!adoptedCount || !st.nodes.length) return;
  const fl = ENV.features, flashy = fl.flashy !== false, calm = !!fl.reducedFlash;
  const P2 = (x, y) => [(x + .5) * sc, (y + .5) * sc];
  filamentGlow = 0;
  g.save(); g.lineCap = 'round';
  // filaments along built edges: brightness from recent routed flow; dim when depleted/broken
  for (const e of st.edges) {
    if (e.built <= 0) continue;
    const a = st.nodes[e.a], b = st.nodes[e.b], [ax, ay] = P2(a.x, a.y + 2), [bx, by] = P2(b.x, b.y + 2);
    const live = e.broken ? .12 : .3 + .7 * e.flow; filamentGlow = Math.max(filamentGlow, e.flow);
    if (e.built < 1) { g.strokeStyle = `rgba(120,230,255,${.25 * e.built})`; g.setLineDash([sc * 1.2, sc * 1.2]); g.lineWidth = Math.max(1, sc * .4); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * e.built, ay + (by - ay) * e.built); g.stroke(); g.setLineDash([]); continue; }
    if (flashy && !calm) { g.strokeStyle = `rgba(90,220,255,${.12 * live})`; g.lineWidth = sc * 2.2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
    g.strokeStyle = e.broken ? 'rgba(120,120,140,.35)' : `rgba(140,240,255,${.35 + .55 * live})`; g.lineWidth = Math.max(1, sc * .45);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  // routed energy pulses (energy in transit along real edges)
  for (const p of st.pulses) {
    if (p.seg + 1 >= p.path.length) continue;
    const a = st.nodes[p.path[p.seg]], b = st.nodes[p.path[p.seg + 1]];
    const [x, y] = P2(a.x + (b.x - a.x) * p.t, a.y + 2 + (b.y - a.y) * p.t);
    if (flashy && !calm) { const gr = g.createRadialGradient(x, y, 0, x, y, sc * 3); gr.addColorStop(0, 'rgba(255,255,220,.9)'); gr.addColorStop(1, 'rgba(120,230,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, sc * 3, 0, TAU); g.fill(); }
    g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(x, y, Math.max(1.5, sc * .7), 0, TAU); g.fill();
  }
  // collectors (artificial, hypothetical) glow with daylight
  for (const cl of st.collectors) { const [x, y] = P2(cl.x, cl.y); const dl = daylight(); g.fillStyle = `rgba(255,214,120,${(cl.isolated ? .15 : .35) * dl})`; g.beginPath(); g.arc(x, y, sc * (calm ? 2 : 3.5), 0, TAU); g.fill(); }
  // vibrational rings: digging, collapse, communication; attenuated by local substrate
  for (const r of st.rings) {
    const rad = r.t * (r.kind === 'collapse' ? 34 : 24) * (calm ? .7 : 1), a = r.strength * Math.exp(-rad / r.att) * (1 - r.t / 2.4);
    if (a < .02) continue;
    const col = r.kind === 'collapse' ? '255,170,110' : r.kind === 'comm' ? '170,255,200' : r.kind === 'pulse' ? '140,230,255' : r.kind === 'spark' ? '255,120,120' : '220,220,235';
    const [x, y] = P2(r.x, r.y);
    g.strokeStyle = `rgba(${col},${Math.min(.8, a * (calm ? .4 : .75))})`; g.lineWidth = Math.max(1, sc * (calm ? .25 : .4));
    g.beginPath(); g.arc(x, y, Math.max(1, rad * sc), 0, TAU); g.stroke();
  }
  // seismic catchment preview / footprint
  const q = st.seismic;
  if (q) { const [x0, y0, x1, y1] = q.box; g.setLineDash([sc * 2, sc * 2]); g.strokeStyle = q.stage === 'preview' ? 'rgba(255,200,120,.8)' : 'rgba(255,140,100,.5)'; g.lineWidth = Math.max(1, sc * .4); g.strokeRect(x0 * sc, y0 * sc, (x1 - x0 + 1) * sc, (y1 - y0 + 1) * sc); g.setLineDash([]); if (q.refuge != null) { const n = st.nodes[q.refuge]; const [x, y] = P2(n.x, n.y); g.strokeStyle = 'rgba(160,255,190,.8)'; g.strokeRect(x - 14 * sc, y - 6 * sc, 28 * sc, 12 * sc); } }
  drawDiagnostics(g, sc, P2);
  g.restore();
});
function drawDiagnostics(g, sc, P2) {
  const D = st.diag, on = D.support || D.cost || D.territory || D.paths || D.veins || ENV.features.diagnostics;
  if (!on) return;
  const {fw, fh, cs} = st;
  if (D.support || D.cost) for (let k = 0; k < fw * fh; k++) {
    const x = (k % fw) * cs, y = ((k / fw) | 0) * cs; if (!dryXY(Math.min(W - 1, x + 1), Math.min(H - 1, y + 1))) continue;
    if (D.support) { const s = st.support[k]; if (s < .98) { g.fillStyle = `rgba(255,${Math.round(255 * s)},60,${.45 * (1 - s)})`; g.fillRect(x * sc, y * sc, cs * sc, cs * sc); } }
    if (D.cost) { const c = st.costG[k]; if (c > 0) { g.fillStyle = `rgba(80,140,255,${Math.min(.5, c / 18)})`; g.fillRect(x * sc, y * sc, cs * sc, cs * sc); } }
  }
  if (D.territory || ENV.features.diagnostics) for (const col of st.colonies) {
    const [r, gg, b] = col.rgb; g.strokeStyle = `rgba(${r},${gg},${b},.5)`; g.lineWidth = 1;
    for (const n of st.nodes) if (n.col === col.id && !n.buried) { const [x, y] = P2(n.x, n.y); g.strokeRect(x - sc, y - sc, 2 * sc, 2 * sc); }
    const n = st.nodes[col.nest]; const [x, y] = P2(n.x, n.y); g.fillStyle = `rgba(${r},${gg},${b},.9)`; g.font = `${Math.max(10, sc * 3)}px monospace`; g.fillText(col.name + (col.dormant ? ' (dormant)' : ''), x - 30, y - sc * 8);
    for (const t of col.targets) if (!t.done) { const [tx, ty] = P2(t.x, t.y); g.strokeStyle = `rgba(${r},${gg},${b},.8)`; g.beginPath(); g.arc(tx, ty, sc * 2.5, 0, TAU); g.stroke(); }
  }
  if (D.paths || ENV.features.diagnostics > 1) for (const c of crActors) {
    if (!c.dr || !c.dr.way.length) continue; const [r, gg, b] = st.colonies[c.dr.col]?.rgb || [255, 255, 255];
    g.strokeStyle = `rgba(${r},${gg},${b},.55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(...P2(c.x, c.y)); for (const w of c.dr.way) g.lineTo(...P2(w[0], w[1])); g.stroke();
  }
  if (D.veins) { g.fillStyle = 'rgba(255,200,90,.55)'; for (const i of st.hiddenCells) if (world[i] === ROCK && envSub[i] === SUB.hidden) g.fillRect((i % W) * sc, ((i / W) | 0) * sc, sc, sc); }
}

// ---------- tools (paint rebinding while a dry tool is active) ----------
let tool = null, toolNote = '';
const basePaint = paint;
paint = function (gx, gy) {
  const x = Math.floor(gx), y = Math.floor(gy);
  if (!tool || !adoptedCount || !dryXY(x, y)) return basePaint(gx, gy);
  applyTool(tool, x, y);
};
function applyTool(kind, x, y) {
  const b = Math.max(1, Math.round(P.brush));
  const disc = fn => { for (let dy = -b; dy <= b; dy++) for (let dx = -b; dx <= b; dx++) if (dx * dx + dy * dy <= b * b && dryXY(x + dx, y + dy) && !envProt[ix(x + dx, y + dy)]) fn(ix(x + dx, y + dy), x + dx, y + dy); };
  if (kind === 'dig') { let n = 0; disc(i => { if (substrateCell(i) && costOf(i) >= 0) { writeCell(i, EMPTY, 0); n++; } }); if (n) ENV.account('dry-regolith', -n, 'user-dig'); }
  else if (kind === 'fill') { let n = 0; disc(i => { if (world[i] === EMPTY && !actorOverlap(i % W, (i / W) | 0)) { writeCell(i, ROCK, SUB.coh); n++; } }); if (n) ENV.account('dry-regolith', n, 'user-fill'); }
  else if (kind === 'support') { let n = 0; disc((i, xx, yy) => { if (world[i] === EMPTY && Math.abs(xx - x) <= 1 && !actorOverlap(xx, yy)) { writeCell(i, ROCK, SUB.reinforced); n++; } else if (world[i] === ROCK && SLUMP[envSub[i]]) envSub[i] = SUB.reinforced; }); if (n) ENV.account('dry-regolith', n, 'user-support'); }
  else if (kind === 'resource') { let n = 0; disc(i => { if (world[i] === ROCK && SLUMP[envSub[i]] || world[i] === EMPTY) { if (world[i] === EMPTY) { n++; } writeCell(i, ROCK, SUB.ore); st.cellRes[i] = Math.round(40 * DP.resource) || 1; ENV.account('dry-mineral', st.cellRes[i], 'user-node'); } }); if (n) ENV.account('dry-regolith', n, 'user-node'); }
  else if (kind === 'burrowers') { if (!api._lastAdd || ENV.tick - api._lastAdd > 10) { api._lastAdd = ENV.tick; api.addBurrower(x, y); } }
  else if (kind === 'stress') { if (!st.seismic) startSeismic([x, y]); }
  else if (kind === 'inspect') { toolNote = inspect(x, y); updateCard(); }
}
function inspect(x, y) {
  const i = ix(x, y), sb = ENV.substances[envSub[i]];
  let near = null, bd = 100; for (const c of crActors) if (c.dr) { const dd = Math.hypot(c.x - x, c.y - y); if (dd < bd) { bd = dd; near = c; } }
  const col = nearestColony(x, y);
  return `(${x},${y}) ${world[i] === EMPTY ? 'open' : sb?.name || 'legacy'} · cost ${costOf(i).toFixed(2)} · support ${supportAt(x, y).toFixed(2)}` +
    (st.cellRes[i] ? ` · res ${st.cellRes[i]}` : '') + (col ? ` · nearest ${col.name} store ${col.store.toFixed(0)}` : '') +
    (near ? ` · ${near.s.name} (${ROLE_NAMES[near.dr.role]}, ${near.dr.mode}, carry ${near.dr.inv.length}/${near.dr.cap}, E ${near.energy.toFixed(1)})` : '');
}

// ---------- UI card ----------
let card = null, cardStatus = null;
function buildUI(host) {
  if (card || !host) return;
  card = document.createElement('div'); card.className = 'card'; card.id = 'dryCard';
  card.innerHTML = `<div class="card-h">Crustdust · dry regolith <span class="r"><button class="btn" data-a="test" title="Build a Crustdust-like dev world on the current tank">Dev world</button></span></div>
  <div style="font-size:11px;opacity:.8;margin-bottom:4px">Experimental synthetic organisms and engineered energy sources — not a claim of native lunar life. Granular model is dimensionless.</div>
  <div id="dryStatus" style="font-size:11px;white-space:pre-wrap;margin:4px 0"></div><div id="dryRows"></div>
  <div id="dryAuthoredControls" hidden style="margin:6px 0"><label title="Keep falling loose grains out of the actual worker footprint. This can change hauling throughput."><input type="checkbox" id="dryBodyClearance"> Worker body clearance</label><div style="font-size:11px;opacity:.8">Applies to authored colonies. Falling grains respect worker bodies; routes and payloads remain physical.</div></div>
  <div class="row" style="grid-template-columns:repeat(4,1fr)">${['off', 'dig', 'fill', 'support', 'resource', 'burrowers', 'stress', 'inspect'].map(t => `<button class="btn" data-tool="${t}">${t}</button>`).join('')}</div>
  <div class="row" style="grid-template-columns:repeat(3,1fr)">${['support', 'cost', 'territory', 'paths', 'veins'].map(k => `<label><input type="checkbox" data-diag="${k}"> ${k}</label>`).join('')}<label><input type="checkbox" data-life checked> life</label></div>`;
  const rows = card.querySelector('#dryRows');
  for (const [k, label, lo, hi, stp] of DP_META) {
    const row = document.createElement('div'); row.className = 'row'; row.style.gridTemplateColumns = 'minmax(110px,1fr) 2fr 48px';
    row.innerHTML = `<span>${label}</span><input type="range" min="${lo}" max="${hi}" step="${stp}" value="${DP[k]}"><span>${DP[k]}</span>`;
    const inp = row.querySelector('input'), out = row.querySelectorAll('span')[1];
    inp.oninput = () => { api.set(k, +inp.value); out.textContent = (+inp.value).toFixed(2); };
    rows.appendChild(row);
  }
  card.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) { tool = b.dataset.tool === 'off' ? null : b.dataset.tool; card.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('active', x === b && !!tool)); toast(tool ? 'Dry tool: ' + tool + ' (click/drag in the dry region)' : 'Dry tool off'); }
    if (b.dataset.a === 'test') testScene();
  });
  card.addEventListener('change', e => {
    const t = e.target; if (t.dataset.diag) st.diag[t.dataset.diag] = t.checked;
    if (t.dataset.life !== undefined) { DP.life = t.checked ? 1 : 0; if (!t.checked) for (const c of crActors) if (c.dr) c.fade = crFadeSec; }
    if (t.id === 'dryBodyClearance') api.set('bodyClearance', t.checked ? 1 : 0);
  });
  host.appendChild(card); cardStatus = card.querySelector('#dryStatus');
  setInterval(updateCard, 700);
}
function updateCard() {
  if (!cardStatus) return;
  const authored = card.querySelector('#dryAuthoredControls');
  authored.hidden = !st.colonies.some(c => c.authored);
  card.querySelector('#dryBodyClearance').checked = !!DP.bodyClearance;
  if (!adoptedCount) { cardStatus.textContent = 'No dry region adopted. Load Lua Crustdust, or press Dev world.'; return; }
  const m = solidMass(), e = st.era;
  cardStatus.textContent = `${e ? e.label + ' · ' + Math.max(0, Math.ceil(e.dur - e.t)) + 's' : ''}  colonies ${st.colonies.map(c => c.name.split(' ')[0] + ' ' + c.store.toFixed(0) + (c.dormant ? 'z' : '')).join(' / ')}\n` +
    `matter: ${m.cells} cells + ${m.carried} carried + ${m.limbo} pending (excavated ${st.stats.excavated}, deposited ${st.stats.deposited})\n` +
    `haulage: ${st.stats.deliveryTrips} deliveries · ${st.stats.oreDelivered} mineral units · ${st.stats.localSpoilDeposits} grains placed in spoil pits\n` +
    `network ${st.edges.filter(x => x.built >= 1).length}/${st.edges.length} edges lit · pulses ${st.pulses.length} · slumped ${st.stats.slumped}` + (toolNote ? '\n' + toolNote : '');
}
ENV.on('ui', hosts => buildUI(hosts?.env || document.getElementById('envHost')));
setTimeout(() => buildUI(document.getElementById('envHost')), 0);

// ---------- dev harness: Crustdust-like world on the legacy tank ----------
const SCENE_PARAMS = {gravityMode: 0, gravSolid: .055, gravWater: .025, bankHeight: 8, soilFraction: .30, rockChance: .13, currentsOn: 0, currentStrength: 0, currentUpwell: 0,
  coolantTarget: 0, coolantTrickleOn: 0, coolantRate: 0, coolantEvapRate: 0, rainPerTick: 0, rainTicks: 0, crDrink: 0, growthMul: .60, crSpawn: .024, crCap: 70,
  crExcavateMult: 1.8, eraWipeFraction: .25, fireOn: 0, pbrAmbient: .26, pbrEmit: 1.5};
function testScene(opts = {}) {
  const vals = {...SCENE_PARAMS}; for (const k of Object.keys(vals)) if (!(k in P)) delete vals[k];
  try { applyValues(vals); } catch (err) { Object.assign(P, vals); }
  if (ENV.scene && ENV.modules.scenes) { /* a real scene is active: replace it with the dev world */ }
  ENV.legacySetup();
  world.fill(0); age.fill(0); wet.fill(0); vx.fill(0); vy.fill(0); envSub.fill(0); envProt.fill(0); envRegion.fill(0);
  crPrune(()=>false);
  const seed = opts.seed ?? 22;
  ENV.seed = seed;
  const res = populate({rng: ENV.rng(ENV.hashSeed('lua-crustdust', seed, W, H)), seed}, 0, opts);
  toast('Crustdust dev world: ' + res.colonies + ' colonies, ' + res.actors + ' burrowers.');
  return res;
}

// ---------- public API ----------
const api = {
  SUB, DP, PROF, ERAS, state: st,
  populate, adoptRegion, adoptAuthoredRegion, testScene, diag, solidMass, energyBalance,
  isDry: i => adoptedCount > 0 && regionFlag[envRegion[i]] === 1,
  set(k, v) { if (k in DP) { DP[k] = v; if (k === 'payload') for (const c of crActors) if (c.dr) c.dr.cap = Math.max(2, Math.round((PROF[c.s.id]?.cap || 12) * DP.payload)); } },
  tool(k) { tool = k || null; }, applyTool,
  startEra(id) { const k = ERAS.findIndex(e => e.id === id); if (k >= 0) eraEnter(k, true); return st.era; },
  seismic(at) { return startSeismic(at); },
  addBurrower(x, y, id) {
    const col = nearestColony(x, y); if (!col) return null;
    const t = typeById(id || ['quasarmole', 'orbitgrub', 'dustmule', 'pillarpede'][(R() * 4) | 0]); if (!t) return null;
    if (crActors.length >= P.crCap || crActors.filter(o => o.s === t).length >= t.maxCount) return null;
    const pose = findPose(t, x, y, 4); if (!pose) return null;
    const c = makeActor(t, pose[0], pose[1], 12, col.id); st.energy.imported += 12; return c;
  },
  // A3 ecology hook: dry energy gain for an actor (used if ecology delegates dry energy to us)
  energyHook(c) { return c?.dr ? {energy: c.energy, dormant: c.dr.dormant} : null; },
  // scripted helpers for tests (no hidden deletion: these drive the same code paths actors use)
  scriptDig(c, tx, ty) { if (!c.dr) initActor(c); setWay(c, [[tx, ty, -1]], 'dig', {kind: 'script', x: tx, y: ty}); },
  daylight, tempAt, nodes: () => st.nodes, edges: () => st.edges, colonies: () => st.colonies,
};
ENV.register('dry', api);
