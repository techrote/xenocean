// ============================================================================
// ecology.js — A3 ECOLOGY POLICIES (issues #20 ENV-ENERGY, #22 §1 dry policy, #21 containment)
// Species profiles for every critter type and genome, scene/region admission, dry-policy enforcement on
// every autonomous water path, PlayerAPI containment, bounded energy coupling to fields, abiotic mode.
// Legacy guarantee: with no scene, no extra regions and abiotic off, every wrapper is a pass-through.
// ============================================================================
const eco = {};
const stats = eco.stats = {refusedWater: 0, refusedClip: 0, refusedAbiotic: 0, rainSuppressed: 0, trickleSuppressed: 0,
  spawnAdmitted: 0, spawnRefused: 0, dryCompiled: 0, dryEnergy: 0, paintRefused: 0, reasons: {}};
const refuse = why => { stats.spawnRefused++; stats.reasons[why] = (stats.reasons[why] || 0) + 1; return false; };

// ---------- policy cache (per region index, rebuilt whenever regions/features change) ----------
const dryReg = new Uint8Array(256), contReg = new Uint8Array(256);
let anyDry = false, anyCont = false, sceneDry = false, abiotic = false, guard = false;
let clipAnchor = -1, eventAnchor = -1, allowLiquid = 0, genomeList = null, genomeAllow = new Uint8Array(0);
const active = () => ENV.scene !== null || ENV.regions.length > 1 || ENV.features.abiotic;
function refresh() {
  dryReg.fill(0); contReg.fill(0); anyDry = anyCont = false;
  const R = ENV.regions;
  for (let k = 0; k < R.length && k < 256; k++) {
    const p = R[k].policy || {};
    if (p.dry || p.liquidAllowed === false) { dryReg[k] = 1; anyDry = true; }
    if (p.containment) { contReg[k] = 1; anyCont = true; }
  }
  sceneDry = !!(ENV.scene && (ENV.policy?.dry || R[0]?.policy?.dry));
  abiotic = !!ENV.features.abiotic;
  const sg = ENV.scene?.spawn?.genomes;
  genomeList = Array.isArray(sg) && sg.length ? sg.filter(g => Number.isInteger(g) && g >= 0 && g < genome.length) : null;
  if (genomeList && !genomeList.length) genomeList = null;
  genomeAllow = new Uint8Array(genome.length); if (genomeList) for (const g of genomeList) genomeAllow[g] = 1;
  refreshGuard();
  rebuildGenomeCache();
}
eco.refresh = refresh;
eco.isDry = i => !!dryReg[envRegion[i]];
eco.isContained = i => !!contReg[envRegion[i]];
eco.sceneDry = () => sceneDry;
// Keep the cache current when peers add or reset regions.
{
  const bd = ENV.defineRegion, br = ENV.resetRegions;
  ENV.defineRegion = d => { const r = bd(d); refresh(); ENV.syncWaterComposition(); return r; };
  ENV.resetRegions = () => { br(); refresh(); ENV.syncWaterComposition(); };
}

// ---------- species profiles (ENV-ENERGY) ----------
// energy: 'photo' | 'chem' | 'dry' | 'any'; aquatic: tolerates liquid; needsLiquid: swimmer/drifter that cannot live
// in a dry habitat; dry: dry-compatible; temp: [lo,hi] normalised window; substrate: 'granular' | 'rock' | 'surface' | null.
// All biology is speculative fantasy; profiles only matter when a scene, region policy or field exists.
const CRITTER_PROFILES = {
  mossmunch: {energy: 'photo', temp: [.25, .8]},
  bloomboing: {energy: 'photo', temp: [.3, .85]},
  driftjelly: {energy: 'chem', temp: [.05, .7]},
  scuttlebot: {energy: 'any', dry: true, temp: [0, 1], substrate: 'surface'},
  coilviper: {energy: 'any', temp: [.2, .8]},
  glitchgator: {energy: 'any', temp: [.1, .9]},
  pixelfry: {energy: 'photo', temp: [.35, .9]},
  seahorse: {energy: 'any', temp: [.15, .85]},
  starfish: {energy: 'any', needsLiquid: true, temp: [.1, .9], substrate: 'surface'},
  angelfish: {energy: 'any', temp: [.2, .9]},
  bugeyedgoldfish: {energy: 'any', temp: [.15, .85]},
  pufferfish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  clownloach: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  clownfish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  microcrab: {energy: 'any', needsLiquid: true, temp: [.1, .9], substrate: 'surface'},
  catfish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  ratfish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  mossballfish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  skunkclown: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  threebandanemonefish: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  guppy: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  nanoshark: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  decactopus: {energy: 'any', needsLiquid: true, temp: [.1, .9]},
  grubzilla: {energy: 'chem', dry: true, temp: [0, .9], substrate: 'granular'},
  lanternsnail: {energy: 'chem', temp: [.2, .9], substrate: 'surface'},
  voidwhale: {energy: 'photo', temp: [.1, .7]},
  sparkshrimp: {energy: 'chem', temp: [.3, .95]},
  crystalcrab: {energy: 'chem', dry: true, temp: [0, .8], substrate: 'rock'},
  quasarmole: {energy: 'dry', dry: true, temp: [0, .85], substrate: 'granular'},
  ionbadger: {energy: 'dry', dry: true, temp: [0, 1], substrate: 'granular'},
  orbitgrub: {energy: 'dry', dry: true, temp: [0, .8], substrate: 'granular'},
  vinevac: {energy: 'any', temp: [.1, .9]},
  thornmower: {energy: 'any', dry: true, temp: [0, 1], substrate: 'surface'},
};
const CLASSIC_GENOMES = [
  {energy: 'photo', temp: [.25, .8]}, {energy: 'photo', dry: true, temp: [.35, 1]}, {energy: 'photo', temp: [.3, .85]},
  {energy: 'chem', temp: [.05, .7]}, {energy: 'photo', temp: [.3, .9]}, {energy: 'chem', dry: true, temp: [0, .6]},
  {energy: 'chem', dry: true, temp: [.1, .8]}, {energy: 'photo', temp: [.3, .9]}, {energy: 'chem', temp: [.4, .95]},
  {energy: 'photo', temp: [0, .55]}, {energy: 'chem', dry: true, temp: [.3, 1]}, {energy: 'photo', dry: true, temp: [.3, 1]},
];
function genomeGuess(name) {
  const n = name.toLowerCase();
  const prof = {energy: 'photo', dry: false, temp: [.2, .85]};
  if (/seep|vent|lantern|firefly|beacon|spore/.test(n)) prof.energy = 'chem';
  if (/dust|reliquary|candelabra|chalice|pinwheel|ladder|briar|pennant/.test(n)) prof.dry = true;
  if (/tide|tidal|kelp|shoreline|seep|lily/.test(n)) { prof.dry = false; prof.aquatic = true; }
  if (/hilbert|gasket|reliquary/.test(n)) prof.temp = [0, .7];
  return prof;
}
function installProfiles() {
  for (const t of crTypes) {
    if (ENV.speciesProfiles.has(t.id)) continue;
    const base = CRITTER_PROFILES[t.id] || {energy: 'any'};
    const needsLiquid = t.kind === 'swimmer' || t.kind === 'drifter';
    ENV.setSpeciesProfile(t.id, {aquatic: true, needsLiquid, dry: false, substrate: t.kind === 'burrower' ? 'granular' : null,
      habitat: needsLiquid ? 'water' : t.kind === 'burrower' ? 'substrate' : 'surface', kind: t.kind, ...base});
  }
  genome.forEach((g, i) => {
    const key = 'genome:' + i; if (ENV.speciesProfiles.has(key)) return;
    ENV.setSpeciesProfile(key, {aquatic: true, dry: false, name: g.name, ...(i < CLASSIC_GENOMES.length ? CLASSIC_GENOMES[i] : genomeGuess(g.name))});
  });
}
installProfiles();
eco.profile = key => ENV.speciesProfiles.get(typeof key === 'number' ? 'genome:' + key : key) || null;
let genomeProf = [];
function rebuildGenomeCache() { genomeProf = genome.map((_, i) => ENV.speciesProfiles.get('genome:' + i) || {energy: 'any'}); }

// ---------- environment sampling (fields when present, gentle proxies otherwise) ----------
const fieldsApi = () => ENV.modules.fields;
const modifiers = [];   // {name, fn(x,y)->delta}: eras/devices add local offsets (e.g. thermal fronts)
eco.addModifier = (name, fn) => { const m = {name, fn}; modifiers.push(m); return () => { const k = modifiers.indexOf(m); if (k >= 0) modifiers.splice(k, 1); }; };
eco.sample = (name, x, y) => {
  const F = fieldsApi();
  let v;
  if (F?.active && F.has?.(name)) v = F.at(name, x, y);
  else if (name === 'light') v = clamp(1 - y / Math.max(1, H), 0, 1);           // proxy: brighter near the top
  else if (name === 'chem') v = clamp(y / Math.max(1, H) - .2, 0, 1);            // proxy: richer near the floor
  else if (name === 'resource') v = Math.max(eco.sample('chem', x, y), .6 * eco.sample('light', x, y));
  else v = .5;
  for (const m of modifiers) if (m.name === name) v += m.fn(x, y) || 0;
  return Number.isFinite(v) ? clamp(v, 0, 1) : .5;
};
eco.hasFields = () => {const F=fieldsApi();return !!F?.active&&['temp','light','chem'].some(k=>F.has?.(k));};
// 0 (starved) .. 1.25 (rich). 'any' species are unaffected (fantasy mode).
eco.energyFactor = (prof, x, y) => {
  if (!prof || prof.energy === 'any') return 1;
  const a = prof.energy === 'photo' ? eco.sample('light', x, y) : prof.energy === 'chem' ? eco.sample('chem', x, y) : eco.sample('resource', x, y);
  let f = clamp(.2 + 1.1 * a, 0, 1.25);
  const t = prof.temp; if (t) { const temp = eco.sample('temp', x, y); if (temp < t[0] || temp > t[1]) f *= .3; }
  return f;
};
eco.tolerates = (prof, x, y) => { const t = prof?.temp; if (!t) return true; const v = eco.sample('temp', x, y); return v >= t[0] - .05 && v <= t[1] + .05; };

// ---------- the single write gate: every core write path goes through set() ----------
// Refuses WATER in dry regions (rain, trickle, surprise, director, PlayerAPI), cross-compartment writes while a
// contained event/PlayerAPI call is running, and biological creation in abiotic mode. envProt is checked by core set().
const baseSet = set;
const PLANT_SET = crPlants;
function anchorFor() { return clipAnchor >= 0 ? clipAnchor : eventAnchor; }
eco.writeAllowed = (i, anchor = anchorFor()) => {
  if (envProt[i]) return false;
  if (anchor < 0 || !anyCont) return true;
  const r = envRegion[i];
  return r === anchor || (!contReg[r] && !contReg[anchor]);
};
set = function (x, y, t, g) {
  if (!guard && eventAnchor < 0) return baseSet(x, y, t, g);
  if (x >= 0 && x < W && y >= 0 && y < H) {
    const i = x + y * W, r = envRegion[i];
    if (t === WATER && dryReg[r] && !allowLiquid) { stats.refusedWater++; return; }
    if (abiotic && PLANT_SET.has(t) && (t === SEED || !PLANT_SET.has(world[i]))) { stats.refusedAbiotic++; return; }
    // Scene genome palette: autonomous seed writes (surprise, director, era reseeding) draw from scene.spawn.genomes.
    if (t === SEED && genomeList && !genomeAllow[g | 0]) { g = genomeList[rand(genomeList.length)]; stats.genomeRemapped = (stats.genomeRemapped || 0) + 1; }
    if (anyCont) {
      const a = anchorFor();
      if (a >= 0 && r !== a && (contReg[r] || contReg[a])) { stats.refusedClip++; return; }
      if (plantCur && t !== EMPTY) {   // programmed plants never grow across a contained wall
        const px = clamp(Math.round(plantCur.x + (plantCur.dx || 0)), 0, W - 1), py = clamp(Math.round(plantCur.y + (plantCur.dy || 0)), 0, H - 1);
        const pr0 = envRegion[px + py * W];
        if (pr0 !== r && (contReg[r] || contReg[pr0])) { stats.refusedClip++; return; }
      }
    }
  }
  return baseSet(x, y, t, g);
};
// Abiotic mode: seeds stay dormant (no compilation) instead of being consumed by a refused growth recipe.
{ const baseGrow = growPlant; growPlant = function (x, y, g) { if (abiotic) { stats.refusedAbiotic++; return; } return baseGrow(x, y, g); }; }
// Deliberate, provenance-recorded liquid writes (experimental wetting, fluids module adapters).
eco.withLiquid = (fn, cause = 'explicit') => { allowLiquid++; try { return fn(); } finally { allowLiquid--; ENV.account('policy-override', 1, cause); } };

// ---------- rain / trickle / evaporation (dry scenes) ----------
ENV.on('preStep', () => {
  if (!guard) return;
  if (sceneDry && rainTicks > 0) { rainTicks = 0; stats.rainSuppressed++; }
}, -50);
{
  const baseCoolant = coolantTick;
  coolantTick = function () {
    if (sceneDry) { coolantDrinkPending = 0; coolantStock = null; stats.trickleSuppressed++; return; }
    return baseCoolant();
  };
}
function wrapButton(id, fn) {
  const b = document.getElementById(id); if (!b) return;
  const base = b.onclick;
  b.onclick = e => fn(e) === false ? undefined : base?.call(b, e);
}
wrapButton('rain', () => { if (sceneDry) { toast('Dry scene: no coolant storms (water disabled by policy).'); stats.rainSuppressed++; return false; } });
// '#surprise' needs no wrapper: its WATER writes go through set() and are refused per cell in dry regions.

// ---------- paint filter (manual brush) ----------
{
  const prevPF = envPaintFilter;
  let lastToast = 0;
  envPaintFilter = (i, tool) => {
    if (prevPF && !prevPF(i, tool)) return false;
    if (!guard) return true;
    if (tool === 'water' && dryReg[envRegion[i]]) {
      stats.paintRefused++;
      const now = performance.now(); if (now - lastToast > 2000) { lastToast = now; toast('Dry region: liquid painting is disabled by policy.'); }
      return false;
    }
    if (abiotic && tool === 'seed') { stats.refusedAbiotic++; return false; }
    return true;
  };
}

// ---------- drinking -> dry energy hook ----------
// Dry-compatible actors in dry regions draw energy from resource/energy fields instead of drinking. C1 may replace
// eco.dryEnergy(c, i, dt) -> energy gain.
eco.dryEnergy = (c, i, dt) => dt * Math.max(0, P.crDrain) * 1.3 * eco.sample('resource', c.x, c.y);
{
  const baseDrink = crDrinkTick;
  crDrinkTick = function (dt) {
    if (!guard) return baseDrink(dt);
    if (!sceneDry) baseDrink(dt);
    if (!anyDry) return;
    for (const c of crActors) {
      if (c.dead || c.fade) continue;
      const x = Math.floor(c.x), y = Math.floor(c.y); if (!inb(x, y)) continue;
      const i = ix(x, y); if (!dryReg[envRegion[i]]) continue;
      const prof = ENV.speciesProfiles.get(c.s.id); if (!prof?.dry) continue;
      const gain = eco.dryEnergy(c, i, dt);
      if (Number.isFinite(gain) && gain > 0) { c.energy = Math.min(36, c.energy + gain); stats.dryEnergy += gain; }
    }
  };
}

// ---------- dry seed compilation (wetness-independent) ----------
// Seeds resting in dry regions compile from resource/energy availability instead of wetness. Amortised scan.
eco.dryCompile = i => {
  const prof = genomeProf[gene[i]];
  if (prof && !prof.dry) return false;   // wet-adapted genomes stay dormant (seed bank) in dry habitat
  const x = i % W, y = (i / W) | 0;
  let h = ENV.hashSeed(ENV.seed, ':dry-compile:', ENV.tick, ':', i);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 < .35 * eco.sample('resource', x, y);
};
let compileCursor = 0;
function dryCompileTick() {
  if (!anyDry || abiotic) return;
  const chunk = Math.ceil(N / 24), end = Math.min(N, compileCursor + chunk);
  for (let i = compileCursor; i < end; i++) {
    if (world[i] !== SEED || !dryReg[envRegion[i]]) continue;
    if (wet[i] > P.compileWet || sun[i] > 0 || age[i] <= P.compileAge || Math.abs(vx[i]) >= .13) continue;
    const x = i % W, y = (i / W) | 0;
    const below = y + 1 < H ? world[i + W] : ROCK;
    if (below === EMPTY || below === WATER) continue;
    if (eco.dryCompile(i)) { stats.dryCompiled++; growPlant(x, y, gene[i]); }
  }
  compileCursor = end >= N ? 0 : end;
}

// ---------- admission (crSpawn, PlayerAPI.critter) ----------
eco.interiorRecruit = true;
const baseWeight = new Map(crTypes.map(t => [t, t.spawnWeight]));
const GRANULAR = t => t === SOIL || t === SAND;
function substrateAt(i) {
  const t = world[i];
  if (GRANULAR(t)) return true;
  const s = envSub[i];
  return t === ROCK && s > 0 && (ENV.subHas(s, 'regolith') || ENV.subHas(s, 'granular'));
}
function regionCount(r) { let n = 0; for (const c of crActors) { if (c.dead || c.fade) continue; const x = Math.floor(c.x), y = Math.floor(c.y); if (inb(x, y) && envRegion[ix(x, y)] === r) n++; } return n; }
// Species-level admission at cell i (before placement).
eco.admitType = (t, i, why = null) => {
  if (abiotic) return why ? 'abiotic' : false;
  const prof = ENV.speciesProfiles.get(t.id) || {};
  const r = envRegion[i], reg = ENV.regions[r] || ENV.regions[0], pol = reg.policy || {};
  const no = w => why ? w : false;
  if (dryReg[r] && !prof.dry) return no('dry');
  if (pol.aquaticSpawn === false && prof.needsLiquid) return no('aquatic');
  if (pol.burrowSpawn === false && t.kind === 'burrower') return no('burrow');
  if (Array.isArray(pol.species) && !pol.species.includes(t.id)) return no('species');
  if (eco.hasFields() && fieldsApi()?.has?.('temp') && !eco.tolerates(prof, i % W, (i / W) | 0)) return no('temp');
  const cap = pol.crCap ?? reg.local?.crCap;
  if (Number.isFinite(cap) && regionCount(r) >= cap) return no('cap');
  return why ? null : true;
};
// Placement-level admission for an actor that was just constructed.
function admitActor(c) {
  const s = c.s, x = Math.floor(c.x), y = Math.floor(c.y);
  if (!inb(x, y)) return refuse('bounds');
  const why = eco.admitType(s, ix(x, y), true);
  if (why) return refuse(why);
  if (s.kind === 'burrower' && ENV.scene) {
    let sub = 0;
    for (const p of s.pixels) { const i = crPixelIndex(s, c.x, c.y, c.facing < 0, p); if (i >= 0 && substrateAt(i)) sub++; }
    const fy = y + s.bottom + 1; if (fy < H && substrateAt(ix(x, fy))) sub++;
    if (!sub) return refuse('substrate');
  }
  return true;
}
// Scene spawn weights + scene-wide habitat filter, applied only for the duration of one crSpawn call.
function sceneWeight(t, extra, cell = null) {
  let w = baseWeight.get(t) ?? t.spawnWeight;
  const sc = ENV.scene;
  if (sc) {
    const map = sc.spawn?.critters;
    if (map && typeof map === 'object') w = Object.prototype.hasOwnProperty.call(map, t.id) ? +map[t.id] || 0 : (+sc.spawn.others || 0);
    const prof = ENV.speciesProfiles.get(t.id) || {};
    const policy=cell==null?ENV.policy:ENV.policyAt(cell);
    if ((cell==null?sceneDry:!!dryReg[envRegion[cell]]) && !prof.dry) w = 0;
    if (policy?.aquaticSpawn === false && prof.needsLiquid) w = 0;
  }
  if (extra && !extra(t)) w = 0;
  return w;
}
function withWeights(extra, fn, cell = null) {
  // Dry adds species after this module is evaluated. Preserve their authored
  // zero legacy weight and support nested admission calls without leaks.
  const saved=crTypes.map(t=>[t,t.spawnWeight]);
  for(const [t,weight] of saved)if(!baseWeight.has(t))baseWeight.set(t,Number.isFinite(weight)?weight:0);
  try {for(const [t] of saved)t.spawnWeight=sceneWeight(t,extra,cell);return fn();}
  finally {for(const [t,weight] of saved)t.spawnWeight=weight;}
}
{
  const baseSpawn = crSpawn;
  crSpawn = function () {
    if (!active()) return baseSpawn();
    if (abiotic) { refuse('abiotic'); return; }
    const n0 = crActors.length;
    withWeights(null, baseSpawn);
    if (crActors.length > n0) {
      const c = crActors[crActors.length - 1];
      if (!admitActor(c)) crPrune((a,i)=>i<n0); else { stats.spawnAdmitted++; return; }
    }
    // Open habitats: prefer a lateral entry strip before interior recruitment.
    // The existing direct placement gate checks the full sprite, including temperature and habitat.
    if (ENV.scene && eco.interiorRecruit && !crSpawn.foodFilter) {
      const left=rand(2)===0, y=rand(H), x0=left?Math.round(W*.045):W-1-Math.round(W*.045);
      const tryAt=(x,y,edge)=>{
        if(!inb(x,y))return false;const i=ix(x,y);
        if(world[i]===ROCK||envProt[i])return false;
        const n=crActors.length;if(!PlayerAPI.critter(x,y)||crActors.length<=n)return false;
        const c=crActors[crActors.length-1];
        // Only a genuine screen-side open habitat permits a sliding entrance.
        // Enclosed chamber walls must not be crossed by a projected sprite.
        const entryLeft=x<W*.5,side=entryLeft?1:-1,margin=entryLeft?c.x-c.s.ox:W-1-(c.x+c.s.right);
        if(edge&&margin<=W*.08){
          const cy=Math.floor(c.y),cx=Math.floor(c.x),boundary=entryLeft?0:W-1;
          let clear=true;for(let j=boundary;entryLeft?j<=cx:j>=cx;j+=side){const at=ix(j,cy);if(envProt[at]||world[at]===ROCK){clear=false;break;}}
          if(clear&&c.s.pixels.every(p=>{const at=crPixelIndex(c.s,c.x,c.y,side<0,p);return at>=0&&!envProt[at]&&(crOpen(world[at])||c.s.kind==='burrower'&&(world[at]===SOIL||world[at]===SAND));})){c.arrival="edge";c.arrivalSide=side;c.arrivalDuration=1.25;c.arrivalDistance=entryLeft?Math.floor(c.x)+c.s.right+2:W-Math.floor(c.x)+c.s.ox+1;c.heading=c.wander=entryLeft?0:Math.PI;c.facing=side;}
          stats.edgeRecruit=(stats.edgeRecruit||0)+1;
        }else stats.interior=(stats.interior||0)+1;
        return true;
      };
      if(tryAt(x0,y,true))return;
      if(tryAt(W-1-x0,rand(H),true))return;
      // The local fallback is still necessary in sealed labs and dry caves.
      tryAt(rand(W),rand(H),false);
    }
  };
  crSpawn.foodFilter = null;
}
{
  const baseCritter = PlayerAPI.critter;
  PlayerAPI.critter = function (x, y, id) {
    if (!active()) return baseCritter.call(this, x, y, id);
    if (abiotic) return refuse('abiotic');
    const xi = clamp(Math.round(+x || 0), 0, W - 1), yi = clamp(Math.round(+y || 0), 0, H - 1), i = ix(xi, yi);
    if (id != null) { const t = crTypes.find(t => t.id === id); if (t) { const why = eco.admitType(t, i, true); if (why) return refuse(why); } }
    const n0 = crActors.length;
    const ok = id != null ? baseCritter.call(this, x, y, id) : withWeights(t => eco.admitType(t, i), () => baseCritter.call(this, x, y, id), i);
    if (crActors.length > n0 && !admitActor(crActors[crActors.length - 1])) { crPrune((a,i)=>i<n0); return false; }
    if (ok) stats.spawnAdmitted++;
    return ok;
  };
}

// ---------- containment of PlayerAPI writes ----------
// A write is allowed at cell j iff region(j) == anchor, or neither region is contained. The anchor is the region of
// the running director event's centre (ev.x, ev.y) or, for a direct call, the call centre.
const regionAtXY = (x, y) => envRegion[ix(clamp(Math.round(+x || 0), 0, W - 1), clamp(Math.round(+y || 0), 0, H - 1))];
eco.regionAtXY = regionAtXY;
function snapshot(x, y, r, anchor, arrays) {
  const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(W - 1, Math.ceil(x + r + 1));
  const y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(H - 1, Math.ceil(y + r + 1));
  const idx = [], vals = arrays.map(() => []);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const i = xx + yy * W;
    if (eco.writeAllowed(i, anchor)) continue;
    idx.push(i); arrays.forEach((a, k) => vals[k].push(a[i]));
  }
  return () => { for (let n = 0; n < idx.length; n++) arrays.forEach((a, k) => { a[idx[n]] = vals[k][n]; }); };
}
const CLIP = {
  water: {xy: a => a, r: a => +a[2] || 0, raw: null},
  soil: {xy: a => a, r: a => +a[2] || 0, raw: null},
  erase: {xy: a => a, r: a => +a[2] || 0, raw: null},
  seed: {xy: a => a, r: () => 0, raw: null, bio: true},
  plant: {xy: a => a, r: () => 8, raw: null, bio: true},
  sun: {xy: a => a, r: a => +a[2] || 0, raw: () => [sun, wet]},
  vortex: {xy: a => a, r: a => +a[2] || 0, raw: () => [vx, vy]},
  blow: {xy: a => a, r: () => Math.max(1, Math.round(P.windRadius + P.brush * 3)), raw: () => [vx, vy]},
};
for (const [name, spec] of Object.entries(CLIP)) {
  const base = PlayerAPI[name]; if (typeof base !== 'function') continue;
  PlayerAPI[name] = function (...a) {
    if (!active()) return base.apply(this, a);
    if (name === 'water' && sceneDry && (eventAnchor >= 0 ? dryReg[eventAnchor] : dryReg[regionAtXY(a[0],a[1])])) { stats.refusedWater++; return; }
    if (spec.bio && abiotic) { stats.refusedAbiotic++; return; }
    if (!anyCont) return base.apply(this, a);
    const [x, y] = spec.xy(a);
    const anchor = eventAnchor >= 0 ? eventAnchor : regionAtXY(x, y);
    const prev = clipAnchor; clipAnchor = anchor; guard = true;
    const restore = spec.raw ? snapshot(+x || 0, +y || 0, Math.min(Math.hypot(W, H), spec.r(a)), anchor, spec.raw()) : null;
    try { return base.apply(this, a); } finally { restore?.(); clipAnchor = prev; refreshGuard(); }
  };
}
function refreshGuard() { guard = anyDry || anyCont || abiotic || clipAnchor >= 0 || !!genomeList; }
// Director events: bind the anchor for the whole start/tick/end call so every write inside is contained.
for (const d of (globalThis.SHOWCASE_EVENTS || [])) for (const k of ['start', 'tick', 'end']) {
  const f = d[k]; if (typeof f !== 'function') continue;
  d[k] = function (ev, api, ...rest) {
    if (!anyCont || !ev) return f.call(this, ev, api, ...rest);
    const prev = eventAnchor;
    if (ev.ecoAnchor == null) ev.ecoAnchor = regionAtXY(ev.x, ev.y);
    eventAnchor = ev.ecoAnchor;
    try { return f.call(this, ev, api, ...rest); } finally { eventAnchor = prev; }
  };
}
eco.withAnchor = (regionIndex, fn) => { const prev = clipAnchor; clipAnchor = regionIndex; guard = true; try { return fn(); } finally { clipAnchor = prev; refreshGuard(); } };

// ---------- energy coupling (only with a scene and fields) ----------
let growCursor = 0;
function energyTick(dt) {
  if (!ENV.scene || !eco.hasFields()) return;
  // Cell growth: amortised pass over 1/16 of the grid per tick; shift age so growth gates open slower/faster.
  const chunk = Math.ceil(N / 16), end = Math.min(N, growCursor + chunk);
  for (let i = growCursor; i < end; i++) {
    const t = world[i];
    if (t === SEED || t === ROCK || !PLANT_SET.has(t)) continue;
    const prof = genomeProf[gene[i]]; if (!prof || prof.energy === 'any') continue;
    const f = eco.energyFactor(prof, i % W, (i / W) | 0);
    if (f < 1) age[i] = Math.max(0, age[i] - Math.round((1 - f) * 16));
    else if (f > 1) age[i] = Math.min(65535, age[i] + Math.round((f - 1) * 16));
  }
  growCursor = end >= N ? 0 : end;
  // Programmed plants: scale the per-instance accumulator (sampled at the root every 30 ticks).
  for (const p of plantInst) {
    if (p.ecoF == null || ENV.tick % 30 === 0) p.ecoF = eco.energyFactor(genomeProf[p.g], p.x, p.y);
    p.acc += P.growthMul * (p.ecoF - 1);
    if (p.acc < -p.every) p.acc = -p.every;
  }
  // Critters: bounded energy bonus/penalty by local availability.
  for (const c of crActors) {
    if (c.dead || c.fade) continue;
    const prof = ENV.speciesProfiles.get(c.s.id); if (!prof || prof.energy === 'any' || prof.energy === 'dry') continue;
    const f = eco.energyFactor(prof, c.x, c.y);
    c.energy = clamp(c.energy + dt * Math.max(0, P.crDrain) * .5 * (f - 1), 0, 36);
  }
}

// ---------- lifecycle ----------
ENV.on('postStep', dt => {
  if (ENV.tick % 30 === 0) refresh();
  if (!active()) return;
  dryCompileTick();
  energyTick(dt);
}, 10);
// Scan phase is simulation state: a same-seed scene must not inherit the
// departing world's amortized ecology cursor even when grid size is unchanged.
const resetEcologyCursors=()=>{growCursor=compileCursor=0;};
ENV.on('sceneBuild', () => { resetEcologyCursors(); installProfiles(); refresh(); }, 100);
ENV.on('sceneLoaded', () => { installProfiles(); refresh(); });
ENV.on('sceneUnload', () => { resetEcologyCursors(); clipAnchor = eventAnchor = -1; refresh(); });
ENV.on('reset', () => { resetEcologyCursors(); refresh(); });
ENV.on('featureChange', refresh);
ENV.on('alloc', resetEcologyCursors);
// Reconciled ENV-HOOK(ecology) contract. No additional cost beyond the guard
// in legacy mode. Movement boundaries apply to loose material and actors;
// a scene's admission cap/temperature is not re-applied on every move.
const habitatAllowed=(species,i)=>{
  if(i<0||i>=N)return false;
  const r=envRegion[i],prof=ENV.speciesProfiles.get(species.id)||{},pol=ENV.policyAt(i);
  return !(dryReg[r]&&!prof.dry)&&!(pol.aquaticSpawn===false&&prof.needsLiquid)&&
    !(pol.burrowSpawn===false&&species.kind==='burrower')&&(!Array.isArray(pol.species)||pol.species.includes(species.id));
};
envEco={
  writeAllowed:i=>!guard||eco.writeAllowed(i),
  canDrink:(c,i)=>{
    if(!guard)return true;
    const a=ix(Math.floor(c.x),Math.floor(c.y)),r=envRegion[a],q=envRegion[i];
    return !dryReg[r]&&!dryReg[q]&&(r===q||(!contReg[r]&&!contReg[q]));
  },
  canMove:(a,b)=>{
    if(!guard)return true;
    const r=envRegion[a],q=envRegion[b];
    if(r!==q&&(contReg[r]||contReg[q]))return false;
    return !(world[a]===WATER&&dryReg[q])&&!(world[b]===WATER&&dryReg[r]);
  },
  // Routine sensing shares real region ownership and nutrient fields.
  reefVisit:(c,x,y)=>{
    const i=ix(x,y);if(!guard)return !envProt[i];
    const from=ix(Math.floor(c.x),Math.floor(c.y)),r=envRegion[from];
    return eco.writeAllowed(i,r)&&habitatAllowed(c.s,i);
  },
  reefNutrient:(x,y)=>{
    const f=fieldsApi();
    return f?.active&&f.has?.('nutrient')?clamp(f.at('nutrient',x,y)||0,0,1):0;
  },
  birth:(species,x,y,facing=1)=>{
    if(!active())return true;
    const bx=Math.floor(x),by=Math.floor(y);
    if(!inb(bx,by)||!eco.admitType(species,ix(bx,by)))return false;
    if(!species.reefCritter&&!species.livingCritter)return true;
    const anchor=envRegion[ix(bx,by)];
    return species.pixels.every(p=>{
      const i=crPixelIndex(species,x,y,facing<0,p);
      return i>=0&&eco.writeAllowed(i,anchor)&&habitatAllowed(species,i);
    });
  }
};
{
  const baseMove=crMove;
  crMove=function(c){
    if(!guard||(!anyDry&&!anyCont))return baseMove(c);
    const x=c.x,y=c.y,from=ix(Math.floor(x),Math.floor(y)),r=envRegion[from];
    baseMove(c);
    const tx=Math.floor(c.x),ty=Math.floor(c.y);
    const to=inb(tx,ty)?ix(tx,ty):-1,q=envRegion[to];
    if(!habitatAllowed(c.s,to)||(r!==q&&(contReg[r]||contReg[q]))){
      c.x=x;c.y=y;c.vx=0;c.vy=0;c.speed=0;
      c.heading=(c.heading+Math.PI)%(2*Math.PI);c.wander=c.heading;
      c.goalX=x;c.goalY=y;
      if(c.s.reefRoutine){c.reefUntil=c.age;c.avoid=Math.max(c.avoid,12);}
    }
  };
}
eco.active = active;
eco.paintAllowed = (i, tool) => !envProt[i] && (!envPaintFilter || envPaintFilter(i, tool));   // diagnostics/tests
eco.policyAt = i => ENV.policyAt(i);
refresh();
ENV.register('ecology', eco);
