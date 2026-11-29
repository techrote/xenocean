# Reconciled source architecture — candidate for #17

Canonical mainline baseline: 3f3f004fae46531e0566cec6fd6111bcaf650e57. `xenocean.html` is the preserved playable v2; `xenocean-src/core.html` is the evolving v3 core derived from that exact recovered v2, not the obsolete environment core. Edit the v3 core and owned modules, then run `node xenocean-src/build.mjs` to produce `xenocean-v3.html`. The historical source path and v2 must not be overwritten. All 14 legacy biome recipes remain settings-only. The SCENES menu performs explicit scene replacement.

WaterField is a full-screen cosmetic effect and has no physical fluid state. It is suppressed (without mutating settings) for mixed/dry/non-water scenes; Canvas scene optics and instrumentation remain available. Pure aqueous scenes use core pixels → scene optics → PBR if enabled → WaterField if enabled → diagnostics. Canvas caustics are fallback when WaterField is hidden/unavailable. Per-region WaterField masking is deferred; don't portray dry chambers as aquatic. Core protection and actor retirement hooks are reconciled with the recovery corrections. Scene undo restores the core checkpoint but deliberately pauses specialist scenes whose specialist state cannot be restored; rebuild is required.

This is a candidate, not evidence of qualification; inherited tests and original notes remain below. The earlier v2-specific instruction is historical; the new source/build authority above supersedes it.

---

# Xenocean Worlds — environment architecture (issues #19–#22)

`xenocean-v2.html` and `xenocean.html` are **never edited**. The worlds build is generated:

```
xenocean-src/core.html        v2 copy + a few marked ENV-HOOK lines (director-owned)
xenocean-src/env/*.js         environment modules (one owner each, see table)
xenocean-src/env/manifest.json inline order
xenocean-src/build.mjs        node xenocean-src/build.mjs  ->  xenocean-v3.html (standalone, single file)
xenocean-src/tests/*.mjs      Playwright tests (playwright resolved from C:/temp/xo-tools or $XO_PLAYWRIGHT)
```

The v2 script is one big IIFE. `build.mjs` inlines modules inside it at `/*@@ENV_MODULES@@*/` (just before boot:
`allocate(); buildPalette(); setup(); requestAnimationFrame(loop)`). Each module (except `env-core.js`) is wrapped in
`(function(){'use strict'; ... })()`, so it can **read every core binding** (`W,H,N,world,age,wet,sun,gene,vx,vy,P,DEF,
crActors,crTypes,genome,set,put,swap,ix,inb,rand,clamp,...`) and **rebind core function declarations**
(`step, setup, crSpawn, crExcavate, crDrinkTick, crTouch, crMove, crTick, coolantTick, growPlant, plantTick, paint,
burnTick, render`…) by assignment. Always chain: `const base = crSpawn; crSpawn = function(...a){ ...; return base(...a); };`.
`const` bindings (e.g. `gravAt`, `PlayerAPI`) cannot be rebound, but `PlayerAPI` methods are mutable properties.

Debug handle for tests: `globalThis.XO` (see end of env-core.js) and `XO.ENV`.

## Core hooks already present (core.html, marked `ENV-HOOK(core)`)

| Hook | Meaning |
|---|---|
| `envSub: Uint8Array(N)` | substance variant per cell (0 = legacy). Moves with `swap`/`crSwapGrain`, remapped on resize. `set()` writes `envSubDef[type]` (scene default substance per material). |
| `envProt: Uint8Array(N)` | protected cell. `set()`, `paint()` and `crSwapGrain()` refuse to touch protected cells. Write `envProt` directly when building scenes. Note: `swap()` does not check — protected cells must be non-loose (ROCK-type). |
| `envRegion: Uint8Array(N)` | semantic region index into `ENV.regions` (0 = world). |
| `envPaintFilter(i, tool)` | optional; return false to refuse a paint-brush write (region policy). |
| `envRenderHook` → `ENV.emit('render', data, census)` | post-process RGBA `data` before `putImageData`. |
| `envAllocHook` → `'alloc'`, `envFitHook` → `'fit'` | after (re)allocation / canvas fit. |
| `#envOverlay` canvas → `'overlay'(ctx2d, scale)` | device-pixel overlay above the world; scale = device px per cell. Cleared each render. |
| Menus `SCENES ▾` (`#envScenesHost`) and `ENV ▾` (`#envHost`) | empty `.grid-cards` hosts for UI cards (use existing `.card`, `.card-h`, `.btn`, `.row` classes). |

If you truly need another core hook, add the *smallest* possible line in `core.html` tagged `/*ENV-HOOK(<owner>)*/` and
say so in your report. Never restructure core code.

## ENV core API (env-core.js — director-owned, stable)

- Events: `ENV.on(evt, fn, order)`, `ENV.emit`. Events: `alloc, sceneBuild(ctx), sceneLoaded(scene), sceneUnload(scene),
  preStep(dt), postStep(dt), render(data,census), overlay(ctx,scale), fit, ui, featureChange(features), reset`.
- `ENV.register(name, api)` → `ENV.modules[name]`. Always guard optional peers: `ENV.modules.fields?.add(...)`.
- `ENV.simTime`, `ENV.tick` (sim seconds/ticks since scene load; deterministic sim clock — use instead of `performance.now()`).
- `ENV.features = {realism, flashy, mecha, reducedFlash, abiotic, diagnostics}`; `ENV.setFeature(k,v)` emits `featureChange`.
- `ENV.rng(seed)` → `{next,float,range,int,chance,pick,noise1,noise2}` (mulberry32). `ENV.hashSeed(...parts)`.
- Substances: `ENV.defineSubstance(key,{name,type,rgb,mix,grain,emissive,tags})`, `ENV.SUB.ICE` etc., `ENV.subHas(id,tag)`.
  Baseline: ice, brine_ice, hp_ice, basalt, bedrock, mineral, sediment, organic_sand, dust, regolith, compact, metal, glass,
  pipe, brine, hydrocarbon, supercritical. A substance is tied to a legacy material type (e.g. ICE→ROCK: immovable;
  melting = converting the cell to WATER). Cohesive substrates that must hold open tunnels should be ROCK-typed substances
  (legacy SOIL/SAND always fall into voids); collapse converts them to loose SAND/SOIL.
- Regions: `ENV.defineRegion({id,name,kind,bbox,policy,local})` → index; `ENV.regionAt(i)`, `ENV.policyAt(i)`, `ENV.regionById`,
  `ENV.recountRegions()`. Policy keys: `dry, liquidAllowed, containment, aquaticSpawn, burrowSpawn, energy`. `region.local` holds
  local parameter envelopes (never write global `P` for one region).
- Ledger: `ENV.account(resource, delta, cause)`; every created/destroyed unit of matter is recorded (cells = 1 unit).
- Species: `ENV.setSpeciesProfile(key, {energy, aquatic, dry, temp:[lo,hi], substrate, ...})` (key = critter id or `genome:<i>`).
- `ENV.scene`, `ENV.seed`, `ENV.policy` (scene-wide policy), `ENV.legacySetup()` (generic tank), `setup()` replays the scene.
- `ENV.diag()`, `ENV.census()`, `ENV.hashWorld()` for tests. `ENV.perf` measured step/env/render cost.

## Module contracts (each module registers `ENV.register(name, api)`)

### `scenes` (scenes.js, scenes-*.js, scene-ui.js)
- `ENV.modules.scenes.define(def)`; `load(id, {seed, paramsOnly, override})`; `rebuild()`; `reroll()`; `list()`; `current()`.
- Scene def: `{id, version, name, location, variant, cls:'LOCAL'|'EXO'|'EXPERIMENTAL', evidence, assumptions:[links], seed,
  look, params:{...}, derived:(W,H)=>({...}), policy:{...}, substances:{[TYPE]:subKey}, features:[...], fluid:'water'|'brine'|
  'hydrocarbon'|'continuum'|'none', build(ctx), ops?:[declarative], eras:{...}, events:{...}, spawn:{critters:{id:weight}, genomes:[...]}}`.
- Load order: pause → resolve params `DEF → look → scene params/derived → user override` (respect `groupLocks`, preflight) →
  grid → clear all layers / actors / fire / coolant / timers / events (emit `sceneUnload`) → `ENV.resetRegions()` → `build(ctx)` →
  emit `sceneBuild(ctx)` (other modules add fields/devices for this scene) → recount → emit `sceneLoaded` → unpause.
- Build ctx: `{W,H,rng,scene,seed, fill/rect/ellipse/polygon/strata helpers in normalised or cell coords, setCell(x,y,type,subKey,{protect,region}),
  region(def), seed(x,y,g), plant(x,y,g), critter(x,y,id), protect(mask), mark(region,mask)}`. Deterministic for (version, seed, W, H).

### `fields` (fields.js)
Coarse grid, cell size `cs` (default 4 cells → ~96×60 at the default 92k-cell grid). All arrays `Float32Array(fw*fh)`.
- `ENV.modules.fields`: `{cs, fw, fh, get(name), has(name), define(name,{init,diffuse,decay,min,max}), at(name,x,y)` (bilinear, cell coords),
  `add(name,x,y,v)`, `set(name,fx,fy,v)`, `addSource({field,x,y,r,rate,region,budget})`, `removeSource(id)`, `flowAt(x,y)` → `{vx,vy}`}.
- Standard fields: `temp` (0 cold … 1 hot, normalised), `nutrient`, `chem` (redox/chemical energy), `light` (PAR proxy, includes
  attenuation), `flowX`, `flowY` (cells/tick), `density` (optional). Bounded diffusion/advection per tick with work cap.
- Optional scene-driven physical flow that replaces the plasma-derived current for scenes that ask for it, so LUT edits do not move
  scientific-mode currents.

### `devices` (devices.js)
- `ENV.modules.devices`: `{types, place(type,{x,y,region,...opts}) → device, remove(id), list(), at(x,y), tick}`.
- Device: `{id,type,x,y,r,region,on,rate,budget,energy,state,label}`; types: pump, valve, heater, cooler, lamp, vent, injector,
  shutter, condenser, sluice, scaffold. Finite rate/budget, effect radius; sources/sinks recorded in ledger; drawn on overlay
  and/or as pixel art; clickable inspection via env-ui.

### `ecology` (ecology.js)
Species profiles for every critter type and genome; admission in `crSpawn`/`PlayerAPI.critter`; scene + region policy enforcement
(dry: no rain/trickle/surprise/director water/drinking, liquid writes refused; containment: PlayerAPI writes clipped to region);
energy coupling (photo/chem/dry) via fields; abiotic mode.

### `eras` (eras.js) — spatial succession (separate from `eraWipeFraction`, which still only retires actors)
- `ENV.modules.eras`: `{defineKind(id, {select(ctx), stages:{preview,ramp,transform,seed,settle}, ...}), trigger(kind,opts), active(), cancelAll(), config}`.
- Event lifecycle preview → ramp/perturb → transport/retire/transform → seed/regrow → settle; region fraction 0.10–0.25 of eligible habitat
  (max .35), transition 8–20 s, recovery 15–45 s, soft boundaries, per-tick cell budget, protected masks/refugia honoured, cancelled on
  scene switch, exposes footprint + budgets for inspection. Scene scheduler with cooldowns; specialists register kinds.

### `fluids` (fluids.js) — phase/thermodynamics (C2)
Mass-accounted liquid (WATER cells) ⇄ vapour (coarse field mass) with latent-heat proxy, condensation on cold surfaces, supercritical
continuum (density field, no interface), diagnostics + phase diagram, closed-box ledger. Reads/writes `fields.temp`.

### `dry` (dry.js) — regolith ecology (C1); `aquatic` (aquatic.js) — C3; `facility` (facility.js) — Lua Facility (#21)
`dry` exports a region adapter: `ENV.modules.dry.adoptRegion(regionIndex, opts)` used by Crustdust (whole world) and Facility chamber C.
`fluids` exports `adoptRegion` similarly for Facility chamber D. `facility` consumes these; it never re-implements them.

### `optics` (optics.js, render-base.js), `env-ui` (env-ui.js)
Depth attenuation, directional illumination, scattering/particles, bounded emissive bloom, caustics, haze — Canvas-only (no GPU
requirement), honours `features.flashy/reducedFlash`. env-ui hosts REALISM/FLASHY/MECHA toggles, event triggers, diagnostics overlays,
inspector. Other modules add UI cards via `ENV.on('ui', hosts => ...)` (`hosts.env`, `hosts.scenes`).

## Rules for all workstreams
1. Never edit `xenocean.html` / `xenocean-v2.html`. Don't commit `xenocean-v3.html` (director rebuilds after merges).
2. Edit only the files you own (table below) plus new files you create with your module prefix. `core.html` only per the hook rule.
3. Legacy behaviour must be unchanged when no scene is loaded (`ENV.scene === null`) — guard every behaviour change.
4. Bounded work: no unbounded loops per tick; full-grid scans at most every few ticks or amortised; measure with `ENV.perf`.
5. Use `ENV.simTime`/`ENV.rng` for scene logic; don't add wall-clock dependencies to simulation.
6. No `NaN`, negative inventories, out-of-bounds writes. Record matter changes in the ledger.
7. Be honest in UI copy: speculative biology/oceans are labelled as hypotheses; approximations are labelled as such.

| Module files | Owner workstream |
|---|---|
| env-core.js, core.html, manifest.json, build.mjs | director (Claude) |
| scenes.js, scenes-local.js, scenes-exo.js, scenes-lua.js, scene-ui.js | A1 scenes |
| fields.js, devices.js | A2 fields & devices |
| ecology.js, eras.js | A3 ecology & spatial eras |
| optics.js, render-base.js, env-ui.js | A4 optics & UI |
| fluids.js | C2 critical fluids |
| dry.js | C1 crustdust |
| aquatic.js | C3 aquatic |
| facility.js | B facility |
| tests/* | each owner adds `tests/<module>.test.mjs`; QA owns tests/qa-*.mjs |
