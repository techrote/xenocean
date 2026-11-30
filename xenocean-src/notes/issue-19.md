# XENOCEAN-SCENES-001 — Planetary scene presets, seeded environments and parameter profiles

## Objective

Build a proper **location/scene system** for [Xenocean v2](https://techrote.github.io/xenocean-v2.html), initially targeting eight Solar System, extrasolar and experimental environments. Selecting a scene should establish an immediately recognisable, partially inhabited, interactive ecosystem with location-specific geometry, material composition, fluid behaviour, lighting, species/seed distribution, and actual numeric simulation parameters — not just recolour a generic tank.

Preserve [Xenocean v1](https://techrote.github.io/xenocean.html) as the original experience; prioritise v2, then backport only where meaningful. Maintain the standalone browser experience and existing tools, LAB controls, custom parameter presets, LOOKS, LUT editing, showpieces and automatic director behaviour.

## Current implementation / integration points

Source: [xenocean-v2.html](https://github.com/techrote/techrote.github.io/blob/main/xenocean-v2.html).
- `PARAMS`, `PARAM_BY_KEY`, `DEF`, `P`, `applyValues`, `groupLocks`, `LOOKS`, existing look selector and user preset store (`xenoflora.presets.v1`).
- Current reboot constructs a soil/sand/rock floor or banks and three genome nodules. Radial mode actually drains towards the side and bottom walls, with no ceiling bank; don't advertise a physically accurate rotating ring.
- `world, age, wet, sun, gene, vx, vy`, plant instances, `crReset`, `burnReset`, coolant accounting, `gravDir`, `crEraRows/crEraPlan/crEraEnter`, `PlayerAPI`, `SHOWCASE_EVENTS` and the director provide integration surfaces.
- `eraWipeFraction` currently retires actors, not a geographical part of the canvas; introduce a separate spatial transition mechanism without breaking the existing retirement semantics.
- `coolantTick()` currently inserts or removes water cells against a target. It is not a conserved vapour/condensate cycle; treat the richer phase-system in the companion issue as opt-in.

## Scene data contract

Introduce a small, declarative, versioned scene catalogue, separate from LOOKS and parameter-only presets. Stable IDs, human-readable location and variant, class (LOCAL / EXO / EXPERIMENTAL), description, evidence status (observed / strongly inferred / hypothetical / engineered), links to scientific assumptions, stable seed, supported features, initialisation recipe, exact base parameter overrides, look, material/fluid profile, region and boundary masks, spawn palette and weights, local sources/sinks, era choreography and optional event allowlist/weights.

Use normalized scene coordinates and deterministic seeded recipe operations, e.g. rock shelves, sediment strata, ice roof, basins, fluid patches, heat/light sources, seeds, already-grown plants, schools, reserved open water, machinery and protected landmarks. Validate dimensions, numeric ranges, species IDs and operations using an allowlist; no imported executable code. Seeded recipe output should be repeatable for the same scene version, seed and grid dimensions; full runtime determinism is a separate task because current simulation uses Math.random and wall-clock currents.

Resolve parameters in an explicit order: factory defaults -> scene look -> scene overrides -> optional user overrides. Stage and validate a complete recipe before mutating live state; pause while rebuilding; do not double-run generic reboot or leave stale actors, timers, fire, coolant stock, events or cached layers. Apply resolution, gravity and terrain changes before population. Scene reset should replay the selected recipe rather than silently return to the generic tank. Keep user parameter-only loading non-destructive.

UI: add a SCENES selector grouped by Local / Exo / Experimental, with preview/description, evidence and fluid labels, scene seed, Load / Rebuild / Reroll and optional Apply parameters only. Explicitly warn before destructive load; provide Cancel, ideally an undo checkpoint if memory permits. Respect group locks for parameter-only application; for full scene loads preflight conflicting locks, show what is incompatible, and allow cancel or explicit override. Custom looks and presets must remain usable; scene import/export uses its own schema and localStorage namespace, never overwrites the existing store. Include an optional URL scene ID + seed (validated, no arbitrary script). Persist last selection only if safe; Factory remains available.

## Starter catalogue: eight playable scene recipes

These are **proposed dimensionless engine tuning values**, not conversions of g, kelvin, pressure or real planetary liquid abundance. All overrides refer to current v2 keys. Use 60 Hz and common starting resolution (autoFit=1, targetCells=92160); inherited values follow the precedence above. Tune using observed behaviour, document final committed values and preserve the same overall identity at differing aspect ratios.

Suggested overrides (gS/gW = gravSolid/gravWater; curr/up = currentStrength/currentUpwell; depth/bank = seafloorDepth/bankHeight; target = coolantTarget, a WATER-cell fraction not ocean volume; growth = growthMul; spawn/cap = crSpawn/crCap; retire = eraWipeFraction, actor retirement only).

| ID / evidence | Scene | Look | gS / gW | curr / up | depth / bank | target | growth | spawn / cap | retire |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| enceladus-vents / strongly inferred water ocean | Mineral vents beneath ice | Amber depths | .025 / .012 | 2.8 / 1.2 | 18 / 5 | .24 | .75 | .010 / 45 | .32 |
| europa-abyss / strongly inferred water ocean | Dark brine under fractured ice | Midnight reef | .065 / .030 | 1.7 / .45 | 20 / 7 | .28 | .55 | .009 / 45 | .28 |
| titan-kraken / observed hydrocarbon seas | Hydrocarbon bay, dunes and low haze | Orchid ink | .067 / .032 | .85 / .10 | 15 / 8 | .20 | .35 | .006 / 30 | .36 |
| lua-facility / engineered experimental | Lunar xenobiology facility with research chambers | Glacier moon | .075 / .036 | 1.4 / .3 | 14 / 3 | .18 | 1.15 | .015 / 45 | .38 |
| lua-crustdust / engineered experimental | Dry lunar regolith, burrowing colonies | Glacier moon | .055 / .025 (inactive) | 0 / 0 | round(H*.60) / 8 | 0 | .60 (dry only) | .024 / 70 | .25 |
| trappist1e-terminator / hypothetical ocean | Red-dwarf-lit coastal/ice margin | Amber depths | .095 / .048 | 2.4 / .5 | 18 / 8 | .23 | 1.10 | .015 / 60 | .38 |
| lhs1140b-eyeball / hypothetical ocean | Open substellar water beside glacier | Tidepool dusk | .150 / .072 | 1.8 / .4 | 22 / 6 | .30 | .85 | .012 / 55 | .30 |
| toi270d-continuum / hypothetical mixed envelope | Depth-graded fluid column, no fixed surface | Nebula ink | .13 / .063 | 3.0 / 1.0 | 10 / 2 | .12 | .45 | .007 / 35 | .42 |

All initial scenes use gravityMode=0 (natural downwards/local gravity); optional Lua Facility variant uses gravityMode=1 as an explicitly artificial side/bottom-bank tank (global gravity; localised gravity requires a new regional capability). Crustdust stays dry and uses conventional downward low-gravity tuning. TOI-270 d's target is only a legacy approximation for the pre-phase-solver fallback; replace it with density/mass distribution once the continuum mode exists. Do not make its hard liquid line a default visual.

### Spatial start recipes

- **Enceladus:** irregular dark rocky floor, two mineral chimney clusters, cold upper ice wall/cavity if supported; low-light luminous seeds and a few established vent colonies, sparse drifting critters and brine trails. Set soilFraction=.42, rockChance=.12, pbrAmbient=.14, pbrEmit=1.6, fireOn=0 in realism baseline. Hydrothermal motion concentrated around vents rather than uniform everywhere.
- **Europa:** massive irregular ice ceiling, layered blue-black water, shallow rocky/sediment shelf, isolated seed patches and dim mature reefs with open central swimming space. soilFraction=.45, rockChance=.09, pbrAmbient=.10, pbrEmit=1.5, fireOn=0. No natural sunlight below thick ice; user photon tool may stand in for an artificial probe.
- **Titan:** asymmetric basin with exposed dunes, dark fluid pooled in low spots, haze above, sparse speculative cryogenic life or probes. soilFraction=.30, rockChance=.045, coolantMoveChance=.30, coolantEvapRate=.001, rainPerTick=240, rainTicks=4, pbrAmbient=.35, fireOn=0. Fluid shown as methane/ethane analogue, not real water; phase rules to follow.
- **Lua Facility (`lua-facility`) — [dedicated issue #21](https://github.com/techrote/techrote.github.io/issues/21):** orthographic lunar xenobiology station, four distinct research compartments (photonic nursery, chemotrophic culture, dry specimen ecology, phase/thermal laboratory), artificial lamps, protected architecture, utility circuits, finite reservoirs and isolated chamber experiment cycles. soilFraction=.48, rockChance=.11, pbrAmbient=.55, sunPaint=140, fireOn=0. Local chamber profiles must not globally overwrite other chambers' parameters. Legacy `lua-lab` may be accepted as a migration alias if already introduced. No claim of natural lunar liquid lakes; optional radial artificial variant.
- **Lua Crustdust (`lua-crustdust`) — [dedicated issue #22](https://github.com/techrote/techrote.github.io/issues/22):** genuinely dry regolith-dominated cross-section with sparse initial caves, mineral seams, 2–3 colonies of dry-compatible burrowers, protected bedrock, surface collectors/fictional charged mineral resources, large unexplored substrate. soilFraction=.30, rockChance=.13, currentsOn=0, coolantTrickleOn=0, coolantRate=0, coolantEvapRate=0, rainPerTick=0, rainTicks=0, crDrink=0, crExcavateMult=1.8, pbrAmbient=.26, pbrEmit=1.5, fireOn=0. Dry resource-based growth, dry species admission and dry event policy are mandatory; no automatic rain, water painting by director, hydration dependence or aquatic spawn. Depth is a validated derived recipe value (`round(H*.60)` clamped to dimensions), not a literal fixed row count. Share dry capabilities with the Facility specimen chamber.
- **TRAPPIST-1 e:** hypothetical illuminated sea/terminator region; one bright, red-tinted side with photosensitive growth, shadowed side with sparse organisms, optional cold edge. soilFraction=.68, rockChance=.055, pbrAmbient=.32, sunPaint=105, fireOn=0. Treat atmosphere, ocean and ecosystems as assumptions, not detections.
- **LHS 1140 b:** model-dependent ice/open-water boundary with a brighter star-facing side, sheltered marginal nursery and darker interior; ice and high-pressure-ice analogue substrate where appropriate, not automatically a shallow exposed rocky floor everywhere. soilFraction=.52, rockChance=.04, pbrAmbient=.38, sunPaint=95, fireOn=0.
- **TOI-270 d:** render a local vertical slice of a hypothetical H2-rich, water-bearing envelope, broad density stratification with suspended growth structures/particles, no mandatory solid seabed or liquid interface. Legacy fallback uses sparse anchored structures, fog/gradient and currents, labels them as an approximation; advanced phase profile supports separate mixed-envelope and possible cooler subcritical/ocean variants. soilFraction=.25, rockChance=.02, pbrAmbient=.16, pbrEmit=1.8, coolantMoveChance=.65, fireOn=0. Do not imply actual life can inhabit hot high-pressure fluid.

For every recipe prepopulate approximately 10–25% of the *available habitat footprint* with authored features/biomass (not counting immovable substrate); leave plenty of appropriate open circulation or traversable cave space and blank areas to paint, seed and experiment. In Crustdust, keep the regolith footprint separate from the occupied colony/accessible cave footprint; target 8–16 valid dry-compatible actors across 2–3 colonies (subject to actual caps). Facility starts with modest chamber-specific populations under the global cap, preserving empty test space. Start with a small controlled actor population (e.g. 4–12 subject to cap and valid placements), a handful of mature colonies plus uncompiled seeds. Use named genome/species IDs, with stable mappings and fallback. Include a no-life/abiotic toggle and clearly identify speculative biology.

## Implementation stages

- [ ] S0 — preserve baseline and audit existing application, reboot, lock, timer and parameter-store paths; add scene schema and tests for migration, invalid profiles and normalized geometry.
- [ ] S1 — build an atomic recipe loader and scene browser; implement factory fallback and repeatable seeded scene geometry; test locks, manual rebuild, resize, scene switch and all existing tools.
- [ ] S2 — deliver all eight distinct partially populated scenes using existing primitives; where richer materials do not exist, explicitly label provisional representations instead of passing a recolour off as a new simulation.
- [ ] S3 — implement shared environmental capabilities from companion issue; progressively replace fallbacks with real ice, heat, chemistry, density/phase and spatial events where implemented; no unimplemented feature advertised.
- [ ] S4 — integrate per-location REALISM / FLASHY / MECHA modulation profiles and director/era hooks; preserve protected scenery and persistent portions of the ecosystem.
- [ ] S5 — verify desktop/mobile, Firefox and Chromium, default and low-resolution configurations, repeated loads and prolonged sessions; capture screenshots and short recordings for each environment, publish final exact scene data and evidence notes.

## Acceptance

Eight distinct, selectable, partially populated environments visible immediately on load, each with documented parameter deltas, uncertainty and reproducible seed. Look switching is independent from world generation; legacy presets remain intact. Every scene has valid populations and navigable fluid regions or dry tunnel/cavity networks as applicable at multiple resolutions, no out-of-bounds writes, bounded spawn/phase work, no stale events across loads, and no unexpected full-canvas wipe. Profile selection must not inadvertently run destructive operations. Show before/after screenshots of each scene and report frame timing and actor counts versus the original default; performance limits derived from measurements, with reduced-cost fallback.

## Scientific guardrails

Use [NASA ocean worlds](https://science.nasa.gov/solar-system/ocean-worlds/), [Enceladus hydrothermal evidence](https://science.nasa.gov/missions/cassini/hydrothermal-activity/), [Moon facts](https://science.nasa.gov/moon/facts/), [TRAPPIST-1 Webb overview](https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/), [LHS 1140 b spectroscopy](https://arxiv.org/abs/2406.15136), [TOI-270 d interior alternatives](https://academic.oup.com/mnras/article/545/1/staf1969/8340351). Neither the candidate exoplanet oceans nor extraterrestrial life are confirmed. The rendered environments are stylised local hypotheses and experimental analogues, not measured planetary cross-sections.

## Companion implementation specifications

[XENOCEAN-ENVIRONMENT-FEATURES-001 #20](https://github.com/techrote/techrote.github.io/issues/20) contains the shared primitives, 48 core location-specific REALISM/FLASHY/MECHA feature specs, the TOI-270 d phase-continuum flagship and the spatial era-wipe contract. Implement scene loading independently of advanced features, then progressively adopt the qualified primitives from #20.

## Lua expansion — owner-confirmed scope (2026-11-27)

The former single Lua concept is split into **Lua Facility** and **Lua Crustdust**. Both are first-class catalogue entries, classified EXPERIMENTAL, making eight total scenes. [#21 Lua Facility](https://github.com/techrote/techrote.github.io/issues/21) specifies controlled experimental chambers, lab devices and utility circuits; [#22 Lua Crustdust](https://github.com/techrote/techrote.github.io/issues/22) specifies dry regolith ecology, mass-accounted excavation, persistent architecture and dry-compatible organisms. Do not hold the generic scene loader until both advanced programmes are complete. Provide meaningful baseline scenes and gate advanced controls by implemented capability. Use one reusable dry ecology module, chamber/region API, environment-field framework and director/era contract; Facility adopts qualified dry and critical-fluid modules without duplicating them. Both retain original v2 features outside their scoped policies.

