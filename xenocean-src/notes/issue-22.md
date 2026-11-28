# XENOCEAN-LUA-CRUSTDUST-001 — Dry lunar regolith ecology, burrowing colonies and persistent subterranean architecture

## Mission

Create **lua-crustdust**, a distinct experimental Xenocean v2 scene set in the dry lunar crust, with a substantial population of burrowing, crawling and excavating synthetic xeno-organisms. It is deliberately **not** a liquid-based environment. Regolith is the dominant evolving medium; tunnels, spoil, chambers, mineral veins, structural reinforcements and energy/communication networks are the long-lived outputs of successive eras.

Parent programmes: [SCENES-001 #19](https://github.com/techrote/techrote.github.io/issues/19), [ENVIRONMENT-FEATURES-001 #20](https://github.com/techrote/techrote.github.io/issues/20). Companion Lua Facility uses a small dry specimen chamber and shares these primitives, but Crustdust must stand alone as an expansive terrestrial/subterranean sandbox, with no requirement for a laboratory shell or liquid. Fictional engineered dry-compatible life, not a claim of native lunar biology. Abiotic geology mode remains available.

## 1. Existing foundations and necessary changes

Source: [xenocean-v2.html](https://github.com/techrote/techrote.github.io/blob/main/xenocean-v2.html).
- Existing burrower species: Grubzilla (`grubzilla`), Quasarmole (`quasarmole`), Ionbadger (`ionbadger`), Orbitgrub (`orbitgrub`); burrower role dig, `crEraRows` Burrower dig, `crExcavate`, `crMove`, grain swaps and `SHOWCASE_EVENTS` burrowers-dig. Reuse sprites/species/runtime, strengthen behaviour and expand specialised dry species as needed.
- Current movement allows burrowers into SOIL/SAND and only occasionally swaps a grain. That is not a persistent excavated tunnel. Add an explicit bounded excavation/carry/deposition path, footprint-aware tunnel navigation and role behaviours; do not just let sprites clip through material or delete grains.
- Current spawn is commonly edge-based and floor-relative. Add valid dry cave entrances, nest exits and local resource-biased recruitment, with footprint checks and caps for each species. Scene-specific era mixes should not automatically introduce aquatic shoals.
- `crDrinkTick` currently consumes WATER for energy; seed compilation depends on wetness or photons; generic director events may paint water. Dry scene must replace dependencies with a dry energy/resource model, disable liquid-producing events and prohibit unintentional water writes in dry-only mode (including surprise/rain, legacy trickle and actor drinking). Do not silently reinterpret wetness as measured lunar moisture.
- Reuse scene loader, geometry and protected masks, local fields, optics, director admission, spatial eras and simulation work limits from parents. Provide reusable dry policy and region-based APIs for Facility's specimen chamber, without running an independent duplicate engine.

## 2. Visual direction and initial scene

A wide miniature orthographic lunar cross-section: almost-black vacuum/space above, hard silver-grey angular surface with crater slopes, deep heterogeneous dusty regolith, embedded basalt/rock lenses, occasional mineral-rich seams, pockets and protected bedrock. A relatively sparse initial network of visible tunnels, several small nests, large unexplored mineral regions. Start 8–16 dry critters across 2–3 colonies subject to actual species caps and valid footprints; enough visual activity immediately, most terrain available for excavation. Contrasting organism palettes and luminous energy channels are fictional synthetic augmentation. Use a high-quality terrain/creature contrast and preserve negative space, no omnipresent neon fog.

Stable id `lua-crustdust`, display name Lua Crustdust, EXPERIMENTAL / ENGINEERED. Gravity down, no open liquid; look Glacier moon or muted Bone and brass pixel theme with restrained warm accents. Starting numeric overrides (dimensionless, not calibrated lunar physics): gravityMode=0, simHz=60, gravSolid=.055, gravWater=.025 (inactive), seafloorDepth=round(H*.60) via validated recipe/derived override, bankHeight=8, soilFraction=.30, rockChance=.13 (avoid random untraversable wall barriers), currentsOn=0, currentStrength=0, currentUpwell=0, coolantTarget=0, coolantTrickleOn=0, coolantRate=0, coolantEvapRate=0, rainPerTick=0, rainTicks=0, crDrink=0, growthMul=.60 (dry-compatible growth only), crSpawn=.024, crCap=70, crExcavateMult=1.8, eraWipeFraction=.25, fireOn=0, pbrAmbient=.26, pbrEmit=1.5. Tune against actual behavior; add scene policies for dry habitats, wetness-independent activation, director exclusions and finite energy. A near-vacuum exterior doesn't support ordinary wind or water currents; dust ejection is an impulse or optional labelled electrostatic proxy.

## 3. REALISM — granular and structural simulation

- [ ] CRD-R1 Heterogeneous regolith: material tiers for loose dust, granular regolith, compacted substrate and protected rock, with differing friction/cohesion/compaction and excavation cost. Low-gravity ballistic displacement, angle-of-repose-inspired slopes, bounded granular transport and settling; don't imply a calibrated lunar soil constitutive model. Explicit dust loss/source ledger if open boundary enabled.
- [ ] CRD-R2 Real tunnelling: excavators displace actual cells to available spoil locations, carry finite payloads or move into nearby voids; travel requires suitable footprint, blocked hard rock requires alternate route, and excavated passages remain open if stable. Count excavated/deposited/carried mass; no hidden deletion. Support coarse cave connectivity and active region caches.
- [ ] CRD-R3 Support and collapse: coarse local support/span score, gradual bounded slumping in unsupported loose regions, compacted or reinforced segments persist; hard rock landmarks protected. Rescue/reroute trapped actors rather than teleporting them, with bounded local repair. Provide debug overlay for support and excavation cost.
- [ ] CRD-R4 Dry energy and environment: no reliance on liquid hydration or fish drinking; finite mineral/charged-resource proxies and external artificial energy collector/seed activation, thermal gradient by depth, species tolerance, dormancy/recharge. Solar collectors/charged deposits are hypothetical engineered sources, not proof of native life. Seed/plant growth adapted to dry cavities and resource access, roots can reinforce terrain under explicit rules.

## 4. FLASHY — luminous subterranean activity

- [ ] CRD-F1 Cutaway geology: stratified angular grain textures, fractures and sparkling mineral seams, readable excavated voids, layered darkness and isolated pools of artificial light; distinguish terrain depth/texture from actual matter.
- [ ] CRD-F2 Dust fountains and granular avalanches: brief low-g ballistic sprays at entrances, falling grains and avalanche fronts during local collapse, use actual displaced material or clearly cosmetic bounded tracer sprites; no atmospheric wind in vacuum mode.
- [ ] CRD-F3 Conductive colony networks: luminous root/mycelium-like synthetic filaments along excavated chambers, visible routed energy pulses following connected network edges, activation tied to resource/collector access. Depleted networks dim; no perpetual free energy.
- [ ] CRD-F4 Subsurface signalling: travelling vibrational/strain-inspired ring or contour effects sourced from digging, communication and structural events, attenuation through regolith; optional diagnostics reveal colony territories, path plans and hidden mineral veins. Reduced-flash switch.

## 5. MECHA — autonomous excavation, transport and construction

- [ ] CRD-M1 Specialised colony roles: existing excavators dig routes, haulers move finite spoil/resources, constructors compact or reinforce walls, scouts locate mineral seams, nursery units tend dormant genomes; optionally defenders compete over resources. Reuse actor cap/admission; use bounded local role logic and stable state transitions. Species profiles select compatible traits, not independent global AI engines.
- [ ] CRD-M2 Persistent architecture: build connected tunnels, branching nests, transport corridors, chambers, support pillars and storage caches from real actions. Use coarse local targets and short bounded searches (no full-grid pathfinding per actor per tick). Colony-made structures remain when an era ends; landmarks and architecture are archaeological memory.
- [ ] CRD-M3 Energy/resource network: introduce collector/charging nodes, conductive or structural filaments, finite mineral stores and routing; compare clustered/connected versus isolated populations, allow dormant colonies to wake after energy restoration. Mechanical drills or moving supports optional user devices.
- [ ] CRD-M4 Regolith succession era-wipes: select a local tunnel catchment or nest sector (10–25% eligible habitat), stress/shake unsupported sections, move displaced soil into voids, preserve bedrock and surviving network branches, expose new mineral resources, reroute or migrate occupants, seed new excavation targets. Staged, visible, mass-accounted disturbance rather than generic rectangular erase. Other colonies continue activity. Keep at least one refuge, avoid unavoidable mass death on small grids, allow manual intervention.

## 6. Era catalogue and controls

Excavation (diggers/scouts locate and extend routes); Architectural (haulers/constructors reinforce and enlarge chambers); Conductive (network extension and resource transport); Seismic (bounded collapse/rearrangement); Migration (resource shift, nest relocation, abandoned architecture); Dormancy (low activity, conserving energy; later reactivation). These are scene-specific ecology/terrain transitions coordinated with existing actor-role eras, not replacements of global eraWipeFraction. Preserve previous tunnels and fossils/machinery unless actual collapse, excavation or a deliberate local intervention changes them.

Expose dry-specific controls for substrate hardness/cohesion, compaction, excavation rate, carried payload/capacity, support threshold, resource abundance, colony population, dry activation and region disturbance intensity. Tool modes: paint/dig dry substrate, place protected rock/support, place energy/resource nodes, add burrowers, stress test selected region, inspect tunnel or colony. Do not expose global rain as a normal Crustdust operation; optional experimental wetting requires explicit mode switch and provenance. Include reduced-effects and no-life toggles.

## 7. Delivery and acceptance

- [ ] A: selectable deterministic initial dry scene, immediate dry-compatible burrowing populations, water disabled on all autonomous entry paths, readable large-scale regolith cross-section, existing tools remain compatible.
- [ ] B: excavation/deposition ledger, actual persistent traversable tunnels, spoil/compaction/support behaviours, local dry energy and species policy, bounded navigation. Prove that a scripted excavation scenario moves matter and creates real open space; a sealed no-source/sink test preserves solid mass exactly for cell transfers (including carried inventory) or declares a justified numerical tolerance.
- [ ] C: autonomous role specialisation, constructed chambers and routed energy, local disturbance succession. Show before/during/after of at least one bounded collapse and recolonisation; demonstrate protected regions and at least one persistent old tunnel/nest through multiple eras.
- [ ] D: reusable dry chamber adapter for lua-facility, visual effects and debug overlays, sustained test across at least three distinct eras, dry energy balance, bounded population and tick cost, no negative inventories, NaNs, phantom water or out-of-bounds writes. Firefox/Chromium, narrow and large grids, Canvas fallback, pause, restart and scene switching tested. Record screenshot(s), short recordings and measured performance/memory against baseline; optimize without substituting static art.

Preserve standard aquatic Xenocean scenes and legacy burrowing behaviour when dry mode is off. No native lunar life or real abiotic/biological predictive claims; this is explicitly experimental synthetic worldbuilding.

## Companion workstream

[Lua Facility #21](https://github.com/techrote/techrote.github.io/issues/21) consumes the dry-region adapter for its specimen chamber. Keep the standalone Crustdust scene usable without Facility, and exercise the adapter within protected chamber boundaries once ready.

