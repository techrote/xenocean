# Living Worlds organism system

`env/organisms.js` adds reusable intelligence to the existing native creature engine. It does not introduce another actor simulation. Native species, silhouettes, movement, collision, grazing, hunting and population caps remain authoritative.

The module is enabled by `scene.env.living.enabled`. Historical scenes retain their original behaviour until the user explicitly enables living intelligence. Loading a scene resets temporary organism state and restores that scene's settings.

## Observable behaviour

Decisions combine a species profile, actual local material conditions, nearby organisms and persistent internal state. Perception refreshes approximately five to six times per simulated second, while intentions usually persist for several seconds. A meaningful obstacle, an alarm, arriving at a destination or a change of activity invalidates an intention.

| Capability | Implemented effect |
|---|---|
| Social movement | Cohesion, alignment, personal space, compatible mixed-family association and limited cleaner/host following. Separated schools retain a twelve-second last-seen location and can physically reform. |
| Current response | Senses actual native liquid velocity; downstream drifters are carried while upstream profiles steer against it. |
| Habitat awareness | Checks current material geometry, depth preference, plant/terrain shelter, floor proximity and ecological region access. |
| Wet refuge | Searches a bounded local lattice and validates every connecting segment against real terrain. An isolated wet point across a wall is not accepted as a route. |
| Resource seeking | Nutrient or chemical-resource gradients affect feeding destinations. A sixty-second memory retains actually observed feeding patches; local depletion prompts a longer exploratory trip. Feeding consumes the existing environmental field. Photosymbiotic profiles additionally require local illumination. |
| Internal state | Hunger affects feeding; fatigue affects rest; disturbance and nearby threats affect avoidance and shelter. Activity commitments prevent rapid switching. Stable individual boldness, sociability and exploration vary responses within a species. |
| Animation | Existing tails, fins, bells, flexible bodies and articulated companions respond to smoothed propulsion effort. Collision silhouettes remain unchanged. |
| Optional lifecycle | A nourished native organism can produce a native offspring at a valid nearby footprint. Reserve maintenance and starvation matter when this experiment is enabled. |

The sixteen Critter Cove companions retain individual identities. Seahorses revisit a small kelp territory; the clown family alternates home/hover/browse routines and associates across species; guppies form mobile schools; nanosharks inspect and patrol without gaining a compulsory predatory role; puffer fish and decactopuses seek shelter when disturbed; loaches and catfish favour the lower habitat; mossball fish combine light-sensitive feeding and current-following drift. Crawlers use the existing supported walking path.

The four original Living Worlds species use the same profile interface: ribbonrays associate with pelagic schools, lanternbells filter suspended resources, siltcombs forage near the substrate and currentmenders combine chemical-resource seeking with physical pumping supplied by `living-physics.js`.

## Controls and comparison semantics

| Control | Enabled | Disabled |
|---|---|---|
| Living intelligence | Applies profiles and persistent state in the selected world. | Returns creature steering to the historical native system. State is dormant until enabled or reset by a scene change. |
| Social behaviour | Applies the new bounded neighbour-based association, separation and following. | Clears cached social steering immediately. Historical native social routines are bypassed for actors still using living intelligence. Threat sensing remains part of environmental sensing. |
| Environmental sensing | Reads actual liquid flow, occupancy, disturbances, shelter and obstacles. | Removes new flow response, refuge and disturbance responses. Native collision and ecological region restrictions still apply. |
| Resource behaviour | Seeks and consumes environmental resources; native meals also reduce appetite. | Stops the new field-resource sink and resource-driven activity decisions. Existing native material grazing and hunting retain their own controls. |
| Ecological lifecycle | Enables reserve maintenance, resource-sensitive survival and bounded native reproduction. | Disables those additional lifecycle mechanisms. Existing native age limits, removal and recruitment remain in place. |

A pending home trip yields to complete feeding/rest cycles, then resumes. Remembered food is not remotely re-sampled: returning to an exhausted patch can invalidate the memory. Resource search and school reunion retain bounded local planning and can still fail at large obstacles.

The physical wake, sediment and resource-transport controls belong to `living-physics.js` and are independent. Sensing can be enabled with wakes disabled, or wakes can be enabled with sensing disabled.

Disabling resources while leaving lifecycle enabled is a deliberate withdrawal of the additional environmental resource supply. Existing native grazing and hunting remain available, so this is not an absolutely food-free world. For a population experiment with no external recruits, set the existing native recruitment parameter `crSpawn` and outbreak recruitment parameter `crOutbreakShare` to zero. Scene-authored nutrient supplies are finite, explicit field sources.

## Reusable profile contract

A native species can supply `livingProfile`. Existing species receive a profile from their identity, locomotion and ecological category. Setting `livingProfile: false` opts a species out.

```js
livingProfile: {
  role: 'filter',
  family: 'lantern',
  social: 0.12,
  flow: 0.9,
  forage: 'nutrient',
  wake: 'pulse',
  impulse: 0.25,
  sediment: 'none',
  shelter: 0.3,
  curiosity: 0.1,
  territory: 0.0,
  rest: 0.4,
  depth: [0.26, 0.84],
  period: 9
}
```

Roles provide defaults; independently supplied fields override them. Supported defaults include school, grazer, filter, scavenger, patrol, shelter, engineer, burrower and symbiont. `family` describes social compatibility, not a separate actor type. `flow` is signed, with positive values favouring downstream movement. The physical module consumes `wake`, `impulse` and `sediment` from the same profile.

`forage: 'detritus'` currently means substrate-associated nutrient foraging. It does **not** imply an independently simulated detritus material or calibrated detrital food web. `forage: 'photo'` couples nutrient uptake to local light. `forage: 'chem'` consumes the existing chemical field. These are dimensionless ecological behaviours.

`forage: 'none'` disables the new dissolved-field food pathway, including its goals and patch memory. Native material diets still apply. Nibblebyte (`mossmunch`) uses this setting as a dedicated native tissue grazer, complementing dissolved-resource filterers; genuine paid aquatic tissue can still supply its reserve through successful native contact. Historical species lifespan and native grazing remain authoritative.

## Integration and bounded work

The core invokes explicit extension points after creating the native spatial buckets, after native steering and after movement. No organism implementation wraps or reassigns global creature functions.

```text
envOrganisms.beginTick(dt)
envOrganisms.steer(actor, dt)
envOrganisms.afterMove(actor, dt)
envOrganisms.pose(actor)
```

The organism module builds a compact typed-array index over native actors. It samples at most 72 candidates per decision. Nonempty spatial cells are visited in round-robin order, and each cell's contiguous candidate window rotates between decisions. This avoids a dense first cell or a fixed linked-list head permanently excluding actors later in that cell.

Wet-refuge, obstructed territorial return, local escape and reunion planning share at most 128 lattice nodes per query and 512 per simulation tick across the population. The search has a local reach of roughly 32 cells and caches a route. It does not run a full-grid search for each organism. Ordinary goals use bounded local proposals and several-second commitments. Eight recent actual locations and a short blocked-goal memory discourage repeated dead ends. Exploration retains a more distant direction without sensing or searching the whole grid. Cached routes are invalidated when native terrain blocks the next segment. A persistent tangential detour can take a necessary initial step away from home and reverses at a local dead end; its search budget remains unchanged. Quieter-water escape can search around a short obstruction even when immediate disturbance probes have no gradient. If a territorial resident is displaced far from its remembered home, it retains the return task until arrival or a biological/emergency interruption and approaches through local intermediate goals, each checked against the actual terrain. The normal hot path does not create arrays or objects for each query; actor state and occasional refuge routes are allocated when needed.

Hard obstacles use the native exact hard-box test, with centre/tip checks for protected cells, plants and ecological access. Segment checks advance at most one cell per sample. Social and threat perception also obey ecological region access and a bounded visibility ray, so adjacent residents cannot attract or alarm each other through an opaque divider. A gentle depth and edge preference prevents social alignment from continually pressing a school against the tank boundary. This is a conservative planning approximation; the existing movement collision code makes the final decision.

The public module API is available as `XO.ENV.modules.organisms` for laboratory tooling:

| API | Purpose |
|---|---|
| `config` / `options` | Current independent switches. |
| `setOption(key, boolean)` | Changes one switch and clears its stale influence. |
| `setConfig(patch)` | Applies several switches. |
| `isActive()` | Reports whether living intelligence currently applies. |
| `profileFor(species)` | Returns the composed, immutable species profile. |
| `inspect(actorOrId)` | Returns readable species, activity, state, local conditions and route information. |
| `nearest(x, y, radius)` | Returns a non-destructive inspection of the nearest resident. |
| `snapshot()` | Population, activity, resource ledger and bounded-work diagnostics. |

Integer organism IDs are stable within a loaded world and reset on scene change. They are observation handles, not persistent cross-scene identities.

## Native grid resizing

Native grid reconstruction is bracketed by `beforeGridRemap(metadata)` and `afterGridRemap(metadata)`. These internal hooks preserve the same living state, personality, appetite and finite reserves for actors retained by the native core. Home anchors translate by the exact native offset and clamp to the same full-footprint bounds as native actors. Food and school memories translate while their remembered location remains in the retained grid; cropped locations are forgotten. Recent-place memory stays bounded to eight observations.

Cached local routes, native food-cell indices and geometric steering vectors are invalidated before the next decision. Resize motion is not counted as animal propulsion. Actors actually removed by native pruning export their remaining reserve exactly once; an actor merely clamped to the new edge keeps its reserve. Disabled living intelligence keeps its dormant state across a resize. An ordinary fresh allocation or scene change still resets the organism episode.

These hooks preserve the organism-specific account. They do not redefine the historical field-reallocation policy or claim that changing the simulation grid is physically identical to resizing only the display. The clean exhibition layout can resize the display without changing the native grid.

## Resource accounting

Resource consumption measures the existing field's actual stored Float32 change, rather than subtracting a requested amount from an unrelated meter. A one-ULP correction rounds toward no exchange if storing a result would exceed the available reserve or rate budget. At ordinary feeding, up to 70% of consumed resource enters an organism reserve and the remainder is recorded as respiration. Reserves are capped; excess assimilation is also recorded as respiration. Native material meals satisfy hunger through their existing successful native interaction, including when the native energy meter is capped, without charging the resource field again. Living grazers reuse the native bounded food sample to reach edible tissue; actual movement, material removal and energy credit remain native. Only a paid aquatic-flora cell carries additional organic resource: its exact stored amount transfers once from the flora ledger, with at most 70% assimilated and the remainder respired. This does not withdraw the resource field again. Historical or unowned plant pixels carry no invented organic reserve.

The field-resource switch controls field uptake only. Native grazing retains its own controls, and exact paid-tissue transfers can support the optional lifecycle even while field feeding is disabled. Reproduction still requires actual reserves, age, energy, appetite, a legal footprint and population capacity.

Native scene admissions and external recruitment import an explicit initial reserve. Optional reproduction transfers 0.16 reserve to the child, removes 0.20 from the parent and records the 0.04 difference as reproduction respiration. Parent and child split the parent's native energy. Local admission uses the same native species, full footprint, region policy and population limits.

On retirement, the lifecycle experiment returns as much remaining reserve as the local nutrient field can accept. Unaccepted or non-lifecycle retirements are recorded as exported organic reserve. The organism ledger therefore exposes:

```text
initial reserve + field resource uptake + paid native tissue uptake
  = current reserve + respiration + exported reserve + returned nutrient
```

`snapshot().reserveResidual` reports the numerical residual for this specific account. It is not a claim that the entire historical sandbox conserves biomass or thermodynamic energy. The original material and microecology systems maintain their own accounts and transformations.

## Qualification and limits

`node xenocean-src/tests/living-organisms.test.mjs` runs the actual extracted native creature code with a deterministic material fixture. It checks profile differences, real trajectory changes, both reachable and sealed-wall refuge cases, actual resource depletion, independent switches, protection, commitment hysteresis, dense-sample fairness, native reproduction, scene cleanup and 120-actor sustained numerical robustness.

`xenocean-src/tests/living-organisms-browser.mjs` runs a generated standalone in Chromium or Firefox. It compares matched real trajectories with social/sensing/resource mechanisms enabled and disabled, exercises an extended exhibition, checks state and protected cells, and records separately instrumented component costs. It records the tested HTML's SHA-256 and renderer. Software-rendered browser measurements are not physical GPU qualification.

`tools/qualification/living-dense-observer.mjs` adds an optional observer to the complete-product dense fixture. It records actual per-organism decisions, movement, activity, social exposure and alarm. A separate geometric visibility audit looks for compatible nearby residents that remain repeatedly unnoticed. The audit runs only in the diagnostic trial; its additional work is excluded from performance comparisons. Its opportunity count is a conservative same-region visibility check, not a claim to expose every identity visited by the production sampler.

`xenocean-src/tests/living-lifecycle-browser.mjs` runs a longer complete-product comparison without accelerating biological rates. In the recorded 1,200-second Chromium checkpoint experiment, the same sixteen initial flagship residents developed into 35 living residents with nineteen managed births when additional resources were available. With that resource behaviour disabled, three residents remained, with thirteen deaths and no managed births. Native ordinary and outbreak recruitment were disabled in both trials; native grazing remained possible. The organism reserve account closed to about `1.4e-12` in the fed case. These are observed outcomes of that seed and checkpoint, not a guarantee of equilibrium or a claim that every scene has the same balance. See [the lifecycle checkpoint evidence](../docs/living-002/organism-lifecycle-chromium.json).

The later `living-succession-browser.mjs` campaign extends the comparison to three paired habitat/seed conditions and a recovery intervention, retaining each candidate's exact identity in `docs/living-003/A-ECOLOGY-CHECKPOINT-4.md`. Fresh wake/response replays, real grown-tissue feeding, native resize continuity and uninterrupted authored native grazing have separate browser harnesses and receipts. The ordinary-cast grazing proof and its finite native lifespan limit are documented in `docs/living-003/A-CHECKPOINT-9.md`.

The system is an illustrative artificial-life simulation. It does not claim globally optimal navigation, physically calibrated animal energetics, accurate taxonomy, complete food-web closure or guaranteed equilibrium. Local searches can fail when useful water lies beyond their bounded reach. Conservative geometry can reject a narrow opening that an exact silhouette might fit. Long-term reproduction, succession and extinction remain experimental; relaxed exhibition defaults leave the additional lifecycle switch off.
