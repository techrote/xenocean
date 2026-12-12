// ============================================================================
// optics.js — ENV-OPTICS (workstream A4). Canvas-only optical model layered on the legacy
// pixel renderer through ENV.on('render', (data, census) => ...) at order 10 (render-base = 0).
//
// Runs ONLY when a scene is loaded (ENV.scene) or a dev config is set with optics.configure();
// with no scene the legacy RGBA buffer is untouched (pixel-identical to v2).
//
// Everything is computed at cell resolution: a coarse light/scatter grid (cs cells per coarse
// cell, ~5k coarse cells) is rebuilt amortised and bilinearly interpolated per pixel as a
// per-channel gain + additive term. Base pixels stay crisp; nothing blurs the canvas.
//
// Config read from the active scene (all optional, tolerant parsing):
//   scene.fluid                     'water'|'brine'|'hydrocarbon'|'continuum'|'none' (spectrum/medium default)
//   scene.env.light = {mode:'none'|'top'|'side'|'lamps', dir:[dx,dy]|deg, color:[r,g,b], intensity,
//                      gradient:number|{from,to}, ambient:number|[r,g,b],
//                      lamps:[{x,y,r,color,intensity,dir,spread,sweep,beam,caustics}] (normalised x,y,r)}
//   scene.env.optics = {attenuation:number|[kr,kg,kb], spectrum:'water'|'hydrocarbon'|'neutral',
//                      emptyAtt, waterAtt (medium multipliers), ambient, exposure,
//                      haze|aerosol: number|{color,density,top,bottom,bands,drift},
//                      scatter:0..1 (particulates), particles:'marine'|'mineral'|'organic'|'dust'|'none'|[kinds],
//                      inscatter, shafts, caustics, bloom (0..1+ strengths),
//                      palette:{deep,haze,shaft,particle} colour overrides}
// Public API: ENV.modules.optics (see register() at the end).
// ============================================================================
const O = {};
const TAU = Math.PI * 2;
const OPEN = new Uint8Array(32); OPEN[EMPTY] = 1; OPEN[WATER] = 1;
const TYPE_EMIT = new Float32Array(32); TYPE_EMIT[GLOW] = 1; TYPE_EMIT[BLOOM] = .7; TYPE_EMIT[POD] = .6; TYPE_EMIT[CORAL] = .12;
const SPECTRA = {water: [1.7, .85, .55], brine: [1.8, .9, .6], hydrocarbon: [.55, .9, 1.6], neutral: [1, 1, 1], continuum: [1.2, .95, .8]};
const PARTICLE_KINDS = {
  //            rgb               sink  drift  alpha  glint
  marine:  {rgb: [200, 216, 224], sink: .55, drift: .25, a: .32, glint: 0},
  mineral: {rgb: [236, 214, 160], sink: .18, drift: .35, a: .6, glint: 1},
  organic: {rgb: [226, 170, 96],  sink: .35, drift: .2,  a: .5, glint: 0},
  dust:    {rgb: [232, 230, 222], sink: .04, drift: .55, a: .45, glint: .4},
};
const KIND_LIST = Object.keys(PARTICLE_KINDS);

// ---------- state ----------
let cfg = null, devCfg = null, cfgDirty = true;
let tier = 2, tierAuto = true, tierLock = -1, overBudget = 0, underBudget = 0;
let cs = 4, fw = 0, fh = 0, FN = 0, gW = 0, gH = 0;
let occE, occW, occS, emR, emG, emB, sunR, sunG, sunB, tmpR, tmpG, tmpB, bloR, bloG, bloB;
let lamR, lamG, lamB, scat, hazeF, shaftS;
let cG, cA, cO;           // composed coarse: gain(3), addAll(3), addOpen(3) interleaved stride 3
let rowBuf, rowDelta, colX0, colWX; // per-row upsample buffers
let surf = new Int32Array(0), surfN = 0;
let scanFull = true, renders = 0, lastSim = -1, lastPixelTheme = -1;
const perf = {ms: 0, scanMs: 0, pixels: 0, renders: 0, parts: {pre: 0, compose: 0, pixels: 0}};
const handles = {refract: new Map(), scatter: new Map(), light: new Map()};
let nextHandle = 1;
const pulses = [];
// particles (struct of arrays)
let pCount = 0, pX = new Float32Array(0), pY = pX, pK = new Uint8Array(0), pS = new Uint32Array(0), pGen = new Uint32Array(0);

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const hash32 = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };
const hash01 = (a, b) => hash32(a, b) / 4294967296;
const rgbOf = (v, d) => Array.isArray(v) && v.length >= 3 ? [+v[0] || 0, +v[1] || 0, +v[2] || 0] : typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v) ? hexRGB(v) : d;
function hexRGB(s) { s = s.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
const num = (v, d) => Number.isFinite(+v) && v !== null && v !== '' && typeof v !== 'object' ? +v : d;

// ---------- configuration ----------
function sceneEnv() {
  if (devCfg) return devCfg;
  const s = ENV.scene; if (!s) return null;
  return {fluid: s.fluid, light: s.env?.light, optics: s.env?.optics, look: s.look};
}
function resolve() {
  cfgDirty = false;
  const src = sceneEnv();
  if (!src) { cfg = null; return; }
  const L = src.light || {}, Op = src.optics || {};
  const fluid = src.fluid || 'water';
  const gas = fluid === 'none' || Op.medium === 'gas';
  const spectrum = SPECTRA[Op.spectrum] || SPECTRA[fluid] || SPECTRA.water;
  let att = Op.attenuation;
  att = Array.isArray(att) ? [num(att[0], 1), num(att[1], 1), num(att[2], 1)] : spectrum.map(k => k * num(att, gas ? .25 : 1.4));
  let mode = L.mode || (Array.isArray(L.lamps) && L.lamps.length ? 'lamps' : 'top');
  let dir = L.dir;
  if (typeof dir === 'number') dir = [Math.cos(dir * Math.PI / 180), Math.sin(dir * Math.PI / 180)];
  if (!Array.isArray(dir)) dir = mode === 'side' ? [1, .28] : [.12, 1];
  let dl = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / dl, dir[1] / dl];
  const amb = L.ambient ?? Op.ambient;
  const ambient = Array.isArray(amb) ? amb.map(v => clamp01(num(v, .2))) : [1, 1, 1].map(() => clamp01(num(amb, mode === 'none' ? .16 : .22)));
  const grad = L.gradient;
  const gFrom = typeof grad === 'object' && grad ? num(grad.from, 1) : 1, gTo = typeof grad === 'object' && grad ? num(grad.to, 1) : 1 - num(grad, 0);
  const pal = Op.palette && typeof Op.palette === 'object' ? Op.palette : {};
  let haze = Op.haze ?? Op.aerosol;
  if (typeof haze === 'number') haze = {density: haze};
  if (haze && typeof haze === 'object' && num(haze.density, 0) > 0) {
    haze = {color: rgbOf(haze.color || pal.haze, [214, 140, 62]), density: clamp01(num(haze.density, .3)), top: clamp01(num(haze.top, 0)),
      bottom: clamp01(num(haze.bottom, .5)), bands: Math.max(0, num(haze.bands, 4)), drift: num(haze.drift, .04)};
  } else haze = null;
  let kinds = Op.particles;
  if (kinds == null) kinds = gas ? (fluid === 'none' ? 'dust' : 'organic') : fluid === 'hydrocarbon' ? 'organic' : 'marine';
  if (!Array.isArray(kinds)) kinds = [kinds];
  kinds = kinds.filter(k => PARTICLE_KINDS[k]).map(k => KIND_LIST.indexOf(k));
  const lightCol = rgbOf(L.color, [255, 246, 228]).map(v => v / 255);
  cfg = {
    fluid, gas, att, mode, dir, ambient, gFrom, gTo,
    intensity: mode === 'none' || mode === 'lamps' ? 0 : num(L.intensity, 1),
    color: lightCol, exposure: num(Op.exposure, 1.08),
    emptyAtt: num(Op.emptyAtt, gas ? .06 : 1), waterAtt: num(Op.waterAtt, gas ? 1 : 1.15),
    haze, kinds, scatter: clamp01(num(Op.scatter, .35)),
    inscatter: num(Op.inscatter, gas ? .02 : .07), deep: rgbOf(pal.deep, gas ? [40, 34, 30] : [24, 70, 104]),
    shafts: num(Op.shafts, mode === 'top' || mode === 'side' ? .7 : 0), caustics: num(Op.caustics, mode === 'top' && !gas ? .6 : 0),
    bloom: num(Op.bloom, .8), shaftCol: rgbOf(pal.shaft, null), particleCol: rgbOf(pal.particle, null),
    lamps: (Array.isArray(L.lamps) ? L.lamps : []).map(l => lampDesc(l, true)),
    fromFields: !!Op.fromFields,
  };
  scanFull = true; lastSim = -1; seedParticles();
}
function lampDesc(l, norm = true) {
  const k = norm ? 1 : 0;
  let dir = l.dir; if (typeof dir === 'number') dir = [Math.cos(dir * Math.PI / 180), Math.sin(dir * Math.PI / 180)];
  if (Array.isArray(dir)) { const d = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / d, dir[1] / d]; } else dir = null;
  return {x: num(l.x, .5), y: num(l.y, .1), r: num(l.r, .25), norm: k, color: rgbOf(l.color, [210, 236, 255]).map(v => v / 255),
    intensity: num(l.intensity, 1), dir, spread: num(l.spread, 28) * Math.PI / 180, sweep: num(l.sweep, 0), sweepRate: num(l.sweepRate, .25),
    beam: num(l.beam, dir ? .6 : 0), caustics: num(l.caustics, 0), on: l.on !== false};
}
function active() {
  if (cfgDirty) resolve();
  return !!cfg && (ENV.features.realism || ENV.features.flashy);
}

// ---------- allocation ----------
let emitIdx = new Int32Array(0), emitCnt = new Int32Array(0), emitCap = 0;
let colC, invArea, segXs, segXe, segC, segW0, segDW, segN = 0, surfCnt, surfCap = 0, scanRow = 0;
function ensureGrid() {
  if (gW === W && gH === H && fw) return;
  gW = W; gH = H;
  cs = Math.max(2, Math.round(Math.sqrt(N / 2600)));
  fw = Math.ceil(W / cs); fh = Math.ceil(H / cs); FN = fw * fh;
  const f = () => new Float32Array(FN);
  occE = f(); occW = f(); occS = f(); emR = f(); emG = f(); emB = f(); sunR = f(); sunG = f(); sunB = f();
  tmpR = f(); tmpG = f(); tmpB = f(); bloR = f(); bloG = f(); bloB = f(); lamR = f(); lamG = f(); lamB = f();
  scat = f(); hazeF = f(); shaftS = f(); invArea = f();
  for (let c = 0; c < FN; c++) { const cx = c % fw, cy = (c / fw) | 0; invArea[c] = 1 / ((Math.min(cs, W - cx * cs) * Math.min(cs, H - cy * cs)) || 1); }
  cG = new Float32Array(FN * 3); cA = new Float32Array(FN * 3); cO = new Float32Array(FN * 3);
  rowBuf = new Float32Array(fw * 9 + 18); rowDelta = new Float32Array(fw * 9 + 18);
  colC = new Int32Array(W); for (let x = 0; x < W; x++) colC[x] = (x / cs) | 0;
  // Horizontal upsampling segments: within a segment the bilinear weight is linear in x, so the
  // per-pixel loop uses forward differences (one add per channel) instead of a lerp.
  colX0 = new Int32Array(W); colWX = new Float32Array(W);
  segXs = new Int32Array(fw + 2); segXe = new Int32Array(fw + 2); segC = new Int32Array(fw + 2); segW0 = new Float32Array(fw + 2); segDW = new Float32Array(fw + 2); segN = 0;
  let prevKey = -1;
  for (let x = 0; x < W; x++) {
    let u = (x + .5) / cs - .5, clampd = 0; if (u < 0) { u = 0; clampd = 1; } if (u > fw - 1) { u = fw - 1; clampd = 2; }
    let x0 = Math.floor(u); if (x0 > fw - 2) x0 = Math.max(0, fw - 2);
    colX0[x] = x0; colWX[x] = fw > 1 ? u - x0 : 0;
    const key = x0 * 4 + clampd;
    if (key !== prevKey) { segXs[segN] = x; segC[segN] = x0; segW0[segN] = colWX[x]; segDW[segN] = clampd || fw < 2 ? 0 : 1 / cs; segN++; prevKey = key; }
    segXe[segN - 1] = x + 1;
  }
  surfCap = Math.max(8, 2 * W); surf = new Int32Array(fh * surfCap); surfCnt = new Int32Array(fh); surfN = 0;
  emitCap = Math.max(8, 2 * W); emitIdx = new Int32Array(fh * emitCap); emitCnt = new Int32Array(fh);
  scanFull = true; scanRow = 0; seedParticles();
}

// ---------- amortised scan: occupancy, emitters, illuminated surfaces ----------
// A band of coarse rows is rescanned every render (full cycle every 3-9 renders by tier); the
// light sweep / bloom blur / scatter evaluation run once per completed cycle.
const subEmit = new Float32Array(256), subType = new Int16Array(256);
function refreshSubs() { for (const s of ENV.substances) { subEmit[s.id] = s.emissive || 0; subType[s.id] = s.type ?? -1; } }
function scanBand(d, cy0, cy1) {
  const c0 = cy0 * fw, c1 = cy1 * fw;
  occE.fill(0, c0, c1); occW.fill(0, c0, c1); occS.fill(0, c0, c1); emR.fill(0, c0, c1); emG.fill(0, c0, c1); emB.fill(0, c0, c1);
  const dir = cfg.dir, vertical = Math.abs(dir[1]) >= Math.abs(dir[0]);
  const up = vertical ? (dir[1] >= 0 ? -W : W) : (dir[0] >= 0 ? -1 : 1);
  const wantSurf = cfg.intensity > 0 && cfg.caustics > 0;
  const wld = world, sub = envSub, cc = colC;
  for (let cy = cy0; cy < cy1; cy++) {
    surfCnt[cy] = 0; emitCnt[cy] = 0; const sBase = cy * surfCap, eBase = cy * emitCap;
    const ya = cy * cs, yb = Math.min(H, ya + cs), row = cy * fw;
    for (let y = ya, i = ya * W; y < yb; y++) {
      for (let x = 0; x < W; x++, i++) {
        const t = wld[i], c = row + cc[x];
        if (t === EMPTY) { occE[c]++; continue; }
        if (t === WATER) { occW[c]++; continue; }
        occS[c]++;
        if (wantSurf && surfCnt[cy] < surfCap) { const j = i + up; if (j >= 0 && j < N && OPEN[wld[j]] && (vertical || (j / W | 0) === y)) surf[sBase + surfCnt[cy]++] = i; }
        let e = TYPE_EMIT[t];
        const s = sub[i];
        if (s && subEmit[s] > e && (subType[s] < 0 || subType[s] === t)) e = subEmit[s];
        if (e > 0) { const k = i << 2; emR[c] += d[k] * e; emG[c] += d[k + 1] * e; emB[c] += d[k + 2] * e; if (emitCnt[cy] < emitCap) emitIdx[eBase + emitCnt[cy]++] = i; }
      }
    }
  }
  const inv = 1 / (cs * cs);
  for (let c = c0; c < c1; c++) { const k = invArea[c]; occE[c] *= k; occW[c] *= k; occS[c] *= k; emR[c] *= inv; emG[c] *= inv; emB[c] *= inv; }
}
function scan(d) {
  const t0 = performance.now();
  refreshSubs();
  if (scanFull) { scanBand(d, 0, fh); scanRow = fh; scanFull = false; }
  else {
    const period = tier >= 2 ? 3 : tier ? 5 : 8, rows = Math.max(1, Math.ceil(fh / period));
    const r1 = Math.min(fh, scanRow + rows); scanBand(d, scanRow, r1); scanRow = r1;
  }
  if (scanRow >= fh) { scanRow = 0; finalizeScan(); }
  perf.scanMs += .1 * (performance.now() - t0 - perf.scanMs);
}
function finalizeScan() {
  surfN = 0; for (let cy = 0; cy < fh; cy++) surfN += surfCnt[cy];
  sweepLight();
  blurEmission();
  evalScatter();
}

// Directional light: one sweep along the dominant axis, each coarse cell reads the bilinear
// upstream value (Beer-Lambert per channel; solids block). sun* holds light ARRIVING at the cell.
function sweepLight() {
  sunR.fill(0); sunG.fill(0); sunB.fill(0);
  const I = cfg.intensity; if (!(I > 0)) return;
  const [dx, dy] = cfg.dir, vertical = Math.abs(dy) >= Math.abs(dx);
  const a = cfg.att, eA = cfg.emptyAtt, wA = cfg.waterAtt, col = cfg.color;
  const len = vertical ? fh : fw, wid = vertical ? fw : fh;
  const slope = vertical ? dx / Math.abs(dy) : dy / Math.abs(dx);
  // attenuation = optical depth across the canvas along the light's dominant axis
  const step = Math.hypot(1, slope), depthStep = step * cs / (vertical ? H : W), SOLID = .5 * step;
  const rev = vertical ? dy < 0 : dx < 0;
  const at = (l, w) => vertical ? (rev ? fh - 1 - l : l) * fw + w : w * fw + (rev ? fw - 1 - l : l);
  for (let l = 0; l < len; l++) {
    for (let w = 0; w < wid; w++) {
      const c = at(l, w);
      let r, g, b;
      if (l === 0) {
        // entry edge: gradient across the perpendicular coordinate (star-facing side = from)
        const u = wid > 1 ? w / (wid - 1) : 0, s = I * (cfg.gFrom + (cfg.gTo - cfg.gFrom) * (rev ? 1 - u : u));
        r = col[0] * s; g = col[1] * s; b = col[2] * s;
      } else {
        const uw = w - slope;
        if (uw < 0 || uw > wid - 1) {
          // ray leaves through the side edge: continue from the nearest edge cell of the previous line
          const ce = at(l - 1, uw < 0 ? 0 : wid - 1);
          r = tmpR[ce]; g = tmpG[ce]; b = tmpB[ce];
        } else {
          const w0 = Math.floor(uw), f = uw - w0, w1 = Math.min(wid - 1, w0 + 1), c0 = at(l - 1, w0), c1 = at(l - 1, w1);
          r = tmpR[c0] + (tmpR[c1] - tmpR[c0]) * f; g = tmpG[c0] + (tmpG[c1] - tmpG[c0]) * f; b = tmpB[c0] + (tmpB[c1] - tmpB[c0]) * f;
        }
      }
      sunR[c] = r; sunG[c] = g; sunB[c] = b;
      const med = (occE[c] * eA + occW[c] * wA) * depthStep, sol = occS[c] * SOLID;
      tmpR[c] = r * Math.exp(-(a[0] * med + sol)); tmpG[c] = g * Math.exp(-(a[1] * med + sol)); tmpB[c] = b * Math.exp(-(a[2] * med + sol));
    }
  }
}
function blurEmission() {
  const rad = tier >= 2 ? 2 : 1;
  boxBlur(emR, bloR, rad); boxBlur(emG, bloG, rad); boxBlur(emB, bloB, rad);
  // emission tied to local chemical energy when fields exist (ENC-F1)
  const F = ENV.modules.fields;
  if (F?.has?.('chem')) for (let c = 0; c < FN; c++) {
    const x = (c % fw + .5) * cs, y = ((c / fw | 0) + .5) * cs, k = .6 + .8 * clamp01(F.at('chem', x, y) || 0);
    bloR[c] *= k; bloG[c] *= k; bloB[c] *= k;
  }
}
function boxBlur(src, dst, r) {
  // separable box blur on the coarse grid (tmpR used as scratch is not safe here: own scratch)
  const s = boxBlur.s && boxBlur.s.length === FN ? boxBlur.s : (boxBlur.s = new Float32Array(FN));
  const n = 2 * r + 1;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    let a = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < fw) a += src[y * fw + xx]; }
    s[y * fw + x] = a / n;
  }
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    let a = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < fh) a += s[yy * fw + x]; }
    dst[y * fw + x] = a / n;
  }
}
function evalScatter() {
  scat.fill(0);
  if (!handles.scatter.size) return;
  const F = ENV.modules.fields;
  for (const h of handles.scatter.values()) {
    if (!layerOn(h.layer) || !(h.strength > 0)) continue;
    const src = h.source;
    for (let c = 0; c < FN; c++) {
      const x = (c % fw + .5) * cs, y = ((c / fw | 0) + .5) * cs;
      let v = 0;
      try {
        if (typeof src === 'function') v = +src(x, y) || 0;
        else if (typeof src === 'string' && F?.at) {
          if (h.mode === 'gradient') { const e = cs; v = Math.hypot((F.at(src, x + e, y) || 0) - (F.at(src, x - e, y) || 0), (F.at(src, x, y + e) || 0) - (F.at(src, x, y - e) || 0)) * h.gain; }
          else v = F.at(src, x, y) || 0;
        } else if (src && src.length && h.fw) { // raw array on a given grid
          const fx = Math.min(h.fw - 1, (x / W * h.fw) | 0), fy = Math.min(h.fh - 1, (y / H * h.fh) | 0); v = src[fy * h.fw + fx] || 0;
        }
      } catch (e) { v = 0; }
      if (v > 0) scat[c] = Math.min(1.5, scat[c] + clamp01(v) * h.strength);
    }
    h.color3 = h.color;
  }
}

// ---------- per-frame coarse composition ----------
function layerOn(layer) { return layer === 'realism' ? ENV.features.realism : ENV.features.flashy; }
function lampList() {
  const out = [];
  for (const l of cfg.lamps) if (l.on) out.push(l);
  for (const h of handles.light.values()) if (h.on) out.push(h);
  if(ENV.scene)for(const e of ENV.modules.fields?.emitters?.()||[]){
    if(e.kind!=='light'||!e.on||!(e.intensity>0))continue;
    out.push({...lampDesc({x:e.x,y:e.y,r:e.r,intensity:e.intensity,dir:[Math.cos(e.angle||0),Math.sin(e.angle||0)],spread:(e.cone||.45)*180/Math.PI,beam:0},false),region:e.region});
  }
  return out;
}
function composeLamps(t) {
  lamR.fill(0); lamG.fill(0); lamB.fill(0); shaftS.fill(0);
  const lamps = lampList(); if (!lamps.length) return lamps;
  const D = Math.max(W, H);
  for (const l of lamps) {
    const lx = l.norm ? l.x * W : l.x, ly = l.norm ? l.y * H : l.y, R = Math.max(2, l.norm ? l.r * D : l.r);
    let dir = l.dir;
    if (dir && l.sweep) { const a = Math.atan2(dir[1], dir[0]) + l.sweep * Math.PI / 180 * Math.sin(t * l.sweepRate * TAU); dir = [Math.cos(a), Math.sin(a)]; }
    l._x = lx; l._y = ly; l._R = R; l._d = dir;
    const cosS = Math.cos(l.spread), I = l.intensity;
    const x0 = Math.max(0, Math.floor((lx - R) / cs)), x1 = Math.min(fw - 1, Math.ceil((lx + R) / cs));
    const y0 = Math.max(0, Math.floor((ly - R) / cs)), y1 = Math.min(fh - 1, Math.ceil((ly + R) / cs));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const px = (cx + .5) * cs - lx, py = (cy + .5) * cs - ly, d = Math.hypot(px, py);
      if (d >= R) continue;
      if(l.region>=0){const i=Math.min(W-1,Math.floor((cx+.5)*cs))+Math.min(H-1,Math.floor((cy+.5)*cs))*W;if(envRegion[i]!==l.region)continue;}
      let w = 1 - d / R; w *= w;
      let cone = 1;
      if (dir) { const cd = d > 1e-3 ? (px * dir[0] + py * dir[1]) / d : 1; cone = clamp01((cd - cosS) / Math.max(.02, 1 - cosS) * 1.6); cone *= cone; w *= .25 + .75 * cone; }
      const c = cy * fw + cx;
      // crude self-shadow: cells deep inside solids receive little lamp light
      const k = w * I * (1 - .75 * occS[c]);
      lamR[c] += l.color[0] * k; lamG[c] += l.color[1] * k; lamB[c] += l.color[2] * k;
      if (dir && l.beam) shaftS[c] += l.beam * (1 - d / R) * cone * (1 - occS[c]);
    }
  }
  return lamps;
}
let shaftTab = new Float32Array(0), shaftQTab = new Float32Array(0), hazePh = new Float32Array(0);
function compose(t) {
  const R = ENV.features.realism, Fl = ENV.features.flashy;
  const lamps = composeLamps(t);
  const amb = cfg.ambient, ex = cfg.exposure, hz = R ? cfg.haze : null, inS = cfg.inscatter, deep = cfg.deep;
  // In authored scenes retain 45% of the unfiltered palette in the composed lighting transfer.
  // Dedicated optical experiments keep their full-strength reference transfer.
  const mix = ENV.scene && !devCfg ? .55 : 1;
  const shafts = Fl && cfg.intensity > 0 ? cfg.shafts * (tier ? 1 : .6) : 0;
  const shaftCol = cfg.shaftCol ? cfg.shaftCol.map(v => v / 255) : cfg.color;
  const bloomK = Fl ? cfg.bloom * 3.2 : 0, emitLightK = R ? .006 * (1 + cfg.bloom) : 0;
  const [dx, dy] = cfg.dir;
  let scatCol = [235, 240, 245], scatK = 0;
  for (const h of handles.scatter.values()) if (layerOn(h.layer) && h.strength > 0) { scatCol = h.color; scatK = 1; }
  // 1D tables: shafts depend on the coordinate across the beam (p) and along it (q)
  let pMin = 0, qMin = 0;
  if (shafts > 0) {
    const ps = [0, W * -dy, H * dx, W * -dy + H * dx], qs = [0, W * dx, H * dy, W * dx + H * dy];
    pMin = Math.floor(Math.min(...ps)) - 2; qMin = Math.floor(Math.min(...qs)) - 2;
    const pn = Math.ceil(Math.max(...ps)) - pMin + 4, qn = Math.ceil(Math.max(...qs)) - qMin + 4;
    if (shaftTab.length < pn) shaftTab = new Float32Array(pn);
    if (shaftQTab.length < qn) shaftQTab = new Float32Array(qn);
    for (let k = 0; k < pn; k++) {
      const p = k + pMin;
      const s1 = Math.max(0, Math.sin(p * .052 + t * .17 + 1.3 * Math.sin(p * .011 - t * .05)));
      const s2 = Math.max(0, Math.sin(p * .097 - t * .11 + .7));
      shaftTab[k] = (s1 * s1 * s1 * .65 + s2 * s2 * s2 * s2 * .45) * shafts * 70;
    }
    for (let k = 0; k < qn; k++) shaftQTab[k] = .72 + .28 * Math.sin((k + qMin) * .021 - t * .35);
  }
  if (hz && hz.bands > 0) {
    if (hazePh.length < fw) hazePh = new Float32Array(fw);
    for (let cx = 0; cx < fw; cx++) { const x = (cx + .5) * cs; hazePh[cx] = 1.7 * Math.sin(x * .011 + t * hz.drift) + .8 * Math.sin(x * .027 - t * hz.drift * 1.7); }
  }
  let anyAdd = 0;
  for (let cy = 0, c = 0; cy < fh; cy++) {
    const y = (cy + .5) * cs, yn = y / H;
    let hzRow = 0;
    if (hz) {
      const span = Math.max(.02, hz.bottom - hz.top);
      const u = (yn - hz.top) / span; // 0 at top of layer, 1 at bottom
      hzRow = u < -.15 || u > 1.15 ? 0 : hz.density * Math.min(1, (u + .15) / .3) * Math.min(1, (1.15 - u) / .3);
    }
    const hzArg = yn * (hz ? hz.bands : 0) * TAU;
    for (let cx = 0; cx < fw; cx++, c++) {
      const x = (cx + .5) * cs, open = 1 - occS[c];
      let lr = sunR[c] + lamR[c], lg = sunG[c] + lamG[c], lb = sunB[c] + lamB[c];
      if (emitLightK) { lr += bloR[c] * emitLightK; lg += bloG[c] * emitLightK; lb += bloB[c] * emitLightK; }
      const k3 = c * 3;
      let gr, gg, gb;
      if (R) {
        gr = amb[0] + (1 - amb[0]) * lr * ex; gg = amb[1] + (1 - amb[1]) * lg * ex; gb = amb[2] + (1 - amb[2]) * lb * ex;
        if (gr > 1.6) gr = 1.6; if (gg > 1.6) gg = 1.6; if (gb > 1.6) gb = 1.6;
      } else { gr = gg = gb = 1; }
      let ar = 0, ag = 0, ab = 0;
      // veiling in-scatter of the medium: dim, tinted, proportional to local light
      if (R && inS > 0) { const lum = (lr + lg + lb) * .333, m = (occE[c] * cfg.emptyAtt + occW[c] * cfg.waterAtt) * inS * Math.min(1, lum); ar += deep[0] * m; ag += deep[1] * m; ab += deep[2] * m; }
      if (hzRow > 0) {
        // banded aerosol layer drifting slowly; lit by the local light
        const band = hz.bands > 0 ? .62 + .38 * Math.sin(hzArg + hazePh[cx]) : 1;
        const f = Math.min(.85, hzRow * band * (.55 + .45 * open)), lum = .45 + .55 * Math.min(1.2, (lr + lg + lb) * .333);
        gr *= 1 - f; gg *= 1 - f; gb *= 1 - f;
        ar += hz.color[0] * f * lum; ag += hz.color[1] * f * lum; ab += hz.color[2] * f * lum;
      }
      cG[k3] = 1 + (gr-1)*mix; cG[k3 + 1] = 1 + (gg-1)*mix; cG[k3 + 2] = 1 + (gb-1)*mix;
      cA[k3] = ar*mix; cA[k3 + 1] = ag*mix; cA[k3 + 2] = ab*mix;
      let or = 0, og = 0, ob = 0;
      if (shafts > 0 && open > .05) {
        const s = shaftTab[(x * -dy + y * dx - pMin) | 0] * shaftQTab[(x * dx + y * dy - qMin) | 0] * open;
        or += shaftCol[0] * s * sunR[c]; og += shaftCol[1] * s * sunG[c]; ob += shaftCol[2] * s * sunB[c];
      }
      if (Fl && shaftS[c] > 0) { const ls = lamR[c] + lamG[c] + lamB[c], s = shaftS[c] * 46 * open * 3 / Math.max(.05, ls); or += lamR[c] * s; og += lamG[c] * s; ob += lamB[c] * s; }
      if (bloomK) { or += Math.min(140, bloR[c] * bloomK) * open; og += Math.min(140, bloG[c] * bloomK) * open; ob += Math.min(140, bloB[c] * bloomK) * open; }
      if (scatK && scat[c] > 0) {
        const lum = .3 + .7 * Math.min(1, (lr + lg + lb) * .333), s = scat[c] * lum * open * .55;
        or += scatCol[0] * s; og += scatCol[1] * s; ob += scatCol[2] * s;
      }
      cO[k3] = or*mix; cO[k3 + 1] = og*mix; cO[k3 + 2] = ob*mix;
      anyAdd += ar + ag + ab + or + og + ob;
    }
  }
  composeHasAdd = anyAdd > .5;
  return lamps;
}
let composeHasAdd = true;

// ---------- per-pixel application ----------
// Bilinear upsampling of the coarse terms with forward differences inside each horizontal segment.
// Per segment the cheapest loop is chosen: gain only / gain+add / gain+add+open-only add.
const fwG = () => fw, fhG = () => fh, csG = () => cs;
function applyPixels(d) {
  const rb = rowBuf, wld = world, open = OPEN, G = cG, A = cA, Oo = cO, sXs = segXs, sXe = segXe, sC = segC, sW0 = segW0, sDW = segDW, nSeg = segN;
  const fw = fwG(), fh = fhG(), cs = csG(), W_ = W, H_ = H;
  const fw3 = fw * 3, EPSA = .25, rd = rowDelta;
  let bandKey = -1;
  for (let y = 0; y < H_; y++) {
    let v = (y + .5) / cs - .5, clampd = 0; if (v < 0) { v = 0; clampd = 1; } if (v > fh - 1) { v = fh - 1; clampd = 2; }
    let y0 = Math.floor(v); if (y0 > fh - 2) y0 = Math.max(0, fh - 2);
    const wy = fh > 1 ? v - y0 : 0, key = y0 * 4 + clampd;
    // rb layout per coarse cell c (stride 9): [Gr,Gg,Gb, Ar,Ag,Ab, Or,Og,Ob]; vertical forward differences
    // inside each band of rows between two coarse centres (rd = per-row increment).
    if (key !== bandKey) {
      bandKey = key;
      const r0 = y0 * fw3, r1 = Math.min(fh - 1, y0 + 1) * fw3, dy = clampd || fh < 2 ? 0 : 1 / cs;
      for (let c = 0, j = 0, a0 = r0, a1 = r1; c < fw; c++, j += 9, a0 += 3, a1 += 3) {
        for (let ch = 0; ch < 3; ch++) {
          let e = G[a1 + ch] - G[a0 + ch]; rb[j + ch] = G[a0 + ch] + e * wy; rd[j + ch] = e * dy;
          e = A[a1 + ch] - A[a0 + ch]; rb[j + 3 + ch] = A[a0 + ch] + e * wy; rd[j + 3 + ch] = e * dy;
          e = Oo[a1 + ch] - Oo[a0 + ch]; rb[j + 6 + ch] = Oo[a0 + ch] + e * wy; rd[j + 6 + ch] = e * dy;
        }
      }
    } else for (let j = 0, n = fw * 9; j < n; j++) rb[j] += rd[j];
    let i = y * W_;
    for (let sgi = 0; sgi < nSeg; sgi++) {
      const c9 = sC[sgi] * 9, w0 = sW0[sgi], dw = sDW[sgi], xs = sXs[sgi], xe = sXe[sgi];
      const dGr = rb[c9 + 9] - rb[c9], dGg = rb[c9 + 10] - rb[c9 + 1], dGb = rb[c9 + 11] - rb[c9 + 2];
      let gr = rb[c9] + dGr * w0, gg = rb[c9 + 1] + dGg * w0, gb = rb[c9 + 2] + dGb * w0;
      const sGr = dGr * dw, sGg = dGg * dw, sGb = dGb * dw;
      const aSum = rb[c9 + 3] + rb[c9 + 4] + rb[c9 + 5] + rb[c9 + 12] + rb[c9 + 13] + rb[c9 + 14];
      const oSum = rb[c9 + 6] + rb[c9 + 7] + rb[c9 + 8] + rb[c9 + 15] + rb[c9 + 16] + rb[c9 + 17];
      if (aSum < EPSA && oSum < EPSA) {
        for (let p = i << 2, pe = (i + xe - xs) << 2; p < pe; p += 4) {
          d[p] = d[p] * gr; d[p + 1] = d[p + 1] * gg; d[p + 2] = d[p + 2] * gb;
          gr += sGr; gg += sGg; gb += sGb;
        }
        i += xe - xs; continue;
      }
      const dAr = rb[c9 + 12] - rb[c9 + 3], dAg = rb[c9 + 13] - rb[c9 + 4], dAb = rb[c9 + 14] - rb[c9 + 5];
      let ar = rb[c9 + 3] + dAr * w0, ag = rb[c9 + 4] + dAg * w0, ab = rb[c9 + 5] + dAb * w0;
      const sAr = dAr * dw, sAg = dAg * dw, sAb = dAb * dw;
      if (oSum < EPSA) {
        for (let p = i << 2, pe = (i + xe - xs) << 2; p < pe; p += 4) {
          d[p] = d[p] * gr + ar; d[p + 1] = d[p + 1] * gg + ag; d[p + 2] = d[p + 2] * gb + ab;
          gr += sGr; gg += sGg; gb += sGb; ar += sAr; ag += sAg; ab += sAb;
        }
        i += xe - xs; continue;
      }
      const dOr = rb[c9 + 15] - rb[c9 + 6], dOg = rb[c9 + 16] - rb[c9 + 7], dOb = rb[c9 + 17] - rb[c9 + 8];
      let or = rb[c9 + 6] + dOr * w0, og = rb[c9 + 7] + dOg * w0, ob = rb[c9 + 8] + dOb * w0;
      const sOr = dOr * dw, sOg = dOg * dw, sOb = dOb * dw;
      for (let x = xs; x < xe; x++, i++) {
        const p = i << 2;
        if (open[wld[i]] && !envSceneArt?.[i]) { d[p] = d[p] * gr + ar + or; d[p + 1] = d[p + 1] * gg + ag + og; d[p + 2] = d[p + 2] * gb + ab + ob; }
        else { d[p] = d[p] * gr + ar; d[p + 1] = d[p + 1] * gg + ag; d[p + 2] = d[p + 2] * gb + ab; }
        gr += sGr; gg += sGg; gb += sGb; ar += sAr; ag += sAg; ab += sAb; or += sOr; og += sOg; ob += sOb;
      }
    }
  }
}
// Emitters are the light: they keep (most of) their own brightness at depth. Their colours are
// saved before the gain pass and restored as max(lit, original*floor) afterwards. The emitter list
// comes from the amortised scan (stale entries are re-validated against the current material).
let emitSave = new Uint8ClampedArray(0);
function emitterFloor(i) {
  if(envSceneArt?.[i])return 0; // foreground art cannot inherit buried material emission
  const t = world[i]; let e = TYPE_EMIT[t]; const s = envSub[i];
  if (s && subEmit[s] > e && (subType[s] < 0 || subType[s] === t)) e = subEmit[s] * .9 + .1;
  return e * .9;
}
function saveEmitters(d) {
  if (!ENV.features.realism) return 0;
  let n = 0; for (let cy = 0; cy < fh; cy++) n += emitCnt[cy];
  if (emitSave.length < n * 3) emitSave = new Uint8ClampedArray(n * 3 + 3072);
  for (let cy = 0, k = 0; cy < fh; cy++) for (let m = cy * emitCap, me = m + emitCnt[cy]; m < me; m++, k += 3) {
    const p = emitIdx[m] << 2; emitSave[k] = d[p]; emitSave[k + 1] = d[p + 1]; emitSave[k + 2] = d[p + 2];
  }
  return n;
}
function restoreEmitters(d, n) {
  if (!n) return;
  for (let cy = 0, k = 0; cy < fh; cy++) for (let m = cy * emitCap, me = m + emitCnt[cy]; m < me; m++, k += 3) {
    const i = emitIdx[m], f = emitterFloor(i); if (f <= 0) continue;
    const p = i << 2, r = emitSave[k] * f, g = emitSave[k + 1] * f, b = emitSave[k + 2] * f;
    if (d[p] < r) d[p] = r; if (d[p + 1] < g) d[p + 1] = g; if (d[p + 2] < b) d[p + 2] = b;
  }
}
// coarse light at a cell (0..~1.3 per channel); used by particles/caustics/inspector
function coarseAt(x, y) { const cx = Math.min(fw - 1, Math.max(0, (x / cs) | 0)), cy = Math.min(fh - 1, Math.max(0, (y / cs) | 0)); return cy * fw + cx; }

function drawCaustics(d, t) {
  if (!ENV.features.flashy || !(cfg.caustics > 0) || tier < 1 || !surfN) return;
  const k = cfg.caustics * 120, col = cfg.color, down = Math.abs(cfg.dir[1]) >= Math.abs(cfg.dir[0]) ? (cfg.dir[1] >= 0 ? W : -W) : (cfg.dir[0] >= 0 ? 1 : -1);
  for (let cy = 0; cy < fh; cy++) for (let n = cy * surfCap, ne = n + surfCnt[cy]; n < ne; n++) {
    const i = surf[n]; if (OPEN[world[i]]) continue;
    const x = i % W, y = (i / W) | 0, c = coarseAt(x, y);
    const l = (sunR[c] + sunG[c] + sunB[c]) * .333; if (l < .04) continue;
    const a = x * .21 + 1.8 * Math.sin(x * .067 + t * .9) + t * .6 + y * .05;
    const b = x * .137 - 1.3 * Math.sin(x * .041 - t * .7 + y * .05) - t * .45;
    const v = Math.sin(a) + Math.sin(b) - 1.05; if (v <= 0) continue;
    const s = Math.min(1, v / .95) * l * k;
    let p = i << 2;
    d[p] += col[0] * s; d[p + 1] += col[1] * s; d[p + 2] += col[2] * s;
    const j = i + down; if (j >= 0 && j < N && !OPEN[world[j]]) { p = j << 2; const h = s * .45; d[p] += col[0] * h; d[p + 1] += col[1] * h; d[p + 2] += col[2] * h; }
  }
}
// thin moving caustic filaments inside lamp cones (EUR-F1 probe lamp), bounded by pixel budget
function drawLampFilaments(d, t, lamps) {
  if (!ENV.features.flashy || tier < 2 || !lamps) return;
  let budget = 26000;
  for (const l of lamps) {
    if (!(l.caustics > 0) || !l._d) continue;
    const R = l._R, lx = l._x, ly = l._y, dir = l._d, cosS = Math.cos(l.spread);
    // bounding box of the cone sector only
    const a0 = Math.atan2(dir[1], dir[0]), xs = [lx], ys = [ly];
    for (const da of [-l.spread, -l.spread / 2, 0, l.spread / 2, l.spread]) { xs.push(lx + Math.cos(a0 + da) * R); ys.push(ly + Math.sin(a0 + da) * R); }
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(W - 1, Math.ceil(Math.max(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1 && budget > 0; y++) for (let x = x0; x <= x1; x++) {
      budget--;
      const i = y * W + x; if (!OPEN[world[i]]) continue;
      const px = x - lx, py = y - ly, dd = Math.hypot(px, py); if (dd >= R || dd < 1) continue;
      const cd = (px * dir[0] + py * dir[1]) / dd; if (cd <= cosS) continue;
      const v = Math.sin(x * .33 + 2 * Math.sin(y * .21 + t * 1.3) + t * .8) + Math.sin(y * .29 - x * .12 + 1.7 * Math.sin(x * .17 - t) - t * .5) - 1.45;
      if (v <= 0) continue;
      const s = Math.min(1, v * 2) * (1 - dd / R) * clamp01((cd - cosS) / (1 - cosS) * 2) * l.caustics * l.intensity * 150, p = i << 2;
      d[p] += l.color[0] * s; d[p + 1] += l.color[1] * s; d[p + 2] += l.color[2] * s;
    }
  }
}

// ---------- particulates ----------
function particleTarget() {
  if (!cfg || !ENV.features.realism || !cfg.kinds.length || tier < 1) return 0;
  const cap = Math.max(60, Math.min(700, N / 250)) * (tier >= 2 ? 1 : .4);
  return Math.round(cap * cfg.scatter);
}
function seedParticles() {
  const n = Math.max(0, particleTarget());
  if (pX.length < n) { pX = new Float32Array(n); pY = new Float32Array(n); pK = new Uint8Array(n); pS = new Uint32Array(n); pGen = new Uint32Array(n); }
  pCount = n;
  const seed = ENV.hashSeed('optics', ENV.seed, ENV.scene?.id || 'dev');
  for (let k = 0; k < n; k++) { pS[k] = hash32(seed, k); pGen[k] = 0; respawn(k, true); }
}
function respawn(k, anywhere) {
  const g = ++pGen[k], h = pS[k];
  pX[k] = hash01(h, g * 3 + 1) * W;
  const kinds = cfg?.kinds || [0];
  pK[k] = kinds[hash32(h, 7) % kinds.length];
  const pk = PARTICLE_KINDS[KIND_LIST[pK[k]]];
  pY[k] = anywhere || pk.sink < .1 ? hash01(h, g * 3 + 2) * H : -1 - hash01(h, g * 3 + 2) * 4;
}
let legacyFlowOK = false;
function flowAt(x, y) {
  const F = ENV.modules.fields;
  if (F?.flowAt) { const f = F.flowAt(x, y); if (f) return f; }
  return null;
}
function updateParticles(d, t) {
  const want = particleTarget();
  if (want !== pCount) seedParticles();
  if (!pCount) return;
  let dt = lastSim < 0 ? 0 : t - lastSim; if (dt < 0 || dt > .5) dt = 0;
  const hz = Math.max(1, P.simHz), pc = cfg.particleCol;
  for (let k = 0; k < pCount; k++) {
    const pk = PARTICLE_KINDS[KIND_LIST[pK[k]]], h = pS[k];
    if (dt) {
      const f = flowAt(pX[k], pY[k]);
      let vx = (hash01(h, 11) - .5) * pk.drift * 2, vy = pk.sink * (.6 + .8 * hash01(h, 12));
      if (f) { vx += (f.vx || 0) * hz * .6; vy += (f.vy || 0) * hz * .6; }
      pX[k] += vx * dt; pY[k] += vy * dt;
      if (pX[k] < 0) pX[k] += W; else if (pX[k] >= W) pX[k] -= W;
      if (pY[k] >= H || pY[k] < -6) respawn(k, false);
    }
    // deterministic wobble (not integrated, so it never drifts numerically)
    const wx = pX[k] + 1.2 * Math.sin(t * (.5 + hash01(h, 13)) + h % 97), wy = pY[k] + .8 * Math.sin(t * (.37 + hash01(h, 14)) + h % 53);
    const x = wx | 0, y = wy | 0; if (x < 0 || x >= W || y < 0 || y >= H) continue;
    const i = y * W + x;
    if (!OPEN[world[i]]) { if (dt && pk.sink > .1 && hash01(h, pGen[k] + (t * 2 | 0)) < .02) respawn(k, false); continue; }
    const c = coarseAt(x, y), l = (sunR[c] + sunG[c] + sunB[c] + lamR[c] + lamG[c] + lamB[c]) * .333 + bloR[c] * .004;
    let a = pk.a * (.08 + .92 * Math.min(1, l)) * (.45 + .55 * hash01(h, 15));
    if (pk.glint) { const tw = hash01(h, (t * 3 + (h & 15)) | 0); if (tw > .86) a = Math.min(1, a * (1.6 + pk.glint)); }
    const rgb = pc || pk.rgb, p = i << 2;
    d[p] += (rgb[0] - d[p]) * a; d[p + 1] += (rgb[1] - d[p + 1]) * a; d[p + 2] += (rgb[2] - d[p + 2]) * a;
  }
}

// ---------- refraction / scatter sparkle / pulses ----------
const refractScratch = {buf: new Uint8ClampedArray(0)};
function applyRefract(d, t) {
  if (!handles.refract.size) return;
  let budget = tier >= 2 ? 60000 : tier ? 24000 : 8000;
  for (const h of handles.refract.values()) {
    if (!layerOn(h.layer) || !(h.strength > 0)) continue;
    if (h.ttl && t - h.t0 > h.ttl) { handles.refract.delete(h.id); continue; }
    const r = rectOf(h.target); if (!r) continue;
    const [x0, y0, x1, y1] = r, w = x1 - x0 + 1; if (w < 2) continue;
    const regionIdx = h.target && typeof h.target === 'object' && h.target.region != null ? regionIndex(h.target.region) : -1;
    if (refractScratch.buf.length < w * 4) refractScratch.buf = new Uint8ClampedArray(w * 4);
    const buf = refractScratch.buf, amp = Math.min(4, h.strength * 2.2), sp = h.speed;
    for (let y = y0; y <= y1 && budget > 0; y++) {
      let wgt = 1;
      if (typeof h.target === 'function') { wgt = clamp01(+h.target((x0 + x1) / 2, y) || 0); if (!wgt) continue; }
      const off = Math.round(amp * wgt * (Math.sin(y * .45 / h.scale + t * 2.1 * sp + 1.5 * Math.sin(y * .13 / h.scale + t * .9 * sp)) * .7 + Math.sin(y * 1.3 / h.scale - t * 3.7 * sp) * .3));
      if (!off) continue;
      budget -= w;
      const row = y * W;
      buf.set(d.subarray((row + x0) << 2, (row + x1 + 1) << 2));
      for (let x = x0; x <= x1; x++) {
        const i = row + x; if (regionIdx >= 0 && envRegion[i] !== regionIdx) continue;
        let sx = x - off - x0; if (sx < 0) sx = 0; else if (sx >= w) sx = w - 1;
        const p = i << 2, q = sx << 2; d[p] = buf[q]; d[p + 1] = buf[q + 1]; d[p + 2] = buf[q + 2];
      }
    }
  }
}
function regionIndex(r) { return typeof r === 'number' ? r : ENV.regionById(r); }
function rectOf(tg) {
  if (!tg) return null;
  if (typeof tg === 'function') return [0, 0, W - 1, H - 1];
  let x0, y0, x1, y1;
  if (tg.region != null) {
    const reg = ENV.regions[regionIndex(tg.region)]; if (!reg) return null;
    const b = reg.bbox || [0, 0, 1, 1]; x0 = b[0] * W; y0 = b[1] * H; x1 = b[2] * W; y1 = b[3] * H;
  } else if (Array.isArray(tg)) { [x0, y0, x1, y1] = tg; }
  else { x0 = +tg.x || 0; y0 = +tg.y || 0; x1 = x0 + (+tg.w || 0); y1 = y0 + (+tg.h || 0); }
  if (tg.normalized || (Array.isArray(tg) && tg.every(v => v <= 1))) { x0 *= W; x1 *= W; y0 *= H; y1 *= H; }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
  return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
}
function applySparkle(d, t) {
  if (!ENV.features.flashy || tier < 2) return;
  let any = false; for (const h of handles.scatter.values()) if (layerOn(h.layer) && h.sparkle > 0 && h.strength > 0) { any = h; break; }
  if (!any) return;
  const frame8 = (t * 9) | 0, k = any.sparkle * 150, col = any.color;
  for (let c = 0; c < FN; c++) {
    const s = scat[c]; if (s < .08) continue;
    const cx = c % fw, cy = (c / fw) | 0, n = Math.min(5, Math.round(s * 2 * cs * cs / 10));
    for (let m = 0; m < n; m++) {
      const hsh = hash32(c * 31 + m, frame8 + (m << 20));
      const x = cx * cs + (hsh % cs), y = cy * cs + ((hsh >>> 8) % cs); if (x >= W || y >= H) continue;
      const i = y * W + x; if (!OPEN[world[i]]) continue;
      const a = ((hsh >>> 16) & 255) / 255 * s * k / 255, p = i << 2;
      d[p] += (col[0] - d[p]) * a; d[p + 1] += (col[1] - d[p + 1]) * a; d[p + 2] += (col[2] - d[p + 2]) * a;
    }
  }
}
function applyPulses(d, t) {
  if (!pulses.length) return;
  const reduced = ENV.features.reducedFlash, on = ENV.features.flashy;
  let budget = tier >= 2 ? 40000 : tier ? 16000 : 6000;
  for (let n = pulses.length - 1; n >= 0; n--) {
    const pu = pulses[n], age = t - pu.t0;
    if (age < 0 || age > pu.sec) { if (age > pu.sec || age < -1) pulses.splice(n, 1); continue; }
    if (!on) continue;
    const u = age / pu.sec;
    // envelope: quick (normal) or slow (reduced flash) rise, smooth decay; never a hard on/off strobe
    const att = reduced ? .45 : .15;
    let env = u < att ? Math.sin(u / att * Math.PI / 2) : Math.cos((u - att) / (1 - att) * Math.PI / 2);
    env *= env;
    const amp = Math.min(pu.amp, reduced ? .35 : 1) * env;
    if (amp < .01) continue;
    const R = pu.r, ring = pu.ring && !reduced, rr = ring ? R * (.25 + .75 * u) : 0, x0 = Math.max(0, Math.floor(pu.x - R)), x1 = Math.min(W - 1, Math.ceil(pu.x + R)), y0 = Math.max(0, Math.floor(pu.y - R)), y1 = Math.min(H - 1, Math.ceil(pu.y + R));
    const col = pu.rgb;
    for (let y = y0; y <= y1 && budget > 0; y++) for (let x = x0; x <= x1; x++) {
      budget--;
      const dd = Math.hypot(x - pu.x, y - pu.y); if (dd > R) continue;
      let w = ring ? Math.max(0, 1 - Math.abs(dd - rr) / Math.max(1.5, R * .18)) * .8 + (1 - dd / R) * .35 : 1 - dd / R;
      if (w <= 0) continue;
      const i = y * W + x, p = i << 2, k = amp * w * w * (OPEN[world[i]] ? 1 : .55);
      d[p] += col[0] * k * .9; d[p + 1] += col[1] * k * .9; d[p + 2] += col[2] * k * .9;
    }
  }
}

// ---------- quality tiers ----------
function maxTier() { return N > 260000 ? 1 : 2; }
function adaptTier(ms) {
  perf.ms += .08 * (ms - perf.ms);
  if (!tierAuto) return;
  const budget = O.budgetMs;
  if (perf.ms > budget && tier > 0) { if (++overBudget > 30) { tier--; overBudget = 0; underBudget = 0; perf.ms = budget * .7; } }
  else overBudget = Math.max(0, overBudget - 1);
  if (perf.ms < budget * .45 && tier < maxTier()) { if (++underBudget > 240) { tier++; underBudget = 0; } }
  else underBudget = 0;
}

// ---------- main render pass ----------
function pass(d) {
  // Keep the original plasma compositing visible in the sparse storm habitat.
  if (ENV.scene?.id==='living-plasma-grove'||!active()) { lastSim = -1; return; }
  const t0 = performance.now();
  ensureGrid();
  const t = ENV.simTime;
  if (P.pixelTheme !== lastPixelTheme) { lastPixelTheme = P.pixelTheme; scanFull = true; }
  scan(d);
  const ta = performance.now();
  const lamps = compose(t);
  const tb = performance.now();
  const ne = saveEmitters(d);
  applyPixels(d);
  restoreEmitters(d, ne);
  const tc = performance.now();
  perf.parts.compose += .1 * (tb - ta - perf.parts.compose); perf.parts.pixels += .1 * (tc - tb - perf.parts.pixels); perf.parts.pre += .1 * (ta - t0 - perf.parts.pre);
  // WaterField owns animated surface caustics in all-water mode; Canvas remains
  // the fallback when WebGL is unavailable or a mixed/dry scene suppresses it.
  if(!envWaterAllowed||!P.waterFX||waterFailed||waterLost||waterCanvas.hidden)drawCaustics(d,t);
  drawLampFilaments(d, t, lamps);
  updateParticles(d, t);
  applySparkle(d, t);
  applyPulses(d, t);
  applyRefract(d, t);
  lastSim = t;
  renders++; perf.renders++;
  adaptTier(performance.now() - t0);
}
ENV.on('render', pass, 10);
const invalidate = () => { cfgDirty = true; };
ENV.on('sceneLoaded', () => { invalidate(); pulses.length = 0; });
ENV.on('sceneUnload', () => { invalidate(); pulses.length = 0; handles.refract.clear(); handles.scatter.clear(); handles.light.clear(); });
ENV.on('reset', invalidate);
ENV.on('alloc', () => { gW = gH = 0; fw = 0; });
ENV.on('featureChange', () => { scanFull = true; });

// ---------- public API ----------
O.budgetMs = 2;
/** Dev/test override: same shape as a scene's env block: {fluid, light:{...}, optics:{...}}; null clears. */
O.configure = c => { devCfg = c ? {...c} : null; invalidate(); return O; };
O.config = () => { active(); return cfg; };
O.active = () => active();
/** Quality tier 0..2; pass 'auto' to resume automatic adaptation. */
O.setTier = v => { if (v === 'auto') { tierAuto = true; } else { tierAuto = false; tier = Math.max(0, Math.min(2, v | 0)); } scanFull = true; return tier; };
O.tier = () => tier;
O.stats = () => ({active: active(), tier, auto: tierAuto, cs, fw, fh, ms: +perf.ms.toFixed(3), scanMs: +perf.scanMs.toFixed(3),
  parts: Object.fromEntries(Object.entries(perf.parts).map(([k, v]) => [k, +v.toFixed(3)])), particles: pCount, pulses: pulses.length, refract: handles.refract.size, scatter: handles.scatter.size, lights: handles.light.size + (cfg?.lamps.length || 0), surfaces: surfN});
/** Light arriving at cell (x,y) as {r,g,b,gain} (0..~1.3), from the optics model. */
O.lightAt = (x, y) => {
  if (!active() || !fw) return null;
  const c = coarseAt(x, y), k = c * 3;
  return {r: sunR[c] + lamR[c], g: sunG[c] + lamG[c], b: sunB[c] + lamB[c], gain: cG ? (cG[k] + cG[k + 1] + cG[k + 2]) / 3 : 1, scatter: scat[c] || 0};
};
/**
 * Refractive wavering: rows inside the target are shifted horizontally by a smooth, sim-time
 * driven offset (cell resolution, max ~4 cells).
 * target: {x,y,w,h} cells | [x0,y0,x1,y1] (cells, or normalised if all <= 1) | {region:id|index} | (x,y)=>0..1
 * opts: {speed=1, scale=1, ttl=0 (sim seconds, 0 = until removed), layer:'flashy'|'realism'}
 * returns handle {id, set(strength), remove()}
 */
O.refract = (target, strength = 1, opts = {}) => {
  const id = nextHandle++;
  const h = {id, target, strength: +strength || 0, speed: num(opts.speed, 1), scale: Math.max(.2, num(opts.scale, 1)), ttl: num(opts.ttl, 0), t0: ENV.simTime, layer: opts.layer || 'flashy'};
  handles.refract.set(id, h);
  return {id, set: s => { h.strength = +s || 0; }, retarget: tg => { h.target = tg; }, remove: () => handles.refract.delete(id)};
};
/**
 * Scattering (e.g. critical opalescence): soft whitish additive light in open cells, scaled by
 * local illumination, plus tiny correlated bright fluctuations (sparkle) where it is strong.
 * source: field name (fields.at(name,x,y), 0..1) | (x,y)=>0..1 callback (cell coords) | {array, fw, fh}
 * opts: {color:[r,g,b], sparkle=.6, mode:'value'|'gradient', gain=4 (gradient mode), layer:'flashy'|'realism'}
 * Evaluated on the coarse grid at scan cadence (every 3-9 renders). returns {id,set,remove}
 */
O.scatter = (source, strength = 1, opts = {}) => {
  const id = nextHandle++;
  let src = source, gfw = 0, gfh = 0;
  if (source && typeof source === 'object' && !Array.isArray(source) && source.array) { src = source.array; gfw = source.fw; gfh = source.fh; }
  const h = {id, source: src, fw: gfw, fh: gfh, strength: +strength || 0, color: rgbOf(opts.color, [236, 242, 248]), sparkle: num(opts.sparkle, .6),
    mode: opts.mode || 'value', gain: num(opts.gain, 4), layer: opts.layer || 'flashy'};
  handles.scatter.set(id, h); scanFull = true;
  return {id, set: s => { h.strength = +s || 0; }, remove: () => { handles.scatter.delete(id); scanFull = true; }};
};
/**
 * Glow pulse for bioluminescent signalling. x,y,r in cells; color [r,g,b]|'#rrggbb'; sec = duration (sim s).
 * opts: {amp=.8 (0..1), ring=false (expanding ring), delay=0 (sim s)}. Bounded: max 64 live pulses.
 * reducedFlash: amplitude capped at .35, slow rise, no ring sweep. FLASHY off: not drawn.
 */
O.pulse = (x, y, r = 8, color = [120, 230, 255], sec = 1.5, opts = {}) => {
  if (pulses.length >= 64) pulses.shift();
  const reduced = ENV.features.reducedFlash;
  const pu = {x: +x || 0, y: +y || 0, r: Math.max(1, Math.min(64, +r || 8)), rgb: rgbOf(color, [120, 230, 255]),
    sec: Math.max(reduced ? 1.2 : .2, Math.min(20, +sec || 1.5)), amp: clamp01(num(opts.amp, .8)), ring: !!opts.ring, t0: ENV.simTime + Math.max(0, num(opts.delay, 0))};
  pulses.push(pu);
  return pu;
};
/** Point/cone light in CELL coordinates (devices: lamps). {x,y,r,color,intensity,dir,spread(deg),sweep(deg),sweepRate,beam,caustics} */
O.addLight = desc => {
  const id = nextHandle++, h = {...lampDesc(desc, false), id};
  h.x = num(desc.x, 0); h.y = num(desc.y, 0); h.r = num(desc.r, 24);
  handles.light.set(id, h);
  return {id, set: o => { if (o.x != null) h.x = +o.x; if (o.y != null) h.y = +o.y; if (o.on != null) h.on = !!o.on; if (o.intensity != null) h.intensity = +o.intensity; if (o.dir) { const l = lampDesc({dir: o.dir}); h.dir = l.dir; } }, remove: () => handles.light.delete(id)};
};
O.clearEffects = () => { pulses.length = 0; handles.refract.clear(); handles.scatter.clear(); handles.light.clear(); };
O.PARTICLE_KINDS = KIND_LIST;
ENV.register('optics', O);
O._bench = (n = 50) => { const d = data; const r = {}; const d2 = new Uint8ClampedArray(d.length); const simple = a => { let g = .7; for (let i = 0, n = a.length; i < n; i += 4) { a[i] = a[i] * g + 1; a[i + 1] = a[i + 1] * g + 1; a[i + 2] = a[i + 2] * g + 1; g += 1e-6; } }; for (const [k, f] of [['simpleData', () => simple(d)], ['simpleFresh', () => simple(d2)], ['pixFresh', () => applyPixels(d2)], ['pixels', () => applyPixels(d)], ['compose', () => compose(ENV.simTime)], ['scan', () => scanBand(d, 0, fh)], ['finalize', () => finalizeScan()]]) { for (let i = 0; i < 5; i++) f(); const t = performance.now(); for (let i = 0; i < n; i++) f(); r[k] = +((performance.now() - t) / n).toFixed(3); } return r; };
