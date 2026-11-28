# XENOCEAN-ENVIRONMENT-FEATURES-001 — REALISM, FLASHY and MECHA systems for eight planetary scenes

## Mandate

Companion to [XENOCEAN-SCENES-001 #19](https://github.com/techrote/techrote.github.io/issues/19). Implement a coherent environmental feature collection for [Xenocean v2](https://techrote.github.io/xenocean-v2.html) so that the eight location presets differ materially in their topology, fluid dynamics, energy sources, ecology, lighting and emergent choreography. Deliver actual working interactive features, not just additional palettes or descriptions.

Three complementary feature families, selectable independently and combinable:
- **REALISM:** more plausible physical, geochemical and optical representations of each hypothesised environment. Stylised, inspectable approximations rather than claims of scientific simulation accuracy.
- **FLASHY:** spectacular material-aware effects and coherent composition; retain readability and deliberate empty regions. No obligatory strobing or full-canvas flash.
- **MECHA:** dynamic/energetic ecological engineering, mechanical structures and local environmental events which make partial canvas era-wipes interesting. These are intentionally speculative augmentation layers, not observed alien technology.

For each location below implement at least one substantial example per family, with two concrete implementation specs per family (48 initial ideas, prioritised by dependencies and cost). IDs are proposed stable feature identifiers. Where two examples share primitives, implement those primitives once.

## Integration architecture

Reuse [v2 source](https://github.com/techrote/techrote.github.io/blob/main/xenocean-v2.html): PARAMS/DEF/P/groupLocks/applyValues, LOOKS, `world` and cell attributes, plant and critter systems, current vectors, `SHOWCASE_EVENTS`, `PlayerAPI`, director admission limits, era lifecycle. Existing event API offers plant, seed, water, soil, erase, sun, blow, vortex, critter, era, param, palette controls. Introduce bounded validated operations rather than arbitrary script execution. Keep palette effects separate from simulation: current code uses plasma-wave derivatives for flow; preserve legacy mode, but allow independent physics fields driven by scene sources, deterministic simulation time and explicit flow controls, so LUT edits do not unexpectedly change a scientific-mode current.

### Shared building blocks (priority P0/P1)

- **ENV-GEOMETRY:** semantic material layers (ice, rock, regolith, sediment, optional machinery) with stable regions, ceiling/floor boundaries and per-region protected masks, normalized coordinates, local vent and inlet/outlet nodes, porous/passable regions, valid planting faces.
- **ENV-FIELDS:** low-resolution, bounded typed arrays for temperature, dissolved nutrient/mineral proxy, redox/chemical energy, light attenuation, velocity/flow potential; pressure/density fields as a later extension. Update with capped diffusion/advection/reaction work; interpolated rendering. No requirement for full Navier–Stokes. Sources and sinks must be explicit, with clear units (normalized first); no unconstrained growth or numeric instability.
- **ENV-ENERGY:** species preferences/traits (photonic vs chemical, cryogenic analogue, tolerance windows, substrate affinity, energy budget). Photosynthesis in lit scenarios; vent/chemical energy in dark scenes; all life is speculative. Keep existing unrestricted fantasy mode available; abiotic mode.
- **ENV-OPTICS:** depth-dependent extinction, scattering, particulate sprites, opacity/refractive displacement (optional WebGL2 plus Canvas fallback), directional illumination and bounded emissive bloom. Preserve pixel-art legibility, independent LUT editing, existing PBR fallback.
- **ENV-FLUIDS:** optional mass-accounted multi-state fluid engine described in TOI section, with distinct composition profiles for brine, hydrocarbon analogue and experimental water. Existing water/coolant behaviour remains available.
- **ENV-DEVICES:** reusable pumps, vents, valves, condensers, heaters/coolers, injectors, shutters, lamps, sluices and living scaffold nodes. A device has normalized position, finite rate, controls, energy proxy, effect radius and source/sink budget; no unbounded particles or free matter in closed-loop mode.
- **ENV-ERA-REGIONS:** new geographical disturbance system, not a change in meaning of `eraWipeFraction` (currently actor retirements in `crEraPlan`). Integrate with `crEraEnter` or scene scheduler, reuse director admission and cooldown caps, execute changes in bounded per-tick batches. See dedicated contract below.

## 1. Enceladus — vent gardens beneath ice

Scientific premise: strong evidence for subsurface saltwater and hydrothermal chemistry; vent locations and life are hypothetical. [NASA Cassini Enceladus](https://science.nasa.gov/mission/cassini/science/enceladus/), [hydrothermal activity](https://science.nasa.gov/missions/cassini/hydrothermal-activity/).

**REALISM**
- [ ] ENC-R1 Mineral chimney lifecycle: at seeded vent nodes emit locally heated mineral-rich fluid; advect a nutrient/solute field; precipitate chimney deposits in cooling zones, with capped deposition and erosion. Colonies prefer chemical gradients; no required sunlight.
- [ ] ENC-R2 Ice roof and saline stratification: immovable blue-white ceiling, cold sinking boundary current, warm rising jets and depth-darkened optics. Add granular suspended mineral flecks; distinguish mineral plumes from vacuum geysers (the scene is under ice).

**FLASHY**
- [ ] ENC-F1 Bioluminescent vent gardens: warm amber/copper chimneys, cool blue surroundings, gradient-responsive fluorescent tendrils and luminous drifters. Emission tied to chemical energy and colony vitality, not a whole-screen hue cycle.
- [ ] ENC-F2 Mineral fountain bloom: short synchronized pale plumes of silica-like particles, translucent curled convection and rippling light halos; burst rates and radius limited; leave dark negative space between vent complexes.

**MECHA**
- [ ] ENC-M1 Pressure relief/manifold network: cyclically open/close vent valves, switch active sources and route chemical-rich flow around established gardens; show visible actuator motion and local energy depletion/recharge.
- [ ] ENC-M2 Vent succession era-wipe: select a vent watershed (e.g. 12–22% habitat); taper old flow, erode/deactivate its damaged growth, redistribute mineral matter, activate an adjacent chimney and colonise with different species. Preserve ice, other vents and survivors.

## 2. Europa — subglacial abyss

Scientific premise: strong evidence for a saltwater ocean under ice; oxidant delivery and seafloor energy are plausible but not proven in detail. [NASA ocean worlds](https://science.nasa.gov/solar-system/ocean-worlds/).

**REALISM**
- [ ] EUR-R1 Fractured ice-water boundary: model irregular hanging ice ledges, frost accretion and local brine pockets, without implying photosynthetically useful sunlight through kilometres of ice. Fracture channels may carry a separately labelled oxidant proxy.
- [ ] EUR-R2 Redox niches: couple hypothetical upward reduced compounds and downward oxidant transport to localized chemical growth. Add sparse colonies and nutrient-limited drift, cold convective circulation, depth attenuation and slow particulate sedimentation.

**FLASHY**
- [ ] EUR-F1 Ice caustic probe: optional artificial exploration lamp projects refracted blue-white beams beneath the ice, with narrow scattering cones and moving caustic filaments, limited to the vicinity of the instrument.
- [ ] EUR-F2 Abyssal signalling: responsive cyan/violet bioluminescent pulses propagate along colonies and between shoals, delayed and attenuated with distance; leave most background nearly black.

**MECHA**
- [ ] EUR-M1 Tidal shear and fracture events: impose low-frequency oscillating stress/current, release small ice-like particles in unprotected regions, expose new anchoring niches. No arbitrary full-map terrain destruction.
- [ ] EUR-M2 Ice-margin succession: retreat or advance a bounded ice/fracture mask (e.g. 10–18% of habitat), displace local fauna, preserve protected reefs and replace cleared space with sparse recruits supplied by a new oxidant pulse. Add optional probe-controlled sluices.

## 3. Titan — Kraken Mare / hydrocarbon shoreline

Scientific premise: observed surface methane/ethane seas, cryogenic temperatures, nitrogen-rich atmosphere. Any hydrocarbon ecology is speculative and must not inherit terrestrial liquid-water metabolism uncritically. [NASA ocean worlds](https://science.nasa.gov/solar-system/ocean-worlds/).

**REALISM**
- [ ] TIT-R1 Hydrocarbon phase profile: separate fluid identity, cooler analogue temperature range, density/viscosity and wetting tuning; methane-rich rain and evaporation, vapour transport and condensation, reservoir budgets; ice/organic sediment banks, not Earthlike watery soil.
- [ ] TIT-R2 Shoreline geomorphology: sloped organic dunes, erosion/deposition at changing shore, depth-tinted dark seas, orange aerosol haze and rainfall shadows. Abiotic default option; hypothetical alternative-solvent biology must be explicitly enabled or marked.

**FLASHY**
- [ ] TIT-F1 Methane squall: dim amber clouds, sheets of fine rain and coherent shoreward wave/current pulses; wet mineral glints and delayed runoff, transparent enough to preserve ecosystem readability.
- [ ] TIT-F2 Cryogenic photonic reef: speculative violet/teal emissive membranes against a low-reflectance hydrocarbon sea; wave-distorted reflections and suspended organic snow; aesthetic mode, not evidence of life.

**MECHA**
- [ ] TIT-M1 Reservoir and cryogenic pumping network: interconnected basins, controlled channels and finite methane analogue inventories; pump/seal state changes visibly alter local flow and shoreline.
- [ ] TIT-M2 Monsoon / dune migration era-wipe: inundate or expose a selected coastal band (15–25%), relocate mobile animals or probes, convert or remove vulnerable local growth, carry eroded grains into bars and allow alternate cryogenic colonies or engineered constructs to occupy new shore. Preserve upland and deep habitats.

## 4A. Lua Facility — experimental lunar xenobiology facility (`lua-facility`)

Owner-confirmed split: Lua Facility preserves and expands the original experimental lunar facility, separate from dry Lua Crustdust below. [Dedicated facility implementation programme #21](https://github.com/techrote/techrote.github.io/issues/21) extends these core six specs with modular research chambers, local condition profiles, finite utilities, comparative trials, instrumentation and autonomous protocols. The existing LUA-* identifiers refer to the Facility core (tracked in #21), not new duplicate tasks. This is not a natural lunar sea or a request to add the Lua scripting language. NASA notes polar ice and no natural standing liquid water on the exposed lunar surface: [Moon facts](https://science.nasa.gov/moon/facts/), [lunar water](https://www.nasa.gov/general/is-there-water-on-the-moon-we-asked-a-nasa-scientist-episode-27/).

**REALISM**
- [ ] LUA-R1 Enclosed bioreactor: distinguish vacuum exterior, regolith floor, pressure vessel and insulated interior. Liquid and ecology confined to sealed vessel; optional extraction from polar ice inventory and measured tank mass budget. Local low gravity, with an explicitly artificial radial variant.
- [ ] LUA-R2 Regolith and thermal boundary: angular grains and dust, shadowed cold trap, heat exchanger, artificial illumination with programmable schedule. Exterior water analogue sublimation/escape only if deliberately exposed, with loss reported; no open lunar liquid ocean.

**FLASHY**
- [ ] LUA-F1 Illuminated specimen chambers: geometric panes, graphite/white regolith contrast, controlled axial/projector light shafts, high-contrast fluorescent engineered flora and articulated microfluidic pathways.
- [ ] LUA-F2 Frost/dew choreography: condenser crystals accrete during cool intervals, melt into suspended droplets, flow through pipes to nursery tanks and produce slow, clean optical pulses.

**MECHA**
- [ ] LUA-M1 Programmable microfluidic devices: pump, valves, movable gate, nutrient injector and timed light source with rate, budget and UI controls. Allow experimental bed layout and optional radial artificial-gravity mode using existing side/bottom banks.
- [ ] LUA-M2 Compartment experiment era-wipe: isolate one chamber (e.g. 1 of 4), drain it to a reservoir, retract/remove a bounded growth patch, reseed a new genome mix and refill; other chambers remain alive, with visibly staged phases and conserved fluid in closed mode.

## 4B. Lua Crustdust — dry lunar regolith ecology (`lua-crustdust`)

Owner-confirmed experimental non-liquid environment, with many burrowing creatures. [Dedicated Crustdust programme #22](https://github.com/techrote/techrote.github.io/issues/22) expands these six core specs into 12 detailed implementation specs and qualification cases. Fictional engineered dry-compatible organisms, not native lunar life; abiotic mode. Reuse existing Grubzilla, Quasarmole, Ionbadger, Orbitgrub, crExcavate, crMove, dig-role era and Burrowers' Dig event, but replace occasional grain swapping and sprite clipping with actual persistent excavation. Share this dry module with Facility's specimen chamber.

**REALISM**
- [ ] CRD-R1 Heterogeneous granular substrate: loose dust, compactable regolith, hard rock, excavation resistance, low-g impulses and bounded settling; coarse local support/compaction and protected bedrock. No natural water pools or atmospheric wind in vacuum.
- [ ] CRD-R2 Real tunnel excavation and dry energy: displace/carry/deposit solid grains with conserved inventories, valid actor footprint, persistent cavities, resource/collector-driven activation in lieu of water drinking or wet seed compilation; disable all autonomous liquid injection paths.

**FLASHY**
- [ ] CRD-F1 Strata, mineral flecks and low-g dust fountains: clear underground cutaway, particulate ejecta and bounded avalanches, light localized to synthetic colonies and surface collectors.
- [ ] CRD-F2 Conductive and vibrational networks: illuminated branches and signal pulses following actual connected architecture, resource/energy state and local digging/collapse sources; optional support/territory overlays.

**MECHA**
- [ ] CRD-M1 Specialised autonomous excavation, hauling, reinforcing and nursery roles: build actual tunnels/chambers, finite mineral/resource stores and stable architecture, keep old structures through successive actor eras. Bound search and actor work.
- [ ] CRD-M2 Local seismic succession: select a meaningful nest/tunnel watershed (10–25% eligible habitat), collapse unsupported portions using actual displaced material, expose new seams, migrate and re-colonise while preserving a refuge, old tunnels and protected landmarks. No global erasure.

## 5. TRAPPIST-1 e — hypothetical terminator ocean

Scientific premise: temperate rocky candidate, atmosphere/ocean unconfirmed; model assumes retained atmosphere and tidal locking. [NASA Webb overview](https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/).

**REALISM**
- [ ] TRP-R1 Stationary illumination gradient: red-dwarf spectral-inspired photosynthetic proxy, brighter star-facing region, diminishing PAR proxy with depth and toward night. This is a local slice across a hypothetical terminator, not daily sunrise/sunset on a tidally locked world.
- [ ] TRP-R2 Day-to-night heat transport: bounded thermal currents link warm and cold zones, with optional ice margin and condensation on cooler surfaces. Species respond to local light/temperature rather than global colour; no guaranteed atmosphere.

**FLASHY**
- [ ] TRP-F1 Crimson garden gradient: spectacular ruby/copper illumination on day side transitioning to twilight blues; distinct phototrophic pigment bands and deep bioluminescent colonies. Keep water movement and light transport independent.
- [ ] TRP-F2 Stellar flare response: occasional, bounded radiation/light disturbance with slow recovery, protective pigments and temporary bloom; labelled speculative local effect, not proven penetration into a deep ocean. Reduce-flash mode.

**MECHA**
- [ ] TRP-M1 Terminator environmental machinery: deploy adjustable shutters, thermal circulation loops and photovoltaic-inspired artificial structures to redistribute illumination and chemical resources; visible heat gradients and actuated elements.
- [ ] TRP-M2 Twilight-front succession: deliberately shift local temperature/light front (climate/transport event, not normal terminator motion); select a 12–20% transition strip, retire intolerant growth, retain adapted colonies, allow mobile actors to migrate, reseed from the surviving margin.

## 6. LHS 1140 b — hypothetical open ocean / ice margin

Scientific premise: water-rich interior is a supported but model-dependent interpretation; an exposed substellar ocean and ice cover are possible, not measured. Avoid assuming rocky contact everywhere because high-pressure ice may intervene. [Cadieux et al. 2024](https://arxiv.org/abs/2406.15136), [Damiano et al. 2024](https://arxiv.org/abs/2403.13265).

**REALISM**
- [ ] LHS-R1 Glacial-edge topology and ice phase: bright open patch, bounded ice front, freezing/melting driven by heat transport, brine/solute rejection proxy if enabled. Provide high-pressure-ice substrate analogue, local habitat depth configurable, no implication of a measured shoreline.
- [ ] LHS-R2 Substellar-to-ice circulation: source/sink driven horizontal transport and vertical overturn; dense colder fluid sinks in a physically-inspired approximation. Phototrophic growth favors lit open water; dark communities are chemically sustained if appropriate.

**FLASHY**
- [ ] LHS-F1 Ice-edge aurora-inspired scattering: translucent fractured ice with cyan/white shimmer, refracted beams from the exposed surface, blue and jade under-ice garden contrast. Optical effect only; no literal plasma inside water.
- [ ] LHS-F2 Bloom front: nutrient/current convergence concentrates luminous plankton into sinuous moving bands, rhythmic bloom and dissolution, with clear swimming channels and separately visible mature reefs.

**MECHA**
- [ ] LHS-M1 Thermal gates and glacial habitat engineering: energy-limited heaters, shutters and adjustable current deflectors carve temporary liquid corridors; record melt/freeze mass transfers and protect persistent anchor zones.
- [ ] LHS-M2 Advance/retreat era-wipe: move a selected ice-margin band (e.g. 15–25% habitat), freeze or melt eligible cells, shelter surviving actors in refugia, then recolonize newly exposed substrate from remaining seed banks. Preserve main open-water nursery and immovable geological boundaries.

## 7. TOI-270 d — critical-fluid envelope / alternate ocean hypotheses (flagship)

Scientific premise: the same JWST observations have motivated both a water-rich miscible-envelope interpretation and cooler Hycean/dark-Hycean alternatives. No distinct water surface, supercritical regime or life has been established. See [2025 interior alternatives](https://academic.oup.com/mnras/article/545/1/staf1969/8340351), [atmospheric composition and competing interpretations](https://doi.org/10.1051/0004-6361/202452192). The flagship scene intentionally explores the **hypothetical mixed-envelope / supercritical continuum** as a local pressure-temperature slice, not the entire planet's known structure.

**REALISM**
- [ ] TOI-R1 Fluid continuum without a hard shoreline: build a continuous density/composition field over depth, with hydrostatic-inspired pressure proxy, heat sources, temperature and dissolved constituent gradients. Smoothly interpolate liquid-like to gas-like density along a supercritical path; above critical conditions use one fluid state, no material meniscus, no discrete interface/buoyancy jump. Keep an explicitly separate subcritical variant that *can* contain two phases and an interface. Use suspended particles and optional floating scaffolds, no compulsory rocky seabed.
- [ ] TOI-R2 Reversible multiphase cycle: implement bounded evaporation/vapour advection/condensation and optional freeze/melt for other locations, plus single-phase supercritical branch. Thermal and density-driven convection, miscible constituent mixing and gentle stratification. Include a debug phase diagram and per-column mass, density, heat/temperature and pressure proxy readouts. Do not treat supercriticality as merely fast-moving steam.

**FLASHY**
- [ ] TOI-F1 Critical opalescence and disappearing meniscus: user-supplied supercritical CO2 screenshots show a round inspection viewport with a visible horizontal liquid/gas boundary, pale billowing clouds, fine white particulate-like scattering, followed by more diffuse, turbulent-looking whiteness. Recreate the *visual evolution* in an optional experimental viewport, using density-gradient-driven multiscale scattering near a critical region, broad soft plumes, tiny correlated bright fluctuations, refractive wavering and progressive loss of interface on a valid heating/compression path. Near-critical effects should peak near the transition and relax away from it, not be permanent dense fog.
- [ ] TOI-F2 Gradient-driven luminous suspension: deep blue/graphite density gradients, amber/violet filaments in shear layers, clouds of luminous passive tracer particles and speculative floating machine colonies moving with convection, spectral changes at phase fronts only where phases actually coexist. Optional unlit abiotic view and reduced-effect mode.

**MECHA**
- [ ] TOI-M1 Thermal/pressure front machine: staged heater/cooler, compression/expansion proxy and condenser/reflux loop, controlled with a normalized pressure/temperature path and finite budgets. User can paint a local perturbation, watch a dense patch expand, see vapour return and condense on a subcritical cold surface, then traverse a continuous supercritical path. Device UI shows regime and source/sink accounting; do not offer real high-pressure apparatus construction instructions.
- [ ] TOI-M2 Convective overturn era-wipe: select a soft-edged circulation cell (e.g. 15–25% habitat), ramp thermal input, drive buoyant plume and return flow, dissolve or disperse only eligible local colonies/aggregates, transport conserved fluid and solutes into neighbouring reservoirs, then nucleate new suspended structures in the altered gradient. Keep neighbouring cohorts and landmarks; never carve a hard rectangular void or global liquid plane into the continuum. Alternate era: cooling-induced localized condensation in a separate subcritical branch, with droplet return and gradual regrowth.

### TOI fluid solver / reusable water–vapour–condensate contract

Take conceptual inspiration from CyberSand's water/steam/condensate material cycle; [existing CyberSand deepworks exhibition](https://github.com/techrote/cybersand/blob/7a15691a7c537d07ff10a1bc4da9d46491c0b9d6/godot/scripts/exhibition/deepworks_exhibits.gd) exposes STEAM and a condensate-drain demonstration. Before implementation inspect the current CyberSand water solver/material rules for transferable mechanisms. Port concepts, not engine-specific Godot/native code or assumed exact thermodynamics.

Current Xenocean coolantTick inserts WATER below a target and destroys randomly sampled WATER above an evaporation band. Implement a separate optional phase module with explicit mass-conserving transfers:
1. Distinguish persistent species/composition from phase, and include temperature, pressure/density proxy and energy bookkeeping. Start with dimensionless tables, bounded transport and coarse fields, not an expensive per-pixel EOS. Suggested typed arrays for liquid mass, vapour mass, single-fluid total density/composition, temperature and optional condensed/solid reservoir; mutually exclusive accounting rules avoid counting the same water twice. Treat subcritical gas/liquid as separate reservoirs; condensation is vapour-to-liquid transfer (droplets are representation, not additional mass).
2. Phase changes depend on local T/P/composition and hysteresis/limited kinetics, not random deletion. In subcritical mode, evaporation consumes latent-heat proxy, condensation releases it; vapour advects/diffuses with buoyancy, condenses on colder surfaces, drains/recirculates. Ice optional. Account for transfers to and from reservoirs, moisture, any actor use, sources and sinks. Legacy trickle/rain/evaporation must be disabled or explicitly accounted in closed-loop experiments.
3. In single-fluid supercritical mode, density may change continuously with T/P/composition, no vapour/liquid conversion or hard interface. Represent buoyancy from density gradients and optional viscosity/diffusivity variation. In multicomponent H2/H2O conditions use explicitly illustrative mixture phase curves, not pure CO2 or water critical coordinates as the actual planetary threshold. Maintain continuous mass across regime transition and avoid artificial latent heat above criticality.
4. Separate fluid simulation from rendering: normal-density view, density/temperature/phase diagnostic, optional opalescent optical approximation, scatter near steep correlated density fluctuations, bounded spatial noise driven by phase state, no unphysical always-white opacity.
5. Suggested development cases:
   - A: sealed subcritical vessel, equilibrium liquid/vapour interface, warm bottom, cold roof, visible condensation and rain return.
   - B: CO2-inspired demonstration, normalized path around/through critical region, disappearing interface, temporary opalescence and returning interface only on re-entering a two-phase region. Reference: [Poliakoff & King, Phenomenal fluids](https://www.nature.com/articles/35084292). For a pure CO2 illustrative mode only, critical point approximately 31°C/74 bar; pure water approximately 374°C/221 bar. These are not TOI-270 d mixture parameters.
   - C: mixed envelope, smooth deep-to-upper density change, convection and persistent one-phase state in supercritical region.
   - D: hypothetical cooler dark-Hycean variant, a separate stable liquid interface with vapour cycle.
6. Qualification: closed-box mass balance error below 0.5% of initial fluid mass over 10,000 ticks (or tighter implementation-specific justified tolerance); open-box residual reconciles documented fluxes; bounded T/P proxies and positive finite masses, no negative/NaN values; subcritical interface test versus continuum no-hard-interface test; capped computation, low-resolution fallback and reproducible visual witness. Document approximation boundaries and avoid calling this a quantitatively valid planetary EOS.

## Spatial era-wipe / ecological succession contract (P1)

Each MECHA example needs geographically selective, gradual choreography; the current era system retires actors across the population and is not a spatial wipe. Preserve that legacy control and expose a new independently configurable region disturbance fraction, intensity, transition duration, recovery, protected-region policy, seed-bank survival and event budget.

- Suggested initial controls: region fraction 0.10–0.25 of eligible habitat area; max affected 0.35 by default; transition 8–20 simulated seconds and recovery 15–45 seconds; soft boundaries; event/cooldown caps. Defaults per scene in catalogue; count actual changed cells separately from selected area and actor retirement. Clamp on small grids and validate against protected masks; never overwrite immovable terrain or a user's locked sanctuary.
- Each event should run preview -> ramp/perturb -> transport/retire or transform -> seed/regrow -> settle; use existing role-aware actor scheduling only as appropriate, permit migration and preserve surviving populations. Selection should prefer meaningful regions (vent watersheds, ice bands, shores, chambers, thermal fronts, circulation cells), not arbitrary rectangles. Protect an explicitly designated persistent region; no global reset. Disallow duplicate or conflicting active local events and cap cells touched/tick. Expose per-event region footprint and budgets for inspection.
- Matter/energy accounting: transfer/precipitate/dissolve/evaporate/retire via the relevant model; no mass deletion disguised as a phase change. Intentional abstraction or deliberate external sink is labelled. Do not restore objects over live protected material. Cleanup cancelled events when switching scenes.
- User controls: REALISM, FLASHY, MECHA independently toggleable; MECHA energy/intensity, local event trigger and automation rate; manual local erase remains separate. Reduced-flash mode, pause, slow motion and reset should work. Existing Director may integrate new definitions while respecting its concurrency/cooldown limits, and should not overwrite locked parameter groups.

## Delivery order and acceptance

- [ ] P0: scene loader (#19), shared geometry/regions, environmental fields, optics, data-driven sources and event lifecycle hooks. Deliver baseline distinct scenes and abiotic mode before complex additions.
- [ ] P1: regional era disturbances, common vents/pumps/lighting/ice, chemical/thermal coupling; implement and demonstrate at least one REALISM + one FLASHY + one MECHA feature per location (24 minimum implemented features).
- [ ] P1 flagship: deliver TOI phase test cases A–D and integrate TOI-R1/R2, F1/F2 and M1/M2 as actual interactive demonstrations, with mass accounting and continuous density rendering. May begin the standalone phase prototype alongside P0.
- [ ] P2: expand to second feature per category/location, all 48 core candidates tracked here; the dedicated Lua issues expand these core items into 12 specs per Lua scene (overlap is intentional, not additive duplicate delivery); profile and refine complexity, feature combinations, optional custom scene export.
- [ ] Verify all eight scenes and each category with paired screenshot(s) and a short recording demonstrating its effect, including before/during/after geographically bounded era-wipes; verify unaffected regions, valid surviving actors, no full-world reboot, conserved fluid where selected and low-memory/performance fallback. Test Firefox/Chromium and mobile with WebGL2 unavailable; compare frame/tick timings and memory against v2 baseline at several grid sizes. Record actual measured results and unresolved approximations; no completion claim from a static mockup.

The screenshots were supplied by the owner as visual inspiration, not evidence that TOI-270 d has the same phase behaviour or composition as a laboratory CO2 cell. Reference their observable interface, plume and scattering morphology; do not require reproducing their hardware or identifying their precise state sequence from two still images.

## Dedicated Lua workstreams and shared integration

- [#21 Lua Facility](https://github.com/techrote/techrote.github.io/issues/21): controlled lunar laboratory, chamber isolation, local parameters, utility devices, experiment protocols and instrumentation. Integrate the dry specimen chamber and TOI phase laboratory via shared interfaces.
- [#22 Lua Crustdust](https://github.com/techrote/techrote.github.io/issues/22): dry environment, excavation/transport/compaction/support, dry resource metabolism, persistent architecture and regional seismic succession. Export a reusable dry-region adapter for Facility.
- Both require #19's scene contract; neither needs to block the first version of the other. Develop shared geometry/region masks, field APIs, devices, dry policy, director/era admission and accounting once. Generic water-based events must be constrained in dry regions and prevented from crossing Facility containment boundaries. Dedicated issues provide deeper implementation/qualification requirements; parent checkboxes remain high-level coverage markers, not duplicate work.

