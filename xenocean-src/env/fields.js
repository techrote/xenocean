// ============================================================================
// fields.js — ENV-FIELDS (workstream A2). Coarse environmental fields + optional physical flow.
// Owner: A2 fields & devices. Contract: ARCHITECTURE.md §fields.
//
// Coarse grid of cs×cs world cells (cs=4 → 96×60 at the default 92k grid). Every layer is a Float32Array(fw*fh)
// in normalised units (0..1 unless stated). Updates are explicit, bounded and amortised:
//   * masks (solid/ice/mineral/liquid fraction, region, gravity) are rebuilt by scanning a capped number of
//     world rows per tick;
//   * each diffusing field is a job (sources → red/black diffusion + upwind advection + relaxation) run every
//     `interval` ticks; every coefficient is clamped so each update is a convex combination (max principle:
//     values can never leave [min,max], no NaN/Inf);
//   * light is re-marched every few ticks from the scene light config (+ lamp emitters and occluders);
//   * flow is a stream-function solve of buoyancy vorticity (warm rises against local gravity) plus scene
//     circulation cells and jets, with attenuation at solid boundaries (illustrative, not a CFD solver).
// Physical flow: only when a scene opts in (scene.env.flow === 'physical') the plasma-derived current is
// suppressed for that tick (P.currentsOn temporarily 0) and liquids/seeds/surface sediment and critters are
// nudged by this field instead, so LUT/palette edits never move scientific-mode currents.
// Inert without a scene (ENV.scene === null) unless devScene()/activate() is called explicitly.
// ============================================================================
const F = {
  cs: 4, fw: 0, fh: 0, active: false, physical: false, debugView: null,
  workCap: 14000,        // coarse cell-updates per tick (all field jobs)
  scanCap: 24000,        // world cells scanned per tick for boundary masks
  intervals: {field: 2, light: 6, flow: 3},
  stats: {jobs: 0, work: 0, scans: 0, lightRuns: 0, flowRuns: 0, nudged: 0, maxSpeed: 0},
};
const layers = new Map();        // name -> {name, arr, def}
const order = [];                // diffusing field names, in job order
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
const bound = (v, lo, hi, fallback = lo) => Math.min(hi, Math.max(lo, finite(v, fallback)));
// masks (coarse)
let mSolid, mIce, mMin, mLiq, mOpen, mRegion, mGx, mGy, occl, psi, omega;
let colC, colF, rowC, rowF;      // fine → coarse bilinear tables
const subFlag = new Uint8Array(256); // 1 ice, 2 mineral/leach
const SOLID = new Uint8Array(32); SOLID[ROCK] = 1; SOLID[SOIL] = 1; SOLID[SAND] = 1;
let scanRow = 0, jobIdx = 0, job = null, lastTick = {};
const sources = []; let srcSeq = 1;
const emitters = new Map(); let emSeq = 1;   // light | jet | vortex | occluder
const DEF_LIGHT = {mode: 'top', dir: 'left', intensity: 1, k: {empty: .008, water: .012, ice: .03, solid: .6}, gradient: null, ambient: .02};
let lightCfg = {...DEF_LIGHT};
const DEF_FLOW = {beta: 1.5, damp: .8, iters: 6, gain: .5, vmax: .35, critter: .6, speedK: 1.4, follow: 10, circulation: []};
let flowCfg = {...DEF_FLOW};
let nudgeSeed = 1;

// ---------- definitions ----------
function define(name, d = {}) {
  const def = {init: 0, diffuse: 0, decay: 0, min: 0, max: 1, advect: true, leak: .1, ...d};
  def.min = finite(def.min, 0); def.max = Math.max(def.min, finite(def.max, 1));
  def.init = bound(def.init, def.min, def.max); def.ambient = bound(def.ambient, def.min, def.max, def.init);
  def.diffuse = bound(def.diffuse, 0, 1000); def.decay = bound(def.decay, 0, 1000); def.leak = bound(def.leak, 0, 1);
  const prev = layers.get(name);
  const L = prev || {name, arr: new Float32Array(F.fw * F.fh)};
  L.def = def; if (!prev) { L.arr.fill(def.init); layers.set(name, L); }
  const diffusing = !def.computed;
  if (diffusing && !order.includes(name)) order.push(name);
  if (!diffusing && order.includes(name)) order.splice(order.indexOf(name), 1);
  return L.arr;
}
function stdFields() {
  define('temp', {init: .4, diffuse: 5, decay: .015, leak: .25, ice: {temp: .04, rate: 1.5}});
  define('nutrient', {init: .12, diffuse: 2, decay: .01, leak: .05});
  define('chem', {init: 0, diffuse: 3, decay: .03, leak: .12, leach: .03});
  define('density', {init: .5, diffuse: .5, decay: 0, advect: true});
  define('light', {init: 0, computed: true, max: 2});
  define('flowX', {init: 0, computed: true, min: -1, max: 1});
  define('flowY', {init: 0, computed: true, min: -1, max: 1});
}

// ---------- allocation ----------
function alloc() {
  const cs = F.cs = Math.max(2, Math.round(F.cs));
  F.fw = Math.max(1, Math.ceil(W / cs)); F.fh = Math.max(1, Math.ceil(H / cs));
  const n = F.fw * F.fh;
  for (const L of layers.values()) { L.arr = new Float32Array(n); L.arr.fill(L.def.init); }

  mSolid = new Float32Array(n); mIce = new Float32Array(n); mMin = new Float32Array(n); mLiq = new Float32Array(n);
  mOpen = new Float32Array(n).fill(1); mRegion = new Uint8Array(n); mGx = new Int8Array(n); mGy = new Int8Array(n).fill(1);
  occl = new Float32Array(n); psi = new Float32Array(n); omega = new Float32Array(n);
  colC = new Int32Array(W); colF = new Float32Array(W); rowC = new Int32Array(H); rowF = new Float32Array(H);
  for (let x = 0; x < W; x++) { const g = Math.min(F.fw - 1, Math.max(0, (x + .5) / cs - .5)); colC[x] = Math.min(F.fw - 2, Math.floor(g)) | 0; if (F.fw < 2) colC[x] = 0; colF[x] = F.fw < 2 ? 0 : g - colC[x]; }
  for (let y = 0; y < H; y++) { const g = Math.min(F.fh - 1, Math.max(0, (y + .5) / cs - .5)); rowC[y] = Math.min(F.fh - 2, Math.floor(g)) | 0; if (F.fh < 2) rowC[y] = 0; rowF[y] = F.fh < 2 ? 0 : g - rowC[y]; }
  scanRow = 0; job = null; lastTick = {};
}

function refreshSubFlags() {
  subFlag.fill(0);
  for (const s of ENV.substances) {
    if (!s.tags) continue;
    // defineSubstance spreads desc after building the Set, so tags may be an Array or a Set
    const has = t => typeof s.tags.has === 'function' ? s.tags.has(t) : s.tags.includes?.(t);
    if (has('ice')) subFlag[s.id] |= 1;
    if (has('mineral') || has('leach')) subFlag[s.id] |= 2;
  }
}

// ---------- boundary masks (amortised row scan) ----------
// Accumulate one coarse block in scalar registers rather than performing five
// indexed accumulator writes and a division for each fine cell. The same
// clipped block, center sample and scan-row cadence are retained.
function scanCoarseRow(cy) {
  const fw=F.fw,cs=F.cs,y0=cy*cs,y1=Math.min(H,y0+cs),midY=Math.min(H-1,y0+(cs>>1));
  for(let cx=0,k=cy*fw;cx<fw;cx++,k++){
    const x0=cx*cs,x1=Math.min(W,x0+cs),n=(x1-x0)*(y1-y0)||1;
    let solid=0,ice=0,mineral=0,liquid=0;
    for(let y=y0;y<y1;y++){
      for(let x=x0,i=y*W+x0;x<x1;x++,i++){
        const t=world[i];
        if(SOLID[t]){
          solid++;
          const flag=subFlag[envSub[i]];
          if(flag&1)ice++;
          if(flag&2)mineral++;
        }else if(t===WATER)liquid++;
      }
    }
    mSolid[k]=solid/n;mIce[k]=ice/n;mMin[k]=mineral/n;mLiq[k]=liquid/n;
    mOpen[k]=1-(solid-ice)/n;
    const midX=Math.min(W-1,x0+(cs>>1)),i=midX+midY*W;
    mRegion[k]=envRegion[i];
    const g=gravityAxes[gravityField[i]];mGx[k]=g.gx;mGy[k]=g.gy;
  }
}
function scanTick(full) {
  syncGravity();
  const rows = full ? F.fh : Math.min(F.fh, Math.max(1, Math.floor(F.scanCap / (W * F.cs))));
  for (let r = 0; r < rows; r++) { scanCoarseRow(scanRow); scanRow = (scanRow + 1) % F.fh; }
  F.stats.scans += rows;
}

// ---------- region / containment ----------
function contAt(r) { const R = ENV.regions[r]; return !!(R && R.policy && R.policy.containment); }
function regionAllowed(srcRegion, strict, cellRegion) {
  if (srcRegion < 0) return !strict && !contAt(cellRegion);
  if (cellRegion === srcRegion) return true;
  if (strict) return false;
  return !contAt(cellRegion) && !contAt(srcRegion);
}
function resolveRegion(r) {
  if (r === undefined || r === null || r === '') return -1;
  if (typeof r === 'number') return ENV.regions[r] ? r : -1;
  const k = ENV.regionById(r); return k;
}

// ---------- sources & sinks ----------
function addSource(o) {
  if (sources.length >= 256) throw new RangeError('field source limit');
  const src = {
    id: o.id || ('src' + srcSeq++), field: o.field || 'temp',
    x: bound(o.x, 0, 1), y: bound(o.y, 0, 1), r: bound(o.r, 0, 1, .04), rCells: o.rCells == null ? null : bound(o.rCells, 1, Math.max(W,H)), rate: finite(o.rate, 0),
    budget: bound(o.budget, 0, 1e9, 50), spent: 0, region: resolveRegion(o.region), strict: o.region !== undefined && o.region !== null,
    enabled: o.enabled ?? true, scale: o.scale ?? 1, cycle: o.cycle || null, lastDelta: 0, exhausted: false, cause: o.cause || null,
  };
  if (!layers.has(src.field)) define(src.field, {});
  if (src.region < 0 && o.region == null && W) src.region = -2; // resolve lazily from position
  sources.push(src); return src.id;
}
function removeSource(id) { const k = sources.findIndex(s => s.id === id); if (k >= 0) sources.splice(k, 1); return k >= 0; }
function srcRadiusCells(s) { return s.rCells ?? Math.max(1, s.r * Math.min(W, H)); }
function srcScale(s) {
  if (!s.enabled || s.exhausted) return 0;
  let k = s.scale;
  if (s.cycle) { const {period = 20, duty = .5, phase = 0} = s.cycle; k *= ((((ENV.simTime / period + phase) % 1) + 1) % 1) < duty ? 1 : 0; }
  return k;
}
function applySourceRow(s,arr,def,dt,fw,rr,gx,gy,x0,x1,cy,name){
      const amt = s.rate * srcScale(s) * dt, left = s.budget - s.spent;
      let total = 0;
      for (let cx = x0; cx <= x1; cx++) {
      const d = Math.hypot(cx - gx, cy - gy); if (d > rr + .5) continue;
      const c = cx + cy * fw;
      if (!regionAllowed(s.region, s.strict, mRegion[c])) continue;
      const w = Math.max(.15, 1 - d / (rr + .5)) * Math.max(.2, mOpen[c]);
      let delta = amt * w;
      delta = delta > 0 ? Math.min(delta, def.max - arr[c]) : Math.max(delta, def.min - arr[c]);
      if (Math.abs(total + delta) > left) delta = Math.sign(delta) * Math.max(0, left - Math.abs(total));
      if (!delta) continue;
      arr[c] += delta; total += delta;
    }
    s.spent += Math.abs(total); s.lastDelta += total;
    if (s.spent >= s.budget - 1e-9) s.exhausted = true;
    if (total) ENV.account('field.' + name, total, s.cause || ('src:' + s.id));
}
function* applySources(name, arr, def, dt) {
  const fw = F.fw, fh = F.fh, cs = F.cs;
  for (const s of sources) {
    if (s.field !== name) continue;
    s.lastDelta = 0;
    const k = srcScale(s); if (!k || !s.rate) continue;
    const px = s.x * (W - 1), py = s.y * (H - 1);
    if (s.region === -2) s.region = envRegion[Math.round(px) + Math.round(py) * W];
    const rc = srcRadiusCells(s), rr = rc / cs, gx = (px + .5) / cs - .5, gy = (py + .5) / cs - .5;
    const x0 = Math.max(0, Math.floor(gx - rr)), x1 = Math.min(fw - 1, Math.ceil(gx + rr));
    const y0 = Math.max(0, Math.floor(gy - rr)), y1 = Math.min(fh - 1, Math.ceil(gy + rr));
    for (let cy = y0; cy <= y1; cy++) {
      yield x1 - x0 + 1;
      if (!s.enabled || s.exhausted || !sources.includes(s)) break;
      applySourceRow(s,arr,def,dt,fw,rr,gx,gy,x0,x1,cy,name);
    }
  }
}

// ---------- field job: red/black diffusion + upwind advection + relaxation, convex by construction ----------
// Each pass updates one checkerboard colour in place. All neighbours are the other
// colour, and signed source writes by peer modules aren't lost to a stale snapshot.
// Hot row kernels are ordinary functions so JITs can compile the arithmetic
// independently of generator suspension. The scheduler still yields the
// identical row/cell work charge BEFORE each kernel and observes live masks.
function diffuseRow(arr,def,fw,fh,fx,fy,a,cf,relax,dt,y,parity){
    for (let x = (y + parity) & 1, c = x + y*fw; x < fw; x += 2, c += 2) {
      const v=arr[c],open=mOpen[c],ci=Math.max(open,def.leak),rc=mRegion[c];
      const u=fx[c]*cf,w=fy[c]*cf;
      let nv=v;
      // Same left/right/up/down accumulation order and containment rule.
      // Unroll the stencil to avoid face dispatch and repeated center loads.
      if(x>0){
        const n=c-1,nr=mRegion[n];
        if(rc===nr||(!contAt(rc)&&!contAt(nr))){
          const no=mOpen[n],k=a*Math.min(ci,Math.max(no,def.leak))+Math.min(.15,Math.max(0,u))*Math.min(open,no);
          nv+=k*(arr[n]-v);
        }
      }
      if(x+1<fw){
        const n=c+1,nr=mRegion[n];
        if(rc===nr||(!contAt(rc)&&!contAt(nr))){
          const no=mOpen[n],k=a*Math.min(ci,Math.max(no,def.leak))+Math.min(.15,Math.max(0,-u))*Math.min(open,no);
          nv+=k*(arr[n]-v);
        }
      }
      if(y>0){
        const n=c-fw,nr=mRegion[n];
        if(rc===nr||(!contAt(rc)&&!contAt(nr))){
          const no=mOpen[n],k=a*Math.min(ci,Math.max(no,def.leak))+Math.min(.15,Math.max(0,w))*Math.min(open,no);
          nv+=k*(arr[n]-v);
        }
      }
      if(y+1<fh){
        const n=c+fw,nr=mRegion[n];
        if(rc===nr||(!contAt(rc)&&!contAt(nr))){
          const no=mOpen[n],k=a*Math.min(ci,Math.max(no,def.leak))+Math.min(.15,Math.max(0,-w))*Math.min(open,no);
          nv+=k*(arr[n]-v);
        }
      }
      nv += (def.ambient - nv) * relax;
      if (def.ice && mIce[c]) nv += (def.ice.temp - nv) * bound(def.ice.rate * dt * mIce[c] * 4, 0, 1);
      if (def.leach && mMin[c]) nv += (def.max - nv) * bound(def.leach * dt * mMin[c], 0, 1);
      arr[c] = bound(nv, def.min, def.max, def.ambient);
    }
}
function* fieldJob(name) {
  const {arr, def} = layers.get(name), fw = F.fw, fh = F.fh;
  const dt = elapsed(name, F.intervals.field), hz = Math.max(1, P.simHz);
  yield* applySources(name, arr, def, dt);
  const a = Math.min(.175, def.diffuse * dt / (F.cs * F.cs));
  const cf = def.advect ? hz * dt / F.cs : 0, relax = 1 - Math.exp(-def.decay * dt);
  const fx = layers.get('flowX').arr, fy = layers.get('flowY').arr;
  // In diffusion a<=.175; in upwind transport at most .15 on each of two
  // faces. Combined weights <=1, independent of simHz and scheduling lag.
  for (let parity = 0; parity < 2; parity++) for (let y = 0; y < fh; y++) {
    yield Math.ceil(fw / 2);
    diffuseRow(arr,def,fw,fh,fx,fy,a,cf,relax,dt,y,parity);
  }
}
function elapsed(name, interval) {
  const now = ENV.simTime, last = lastTick[name] ?? (now - interval / Math.max(1, P.simHz));
  lastTick[name] = now; return bound(now - last, 0, .5);
}

// ---------- light ----------
function marchSide(out,ext,fw,cy,fromLeft,L,amb){
      for (let s = 0; s < fw; s++) { const cx = fromLeft ? s : fw - 1 - s, c = cx + cy * fw, e = ext(c); out[c] = amb + L * Math.exp(-.5 * e); L *= Math.exp(-e); }
}
function marchTop(out,ext,fw,fh,cx,L,amb){
      for (let cy = 0; cy < fh; cy++) { const c = cx + cy * fw, e = ext(c); out[c] = amb + L * Math.exp(-.5 * e); L *= Math.exp(-e); }
}
function lampRay(out,e,fw,cx,cy,gx,gy,dx,dy,d,rr,ca,sa,cosCone,ext){
      if (d > rr) return;
      const c = cx + cy * fw;
      if (!regionAllowed(e.region ?? -1, false, mRegion[c])) return;
      let w = 1 - d / rr;
      if (d > .5 && e.cone < Math.PI) { const cosA = (dx * ca + dy * sa) / d; if (cosA < cosCone) return; w *= Math.min(1, (cosA - cosCone) / Math.max(.05, 1 - cosCone) * 2); }
      let tau = 0; const steps = Math.floor(d);
      for (let s = 1; s < steps; s++) { const k = Math.round(gx + dx * s / d) + Math.round(gy + dy * s / d) * fw; tau += ext(k); if (tau > 6) break; }
      out[c] = Math.min(2, out[c] + e.intensity * w * Math.exp(-tau));
}
function* lightJob() {
  const fw = F.fw, fh = F.fh, cs = F.cs, out = layers.get('light').arr, cfg = lightCfg, K = {...DEF_LIGHT.k, ...(cfg.k || {})};
  // occluders (shutters) → extra extinction per coarse cell
  for (let cy = 0; cy < fh; cy++) { yield fw; occl.fill(0, cy * fw, (cy + 1) * fw); }
  for (const e of emitters.values()) {
    if (e.kind !== 'occluder' || !(e.opacity > 0)) continue;
    const op = Math.min(.995, e.opacity), ext = -Math.log(1 - op);
    const x0 = Math.max(0, Math.floor(e.x0 / cs)), x1 = Math.min(fw - 1, Math.floor(e.x1 / cs)), y0 = Math.max(0, Math.floor(e.y0 / cs)), y1 = Math.min(fh - 1, Math.floor(e.y1 / cs));
    for (let cy = y0; cy <= y1; cy++) { yield x1 - x0 + 1; for (let cx = x0; cx <= x1; cx++) occl[cx + cy * fw] += ext; }
  }
  const ext = c => ((1 - mSolid[c] - mLiq[c]) * K.empty + mLiq[c] * K.water + mIce[c] * K.ice + (mSolid[c] - mIce[c]) * K.solid) * cs + occl[c];
  const I0 = cfg.mode === 'none' ? 0 : (cfg.intensity ?? 1), amb = cfg.ambient ?? .02;
  const gate = cx => {
    if (cfg.mode !== 'terminator') return 1;
    // stationary terminator: day side → night side smooth falloff across the slice (no day/night cycle)
    const g = cfg.gradient || {}, day = g.day || 'left', x = (cx + .5) / fw, xn = day === 'left' ? x : 1 - x;
    const a = g.from ?? .25, b = g.to ?? .85, t = Math.min(1, Math.max(0, (xn - a) / Math.max(.01, b - a)));
    return Math.max(g.night ?? .03, 1 - t * t * (3 - 2 * t));
  };
  if (cfg.mode === 'side') {
    const fromLeft = (cfg.dir || 'left') === 'left';
    for (let cy = 0; cy < fh; cy++) {
      yield fw;
      let L = I0;
      marchSide(out,ext,fw,cy,fromLeft,L,amb);
    }
  } else {
    for (let cx = 0; cx < fw; cx++) {
      yield fh;
      let L = I0 * gate(cx);
      marchTop(out,ext,fw,fh,cx,L,amb);
    }
  }
  // lamps: radial cone with straight-line occlusion through the coarse grid
  for (const e of emitters.values()) {
    if (e.kind !== 'light' || !e.on || !(e.intensity > 0)) continue;
    const rr = Math.max(.01, finite(e.r / cs, .01)), gx = (e.x + .5) / cs - .5, gy = (e.y + .5) / cs - .5;
    const x0 = Math.max(0, Math.floor(gx - rr)), x1 = Math.min(fw - 1, Math.ceil(gx + rr)), y0 = Math.max(0, Math.floor(gy - rr)), y1 = Math.min(fh - 1, Math.ceil(gy + rr));
    const ca = Math.cos(e.angle ?? Math.PI / 2), sa = Math.sin(e.angle ?? Math.PI / 2), cosCone = Math.cos(e.cone ?? Math.PI);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = cx - gx, dy = cy - gy, d = Math.sqrt(dx * dx + dy * dy);
      yield 1 + (d <= rr ? Math.floor(d) : 0);
      lampRay(out,e,fw,cx,cy,gx,gy,dx,dy,d,rr,ca,sa,cosCone,ext);
    }
  }
  F.stats.lightRuns++;
}

// ---------- flow: buoyancy vorticity → stream function → divergence-free velocity ----------
function vorticityRow(T,fw,fh,cy,beta,damp,dt){
  for(let cx=0,c=cy*fw;cx<fw;cx++,c++){
    if (mOpen[c] < .35 || mSolid[c] > .65) { omega[c] = 0; continue; }
    const tl = cx > 0 && mOpen[c - 1] >= .35 ? T[c - 1] : T[c], tr = cx < fw - 1 && mOpen[c + 1] >= .35 ? T[c + 1] : T[c];
    const tu = cy > 0 && mOpen[c - fw] >= .35 ? T[c - fw] : T[c], td = cy < fh - 1 && mOpen[c + fw] >= .35 ? T[c + fw] : T[c];
    const dTdx = (tr - tl) * .5, dTdy = (td - tu) * .5;
    // curl of buoyancy force −β·T'·g  (warm fluid accelerates against local gravity)
    const src = -beta * (mGy[c] * dTdx - mGx[c] * dTdy);
    omega[c] = omega[c] * damp + src * dt;
  }
}
function relaxFlowRow(fw,fh,cy){
  const start=cy*fw;
  if(cy===0||cy===fh-1){psi.fill(0,start,start+fw);return;}
  psi[start]=0;
  for(let cx=1,c=start+1;cx<fw-1;cx++,c++){
    if(mOpen[c]<.35){psi[c]=0;continue;}
    psi[c]=.25*(psi[c-1]+psi[c+1]+psi[c-fw]+psi[c+fw]+omega[c]);
  }
  psi[start+fw-1]=0;
}
function velocityRow(U,V,fw,cy,g){
  for(let cx=1,c=cy*fw+1;cx<fw-1;cx++,c++){
    if (mOpen[c] < .35) continue;
    let u = g * .5 * (psi[c + fw] - psi[c - fw]), v = -g * .5 * (psi[c + 1] - psi[c - 1]);
    U[c] = u; V[c] = v;
  }
}
function normalizeFlowRow(U,V,fw,y,vmax,vmax2){
  let maxS2=0;
    for(let c=y*fw,end=c+fw;c<end;c++){
      let u=U[c],v=V[c];if(u!==u||v!==v){u=v=0;}
      const ss=u*u+v*v;
      if(!Number.isFinite(ss)){
        const s=Math.hypot(u,v);if(s>vmax){u*=vmax/s;v*=vmax/s;}
        if(s>maxS2)maxS2=s*s;
      }else{
        if(ss>vmax2){const k=vmax/Math.sqrt(ss);u*=k;v*=k;}
        if(ss>maxS2)maxS2=ss;
      }
      U[c]=u;V[c]=v;
    }
  return maxS2;
}
function* flowJob() {
  const fw = F.fw, fh = F.fh, T = layers.get('temp').arr, U = layers.get('flowX').arr, V = layers.get('flowY').arr, cfg = flowCfg;
  const now = ENV.simTime, last = lastTick.__flow ?? (now - F.intervals.flow / Math.max(1, P.simHz)), dt = Math.min(.5, Math.max(0, now - last));
  lastTick.__flow = now;
  const damp = Math.exp(-cfg.damp * dt), beta = cfg.beta;
  for(let cy=0;cy<fh;cy++){yield fw;vorticityRow(T,fw,fh,cy,beta,damp,dt);}
  // scene circulation cells and vortex emitters (deterministic sim-time oscillation optional)
  const vort = [...(cfg.circulation || []).map(v => ({...v, x: v.x * (W - 1), y: v.y * (H - 1), r: (v.r ?? .2) * Math.min(W, H)})),
    ...[...emitters.values()].filter(e => e.kind === 'vortex' && e.on)];
  for (const v of vort) {
    const s = (v.strength ?? .5) * (v.period ? Math.sin(2 * Math.PI * (ENV.simTime / v.period + (v.phase || 0))) : 1) * (v.scale ?? 1);
    if (!s) continue;
    const rr = Math.max(.01, finite(v.r / F.cs, .01)), gx = (v.x + .5) / F.cs - .5, gy = (v.y + .5) / F.cs - .5;
    for (let cy = Math.max(0, Math.floor(gy - rr)); cy <= Math.min(fh - 1, Math.ceil(gy + rr)); cy++)
      for (let cx = Math.max(0, Math.floor(gx - rr)); cx <= Math.min(fw - 1, Math.ceil(gx + rr)); cx++) {
        yield 1;
        const d = Math.hypot(cx - gx, cy - gy); if (d > rr) continue;
        const c = cx + cy * fw; if (mOpen[c] < .35) continue;
        omega[c] += s * dt * (1 - d / rr) * .3;
      }
  }
  for(let y=0;y<fh;y++){yield fw;for(let c=y*fw,end=c+fw;c<end;c++){const o=omega[c];omega[c]=o!==o?0:o>4?4:o< -4?-4:o;}}
  // Gauss–Seidel relaxation of ∇²ψ = −ω, ψ = 0 on walls/solids (warm-started from previous solve)
  for(let it=0;it<cfg.iters;it++)for(let cy=0;cy<fh;cy++){yield fw;relaxFlowRow(fw,fh,cy);}
  const g = cfg.gain, vmax = cfg.vmax; let maxS = 0;
  for(let y=0;y<fh;y++){yield fw;const start=y*fw;U.fill(0,start,start+fw);V.fill(0,start,start+fw);}
  if(fw>2)for(let cy=1;cy<fh-1;cy++){yield fw;velocityRow(U,V,fw,cy,g);}
  // jets (vents, pump outlets): direct, bounded forcing
  for (const e of emitters.values()) {
    if (e.kind !== 'jet' || !e.on || !(e.scale > 0)) continue;
    const rr = Math.max(.01, finite(e.r / F.cs, .01)), gx = (e.x + .5) / F.cs - .5, gy = (e.y + .5) / F.cs - .5;
    for (let cy = Math.max(0, Math.floor(gy - rr)); cy <= Math.min(fh - 1, Math.ceil(gy + rr)); cy++)
      for (let cx = Math.max(0, Math.floor(gx - rr)); cx <= Math.min(fw - 1, Math.ceil(gx + rr)); cx++) {
        yield 1;
        const d = Math.hypot(cx - gx, cy - gy); if (d > rr) continue;
        const c = cx + cy * fw; if (mOpen[c] < .35) continue;
        if (!regionAllowed(e.region ?? -1, false, mRegion[c])) continue;
        const w = (1 - d / rr) * e.scale; U[c] += e.ux * w; V[c] += e.uy * w;
      }
  }
  // Typical field velocities are bounded; retain hypot's overflow-safe
  // path for an externally supplied exceptionally large emitter.
  const vmax2=vmax*vmax;
  let maxS2=0;
  for(let y=0;y<fh;y++){yield fw;maxS2=Math.max(maxS2,normalizeFlowRow(U,V,fw,y,vmax,vmax2));}
  maxS=Math.max(maxS,Math.sqrt(maxS2));
  F.stats.maxSpeed = Math.min(vmax, maxS); F.stats.flowRuns++;
}

// Scene initialization is synchronous; steady-state work uses the budgeted generators.
function lightRun() { for (const cost of lightJob()) {} }
function flowRun() { for (const cost of flowJob()) {} }

// ---------- scheduler (postStep) ----------
function jobList() { return [...order, 'light', 'flow']; }
function tickFields() {
  if (!F.active || !F.fw) return;
  scanTick(false);
  let budget = F.workCap, guard = 0;
  const n = F.fw * F.fh, list = jobList(), tick = ENV.tick;
  while (budget > 0 && guard++ < list.length + 2) {
    if (!job) {
      const name = list[jobIdx % list.length];
      const iv = name === 'light' ? F.intervals.light : name === 'flow' ? F.intervals.flow : F.intervals.field;
      const key = '__t_' + name;
      if (lastTick[key] !== undefined && tick - lastTick[key] < iv) { jobIdx++; continue; }
      lastTick[key] = tick;
      const iter = name === 'light' ? lightJob() : name === 'flow' ? flowJob() : fieldJob(name);
      job = {iter, next: iter.next()}; F.stats.jobs++;
    }
    // The generator yields the cost BEFORE touching a row. Retain the pending
    // yield across ticks; resuming executes that row and stops before the next.
    while (!job.next.done && job.next.value <= budget) {
      budget -= job.next.value;
      job.next = job.iter.next();
    }
    if (job.next.done) { job = null; jobIdx++; }
    else break;
  }
  F.stats.work = F.workCap - budget;
}

// ---------- physical flow: drive loose cells (preStep, opt-in only) ----------
function nudge() {
  if (!F.active || !F.physical || !F.fw) return;
  const U = layers.get('flowX').arr, V = layers.get('flowY').arr, fw = F.fw, cfg = flowCfg;
  const wW = Math.max(0, P.currentCoolantWeight), wS = Math.max(0, P.currentSeedWeight), wD = Math.max(0, P.currentSedimentWeight);
  const grav = P.gravWater, ent = P.coolantEntrainment, mc = Math.max(.05, P.coolantMoveChance), step = EPS + .06;
  // amortised: alternate row parity each tick (2× step probability); the gravity offset keeps entrained
  // water suspended across the skipped tick because the core adds < EPS of fall speed in one tick
  let r = nudgeSeed, count = 0; const par = ENV.tick & 1, sk = 2 * cfg.speedK / mc, c1=fw>1?1:0;
  for (let y = par; y < H; y += 2) {
    const r0 = rowC[y], ry = rowF[y], iy=1-ry, base = r0 * fw, nb = fw > 1 && F.fh > 1 ? fw : 0;
    let i = y * W;
    for (let x = 0; x < W; x++, i++) {
      const t = world[i];
      if (t !== WATER && t !== SEED && t !== SOIL && t !== SAND) continue;
      let w;
      if (t === WATER) w = wW; else if (t === SEED) w = wS;
      else { // sediment only at an open surface
        const up = y > 0 ? world[i - W] : ROCK; if (up !== EMPTY && up !== WATER) continue; w = wD;
      }
      if (!w) continue;
      const c = colC[x] + base, fx = colF[x], ixw=1-fx;
      const u=(U[c]*ixw+U[c+c1]*fx)*iy+(U[c+nb]*ixw+U[c+nb+c1]*fx)*ry;
      const v=(V[c]*ixw+V[c+c1]*fx)*iy+(V[c+nb]*ixw+V[c+nb+c1]*fx)*ry;
      const mag = Math.abs(u) + Math.abs(v); if (mag < 1e-3) continue;
      const follow = Math.min(1, mag * cfg.follow) * Math.min(1, w);
      // dithered velocity: the core rasterises any |v|>EPS as a one-cell step, so the step probability
      // carries the magnitude (expected speed ≈ |flow|·speedK cells/tick)
      r ^= r << 13; r ^= r >>> 17; r ^= r << 5; const rx = (r >>> 0) / 4294967296;
      r ^= r << 13; r ^= r >>> 17; r ^= r << 5; const rv = (r >>> 0) / 4294967296;
      const tx = rx < Math.abs(u) * sk ? (u < 0 ? -step : step) : 0;
      const ty = rv < Math.abs(v) * sk ? (v < 0 ? -step : step) : 0;
      const gi = gravityField.length === N ? gravityAxes[gravityField[i]] : gravityAxes[0];
      const g = (t === WATER ? grav : P.gravSolid) * ent * follow;
      vx[i] += follow * (tx - vx[i]) - gi.gx * g;
      vy[i] += follow * (ty - vy[i]) - gi.gy * g;
      count++;
    }
  }
  nudgeSeed = r || 1; F.stats.nudged = count;
}

// rebind step: suppress the plasma-derived current only for opt-in scenes (restored even on throw)
const prevStep = step;
step = function () {
  if (!(F.active && F.physical) || paused) return prevStep();
  const saved = P.currentsOn; P.currentsOn = 0;
  try { return prevStep(); } finally { P.currentsOn = saved; }
};
// critters follow the physical field instead (only while physical flow is active)
const prevSteer = crSteer;
crSteer = function (c, currentsActive) {
  const r = prevSteer(c, currentsActive);
  // Living profiles already sense actual liquid velocities. Applying the coarse
  // field again would double their advection and bypass their sensing switch.
  if (F.active && F.physical && c.s.currentFollow && !(typeof envOrganisms!=='undefined'&&envOrganisms?.handles(c))) {
    const f = flowAt(c.x, c.y), k = flowCfg.critter * c.s.currentFollow;
    c.dx += k * f.vx;
    if (c.s.kind !== 'crawler' && c.s.kind !== 'burrower') c.dy += k * f.vy;
  }
  return r;
};

// ---------- sampling ----------
function at(name, x, y) {
  const L = layers.get(name); if (!L || !F.fw) return 0;
  const a = L.arr, fw = F.fw, fh = F.fh;
  const gx = Math.min(fw - 1, Math.max(0, (x + .5) / F.cs - .5)), gy = Math.min(fh - 1, Math.max(0, (y + .5) / F.cs - .5));
  const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(fw - 1, x0 + 1), y1 = Math.min(fh - 1, y0 + 1), u = gx - x0, v = gy - y0;
  return (a[x0 + y0 * fw] * (1 - u) + a[x1 + y0 * fw] * u) * (1 - v) + (a[x0 + y1 * fw] * (1 - u) + a[x1 + y1 * fw] * u) * v;
}
const flowOut = {vx: 0, vy: 0};
function flowAt(x, y, out) {
  const o = out || {vx: 0, vy: 0};
  if (!F.active) { o.vx = 0; o.vy = 0; return o; }
  o.vx = at('flowX', x, y); o.vy = at('flowY', x, y); return o;
}
function coarseIndex(x, y) { return Math.min(F.fw - 1, Math.max(0, Math.floor(x / F.cs))) + Math.min(F.fh - 1, Math.max(0, Math.floor(y / F.cs))) * F.fw; }
function add(name, x, y, v) {
  const L = layers.get(name); if (!L || !F.fw || !Number.isFinite(v)) return 0;
  const c = coarseIndex(x, y), o = L.arr[c], n = Math.min(L.def.max, Math.max(L.def.min, o + v)); L.arr[c] = n; return n - o;
}
function setCell(name, fx, fy, v) {
  const L = layers.get(name); if (!L || !Number.isFinite(v) || fx < 0 || fy < 0 || fx >= F.fw || fy >= F.fh) return;
  L.arr[(fx | 0) + (fy | 0) * F.fw] = Math.min(L.def.max, Math.max(L.def.min, v));
}

// ---------- emitters (used by devices: lamps, shutters, jets, vortices) ----------
function addEmitter(kind, o) { const id = o.id || ('em' + emSeq++); emitters.set(id, {kind, on: true, scale: 1, intensity: 1, cone: Math.PI, ...o, id}); return id; }
function updateEmitter(id, patch) { const e = emitters.get(id); if (e) Object.assign(e, patch); return e; }
function removeEmitter(id) { return emitters.delete(id); }

// ---------- lifecycle ----------
function resetState() {
  sources.length = 0; emitters.clear(); srcSeq=1; emSeq=1; job = null; jobIdx = 0; lastTick = {}; scanRow = 0;
  nudgeSeed = (ENV.hashSeed(ENV.seed, 'fields-nudge') | 1) >>> 0;
  lightCfg = {...DEF_LIGHT}; flowCfg = {...DEF_FLOW}; F.physical = false;
  // Definitions and ambient values are owned by the departing scene, too.
  // Reinstall defaults while retaining the standard array identities.
  const standard=new Set(['temp','nutrient','chem','density','light','flowX','flowY']);
  for(const key of layers.keys())if(!standard.has(key))layers.delete(key);
  order.length=0;stdFields();
  for (const L of layers.values()) L.arr.fill(L.def.init);
  if (psi) { psi.fill(0); omega.fill(0); }
  if(occl)occl.fill(0);
  Object.assign(F.stats,{jobs:0,work:0,scans:0,lightRuns:0,flowRuns:0,nudged:0,maxSpeed:0});
}
function configure(env = {}) {
  resetState();
  if (env.fields) for (const [k, d] of Object.entries(env.fields)) define(k, d);
  if (env.ambient) for (const [k, v] of Object.entries(env.ambient)) { const L = layers.get(k); if (L) { const safe = bound(v, L.def.min, L.def.max, L.def.ambient); L.def.ambient = safe; L.def.init = safe; L.arr.fill(safe); } }
  if (env.light) lightCfg = {...DEF_LIGHT, ...env.light, k: {...DEF_LIGHT.k, ...(env.light.k || {})}};
  if (env.flowParams) Object.assign(flowCfg, env.flowParams);
  for (const [k, lo, hi] of [['beta',0,10],['damp',0,10],['iters',1,24],['gain',0,4],['vmax',0,1],['critter',0,4],['speedK',0,8],['follow',0,60]]) flowCfg[k] = bound(flowCfg[k], lo, hi, DEF_FLOW[k]);
  flowCfg.iters = Math.round(flowCfg.iters);
  const circ = env.circulation ?? flowCfg.circulation;
  flowCfg.circulation = Array.isArray(circ) ? circ.slice(0,32).filter(v => v && Number.isFinite(v.x) && Number.isFinite(v.y)).map(v => ({x:bound(v.x,0,1),y:bound(v.y,0,1),r:bound(v.r,.001,2,.2),strength:bound(v.strength,-4,4,.5),period:bound(v.period,0,10000,0),phase:bound(v.phase,-100,100,0)})) : [];
  F.physical = env.flow === 'physical';
  for (const s of env.sources || []) addSource(s);
}
function activate(on = true, env) {
  if (on) {
    if (!F.fw || F.fw !== Math.ceil(W / F.cs) || F.fh !== Math.ceil(H / F.cs)) alloc();
    refreshSubFlags();
    configure(env || ENV.scene?.env || {});
    F.active = true;
    scanTick(true); lightRun(); flowRun();
  } else { F.active = false; resetState(); }
  return F.active;
}

ENV.on('alloc', () => { alloc(); if (F.active) { refreshSubFlags(); scanTick(true); lightRun(); } });
ENV.on('sceneBuild', ctx => { activate(true, (ctx && ctx.scene && ctx.scene.env) || {}); }, -10);
ENV.on('sceneLoaded', () => { if (F.active) { refreshSubFlags(); scanTick(true); lightRun(); } });
ENV.on('sceneUnload', () => { if (F.active) activate(false); });
ENV.on('reset', () => { if (F.active) activate(false); });
ENV.on('preStep', () => { if (F.active) nudge(); });
ENV.on('postStep', () => { if (F.active) tickFields(); }, -10);

// ---------- debug view (overlay) — diagnostics only; optics/env-ui may supersede ----------
let dbgCanvas = null, dbgCtx = null, dbgImg = null;
const RAMPS = {
  temp: v => [40 + 215 * v, 70 + 90 * (1 - Math.abs(v - .5) * 2), 255 - 215 * v],
  chem: v => [40, 120 + 135 * v, 90 + 60 * v], nutrient: v => [150 + 100 * v, 80, 200], light: v => [255, 230, 120], density: v => [120, 160, 220],
};
ENV.on('overlay', (ctx, scale) => {
  const view = F.debugView; if (!view || !F.active || !F.fw) return;
  const fw = F.fw, fh = F.fh;
  if (view === 'flow') {
    const U = layers.get('flowX').arr, V = layers.get('flowY').arr, cs = F.cs * scale, k = Math.max(2, Math.round(10 / F.cs));
    ctx.save(); ctx.lineWidth = Math.max(1, scale * .35); ctx.strokeStyle = 'rgba(200,240,255,.75)';
    ctx.beginPath();
    for (let cy = 1; cy < fh; cy += k) for (let cx = 1; cx < fw; cx += k) {
      const c = cx + cy * fw, u = U[c], v = V[c], s = Math.hypot(u, v); if (s < .004) continue;
      const px = (cx + .5) * cs, py = (cy + .5) * cs, L = Math.min(1, s / Math.max(.05, flowCfg.vmax)) * cs * k * .9, ux = u / s, uy = v / s;
      ctx.moveTo(px, py); ctx.lineTo(px + ux * L, py + uy * L);
      ctx.moveTo(px + ux * L, py + uy * L); ctx.lineTo(px + ux * L * .7 - uy * L * .18, py + uy * L * .7 + ux * L * .18);
    }
    ctx.stroke(); ctx.restore(); return;
  }
  const L = layers.get(view); if (!L) return;
  if (!dbgCanvas || dbgCanvas.width !== fw || dbgCanvas.height !== fh) { dbgCanvas = document.createElement('canvas'); dbgCanvas.width = fw; dbgCanvas.height = fh; dbgCtx = dbgCanvas.getContext('2d'); dbgImg = dbgCtx.createImageData(fw, fh); }
  const d = dbgImg.data, a = L.arr, lo = L.def.min, hi = L.def.max, ramp = RAMPS[view] || RAMPS.density;
  for (let c = 0; c < a.length; c++) {
    const v = Math.min(1, Math.max(0, (a[c] - lo) / ((hi - lo) || 1))), rgb = ramp(v), p = c * 4;
    d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = view === 'temp' ? 150 : 210 * v;
  }
  dbgCtx.putImageData(dbgImg, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .7; ctx.drawImage(dbgCanvas, 0, 0, fw * F.cs * scale, fh * F.cs * scale); ctx.restore();
});

// ---------- public API ----------
const api = {
  get cs() { return F.cs; }, set cs(v) { F.cs = Math.max(2, Math.round(v)); if (W) { alloc(); if (F.active) { scanTick(true); lightRun(); } } },
  get fw() { return F.fw; }, get fh() { return F.fh; }, get active() { return F.active; }, get physical() { return F.physical; },
  get debugView() { return F.debugView; }, set debugView(v) { F.debugView = v || null; },
  config: F, stats: F.stats,
  get: name => layers.get(name)?.arr || null, has: name => layers.has(name), list: () => [...layers.keys()],
  def: name => layers.get(name)?.def || null,
  define, at, add, set: setCell, flowAt, coarseIndex,
  addSource, removeSource, sources: () => sources.map(s => ({...s})), source: id => sources.find(s => s.id === id) || null,
  addEmitter, updateEmitter, removeEmitter, emitters: () => [...emitters.values()],
  setLight(cfg) { lightCfg = {...DEF_LIGHT, ...cfg, k: {...DEF_LIGHT.k, ...(cfg.k || {})}}; if (F.active) lightRun(); },
  get light() { return lightCfg; },
  setFlowMode(mode) { F.physical = mode === 'physical'; }, get flow() { return flowCfg; },
  activate, configure, refresh() { if (!F.active) return; refreshSubFlags(); scanTick(true); lightRun(); flowRun(); },
  regionAllowed, resolveRegion,
  masks: () => ({solid: mSolid, ice: mIce, mineral: mMin, liquid: mLiq, open: mOpen, region: mRegion}),
  range(name) { const a = layers.get(name)?.arr; if (!a) return null; let lo = Infinity, hi = -Infinity, bad = 0; for (const v of a) { if (!Number.isFinite(v)) bad++; else { if (v < lo) lo = v; if (v > hi) hi = v; } } return {min: lo, max: hi, bad}; },
  devScene: (kind, opts) => devScene(kind, opts),
};
stdFields();
if (W) alloc();
ENV.register('fields', api);

// ---------- dev harness: demonstrations on the legacy tank (no scenes module needed) ----------
// fields.devScene('vent'|'lamp'|'pump'|'convection'|'all', {gravity:0}) rebuilds the generic tank with
// gravity Down (P.gravityMode=0 unless opts.gravity given), carves two basins, a lit chamber and a
// heater/cooler loop, and loads a synthetic scene {id:'dev-fields-<kind>', env:{...}} through the same
// sceneBuild path A1 uses. ENV.legacySetup() (or the generic reboot) removes it.
function devScene(kind = 'all', opts = {}) {
  const grav = opts.gravity ?? 0;
  if (P.gravityMode !== grav) P.gravityMode = grav;
  ENV.legacySetup();
  ENV.seed=opts.seed??ENV.hashSeed('dev-fields',kind);
  const box = (x0, y0, x1, y1, t, sub, prot = true) => {
    for (let y = Math.max(0, Math.round(y0 * (H - 1))); y <= Math.min(H - 1, Math.round(y1 * (H - 1))); y++)
      for (let x = Math.max(0, Math.round(x0 * (W - 1))); x <= Math.min(W - 1, Math.round(x1 * (W - 1))); x++) {
        const i = x + y * W; envProt[i] = 0; set(x, y, t); if (sub) envSub[i] = ENV.SUB[sub.toUpperCase()] || 0; if (prot && t === ROCK) envProt[i] = 1;
      }
  };
  const fillWater = (x0, y0, x1, y1) => { let n = 0; for (let y = Math.round(y0 * (H - 1)); y <= Math.round(y1 * (H - 1)); y++) for (let x = Math.round(x0 * (W - 1)); x <= Math.round(x1 * (W - 1)); x++) if (world[x + y * W] === EMPTY) { set(x, y, WATER); n++; } return n; };
  const env = {sources: [], devices: [], light: {mode: 'top', intensity: .9}, flow: kind === 'convection' || kind === 'all' ? 'physical' : 'legacy', circulation: []};
  const all = kind === 'all';
  if (kind === 'pump' || all) {
    // two sealed basins in a contained region; pump lifts water from the left basin into the right one
    const rid = ENV.defineRegion({id: 'dev-basins', name: 'Pump basins', kind: 'chamber', bbox: [.04, .5, .44, .93], policy: {containment: true}});
    box(.04, .5, .44, .52, ROCK, 'metal'); box(.04, .91, .44, .93, ROCK, 'metal');
    box(.04, .5, .055, .93, ROCK, 'metal'); box(.425, .5, .44, .93, ROCK, 'metal'); box(.235, .6, .25, .93, ROCK, 'metal');
    for (let y = Math.round(.5 * (H - 1)); y <= Math.round(.93 * (H - 1)); y++) for (let x = Math.round(.04 * (W - 1)); x <= Math.round(.44 * (W - 1)); x++) envRegion[x + y * W] = rid;
    fillWater(.06, .7, .23, .9);
    env.devices.push({type: 'pump', x: .12, y: .86, to: {x: .34, y: .62}, r: .03, rate: 18, region: 'dev-basins', label: 'Transfer pump P1', valves: ['dev-valve']});
    env.devices.push({type: 'valve', id: 'dev-valve', x: .24, y: .55, region: 'dev-basins', cycle: {period: 16, duty: .7}, label: 'Gate valve V1'});
  }
  if (kind === 'vent' || all) {
    env.devices.push({type: 'vent', x: all ? .58 : .5, y: .9, r: .05, heat: .9, chem: 1.2, label: 'Hydrothermal vent', cycle: {period: 24, duty: .65}});
    env.devices.push({type: 'injector', x: all ? .66 : .6, y: .82, mode: 'nutrient', rate: .5, budget: 60, label: 'Nutrient injector'});
  }
  if (kind === 'lamp' || all) {
    env.light = {mode: 'top', intensity: all ? .35 : .15};
    env.devices.push({type: 'lamp', x: all ? .88 : .5, y: .08, r: .6, angle: Math.PI / 2 + (all ? .25 : 0), cone: .38, intensity: 1.2, label: 'Survey lamp'});
    env.devices.push({type: 'shutter', x: all ? .82 : .44, y: .45, w: .1, h: .02, label: 'Light shutter', cycle: {period: 18, duty: .5}});
  }
  if (kind === 'convection' || all) {
    env.devices.push({type: 'heater', x: all ? .76 : .4, y: .9, r: .06, rate: .35, budget: 2000, label: 'Heater H1'});
    env.devices.push({type: 'cooler', x: all ? .94 : .6, y: .3, r: .06, rate: .35, budget: 2000, label: 'Cooler C1'});
    if (kind === 'convection') fillWater(.3, .55, .7, .62);
  }
  const scene = {id: 'dev-fields-' + kind, name: 'Fields dev harness (' + kind + ')', cls: 'EXPERIMENTAL', env, dev: true};
  ENV.scene = scene;
  ENV.emit('sceneBuild', {W, H, scene, seed: ENV.seed, rng: ENV.rng(ENV.hashSeed('dev', kind))});
  ENV.recountRegions();
  ENV.emit('sceneLoaded', scene);
  return scene;
}
