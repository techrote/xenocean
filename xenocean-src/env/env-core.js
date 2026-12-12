// ============================================================================
// ENV CORE — shared environmental foundation for Xenocean worlds (issues #19-#22).
// Inlined bare (not wrapped) so `ENV` is visible to every later module. Every other
// module is wrapped in its own strict IIFE by build.mjs and talks through ENV.
// Contract documentation: xenocean-src/ARCHITECTURE.md. Keep this file small and stable;
// specialist systems live in their own modules and register themselves here.
// ============================================================================
const ENV = (() => {
  const listeners = new Map();
  const E = {
    version: 1,
    modules: {},                 // name -> public API object registered by each module
    simTime: 0,                  // simulated seconds since scene load (advances only when stepping)
    tick: 0,                     // simulation ticks since scene load
    scene: null,                 // active scene definition (null = legacy generic tank)
    seed: 0,                     // active scene seed
    // REALISM / FLASHY / MECHA are complementary layers, independently toggleable.
    features: {realism: true, flashy: true, mecha: true, disco: false, reducedFlash: true, abiotic: false, diagnostics: 0},
    policy: {},                  // active scene-wide policy (see defaultPolicy)
    regions: [],                 // region descriptors; index = value stored in envRegion
    perf: {stepMs: 0, envMs: 0, renderMs: 0, samples: 0, budgetMs: 4},
  };

  // ---------- event bus ----------
  // Events: alloc, sceneBuild(ctx), sceneLoaded(scene), sceneUnload(scene), preStep(dt), postStep(dt),
  //         render(data,census), overlay(ctx2d,scale), fit, ui(hosts), featureChange(features), reset
  E.on = (evt, fn, order = 0) => {
    const list = listeners.get(evt) || [];
    list.push({fn, order}); list.sort((a, b) => a.order - b.order); listeners.set(evt, list);
    return () => { const l = listeners.get(evt); if (l) listeners.set(evt, l.filter(x => x.fn !== fn)); };
  };
  E.emit = (evt, ...args) => {
    const list = listeners.get(evt); if (!list) return;
    for (const {fn} of list) {
      try { fn(...args); } catch (e) { if (!E._warned?.has(fn)) { (E._warned ??= new Set()).add(fn); console.error('ENV ' + evt + ' handler failed', e); } }
    }
  };
  // Explicit debug-only profiling, not used in normal steps or acceptance timings.
  // Run a separate batch so instrumentation does not contaminate the measured gate.
  E.profileSteps = (count=240) => {
    const n=Math.min(1200,Math.max(1,Math.floor(count)||240)), base=E.emit;
    const rows=new Map();
    const oldPlantTick=plantTick,oldCritterTick=crTick;
    const native=(name,fn)=>function(...args){
      let row=rows.get(name);if(!row){row={hook:name,order:null,totalMs:0,calls:0};rows.set(name,row);}
      const started=performance.now();try{return fn(...args);}finally{row.totalMs+=performance.now()-started;row.calls++;}
    };
    plantTick=native('native:plantTick',oldPlantTick);crTick=native('native:crTick',oldCritterTick);
    E.emit=(evt,...args)=>{
      if(evt!=='preStep'&&evt!=='postStep')return base(evt,...args);
      const list=listeners.get(evt)||[];
      for(let i=0;i<list.length;i++){
        const {fn,order}=list[i],key=evt+':'+i+':'+(fn.name||'anonymous');
        let row=rows.get(key);
        if(!row){row={hook:key,order,totalMs:0,calls:0};rows.set(key,row);}
        const t=performance.now();
        try { fn(...args); } catch(e) { if(!E._warned?.has(fn)){(E._warned??=new Set()).add(fn);console.error('ENV '+evt+' handler failed',e);} }
        finally{row.totalMs+=performance.now()-t;row.calls++;}
      }
    };
    const started=performance.now();
    try{for(let i=0;i<n;i++)step();}
    finally{E.emit=base;plantTick=oldPlantTick;crTick=oldCritterTick;}
    const totalMs=performance.now()-started,attributed=[...rows.values()].reduce((s,row)=>s+row.totalMs,0);
    rows.set('native:remaining',{hook:'native:material-and-bookkeeping-estimate',order:null,totalMs:Math.max(0,totalMs-attributed),calls:n});
    return [...rows.values()].map(row=>({...row,msPerTick:row.totalMs/n})).sort((a,b)=>b.totalMs-a.totalMs);
  };
  // Transactional lifecycle callers need failures to propagate, unlike frame hooks.
  E.emitStrict = (evt, ...args) => { for (const {fn} of [...(listeners.get(evt) || [])]) fn(...args); };
  E.register = (name, api) => { E.modules[name] = api; return api; };

  // ---------- seeded randomness ----------
  E.hashSeed = (...parts) => {
    let h = 2166136261 >>> 0;
    for (const p of parts) { const s = String(p); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } }
    return h >>> 0;
  };
  E.rng = seed => {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r = {
      next, float: next,
      range: (lo, hi) => lo + (hi - lo) * next(),
      int: n => Math.floor(next() * n),
      chance: p => next() < p,
      pick: list => list[Math.floor(next() * list.length)],
      // smooth 1D value noise, period-free, deterministic for this rng's seed
      noise1: (() => { const base = Math.floor(next() * 1e9); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); const h = k => (E.hashSeed(base, k) % 10000) / 10000; return h(i) * (1 - u) + h(i + 1) * u; }; })(),
      noise2: (() => { const base = Math.floor(next() * 1e9); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const h = (a, b) => (E.hashSeed(base, a, b) % 10000) / 10000; const top = h(i, j) * (1 - u) + h(i + 1, j) * u, bot = h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u; return top * (1 - v) + bot * v; }; })(),
    };
    return r;
  };

  // ---------- substances ----------
  // A substance is a visual/physical variant layered on a legacy material type (envSub layer).
  // 0 = none (legacy look). Physics modules read envSub to vary behaviour (ice melts, dust is loose...).
  E.SUB = {NONE: 0};
  E.substances = [{id: 0, key: 'none', name: 'legacy', type: -1, rgb: null, mix: 0}];
  E.defineSubstance = (key, desc) => {
    if (E.SUB[key.toUpperCase()] != null) return E.SUB[key.toUpperCase()];
    const id = E.substances.length; if (id > 255) throw new Error('substance table full');
    E.substances.push({id, key, name: desc.name || key, type: desc.type, rgb: desc.rgb || null, mix: desc.mix ?? .85,
      grain: desc.grain ?? .12, emissive: desc.emissive || 0, tags: new Set(desc.tags || []), ...desc});
    E.SUB[key.toUpperCase()] = id; return id;
  };
  E.subHas = (id, tag) => !!(E.substances[id]?.tags?.has?.(tag) ?? E.substances[id]?.tags?.includes?.(tag));
  // Shared baseline substances (modules may add more).
  const S = (k, d) => E.defineSubstance(k, d);
  S('ice', {name: 'water ice', type: ROCK, rgb: [168, 214, 232], tags: ['ice', 'solid', 'meltable'], grain: .08});
  S('brine_ice', {name: 'brine ice', type: ROCK, rgb: [120, 170, 205], tags: ['ice', 'solid', 'meltable']});
  S('hp_ice', {name: 'high-pressure ice analogue', type: ROCK, rgb: [96, 132, 170], tags: ['ice', 'solid']});
  S('basalt', {name: 'basalt', type: ROCK, rgb: [58, 58, 66], tags: ['rock', 'solid']});
  S('bedrock', {name: 'protected bedrock', type: ROCK, rgb: [40, 40, 46], tags: ['rock', 'solid', 'bedrock']});
  S('mineral', {name: 'mineral chimney', type: ROCK, rgb: [176, 112, 72], tags: ['rock', 'solid', 'mineral'], emissive: .15});
  S('sediment', {name: 'sediment', type: SOIL, rgb: [92, 80, 70], tags: ['granular']});
  S('organic_sand', {name: 'organic dune sand', type: SAND, rgb: [150, 104, 58], tags: ['granular']});
  S('dust', {name: 'loose regolith dust', type: SAND, rgb: [150, 150, 156], tags: ['granular', 'dry', 'regolith']});
  S('regolith', {name: 'granular regolith', type: SOIL, rgb: [112, 112, 120], tags: ['granular', 'dry', 'regolith']});
  S('compact', {name: 'compacted regolith', type: SOIL, rgb: [86, 86, 94], tags: ['granular', 'dry', 'regolith', 'compact']});
  S('metal', {name: 'facility hull', type: ROCK, rgb: [70, 76, 86], tags: ['solid', 'structure'], grain: .03});
  S('glass', {name: 'specimen glazing', type: ROCK, rgb: [150, 196, 210], tags: ['solid', 'structure', 'glass'], grain: 0, mix: .6});
  S('pipe', {name: 'utility conduit', type: ROCK, rgb: [120, 108, 88], tags: ['solid', 'structure', 'pipe'], grain: .02});
  S('brine', {name: 'brine', type: WATER, rgb: [38, 92, 128], tags: ['liquid'], mix: .55});
  S('hydrocarbon', {name: 'methane/ethane analogue', type: WATER, rgb: [70, 52, 34], tags: ['liquid', 'cryogenic'], mix: .7});
  S('supercritical', {name: 'mixed supercritical fluid', type: WATER, rgb: [60, 86, 120], tags: ['liquid', 'continuum'], mix: .5});

  // ---------- regions ----------
  // Region descriptor: {id, name, kind, bbox:[x0,y0,x1,y1] normalised, policy:{...}, local:{...}, protected:bool}
  // envRegion[i] holds the region index (0 = 'world'). Up to 255 regions.
  E.defaultPolicy = () => ({
    dry: false,            // no autonomous liquid writes (rain, trickle, surprise, director water, drinking)
    liquidAllowed: true,   // painted/evented WATER admitted
    containment: false,    // generic events may not cross region boundary
    aquaticSpawn: true,    // swimmers/drifters may spawn here
    burrowSpawn: true,
    energy: 'any',         // 'photo' | 'chem' | 'dry' | 'any'
  });
  E.resetRegions = () => {
    E.regions = [{id: 'world', name: 'World', kind: 'world', bbox: [0, 0, 1, 1], policy: {...E.defaultPolicy(), ...E.policy}, local: {}, cells: 0}];
  };
  E.defineRegion = desc => {
    const idx = E.regions.length; if (idx > 255) throw new Error('too many regions');
    E.regions.push({kind: 'zone', bbox: [0, 0, 1, 1], local: {}, cells: 0, ...desc, policy: {...E.defaultPolicy(), ...E.policy, ...(desc.policy || {})}});
    return idx;
  };
  E.regionById = id => E.regions.findIndex(r => r.id === id);
  E.regionAt = i => E.regions[envRegion[i]] || E.regions[0];
  E.policyAt = i => (E.regions[envRegion[i]] || E.regions[0]).policy;
  E.recountRegions = () => { for (const r of E.regions) r.cells = 0; for (let i = 0; i < N; i++) { const r = E.regions[envRegion[i]]; if (r) r.cells++; } };

  // ---------- mass / energy ledger ----------
  // Every module that creates or destroys matter records it here: E.account('water', -3, 'evaporation').
  E.ledger = new Map();
  E.account = (resource, delta, cause = 'unspecified') => {
    let l = E.ledger.get(resource); if (!l) E.ledger.set(resource, l = {total: 0, byCause: {}});
    l.total += delta; l.byCause[cause] = (l.byCause[cause] || 0) + delta;
  };

  // ---------- species compatibility ----------
  // Profiles keyed by critter id or 'genome:<index>'. Ecology module fills these in and enforces them.
  E.speciesProfiles = new Map();
  E.setSpeciesProfile = (key, prof) => E.speciesProfiles.set(key, {energy: 'any', aquatic: true, dry: false, temp: [0, 1], ...prof});

  // ---------- core wiring ----------
  // WaterField is full-screen: fail closed for mixed/dry or non-water scenes.
  // Canvas optics remains available and retains per-region rendering. No P mutation.
  E.syncWaterComposition = () => {
    const scene=E.scene;
    envWaterAllowed=(!scene||!scene.fluid||scene.fluid==='water'||scene.fluid==='brine')&&
      !E.regions.some(r=>r.policy?.dry||r.policy?.liquidAllowed===false)&&!E.policy?.dry&&E.policy?.liquidAllowed!==false;
  };
  for (const event of ['sceneBuild','sceneLoaded','reset','featureChange','alloc']) E.on(event,E.syncWaterComposition,1000);
  envAllocHook = () => E.emit('alloc');
  envRenderHook = (d, census) => { const t0 = performance.now(); E.emit('render', d, census); E.perf.renderMs += .1 * (performance.now() - t0 - E.perf.renderMs); E.drawOverlay(); };
  envFitHook = () => { E.fitOverlay(); E.emit('fit'); };
  // Material tint, device art, aquatic art, critters, optics, regional medium.
  E.on('render',()=>{if(envSceneArt)crDraw();},5);
  E.on('sceneUnload',()=>{resetPointerTools();Player.resetScene?.();},-100);
  E.on('alloc',resetPointerTools,-100);

  // step(): pre/post environment hooks with measured cost.
  const baseStep = step;
  step = function () {
    if (paused || E.recoveryRequired) return;
    const t0 = performance.now(), dt = 1 / Math.max(1, P.simHz);
    E.simTime += dt; E.tick++;
    E.emit('preStep', dt);
    const t1 = performance.now();
    baseStep();
    const t2 = performance.now();
    E.emit('postStep', dt);
    const t3 = performance.now();
    E.perf.stepMs += .05 * (t3 - t0 - E.perf.stepMs);
    E.perf.envMs += .05 * ((t1 - t0) + (t3 - t2) - E.perf.envMs);
    E.perf.samples++;
  };

  // setup(): the generic reboot replays the active scene; with no scene it is the legacy tank.
  const baseSetup = setup;
  E.legacySetup = () => {
    E.emit('sceneUnload', E.scene);
    E.recoveryRequired = false; E.scene = null; E.seed=0; E.policy = {}; envSubDef.fill(0); envSub.fill(0); envProt.fill(0); envRegion.fill(0);
    E.resetRegions(); E.ledger.clear(); E.simTime = 0; E.tick = 0; envNoCurrent.fill(0); E.syncWaterComposition();
    baseSetup();
    E.emit('reset');
  };
  setup = function () {
    // Synthetic harness worlds have no catalogue recipe to rebuild.
    // Exit them through the full unload/reset lifecycle, while authored scenes replay.
    if (E.scene && !E.scene.dev && E.modules.scenes) return E.modules.scenes.rebuild();
    return E.legacySetup();
  };

  // ---------- overlay canvas (vector/diagnostic layer above the pixel canvas) ----------
  const ov = document.getElementById('envOverlay');
  const ovx = ov ? ov.getContext('2d') : null;
  E.overlay = {canvas: ov, ctx: ovx, scale: 1, dirty: true};
  E.fitOverlay = () => {
    if (!ov) return;
    const w = parseFloat(cvs.style.width) || cvs.width, h = parseFloat(cvs.style.height) || cvs.height, dpr = window.devicePixelRatio || 1;
    ov.style.width = w + 'px'; ov.style.height = h + 'px';
    ov.width = Math.max(1, Math.round(w * dpr)); ov.height = Math.max(1, Math.round(h * dpr));
    E.overlay.scale = ov.width / Math.max(1, W);
  };
  E.drawOverlay = () => {
    if (!ovx) return;
    ovx.setTransform(1, 0, 0, 1, 0, 0); ovx.clearRect(0, 0, ov.width, ov.height);
    E.emit('overlay', ovx, E.overlay.scale);
  };
  const css = document.createElement('style');
  css.textContent = '#envOverlay{position:absolute;align-self:center;pointer-events:none;image-rendering:auto;z-index:5}';
  document.head.appendChild(css);

  // ---------- feature toggles ----------
  E.setFeature = (k, v) => { if (!(k in E.features)) return; E.features[k] = v; E.emit('featureChange', E.features); };

  // ---------- diagnostics for tests (Playwright reads globalThis.XO) ----------
  E.diag = () => ({
    scene: E.scene?.id || null, seed: E.seed, W, H, tick: E.tick, simTime: +E.simTime.toFixed(2),
    actors: crActors.filter(c => !c.dead).length, regions: E.regions.map(r => ({id: r.id, cells: r.cells})),
    ledger: Object.fromEntries([...E.ledger].map(([k, v]) => [k, +v.total.toFixed(3)])),
    perf: {stepMs: +E.perf.stepMs.toFixed(3), envMs: +E.perf.envMs.toFixed(3), renderMs: +E.perf.renderMs.toFixed(3)},
    modules: Object.keys(E.modules),
  });
  E.census = () => { const c = new Uint32Array(21); for (let i = 0; i < N; i++) c[world[i]]++; return Array.from(c); };
  E.hashWorld = () => { let h = 2166136261 >>> 0; for (let i = 0; i < N; i++) { h ^= world[i] | (envSub[i] << 8); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };

  E.resetRegions();
  return E;
})();
// Test/debug handle. Read-mostly; tests may call step()/render() to drive deterministic ticks.
globalThis.XO = {
  ENV, P, DEF, PARAMS, LOOKS, genome, crTypes, crActors, crEraRows,
  product:globalThis.XO_PRODUCT||null,
  get W() { return W; }, get H() { return H; }, get N() { return N; },
  get world() { return world; }, get envSub() { return envSub; }, get envProt() { return envProt; }, get envRegion() { return envRegion; },
  get wet() { return wet; }, get sun() { return sun; }, get gene() { return gene; },
  get vx() { return vx; }, get vy() { return vy; }, get age() { return age; },
  get sceneArt() { return envSceneArt; }, // render-only debug IDs, null in legacy mode
  get paused() { return paused; }, set paused(v) { paused = !!v; },
  get frame() { return frame; }, get rainTicks() { return rainTicks; },
  step: () => step(), render: () => render(), setup: () => setup(), applyValues: o => applyValues(o), setParam: (k, v) => setParam(k, v),
  T: {EMPTY, SOIL, SAND, WATER, SEED, STEM, FROND, BLOOM, ROCK, VINE, GLOW, FUNGUS, CACTUS, REED, CRYSTAL, PETAL, POD, CORAL, TENDRIL, LILY, THORN},
};
