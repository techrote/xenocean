// ============================================================================
// devices.js — ENV-DEVICES (workstream A2). Reusable, budgeted environmental machinery.
// Owner: A2 fields & devices. Contract: ARCHITECTURE.md §devices.
//
// Every device: normalised position (0..1), effect radius r (fraction of min(W,H)), finite rate, finite matter
// budget and/or energy proxy, on/off, a small state machine and an actuator position `pos` (0..1) that the
// overlay art reads, so nothing drawn is disconnected from state. Effects are clipped to the device's region
// whenever either side has policy.containment. Matter moves are mass-conserving swaps (pumps) or are recorded in
// the ENV ledger (vent mineral precipitation, seed injection, scaffold growth). Fields effects go through
// ENV.modules.fields sources/emitters (heat, chem, nutrient, light, occluders, jets).
// Inert until a scene (scene.env.devices) or an explicit place()/devScene() creates devices.
// ============================================================================
const FLD = () => ENV.modules.fields;
const devs = new Map(); let seq = 1;
const D = {selected: null, stats: {tickMs: 0, moved: 0}};
const SUB_SCAFFOLD = ENV.defineSubstance('scaffold', {name: 'living scaffold lattice (speculative)', type: ROCK, rgb: [96, 150, 120], tags: ['solid', 'structure', 'scaffold', 'plantable'], grain: .06, mix: .7});

// ---------- helpers ----------
const cxOf = d => Math.round(Math.min(1, Math.max(0, d.x)) * (W - 1));
const cyOf = d => Math.round(Math.min(1, Math.max(0, d.y)) * (H - 1));
const rCells = (d, r = d.r) => Math.max(1, r * Math.min(W, H));
function allowed(d, i) {
  if (envProt[i]) return false;
  const f = FLD(); const cr = envRegion[i];
  if (f) return f.regionAllowed(d.region, d.strict, cr);
  return cr === d.region || d.region < 0;
}
function probe(d, cx, cy, r, pred, tries = 24) {
  const R = d.rng;
  for (let k = 0; k < tries; k++) {
    const a = R.next() * 6.283185, rad = Math.sqrt(R.next()) * r;
    const x = Math.round(cx + Math.cos(a) * rad), y = Math.round(cy + Math.sin(a) * rad);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = x + y * W;
    if (pred(world[i], i) && allowed(d, i)) return i;
  }
  return -1;
}
function cycleOpen(c, t = ENV.simTime) { if (!c) return true; const {period = 20, duty = .5, phase = 0} = c; return ((((t / period + phase) % 1) + 1) % 1) < duty; }
function spend(d, e) { if (!(d.energyMax > 0)) return true; if (d.energy <= 0) return false; const u = Math.min(d.energy, e); d.energy -= u; if (u) ENV.account('energy', -u, d.type + ':' + d.id); return d.energy > 0; }
function moveToward(d, target, travel, dt) { const s = dt / Math.max(.05, travel); d.pos += Math.max(-s, Math.min(s, target - d.pos)); return d.pos; }
function valveFactor(d) { let k = 1; for (const vid of d.valves || []) { const v = devs.get(vid); if (v) k *= v.pos; } return k; }
const upDir = (x, y) => { const g = gravAt(x, y); return {ux: -g.gx, uy: -g.gy}; };
// Heat and dissolved load enter at the outlet, not the buried device base.
// Move at most half the source radius against local gravity, stopping at
// protected/contained cells. Recalculate when grid dimensions change.
function ventOutlet(d) {
  let x=cxOf(d),y=cyOf(d);
  const {ux,uy}=upDir(x,y),reach=Math.min(32,Math.max(1,Math.round(rCells(d)*.5)));
  for(let n=0;n<reach;n++){
    const xx=x+ux,yy=y+uy;
    if(!inb(xx,yy)||!allowed(d,ix(xx,yy)))break;
    x=xx;y=yy;
  }
  return {x:x/Math.max(1,W-1),y:y/Math.max(1,H-1),px:x,py:y,ux,uy};
}
function refreshVentOutlet(d) {
  const f=FLD(),p=ventOutlet(d);
  for(const id of [d.srcT,d.srcC]){
    const s=id&&sourceLive(id);
    if(s){s.x=p.x;s.y=p.y;s.region=d.region;}
  }
  if(d.em)f?.updateEmitter(d.em,{x:p.px,y:p.py,r:rCells(d)*1.6,ux:p.ux*d.jet,uy:p.uy*d.jet});
  d.outletW=W;d.outletH=H;
}

// ---------- type table ----------
// Each type: {defaults, init(d), tick(d,dt), describe(d) → lines}. Drawing in DRAW below.
const types = {
  pump: {
    defaults: {r: .03, rate: 15, maxPerTick: 6, power: .05, energy: 400, to: null, valves: []},
    init(d) { d.to = d.to || {x: d.x + .1, y: d.y - .1}; d.moved = 0; d.acc = 0; d.anim = 0; d.flowPhase = 0; },
    tick(d, dt) {
      const vf = valveFactor(d);
      if (!d.on) { d.state = 'off'; d.level = 0; return; }
      if (vf <= .02) { d.state = 'valve closed'; d.level = 0; return; }
      if (d.energyMax > 0 && d.energy <= 0) { d.state = 'depleted'; d.level = 0; return; }
      d.acc = Math.min(d.maxPerTick * 2, d.acc + d.rate * vf * dt);
      const n = Math.min(d.maxPerTick, Math.floor(d.acc)); let done = 0;
      const ix0 = cxOf(d), iy0 = cyOf(d), ox = Math.round(d.to.x * (W - 1)), oy = Math.round(d.to.y * (H - 1)), r = rCells(d);
      let st = 'running';
      for (let k = 0; k < n; k++) {
        const i = probe(d, ix0, iy0, r, t => t === WATER); if (i < 0) { st = 'dry intake'; break; }
        const j = probe(d, ox, oy, r, t => t === EMPTY); if (j < 0) { st = 'outlet blocked'; break; }
        if (!spend(d, d.power)) { st = 'depleted'; break; }
        if(!swap(i,j)){st='outlet blocked';break;} // policy refusal is not a transfer
        done++; // conserving move: the WATER cell (with its substance, gene, wetness) changes place
      }
      d.acc -= done; if (done < n) d.acc = Math.min(d.acc, 1);
      d.moved += done; D.stats.moved += done; d.anim += done * .5 + (st === 'running' ? .02 : 0); d.flowPhase += done;
      d.level += ((done ? 1 : 0) - d.level) * .2; d.state = n === 0 && st === 'running' ? (d.level > .05 ? 'running' : 'priming') : st;
      if (done) ENV.account('water.transfer', done, 'pump:' + d.id); // transfer, not creation (net world water unchanged)
    },
    describe: d => [`moved ${d.moved} cells`, `rate ${d.rate.toFixed(1)} cells/s × valve ${(valveFactor(d) * 100).toFixed(0)}%`],
  },
  valve: {
    defaults: {travel: 1.6, cycle: null, power: 0, energy: 0},
    init(d) { d.pos = d.on ? 1 : 0; },
    tick(d, dt) {
      const want = d.on && cycleOpen(d.cycle) ? 1 : 0;
      const before = d.pos; moveToward(d, want, d.travel, dt);
      d.state = d.pos === want ? (want ? 'open' : 'closed') : (d.pos > before ? 'opening' : 'closing');
    },
    describe: d => [`position ${(d.pos * 100).toFixed(0)}%`, d.cycle ? `cycle ${d.cycle.period}s duty ${d.cycle.duty}` : 'manual'],
  },
  heater: {
    defaults: {r: .05, rate: .6, budget: 800, sign: 1},
    init(d) { d.src = FLD()?.addSource({field: 'temp', x: d.x, y: d.y, r: d.r, rate: d.sign * d.rate, budget: d.budget, region: d.regionId, cause: d.type + ':' + d.id}); },
    tick(d) { fieldDevice(d, d.sign > 0 ? 'heating' : 'cooling'); },
    describe: d => [`output ${d.level.toFixed(2)}`, `budget ${(d.budget - (srcOf(d)?.spent || 0)).toFixed(1)}/${d.budget}`],
  },
  cooler: null, // = heater with sign -1 (filled below)
  lamp: {
    defaults: {r: .3, intensity: 1, angle: Math.PI / 2, cone: .45, schedule: null, sunLevel: 30, power: .4, energy: 2000},
    init(d) { d.em = FLD()?.addEmitter('light', {x: cxOf(d), y: cyOf(d), r: rCells(d), angle: d.angle, cone: d.cone, intensity: d.intensity, region: d.region}); d.lit = 0; },
    tick(d, dt) {
      const on = d.on && cycleOpen(d.schedule) && !(d.energyMax > 0 && d.energy <= 0);
      d.pos += ((on ? 1 : 0) - d.pos) * Math.min(1, dt * 6);
      if (on) spend(d, d.power * d.intensity * dt);
      d.state = !d.on ? 'off' : d.energyMax > 0 && d.energy <= 0 ? 'depleted' : on ? 'lit' : 'scheduled off';
      FLD()?.updateEmitter(d.em, {on: d.pos > .02, intensity: d.intensity * d.pos, x: cxOf(d), y: cyOf(d), r: rCells(d), angle: d.angle, cone: d.cone});
      if (on) lampSun(d);
    },
    describe: d => [`intensity ${(d.intensity * d.pos).toFixed(2)}`, `seeds lit ${d.lit}`, d.schedule ? `schedule ${d.schedule.period}s duty ${d.schedule.duty}` : 'continuous'],
  },
  vent: {
    defaults: {r: .045, heat: .8, chem: 1, jet: .25, budget: 6000, energy: 100, power: 7, recharge: 5, cycle: null, valve: null, precipEvery: 1.4, maxChimney: 70},
    init(d) {
      const f = FLD(), cause = 'vent:' + d.id, p=ventOutlet(d);
      d.srcT = f?.addSource({field: 'temp', x: p.x, y: p.y, r: d.r, rate: d.heat, budget: d.budget, region: d.regionId, cause});
      d.srcC = f?.addSource({field: 'chem', x: p.x, y: p.y, r: d.r, rate: d.chem, budget: d.budget, region: d.regionId, cause});
      d.em = f?.addEmitter('jet', {x:p.px,y:p.py,r:rCells(d)*1.6,ux:p.ux*d.jet,uy:p.uy*d.jet,region:d.region,scale:0});
      refreshVentOutlet(d);
      d.chimney = []; d.deposited = 0; d.precAcc = 0; d.pos = 0; d.top = null; d.plumeScale = 0;
    },
    tick(d, dt) {
      const f = FLD();
      if(d.outletW!==W||d.outletH!==H)refreshVentOutlet(d);
      const ext = d.valve ? (devs.get(d.valve)?.pos ?? 1) : 1;
      const want = d.on && cycleOpen(d.cycle) ? 1 : 0;
      moveToward(d, want, 2, dt);
      const pressure = d.energyMax > 0 ? Math.min(1, d.energy / (d.energyMax * .15)) : 1;
      const out = d.pos * ext * pressure; d.level = out;
      if (out > 0) spend(d, d.power * out * dt);
      if (out < .05 && d.energy < d.energyMax) { const g = Math.min(d.energyMax - d.energy, d.recharge * dt); d.energy += g; }
      // A first-order local plume reservoir retains the discharged thermal
      // and dissolved load for an illustrative eight simulated seconds.
      // Input is actual pressure/valve output, not additional supply:
      // d(plumeScale)/dt=(out-plumeScale)/8, hence 0<=scale<=1 and
      // cumulative release cannot exceed cumulative input (zero initial state).
      // The jet/pressure still stop with the valve; sources keep finite budgets.
      d.plumeScale += (out - d.plumeScale) * -Math.expm1(-dt / 8);
      for (const s of [d.srcT, d.srcC]) { const live = s && sourceLive(s); if (live) { live.enabled = true; live.scale = d.plumeScale; } }
      if (d.em) f?.updateEmitter(d.em, {scale: out, on: true});
      d.state = !d.on ? 'off' : out > .05 ? 'venting' : d.pos < .05 ? (d.energy < d.energyMax * .99 ? 'sealed · recharging' : 'sealed') : 'low pressure';
      // chimney growth: slow, capped precipitation of 'mineral' substance where the plume cools
      if (out > .05 && d.deposited < d.maxChimney) {
        d.precAcc += out * dt / d.precipEvery;
        if (d.precAcc >= 1) { d.precAcc -= 1; precipitate(d); }
      }
    },
    describe: d => [`output ${(d.level * 100).toFixed(0)}%`, `residual plume ${(d.plumeScale * 100).toFixed(0)}%`, `pressure ${(d.energy / d.energyMax * 100).toFixed(0)}%`, `chimney ${d.deposited}/${d.maxChimney} cells`],
  },
  injector: {
    defaults: {r: .03, mode: 'nutrient', rate: .4, budget: 60, gene: null, power: 0, energy: 0},
    init(d) {
      if (d.mode === 'nutrient') d.src = FLD()?.addSource({field: 'nutrient', x: d.x, y: d.y, r: d.r, rate: d.rate, budget: d.budget, region: d.regionId, cause: 'injector:' + d.id});
      d.placed = 0; d.acc = 0;
    },
    tick(d, dt) {
      if (d.mode === 'nutrient') return fieldDevice(d, 'dosing');
      if (!d.on) { d.state = 'off'; d.level = 0; return; }
      if (d.placed >= d.budget) { d.state = 'empty'; d.level = 0; return; }
      d.acc += d.rate * dt; let n = Math.min(2, Math.floor(d.acc));
      d.acc -= n;
      for (; n > 0 && d.placed < d.budget; n--) {
        const i = probe(d, cxOf(d), cyOf(d), rCells(d), t => t === EMPTY); if (i < 0) { d.state = 'blocked'; break; }
        const g = d.gene ?? d.rng.int(Math.min(genome.length, PLANT_BASE_GENES));
        set(i % W, (i / W) | 0, SEED, g); wet[i] = Math.max(wet[i], 6); d.placed++; ENV.account('seed', 1, 'injector:' + d.id); d.state = 'dispensing'; d.level = 1;
      }
      d.level *= .9; if (d.level < .05 && d.state === 'dispensing') d.state = 'armed';
    },
    describe: d => d.mode === 'nutrient' ? [`nutrient budget ${(d.budget - (srcOf(d)?.spent || 0)).toFixed(1)}/${d.budget}`] : [`seeds ${d.placed}/${d.budget}`],
  },
  shutter: {
    defaults: {w: .1, h: .02, opacity: .95, travel: 1.2, cycle: null},
    init(d) { d.pos = d.on ? 1 : 0; d.em = FLD()?.addEmitter('occluder', {...shutterRect(d), opacity: 0}); },
    tick(d, dt) {
      const want = d.on && cycleOpen(d.cycle) ? 1 : 0, b = d.pos; moveToward(d, want, d.travel, dt);
      d.state = d.pos === want ? (want ? 'closed' : 'open') : (d.pos > b ? 'closing' : 'opening');
      FLD()?.updateEmitter(d.em, {...shutterRect(d), opacity: d.opacity * d.pos});
    },
    describe: d => [`blocking ${(d.opacity * d.pos * 100).toFixed(0)}% of light`],
  },
  condenser: {
    defaults: {r: .05, rate: .5, budget: 800, sign: -1},
    init(d) { d.src = FLD()?.addSource({field: 'temp', x: d.x, y: d.y, r: d.r, rate: -d.rate, budget: d.budget, region: d.regionId, cause: 'condenser:' + d.id}); d.condensed = 0; },
    tick(d, dt) {
      fieldDevice(d, 'chilling');
      // phase change belongs to the fluids module (C2); without it the condenser is a cold surface only
      const fl = ENV.modules.fluids;
      if (d.on && fl && typeof fl.condenseAt === 'function') { const m = +fl.condenseAt({x: cxOf(d), y: cyOf(d), r: rCells(d), rate: d.rate * dt, region: d.region}) || 0; d.condensed += m; if (m) d.state = 'condensing'; }
      else if (d.on && d.state === 'chilling' && !fl) d.state = 'cold surface (no phase model)';
    },
    describe: d => [`condensed ${d.condensed.toFixed(1)} (fluids ${ENV.modules.fluids ? 'on' : 'absent'})`],
  },
  sluice: {
    defaults: {len: .2, orient: 'v', travel: .08, sub: 'metal'},
    init(d) {
      d.cells = []; d.owned = new Set(); const x0 = cxOf(d), y0 = cyOf(d), n = Math.max(2, Math.round(d.len * (d.orient === 'v' ? H : W)));
      for (let k = 0; k < n; k++) { const x = d.orient === 'v' ? x0 : x0 + k, y = d.orient === 'v' ? y0 + k : y0; if (x >= 0 && y >= 0 && x < W && y < H && !envProt[x+y*W] && world[x+y*W] === EMPTY) d.cells.push(x + y * W); }
      d.cells.reverse(); // bottom/far end first: the gate lifts from its bottom edge
      d.present = 0; d.stock = 0; d.pos = 1; d.jam = 0; d.tAcc = 0;
      for (const i of d.cells) if (world[i] === EMPTY && allowedGate(d, i)) { gateSet(d, i, true); d.present++; ENV.account('structure', 1, 'sluice build:' + d.id); }
    },
    tick(d, dt) {
      const want = d.on ? 1 : 0; d.tAcc += dt;
      if (d.tAcc < d.travel) return; d.tAcc = 0;
      const n = d.cells.length;
      if (want === 0 && d.present > 0) { // open: retract lowest present cell into the housing
        const i = d.cells.find(c => d.owned.has(c) && envProt[c] && world[c] === ROCK && envSub[c] === ENV.SUB[d.sub.toUpperCase()]);
        if (i !== undefined) { gateSet(d, i, false); d.present--; d.stock++; }
        d.state = 'opening';
      } else if (want === 1 && d.stock > 0) { // close: extend the gate downward; waits if a cell is occupied
        let k = n - 1; while (k >= 0 && world[d.cells[k]] === ROCK) k--;
        const i = d.cells[k];
        const actorHere = i !== undefined && gateActorAt(i);
        if (i !== undefined && world[i] === EMPTY && !envProt[i] && !actorHere) { gateSet(d, i, true); d.present++; d.stock--; d.jam = 0; d.state = 'closing'; }
        else { d.jam++; d.state = actorHere ? 'organism in gate · waiting' : 'jammed'; }
      } else d.state = want ? 'closed' : 'open';
      d.pos = n ? d.present / n : 0;
    },
    describe: d => [`gate ${d.present}/${d.cells.length} cells`, `housing ${d.stock}`],
  },
  scaffold: {
    defaults: {r: .025, rate: 1.5, budget: 40, nutrient: .05},
    init(d) { d.grown = 0; d.acc = 0; d.plan = scaffoldPlan(d); d.src = d.nutrient ? FLD()?.addSource({field: 'nutrient', x: d.x, y: d.y, r: d.r * 2, rate: d.nutrient, budget: 200, region: d.regionId, cause: 'scaffold:' + d.id}) : null; },
    tick(d, dt) {
      if (!d.on) { d.state = 'dormant'; return; }
      if (d.grown >= Math.min(d.budget, d.plan.length)) { d.state = 'mature'; d.pos = 1; return; }
      d.acc += d.rate * dt;
      while (d.acc >= 1 && d.grown < Math.min(d.budget, d.plan.length)) {
        d.acc -= 1; const i = d.plan[d.grown];
        if (world[i] === EMPTY && allowed(d, i)) { set(i % W, (i / W) | 0, ROCK); envSub[i] = SUB_SCAFFOLD; ENV.account('structure', 1, 'scaffold:' + d.id); }
        d.grown++;
      }
      d.pos = d.grown / Math.max(1, Math.min(d.budget, d.plan.length)); d.state = 'growing';
    },
    describe: d => [`lattice ${d.grown}/${Math.min(d.budget, d.plan.length)}`],
  },
};
types.cooler = {...types.heater, defaults: {...types.heater.defaults, sign: -1}};

function srcOf(d) { return d.src ? FLD()?.source(d.src) : null; }
// fields.source() returns the live object (not a copy) so devices can drive scale/enabled
function sourceLive(id) { return FLD()?.source(id) || null; }
function fieldDevice(d, verb) {
  const s = sourceLive(d.src);
  if (!s) { d.state = 'no fields'; d.level = 0; return; }
  s.enabled = !!d.on; s.scale = 1;
  d.level += (Math.min(1, Math.abs(s.lastDelta) / Math.max(1e-6, d.rate * .05)) - d.level) * .15;
  d.state = !d.on ? 'off' : s.exhausted ? 'budget exhausted' : verb;
  d.energy = Math.max(0, s.budget - s.spent); d.energyMax = s.budget;
}
function shutterRect(d) {
  const cx = cxOf(d), cy = cyOf(d), hw = Math.max(1, d.w * W / 2), hh = Math.max(1, d.h * H / 2);
  return {x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh};
}
function allowedGate(d, i) { return !envProt[i] && world[i] === EMPTY; }
function gateActorAt(i) {
  const x=i%W,y=(i-x)/W;
  // Native collision bounds are authoritative. A conservative full sprite box
  // also covers transparent holes and both facing directions during a turn.
  for(const c of crActors){
    if(c.dead||c.fade||!c.s)continue;
    const left=Math.floor(c.x)-c.s.ox,top=Math.floor(c.y)-c.s.oy;
    if(x>=left&&x<left+c.s.w&&y>=top&&y<top+c.s.h)return true;
  }
  return false;
}
function gateSet(d, i, solid) {
  if (solid) { envProt[i] = 0; set(i % W, (i / W) | 0, ROCK); envSub[i] = ENV.SUB[d.sub.toUpperCase()] || 0; envProt[i] = 1; d.owned.add(i); }
  else if (d.owned.has(i) && envProt[i] && world[i] === ROCK && envSub[i] === ENV.SUB[d.sub.toUpperCase()]) { envProt[i] = 0; set(i % W, (i / W) | 0, EMPTY); d.owned.delete(i); }
}
function scaffoldPlan(d) {
  // ring + four spokes + hub; deterministic order (hub outward) so growth reads as a lattice
  const cx = cxOf(d), cy = cyOf(d), R = Math.max(3, Math.round(rCells(d))), out = [], seen = new Set();
  const push = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = x + y * W; if (!seen.has(i)) { seen.add(i); out.push(i); } };
  push(cx, cy);
  for (let r = 1; r <= R; r++) for (let k = 0; k < 4; k++) push(cx + Math.cos(k * Math.PI / 2 + .785) * r, cy + Math.sin(k * Math.PI / 2 + .785) * r);
  const steps = Math.ceil(2 * Math.PI * R);
  for (let s = 0; s < steps; s++) push(cx + Math.cos(s / steps * 2 * Math.PI) * R, cy + Math.sin(s / steps * 2 * Math.PI) * R);
  return out;
}

// chimney: deposit one mineral cell at the growing tip (against local gravity, slight lateral wander)
function precipitate(d) {
  const x0 = cxOf(d), y0 = cyOf(d), u = upDir(x0, y0);
  let tip = d.top || {x: x0, y: y0};
  if (d.top === null) { // base: first deposits flank the vent mouth
    tip = {x: x0, y: y0};
  }
  const tries = [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0]];
  for (const [lat] of tries) {
    const side = lat * (d.rng.chance(.5) ? 1 : -1);
    const wob = d.deposited % 3 === 2 ? (d.rng.chance(.5) ? 1 : -1) : 0;
    const x = Math.round(tip.x + u.ux + (u.uy ? side + wob : 0)), y = Math.round(tip.y + u.uy + (u.ux ? side + wob : 0));
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = x + y * W;
    if (world[i] !== EMPTY || !allowed(d, i)) continue;
    // Reserve the outlet throat from the base to two cells beyond the outlet.
    const outlet=ventOutlet(d), along=(x-x0)*u.ux+(y-y0)*u.uy;
    const across=(x-x0)*u.uy-(y-y0)*u.ux;
    const length=(outlet.px-x0)*u.ux+(outlet.py-y0)*u.uy;
    if(across===0&&along>=0&&along<=length+2)continue;
    set(x, y, ROCK); envSub[i] = ENV.SUB.MINERAL || 0;
    d.chimney.push(i); d.deposited++; ENV.account('mineral', 1, 'vent precipitation:' + d.id);
    FLD()?.add('chem', x, y, -.15); // dissolved load spent on the deposit
    // alternate walls left/right of the axis so the chimney grows as a hollow-ish stack
    if (d.deposited % 2 === 0) d.top = {x, y};
    return true;
  }
  // tip blocked: restart from a random existing deposit
  if (d.chimney.length) { const i = d.rng.pick(d.chimney); d.top = {x: i % W, y: (i / W) | 0}; }
  return false;
}

// lamps feed legacy photon energy (sun[]) to seeds inside the lit cone (bounded: one row stripe in 8 per tick)
function lampSun(d) {
  const cx = cxOf(d), cy = cyOf(d), R = rCells(d), f = FLD();
  const ca = Math.cos(d.angle), sa = Math.sin(d.angle), cc = Math.cos(d.cone);
  const stripe = ENV.tick & 7, y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  let lit = 0;
  for (let y = y0 + ((stripe - y0 % 8 + 8) & 7); y <= y1; y += 8) for (let x = x0; x <= x1; x++) {
    const i = x + y * W; if (world[i] !== SEED) continue;
    const dx = x - cx, dy = y - cy, dd = Math.hypot(dx, dy); if (dd > R || (dd > 1 && (dx * ca + dy * sa) / dd < cc)) continue;
    if (!allowed(d, i)) continue;
    const L = f ? f.at('light', x, y) : 1; if (L < .15) continue; // occluded / shuttered
    const lvl = Math.round(d.sunLevel * d.pos * Math.min(1, L)); if (sun[i] < lvl) { sun[i] = lvl; lit++; }
  }
  d.lit += lit;
}

// ---------- registry ----------
function place(type, o = {}) {
  const T = types[type]; if (!T) throw new Error('unknown device type ' + type);
  const f = FLD(); if (f && !f.active) { if (!ENV.scene) throw new Error('Place devices only in an active scene or explicit fields dev world'); f.activate(true, ENV.scene.env || {}); }
  const id = o.id || (type + '-' + seq++);
  if (devs.has(id)) remove(id);
  const regionIdx = f ? f.resolveRegion(o.region) : -1;
  const d = {
    ...T.defaults, ...o, id, type, label: o.label || (type[0].toUpperCase() + type.slice(1) + ' ' + id.split('-').pop()),
    x: +(o.x ?? .5), y: +(o.y ?? .5), on: o.on ?? true, state: 'init', pos: 0, level: 0,
    regionId: o.region ?? null, strict: o.region != null, family: o.family || (type === 'vent' ? 'realism' : 'mecha'),
    rng: ENV.rng(ENV.hashSeed(ENV.seed, 'device', id)),
  };
  d.budget = o.budget ?? T.defaults.budget; d.rate = +(o.rate ?? T.defaults.rate ?? 0);
  d.energyMax = +(o.energy ?? T.defaults.energy ?? 0); d.energy = d.energyMax;
  d.region = regionIdx >= 0 ? regionIdx : (W ? envRegion[cxOf(d) + cyOf(d) * W] : 0);
  if (d.strict && regionIdx < 0) d.strict = false;
  T.init(d);
  devs.set(id, d); return d;
}
function remove(id) {
  const d = devs.get(id); if (!d) return false;
  const f = FLD();
  for (const k of ['src', 'srcT', 'srcC']) if (d[k]) f?.removeSource(d[k]);
  if (d.em) f?.removeEmitter(d.em);
  if (d.type === 'sluice') for (const i of d.owned) if (world[i] === ROCK && envProt[i] && envSub[i] === ENV.SUB[d.sub.toUpperCase()]) { gateSet(d, i, false); ENV.account('structure', -1, 'sluice removed:' + d.id); }
  devs.delete(id); if (D.selected === id) D.selected = null; return true;
}
function clear() { for (const id of [...devs.keys()]) remove(id); seq=1; D.selected=null; }
function toggle(id, on) { const d = devs.get(id); if (!d) return null; d.on = on === undefined ? !d.on : !!on; return d.on; }
function setRate(id, rate) {
  const d = devs.get(id); if (!d || !Number.isFinite(rate)) return null;
  d.rate = Math.max(0, rate);
  const s = sourceLive(d.src); if (s) s.rate = (d.type === 'cooler' || d.type === 'condenser' ? -1 : 1) * d.rate;
  return d.rate;
}
function at(x, y, pad = 4) {
  let best = null, bd = Infinity;
  for (const d of devs.values()) { const dd = Math.hypot(cxOf(d) - x, cyOf(d) - y); if (dd < bd && dd <= pad + 3) { bd = dd; best = d; } }
  return best;
}
function describe(id) {
  const d = typeof id === 'object' ? id : devs.get(id); if (!d) return null;
  const R = ENV.regions[d.region];
  return {id: d.id, type: d.type, label: d.label, on: d.on, state: d.state, pos: +d.pos.toFixed(3), level: +(+d.level || 0).toFixed(3),
    x: d.x, y: d.y, r: d.r, region: R ? R.id : null, contained: !!R?.policy?.containment,
    rate: d.rate, budget: d.budget, energy: +(d.energy || 0).toFixed(2), energyMax: d.energyMax, family: d.family,
    lines: [`${d.label} — ${d.state}`, ...types[d.type].describe(d)]};
}

// ---------- runtime ----------
function tick(dt) {
  if (!devs.size) return;
  const t0 = performance.now();
  for (const d of devs.values()) {
    if (d.family && ENV.features[d.family] === false) { d.state = 'disabled (' + d.family + ' off)'; for (const k of ['src', 'srcT', 'srcC']) { const s = d[k] && sourceLive(d[k]); if (s) s.enabled = false; } if (d.em) FLD()?.updateEmitter(d.em, {on: false}); continue; }
    types[d.type].tick(d, dt);
  }
  D.stats.tickMs += .05 * (performance.now() - t0 - D.stats.tickMs);
}
ENV.on('postStep', tick, 5);
ENV.on('sceneBuild', ctx => { clear(); for (const o of ctx?.scene?.env?.devices || []) { try { place(o.type, o); } catch (e) { console.warn('device', o, e); } } }, 10);
ENV.on('sceneUnload', clear);
ENV.on('reset', clear);
ENV.on('alloc', () => { for (const d of devs.values()) { if (d.type === 'sluice') { /* Coordinates may have changed; never erase a remapped authored cell. */ d.cells = []; d.owned.clear(); d.present = d.stock = 0; d.on = false; d.state = 'resize: rebuild gate'; } if (d.chimney) { d.chimney = []; d.top = null; } if (d.type === 'scaffold') d.plan = scaffoldPlan(d); } });

// ---------- overlay art (state-driven) ----------
const COL = {body: '#262c33', body2: '#38414b', rim: '#c2a06a', rimDim: '#7d6a4c', ok: '#62e6b4', idle: '#e8bb52', warn: '#ff9440', off: '#5d646c', bad: '#e2565a', pipe: '#4a535d', water: '#6cc6ff', heat: '#ff8a3c', cold: '#7cc8ff', chem: '#b6f07a'};
function ledColor(d) {
  const s = d.state || '';
  if (!d.on || s === 'off' || s.startsWith('disabled') || s === 'dormant') return COL.off;
  if (/deplet|exhaust|empty|jam/.test(s)) return COL.bad;
  if (/blocked|dry|closed|sealed|low|scheduled|priming|no fields|cold surface/.test(s)) return COL.idle;
  return COL.ok;
}
function led(ctx, x, y, r, d) {
  const c = ledColor(d); ctx.fillStyle = '#11151a'; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (c === COL.ok && !ENV.features.reducedFlash) { ctx.globalAlpha = .25; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}
function bar(ctx, x, y, w, h, frac, col) {
  ctx.fillStyle = '#0d1014'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
const lerpCol = (a, b, t) => { const p = s => [1, 3, 5].map(k => parseInt(s.slice(k, k + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * t)).join(',')})`; };
const DRAW = {
  pump(ctx, d, s, u, px, py) {
    const ox = (Math.round(d.to.x * (W - 1)) + .5) * s, oy = (Math.round(d.to.y * (H - 1)) + .5) * s;
    // conduit: up from housing, across, down to outlet; flow dots advance only with cells actually moved
    const midY = Math.min(py, oy) - u * 2.2, pts = [[px, py], [px, midY], [ox, midY], [ox, oy]];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0d1014'; ctx.lineWidth = u * .95; poly(ctx, pts);
    ctx.strokeStyle = COL.pipe; ctx.lineWidth = u * .6; poly(ctx, pts);
    if (d.level > .03) {
      ctx.setLineDash([u * .35, u * .9]); ctx.lineDashOffset = -d.flowPhase * u * .25;
      ctx.strokeStyle = COL.water; ctx.globalAlpha = Math.min(1, .3 + d.level); ctx.lineWidth = u * .28; poly(ctx, pts); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    // intake grille + outlet nozzle
    ctx.strokeStyle = COL.rimDim; ctx.lineWidth = Math.max(1, u * .15); ctx.beginPath(); ctx.arc(px, py, rCells(d) * s, 0, 7); ctx.setLineDash([u * .3, u * .5]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.body2; ctx.fillRect(ox - u * .7, oy - u * .5, u * 1.4, u); ctx.fillStyle = COL.rim; ctx.fillRect(ox - u * .7, oy + u * .3, u * 1.4, u * .2);
    // housing + impeller (rotation = cumulative moved cells)
    const R = u * 1.5;
    ctx.fillStyle = COL.body; ctx.beginPath(); ctx.arc(px, midY + (py - midY) * .5, R, 0, 7); ctx.fill();
    const hx = px, hy = midY + (py - midY) * .5;
    ctx.strokeStyle = COL.rim; ctx.lineWidth = Math.max(1, u * .22); ctx.stroke();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(d.anim);
    ctx.fillStyle = d.level > .05 ? '#8fd8ff' : '#7b858f';
    for (let k = 0; k < 3; k++) { ctx.rotate(2.094); ctx.beginPath(); ctx.ellipse(R * .42, 0, R * .42, R * .16, .35, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = COL.rim; ctx.beginPath(); ctx.arc(hx, hy, R * .18, 0, 7); ctx.fill();
    led(ctx, hx + R * .85, hy - R * .85, u * .28, d);
    if (d.energyMax > 0) bar(ctx, hx - R, hy + R * 1.25, R * 2, u * .25, d.energy / d.energyMax, COL.ok);
  },
  valve(ctx, d, s, u, px, py) {
    // gated circuit link (thin dashed line to every device that lists this valve)
    ctx.strokeStyle = 'rgba(194,160,106,.35)'; ctx.lineWidth = Math.max(1, u * .12); ctx.setLineDash([u * .4, u * .4]);
    for (const o of devs.values()) if ((o.valves || []).includes(d.id) || o.valve === d.id) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo((cxOf(o) + .5) * s, (cyOf(o) + .5) * s); ctx.stroke(); }
    ctx.setLineDash([]);
    const R = u * 1.1;
    ctx.fillStyle = COL.body; ctx.strokeStyle = COL.rim; ctx.lineWidth = Math.max(1, u * .18);
    ctx.beginPath(); ctx.moveTo(px - R, py - R * .7); ctx.lineTo(px, py); ctx.lineTo(px - R, py + R * .7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + R, py - R * .7); ctx.lineTo(px, py); ctx.lineTo(px + R, py + R * .7); ctx.closePath(); ctx.fill(); ctx.stroke();
    // actuator stem: handwheel rises as the valve opens
    const top = py - R * (1.2 + 1.1 * d.pos);
    ctx.strokeStyle = '#9aa4ad'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, top); ctx.stroke();
    ctx.strokeStyle = COL.rim; ctx.beginPath(); ctx.ellipse(px, top, R * .7, R * .22, 0, 0, 7); ctx.stroke();
    led(ctx, px + R * 1.1, py - R * .9, u * .25, d);
  },
  heater(ctx, d, s, u, px, py) {
    const hot = d.type === 'heater', R = u * 1.6, lv = Math.min(1, d.level);
    ctx.fillStyle = COL.body; ctx.fillRect(px - R, py - u * .55, R * 2, u * 1.1);
    ctx.strokeStyle = COL.rimDim; ctx.lineWidth = Math.max(1, u * .15); ctx.strokeRect(px - R, py - u * .55, R * 2, u * 1.1);
    ctx.strokeStyle = hot ? lerpCol('#6b7078', '#ff8a3c', lv) : lerpCol('#6b7078', '#8fd4ff', lv); ctx.lineWidth = Math.max(1, u * .25);
    ctx.beginPath();
    if (hot) for (let k = 0; k <= 8; k++) { const x = px - R * .85 + k * R * .2125, y = py + (k % 2 ? -1 : 1) * u * .3; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    else for (let k = 0; k < 6; k++) { const x = px - R * .8 + k * R * .32; ctx.moveTo(x, py - u * .4); ctx.lineTo(x, py + u * .4); }
    ctx.stroke();
    if (lv > .05) { // shimmer / frost ticks proportional to real output
      const g = upDir(cxOf(d), cyOf(d)), ph = ENV.features.reducedFlash ? 0 : (ENV.simTime * 1.3) % 1;
      ctx.strokeStyle = hot ? 'rgba(255,150,70,' + (.45 * lv) + ')' : 'rgba(150,210,255,' + (.45 * lv) + ')'; ctx.lineWidth = Math.max(1, u * .12);
      for (let k = -1; k <= 1; k++) { const sx = px + k * R * .5, L = u * (1.2 + ph); ctx.beginPath(); ctx.moveTo(sx, py); const dir = hot ? 1 : -1; ctx.quadraticCurveTo(sx + u * .4 * dir + g.ux * L * .5 * dir, py + g.uy * L * .5 * dir, sx + g.ux * L * dir, py + g.uy * L * dir); ctx.stroke(); }
    }
    led(ctx, px + R + u * .4, py - u * .5, u * .25, d);
    if (d.energyMax > 0) bar(ctx, px - R, py + u * .85, R * 2, u * .22, d.energy / d.energyMax, hot ? COL.heat : COL.cold);
  },
  lamp(ctx, d, s, u, px, py) {
    const a = d.angle, R = rCells(d) * s, cone = d.cone;
    if (d.pos > .02) { // cone outline: alpha = actual emitted fraction
      const g = ctx.createRadialGradient(px, py, 0, px, py, R);
      g.addColorStop(0, `rgba(255,226,150,${.16 * d.pos})`); g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, R, a - cone, a + cone); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(px, py); ctx.rotate(a - Math.PI / 2);
    ctx.fillStyle = COL.body; ctx.strokeStyle = COL.rim; ctx.lineWidth = Math.max(1, u * .18);
    ctx.beginPath(); ctx.moveTo(-u * .7, -u * 1.1); ctx.lineTo(u * .7, -u * 1.1); ctx.lineTo(u * 1.1, u * .3); ctx.lineTo(-u * 1.1, u * .3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lerpCol('#4a4f56', '#ffe7a8', d.pos); ctx.fillRect(-u * .95, u * .2, u * 1.9, u * .35);
    ctx.restore();
    led(ctx, px + u * 1.4, py - u * .9, u * .25, d);
    if (d.energyMax > 0) bar(ctx, px - u * 1.2, py - u * 1.8, u * 2.4, u * .22, d.energy / d.energyMax, '#ffd77a');
  },
  vent(ctx, d, s, u, px, py) {
    const g = upDir(cxOf(d), cyOf(d)), lv = d.level;
    // plume puffs (positions from sim time, count/alpha from actual output)
    if (lv > .05) {
      const n = 5, t = ENV.features.reducedFlash ? .5 : ENV.simTime * .6;
      for (let k = 0; k < n; k++) {
        const f = ((t + k / n) % 1), h = f * u * 9, r = u * (.5 + f * 1.6);
        ctx.fillStyle = `rgba(230,214,190,${(.22 * (1 - f)) * lv})`;
        ctx.beginPath(); ctx.arc(px + g.ux * h + Math.sin(k * 2.1 + t * 3) * u * .4 * f, py + g.uy * h, r, 0, 7); ctx.fill();
      }
    }
    ctx.fillStyle = COL.body; ctx.strokeStyle = lerpCol('#7d6a4c', '#ff9a50', lv); ctx.lineWidth = Math.max(1, u * .25);
    ctx.beginPath(); ctx.ellipse(px, py, u * 1.3, u * .5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lerpCol('#2a1b12', '#ffb066', lv * .9); ctx.beginPath(); ctx.ellipse(px, py, u * .6, u * .22, 0, 0, 7); ctx.fill();
    // pressure gauge (energy fraction) + valve position needle
    const gx = px - u * 2.4, gy = py - u * .2, gr = u * .8;
    ctx.fillStyle = '#11151a'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill(); ctx.strokeStyle = COL.rimDim; ctx.lineWidth = Math.max(1, u * .12); ctx.stroke();
    ctx.strokeStyle = d.energy / d.energyMax > .2 ? COL.ok : COL.bad; ctx.lineWidth = Math.max(1, u * .2);
    ctx.beginPath(); ctx.arc(gx, gy, gr * .72, Math.PI * .75, Math.PI * .75 + Math.PI * 1.5 * (d.energy / d.energyMax)); ctx.stroke();
    const na = Math.PI * .75 + Math.PI * 1.5 * d.pos; ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = Math.max(1, u * .1);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na) * gr * .6, gy + Math.sin(na) * gr * .6); ctx.stroke();
    led(ctx, px + u * 1.6, py - u * .4, u * .25, d);
  },
  injector(ctx, d, s, u, px, py) {
    const frac = d.mode === 'seed' ? 1 - d.placed / Math.max(1, d.budget) : d.energyMax ? d.energy / d.energyMax : 1;
    ctx.fillStyle = COL.body; ctx.strokeStyle = COL.rim; ctx.lineWidth = Math.max(1, u * .16);
    ctx.fillRect(px - u * .5, py - u * 2.2, u, u * 1.7); ctx.strokeRect(px - u * .5, py - u * 2.2, u, u * 1.7);
    ctx.fillStyle = d.mode === 'seed' ? '#c8f07a' : '#c890ff'; const h = u * 1.5 * Math.max(0, frac); ctx.fillRect(px - u * .35, py - u * .6 - h, u * .7, h);
    ctx.fillStyle = COL.body2; ctx.beginPath(); ctx.moveTo(px - u * .35, py - u * .5); ctx.lineTo(px + u * .35, py - u * .5); ctx.lineTo(px, py + u * .2); ctx.closePath(); ctx.fill();
    if (d.level > .1) { ctx.fillStyle = d.mode === 'seed' ? '#e8ff9a' : '#e0b8ff'; ctx.globalAlpha = d.level; ctx.beginPath(); ctx.arc(px, py + u * .6, u * .22, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    led(ctx, px + u * .9, py - u * 2, u * .22, d);
  },
  shutter(ctx, d, s, u) {
    const r = shutterRect(d), x0 = r.x0 * s, x1 = (r.x1 + 1) * s, y0 = r.y0 * s, y1 = (r.y1 + 1) * s, n = Math.max(3, Math.round((x1 - x0) / (u * 1.4)));
    ctx.strokeStyle = COL.rimDim; ctx.lineWidth = Math.max(1, u * .15); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    // slats rotate from edge-on (open) to flat (closed) with the real occluder opacity
    const sw = (x1 - x0) / n, th = (y1 - y0) * .5;
    ctx.fillStyle = '#4b555f';
    for (let k = 0; k < n; k++) { const cx = x0 + sw * (k + .5), half = sw * .5 * Math.max(.12, d.pos); ctx.fillRect(cx - half, (y0 + y1) / 2 - th * .5, half * 2, th); }
    led(ctx, x1 + u * .5, y0, u * .22, d);
  },
  condenser(ctx, d, s, u, px, py) {
    const lv = Math.min(1, d.level);
    ctx.fillStyle = COL.body; ctx.fillRect(px - u * 1.4, py - u * .9, u * 2.8, u * 1.8);
    ctx.strokeStyle = lerpCol('#6b7078', '#bfe8ff', lv); ctx.lineWidth = Math.max(1, u * .2);
    for (let k = 0; k < 5; k++) { const y = py - u * .7 + k * u * .35; ctx.beginPath(); ctx.moveTo(px - u * 1.2, y); ctx.lineTo(px + u * 1.2, y); ctx.stroke(); }
    if (lv > .05) { ctx.fillStyle = `rgba(220,245,255,${.7 * lv})`; for (let k = 0; k < 6; k++) { ctx.fillRect(px - u * 1.2 + ((k * 37) % 10) / 10 * u * 2.4, py - u * .8 + ((k * 53) % 10) / 10 * u * 1.6, u * .18, u * .18); } }
    led(ctx, px + u * 1.7, py - u * .8, u * .22, d);
  },
  sluice(ctx, d, s, u) {
    if (!d.cells.length) return;
    const a = d.cells[d.cells.length - 1], b = d.cells[0], ax = (a % W + .5) * s, ay = (((a / W) | 0) + .5) * s, bx = (b % W + .5) * s, by = (((b / W) | 0) + .5) * s;
    ctx.strokeStyle = COL.rimDim; ctx.lineWidth = Math.max(1, u * .15);
    ctx.beginPath(); ctx.moveTo(ax - u * .9, ay); ctx.lineTo(bx - u * .9, by); ctx.moveTo(ax + u * .9, ay); ctx.lineTo(bx + u * .9, by); ctx.stroke(); // guide rails
    ctx.fillStyle = COL.body; ctx.fillRect(ax - u * 1.3, ay - u * 1.8, u * 2.6, u * 1.4); ctx.strokeStyle = COL.rim; ctx.strokeRect(ax - u * 1.3, ay - u * 1.8, u * 2.6, u * 1.4);
    bar(ctx, ax - u * 1.1, ay - u * 1.25, u * 2.2, u * .3, d.pos, '#9aa4ad');
    led(ctx, ax + u * 1.7, ay - u * 1.4, u * .22, d);
  },
  scaffold(ctx, d, s, u, px, py) {
    ctx.strokeStyle = 'rgba(140,220,170,.55)'; ctx.lineWidth = Math.max(1, u * .15);
    ctx.beginPath(); ctx.arc(px, py, rCells(d) * s + u * .6, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * d.pos); ctx.stroke();
    led(ctx, px, py, u * .25, d);
  },
};
DRAW.cooler = DRAW.heater;
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
// Integer cell-aligned machine sprites, independent of display resolution.
const PIXEL_DEVICE = {
  pump:['..###..','.H+++H.','#+++++#','#o+I+o#','#+++++#','.H+++H.','..###..'],
  valve:['...H...','...+...','.#####.','#++I++#','.#####.','...+...','...#...'],
  heater:['.#####.','#H+++H#','#o+o+o#','#o+o+o#','#++I++#','#H+++H#','.#####.'],
  cooler:['.#####.','#H+++H#','#o+o+o#','#o+o+o#','#++I++#','#H+++H#','.#####.'],
  lamp:['..###..','.H+++H.','#+++++#','#H+I+H#','.ooo...','.......','.......'],
  vent:['..ooo..','..###..','..H+H..','..#+#..','.##I##.','#+++++#','#######'],
  injector:['...H...','..#+#..','..#I#..','..#+#..','.#####.','#+++++#','#######'],
  shutter:['#######','#H+++H#','#o+o+o#','#o+I+o#','#o+o+o#','#H+++H#','#######'],
  condenser:['.#####.','#H+++H#','#o+o+o#','#o+o+o#','#++I++#','.##+##.','..###..'],
  sluice:['#.....#','#HHHHH#','#+++++#','#++I++#','#+++++#','#HHHHH#','#.....#'],
  scaffold:['#.....#','.#...#.','..#.#..','...I...','..#.#..','.#...#.','#.....#']
};
const pixelInk={'#':[19,29,36],H:[126,149,157],'+':[62,82,91],o:[33,49,60]};
const rgbHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
ENV.on('render',rgba=>{
  if(!envSceneArt||!devs.size)return;
  for(const d of devs.values()){
    const art=PIXEL_DEVICE[d.type];if(!art)continue;
    const x0=cxOf(d)-3,y0=cyOf(d)-3,indicator=rgbHex(ledColor(d));
    for(let y=0;y<art.length;y++)for(let x=0;x<art[y].length;x++){
      const a=art[y][x];if(a==='.'||!inb(x0+x,y0+y))continue;
      const i=ix(x0+x,y0+y);if(!allowed(d,i))continue;
      const rgb=a==='I'?indicator:a==='o'&&d.type==='heater'&&d.level>.02?[Math.round(75+110*Math.min(1,d.level)),65,39]:a==='o'&&d.type==='cooler'&&d.level>.02?[51,111,170]:pixelInk[a];
      if(!rgb)continue;const k=i*4;rgba[k]=rgb[0];rgba[k+1]=rgb[1];rgba[k+2]=rgb[2];envSceneArt[i]=22;
    }
  }
},3);
ENV.on('overlay', (ctx, scale) => {
  if (!devs.size) return;
  // Vector engineering annotations are explicit detailed diagnostics only.
  if(envSceneArt&&ENV.features.diagnostics<2)return;
  const u = Math.max(4, Math.min(12, scale * 1.9));
  ctx.save();
  for (const d of devs.values()) {
    const px = (cxOf(d) + .5) * scale, py = (cyOf(d) + .5) * scale;
    try { DRAW[d.type]?.(ctx, d, scale, u, px, py); } catch (e) { /* drawing must never break the frame */ }
    if (D.selected === d.id) { ctx.strokeStyle = '#e8e2d0'; ctx.setLineDash([u * .5, u * .5]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, Math.max(u * 2.4, rCells(d) * scale), 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  }
  ctx.restore();
});

// ---------- public API ----------
ENV.register('devices', {
  types, place, remove, clear, list: () => [...devs.values()], get: id => devs.get(id) || null, at, toggle, setRate,
  set(id, patch) { const d = devs.get(id); if (!d) return null; for (const k of ['x', 'y', 'r', 'intensity', 'angle', 'cone', 'cycle', 'schedule', 'label', 'maxPerTick']) if (k in patch) d[k] = patch[k]; if ('rate' in patch) setRate(id, patch.rate); if ('on' in patch) d.on = !!patch.on; return d; },
  describe, tick, stats: D.stats,
  get selected() { return D.selected; }, set selected(id) { D.selected = devs.has(id) ? id : null; },
});
