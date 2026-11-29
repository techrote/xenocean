// ============================================================================
// fluids.js — workstream C2: critical fluids & environmental thermodynamics
// (issue #20 §7 TOI-270 d R1/R2/F1/F2/M1/M2 + "TOI fluid solver" contract; #21 chamber D).
//
// HONEST SCOPE: a physically-inspired, dimensionless approximation. Temperatures, pressures and densities are
// normalised illustrative units (critical point of each profile at P=1, rho=rhoc). It is NOT a planetary equation of
// state and the TOI-270 d mixture curve is invented for illustration (not pure-water or pure-CO2 coordinates).
//
// Model (per adopted "domain" = a sealed region or a whole scene):
//  * Liquid    = WATER cells inside the domain (1 cell = 1 mass unit). Composition is kept in envSub (profile liquid sub).
//  * Gas mass  = coarse field gm (cs=4) in the same mass units; gw = its condensable (heavy, H2O-like) part.
//                In a coarse cell flagged subcritical gm is "vapour (+ non-condensable carrier)"; flagged supercritical it is
//                the single-phase "continuum". Same array => mass is continuous across the regime transition by construction.
//  * Ice       = ROCK cells with a meltable substance (optional freeze/melt), counted as the solid reservoir.
//  * Carried   = liquid drunk by actors inside a closed domain (legacy crDrinkTick), kept in the ledger.
//  * Temperature = fields.temp when the fields module exposes a compatible cs=4 grid, otherwise an own coarse array.
//  Phase changes are rate-limited (kinetics accumulators) and driven by T / pressure-proxy vs a Clausius-Clapeyron-like
//  coexistence curve with hysteresis; evaporation consumes and condensation releases a latent-heat proxy. Above the
//  (composition-dependent) critical temperature liquid dissolves into the continuum without latent heat; on cooling back
//  the continuum becomes supersaturated vapour that nucleates droplets (fog -> rain-out), so the interface re-forms only
//  in the two-phase region. Convection: Boussinesq-style vorticity/stream-function on the coarse grid (buoyancy from
//  temperature and, in the continuum, density anomalies). Hydrostatic-like column relaxation gives gentle stratification.
// ============================================================================
const CS = 4;
const VERSION = 1;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sq = v => v * v;

// ---------- substances & composition profiles ----------
const SUBK = {
  co2: ENV.defineSubstance('co2_fluid', {name: 'CO2-analogue liquid (demo only)', type: WATER, rgb: [150, 176, 198], mix: .55, tags: ['liquid', 'demo']}),
  hcIce: ENV.defineSubstance('hc_ice', {name: 'hydrocarbon frost analogue', type: ROCK, rgb: [150, 130, 96], tags: ['ice', 'solid', 'meltable']}),
  cond: ENV.defineSubstance('h2o_condensate', {name: 'water-rich condensate (mixture branch)', type: WATER, rgb: [30, 54, 96], mix: .55, tags: ['liquid']}),
  vessel: ENV.defineSubstance('fluid_vessel', {name: 'sealed test vessel wall', type: ROCK, rgb: [78, 86, 98], tags: ['solid', 'structure'], grain: .03}),
};
ENV.modules.renderBase?.rebuild?.();

// Tc/rhoc define the illustrative critical point (P normalised so Pc = 1). B = coexistence steepness, L = latent proxy,
// Tf = freezing point (0 = no ice), mixA/mw = mixture critical-curve and molar-mass factors (H2/H2O branch only).
const PROFILES = {
  water: {key: 'water', name: 'water (illustrative)', liquidSub: 0, iceSub: ENV.SUB.ICE, Tc: .72, rhoc: .35, B: 6.2, L: .5, Lf: .3, Tf: .3, mixA: 1, mw: 0,
    liqRGB: [38, 92, 150], gasRGB: [176, 200, 222], deepRGB: [28, 60, 104], upRGB: [120, 150, 196]},
  brine: {key: 'brine', name: 'brine (illustrative)', liquidSub: ENV.SUB.BRINE, iceSub: ENV.SUB.BRINE_ICE, Tc: .75, rhoc: .37, B: 6.4, L: .52, Lf: .28, Tf: .24, mixA: 1, mw: 0,
    liqRGB: [38, 92, 128], gasRGB: [170, 196, 214], deepRGB: [26, 60, 90], upRGB: [110, 146, 180]},
  hydrocarbon: {key: 'hydrocarbon', name: 'methane/ethane analogue', liquidSub: ENV.SUB.HYDROCARBON, iceSub: SUBK.hcIce, Tc: .52, rhoc: .3, B: 5.2, L: .38, Lf: .2, Tf: .12, mixA: 1, mw: 0,
    liqRGB: [72, 54, 34], gasRGB: [176, 150, 110], deepRGB: [60, 44, 30], upRGB: [150, 126, 90]},
  co2: {key: 'co2', name: 'CO2-inspired demo (pure-CO2 mode only: ~31°C / 74 bar)', liquidSub: SUBK.co2, iceSub: 0, Tc: .62, rhoc: .47, B: 7, L: .42, Lf: 0, Tf: 0, mixA: 1, mw: 0,
    liqRGB: [150, 176, 198], gasRGB: [196, 204, 212], deepRGB: [150, 168, 186], upRGB: [182, 190, 200],
    label: {T: t => (31 + (t - .62) * 180).toFixed(0) + '°C*', P: p => (74 * p).toFixed(0) + ' bar*'}},
  h2h2o: {key: 'h2h2o', name: 'H2/H2O mixture (hypothetical, invented critical curve)', liquidSub: SUBK.cond, iceSub: ENV.SUB.ICE, Tc: .72, rhoc: .35, B: 6.2, L: .5, Lf: .3, Tf: .3, mixA: .5, mw: 1.5,
    liqRGB: [24, 44, 84], gasRGB: [118, 108, 168], deepRGB: [18, 34, 74], upRGB: [92, 70, 146]},
};
const Rg = p => 1 / (p.rhoc * p.Tc);                                   // so that P(rhoc, Tc) = 1
const psat = (p, t) => Math.exp(p.B * (1 - p.Tc / (t < .05 ? .05 : t))); // coexistence curve (T < Tce)
const tce = (p, x) => p.mixA >= 1 ? p.Tc : p.Tc * (p.mixA + (1 - p.mixA) * Math.pow(clamp01(x), .3));
const molar = (p, x) => 1 + p.mw * x;

// ---------- configuration (dimensionless; exposed for tuning/tests) ----------
const cfg = {
  every: 0,          // fluid tick cadence (0 = auto: 1 below 150k cells, 2 above); rates scale with cadence
  lowRes: false,     // force cadence 3 + cheaper rendering
  view: 'normal',    // normal | phase | density | temperature
  opal: true,        // cosmetic critical-opalescence approximation
  panel: false,      // phase-diagram panel (also shown when ENV.features.diagnostics > 0)
  hSc: .015,         // relative hysteresis band around Tce for the coarse-cell regime flag
  ke: .045,          // evaporation kinetics (per surface cell, per tick, at full undersaturation)
  kHet: .05, kHom: .018, hHet: .03, hHom: .2,   // condensation kinetics / supersaturation thresholds
  kFreeze: .03,
  dT: .12, gT: .08, gR: .03, damp: .035, iters: 10, maxV: .22,
  K: .018, rSc: .03, rSub: .015, nudge: .02,
  convBudget: 4000,  // max cell conversions per fluid tick (all domains)
};

// ---------- coarse state ----------
let fw = 0, fh = 0, NC = 0;
let dom, open, liq, ice, surf, wall, sc;          // Uint8
let gm, gw, sol, dm, dw, ds;                       // Float64 (mass)
let ownT, Tn, evA, cdA, psi, om, u, v, bb, cmp;    // Float32
let T = null;                                      // active temperature array (fields.temp or ownT)
let rA, rR, rG, rB, rO, rN;                        // render scratch (Float32)
const D = [null];                                  // domains, index = value in regionDom
const regionDom = new Uint8Array(256);
const meltTab = new Uint8Array(256);
let rs = 0x9e3779b9;                               // module rng (xorshift32, reseeded per scene/test)
const rnd = () => { rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; return (rs >>> 0) / 4294967296; };
const rint = n => (rnd() * n) | 0;
const G = {on: false, inStep: false, inDrink: false, tick: 0, ms: 0, scanMs: 0, physMs: 0, renderMs: 0};

function rebuildMeltTab() { meltTab.fill(0); for (const s of ENV.substances) { const tg = s.tags; if (tg && (tg.has ? tg.has('meltable') : tg.includes?.('meltable'))) meltTab[s.id] = 1; } } // env-core's {...desc} spread leaves tags as an Array
rebuildMeltTab();

function alloc() {
  const saved = G.remap || (D.length > 1 ? D.map(d => d && d.cellsArr ? {gas: sumOver(d, gm), wat: sumOver(d, gw), sol: sumOver(d, sol), total: (d.liq || 0) + (d.ice || 0) + sumOver(d, gm) + d.lg.carried} : null) : null);
  fw = Math.ceil(W / CS); fh = Math.ceil(H / CS); NC = fw * fh;
  const U8 = () => new Uint8Array(NC), F64 = () => new Float64Array(NC), F32 = () => new Float32Array(NC);
  dom = U8(); open = U8(); liq = U8(); ice = U8(); surf = U8(); wall = U8(); sc = U8();
  gm = F64(); gw = F64(); sol = F64(); dm = F64(); dw = F64(); ds = F64();
  ownT = F32(); Tn = F32(); evA = F32(); cdA = F32(); psi = F32(); om = F32(); u = F32(); v = F32(); bb = F32(); cmp = F32().fill(1);
  rA = F32(); rR = F32(); rG = F32(); rB = F32(); rO = F32(); rN = F32();
  ownT.fill(.5); resolveT();
  // grid resize: the world layers are copied after this event, so the remap runs on the next fluid tick
  if (saved) G.remap = saved;
}
// Mass-conserving remap of gas/solute after a resize; cropped liquid is reported as an external (resize) flux.
function remapDomains() {
  const saved = G.remap;
  // A resize can put two formerly disjoint domains into one coarse cell.
  // This representation cannot share coarse storage: release affected domains
  // explicitly (including the saved gas/solute ledger) rather than drop cells.
  const conflicts = mixedDomains();
  for (const idx of conflicts) { console.warn('fluids: resize invalidated coarse domain ' + idx); release(idx); }
  G.remap = null; rebuildMask();
  for (const d of D) if (d) {
    const s = saved[d.idx]; scanDomain(d, 0, true);
    if (!s) continue;
    if (!d.cellsArr.length) { accountRelease(d, s.gas, s.wat, s.sol, 'resize-empty'); release(d.idx); continue; }
    let vol = 0; for (const c of d.cellsArr) vol += gasVol(c);
    for (const c of d.cellsArr) { const f = vol > 0 ? gasVol(c) / vol : 1 / d.cellsArr.length; gm[c] = s.gas * f; gw[c] = s.wat * f; sol[c] = s.sol * f; T[c] = d.Tm || .5; sc[c] = T[c] > tce(d.p, s.gas > 0 ? s.wat / s.gas : d.x0) ? 1 : 0; }
    d.tracers = d.tracers === undefined ? undefined : null;
    const now = stats(d), dlt = now.total - (s.total ?? now.total);
    if (dlt) { d.lg.external += dlt; ENV.account('fluid', dlt, 'resize:' + d.id); }
    d.last = stats(d);
  }
}
function resolveT() {
  const f = ENV.modules.fields;
  const ft = f && f.cs === CS && f.fw === fw && f.fh === fh && f.has?.('temp') ? f.get('temp') : null;
  T = ft && ft.length === NC ? ft : ownT;
}
const gasVol = c => { const o = open[c] - liq[c]; return o > .5 ? o : .5; };
function sumOver(d, arr) { let s = 0; for (const c of d.cellsArr) s += arr[c]; return s; }

// ---------- domain membership ----------
// Coarse storage has one owner. Reject intersecting domains before mutating any state.
function mixedDomains(candidate = null, ignore = 0) {
  const conflicts = new Set();
  const selected = candidate && new Set(candidate);
  for (let cy = 0; cy < fh; cy++) for (let cx = 0; cx < fw; cx++) {
    const owners = new Set();
    for (let y = cy * CS; y < Math.min(H,(cy+1)*CS); y++) for (let x = cx * CS; x < Math.min(W,(cx+1)*CS); x++) {
      const i = x + y * W; if (envProt[i]) continue;
      const r = envRegion[i], k = selected?.has(r) ? -1 : regionDom[r];
      if (k && k !== ignore) owners.add(k);
    }
    if (owners.size > 1) for (const k of owners) conflicts.add(k);
  }
  return conflicts;
}
function rebuildMask() {
  dom.fill(0);
  for (const d of D) if (d) d.cells = [];
  for (let cy = 0; cy < fh; cy++) for (let cx = 0; cx < fw; cx++) {
    const c = cx + cy * fw, x0 = cx * CS, y0 = cy * CS, x1 = Math.min(W, x0 + CS), y1 = Math.min(H, y0 + CS);
    let best = 0;
    for (let y = y0; y < y1 && !best; y++) for (let x = x0; x < x1; x++) { const i = x + y * W; if (envProt[i]) continue; const k = regionDom[envRegion[i]]; if (k) { best = k; break; } }
    if (best && D[best]) { dom[c] = best; D[best].cells.push(c); }
  }
  for (const d of D) if (d) {
    d.cellsArr = Int32Array.from(d.cells); d.cells = null;
    let a = fw, b = fh, e = -1, f = -1;
    for (const c of d.cellsArr) { const cx = c % fw, cy = (c - cx) / fw; if (cx < a) a = cx; if (cy < b) b = cy; if (cx > e) e = cx; if (cy > f) f = cy; }
    d.cb = [a, b, e, f]; d.bbox = [a * CS, b * CS, Math.min(W, (e + 1) * CS), Math.min(H, (f + 1) * CS)];
    d.Hs = Math.max(4, .9 * (f - b + 1));
  }
  for (let c = 0; c < NC; c++) if (!dom[c]) { psi[c] = om[c] = u[c] = v[c] = 0; }
}
const memberDom = i => envProt[i] ? 0 : regionDom[envRegion[i]];

// ---------- scan: counts + rate-limited phase conversions (the only place cells change phase) ----------
const eC = new Int32Array(8), sC = new Int32Array(6), wC = new Int32Array(4), iC = new Int32Array(4);
function scanDomain(d, k, countOnly) {
  const p = d.p, cells = d.cellsArr, di = d.idx, lsub = p.liquidSub, Lh = p.L, Lf = p.Lf;
  let L = 0, I = 0, conv = d._conv = 0, ev = 0, cd = 0, ds_ = 0, fz = 0, ml = 0;
  const nud = cfg.nudge * CS;
  for (let n = 0; n < cells.length; n++) {
    const c = cells[n], cx = c % fw, cy = (c - cx) / fw, x0 = cx * CS, y0 = cy * CS, x1 = Math.min(W, x0 + CS), y1 = Math.min(H, y0 + CS);
    const Tc_ = T[c], isSc = !countOnly && sc[c] === 1;
    const wantFreeze = !countOnly && p.Tf > 0 && p.iceSub && Tc_ < p.Tf * .96, wantMelt = !countOnly && p.Tf > 0 && Tc_ > p.Tf * 1.04;
    let o = 0, l = 0, ic = 0, s = 0, wa = 0, ne = 0, ns = 0, nw = 0, ni = 0;
    const ux = clamp(u[c] * nud, -.02, .02), vy_ = clamp(v[c] * nud, -.02, .02);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = x + y * W;
      if (envProt[i] || regionDom[envRegion[i]] !== di) { wa = 1; continue; }
      const t = world[i];
      if (t === EMPTY) { o++; if (ne < 8) eC[ne++] = i; else { const j = rint(o); if (j < 8) eC[j] = i; } }
      else if (t === WATER) {
        o++;
        if (isSc && G.budget > 0) { // supercritical: liquid is part of the single continuum (no latent heat)
          world[i] = EMPTY; envSub[i] = 0; vx[i] = vy[i] = 0; gm[c] += 1; gw[c] += 1; G.budget--; ds_++; continue;
        }
        l++;
        const up = i - W;
        if (y > 0 && world[up] === EMPTY && !envProt[up] && regionDom[envRegion[up]] === di) {
          s++; if (ns < 6) sC[ns++] = i; else { const j = rint(s); if (j < 6) sC[j] = i; }
          // drainage/levelling: legacy water does not spread on flat ground in down-gravity, so free-surface cells in a
          // domain get a sideways push toward an open neighbour (hydrostatic levelling, mass-neutral)
          if (!countOnly) { const a = x > 0 && world[i - 1] === EMPTY && !envProt[i-1] && memberDom(i-1) === di, b = x < W - 1 && world[i + 1] === EMPTY && !envProt[i+1] && memberDom(i+1) === di; if (a || b) vx[i] = (a && b ? (rnd() < .5 ? -1 : 1) : a ? -1 : 1) * .35; }
        }
        if (wantFreeze && nw < 4) { const a = x > 0 ? world[i - 1] : ROCK, b = x < W - 1 ? world[i + 1] : ROCK, e = y < H - 1 ? world[i + W] : ROCK; if ((a !== EMPTY && a !== WATER) || (b !== EMPTY && b !== WATER) || (e !== EMPTY && e !== WATER)) wC[nw++] = i; }
        if (!countOnly) { vx[i] += ux; vy[i] += vy_; }
      } else if (t === ROCK && meltTab[envSub[i]]) { ic++; if (wantMelt && ni < 4) iC[ni++] = i; }
      else wa = 1;
    }
    if (!countOnly && !isSc) {
      // evaporation: surface liquid cell -> vapour mass (consumes latent heat)
      let ke = Math.min(evA[c] | 0, ns);
      while (ke > 0 && G.budget > 0) {
        const j = rint(ns), i = sC[j]; sC[j] = sC[--ns]; ke--;
        world[i] = EMPTY; envSub[i] = 0; vx[i] = vy[i] = 0; gm[c] += 1; gw[c] += 1; evA[c] -= 1; l--; s--; ev++; G.budget--;
        T[c] -= latent(Lh, c, l);
      }
      // condensation: vapour mass -> liquid cell, preferring cells touching a surface/ceiling (heterogeneous nucleation)
      let kc = cdA[c] | 0;
      while (kc > 0 && gw[c] >= 1 && ne > 0 && G.budget > 0) {
        let bj = 0, bs = -1;
        for (let j = 0; j < ne; j++) {
          const i = eC[j], x = i % W, y = (i - x) / W;
          const a = y > 0 ? world[i - W] : ROCK, lft = x > 0 ? world[i - 1] : ROCK, rgt = x < W - 1 ? world[i + 1] : ROCK;
          const sc_ = (a !== EMPTY ? 3 : 0) + (lft !== EMPTY ? 1 : 0) + (rgt !== EMPTY ? 1 : 0) + rnd() * .5;
          if (sc_ > bs) { bs = sc_; bj = j; }
        }
        const i = eC[bj]; eC[bj] = eC[--ne]; kc--;
        if (world[i] !== EMPTY) continue;
        world[i] = WATER; envSub[i] = lsub; vx[i] = vy[i] = 0; age[i] = 0; gm[c] -= 1; gw[c] -= 1; cdA[c] -= 1; l++; cd++; G.budget--;
        if (gm[c] < 0) gm[c] = 0; if (gw[c] < 0) gw[c] = 0;
        T[c] += latent(Lh, c, l);
      }
      // freeze / melt (mass-conserving cell conversions with latent heat of fusion)
      if (wantFreeze && nw > 0 && rnd() < cfg.kFreeze * k) {
        const i = wC[rint(nw)]; world[i] = ROCK; envSub[i] = p.iceSub; vx[i] = vy[i] = 0; l--; ic++; fz++; T[c] += latent(Lf, c, l);
      } else if (wantMelt && ni > 0 && rnd() < cfg.kFreeze * k) {
        const i = iC[rint(ni)]; world[i] = WATER; envSub[i] = lsub; vx[i] = vy[i] = 0; l++; ic--; ml++; T[c] -= latent(Lf, c, l);
      }
    }
    open[c] = o; liq[c] = l; ice[c] = ic; surf[c] = s < 0 ? 0 : s; wall[c] = wa;
    L += l; I += ic;
  }
  const lg = d.lg; lg.evap += ev; lg.cond += cd; lg.dissolve += ds_; lg.freeze += fz; lg.melt += ml;
  d.tickConv = {ev, cd, ds: ds_, fz, ml};
  // open-box reconciliation: any liquid/ice change not made here (paint, events, other modules) is an external flux
  if (!countOnly && d.liq != null) {
    const expected = d.liq + d.ice + cd - ev - ds_ - d.drunk;
    const ext = (L + I) - expected;
    if (ext) { lg.external += ext; ENV.account('fluid', ext, 'external:' + d.id); }
    if (d.drunk) ENV.account('fluid', -d.drunk, 'carried:' + d.id);
  }
  d.drunk = 0; d.liq = L; d.ice = I;
}
// heat capacity proxy: structure/carrier baseline + liquid + gas; latent kicks are capped per event (bounded T)
const heatCap = (c, l) => 6 + .8 * l + .3 * gm[c];
const latent = (Lh, c, l) => Math.min(.03, Lh / heatCap(c, l));

// ---------- physics: kinetics, heat, convection, transport ----------
const rowA = new Float64Array(1024), rowB = new Float64Array(1024), rowC = new Float64Array(1024), rowD = new Float64Array(1024), rowE = new Float64Array(1024), rowF = new Float64Array(1024);
function physDomain(d, k) {
  const p = d.p, cells = d.cellsArr, R = Rg(p), di = d.idx, n = cells.length;
  // 1) regime flags + phase-change kinetics
  let opalNear = 0;
  for (let q = 0; q < n; q++) {
    const c = cells[q], vol = gasVol(c), t = T[c], x = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0;
    const tc = tce(p, x);
    if (sc[c] === 0 && t > tc * (1 + cfg.hSc)) sc[c] = 1;
    else if (sc[c] === 1 && t < tc * (1 - cfg.hSc)) sc[c] = 0;
    if (sc[c]) { evA[c] = 0; cdA[c] = 0; continue; }
    const ps = psat(p, t), pv = gw[c] / vol * R * t * cmp[c] / molar(p, 0);
    // evaporation only where liquid has a free surface and the gas is undersaturated (hysteresis 2%)
    if (surf[c] > 0 && pv < ps * .98) evA[c] = Math.min(evA[c] + cfg.ke * k * surf[c] * (1 - pv / ps) * Math.min(1, ps * 6), 4);
    else evA[c] *= .9;
    // condensation: excess condensable mass above the saturated amount, faster on surfaces/existing liquid
    const rv = ps / (R * t * cmp[c]), ex = gw[c] - rv * vol, S = pv / ps;
    const het = wall[c] || liq[c] > 0;
    if (ex > 0 && ((het && S > 1 + cfg.hHet) || S > 1 + cfg.hHom)) cdA[c] = Math.min(cdA[c] + (het ? cfg.kHet : cfg.kHom) * k * ex, Math.min(ex + 1, 8));
    else cdA[c] *= .8;
    if (Math.abs(t - tc) < .05 * tc) opalNear++;
  }
  d.nearFrac = opalNear / Math.max(1, n);
  // 2) heat: devices/heaters, wall exchange, latent handled in scan
  for (const h of d.heaters) {
    if (!h.on) continue;
    let used = 0;
    for (let j = 0; j < h.cells.length; j++) {
      const c = h.cells[j], w = h.w[j]; if (dom[c] !== di) continue;
      const dt = clamp(h.rate * w * k * (h.T - T[c]), -h.pmax * k, h.pmax * k);
      T[c] += dt; used += dt * heatCap(c, liq[c]);
    }
    if (used > 0) d.lg.heatIn += used; else d.lg.heatOut -= used;
    h.used += Math.abs(used);
    if (h.budget && h.used >= h.budget) { h.on = false; h.exhausted = true; }
  }
  if (d.wallK) for (let q = 0; q < n; q++) { const c = cells[q]; if (wall[c]) T[c] += d.wallK * k * (d.wallT - T[c]); }
  // 3) buoyancy (row anomalies, liquid and gas compared within their own phase)
  const [, cb1, , cb3] = d.cb;
  for (let r = cb1; r <= cb3; r++) { rowA[r] = rowB[r] = rowC[r] = rowD[r] = rowE[r] = 0; }
  for (let q = 0; q < n; q++) {
    const c = cells[q], r = (c / fw) | 0;
    if (liq[c] * 2 > open[c]) { rowA[r] += T[c]; rowB[r]++; }
    else { rowC[r] += T[c]; rowD[r]++; rowE[r] += gm[c] / gasVol(c); }
  }
  for (let q = 0; q < n; q++) {
    const c = cells[q], r = (c / fw) | 0;
    if (liq[c] * 2 > open[c]) bb[c] = cfg.gT * (T[c] - rowA[r] / rowB[r]);
    else {
      const rm = rowE[r] / rowD[r], rho = gm[c] / gasVol(c);
      bb[c] = cfg.gT * (T[c] - rowC[r] / rowD[r]) + (sc[c] ? cfg.gR * (rm - rho) / Math.max(rm, .02) : 0);
    }
  }
  const damp = 1 - cfg.damp * k;
  for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw;
    const bl = cx > 0 && dom[c - 1] === di ? bb[c - 1] : bb[c], br = cx < fw - 1 && dom[c + 1] === di ? bb[c + 1] : bb[c];
    om[c] = clamp((om[c] + k * .5 * (br - bl)) * damp, -.6, .6);
  }
  if (d.overturn) overturnForce(d, k);
  // 4) stream function (warm-started SOR), velocities
  for (let it = 0; it < cfg.iters; it++) for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw;
    const a = cx > 0 && dom[c - 1] === di ? psi[c - 1] : 0, b = cx < fw - 1 && dom[c + 1] === di ? psi[c + 1] : 0;
    const e = c >= fw && dom[c - fw] === di ? psi[c - fw] : 0, f = c + fw < NC && dom[c + fw] === di ? psi[c + fw] : 0;
    psi[c] += 1.6 * ((a + b + e + f + om[c]) * .25 - psi[c]);
  }
  const mv = cfg.maxV;
  for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw;
    const a = cx > 0 && dom[c - 1] === di ? psi[c - 1] : 0, b = cx < fw - 1 && dom[c + 1] === di ? psi[c + 1] : 0;
    const e = c >= fw && dom[c - fw] === di ? psi[c - fw] : 0, f = c + fw < NC && dom[c + fw] === di ? psi[c + fw] : 0;
    u[c] = clamp(-(f - e) * .5, -mv, mv); v[c] = clamp((b - a) * .5, -mv, mv);
  }
  // 5) temperature advection (semi-Lagrangian) + masked diffusion
  for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw, cy = (c - cx) / fw;
    const sx = cx - u[c] * k, sy = cy - v[c] * k, ix0 = Math.floor(sx), iy0 = Math.floor(sy), tx = sx - ix0, ty = sy - iy0;
    Tn[c] = (tAt(c, di, ix0, iy0) * (1 - tx) + tAt(c, di, ix0 + 1, iy0) * tx) * (1 - ty) + (tAt(c, di, ix0, iy0 + 1) * (1 - tx) + tAt(c, di, ix0 + 1, iy0 + 1) * tx) * ty;
  }
  const kd = Math.min(.24, cfg.dT * k);
  for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw; let s = 0, m = 0;
    if (cx > 0 && dom[c - 1] === di) { s += Tn[c - 1]; m++; }
    if (cx < fw - 1 && dom[c + 1] === di) { s += Tn[c + 1]; m++; }
    if (c >= fw && dom[c - fw] === di) { s += Tn[c - fw]; m++; }
    if (c + fw < NC && dom[c + fw] === di) { s += Tn[c + fw]; m++; }
    const t = m ? Tn[c] + kd * (s - m * Tn[c]) : Tn[c];
    T[c] = t !== t ? .5 : t < .02 ? .02 : t > 1.4 ? 1.4 : t;
  }
  // 6) conservative gas/continuum transport: donor-cell advection + lateral pressure exchange
  for (let q = 0; q < n; q++) { const c = cells[q]; dm[c] = dw[c] = ds[c] = 0; }
  const K = cfg.K * k;
  for (let q = 0; q < n; q++) {
    const c = cells[q], cx = c % fw, va = open[c] - liq[c];
    for (let side = 0; side < 2; side++) {
      const nb = side === 0 ? (cx < fw - 1 ? c + 1 : -1) : (c + fw < NC ? c + fw : -1);
      if (nb < 0 || dom[nb] !== di) continue;
      const vb = open[nb] - liq[nb]; if (va < 1 && vb < 1) continue;
      const vel = side === 0 ? (u[c] + u[nb]) * .5 : (v[c] + v[nb]) * .5;
      let f = 0; // mass moving c -> nb
      if (vel > 0 && vb >= 1) f = Math.min(vel * k, .2) * gm[c];
      else if (vel < 0 && va >= 1) f = -Math.min(-vel * k, .2) * gm[nb];
      if (side === 0) {
        const xa = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0, xb = gm[nb] > 1e-9 ? gw[nb] / gm[nb] : d.x0;
        const pa = gm[c] / gasVol(c) * T[c] * R / molar(p, xa) * cmp[c], pb = gm[nb] / gasVol(nb) * T[nb] * R / molar(p, xb) * cmp[nb];
        const hv = va >= 1 && vb >= 1 ? 2 * va * vb / (va + vb) : 0;
        f += K * (pa - pb) * hv / CS;
      }
      if (f > 0) f = Math.min(f, .2 * gm[c]); else f = Math.max(f, -.2 * gm[nb]);
      if (!f) continue;
      const src = f > 0 ? c : nb, frac = gm[src] > 1e-12 ? Math.abs(f) / gm[src] : 0;
      const fw_ = frac * gw[src], fs = frac * sol[src] * .5;
      if (f > 0) { dm[c] -= f; dm[nb] += f; dw[c] -= fw_; dw[nb] += fw_; ds[c] -= fs; ds[nb] += fs; }
      else { dm[c] -= f; dm[nb] += f; dw[c] += fw_; dw[nb] -= fw_; ds[c] += fs; ds[nb] -= fs; }
    }
  }
  for (let q = 0; q < n; q++) {
    const c = cells[q]; gm[c] += dm[c]; gw[c] += dw[c]; sol[c] += ds[c];
    if (gm[c] < 0) gm[c] = 0; if (gw[c] < 0) gw[c] = 0; if (gw[c] > gm[c]) gw[c] = gm[c]; if (sol[c] < 0) sol[c] = 0;
  }
  // 7) hydrostatic-like column relaxation (gentle stratification; strong near-critical compressibility in the continuum)
  columnRelax(d, k);
}

function tAt(c, di, xx, yy) { if (xx < 0 || yy < 0 || xx >= fw || yy >= fh) return T[c]; const cc = xx + yy * fw; return dom[cc] === di ? T[cc] : T[c]; }
function columnRelax(d, k) {
  const p = d.p, di = d.idx, [cx0, cy0, cx1, cy1] = d.cb;
  for (let cx = cx0; cx <= cx1; cx++) {
    let cy = cy0;
    while (cy <= cy1) {
      // contiguous gas-like segment
      while (cy <= cy1) { const c = cx + cy * fw; if (dom[c] === di && open[c] - liq[c] >= 1) break; cy++; }
      const s0 = cy;
      while (cy <= cy1) { const c = cx + cy * fw; if (!(dom[c] === di && open[c] - liq[c] >= 1)) break; cy++; }
      const s1 = cy - 1; if (s1 <= s0) continue;
      let M = 0, Wt = 0, anySc = 0, lw = 0;
      for (let y = s0; y <= s1; y++) {
        const c = cx + y * fw, x = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0, m = molar(p, x), t = Math.max(.05, T[c]);
        if (sc[c]) anySc = 1;
        const hs = sc[c] ? d.Hs : d.Hs * 6;
        if (y > s0) lw += .8 * m / (hs * t);
        const w = (open[c] - liq[c]) * m / t * Math.exp(Math.min(lw, 30));
        rowF[y] = w; Wt += w; M += gm[c];
      }
      if (M <= 1e-9 || Wt <= 0) continue;
      const r = Math.min(.5, (anySc ? cfg.rSc : cfg.rSub) * k);
      let wOut = 0, inSum = 0;
      for (let y = s0; y <= s1; y++) { const c = cx + y * fw, dlt = r * (M * rowF[y] / Wt - gm[c]); rowF[y] = dlt; if (dlt < 0) { wOut += -dlt * (gm[c] > 1e-12 ? gw[c] / gm[c] : 0); } else inSum += dlt; }
      for (let y = s0; y <= s1; y++) {
        const c = cx + y * fw, dlt = rowF[y];
        if (dlt < 0) gw[c] += dlt * (gm[c] > 1e-12 ? gw[c] / gm[c] : 0);
        else if (inSum > 0) gw[c] += wOut * dlt / inSum;
        gm[c] += dlt; if (gm[c] < 0) gm[c] = 0; if (gw[c] < 0) gw[c] = 0; if (gw[c] > gm[c]) gw[c] = gm[c];
      }
    }
  }
}

// ---------- statistics / ledger ----------
function stats(d) {
  const p = d.p, R = Rg(p); let gasSub = 0, gasSc = 0, gW = 0, Tm = 0, Tw = 0, Pm = 0, Pw = 0, scN = 0, solM = 0, bad = 0, Tmin = 9, Tmax = -9, Pmax = 0;
  for (const c of d.cellsArr) {
    const g = gm[c], t = T[c]; if (![g, gw[c], sol[c], t, psi[c], om[c], u[c], v[c]].every(Number.isFinite) || g < 0 || gw[c] < 0 || gw[c] > g + 1e-8 || sol[c] < 0) bad++;
    if (sc[c]) { gasSc += g; scN++; } else gasSub += g;
    gW += gw[c]; solM += sol[c];
    const wgt = open[c] + ice[c]; Tm += t * wgt; Tw += wgt; if (t < Tmin) Tmin = t; if (t > Tmax) Tmax = t;
    const vol = open[c] - liq[c];
    if (vol >= 1) { const x = g > 1e-9 ? gw[c] / g : d.x0, pp = sc[c] ? g / vol * t * R / molar(p, x) * cmp[c] : gw[c] / vol * t * R * cmp[c] + (g - gw[c]) / vol * t * R / molar(p, 0); Pm += pp * vol; Pw += vol; if (pp > Pmax) Pmax = pp; }
  }
  const total = d.liq + d.ice + gasSub + gasSc + d.lg.carried;
  d.Tm = Tw ? Tm / Tw : .5; d.P = Pw ? Pm / Pw : 0;
  const scFrac = scN / Math.max(1, d.cellsArr.length);
  const regime = scFrac > .9 ? (d.P >= 1 ? 'supercritical continuum' : 'single-phase (gas-like)') : scFrac > .05 ? 'mixed: local continuum + two-phase' : (d.liq > 0 ? 'two-phase (liquid + vapour)' : 'vapour only');
  const ref = d.M0 + d.lg.external;
  return {id: d.id, mode: d.mode, profile: p.key, regime, scFrac: +scFrac.toFixed(3), liquid: d.liq, ice: d.ice, vapour: +gasSub.toFixed(4), continuum: +gasSc.toFixed(4),
    condensable: +gW.toFixed(4), carried: d.lg.carried, external: d.lg.external, refused: d.lg.refused, solute: +solM.toFixed(3), total: +total.toFixed(6), M0: +d.M0.toFixed(6),
    errAbs: +(total - ref).toExponential(3), errPct: +(100 * (total - ref) / Math.max(1e-9, ref)).toFixed(6), bad,
    Tmean: +d.Tm.toFixed(4), Tmin: +Tmin.toFixed(4), Tmax: +Tmax.toFixed(4), Pmean: +d.P.toFixed(4), Pmax: +Pmax.toFixed(4), opal: +(d.opal || 0).toFixed(4), near: +(d.nearFrac || 0).toFixed(3),
    evap: d.lg.evap, cond: d.lg.cond, dissolve: d.lg.dissolve, freeze: d.lg.freeze, melt: d.lg.melt,
    heatIn: +d.lg.heatIn.toFixed(2), heatOut: +d.lg.heatOut.toFixed(2), machine: d.machine ? machineInfo(d) : null, overturn: d.overturn ? d.overturn.stage : null};
}
function columnStats(d, cx) {
  const p = d.p, R = Rg(p), di = d.idx; let m = 0, vol = 0, t = 0, n = 0, P_ = 0, pv = 0, scN = 0, l = 0;
  for (let cy = d.cb[1]; cy <= d.cb[3]; cy++) {
    const c = cx + cy * fw; if (dom[c] !== di) continue;
    m += gm[c] + liq[c] + ice[c]; vol += open[c] + ice[c]; t += T[c]; n++; l += liq[c]; if (sc[c]) scN++;
    const gv = open[c] - liq[c]; if (gv >= 1) { const x = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0; P_ += gm[c] / gv * T[c] * R / molar(p, x) * cmp[c] * gv; pv += gv; }
  }
  return {x: cx * CS, mass: m, rho: vol ? m / vol : 0, T: n ? t / n : 0, P: pv ? P_ / pv : 0, regime: !n ? '-' : scN > n / 2 ? 'SC' : l > 0 ? '2φ' : 'V'};
}
// Max vertical jump of total density between adjacent coarse cells, per column, relative to the column max.
function interfaceMetric(d) {
  const di = d.idx; let worst = 0, sum = 0, cols = 0;
  for (let cx = d.cb[0]; cx <= d.cb[2]; cx++) {
    let prev = -1, mx = 0, jump = 0;
    for (let cy = d.cb[1]; cy <= d.cb[3]; cy++) {
      const c = cx + cy * fw; if (dom[c] !== di || open[c] + ice[c] < 8) { prev = -1; continue; }
      const rho = (gm[c] + liq[c] + ice[c]) / (open[c] + ice[c]); if (rho > mx) mx = rho;
      if (prev >= 0) jump = Math.max(jump, Math.abs(rho - prev)); prev = rho;
    }
    if (mx > 0) { const j = jump / mx; worst = Math.max(worst, j); sum += j; cols++; }
  }
  return {maxJump: +worst.toFixed(4), meanJump: +(cols ? sum / cols : 0).toFixed(4), cols};
}

// ---------- tick ----------
function cadence() { return cfg.lowRes ? 3 : cfg.every || (N > 150000 ? 2 : 1); }
function fluidTick() {
  if (D.length < 2) return;
  G.tick++;
  const k = cadence(); if (G.tick % k) return;
  const t0 = performance.now(); resolveT();
  if (G.remap) remapDomains();
  G.budget = cfg.convBudget;
  for (const d of D) if (d) scanDomain(d, k, false);
  const t1 = performance.now();
  for (const d of D) if (d) {
    if (d.machine) machineTick(d, k);
    physDomain(d, k);
    if (d.tracers !== undefined) tracerTick(d, k);
    if (d.overturn) overturnTick(d, k);
    d.tickN = (d.tickN || 0) + k;
    if (d.tickN % 30 < k) { d.last = stats(d); ledgerSync(d); }
  }
  const t2 = performance.now();
  G.scanMs += .05 * (t1 - t0 - G.scanMs); G.physMs += .05 * (t2 - t1 - G.physMs); G.ms += .05 * ((t2 - t0) / k - G.ms);
}
function ledgerSync(d) {
  const s = d.last, prev = d.lastLedger || {liquid: d.liq0 ?? s.liquid, vapour: d.vap0 ?? s.vapour, continuum: d.con0 ?? s.continuum, ice: d.ice0 ?? s.ice};
  for (const key of ['liquid', 'vapour', 'continuum', 'ice']) { const dlt = s[key] - prev[key]; if (dlt) ENV.account('fluid:' + key, dlt, 'phase:' + d.id); }
  d.lastLedger = {liquid: s.liquid, vapour: s.vapour, continuum: s.continuum, ice: s.ice};
}

// ---------- domains ----------
function newDomain(id, regions, opts) {
  if (!fw) alloc();
  let idx = D.indexOf(null, 1); if (idx < 0) idx = D.length;
  const p = PROFILES[opts.profile] || PROFILES.water;
  const d = {idx, id, mode: opts.mode, p, regions, closed: opts.closed !== false, heaters: [], wallT: opts.wallT ?? .45, wallK: opts.wallK ?? .01, x0: opts.x0 ?? (p.mixA < 1 ? .4 : 1),
    lg: {evap: 0, cond: 0, dissolve: 0, freeze: 0, melt: 0, carried: 0, external: 0, refused: 0, heatIn: 0, heatOut: 0}, drunk: 0, liq: null, ice: 0, M0: 0, opal: 0, viewport: null};
  D[idx] = d;
  for (const r of regions) { regionDom[r] = idx; if (opts.noCurrents && typeof envNoCurrent !== 'undefined') envNoCurrent[r] = 1; }
  G.on = true; rebuildMeltTab(); rebuildMask(); resolveT();
  scanDomain(d, 0, true);
  return d;
}
function finishDomain(d) {
  scanDomain(d, 0, true);
  const s = stats(d); d.M0 = s.total; d.liq0 = s.liquid; d.vap0 = s.vapour; d.con0 = s.continuum; d.ice0 = s.ice; d.last = s; d.lastLedger = null;
  ENV.account('fluid', d.M0, 'adopt:' + d.id);
  // regime flags consistent with the initial temperatures (no hysteresis lag at t=0)
  for (const c of d.cellsArr) { const x = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0; sc[c] = T[c] > tce(d.p, x) ? 1 : 0; }
  return d;
}
function accountRelease(d, gas, water, dissolved, cause = 'release') {
  if (gas) ENV.account('fluid', -gas, cause + ':' + d.id);
  if (water) ENV.account('fluid:condensable', -water, cause + ':' + d.id);
  if (dissolved) ENV.account('fluid:solute', -dissolved, cause + ':' + d.id);
}
function release(which = 'all') {
  for (const d of D) if (d && (which === 'all' || d.idx === which || d.id === which)) {
    const pending = G.remap?.[d.idx];
    accountRelease(d, pending?.gas ?? sumOver(d, gm), pending?.wat ?? sumOver(d, gw), pending?.sol ?? sumOver(d, sol));
    if (pending) G.remap[d.idx] = null;
    for (const r of d.regions) { regionDom[r] = 0; if (typeof envNoCurrent !== 'undefined') envNoCurrent[r] = 0; }
    for (const c of (pending ? [] : d.cellsArr || [])) { dom[c] = 0; gm[c] = gw[c] = sol[c] = 0; sc[c] = 0; psi[c] = om[c] = u[c] = v[c] = 0; cmp[c] = 1; }
    D[d.idx] = null;
  }
  while (D.length > 1 && !D[D.length - 1]) D.pop();
  G.on = D.length > 1;
  if (!G.on) G.remap = null;
}
// Fill a domain's gas field from fn(cx,cy,c) -> {rho, x} (rho per open gas cell, x = condensable fraction)
function fillGas(d, fn) {
  for (const c of d.cellsArr) { const cx = c % fw, cy = (c - cx) / fw, r = fn(cx, cy, c) || {rho: 0, x: 1}; const vol = Math.max(0, open[c] - liq[c]); gm[c] = Math.max(0, r.rho) * vol; gw[c] = gm[c] * clamp01(r.x ?? 1); }
}
function setTemp(d, fn) { for (const c of d.cellsArr) { const cx = c % fw, cy = (c - cx) / fw; T[c] = fn(cx, cy, c); } }
function addHeater(d, name, weightFn, o) {
  const cells = [], w = [];
  for (const c of d.cellsArr) { const cx = c % fw, cy = (c - cx) / fw, wt = weightFn(cx, cy, c); if (wt > .01) { cells.push(c); w.push(wt); } }
  const h = {name, cells: Int32Array.from(cells), w: Float32Array.from(w), T: o.T, rate: o.rate ?? .05, pmax: o.pmax ?? .01, budget: o.budget ?? 0, used: 0, on: true};
  d.heaters = d.heaters.filter(x => x.name !== name); d.heaters.push(h); return h;
}
const relY = (d, cy) => (cy - d.cb[1] + .5) / Math.max(1, d.cb[3] - d.cb[1] + 1);   // 0 top .. 1 bottom
const relX = (d, cx) => (cx - d.cb[0] + .5) / Math.max(1, d.cb[2] - d.cb[0] + 1);

// Mode presets used by adoptRegion / testCase. All temperatures normalised; see PROFILES for critical points.
const MODES = {
  'sealed-subcritical': {profile: 'water', fill: .35, Tliq: .6, Tgas: .5, wallT: .45, heat: .66, cool: .34},
  'dark-hycean': {profile: 'h2h2o', fill: .45, Tliq: .5, Tgas: .42, wallT: .44, heat: .52, cool: .34, carrier: .12},
  'co2-demo': {profile: 'co2', fill: .52, Tliq: .5, Tgas: .5, wallT: .5, path: 'critical-crossing', viewport: true},
  'continuum': {profile: 'h2h2o', fill: 0, continuum: true},
};
function initDomainMode(d, mode, o) {
  const m = {...MODES[mode], ...o};
  const [cx0, cy0, cx1, cy1] = d.cb;
  if (m.continuum) {
    // TOI-style mixed envelope: deep dense/hot/water-rich -> upper light/cooler/H2-rich, smooth (no interface)
    const Tdeep = m.Tdeep ?? .84, Ttop = m.Ttop ?? .7, xd = m.xDeep ?? .62, xt = m.xTop ?? .22, rd = m.rhoDeep ?? .85, rt = m.rhoTop ?? .22;
    setTemp(d, (cx, cy) => { const z = relY(d, cy); return Ttop + (Tdeep - Ttop) * z; });
    // dissolve any liquid already present into the continuum (mass-continuous)
    for (const c of d.cellsArr) sc[c] = 1;
    G.budget = 1e9; scanDomain(d, 1, false); scanDomain(d, 0, true);
    // envelope profile added on top of any dissolved liquid (that mass is kept, so the initial state includes it)
    for (const c of d.cellsArr) {
      const cy = (c / fw) | 0, z = relY(d, cy), rho = rt * Math.pow(rd / rt, z), x = xt + (xd - xt) * z, vol = Math.max(0, open[c] - liq[c]);
      gm[c] += rho * vol; gw[c] += rho * vol * x;
    }
    d.x0 = (xd + xt) / 2;
    addHeater(d, 'deep-vents', (cx, cy) => { const z = relY(d, cy), xr = relX(d, cx); if (z < .82) return 0; return Math.max(Math.exp(-sq((xr - .22) / .07)), Math.exp(-sq((xr - .63) / .06)), .5 * Math.exp(-sq((xr - .86) / .05))); }, {T: m.vent ?? .98, rate: .05, pmax: .012});
    addHeater(d, 'upper-radiative', (cx, cy) => relY(d, cy) < .1 ? 1 : 0, {T: m.Ttop ?? .68, rate: .04, pmax: .008});
    d.wallT = .78; d.wallK = .003;
    d.tracers = null; // allocated lazily
  } else {
    // two-phase vessel: pour liquid in the lower `fill` fraction of the domain's open cells (created matter is ledgered)
    const di = d.idx, [x0, y0, x1, y1] = d.bbox; let target = 0, open_ = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = x + y * W; if (memberDom(i) === di && (world[i] === EMPTY || world[i] === WATER)) open_++; }
    target = Math.round(open_ * (m.fill ?? .35)); let have = 0;
    for (let y = y1 - 1; y >= y0 && have < target; y--) for (let x = x0; x < x1 && have < target; x++) {
      const i = x + y * W; if (memberDom(i) !== di) continue;
      if (world[i] === WATER) { envSub[i] = d.p.liquidSub; have++; }
      else if (world[i] === EMPTY) { world[i] = WATER; envSub[i] = d.p.liquidSub; vx[i] = vy[i] = 0; age[i] = 0; have++; }
    }
    scanDomain(d, 0, true);
    setTemp(d, (cx, cy, c) => liq[c] * 2 > open[c] ? m.Tliq : m.Tgas + (m.Tliq - m.Tgas) * relY(d, cy) * .5);
    const p = d.p, R = Rg(p), carrier = m.carrier || 0;
    fillGas(d, (cx, cy, c) => { const t = T[c], rv = psat(p, t) / (R * t) * .9, tot = rv + carrier; return {rho: tot, x: tot > 0 ? rv / tot : 1}; });
    d.x0 = carrier ? .05 : 1;
    d.wallT = m.wallT; d.wallK = .01;
    if (m.heat) addHeater(d, 'bottom-heater', (cx, cy) => relY(d, cy) > .82 ? 1 : 0, {T: m.heat, rate: .06, pmax: .012});
    if (m.cool) addHeater(d, 'roof-condenser', (cx, cy) => relY(d, cy) < .14 ? 1 : 0, {T: m.cool, rate: .08, pmax: .014});
    if (m.path) setPath(d, m.path);
    if (m.viewport) { const [a, b, e, f] = d.bbox; d.viewport = {cx: (a + e) / 2, cy: (b + f) / 2, r: Math.min(e - a, f - b) * .47}; }
  }
}

function adoptRegion(regionIdx, opts = {}) {
  const r = ENV.regions[regionIdx]; if (!r) throw new Error('fluids.adoptRegion: no region ' + regionIdx);
  const mode = opts.mode || 'sealed-subcritical';
  const previous = regionDom[regionIdx];
  if (G.remap) remapDomains();
  if (mixedDomains([regionIdx], previous).size) throw new Error('fluids.adoptRegion: coarse cell overlaps another domain; align region boundaries to the coarse grid');
  for (const d of D) if (d && d.regions.includes(regionIdx)) release(d.idx);
  const d = newDomain(r.id || 'region' + regionIdx, [regionIdx], {profile: opts.profile || MODES[mode]?.profile, mode, closed: opts.closed, noCurrents: opts.legacyCurrents !== true});
  if (!d.cellsArr.length) { release(d.idx); return null; }
  initDomainMode(d, mode, opts);
  if (opts.viewport === false) d.viewport = null; else if (opts.viewport && typeof opts.viewport === 'object') d.viewport = opts.viewport;
  r.local = {...r.local, fluid: {mode, profile: d.p.key, closed: d.closed}};
  return finishDomain(d).idx;
}
// Scene-wide adoption. kind: 'continuum' | 'water' | 'brine' | 'hydrocarbon' | 'dark-hycean'.
function adoptScene(kind = 'continuum', opts = {}) {
  release('all'); reseed('scene:' + kind);
  const regs = ENV.regions.map((r, i) => i).filter(i => !opts.excludeRegions?.includes(ENV.regions[i].id));
  const mode = kind === 'continuum' ? 'continuum' : kind === 'dark-hycean' ? 'dark-hycean' : 'sealed-subcritical';
  const profile = kind === 'continuum' || kind === 'dark-hycean' ? 'h2h2o' : PROFILES[kind] ? kind : 'water';
  const d = newDomain('scene:' + kind, regs, {profile, mode, closed: opts.closed !== false, noCurrents: !!opts.noCurrents});
  d.sceneWide = true;
  if (kind === 'continuum') initDomainMode(d, 'continuum', opts);
  else initDomainMode(d, mode, {fill: opts.fill ?? 0, heat: opts.heat, cool: opts.cool, ...opts, profile});
  return finishDomain(d).idx;
}
function reseed(tag) { rs = (ENV.hashSeed(ENV.seed || 0, 'fluids', tag) | 1) >>> 0; }

// ---------- TOI-M1 thermal / pressure front machine ----------
// Normalised P-T path control with finite budgets. Not a description of real high-pressure apparatus.
const PATHS = {
  'hold': {loop: false, pts: []},
  'subcritical-reflux': {loop: false, reflux: true, pts: [{T: .62, P: 0, dur: 6}]},
  'critical-crossing': {loop: true, pts: [{T: .5, dur: 3}, {T: .74, dur: 16}, {T: .74, dur: 8}, {T: .47, dur: 16}, {T: .47, dur: 10}]},
  'supercritical-traverse': {loop: true, pts: [{T: .55, P: .3, dur: 4}, {T: .55, P: 1.6, dur: 10}, {T: .82, P: 1.6, dur: 12}, {T: .82, P: .5, dur: 10}, {T: .55, P: .5, dur: 12}, {T: .55, P: .3, dur: 6}]},
};
function setPath(d, name, o = {}) {
  if (typeof d === 'number') d = D[d]; if (!d) return null;
  const input = typeof name === 'string' ? PATHS[name] : name; if (!input) return null;
  if (!Array.isArray(input.pts) || input.pts.length > 64 || input.pts.some(p => !p || !Number.isFinite(p.dur) || p.dur < .01 || !Number.isFinite(p.T) || (p.P != null && !Number.isFinite(p.P)))) throw new Error('fluids.setPath: finite T/P and duration >= .01 required (max 64 segments)');
  const path = {...input, pts: input.pts.map(p => ({...p}))};
  const zone = o.zone || null;
  if (zone && (![zone.cx, zone.cy, zone.r].every(Number.isFinite) || zone.r <= 0)) throw new Error('fluids.setPath: positive finite zone radius required');
  const inZone = (cx, cy) => { if (!zone) return 1; const dx = (cx + .5) * CS - zone.cx, dy = (cy + .5) * CS - zone.cy; return Math.exp(-(dx * dx + dy * dy) / (zone.r * zone.r)); };
  d.machine = {name: typeof name === 'string' ? name : 'custom', path, t: 0, seg: 0, T0: d.Tm ?? .5, P0: null, Tt: d.Tm ?? .5, Pt: null, c: 1,
    energyBudget: o.energyBudget ?? 6e5, compressBudget: o.compressBudget ?? 400, compressUsed: 0, zone, inZone, stage: 'start', reflux: !!path.reflux};
  addHeater(d, 'M1-stage1', (cx, cy) => inZone(cx, cy) * (zone ? 1 : (relY(d, cy) > .7 ? 1 : .55)), {T: d.Tm ?? .5, rate: .06, pmax: .012});
  addHeater(d, 'M1-stage2', (cx, cy) => inZone(cx, cy) * (zone ? .6 : (relY(d, cy) <= .7 ? .7 : 0)), {T: d.Tm ?? .5, rate: .04, pmax: .01});
  if (path.reflux || zone) addHeater(d, 'M1-condenser', (cx, cy) => zone ? (inZone(cx, cy) > .3 && (cy + .5) * CS < zone.cy - zone.r * .35 ? 1 : 0) : (relY(d, cy) < .14 ? 1 : 0), {T: .3, rate: .08, pmax: .014});
  return d.machine;
}
function machineTick(d, k) {
  const m = d.machine, pts = m.path.pts, dt = k / Math.max(1, P.simHz);
  if (pts.length) {
    m.t += dt;
    let seg = pts[m.seg]; while (seg && m.t > seg.dur) { m.t -= seg.dur; m.T0 = seg.T; if (seg.P != null) m.P0 = seg.P; m.seg++; if (m.seg >= pts.length) { if (m.path.loop) m.seg = 0; else { m.seg = pts.length - 1; m.t = seg.dur; break; } } seg = pts[m.seg]; }
    const f = clamp01(m.t / Math.max(.01, seg.dur));
    m.Tt = m.T0 + (seg.T - m.T0) * f;
    m.Pt = seg.P != null ? (m.P0 ?? seg.P) + (seg.P - (m.P0 ?? seg.P)) * f : null;
    m.stage = `segment ${m.seg + 1}/${pts.length}`;
  }
  const used = d.heaters.filter(h => h.name.startsWith('M1')).reduce((s, h) => s + h.used, 0);
  const out = used >= m.energyBudget;
  for (const h of d.heaters) {
    if (!h.name.startsWith('M1')) continue;
    h.on = !out;
    h.T = h.name === 'M1-stage1' ? m.Tt + .03 : h.name === 'M1-stage2' ? m.Tt : (m.reflux || m.zone ? Math.min(.32, m.Tt - .25) : m.Tt);
  }
  if (!m.zone) d.wallT = m.Tt;
  // compression proxy: scales the pressure of the machine's cells toward the target (volume change not simulated)
  if (m.Pt != null && m.compressUsed < m.compressBudget) {
    const s = d.last, Pnat = Math.max(.02, (s?.Pmean ?? .3) / Math.max(.05, m.c));
    const target = clamp(m.Pt / Pnat, .4, 12), dc = clamp((target - m.c) * .03 * k, -.08, .08);
    m.c += dc; m.compressUsed += Math.abs(dc);
  }
  for (const c of d.cellsArr) { const cx = c % fw, cy = (c - cx) / fw, w = m.inZone(cx, cy); cmp[c] = 1 + (m.c - 1) * w; }
  if (out) m.stage = 'energy budget exhausted';
}
function machineInfo(d) {
  const m = d.machine, used = d.heaters.filter(h => h.name.startsWith('M1')).reduce((s, h) => s + h.used, 0);
  return {path: m.name, stage: m.stage, Ttarget: +m.Tt.toFixed(3), Ptarget: m.Pt == null ? null : +m.Pt.toFixed(3), compression: +m.c.toFixed(3),
    energyUsed: +used.toFixed(1), energyBudget: m.energyBudget, compressUsed: +m.compressUsed.toFixed(2), compressBudget: m.compressBudget};
}
// Paint a local thermal perturbation (budgeted). dT > 0 heats, < 0 cools.
function perturb(x, y, r = 10, dT = .08) {
  if (![x,y,r,dT].every(Number.isFinite) || r <= 0) return 0;
  const cx0 = Math.max(0, Math.floor((x - r) / CS)), cx1 = Math.min(fw - 1, Math.floor((x + r) / CS)), cy0 = Math.max(0, Math.floor((y - r) / CS)), cy1 = Math.min(fh - 1, Math.floor((y + r) / CS));
  let e = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const c = cx + cy * fw, d = D[dom[c]]; if (!d) continue;
    const w = Math.exp(-(sq((cx + .5) * CS - x) + sq((cy + .5) * CS - y)) / (r * r)), dt = dT * w;
    T[c] = clamp(T[c] + dt, .02, 1.4); e += dt * heatCap(c, liq[c]); d.lg[dt > 0 ? 'heatIn' : 'heatOut'] += Math.abs(dt * heatCap(c, liq[c]));
  }
  return e;
}

// ---------- TOI-M2 convective overturn era ----------
const PLANT = new Uint8Array(32); for (const t of [STEM, FROND, BLOOM, VINE, GLOW, FUNGUS, REED, CRYSTAL, PETAL, POD, CORAL, TENDRIL, LILY]) PLANT[t] = 1;
const OT_STAGES = [['preview', 2], ['ramp', 6], ['transform', 8], ['seed', 6], ['settle', 10]];
function overturn(d, o = {}) {
  if (typeof d === 'number') d = D[d]; d = d || D.find(x => x); if (!d) return null;
  const [x0, y0, x1, y1] = d.bbox, area = d.cellsArr.length * CS * CS, frac = clamp(o.fraction ?? .2, .15, .25);
  const r = Math.sqrt(frac * area / Math.PI);
  const cx = o.x ?? (x0 + r + rnd() * Math.max(1, x1 - x0 - 2 * r)), cy = o.y ?? (y0 + (y1 - y0) * (.45 + .2 * rnd()));
  d.overturn = {stage: 'preview', si: 0, t: 0, cx, cy, r, frac, dispersed: 0, nucleated: 0, genes: [], budget: o.cellBudget ?? 24, shape: [rnd() * 6, rnd() * 6]};
  return d.overturn;
}
const otWeight = (o, x, y) => { const a = Math.atan2(y - o.cy, x - o.cx), rr = o.r * (1 + .18 * Math.sin(3 * a + o.shape[0]) + .1 * Math.sin(5 * a + o.shape[1])); return Math.exp(-(sq(x - o.cx) + sq(y - o.cy)) / (rr * rr)); };
function overturnForce(d, k) {
  const o = d.overturn; if (o.stage !== 'ramp' && o.stage !== 'transform') return;
  const ramp = o.stage === 'ramp' ? clamp01(o.t / 6) : 1;
  for (const c of d.cellsArr) {
    const cx = c % fw, cy = (c - cx) / fw, x = (cx + .5) * CS, y = (cy + .5) * CS, w = otWeight(o, x, y); if (w < .02) continue;
    // plume in the core + return flow at the flanks: vorticity dipole from a buoyancy bump; heating at the cell base
    om[c] += k * .02 * ramp * w * clamp((x - o.cx) / o.r, -1, 1) * -1;
    if (y > o.cy) T[c] += k * .004 * ramp * w * (1 - T[c] * .8);
  }
}
function overturnTick(d, k) {
  const o = d.overturn, dt = k / Math.max(1, P.simHz); o.t += dt;
  const [name, dur] = OT_STAGES[o.si];
  if (name === 'transform') {
    // disperse eligible (non-protected, plant/colony) cells in the core; their mass becomes a conserved solute field
    let b = o.budget * k;
    for (let tries = 0; tries < b * 6 && b > 0; tries++) {
      const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * o.r * .9, x = Math.round(o.cx + Math.cos(a) * rr), y = Math.round(o.cy + Math.sin(a) * rr);
      if (!inb(x, y)) continue; const i = x + y * W; if (envProt[i] || memberDom(i) !== d.idx || !PLANT[world[i]]) continue;
      if (rnd() > otWeight(o, x, y)) continue;
      if (o.genes.length < 32) o.genes.push(gene[i]);
      world[i] = EMPTY; envSub[i] = 0; age[i] = 0; const c = (x >> 2) + (y >> 2) * fw; sol[c] += 1; o.dispersed++; b--;
    }
  } else if (name === 'seed') {
    // nucleate new suspended structures where solutes accumulated in the altered gradient (solute -> biomass, conserved)
    let b = Math.max(1, (o.budget * k) >> 2);
    for (let tries = 0; tries < 40 && b > 0; tries++) {
      const c = d.cellsArr[rint(d.cellsArr.length)]; if (sol[c] < 1) continue;
      const cx = c % fw, cy = (c - cx) / fw; let placed = 0;
      for (let s = 0; s < 6 && sol[c] >= 1; s++) {
        const x = cx * CS + rint(CS), y = cy * CS + rint(CS); if (!inb(x, y)) continue; const i = x + y * W;
        if (world[i] !== EMPTY || memberDom(i) !== d.idx) continue;
        world[i] = rnd() < .6 ? GLOW : CORAL; gene[i] = o.genes.length ? o.genes[rint(o.genes.length)] : 0; age[i] = 0; sol[c] -= 1; o.nucleated++; placed++;
      }
      if (placed) b--;
    }
  }
  if (o.t >= dur) { o.t = 0; o.si++; if (o.si >= OT_STAGES.length) { d.overturnDone = {...o, stage: 'done'}; d.overturn = null; return; } o.stage = OT_STAGES[o.si][0]; }
}

// ---------- passive luminous tracers (TOI-F2) ----------
function tracerTick(d, k) {
  if (!d.tracers) { const n = Math.min(320, Math.max(40, d.cellsArr.length >> 4)); d.tracers = new Float32Array(n * 3); for (let j = 0; j < n; j++) spawnTracer(d, j); }
  const tr = d.tracers, n = tr.length / 3;
  for (let j = 0; j < n; j++) {
    const x = tr[j * 3], y = tr[j * 3 + 1], cx = Math.min(fw - 1, Math.max(0, x / CS | 0)), cy = Math.min(fh - 1, Math.max(0, y / CS | 0)), c = cx + cy * fw;
    const nx = x + (u[c] * CS * .9 + (rnd() - .5) * .25) * k, ny = y + (v[c] * CS * .9 + (rnd() - .5) * .25) * k;
    const xi = nx | 0, yi = ny | 0;
    if (!inb(xi, yi) || memberDom(xi + yi * W) !== d.idx || world[xi + yi * W] !== EMPTY) { if (rnd() < .05) spawnTracer(d, j); continue; }
    tr[j * 3] = nx; tr[j * 3 + 1] = ny; tr[j * 3 + 2] += k;
  }
}
function spawnTracer(d, j) {
  for (let t = 0; t < 20; t++) {
    const c = d.cellsArr[rint(d.cellsArr.length)], cx = c % fw, cy = (c - cx) / fw, x = cx * CS + rnd() * CS, y = cy * CS + rnd() * CS;
    if (inb(x | 0, y | 0) && world[(x | 0) + (y | 0) * W] === EMPTY) { d.tracers[j * 3] = x; d.tracers[j * 3 + 1] = y; d.tracers[j * 3 + 2] = rint(500); return; }
  }
}

// ---------- rendering (cosmetic layer, computed from simulated state; never feeds back) ----------
const vh = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy); return (vh(i, j) * (1 - a) + vh(i + 1, j) * a) * (1 - b) + (vh(i, j + 1) * (1 - a) + vh(i + 1, j + 1) * a) * b; };
let srcCopy = null;
function renderDomains(data) {
  if (D.length < 2) return;
  const t0 = performance.now();
  const tt = ENV.simTime, flash = ENV.features.reducedFlash ? .45 : 1, opalOn = cfg.opal && ENV.features.realism !== false;
  const needCopy = opalOn && D.some(d => d && (d.nearFrac > 0 || d.opal > .01));
  if (needCopy) { if (!srcCopy || srcCopy.length !== data.length) srcCopy = new Uint8ClampedArray(data.length); srcCopy.set(data); }
  for (const d of D) if (d) renderDomain(d, data, tt, flash, opalOn && needCopy);
  G.renderMs += .1 * (performance.now() - t0 - G.renderMs);
}
function renderDomain(d, data, tt, flash, opalOn) {
  const p = d.p, di = d.idx, cells = d.cellsArr, R = Rg(p);
  // per-coarse colour / alpha / opalescence amplitude
  let maxRho = .05, opalSum = 0;
  for (const c of cells) { const vol = gasVol(c), r = gm[c] / vol; rN[c] = r; if (sc[c] && r > maxRho) maxRho = r; }
  for (const c of cells) {
    const cx = c % fw, cy = (c - cx) / fw, t = T[c], x = gm[c] > 1e-9 ? gw[c] / gm[c] : d.x0, tc = tce(p, x), rho = rN[c];
    // local density-fluctuation proxy: neighbour density gradient
    const nb = (cc) => dom[cc] === di ? rN[cc] : rho;
    const gx = (cx > 0 ? nb(c - 1) : rho) - (cx < fw - 1 ? nb(c + 1) : rho), gy = (cy > 0 ? nb(c - fw) : rho) - (cy < fh - 1 ? nb(c + fw) : rho);
    const grad = Math.min(1, Math.hypot(gx, gy) * 1.6);
    const near = Math.exp(-sq((t - tc) / (.05 * tc)));
    let A = near * (.3 * Math.exp(-sq((rho - p.rhoc) / .4)) + 1.4 * grad + (liq[c] > 0 && !sc[c] ? .5 : 0));
    A = Math.min(1, A) * flash; rO[c] = opalOn ? A : 0; opalSum += A;
    let r, g, b, a;
    if (sc[c]) { const n = Math.pow(Math.min(1, rho / maxRho), .8); r = p.upRGB[0] + (p.deepRGB[0] - p.upRGB[0]) * n; g = p.upRGB[1] + (p.deepRGB[1] - p.upRGB[1]) * n; b = p.upRGB[2] + (p.deepRGB[2] - p.upRGB[2]) * n; a = .3 + .55 * n; }
    else { const rv = gw[c] / gasVol(c); a = Math.min(.5, 1.1 * rv / p.rhoc + .25 * near) + Math.min(.25, (gm[c] - gw[c]) / gasVol(c)); r = p.gasRGB[0]; g = p.gasRGB[1]; b = p.gasRGB[2]; }
    // diagnostic views override the cosmetic colour with the simulated state
    if (cfg.view === 'phase') { if (sc[c]) { const n = Math.min(1, rho / maxRho); r = 200; g = 60; b = 210; a = .35 + .5 * n; } else { const S = clamp01(gw[c] / gasVol(c) * R * t * cmp[c] / psat(p, t)); r = 230; g = 196; b = 60; a = .12 + .5 * S; } if (near > .5) { r = g = b = 255; a = .5; } }
    else if (cfg.view === 'density') { const n = Math.min(1, (gm[c] + liq[c]) / Math.max(1, open[c]) / Math.max(.05, maxRho, 1)); r = g = b = 40 + 215 * n; a = .9; }
    else if (cfg.view === 'temperature') { const n = clamp01((t - .2) / .9); r = 40 + 215 * n; g = 60 + 80 * (1 - Math.abs(n - .5) * 2); b = 255 - 215 * n; a = .85; }
    rR[c] = r; rG[c] = g; rB[c] = b; rA[c] = a;
    rN[c] = .6 * vnoise(cx * .55 + tt * .35, cy * .55 - tt * .22) + .4 * vnoise(cx * 1.7 - tt * .9, cy * 1.7 + tt * .6);
  }
  d.opal = opalSum / Math.max(1, cells.length);
  const [x0, y0, x1, y1] = d.bbox, vp = d.viewport, frameSlice = (tt * 12) | 0, view = cfg.view;
  const lr = p.liqRGB, gr = p.gasRGB;
  for (let y = y0; y < y1; y++) {
    const fy = (y + .5) / CS - .5, cy0 = Math.max(0, Math.min(fh - 1, Math.floor(fy))), cy1 = Math.min(fh - 1, cy0 + 1), ty = clamp01(fy - cy0);
    for (let x = x0; x < x1; x++) {
      const i = x + y * W;
      if (vp) { const rr = sq(x - vp.cx) + sq(y - vp.cy); if (rr > vp.r * vp.r) { const kq = i * 4; data[kq] = data[kq] * .25 + 22; data[kq + 1] = data[kq + 1] * .25 + 25; data[kq + 2] = data[kq + 2] * .25 + 30; continue; } }
      if (envProt[i] || regionDom[envRegion[i]] !== di) continue;
      const t = world[i]; if (t !== EMPTY && t !== WATER) continue;
      const c = (x >> 2) + (y >> 2) * fw;
      const fx = (x + .5) / CS - .5, cx0 = Math.max(0, Math.min(fw - 1, Math.floor(fx))), cx1 = Math.min(fw - 1, cx0 + 1), tx = clamp01(fx - cx0);
      const c00 = cx0 + cy0 * fw, c10 = cx1 + cy0 * fw, c01 = cx0 + cy1 * fw, c11 = cx1 + cy1 * fw;
      const s00 = dom[c00] === di ? c00 : c, s10 = dom[c10] === di ? c10 : c, s01 = dom[c01] === di ? c01 : c, s11 = dom[c11] === di ? c11 : c;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      const A = rO[c] ? rO[s00] * w00 + rO[s10] * w10 + rO[s01] * w01 + rO[s11] * w11 : 0;
      const cr = rR[s00] * w00 + rR[s10] * w10 + rR[s01] * w01 + rR[s11] * w11, cg = rG[s00] * w00 + rG[s10] * w10 + rG[s01] * w01 + rG[s11] * w11, cbl = rB[s00] * w00 + rB[s10] * w10 + rB[s01] * w01 + rB[s11] * w11;
      const kq = i * 4;
      let r0 = data[kq], g0 = data[kq + 1], b0 = data[kq + 2];
      if (A > .05 && srcCopy) { // refractive wavering: displaced sample of the pre-effect frame
        const off = Math.round(A * 2.2 * Math.sin(y * .45 + tt * 2.6 + rN[c] * 6)), j = i + off;
        if (off && x + off >= x0 && x + off < x1) { const kj = j * 4; r0 = srcCopy[kj]; g0 = srcCopy[kj + 1]; b0 = srcCopy[kj + 2]; }
      }
      let r, g, b;
      if (t === WATER) {
        // near-critical meniscus fade: liquid colour converges on the gas colour as T -> Tce (cosmetic)
        const tc = tce(p, d.x0 < 1 ? .5 : 1), f = clamp01((T[c] - (tc - .07 * tc)) / (.07 * tc)) * .75;
        const warm = clamp01((T[c] - .45) * 2) * 26;
        r = r0 * .25 + (lr[0] + (gr[0] - lr[0]) * f + warm) * .75; g = g0 * .25 + (lr[1] + (gr[1] - lr[1]) * f) * .75; b = b0 * .25 + (lr[2] + (gr[2] - lr[2]) * f - warm * .5) * .75;
        if (view === 'phase') { r = 40; g = 110; b = 230; } else if (view === 'temperature' || view === 'density') { r = cr; g = cg; b = cbl; }
      } else {
        const a = rA[s00] * w00 + rA[s10] * w10 + rA[s01] * w01 + rA[s11] * w11;
        r = r0 + (cr - r0) * a; g = g0 + (cg - g0) * a; b = b0 + (cbl - b0) * a;
        // amber/violet shear filaments only where liquid and vapour actually coexist (interface cells, subcritical)
        if (view === 'normal' && !sc[c] && y < H - 1 && world[i + W] === WATER && regionDom[envRegion[i + W]] === di) {
          const sh = Math.min(1, .35 + Math.abs(u[c]) * 25), ph = Math.sin(x * .23 + tt * 1.8 + y * .5);
          if (ph > .2) { r += (ph > .7 ? 120 : 70) * sh; g += (ph > .7 ? 70 : 30) * sh; b += (ph > .7 ? 20 : 110) * sh; }
        }
      }
      if (A > .02 && view === 'normal') { // critical opalescence approximation: multiscale correlated bright fluctuations
        const n = rN[s00] * w00 + rN[s10] * w10 + rN[s01] * w01 + rN[s11] * w11, hs = vh(i, frameSlice), spark = hs > 1 - A * .07 ? 1 : 0;
        const amp = A * (.55 * n * n + .35 * spark) * 230;
        r += amp * .82; g += amp * .88; b += amp;
      }
      data[kq] = r > 255 ? 255 : r; data[kq + 1] = g > 255 ? 255 : g; data[kq + 2] = b > 255 ? 255 : b;
    }
  }
  if (d.tracers && cfg.view === 'normal') drawTracers(d, data, tt);
}
function drawTracers(d, data, tt) {
  const tr = d.tracers, n = tr.length / 3, flash = ENV.features.flashy === false ? .45 : ENV.features.reducedFlash ? .6 : 1;
  for (let j = 0; j < n; j++) {
    const x = tr[j * 3] | 0, y = tr[j * 3 + 1] | 0; if (!inb(x, y)) continue;
    const i = x + y * W; if (world[i] !== EMPTY) continue;
    const tw = .55 + .45 * Math.sin(tr[j * 3 + 2] * .05 + j), hot = j % 3 === 0;
    const cr = hot ? 255 : 150, cg = hot ? 190 : 205, cb = hot ? 110 : 255, a = .85 * tw * flash;
    const k = i * 4; data[k] += (cr - data[k]) * a; data[k + 1] += (cg - data[k + 1]) * a; data[k + 2] += (cb - data[k + 2]) * a;
    for (const o of [-1, 1, -W, W]) { const q = i + o; if (q < 0 || q >= N || world[q] !== EMPTY) continue; const kq = q * 4, b = a * .3; data[kq] += (cr - data[kq]) * b; data[kq + 1] += (cg - data[kq + 1]) * b; data[kq + 2] += (cb - data[kq + 2]) * b; }
  }
}

// ---------- overlay: phase diagram panel, viewport ring, overturn footprint ----------
function drawOverlay(ctx, scale) {
  if (D.length < 2) return;
  const dpr = window.devicePixelRatio || 1;
  for (const d of D) if (d) {
    if (d.viewport) {
      const vp = d.viewport; ctx.save(); ctx.strokeStyle = 'rgba(170,184,200,.85)'; ctx.lineWidth = 5 * dpr; ctx.beginPath(); ctx.arc(vp.cx * scale, vp.cy * scale, vp.r * scale, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,46,56,.9)'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(vp.cx * scale, vp.cy * scale, vp.r * scale + 4 * dpr, 0, 6.283); ctx.stroke();
      for (let b = 0; b < 8; b++) { const a = b * .785; ctx.fillStyle = 'rgba(120,128,140,.9)'; ctx.beginPath(); ctx.arc((vp.cx + Math.cos(a) * (vp.r + 3)) * scale, (vp.cy + Math.sin(a) * (vp.r + 3)) * scale, 2.2 * dpr, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
    const o = d.overturn;
    if (o && (o.stage === 'preview' || ENV.features.diagnostics)) { ctx.save(); ctx.setLineDash([6 * dpr, 6 * dpr]); ctx.strokeStyle = 'rgba(255,200,120,.7)'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.arc(o.cx * scale, o.cy * scale, o.r * scale, 0, 6.283); ctx.stroke(); ctx.restore(); }
    if (d.machine?.zone && ENV.features.mecha !== false) { const z = d.machine.zone; ctx.save(); ctx.strokeStyle = 'rgba(120,220,255,.55)'; ctx.setLineDash([3 * dpr, 4 * dpr]); ctx.beginPath(); ctx.arc(z.cx * scale, z.cy * scale, z.r * scale, 0, 6.283); ctx.stroke(); ctx.restore(); }
  }
  if (cfg.panel || ENV.features.diagnostics > 0) drawPanel(ctx, dpr);
}
function drawPanel(ctx, dpr) {
  const d = D.find(x => x); if (!d) return;
  const p = d.p, s = d.last || stats(d), X = 8 * dpr, Y = 8 * dpr, w = 250 * dpr, h = 236 * dpr, gx = X + 34 * dpr, gy = Y + 18 * dpr, gw_ = w - 44 * dpr, gh = 110 * dpr;
  ctx.save(); ctx.fillStyle = 'rgba(6,10,18,.84)'; ctx.fillRect(X, Y, w, h); ctx.strokeStyle = 'rgba(140,160,200,.5)'; ctx.strokeRect(X, Y, w, h);
  ctx.font = `${10 * dpr}px monospace`; ctx.fillStyle = '#cfe0ff'; ctx.fillText('normalised P–T (illustrative, not an EOS)', X + 6 * dpr, Y + 12 * dpr);
  const tx = t => gx + (t - .2) / .8 * gw_, py = P_ => gy + gh - (Math.log10(Math.max(.005, P_)) + 2.3) / 3.3 * gh;
  ctx.strokeStyle = 'rgba(160,170,190,.6)'; ctx.strokeRect(gx, gy, gw_, gh);
  ctx.fillStyle = '#8899aa'; ctx.fillText('T', gx + gw_ - 8 * dpr, gy + gh + 11 * dpr); ctx.fillText('P', X + 6 * dpr, gy + 10 * dpr);
  // coexistence curve (pure condensable) up to the critical point, mixture critical locus dashed
  ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath();
  for (let t = Math.max(.2, p.Tf || .2); t <= p.Tc; t += .005) { const X_ = tx(t), Y_ = py(psat(p, t)); t === Math.max(.2, p.Tf || .2) ? ctx.moveTo(X_, Y_) : ctx.lineTo(X_, Y_); }
  ctx.stroke();
  if (p.mixA < 1) { ctx.setLineDash([3 * dpr, 3 * dpr]); ctx.strokeStyle = '#b48cff'; ctx.beginPath(); for (let x = 0; x <= 1; x += .1) { const t = tce(p, x); x === 0 ? ctx.moveTo(tx(t), py(1)) : ctx.lineTo(tx(t), py(1)); } ctx.stroke(); ctx.setLineDash([]); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx(p.Tc), py(1), 3.5 * dpr, 0, 6.283); ctx.fill(); ctx.fillText('C', tx(p.Tc) + 4 * dpr, py(1) - 3 * dpr);
  // columns
  const cols = []; for (let cx = d.cb[0]; cx <= d.cb[2]; cx += Math.max(1, Math.round((d.cb[2] - d.cb[0] + 1) / 24))) cols.push(columnStats(d, cx));
  for (const c of cols) { ctx.fillStyle = c.regime === 'SC' ? '#e070ff' : c.regime === '2φ' ? '#60b0ff' : '#ffd060'; ctx.fillRect(tx(c.T) - 1.5 * dpr, py(c.P) - 1.5 * dpr, 3 * dpr, 3 * dpr); }
  for (const dd of D) if (dd) { const st = dd.last || s; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(tx(st.Tmean), py(st.Pmean), 5 * dpr, 0, 6.283); ctx.stroke(); }
  if (d.machine?.Pt != null || d.machine) { const m = d.machine; ctx.strokeStyle = '#7dffa0'; ctx.beginPath(); ctx.arc(tx(m.Tt), py(m.Pt ?? s.Pmean), 3 * dpr, 0, 6.283); ctx.stroke(); }
  let ty = gy + gh + 24 * dpr; const line = (t, col = '#cfe0ff') => { ctx.fillStyle = col; ctx.fillText(t, X + 6 * dpr, ty); ty += 11 * dpr; };
  line(`${d.id} · ${p.key} · ${s.regime}`);
  line(`M=${s.total.toFixed(2)} (liq ${s.liquid} vap ${s.vapour.toFixed(1)} cont ${s.continuum.toFixed(1)} ice ${s.ice})`);
  line(`Δmass ${s.errPct}%  ext ${s.external}  T̄ ${s.Tmean}  P̄ ${s.Pmean}${p.label ? '  ≈' + p.label.T(s.Tmean) + ' ' + p.label.P(s.Pmean) : ''}`);
  if (s.machine) line(`M1 ${s.machine.path} ${s.machine.stage} T*${s.machine.Ttarget} c×${s.machine.compression} E ${s.machine.energyUsed | 0}/${s.machine.energyBudget}`, '#9dffb8');
  line('col   x   mass   ρ    T     P   regime', '#8899aa');
  const step = Math.max(1, Math.floor(cols.length / 6));
  for (let j = 0; j < cols.length && ty < Y + h - 2 * dpr; j += step) { const c = cols[j]; line(`   ${String(c.x).padStart(4)} ${c.mass.toFixed(0).padStart(5)} ${c.rho.toFixed(2)} ${c.T.toFixed(2)} ${c.P.toFixed(2).padStart(5)} ${c.regime}`, '#aabbd0'); }
  ctx.restore();
}

// ---------- legacy integration: closed-loop guards ----------
// Closed domains refuse legacy trickle/rain/evaporation writes (counted as `refused`), and actor drinking inside them is
// recorded as `carried` mass. Legacy behaviour is untouched when no domain is adopted.
function permitsSwap(a, b) {
  if (!G.on || (world[a] !== WATER && world[b] !== WATER)) return true;
  if (envProt[a] || envProt[b]) return false;
  const da = memberDom(a), db = memberDom(b);
  if (da === db || !(D[da]?.closed || D[db]?.closed)) return true;
  if (D[da]?.closed) D[da].lg.refused++;
  if (D[db]?.closed) D[db].lg.refused++;
  return false;
}
const baseSwap = swap;
swap = function(a,b) { if (permitsSwap(a,b)) return baseSwap(a,b); };
const baseCrSwap = crSwapGrain;
crSwapGrain = function(a,b) { if (permitsSwap(a,b)) return baseCrSwap(a,b); };
const baseSet = set;
set = function (x, y, t, g) {
  if (G.on && G.inStep && x >= 0 && x < W && y >= 0 && y < H) {
    const i = x + y * W, di = regionDom[envRegion[i]], d = di ? D[di] : null;
    if (d && d.closed && !envProt[i]) {
      const cur = world[i];
      if (t === WATER && cur !== WATER) { d.lg.refused++; return; }
      if (cur === WATER && t !== WATER) {
        if (G.inDrink) { d.lg.carried++; d.drunk++; }
        else { d.lg.refused++; return; }
      }
    }
  }
  return baseSet(x, y, t, g);
};
const baseCoolant = coolantTick;
coolantTick = function () {
  const sd = G.on && D.find(d => d && d.sceneWide && d.closed);
  if (sd) { sd.lg.legacyCoolantSkipped = (sd.lg.legacyCoolantSkipped || 0) + 1; return; } // closed scene: no trickle/evaporation controller
  return baseCoolant.apply(this, arguments);
};
const baseDrink = crDrinkTick;
crDrinkTick = function (dt) { G.inDrink = true; try { return baseDrink(dt); } finally { G.inDrink = false; } };

ENV.on('preStep', () => {
  G.inStep = true;
  if (G.on && rainTicks > 0 && D.some(d => d && d.sceneWide && d.closed)) { const sd = D.find(d => d && d.sceneWide); sd.lg.rainSuppressed = (sd.lg.rainSuppressed || 0) + rainTicks; rainTicks = 0; }
}, -100);
ENV.on('postStep', () => { G.inStep = false; fluidTick(); }, -10);
ENV.on('render', renderDomains, 22);
ENV.on('overlay', drawOverlay, 22);
ENV.on('alloc', () => alloc());
ENV.on('sceneUnload', () => release('all'));
ENV.on('reset', () => release('all'));
ENV.on('sceneLoaded', scene => {
  rebuildMeltTab(); ENV.modules.renderBase?.rebuild?.();
  if (!scene) return;
  if (scene.fluid === 'continuum' && scene.fluidPhase !== false) { reseed(scene.id); adoptScene('continuum', scene.fluidOptions || {}); }
  else if (scene.fluidPhase) adoptScene(scene.fluidPhase === true ? scene.fluid : scene.fluidPhase, scene.fluidOptions || {});
});

// ---------- test cases A-D (build a sealed vessel / region on the current grid) ----------
function testCase(letter, o = {}) {
  letter = String(letter).toUpperCase();
  release('all'); reseed('test:' + letter + ':' + W + 'x' + H);
  if (!fw || fw !== Math.ceil(W / CS) || fh !== Math.ceil(H / CS)) alloc();
  const full = letter === 'C' ? o.full !== false : !!o.full;
  const rect = o.rect || (full ? [0, 0, 1, 1] : [.12, .06, .88, .97]);
  const x0 = Math.round(rect[0] * W), y0 = Math.round(rect[1] * H), x1 = Math.round(rect[2] * W), y1 = Math.round(rect[3] * H);
  for (const c of crActors) if (!c.dead && c.x >= x0 - 8 && c.x < x1 + 8 && c.y >= y0 - 8 && c.y < y1 + 8) { c.dead = true; }
  const ri = ENV.defineRegion({id: 'fluid-test-' + letter, name: 'Fluid test ' + letter, kind: 'fluid-vessel', bbox: rect, policy: {containment: true, aquaticSpawn: false, burrowSpawn: false}});
  const wt = full ? 1 : 2;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = x + y * W, edge = x < x0 + wt || x >= x1 - wt || y < y0 + wt || y >= y1 - wt;
    envProt[i] = 0; world[i] = edge ? ROCK : EMPTY; envSub[i] = edge ? SUBK.vessel : 0; envRegion[i] = ri;
    age[i] = wet[i] = sun[i] = 0; gene[i] = 0; vx[i] = vy[i] = 0; burnTimer[i] = 0;
    if (edge) envProt[i] = 1;
  }
  ENV.recountRegions();
  const mode = {A: 'sealed-subcritical', B: 'co2-demo', C: 'continuum', D: 'dark-hycean'}[letter];
  if (!mode) throw new Error('testCase: A|B|C|D');
  const idx = adoptRegion(ri, {mode, ...(o.opts || {})});
  return {letter, mode, region: ri, domain: idx, rect: [x0, y0, x1, y1], stats: stats(D[idx])};
}

// ---------- UI (ENV ▾ card) ----------
let card = null, readout = null, brushOn = false;
function buildCard(host) {
  if (!host || document.getElementById('xoFluidsCard')) return;
  card = document.createElement('div'); card.className = 'card'; card.id = 'xoFluidsCard';
  card.innerHTML = `<div class="card-h">Critical fluids · phase lab <small>(illustrative normalised model)</small></div>
  <div class="row"><button class="btn" data-c="A" title="Sealed subcritical vessel: warm bottom, cold roof">Case A</button><button class="btn" data-c="B" title="CO2-inspired critical crossing (demo)">Case B</button><button class="btn" data-c="C" title="Mixed H2/H2O envelope continuum (hypothetical)">Case C</button><button class="btn" data-c="D" title="Dark-Hycean subcritical variant (hypothetical)">Case D</button></div>
  <div class="row"><label>view <select data-k="view"><option>normal</option><option>phase</option><option>density</option><option>temperature</option></select></label>
  <label><input type="checkbox" data-k="opal" checked> opalescence (cosmetic)</label><label><input type="checkbox" data-k="panel"> phase panel</label></div>
  <div class="row"><label>M1 path <select data-k="path"><option>hold</option><option>subcritical-reflux</option><option>critical-crossing</option><option>supercritical-traverse</option></select></label>
  <button class="btn" data-a="overturn">M2 overturn</button><button class="btn" data-a="brush">heat brush</button><button class="btn" data-a="release">release</button></div>
  <div class="row" data-r="readout" style="font:11px monospace;white-space:pre-wrap;opacity:.85"></div>`;
  host.appendChild(card); readout = card.querySelector('[data-r=readout]');
  card.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) { if (ENV.scene && !confirm('Build fluid test vessel ' + b.dataset.c + ' in the current canvas? (overwrites that area)')) return; testCase(b.dataset.c); }
    else if (b.dataset.a === 'overturn') overturn(null);
    else if (b.dataset.a === 'brush') { brushOn = !brushOn; b.classList.toggle('active', brushOn); }
    else if (b.dataset.a === 'release') release('all');
  });
  card.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    if (k === 'view') cfg.view = e.target.value; else if (k === 'opal') cfg.opal = e.target.checked; else if (k === 'panel') cfg.panel = e.target.checked;
    else if (k === 'path') { const d = D.find(x => x); if (d) { const zone = d.sceneWide ? {cx: d.bbox[0] + (d.bbox[2] - d.bbox[0]) * .3, cy: d.bbox[1] + (d.bbox[3] - d.bbox[1]) * .45, r: Math.min(d.bbox[2] - d.bbox[0], d.bbox[3] - d.bbox[1]) * .18} : null; setPath(d, e.target.value, {zone}); } }
  });
}
ENV.on('ui', hosts => buildCard(hosts?.env));
setTimeout(() => buildCard(document.getElementById('envHost')), 0);
ENV.on('postStep', () => {
  if (!readout || ENV.tick % 30) return; const d = D.find(x => x);
  readout.textContent = d ? `${d.id}: ${d.last?.regime}\nmass ${d.last?.total} Δ ${d.last?.errPct}% · fluid ${G.ms.toFixed(2)} ms/tick` : 'no fluid domain adopted';
});
// heat brush: shift-click cools. Only active while toggled on; consumes the pointer event so the paint tool is untouched.
const brush = e => {
  if (!brushOn || !(e.buttons & 1) || D.length < 2) return;
  const r = cvs.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  perturb(x, y, 8, e.shiftKey ? -.03 : .03); e.stopImmediatePropagation(); e.preventDefault();
};
cvs.addEventListener('pointerdown', brush, true); cvs.addEventListener('pointermove', brush, true);

// ---------- eras: TOI-M2 kind ----------
ENV.modules.eras?.defineKind?.('toi-overturn', {
  label: 'Convective overturn (TOI-M2)', fraction: [.15, .25],
  select: ctx => { const d = D.find(x => x && x.sceneWide) || D.find(x => x); if (!d) return null; const o = overturn(d, {fraction: ctx?.fraction}); return o && {cx: o.cx, cy: o.cy, r: o.r, soft: true}; },
  stages: {preview: () => {}, ramp: () => {}, transform: () => {}, seed: () => {}, settle: () => {}},
  active: () => D.some(d => d && d.overturn),
  cancel: () => { for (const d of D) if (d) d.overturn = null; },
});

if (W) alloc();
const api = {
  version: VERSION, profiles: PROFILES, modes: MODES, paths: PATHS, cfg, CS,
  adoptScene, adoptRegion, release, testCase, setPath: (d, name, o) => setPath(d, name, o), perturb, overturn,
  domains: () => D.filter(Boolean).map(d => ({idx: d.idx, id: d.id, mode: d.mode, profile: d.p.key, cells: d.cellsArr.length, bbox: d.bbox, closed: d.closed})),
  domain: idx => D[idx] || null,
  stats: idx => { const d = idx == null ? D.find(x => x) : D[idx]; return d ? stats(d) : null; },
  column: (x, idx) => { const d = idx == null ? D.find(x_ => x_) : D[idx]; return d ? columnStats(d, Math.max(0, Math.min(fw - 1, (x / CS) | 0))) : null; },
  interfaceMetric: idx => { const d = idx == null ? D.find(x => x) : D[idx]; return d ? interfaceMetric(d) : null; },
  phaseAt: (x, y) => { const c = (x >> 2) + (y >> 2) * fw, d = D[dom[c]]; if (!d) return null; return {domain: d.idx, sc: !!sc[c], T: T[c], rho: (gm[c] + liq[c]) / Math.max(1, open[c]), liquid: liq[c], gas: gm[c], condensable: gw[c]}; },
  opalescenceAt: (x, y) => { const c = (x >> 2) + (y >> 2) * fw; return dom[c] ? rO[c] || 0 : 0; },
  setView: m => { cfg.view = m; }, togglePanel: on => { cfg.panel = on ?? !cfg.panel; },
  perf: () => ({fluidMsPerTick: +G.ms.toFixed(3), scanMs: +G.scanMs.toFixed(3), physMs: +G.physMs.toFixed(3), renderMs: +G.renderMs.toFixed(3), cadence: cadence(), coarse: [fw, fh]}),
  get T() { return T; }, get usingFieldsTemp() { return T !== ownT; },
};
ENV.register('fluids', api);
