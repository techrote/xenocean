// ============================================================================
// eras.js — A3 SPATIAL ERAS (issue #20 "Spatial era-wipe / ecological succession contract", ENV-ERA-REGIONS)
// Geographically bounded, staged succession events: preview -> ramp -> transform -> seed -> settle.
// Independent of eraWipeFraction (legacy actor retirement, crEraPlan), which keeps its meaning.
// Footprints are soft-edged masks over eligible habitat of ONE region; per-tick cell budget; protected cells,
// refuges and user sanctuaries are never touched; matter is transformed/transported with ledger records.
// ============================================================================
const eras = {};
const cfg = eras.config = {
  fraction: [.10, .25], maxFraction: .35, transition: [8, 20], recovery: [15, 45], previewSec: 2,
  cellBudget: 700,          // cells processed per tick, shared by all active events
  cooldown: 60,             // global sim-seconds between automatic events
  regionCooldown: 30,       // sim-seconds before the same region can host another event
  maxActive: 2, seedBank: .15, intensity: 1, minCells: 40, auto: true, softness: .3, legacyEra: false,
};
const PHASES = ['preview', 'ramp', 'transform', 'seed', 'settle'];
const kinds = new Map();
let events = [], nextId = 1, lastAuto = 0, lastError = null;
const regionLast = new Map(), history = [];
let owner = new Uint16Array(0), ownW = new Float32Array(0), sanct = new Uint8Array(0);
const sanctRects = [];
const eco = () => ENV.modules.ecology;
function ensure() {
  if (owner.length === N) return;
  owner = new Uint16Array(N); ownW = new Float32Array(N); sanct = new Uint8Array(N);
  for (const r of sanctRects) paintSanct(r, 1);
}
const PLANT = t => t !== SEED && t !== ROCK && crPlants.has(t);

// ---------- user sanctuary (locked, never touched by eras) ----------
function paintSanct(r, v) { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (inb(x, y)) sanct[ix(x, y)] = v; }
eras.sanctuary = {
  // cell coordinates (inclusive). Returns an id. Sanctuary is a user lock: eras never select or write these cells.
  add(x0, y0, x1, y1) {
    ensure();
    const r = {id: 's' + (sanctRects.length + 1) + '-' + ENV.tick, x0: Math.max(0, Math.min(x0, x1) | 0), y0: Math.max(0, Math.min(y0, y1) | 0),
      x1: Math.min(W - 1, Math.max(x0, x1) | 0), y1: Math.min(H - 1, Math.max(y0, y1) | 0)};
    sanctRects.push(r); paintSanct(r, 1);
    // An event already running there releases those cells immediately.
    for (const ev of events) releaseCells(ev, i => sanct[i]);
    return r.id;
  },
  addNorm(a, b, c, d) { return this.add(Math.round(a * (W - 1)), Math.round(b * (H - 1)), Math.round(c * (W - 1)), Math.round(d * (H - 1))); },
  remove(id) { const k = sanctRects.findIndex(r => r.id === id); if (k < 0) return false; sanctRects.splice(k, 1); sanct.fill(0); for (const r of sanctRects) paintSanct(r, 1); return true; },
  clear() { sanctRects.length = 0; sanct.fill(0); },
  list: () => sanctRects.map(r => ({...r})),
  has: i => !!sanct[i],
};

// ---------- region eligibility ----------
const isRefuge = reg => !reg || reg.kind === 'refuge' || reg.kind === 'sanctuary' || reg.protected || reg.policy?.refuge || reg.policy?.sanctuary || reg.policy?.eras === false;
eras.isRefuge = isRefuge;
const defaultHabitat = i => world[i] !== ROCK || (envSub[i] > 0 && (ENV.subHas(envSub[i], 'granular') || ENV.subHas(envSub[i], 'regolith')));
function buildContext(kind, regionIndex, opts) {
  ensure();
  const reg = ENV.regions[regionIndex];
  const habitat = kind.habitat || defaultHabitat;
  const mask = new Uint8Array(N), list = [];
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < N; i++) {
    if (envRegion[i] !== regionIndex || envProt[i] || sanct[i] || owner[i] || !habitat(i)) continue;
    mask[i] = 1; list.push(i);
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const rng = ENV.rng(ENV.hashSeed(ENV.seed, kind.id, regionIndex, ENV.tick, nextId));
  const fr = opts.fraction ?? kind.defaults?.fraction ?? ENV.scene?.env?.eras?.fraction ?? cfg.fraction;
  let fraction = Array.isArray(fr) ? rng.range(fr[0], fr[1]) : +fr;
  fraction = clamp(Number.isFinite(fraction) ? fraction : .15, .01, cfg.maxFraction);
  const eligible = list.length;
  const maxCells = Math.floor(eligible * cfg.maxFraction);
  const target = Math.min(maxCells, Math.max(Math.min(cfg.minCells, maxCells), Math.round(eligible * fraction)));
  return {kind, region: reg, regionIndex, rng, fraction, target, eligible, mask, cells: Int32Array.from(list),
    bbox: [x0, y0, x1, y1], opts, W, H, at: opts.x != null && opts.y != null ? {x: +opts.x, y: +opts.y} : null};
}

// ---------- footprint generators (soft-edged masks ordered for a staged sweep) ----------
function plantScore(i) {
  const x = i % W, y = (i / W) | 0; let s = 0;
  for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
    const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
    const t = world[ix(xx, yy)]; if (PLANT(t)) s += 2; else if (t === SOIL || t === SAND) s += .25;
  }
  return s;
}
function finishFootprint(ctx, sel, order) {
  // sel: [{i, d}] with d in [0,1] (0 centre, 1 edge); order: sweep order key.
  sel.sort((a, b) => order(a) - order(b));
  const n = sel.length, cells = new Int32Array(n), w = new Float32Array(n);
  const soft = ctx.opts.softness ?? cfg.softness;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let k = 0; k < n; k++) {
    const {i, d} = sel[k]; cells[k] = i;
    w[k] = d <= 1 - soft ? 1 : clamp(.12 + .88 * (1 - d) / soft, .12, 1);
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return {cells, w, n, bbox: [x0, y0, x1, y1], target: ctx.target, eligible: ctx.eligible, fraction: ctx.fraction};
}
eras.footprint = {
  // Noisy disc grown around the most "meaningful" point (plants/sediment) of the region.
  blob(ctx, o = {}) {
    if (!ctx.eligible || ctx.target < 1) return null;
    const rng = ctx.rng, score = o.score || plantScore, noise = o.noise ?? .22;
    let seed = -1;
    if (ctx.at) {
      let best = Infinity;
      for (let k = 0; k < ctx.cells.length; k += Math.max(1, (ctx.cells.length / 4000) | 0)) {
        const i = ctx.cells[k], d = Math.hypot(i % W - ctx.at.x, ((i / W) | 0) - ctx.at.y); if (d < best) { best = d; seed = i; }
      }
    } else {
      let best = -Infinity;
      for (let k = 0; k < 48; k++) { const i = ctx.cells[rng.int(ctx.cells.length)], s = score(i) + rng.float() * 2; if (s > best) { best = s; seed = i; } }
    }
    const cx = seed % W, cy = (seed / W) | 0, nz = ENV.rng(ENV.hashSeed(seed, ctx.target)).noise2;
    let R = Math.sqrt(ctx.target / Math.PI) * 1.5 + 4, sel = [];
    for (let pass = 0; pass < 5; pass++) {
      sel = [];
      const xa = Math.max(0, Math.floor(cx - R)), xb = Math.min(W - 1, Math.ceil(cx + R)), ya = Math.max(0, Math.floor(cy - R)), yb = Math.min(H - 1, Math.ceil(cy + R));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const i = x + y * W; if (!ctx.mask[i]) continue;
        const d = Math.hypot(x - cx, y - cy) * (1 + noise * 2 * (nz(x / 16, y / 16) - .5));
        sel.push({i, d});
      }
      if (sel.length >= ctx.target || (xa === 0 && ya === 0 && xb === W - 1 && yb === H - 1)) break;
      R *= 1.6;
    }
    sel.sort((a, b) => a.d - b.d); sel.length = Math.min(sel.length, ctx.target);
    const dmax = sel.length ? Math.max(1e-6, sel[sel.length - 1].d) : 1;
    for (const s of sel) { s.r = s.d; s.d = s.d / dmax; }
    return finishFootprint(ctx, sel, s => s.r);
  },
  // Wavy vertical band (front) across the region; swept from one side to the other.
  strip(ctx, o = {}) {
    if (!ctx.eligible || ctx.target < 1) return null;
    const rng = ctx.rng, [bx0, , bx1] = ctx.bbox, colN = new Int32Array(W);
    for (const i of ctx.cells) colN[i % W]++;
    let c;
    if (ctx.at) c = clamp(Math.round(ctx.at.x), bx0, bx1);
    else { let tries = 0; do { c = bx0 + rng.int(Math.max(1, bx1 - bx0 + 1)); } while (!colN[c] && ++tries < 64); }
    let lo = c, hi = c, area = colN[c];
    while (area < ctx.target && (lo > bx0 || hi < bx1)) {
      if ((rng.chance(.5) && lo > bx0) || hi >= bx1) area += colN[--lo]; else area += colN[++hi];
    }
    const m = (lo + hi) / 2, hw = Math.max(1, (hi - lo + 1) / 2), amp = o.wave ?? Math.min(8, hw * .5);
    const n1 = ENV.rng(ENV.hashSeed(c, ctx.target)).noise1, dir = rng.chance(.5) ? 1 : -1;
    const sel = [];
    for (const i of ctx.cells) {
      const x = i % W, y = (i / W) | 0, off = amp * 2 * (n1(y / 18) - .5);
      const d = Math.abs(x - (m + off)) / hw;
      if (d <= 1) sel.push({i, d, x: dir * (x - off)});
    }
    if (sel.length > ctx.target) { sel.sort((a, b) => a.d - b.d); sel.length = ctx.target; }
    const fp = finishFootprint(ctx, sel, s => s.x);
    fp.front = {x: m, halfWidth: hw, dir};
    return fp;
  },
};

// ---------- event helpers (the API a stage callback sees on `ev`) ----------
function own(ev) {
  const fp = ev.footprint;
  for (let k = 0; k < fp.n; k++) { const i = fp.cells[k]; owner[i] = ev.id; ownW[i] = fp.w[k]; }
  // boundary for the preview overlay: owned cells with a non-owned 4-neighbour
  const b = [];
  for (let k = 0; k < fp.n; k++) {
    const i = fp.cells[k], x = i % W, y = (i / W) | 0;
    if (x === 0 || x === W - 1 || y === 0 || y === H - 1 || owner[i - 1] !== ev.id || owner[i + 1] !== ev.id || owner[i - W] !== ev.id || owner[i + W] !== ev.id) b.push(i);
  }
  ev.boundary = Int32Array.from(b);
}
function releaseCells(ev, pred) {
  const fp = ev.footprint;
  for (let k = 0; k < fp.n; k++) { const i = fp.cells[k]; if (owner[i] === ev.id && (!pred || pred(i))) { owner[i] = 0; ownW[i] = 0; } }
}
function decorate(ev) {
  const fp = ev.footprint, kindId = ev.kind;
  const rand = n => ev.rng.int(n);
  ev.owns = i => owner[i] === ev.id;
  ev.weightAt = (x, y) => { x |= 0; y |= 0; if (!inb(x, y)) return 0; const i = ix(x, y); return owner[i] === ev.id ? ownW[i] : 0; };
  // Write a cell inside this footprint only (never protected/sanctuary; ecology's set() gate still applies).
  ev.write = (i, t, g = 0) => {
    if (owner[i] !== ev.id || envProt[i] || sanct[i]) return false;
    const before = world[i];
    set(i % W, (i / W) | 0, t, g);
    if (world[i] !== before) { ev.stats.writes++; return true; }
    return false;
  };
  // Retire growth: seed-bank survival, otherwise remineralised into the nutrient pool (ledger + nutrient field).
  ev.retirePlant = (i, seedBank = ev.seedBank) => {
    const t = world[i]; if (!PLANT(t) || owner[i] !== ev.id || envProt[i] || sanct[i]) return false;
    const g = gene[i], x = i % W, y = (i / W) | 0;
    if (ev.rng.float() < seedBank && g < genome.length) {
      if (ev.write(i, SEED, g)) { ENV.account('biomass', -1, 'era:' + kindId + ':to-seedbank'); ENV.account('seedbank', 1, 'era:' + kindId + ':to-seedbank'); ev.stats.seedBanked++; return true; }
      return false;
    }
    if (!ev.write(i, EMPTY)) return false;
    ENV.account('biomass', -1, 'era:' + kindId + ':remineralised');
    ENV.account('nutrient', 1, 'era:' + kindId + ':remineralised');
    try { ENV.modules.fields?.add?.('nutrient', x, y, .02); } catch (e) { /* optional peer */ }
    ev.stats.retiredPlants++;
    return true;
  };
  // Loosen sediment: give loose grains an impulse; core physics carries the actual matter (mass conserved).
  ev.loosen = (i, power = .6) => {
    const t = world[i]; if (owner[i] !== ev.id || envProt[i] || sanct[i] || (t !== SOIL && t !== SAND)) return false;
    const w = ownW[i];
    vy[i] = clamp(vy[i] - power * w * (.5 + ev.rng.float()), -P.vMaxUp, P.vMaxDown);
    vx[i] = clamp(vx[i] + (ev.rng.float() - .5) * power * w, -P.vMaxSide, P.vMaxSide);
    ev.stats.loosened++; return true;
  };
  // Process footprint cells in sweep order, paced by phase progress (centre-out for blobs, across for fronts).
  ev.sweep = (budget, fn, lead = 1.15) => {
    const goal = Math.min(fp.n, Math.ceil(Math.min(1, ev.p * lead) * fp.n));
    let used = 0;
    while (ev.cursor < goal && used < budget.left) {
      const k = ev.cursor++, i = fp.cells[k]; used++;
      if (owner[i] !== ev.id) continue;
      fn(i, fp.w[k], i % W, (i / W) | 0);
    }
    budget.use(used);
    return ev.cursor >= fp.n;
  };
  ev.actorsInside = (minW = .35) => crActors.filter(c => { if (c.dead || c.fade) return false; const x = Math.floor(c.x), y = Math.floor(c.y); return inb(x, y) && owner[ix(x, y)] === ev.id && ownW[ix(x, y)] >= minW; });
  // Migration: give a roaming leg toward the nearest side outside the footprint bbox.
  ev.migrate = c => {
    if (c.migratedBy === ev.id) return false;
    const [x0, , x1] = fp.bbox, s = c.s;
    const left = Math.max(s.ox, x0 - 6), right = Math.min(W - 1 - s.right, x1 + 6);
    c.goalX = (c.x - x0 < x1 - c.x && x0 - 6 >= s.ox) || x1 + 6 > W - 1 - s.right ? left : right;
    c.goalY = c.y; c.leg = 240; c.rest = 0; c.avoid = 0; c.migratedBy = ev.id;
    ev.stats.migrated++; return true;
  };
  ev.retire = c => { if (c.dead || c.fade) return false; c.fade = crFadeSec; c.eraRetired = true; ev.stats.retired++; ENV.account('actors', -1, 'era:' + kindId + ':retired'); return true; };
  // Reseed from the surviving margin: genomes found just outside the footprint (seed-bank dispersal).
  ev.marginGenomes = (filter) => {
    const [x0, y0, x1, y1] = fp.bbox, found = new Map();
    for (let k = 0; k < 400; k++) {
      const x = x0 - 8 + rand(x1 - x0 + 17), y = y0 - 8 + rand(y1 - y0 + 17); if (!inb(x, y)) continue;
      const i = ix(x, y), t = world[i];
      if ((PLANT(t) || t === SEED) && owner[i] !== ev.id && gene[i] < genome.length && (!filter || filter(gene[i], x, y))) found.set(gene[i], (found.get(gene[i]) || 0) + 1);
    }
    let list = [...found.keys()];
    if (!list.length) { const sg = ENV.scene?.spawn?.genomes; list = Array.isArray(sg) && sg.length ? sg.slice() : [0, 2, 3, 4, 8, 9]; if (filter) list = list.filter(g => filter(g, fp.bbox[0], fp.bbox[1])) ; }
    return list;
  };
  ev.reseed = (count, filter) => {
    const pool = ev.marginGenomes(filter); if (!pool.length) return 0;
    let placed = 0;
    for (let k = 0; k < count * 12 && placed < count; k++) {
      const j = rand(fp.n), i = fp.cells[j];
      if (fp.w[j] < .3 || owner[i] !== ev.id || (world[i] !== EMPTY && world[i] !== WATER)) continue;
      const y = (i / W) | 0; if (y + 1 >= H) continue;
      const below = world[i + W]; if (below === EMPTY || below === WATER) continue; // seeds start on a surface
      if (ev.write(i, SEED, pool[rand(pool.length)])) { placed++; ENV.account('biomass', 1, 'era:' + kindId + ':margin-dispersal'); }
    }
    ev.stats.seeded += placed; return placed;
  };
  ev.recruit = (count) => {
    let n = 0;
    for (let k = 0; k < count * 6 && n < count; k++) {
      const j = rand(fp.n), i = fp.cells[j]; if (fp.w[j] < .5 || owner[i] !== ev.id) continue;
      if (world[i] !== EMPTY && world[i] !== WATER) continue;
      if (PlayerAPI.critter(i % W, (i / W) | 0)) n++;
    }
    ev.stats.recruited += n; return n;
  };
}

// ---------- kinds ----------
eras.defineKind = (id, def) => {
  if (!def || typeof def !== 'object') throw new Error('eras.defineKind: def required');
  kinds.set(id, {id, label: def.label || id, eligible: def.eligible || (reg => !isRefuge(reg)), select: def.select || (ctx => eras.footprint.blob(ctx)),
    stages: def.stages || {}, prefer: def.prefer || [], defaults: def.defaults || {}, habitat: def.habitat || null, color: def.color || [255, 214, 120],
    onEnd: def.onEnd || null, onCancel: def.onCancel || null, description: def.description || ''});
  return kinds.get(id);
};
eras.kinds = () => [...kinds.values()].map(k => ({id: k.id, label: k.label, prefer: k.prefer, description: k.description}));

// ---------- trigger / lifecycle ----------
function pickRegion(kind, opts) {
  if (opts.region != null) {
    const idx = typeof opts.region === 'number' ? opts.region : ENV.regionById(opts.region);
    return idx >= 0 && ENV.regions[idx] ? [idx] : [];
  }
  const R = ENV.regions, out = [];
  if (opts.x != null && opts.y != null && inb(opts.x | 0, opts.y | 0)) return [envRegion[ix(opts.x | 0, opts.y | 0)]];
  for (let k = 0; k < R.length; k++) {
    const reg = R[k];
    if (k === 0 && R.length > 1 && !(reg.cells > cfg.minCells * 4)) continue;
    out.push(k);
  }
  // preferred kinds first, then by size; random tie-break
  const pref = k => kind.prefer.includes(R[k].kind) ? 0 : 1;
  const rng = ENV.rng(ENV.hashSeed(ENV.seed, 'era-region', kind.id, ENV.tick, nextId));
  const priority = new Map(out.map(k => [k, rng.float()]));
  return out.sort((a, b) => pref(a) - pref(b) || priority.get(a) - priority.get(b) || a - b);
}
function regionBusy(idx) { return events.some(e => e.region === idx); }
eras.trigger = (kindId, opts = {}) => {
  ensure(); lastError = null;
  const kind = kinds.get(kindId);
  const fail = why => { lastError = why; return null; };
  if (!kind) return fail('unknown kind ' + kindId);
  if (events.length >= (opts.maxActive ?? ENV.scene?.env?.eras?.maxActive ?? cfg.maxActive)) return fail('max active events');
  if (opts.auto && ENV.simTime - lastAuto < (ENV.scene?.env?.eras?.cooldown ?? cfg.cooldown)) return fail('global cooldown');
  ENV.recountRegions?.();
  for (const idx of pickRegion(kind, opts)) {
    const reg = ENV.regions[idx];
    if (!reg || isRefuge(reg) || !kind.eligible(reg, idx)) { lastError = 'region not eligible'; continue; }
    if (regionBusy(idx)) { lastError = 'region busy'; continue; }
    if (!opts.force && ENV.simTime - (regionLast.get(idx) ?? -Infinity) < cfg.regionCooldown && regionLast.has(idx)) { lastError = 'region cooldown'; continue; }
    const ctx = buildContext(kind, idx, opts);
    if (ctx.eligible * cfg.maxFraction < Math.min(cfg.minCells, 8) || ctx.target < 1) { lastError = 'region too small'; continue; }
    let fp = null;
    try { fp = kind.select(ctx); } catch (e) { console.warn('eras select', kindId, e); }
    if (!fp || !fp.n) { lastError = 'empty footprint'; continue; }
    return start(kind, ctx, fp, opts);
  }
  return fail(lastError || 'no eligible region');
};
function start(kind, ctx, fp, opts) {
  const rng = ctx.rng, d = kind.defaults, sc = ENV.scene?.env?.eras || {};
  const pick = (v, def) => { const x = v ?? def; return Array.isArray(x) ? rng.range(x[0], x[1]) : +x; };
  const T = clamp(pick(opts.transition, d.transition ?? sc.transition ?? cfg.transition), 2, 60);
  const Rc = clamp(pick(opts.recovery, d.recovery ?? sc.recovery ?? cfg.recovery), 0, 120);
  const pv = Math.min(cfg.previewSec, T * .2);
  const dur = {preview: pv, ramp: (T - pv) * .3, transform: (T - pv) * .4, seed: (T - pv) * .3, settle: Rc};
  const ev = {
    id: nextId++, kind: kind.id, label: kind.label, region: ctx.regionIndex, regionId: ctx.region.id, regionKind: ctx.region.kind,
    phase: 'preview', phaseIndex: 0, t: 0, pt: 0, p: 0, dur, transition: T, recovery: Rc, total: T + Rc,
    intensity: clamp(opts.intensity ?? d.intensity ?? sc.intensity ?? cfg.intensity, 0, 2), seedBank: clamp(opts.seedBank ?? d.seedBank ?? cfg.seedBank, 0, 1),
    rng, auto: !!opts.auto, footprint: fp, cursor: 0, level: 0, s: {}, startedAt: ENV.simTime, startTick: ENV.tick,
    stats: {writes: 0, retiredPlants: 0, seedBanked: 0, seeded: 0, recruited: 0, loosened: 0, retired: 0, migrated: 0, budgetUsed: 0, budgetPeak: 0, ticks: 0},
    pre: new Uint8Array(fp.n),
  };
  for (let k = 0; k < fp.n; k++) ev.pre[k] = world[fp.cells[k]];
  ev.preActorsInside = 0;
  own(ev); decorate(ev);
  ev.preActorsInside = ev.actorsInside(0).length;
  events.push(ev);
  regionLast.set(ctx.regionIndex, ENV.simTime);
  if (opts.auto) lastAuto = ENV.simTime;
  // Optional coupling to the legacy actor-role era (its eraWipeFraction semantics are unchanged).
  if ((opts.legacyEra ?? sc.legacyEra ?? cfg.legacyEra) && P.eraOn && P.crOn && typeof crEra !== 'undefined' && crEra) {
    crEraEnter((crEra.index + 1) % crEraRows.length); ev.legacyEra = crEraRows[crEra.index].id;
  }
  if (opts.announce !== false) crEraNotice?.('Local succession: ' + kind.label + (ctx.region.name ? ' — ' + ctx.region.name : ''));
  ENV.emit('eraStart', ev);
  return ev;
}
function changedCount(ev) { const fp = ev.footprint; let n = 0; for (let k = 0; k < fp.n; k++) if (world[fp.cells[k]] !== ev.pre[k]) n++; return n; }
function summary(ev, cells = false) {
  const fp = ev.footprint, out = {
    id: ev.id, kind: ev.kind, label: ev.label, region: ev.regionId, regionIndex: ev.region, phase: ev.phase, t: +ev.t.toFixed(2), total: +ev.total.toFixed(2),
    progress: +(ev.t / ev.total).toFixed(3), dur: Object.fromEntries(Object.entries(ev.dur).map(([k, v]) => [k, +v.toFixed(2)])), intensity: ev.intensity, auto: ev.auto,
    footprint: {selected: fp.n, target: fp.target, eligible: fp.eligible, fraction: +(fp.n / Math.max(1, fp.eligible)).toFixed(3), bbox: fp.bbox, boundary: ev.boundary?.length || 0},
    changed: ev.finalChanged ?? changedCount(ev), actors: {inside0: ev.preActorsInside, retired: ev.stats.retired, migrated: ev.stats.migrated, recruited: ev.stats.recruited},
    stats: {...ev.stats}, budget: {perTick: cfg.cellBudget, used: ev.stats.budgetUsed, peak: ev.stats.budgetPeak}, legacyEra: ev.legacyEra || null, state: ev.state || 'active',
  };
  if (cells) { out.cells = Array.from(fp.cells); out.weights = Array.from(fp.w, v => +v.toFixed(2)); }
  return out;
}
function finish(ev, state) {
  ev.state = state; ev.finalChanged = changedCount(ev); ev.endedAt = ENV.simTime;
  try { (state === 'done' ? kinds.get(ev.kind)?.onEnd : kinds.get(ev.kind)?.onCancel)?.(ev); } catch (e) { console.warn('eras end', e); }
  for (const off of ev.cleanup || []) try { off(); } catch (e) { /* ignore */ }
  releaseCells(ev);
  const s = summary(ev, true);
  history.unshift(s); history.length = Math.min(history.length, 12);
  events = events.filter(e => e !== ev);
  ENV.emit('eraEnd', ev, state);
  return s;
}
eras.cancel = (id, why = 'cancelled') => { const ev = events.find(e => e.id === id); return ev ? finish(ev, why) : null; };
eras.cancelAll = (why = 'cancelled') => { for (const ev of events.slice()) finish(ev, why); events = []; };
eras.active = () => events.map(e => summary(e));
eras.inspect = (id, o = {}) => {
  if (id == null) return {config: {...cfg}, active: events.map(e => summary(e, !!o.cells)), history: history.map(h => o.cells ? h : {...h, cells: undefined, weights: undefined}),
    kinds: eras.kinds(), sanctuary: eras.sanctuary.list(), lastError, lastAuto, cooldownLeft: Math.max(0, (ENV.scene?.env?.eras?.cooldown ?? cfg.cooldown) - (ENV.simTime - lastAuto))};
  const ev = events.find(e => e.id === id);
  return ev ? summary(ev, o.cells !== false) : history.find(h => h.id === id) || null;
};
eras.lastError = () => lastError;
eras.ownerAt = i => owner[i] || 0;
eras.history = () => history.slice();

// ---------- per-tick driver ----------
function tick(dt) {
  if (!events.length) return;
  const share = Math.max(16, Math.floor(cfg.cellBudget / events.length));
  for (const ev of events.slice()) {
    if (owner.length !== N) { finish(ev, 'cancelled'); continue; }
    ev.t += dt; ev.pt += dt; ev.stats.ticks++;
    let phase = PHASES[ev.phaseIndex];
    while (ev.pt >= ev.dur[phase] && ev.phaseIndex < PHASES.length) {
      ev.pt -= ev.dur[phase]; ev.phaseIndex++; ev.cursor = 0;
      if (ev.phaseIndex >= PHASES.length) break;
      phase = PHASES[ev.phaseIndex];
    }
    if (ev.phaseIndex >= PHASES.length) { finish(ev, 'done'); continue; }
    ev.phase = phase; ev.p = ev.dur[phase] > 0 ? clamp(ev.pt / ev.dur[phase], 0, 1) : 1;
    ev.level = phase === 'preview' ? 0 : phase === 'ramp' ? ev.p : phase === 'settle' ? 1 - .5 * ev.p : 1;
    const budget = {left: share, used: 0, use(n) { n = Math.max(0, n | 0); this.left = Math.max(0, this.left - n); this.used += n; }};
    const fn = kinds.get(ev.kind)?.stages?.[phase];
    let r;
    try { r = fn ? fn(ev, dt, budget) : undefined; } catch (e) { console.warn('eras stage', ev.kind, phase, e); r = 'abort'; }
    ev.stats.budgetUsed += budget.used; ev.stats.budgetPeak = Math.max(ev.stats.budgetPeak, budget.used);
    if (r === 'abort') { finish(ev, 'aborted'); continue; }
    if (r === 'done' && phase !== 'preview') { ev.pt = ev.dur[phase]; }   // skip to the next phase on the next tick
  }
}

// ---------- scheduler (scene.env.eras = {kinds, fraction, cooldown, transition, recovery, maxActive, legacyEra, auto}) ----------
let autoCheck = 0;
function schedule() {
  const sc = ENV.scene?.env?.eras;
  if (!sc || sc.auto === false || !cfg.auto || !ENV.features.mecha || paused) return;
  if (++autoCheck % 30) return;
  if (ENV.simTime - lastAuto < (sc.cooldown ?? cfg.cooldown)) return;
  // Respect the Player director's admission gate (3 live events) and our own concurrency cap.
  const live = (typeof Player !== 'undefined' && Player?.active?.().length) || 0;
  if (live + events.length >= 3 || events.length >= (sc.maxActive ?? 1)) return;
  const list = (sc.kinds || []).filter(k => kinds.has(k));
  if (!list.length) return;
  const rng = ENV.rng(ENV.hashSeed(ENV.seed, 'eras-auto', ENV.tick));
  const order = list.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = rng.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  for (const k of order) if (eras.trigger(k, {auto: true})) return;
  lastAuto = ENV.simTime - (sc.cooldown ?? cfg.cooldown) * .5;  // nothing eligible: retry after half a cooldown
}

// ---------- built-in generic kinds ----------
const sweepActors = (ev, retireShare, intolerant) => {
  if (ev.s.actorsDone) return;
  ev.s.actorsDone = true;
  const inside = ev.actorsInside(.35), live = crActors.filter(c => !c.dead && !c.fade).length;
  let budget = Math.floor(inside.length * clamp(retireShare, 0, .6));
  for (const c of inside) {
    const bad = intolerant ? intolerant(c) : true;
    if (bad && budget > 0 && live - ev.stats.retired > 4 && ev.rng.float() < ev.intensity * .8) { ev.retire(c); budget--; }
    else ev.migrate(c);
  }
};
eras.defineKind('thermal-front', {
  label: 'Thermal front shift', prefer: ['thermal-front', 'ice-band', 'shore', 'vent'], color: [255, 150, 90],
  description: 'Shifts the local temperature/light front across a wavy strip; intolerant growth retires and tolerant margin genomes recolonise.',
  select: ctx => eras.footprint.strip(ctx),
  stages: {
    preview(ev) {
      if (ev.s.mods) return;
      const E = eco(); ev.s.shift = (ev.s.sign ??= ev.rng.float() < .5 ? 1 : -1) * .35 * ev.intensity;
      const wt = (x, y) => ev.weightAt(x, y) * ev.level;
      ev.s.mods = E ? [E.addModifier('temp', (x, y) => ev.s.shift * wt(x, y)), E.addModifier('light', (x, y) => -.25 * ev.intensity * wt(x, y))] : [];
      ev.cleanup = (ev.cleanup || []).concat(ev.s.mods);
    },
    ramp(ev, dt, budget) {
      // mobile actors start leaving the front; optional field coupling (temp source inside the strip)
      for (const c of ev.actorsInside(.5)) if (ev.rng.float() < .02) ev.migrate(c);
      const F = ENV.modules.fields;
      if (F?.active && F.add && ENV.tick % 10 === 0) ev.sweep(budget, (i, w, x, y) => { if ((x & 3) === 0 && (y & 3) === 0) try { F.add('temp', x, y, ev.s.shift * w * .02); } catch (e) { /* optional */ } }, 1);
    },
    transform(ev, dt, budget) {
      const E = eco();
      sweepActors(ev, .35, c => { const prof = ENV.speciesProfiles.get(c.s.id); return E ? !E.tolerates(prof, c.x, c.y) : true; });
      return ev.sweep(budget, (i, w, x, y) => {
        if (!PLANT(world[i])) return;
        const prof = E?.profile(gene[i]);
        const bad = E && prof ? !E.tolerates(prof, x, y) : ev.rng.float() < .5;
        if (bad && ev.rng.float() < w * ev.intensity) ev.retirePlant(i);
      }) ? 'done' : undefined;
    },
    seed(ev) {
      if (ev.s.seeded) return;
      ev.s.seeded = true;
      const E = eco();
      ev.reseed(Math.max(3, Math.min(14, Math.ceil(ev.footprint.n / 600))), E ? (g, x, y) => E.tolerates(E.profile(g), x, y) : null);
    },
    settle(ev) { if (!ev.s.recruited && ev.p > .3) { ev.s.recruited = true; ev.recruit(2); } },
  },
});
eras.defineKind('disturbance-patch', {
  label: 'Disturbance patch', prefer: ['vent', 'tunnel-catchment', 'shore', 'zone', 'world'], color: [130, 210, 255],
  description: 'Soft local disturbance: sediment is loosened and transported by physics, growth retires (seed bank kept), margin genomes reseed.',
  select: ctx => eras.footprint.blob(ctx),
  stages: {
    ramp(ev, dt, budget) {
      if (!ev.s.warned) { ev.s.warned = true; for (const c of ev.actorsInside(.5)) if (ev.rng.float() < .6) ev.migrate(c); }
      ev.sweep(budget, (i, w) => { if (ev.rng.float() < .25 * ev.intensity) ev.loosen(i, .35); });
    },
    transform(ev, dt, budget) {
      sweepActors(ev, .3);
      return ev.sweep(budget, (i, w) => {
        const t = world[i];
        if (PLANT(t)) { if (ev.rng.float() < w * .9 * ev.intensity) ev.retirePlant(i); }
        else if (t === SOIL || t === SAND) { if (ev.rng.float() < .35 * ev.intensity) ev.loosen(i, .55); }
      }) ? 'done' : undefined;
    },
    seed(ev) { if (!ev.s.seeded) { ev.s.seeded = true; ev.reseed(Math.max(3, Math.min(12, Math.ceil(ev.footprint.n / 700)))); } },
    settle(ev) { if (!ev.s.recruited && ev.p > .25) { ev.s.recruited = true; ev.recruit(2); } },
  },
});
eras.defineKind('recolonise', {
  label: 'Recolonisation', prefer: ['refuge-margin', 'zone', 'world'], color: [150, 255, 160],
  description: 'Gentle succession: no clearing; seeds from the margin and recruits admitted species into a sparse patch.',
  select: ctx => eras.footprint.blob(ctx, {score: i => -plantScore(i)}),
  stages: {
    seed(ev) { if (!ev.s.seeded) { ev.s.seeded = true; ev.reseed(Math.max(4, Math.min(16, Math.ceil(ev.footprint.n / 400)))); ev.recruit(3); } },
  },
});

// ---------- overlay: soft footprint boundary during preview/ramp, fading afterwards ----------
function tintCanvas(ev) {
  if (ev.tint !== undefined) return ev.tint;
  const [x0, y0, x1, y1] = ev.footprint.bbox, w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w <= 0 || h <= 0 || typeof document === 'undefined') return ev.tint = null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), col = kinds.get(ev.kind)?.color || [255, 214, 120];
  const fp = ev.footprint;
  for (let k = 0; k < fp.n; k++) {
    const i = fp.cells[k], x = i % W - x0, y = ((i / W) | 0) - y0, o = 4 * (x + y * w);
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = Math.round(255 * fp.w[k]);
  }
  g.putImageData(img, 0, 0);
  return ev.tint = c;
}
ENV.on('overlay', (ctx, scale) => {
  if (!events.length || !ctx) return;
  const reduced = ENV.features.reducedFlash;
  for (const ev of events) {
    const col = kinds.get(ev.kind)?.color || [255, 214, 120];
    const pulse = reduced ? 1 : .75 + .25 * Math.sin(ENV.simTime * 4);
    const a = ev.phase === 'preview' ? .5 * pulse : ev.phase === 'ramp' ? .35 : ev.phase === 'settle' ? .12 * (1 - ev.p) : .2;
    if (a <= .01) continue;
    const tint = tintCanvas(ev);
    if (tint) {
      ctx.save(); ctx.globalAlpha = a * .35; ctx.imageSmoothingEnabled = true;
      const [x0, y0] = ev.footprint.bbox; ctx.drawImage(tint, x0 * scale, y0 * scale, tint.width * scale, tint.height * scale); ctx.restore();
    }
    if (ev.phase === 'preview' || ev.phase === 'ramp') {
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(a * .9).toFixed(3)})`;
      const b = ev.boundary, sz = Math.max(1, scale * .6), step = b.length > 6000 ? 2 : 1;
      for (let k = 0; k < b.length; k += step) { const i = b[k]; ctx.fillRect((i % W) * scale + (scale - sz) / 2, ((i / W) | 0) * scale + (scale - sz) / 2, sz, sz); }
    }
  }
});

// ---------- lifecycle wiring ----------
ENV.on('postStep', dt => { tick(dt); schedule(); }, 20);
ENV.on('sceneUnload', () => eras.cancelAll('scene-switch'));
ENV.on('alloc', () => { eras.cancelAll('resize'); owner = new Uint16Array(0); sanctRects.length = 0; ensure(); });
ENV.on('sceneLoaded', () => { lastAuto = ENV.simTime; regionLast.clear(); nextId = 1; autoCheck = 0; });
ENV.on('reset', () => { lastAuto = ENV.simTime; regionLast.clear(); nextId = 1; autoCheck = 0; });

// ---------- dev harness: regions on the legacy tank (scenes absent in this tree) ----------
// eras.dev.legacyRegions({dryLeft, contain, wall, refuge, scene}) defines 'left'/'right' halves (+ optional central
// protected ROCK wall) and a 'refuge' box, writes envRegion, and optionally installs a stand-in scene object.
eras.dev = {
  legacyRegions(o = {}) {
    ensure();
    if (o.scene) { ENV.scene = {id: 'dev-harness', dev:true, name: 'Dev harness (legacy tank)', policy: o.scenePolicy || {}, env: {eras: o.eras || {kinds: ['thermal-front', 'disturbance-patch', 'recolonise'], cooldown: 20}}, spawn: o.spawn || {}}; ENV.policy = {...(o.scenePolicy || {})}; }
    ENV.resetRegions();
    const mid = W >> 1;
    const L = ENV.defineRegion({id: 'left', name: 'Left basin', kind: o.leftKind || 'zone', bbox: [0, 0, .5, 1], policy: {...(o.dryLeft ? {dry: true, liquidAllowed: false, aquaticSpawn: false} : {}), containment: !!o.contain}});
    const R = ENV.defineRegion({id: 'right', name: 'Right basin', kind: o.rightKind || 'thermal-front', bbox: [.5, 0, 1, 1], policy: {containment: !!o.contain}});
    const rx0 = Math.round(W * .78), rx1 = W - 4, ry0 = Math.round(H * .55), ry1 = H - 1;
    const F = o.refuge === false ? -1 : ENV.defineRegion({id: 'refuge', name: 'Refuge', kind: 'refuge', bbox: [rx0 / W, ry0 / H, rx1 / W, 1], policy: {containment: !!o.contain, refuge: true}});
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ix(x, y);
      envRegion[i] = F >= 0 && x >= rx0 && x <= rx1 && y >= ry0 && y <= ry1 ? F : x < mid ? L : R;
    }
    if (o.wall) for (let y = 0; y < H; y++) for (let dx = -1; dx <= 0; dx++) {
      const i = ix(mid + dx, y); world[i] = ROCK; envSub[i] = ENV.SUB.BEDROCK; envProt[i] = 1; age[i] = wet[i] = 0; vx[i] = vy[i] = 0;
    }
    ENV.recountRegions(); ENV.modules.ecology?.refresh();
    if (o.scene) ENV.emit('sceneLoaded', ENV.scene);
    return {left: L, right: R, refuge: F, mid};
  },
  layers: () => ({vx, vy, age, sun, wet, gene}),   // core arrays not exposed on XO (tests)
  clear() { ENV.legacySetup(); ENV.modules.ecology?.refresh(); },
};
ENV.register('eras', eras);
