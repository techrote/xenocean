# XENOCEAN-LUA-FACILITY-001 — Experimental lunar xenobiology facility, modular research chambers and autonomous laboratory

## Mission

Create **lua-facility**, a distinct flagship Xenocean v2 scene representing a fictional experimental xenobiology facility embedded in the lunar crust. Make it a genuinely playable laboratory for cultivating, observing, perturbing and comparing synthetic alien ecosystems: a miniature autonomous research station, not simply a natural lunar scene with a tank.

Parent programmes: [SCENES-001 #19](https://github.com/techrote/techrote.github.io/issues/19) and [ENVIRONMENT-FEATURES-001 #20](https://github.com/techrote/techrote.github.io/issues/20). The owner explicitly wants both Lua Facility and a separate Lua Crustdust (dry regolith/burrowing ecology). These are distinct selectable scenes, not two skins of one biome. Preserve the original lunar facility concept of #19/#20 and extend it substantially.

Source: [xenocean-v2.html](https://github.com/techrote/techrote.github.io/blob/main/xenocean-v2.html). Reuse the scene catalogue, parameter/LOOKS system, material fields, phase solver, genome and actor systems, PlayerAPI, director, spatial era events and protected masks. Maintain existing Xenocean behaviour outside this scene; keep the standalone browser deployment and lightweight Canvas fallback.

## 1. Artistic and spatial direction

A large-scale, orthographic side-elevation cutaway of a multi-level research station surrounded by stark lunar regolith. Sparse charcoal, ivory and metallic architecture contrasted with glass-fronted chambers containing radically different saturated miniature ecosystems. Show ducts, conduit buses, reservoir tanks, gauges, glowing specimens, chamber seals and movable mechanisms. Exterior: low-gravity dust, angular rock, solar collector, cold shadow; no naturally occurring exposed liquid pools or native lunar life. Interior: clearly marked engineered conditions, optional fictional synthetic life. Render devices and pipes as meaningful functional objects, not only decorative sprites. Allow optional display overlays rather than permanent UI clutter.

Initial layout scaled to aspect ratio with four core compartments, individually inspectable:
- A: aqueous/brine nursery — several established plant colonies, a sparse school, open circulation, light and nutrient injectors.
- B: controlled dark chemotrophic/vent chamber — mineral chimney, dark water, chemical-energy gradient, collection/filtration loop.
- C: dry regolith specimen chamber — excavators, small tunnels, resource nodules and engineered energy source. Share the dry ecology model with lua-crustdust rather than duplicating it; sealed/artificial atmosphere optional.
- D: configurable phase/thermal experiment — initially a modest sealed subcritical fluid/vapour/condenser loop; adopt TOI-270 d's critical-fluid module from #20 when qualified, with an optional circular viewport inspired by the supplied CO2 images. Never claim realistic pressure-vessel engineering or real biological containment.
- Central utilities: independently isolatable chambers, protected corridors and structural walls, reservoir, heat exchange, power bus, observation/inspection stations. Maintain recognizable layout at narrow resolutions; use 2–3 simplified modules if too small, with explicit fallback indicator. Preserve four chambers at standard reference dimensions.

## 2. Scene profile and control architecture

Stable scene id `lua-facility`, display name Lua Facility, EXPERIMENTAL / ENGINEERED, optional alias/migration `lua-lab` if introduced previously. Initial standard profile uses gravityMode=0, gravSolid=.075, gravWater=.036, currentStrength=1.4, currentUpwell=.3, seafloorDepth=14, bankHeight=3, coolantTarget=.18 (legacy initialization only), growthMul=1.15, crSpawn=.015, crCap=45, eraWipeFraction=.38, soilFraction=.48, rockChance=.11, pbrAmbient=.55, sunPaint=140, fireOn=0; Glacier moon look. Dimensionless illustrative tuning, not lunar g conversion. Optional radial-gravity experiment must be isolated or a separate scene variant: existing gravity field is global side/bottom drainage, not arbitrary local true centrifugal gravity.

Define chamber descriptors with normalized geometry, walls/boundaries, protected regions, ports, fluid inventory, local light/thermal/chemical fields, habitat/species policy, local controls, current/target state, devices and era scheduler. Separate global grid/runtime settings from local chamber fields; don't change global P values for one chamber and accidentally affect others. If per-region physics is unavailable initially, use shared global defaults with genuinely local sources/fields and explicitly mark the limitation. Add preset recipes such as hydrothermal culture, photonic growth, cryogenic analogue, dry burrowers, mixed-fluid observation; respect compatibility and available capabilities. Local reservoirs track transfers independently; shared reservoirs require explicit valves and accounting. No arbitrary scripting or uncontrolled per-chamber simulation loops.

Core interaction: click chamber to inspect compact stats (population, biomass, energy, temperature proxy, fluid inventories, experiment stage); select recipe, inject seed/energy/flow, change illumination or valve state, isolate, drain, replenish, start/stop an experiment, pause globally. Retain paint and event tools with region and protected-wall validation. Provide chamber-specific reset versus full scene reload, preview/confirm destructive actions. User-defined experiment recipes/export are declarative and schema validated.

## 3. Feature specifications — REALISM

- [ ] FAC-R1 Contained habitats: distinguish exterior vacuum, sealed boundaries and internal local media. Material/actor admission enforces region constraints; walls and ports cannot be overwritten by generic growth, random rain, spawn or wipes. External spill or loss is an explicit measured sink, not hidden deletion. No natural lunar oceans.
- [ ] FAC-R2 Finite utility circuit: supply reservoirs, pumps, valves, heat exchangers and return/condensate lines; capped mass/energy proxies, per-chamber accounting, visible device states. Legacy global rain/trickle/evaporation must not defeat containment.
- [ ] FAC-R3 Local condition envelopes: photonic/chemical/dry energy and tolerance profiles, independent chamber nutrient/heat/illumination maps. Test local changes without global P leakage.
- [ ] FAC-R4 Experiment instrumentation: time series of biomass, role census, energy/temperature proxy, flow, fluid mass, substrate/seed changes and event stages. Show current versus baseline, explicit data provenance (simulated rather than measured). Compare two seeded trials with same initial geometry/conditions; distinguish deterministic setup from current nondeterministic runtime.

## 4. Feature specifications — FLASHY

- [ ] FAC-F1 Specimen windows: distinctive glass/frame/microfluidic presentation per chamber, restrained metallic palette and rich biological emissive colours; moving indicators tied to state, optional focus/zoom view.
- [ ] FAC-F2 Dew/frost and reflux choreography: visible condensation, droplets through return path, faint fog/thermal gradients, controller-linked illumination; use phase model and protect optical readability.
- [ ] FAC-F3 Instrumented light and energy pathways: pulses propagate along actual device/utility graph, active ports glow, lamps scan specimen beds, fluorescence follows local light/chemical intensity. Avoid misleading disconnected decorative beams or obligatory flashes.
- [ ] FAC-F4 Comparative display theatre: synchronised side-by-side trials showing divergent colony growth, light regimes and selected phase/flow diagnostics; optional viewport magnification and contour/false-colour overlays, no GPU-only requirement.

## 5. Feature specifications — MECHA

- [ ] FAC-M1 Programmable laboratory hardware: individually operable heaters, chillers, pumps, valve gates, lamps, nutrient/seed dispensers, specimen shutters, filter and collection nodes. All operations rate-limited and budgeted; machine states observable.
- [ ] FAC-M2 Chamber lifecycle/era-wipe: isolate one chamber, close ports, gradually retire eligible biomass, transfer liquid into recovery reservoir, sample/retain selected nodules, reconfigure local substrate or species mix, refill/re-energise, recolonise. Other chambers remain active. Explicit distinction from global actor retirement.
- [ ] FAC-M3 Autonomous experiment director: queue bounded experimental protocols (conditioning -> intervention -> observation -> recovery), progress/readouts, cooldowns and user cancel; operate one or a small bounded number of compatible chambers at a time. Integrate with existing director but prevent generic full-canvas water/seed events from crossing compartments.
- [ ] FAC-M4 Specimen exchange and resource tradeoff: route samples through an explicit transfer gate/airlock (simulation abstraction); alternate allocation of finite power/nutrients, allow reserve chambers to survive utility interventions. Refuse incompatible phase/species transfer unless user chooses a labelled fictional protocol.

## 6. Era choreography

Give the facility a stable architectural shell with changing activity inside: Culture, Comparative Trial, Utility Rebalance, Harvest/Recovery, Reconfiguration, Dormancy/Restart. Select one eligible compartment or a subregion at each transition; protect fixtures, outer walls, reserve chamber and user sanctuary. Suggested 10–25% of eligible habitat per event, transition 8–20 simulated seconds, recovery 15–45 seconds; no full-map erasure. Use observable staged machine operations, not teleporting a replacement screenshot. Track pre/post conditions and transfers, preserve surviving colonies. Allow manual protocol selection, automatic experiments, reduced effects and automation off.

## 7. Delivery and acceptance

- [ ] A: distinct selectable seeded facility, readable cross-section, four inhabited/experimental modules at standard resolution, protected structure and meaningful controls. Initial small populations and 10–25% occupied available habitat, ample experimental room.
- [ ] B: working local devices, containment, region-specific field/biology policy, inventory accounting, functional chamber reset and autonomous partial era transition. Demonstrate isolated chamber changes while other chambers remain live.
- [ ] C: integrate qualified dry-regolith and phase modules; cross-scene compatibility, experiment comparison, time series and optional local viewport. Core facility remains playable without advanced solver.
- [ ] D: screenshot and short recording of each module and at least one full experiment cycle, diagnostics on/off, verify Firefox/Chromium, mobile/narrow layout, Canvas fallback, repeated scene loads and pause/resize. In sealed fluid tests reconcile all mass transfers with the tolerance in #20, no NaNs, negative inventories, leaks through protected walls, phantom transfers or stale timers; measure frame/tick timing and memory against baseline. Confirm original scene and user presets still work.

No claims of genuine extraterrestrial life, realistic lunar pressure vessel design or quantitative biological/planetary prediction. This is a fictional research facility, with physically inspired constraints and explicitly simulated experiments.

## Companion workstream

[Lua Crustdust #22](https://github.com/techrote/techrote.github.io/issues/22) owns the shared dry ecology engine. Adopt its qualified region adapter for Chamber C; do not implement a competing dry physics or actor subsystem.

