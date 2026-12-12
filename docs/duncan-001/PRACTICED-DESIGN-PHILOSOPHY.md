<!-- Practiced design reference, copied from issue #26. Update intentionally; preserve the original owner-feedback record. -->

# Xenocean — practiced design philosophy and generic tuning programme

**Owner-feedback record:** 12 December 2026 UTC.  
**Priority:** P1 design authority; P0 preservation/source reconciliation of the accepted exhibit, then prioritize high-value generic fixes promptly.  
**Status:** Open implementation and design-reference issue. Not a claim that generic Xenocean has been tuned or that the exhibit is fully qualified.  
**Scope:** The ordinary Xenocean/xenotank experience, with Duncan's Barbershop Fishtank as a worked example and regression oracle, not a prescription to make all habitats identical.  
**Related:** [Bespoke exhibit PR #25](https://github.com/techrote/xenocean/pull/25).

The owner's final response to v20 was **"Ok that'll do."** Preserve that exact artifact before improving anything else. This is acceptance of the practical exhibit iteration, not blanket approval of every algorithm, all historical tests, or an authorization to bypass repository admission. The purpose of this record is to prevent the next implementer from making the owner repeat the same corrections through another twenty revisions.

## Contents

1. **Authority and provenance** — Identify the accepted artifact, actual repository state, evidence and limitations.
2. **What the owner is trying to achieve** — Separate explicit requirements from the inferred experience and aesthetic.
3. **The tuning history and adverse evidence** — Preserve the causal lessons of the successive failed and improved approaches.
4. **A general behavioural architecture** — Persistent intent, activity cycles, pacing, transitions, awareness and species identity.
5. **Locomotion, animation and encounter semantics** — Stop twitching, detached pixels, collision-induced turns and fake activity.
6. **Species-specific worked examples** — Crayfish, shrimp, shoalers and cuttlefish, including the compromises that actually worked.
7. **Environment as an ecological stage** — Layered vegetation and fluid, substrate, visual coherence and growth.
8. **Resize, state continuity and presentation** — Preserve a living habitat rather than rebuild a rectangular toy.
9. **Generic adoption and source reconciliation** — Ordered implementation plan, scope boundaries and risks.
10. **Qualification and decision-making discipline** — Instrument actual outcomes, inspect the real product and avoid overcorrection.
11. **Subsequent owner observation** — Dynamic resting sites, independent destinations, personal space and graded shrimp–shoal interaction.

## 1. Authority and provenance

### Frozen, owner-accepted exhibit

- [Exact v20 standalone HTML — immutable reference](https://github.com/techrote/xenocean/blob/c2a2c27ea1dcb1aa75190fd2831e93b352dbc628/docs/duncan-001/reference/xenocean-duncans-barbershop-v20.html)
- Preservation commit: `c2a2c27ea1dcb1aa75190fd2831e93b352dbc628`, on `feature/duncans-barbershop-fishtank-001`.
- Exact file length: 1,531,353 bytes.
- SHA-256: `29e9a5496043d091c80e80525b0329693aee02b1fc2ca0cac89208cbd46eeed1`.
- Git blob SHA: `9e44c018038831384d30067ec7c7d1c474780f47` (verified against the local accepted file and the committed file).
- Embedded product revision: `Duncan-20-natural-sandbanks-lively-shrimp`. The leading HTML comment still refers to the earlier v19 local revision; do not silently "fix" this in the frozen reference. Correct metadata in future canonical builds.
- The actual pre-preservation branch head was `e34caa0ce56a623f9143ad622cf40f8dbd3fdba1`. PR #25's description still identifies an older candidate (`06e401af...`) and an earlier six-shoaler exhibit. Do not confuse these with v20.
- Original bespoke base: merged Plasma Grove `15a65cedb819e86962880b6740a788c667be4659`. The standalone embeds additional lineage identifiers; these are provenance claims, not proof that its source tree is already reconciled.
- v3–v20 were primarily successive local edits to a generated standalone. Preservation is **not** a source reconciliation, an updated canonical evaluator, a deployment, or a mainline merge. The generated artifact must not become the sole maintainable source.
- The comparative local v2-to-v20 module inspection identifies changes in the native/core portion, scenes.js, living-species.js, living-flora.js, scenes-living.js and living-flora-ui.js. Use this as a map for reconciliation, not as an exhaustive git diff against the live branch.

### Evidence vocabulary

"Owner observed" means feedback from actually viewing/using the exhibit. "Reported test" means a result reported during the iterative sessions; inspect retained artifacts/scripts before treating it as reproduced qualification. "Inspected" means visible in the archived v20 implementation. "Inferred" is a design conclusion derived from the pattern of feedback, not a literal owner instruction. "Proposed" means a recommendation requiring future implementation or qualification.

The archive is verified now. Prior v20 runtime testing was reported as Chromium at 192×120 and 384×240 with four consecutive grid remaps, no reported runtime errors, terrain clipping or rapid shrimp reversals; pursuit was not exercised in that run. Test scripts used explicit simulation stepping, not a long-duration normal real-time presentation performance benchmark. Do not extrapolate those results to Windows Firefox, GPU framerate, all historical scenes, all seeds or multi-hour reliability. Visual approval is particularly important here because several technically passing earlier versions were unacceptable in use.

## 2. What the owner is trying to achieve

### Explicit intent

The project is a **living digital aquarium**, not an animated movement preview or a showcase of how many mechanics can fire per minute. The owner explicitly requested that creatures rest and relax, that activity feel calm with interesting moments, and that there be "real cycles or progressive behaviour" instead of random, skittish movement. They also objected when an attempted correction made the crayfish virtually frozen and shrimp "zombified". Both endpoints are unacceptable.

The desired aquarium has believable, differentiated animals; visible and understandable interactions with the environment; independent, freely circulating luminous coolant; healthy, substantial vegetation; a visually coherent pixel-art style; a naturally contoured substrate; and graceful resize continuity. It should be pleasant to watch for sustained periods in a shop/display setting, not just superficially impressive in a five-second demo.

The specific Duncan cast settled on a copper crayfish as default, a selectable pearl cuttlefish, three differently tinted shrimp and 24 silver-blue fish in two schools. The final crayfish is near the original v8 scale (v13 artwork 60×25, v8 approximately 59×22), not the exaggerated 122×56 or 90×34 versions. Duncan's dimensions/counts/colors are **local content decisions**, not default requirements for every xenotank.

### Inferred design philosophy (explicitly distinguished from literal requests)

**The target is composed vitality.** Life should be perceived through recognizable intentions, rhythmic variation, individual temperament and a succession of meaningful events. Calm is the baseline, not a permanent absence of motion. Activity acquires meaning through contrast: a quiet animal noticing another, crossing a region, exploring a patch, digging, or briefly chasing something is more interesting than the same action repeated continuously.

**Naturalism is about internal consistency, not zoological literalism.** The world is speculative plasma/coolant pixel art. Do not insist on fully submerged real-world water or exact biological mechanisms if they undermine the actual experience. Conversely, the speculative setting is not an excuse for arbitrary motor behavior. An animal should look as if it has a reason to move and a plausible way to move.

**Readability outranks raw simulation intensity.** Visual contact, silhouettes, meaningful facing, leg and claw poses, coherent shoals and visible material movement matter more than a numeric counter reporting activity. The owner did not ask for an AI demonstration, a rigid-body solver demo, or an ecology that must visibly execute every subsystem. Systems may remain available without being constantly activated.

**Preserve good aspects while solving the particular defect.** Many complaints targeted one dimension (size, speed, orientation, digging, visual styling, or resize). Treat those as independently adjustable axes. Do not compensate for excessive turning by immobilizing the entire creature, or for snagging on grains by flattening all terrain. The acceptable solution usually lies between rejected extremes, not in replacing one extreme with its opposite.

**A habitat is an authored composition and a continuing state.** The user repeatedly rejected choices that made scenes look artificial, even when those choices simplified the implementation. Environment design is part of the product. A flat floor might make a collision fixture simple, but it is not a satisfactory aquarium aesthetic. Resizing must preserve the resident life and previous changes rather than treating the habitat as disposable.

## 3. The tuning history and adverse evidence

The following is the practical history, retained because knowing **why** a choice failed is as valuable as seeing the final code.

| Stage | Owner observation / requested change | Intervention and result / lesson |
|---|---|---|
| Initial exhibit / v1–v2 | A few luminous inhabitants, restrained exhibit, coolant rather than unnecessary full water. Shrimp and crayfish looked low-effort; shrimp twitchy, crayfish too slow to interact. More suspended coolant. | Native curated cast, selectable centerpiece, safe actor substitution, actual prey awareness and evasive movement. The original sparse real coolant was increased and distributed. A good environment is not sufficient if creatures feel lifeless or generic. |
| v3–v5 | More shoalers, longer shrimp excursions, cuttlefish too stationary, movement repetitive. Wanted crayfish disturbing sand, cuttlefish circulating coolant, one green scribble rather than many. Fish stuck at substrate and moved in lines; smoothness/FPS regressed. Animation gaps. | Added species-specific intent, material transfers, current following and longer bursts. Per-pixel deformation and repeatedly recomputed individual navigation were insufficient; they could introduce visual fragmentation and cost. |
| v6–v7 | Fish should be grouped into two shoals, spaced farther apart; crayfish should primarily live on the bottom with occasional pursuit. Broken sprite still visible. | Shared shoal field and persistent clearance routes, reduced duplicate generic navigation. v7 had 18 fish; fixed oval slots around a central fish were visually obvious and rejected. Connected crayfish poses and bounded excursions were added, but the screenshot actually showed the cuttlefish. |
| v8 | Few plants at startup, growth apparently impeded, one central fish surrounded by a nearly perfect ring. Proposed separate compositable layers so coolant flows through foliage. | Separate rooted vegetation occupancy, physical grid kept for coolant/terrain, transparent composition, substantial initial planting and growth. Replaced formation slots with a loose flock. This is the key architectural breakthrough to consider for ordinary tanks. |
| v9–v10 | Vary shoal speed, speed up near other critters, shrimp catch on edges; want larger crayfish with visible claw. Broken sprite persisted, dirt not visibly thrown, green multi-trail effect returned. | Added group surge, edge avoidance, revised sprites and corrected cuttlefish connected-frame animation. Earlier candidate scaled the crayfish excessively; large rectangle collisions impeded placement. More substantive sand transfer and single Aurora trace attempted. Syntax checks alone did not establish visual quality. |
| v11–v12 | Repeated insistence on a ground-oriented crayfish with a big claw. Then owner identified the source of confusion: the default remained cuttlefish. Requested crayfish default, ~1.5× v8 size, actual sustained swimming pursuit rather than a jump. | Changed default, authored 90×34 frames, target-tracking swim, stronger floor patrol. Important: compare the actual displayed species with the report; state selected centerpiece in the build and tests. Do not treat an earlier assumption about the user's nomenclature as evidence. |
| v13 | Oversized crayfish looked like a silly cartoon and clashed with everything else. Reduce to v8-like scale and completely re-author it. | Native 60×25 naturalistic copper/tan artwork, not an external concept sheet. The owner explicitly rejected delivering a detached generated image instead of implementing the change in-game. |
| v14–v15 | Crayfish visually floated while walking, must overlap substrate and actually burrow/throw dirt. Shrimp flickered between facing left and right and were behind other creatures. | Attempted stronger digging and sinking, then stable shrimp-facing latch and foreground render ordering. Early versions used a sprite offset or stronger kicks without resolving support semantics. The successful general idea was to separate orientation, physical movement and draw order. |
| v16 | Crayfish climbed individual sand grains suspended in coolant. Entire presentation hyperactive and artificial; requested genuine cycles and periods of rest. | Bottom-connected terrain sampling, median foot support, loose sediment overlap, real settling, longer activity routines. Significant improvement in architectural direction. Calm should be implemented as intent and phase progression, not a universal slowdown. |
| v17 | Resizing showed discontinuous bedrock, anomalous brown band and flat-cut plant sides. | Attempted terrain repair and vegetation reseeding, but the resize recovery call was outside the module's scope and did not execute. Worse, proposed full floor rebuilding would overwrite living state. A particularly important failed implementation lesson: verify the actual UI/runtime call path, not only a helper function. |
| v18 | Crayfish still twitchy, rapid claw flicker and frequent direction reversals. | Held discrete claw poses, fixed walking claw pixels, latched facing, rare digging, much longer rest and slow walks. Tests reported 84% resting with zero unwanted flips, but the owner found it effectively frozen. **A technically successful anti-twitch fix was experientially wrong because it destroyed vitality.** |
| v19 | Resize still broken, crayfish buried; metal blobs and brown strip unwanted; creature now inactive nearly all the time. | Registered resize module correctly; extend the actual bottom-relative foundation and sand into newly allocated columns, keep retained material unchanged, reseat crayfish. Removed brass trim and metal ornaments. Restore moderate movement, initial short rest, typical 5–10s rests, slow purposeful travel at about 10 cells/s. Reported 56.6% rest over 100s and 3 facing changes, 3 real digging strokes and one pursuit/landing. This was a better balance, but the completely flat floor and sluggish shrimp remained objectionable. |
| v20 | Flat floor boring; shrimp zombified and slow. | Rounded asymmetric banks and hollows using actual sand over contiguous contoured charcoal bedrock; seam-continuous resize extension. Faster shrimp cruising and escape bursts, shorter rests, stable orientation retained. No further slowing of the crayfish. Owner: "Ok that'll do." Freeze as worked reference. |

### Cross-cutting failures to avoid

- Delivering a conceptual sprite or pretty still image instead of the requested working in-game entity.
- Counting a digging attempt, decorative dust particle or nominal state transition as proof of real excavation.
- Using a large rectangular occupancy footprint as a proxy for actual feet/support, leading to climbing airborne grains and floating on one protrusion.
- Forcing a regular ring, leader slot or rigid line and calling it a school.
- Making every creature move constantly, then globally slowing or resting all animals when the owner complains.
- Assuming a script parsing or unit test pass proves presentation quality or that a helper is actually invoked.
- Restoring rejected trim, oversized art, generic default scene settings or earlier effects through a build/rebase.
- Losing the actual accepted standalone by continually editing generated artifacts without source reconciliation and explicit version identities.

## 4. A general behavioural architecture

### 4.1 Separate intent, action and appearance

Use three independent but coordinated layers of control: **behavioural intent** (rest, explore, feed/forage, inspect, threat, retreat, chase, recover); **locomotion** (target velocity/heading, navigation, actual movement and collision/support response); and **presentation** (facing, pose, animation phase, visible effort, draw priority). An instantaneous input to locomotion must not be an instantaneous instruction to turn the sprite, change behavioural state or open a claw.

Retain stable per-animal goals, mode age, prior activity, target identity and cooldowns. Define admission conditions, completion conditions and abort/recovery for each mode. Movement should be a consequence of intent. A timer may schedule a decision, but do not use a timer to generate meaningless activity for its own sake. Prefer a chosen destination in an appropriate habitat band; keep it long enough for the creature to actually traverse the space. Rest can be genuinely still or low-amplitude stationkeeping; do not secretly run generic wander on top of rest.

Implement species profiles or role-based policies rather than a monolithic global activity scalar. A crawler, active shoaler, ambush predator, drifting jelly and shrimp should not have the same duty cycle, acceleration, turn cadence, rest posture or encounter response. A global speed setting should scale purposeful locomotion without erasing behavioural distinction or changing event probabilities unpredictably. Keep ordinary controls accessible.

### 4.2 Time, rhythm and progression

A useful routine has an intelligible beginning, middle and end. For example: settle → inspect surroundings → choose a foraging patch → walk there → examine or excavate → recover → resume exploration. A shoal cruises, eases into a glide, slows and groups loosely, then leaves the area. A shrimp pauses, makes a sustained journey, and retreats only when something actually approaches.

Use multi-second to tens-of-seconds intent timescales rather than new random choices every frame. Stagger phases across actors and groups, using persistent individual offsets. Add bounded, correlated variation rather than white-noise steering. Use rate-limited velocity and heading changes, braking near a destination, occasional bursts and gradual release. At rest, suppress motor noise but retain subtle species-appropriate antenna, fin, gill or idle animation. An idle sprite should not look dead; do not fake vitality through violent pose changes.

Avoid all residents synchronizing into a choreographed display. Avoid equally spaced repeated random triggers that look like a machine. Transitions should arise from a blend of needs, accumulated interest and surroundings, with minimum dwell durations, refractory periods and bounded event frequency.

Do not merely optimize for average speed or percentage of time in rest. Both can hide pathological alternation, excessive long dead periods, slow pacing or a crowded cluster. The owner found v18 technically quiet but practically frozen. Evaluate time-to-first-interesting-action, useful travel distance, distribution of rest durations, transition frequency, turns and acceleration, and how those interact with the time a person actually watches the tank. The final useful numbers are starting references, not species-universal constants.

### 4.3 Encounters should be causal

Distance thresholds should measure the gap between relevant body/appendage extents, not just center distance. Prefer encounter episodes with hysteresis: entering a close zone starts one alarm or display, leaving a wider zone re-arms it; use a cooldown so proximity does not continuously restart the action. Account for clearance, target identity, prey motion, other actors and terrain. Threats should be obvious but bounded, followed by a recovery interval. Fleeing can be a real backward burst without turning toward every sampled escape vector.

Do not manufacture constant predator/prey violence in a display tank. Keep curated cast stability and no predation where configured; use threats, short pursuits and retreat as interesting interactions without losing a pet. Other habitats may intentionally enable hunting or lifecycle, but these must remain distinct opt-in choices.

### 4.4 Efficient implementation

The main simulation must remain responsive. Shared shoal-level current sampling and coarse plan updates, staggered individual routes, cached bed/support data, bounded search and local spacing avoid unnecessary per-frame full-world scans and redundant generic navigation. Keep the native movement authority; one behavioural controller should own a creature's intent at a time. Cache invalidation must follow actual resize/material change. Avoid uncapped all-pairs work when lifting this to large generic populations; spatial partitions and per-tick budgets are required when scaling.

The inference is not that every generic creature should receive a bespoke handwritten controller. Generalize successful mechanisms with clean policies, shared primitives, meaningful defaults, and targeted exceptions only where species identity warrants them.

## 5. Locomotion, animation and encounter semantics

### 5.1 Orientation and motion continuity

Physical heading is not necessarily display facing. A shrimp uses its tail to flee backwards; a crayfish can move sideways, track a shrimp or make a correction without flipping its carapace. Use a stable facing latch, minimum interval, signed sustained travel evidence and a dead band. Turn on a deliberate locomotion/intent transition or sustained directional choice, not on alternating subpixel velocity, predator center crossing, route sampling, or collision correction. Suppress orientation changes during a retreat whose visual semantics are backward propulsion. Respect a true deliberate turn even if the old orientation has held for a long time; never lock it forever.

The sprite pose should follow an explicit mode/phase clock and distance traveled, not instantaneous horizontal sign. A standing claw has a held silhouette. A walking pose changes walking legs while preserving the shell and claw. A threat can raise, hold, open and snap in deliberate sequence; a digging stroke should coincide with moving material. Swimming has a distinct tucked-leg/tail-propulsion pose. Add subtle idle details slowly; don't animate every appendage at the maximum possible rate.

### 5.2 Connected, coherent pixel art

A creature's anatomy must remain connected at every actual frame, both mirrored orientations and compact/full size variants. Avoid displacing individual fin, claw or leg pixels independently; earlier cuttlefish fins separated into visible floating strips. Prefer authored complete frames or connected articulated masks with consistent anchor, palette, silhouette and occlusion. Retain recognizable anatomical details and a naturalistic palette proportionate to the aquarium's existing pixel density. Oversized eyes, comic proportions and enlarged blobs can destroy style even when the frame is mechanically connected.

Validate the rendered sprite in the actual scene, not just an atlas. Check bottom alignment and foreground composition under all poses and in both directions, especially at small grid sizes. Keep the sprite's visual bounds separate from its physical/support footprint where useful. A change to sprite dimensions changes placement, sight and clearance requirements; retest admission and movement.

### 5.3 Layering creatures and effects

Visual order should express depth/readability, not be an accidental function of creation order or update order. The owner wanted shrimp in front of the other residents and sediment effects. Implement explicit render layers/priorities and stable sorting without changing physical update order. Consider species and habitat-specific foreground/background placement for generalization; do not force the same species order globally if a scene has different intentional depth. Keep equivalent masks/priority in CPU, PBR/WebGL and fallback paths.

### 5.4 Navigation and contact

The entire rectangle of a large sprite cannot serve as a single supporting foot. A suspended sand particle is not a platform. For benthic creatures distinguish rigid collision (walls/rock/protected structures), penetrable/movable material (loose sediment) and support supplied by a bottom-connected bed. v20 samples the actual bottom-contiguous column profile and a nine-point median beneath the feet, permits loose material overlap, and uses eased height adjustment with a dead band. This prevents an isolated grain from lifting a resting animal.

For generic tanks with overhangs, platforms or caves, extend the support concept to legitimate connected surfaces; don't mechanically apply a bottom-only support probe to all crawlers. Treat the accepted aquarium implementation as a proof of intent, not a universal surface-navigation solver.

Persistent clearance-aware routes, bounded detours, soft wall margins and monotonic escape from an embedded pose are preferable to repeated bouncing or abrupt random headings. Replan when a route is truly blocked, not every tick. Don't allow passability of soft vegetation or sand to become passability of rigid/protected barriers. At rest, wall corrections should not reintroduce jitter. If no legal route exists, recover or stop gracefully rather than teleporting through solids or deleting terrain.

## 6. Species-specific worked examples

### Crayfish: a relaxed, purposeful benthic animal

The central identity is bottom dwelling. A good crayfish spends meaningful time on the bed; it is neither a slow hovering swimmer nor a frantic excavator. The owner wants visible large pincer action, a proportionate naturalistic sprite, unhurried exploration, occasional **real** burrowing and a genuinely directed swimming pursuit when nearby shrimp warrant it.

The accepted v20 controller retains v19's middle-ground timing:
- Initial rest approximately 2–5s; typical rest 5–10s; departure and stopping are eased.
- Choose a meaningful ground destination rather than jittering continuously between adjacent points. Target walking pace about 10 cells/s at nominal settings, not v18's roughly 4 cells/s and not the earlier frantic patrol.
- The current code gates facing changes by a 5s minimum interval, changes direction at meaningful transitions, and preserves facing during chase/landing.
- Digging is separately timed. Initial readiness roughly 18–33s, subsequent cooldown roughly 36–61s; a digging bout runs about 5.8s with strokes at 1, 2.8 and 4.6s. This is a useful prototype, not a universal frequency; future work should measure available substrate and choose a meaningful patch, not dig by obligation.
- Each stroke operates on exposed bottom-connected sand/soil. A bounded native swap transfers complete cell records into accessible space, sets velocity, marks the move and then lets ordinary physics settle the material. A small visual dust accent can clarify the stroke but is not a substitute. The current budget is up to ten native grains per stroke. Preserve mass, protection and region policies; distinguish attempt from actual movement.
- Raised claw threat and swimming chase require a genuine close encounter during exploration; rest never turns into an arbitrary pursuit. Pursuit follows a retained moving shrimp in two axes with a bounded duration, height and stand-off, then a controlled landing and recovery. Do not replace this with a scripted vertical bounce. The current v20 chase was not exercised in its final reported browser test; retain a dedicated natural and controlled encounter qualification.
- Body/leg overlap with loose sand is desired; rigid rock penetration is not. The bottom-connected bed, a sufficiently broad support sample, and a bounded reseat after resize/terrain deformation are central to making the animal look grounded.
- The prior near-frozen v18 and hyperactive v14–v17 are useful negative controls. Do not choose either simply because one metric looks superior.

### Shrimp: alert, light and mobile without skittish flipping

The owner rejected the original constant short twitching journeys, edge trapping, repeated facing reversals, background occlusion, and later excessive sluggishness. Shrimp should be more sprightly than the crayfish. Their normal path should make visible progress; a retreat should look quick and purposeful. Rest is a short interval that makes motion meaningful, not a state that dominates all normal viewing.

v20 uses a series of persistent travel stations with staggered initial timing; ordinary rest is 3.5–7s and travel 5.5–9s subject to arrival. Cruise intent is approximately 0.66 cells/tick with modest variation and fear contribution at the nominal speed scale; close-encounter retreat approximately 1.26–1.5 cells/tick. These are native controller units, not cells/second; account for the configured simulation Hz before comparing values. The preceding v19 cruise setting was roughly 0.34 plus fear contribution. v20 also increased travel response modestly. Maintain easement and route persistence rather than generating random darts on every tick.

For a generalized approach keep a clear boundary margin based on the actual footprint, allow backing away while retaining a visual facing, and require exit from the encounter zone before another escape episode. Put shrimp in the intended foreground layer. Animate legs/antennae naturally even during a rest. Test that edge recovery actually works when a shrimp deliberately arrives near each wall/corner, not only if no natural encounter happens during a convenient short run.

### Shoalers: coherent, loose groups with changing pace

The requirement is a real school, not fixed slots on an oval, one leader in the middle, a line of identical movers, or a swarm of overlapping fish. The owner asked for two groups with enough spacing to read individual fish, following coolant/current, and naturally surging faster when another critter gets close. At rest a school may loosely congregate and drift, but should still have gentle cohesion and fin movement.

Use a shared group velocity/heading and actual field sampling with filtered current; retain group identity over time. Combine weak centroid attraction, soft territory, anisotropic local separation (fish are longer than they are tall), and slow individual variation. Do not pull each fish toward a fixed authored ring location. Limit overlap, spread across two dimensions, route individuals around actual solids and preserve long enough detours. Separation/cohesion should be weighted relative to the group activity state; reduce motor activity during hover without allowing the group to collapse. Alarm should propagate as a short, coherent burst away from an approaching animal, not unrelated random panic.

The reference v20 groups use a staggered 51s cruise → glide → rest → cruise → surge rhythm with a 19s group offset, smoothly filtered pace, a short close-encounter alert and cooldown. Current sample and shared planning are bounded; per-fish routing is staggered. This is a good baseline for investigation, not a command to hard-code exactly two schools, a 51-second oscillator, or twelve members in generic scenes. Different species and available space should support different group sizes, pacing, merging/splitting and terrain clearance, and avoid a visibly metronomic global clock.

### Cuttlefish: elegant independent gliding

The earlier cuttlefish barely moved, had broken fin poses, and was mistaken for the crayfish in the default exhibit. The revised alternative uses connected complete frames, hovering periods and long exploratory glides. Occasional stirring/recirculation of nearby actual coolant adds a recognizable environmental role. It should not continually emit particles or behave like another shrimp. Preserve its distinct identity and the reversible hero selection even though crayfish is default. A screenshot complaint about a "crayfish" must be evaluated against the actual displayed species, not assumed to be accurate nomenclature.

## 7. Environment as an ecological stage

### 7.1 Physical and biological occupancy must not be artificially exclusive

The owner explicitly proposed multiple composited layers because a single material grid made plants obstruct or be overwritten by coolant. The accepted direction is a physical grid for real coolant, granular substrate and structural material; independent rooted vegetation occupancy; native creature state/overlay; and plasma/background lighting. Use explicit transparency and masks so fluid and vegetation can share coordinates and both remain visible. Decorative material does not have to be physical obstruction.

This is not a demand to disable all collisions or interactions with vegetation. Establish material policies: soft foliage passable to appropriate actors and coolant, rigid trunks/rock/walls retain intentional collision, root support depends on actual substrate, selected ecological interactions can act on foliage separately. Rendering a background fern without biological growth is not equivalent to layered vegetation. Neither is adding a fake fluid image; the coolant must remain native physical matter in the plasma-current field.

v8 reported growth of the independent vegetation layer from 11,749 cells to 13,676 after 30s, simultaneous coolant/vegetation occupancy (2,327 cells), no net coolant loss and preserved cast. Those are prior prototype reports, not current v20 benchmark data. Source inspection confirms v20 retains separate typed occupancy/substance/gene/erasure/listed arrays, root-to-tip plans, growth credit, root support and compositing hooks, plus seed/erase/remap functions. The system is still bounded authored growth, not a complete dynamic ecology. Evaluate meaningful growth, masks, painting, erasing, nutrient/biological hooks and restoration after changes before admitting it generically.

Future extension: distinguish physical occupancy, biological occupancy and optional depth/art layers with explicit policy, serialization, material conservation, supported operations and costs. Avoid multiplying whole-world buffers or scans without measuring them. Use sparse active sets and dirty regions where sensible. Do not unconditionally convert every dry, submerged, structural or other authored habitat to the Duncan medium.

### 7.2 Visual hierarchy and artistic coherence

Luminous coolant circling in an open plasma medium is an important aesthetic feature. Retain the original storms and editable controls; don't replace them with a decorative shader or unnecessary full-screen water. Keep adequate startup plant mass and open lanes. Foliage should vary in height, species and distribution, and grow visibly over time without consuming the entire composition or flattening into a uniform wall. The owner values a coherent native pixel-art environment over an unrelated high-resolution illustration.

The green background scribble / Photon Aurora feedback was explicitly "one line, not eight at a time." Earlier attempts confused authored plant filaments with the actual emitter, and a later build reintroduced the visual effect. Identify the actual emitting path and verify it in the real tank, including other presets/UI-triggered events; do not declare a plant strand-count edit sufficient proof. Duncan's single-trace preference is a content/tuning choice; a generic effect system can expose multiplicity rather than globally remove legitimate effects elsewhere. A slower plasma phase was added in v16 to reduce continuous agitation; retain control over it.

### 7.3 Substrate should be beautiful *and* physically meaningful

The flat floor in v19 was specifically rejected. Do not remove terrain richness as a shortcut for movement stability. The v20 foundation is contiguous dark charcoal, with low asymmetric rounded sandbanks, a central saddle and open depressions, constructed from actual native material. The sand thickness varies and can be dug; bedrock supplies a stable continuous base. There are no random metal rocks/blobs, brass trim or brown artificial band in the accepted Duncan composition. This does not ban metal from intentionally industrial tanks, but it does forbid silently reintroducing rejected Duncan ornamentation.

Use actual contours and texture to compose vegetation, shelters and movement lanes. Navigation should be robust to the low natural relief. Too many jagged obstacles can break a large crawler's movement; make a suitably broad continuous route rather than flattening everything. Preserve the material's identities, region ownership and protected foundation. Include natural troughs and low mounds rather than geometrically perfect symmetry. A grain flung into coolant should settle plausibly; it must not become a permanent airborne step for the crayfish.

## 8. Resize, state continuity and presentation

The user observed floor disconnection, a random brown band, crops producing brutally flat-cut foliage, and resizing burying the crayfish. These are substantive product defects, not cosmetic edge cases. Window resizing, fullscreen changes, auto-fit and grid resolution changes happen in normal exhibition usage.

### Correct transaction

1. Snapshot all live layers and actor state, use a defined bottom-relative coordinate remap for gravitational habitats, and copy the retained overlapping cells with their complete native metadata. Preserve material types, substance IDs, protection, region affiliation and relevant auxiliary state. Preserve individual actor identities and behavior state where legal. Do not reinitialize the entire aquarium.
2. In newly created space, extend the actual foundation and loose bed from the retained bank profile. v20 extends the rock and sand into new columns with seam-matched depth and broad natural contours, rather than mirroring bare material IDs or re-stamping the full authored profile. Account for newly introduced matter explicitly; cropping is a separate accounting case. Preserve old live material and intentional user edits.
3. After the floor and regions are coherent, invalidate caches, adjust actor positions and route/goal state, and reseat a grounded crayfish to a valid local support surface. An airborne creature in a legal pose should not be needlessly forced into a new behavior. Do not bury actors, lose a cast member silently or use a teleport through structural barriers as routine recovery.
4. Remap independent vegetation occupancy and growth plans. Preserve remaining living tissue, root provenance and intentional erase marks. Newly exposed sparse banks receive small rooted growth starts which grow progressively; never instantly tile or mirror mature plant silhouettes. Allow lateral branches and new rooted plants to soften the crop seam over time. v20 has bounded new-bank planting and existing plan continuation; it does not establish universal true wound repair or recovery of every cropped branch. Improve that in a future generic implementation.
5. Reconcile region counts, material census, diagnostics, support/route caches and render masks in correct order. Verify actual resize execution through registered module hooks. The earlier v17 scope error proves a syntactically valid function is not an implemented feature if the caller cannot reach it.

Test widening, narrowing, height changes, repeated remaps, display vs logical grid resize, growing from narrow to wide, crop and regrow, eraser retention, and resizing during rest, travel, active excavation and swimming. Include user-painted barriers and protection policies. Bound additional plant plans, preserve performance after many resizes, and do not keep adding duplicate vegetation on an unchanged scene. Evaluate any rootless fragments and plan limits over long viewing intervals. Repeated resize should never turn the aquarium into a collection of cut rectangles or a featureless flat platform.

## 9. Generic adoption and source reconciliation

### P0 — preserve and reconcile

- [x] Exact v20 standalone saved as a frozen reference on PR #25's branch; verified blob identity. Keep this file unchanged.
- [ ] Intake live branch/main, identify existing source improvements, compare actual generated standalone with its recorded predecessor, and reconcile the selected delta into maintained source, not just another giant generated-file edit. Resolve true current ancestry and subsequent mainline changes. Do not overwrite unrelated work or silently import every obsolete experiment.
- [ ] Start with source boundaries: core native critter motion, movement/support, draw paths, remap, native granular movement; living-species sprite definitions/frame compiler; scenes and scene-loading hooks; living flora/plant UI; scenes-living including the curated exhibit and its terrain/flora hooks. Inspect exact changed functions, including `crDuncanQuietCray`, `crDuncanTravel`, `crDuncanVisit`, `crDuncanSchoolPlanGroup`, `crDuncanSchoolRoute`, `crDuncanGroundY`, `crDuncanBurrow`, `crDuncanReSeat`, `crDuncanCrayAirSteer`, `crPreparePose`, `crVisualIndex`, `crDraw`, `duncanFloraRemap`, `duncanExtendTerrain` and `duncanResizeRecovery`. Also inspect changed global physics and render hooks for accidental non-Duncan impacts.
- [ ] Retain a source-matched generated evaluator and repeatable build; update stale PR description, catalogue counts, owner guide and tests. The reference artifact is a comparison oracle; if source reconciliation changes bytes/provenance headers, distinguish archive identity from the newly generated product. Diff the implementation and prove equivalent or explicitly improved behavior.
- [ ] Deliver separate scoped PRs or commits for generic primitives, bespoke content, and higher-risk layered ecology. Do not delay high-value, independently testable behavioural fixes merely because a full cross-habitat ecology redesign is large.

### Generic adoption priorities

| Priority | Generalize | Keep configurable / do not blindly generalize |
|---|---|---|
| P1 immediate | Stable facing, bounded turn rate, deliberate pose phase, coherent frames, distinct animation vs locomotion, draw priority policies | Exact artwork, species scale, tint, claw poses, Duncan-specific foreground choice |
| P1 immediate | Persistent goals and activities, coherent rest/travel/alert/recovery cycles, hysteresis and refractory intervals, smoothing | Species-specific activity ratios and speed units; exact timers and waypoint lists |
| P1 immediate | Shared shoal intent/current, coherent local spacing and terrain detours; eliminate duplicated navigation hot paths | Exactly 2 groups/12 each, fixed territory points, phase timing |
| P1 immediate | Support vs collision semantics for benthic animals, loose sediment overlap, native excavation budget and real material transfer, valid landing and post-remap placement | Bottom-only median support is appropriate to Duncan but not all caves/ledges, dig strength and cadence |
| P1 high-value staged | Resize transaction, metadata preservation, valid resident state, extensible terrain seam and vegetation recovery | Actual floor profile, no-metal preference, composition of new banks, non-gravity environments |
| P1 experimental | Generalized independently occupied biological/physical layers with clear masks, sparse growth, ordinary paint/erase/plant integration and migration tests | Opt-in layered policy initially; preserve old scene-specific material interactions and historical behavior |
| P2 | Habitat and species tuning using role profiles, calmer authored presentation, configurable effect multiplicity | Avoid a single global "calm" preset that makes every creature inert |

Generic work should first inventory existing mechanisms in ordinary tanks (the earlier work already has living profiles, physics/wake integration, field and flora systems). Prefer correcting or extending those shared abstractions rather than creating a second parallel implementation everywhere. Keep user controls, alternate scenes, existing catalogue and historical intentionally busy or stylized exhibits. For new defaults, compare ordinary baseline and candidate in representative habitat categories and identify intentional differences. The owner wants generic tuning ASAP, not unlimited architecture churn; prioritize the fixes with the highest visible leverage.

### Explicitly out of scope without further direction

No indiscriminate mainline merge of the archived generated HTML, no auto-promotion based solely on owner acceptance of one local exhibit, no replacement of existing generic water/liquid controls, no compulsory two-shoal cast everywhere, no ecological or renderer rewrite just to justify a more complex architecture. Preserve unrelated content and the ability to switch themes/scenes. No fabricated benchmark results.

## 10. Qualification and decision-making discipline

### Behavioural evidence should measure the experience, not just execution

Record actual movement/state traces over normal real-time observation and longer simulated runs. Start with a reference sequence such as 10–20s for startup responsiveness, 1–2 minutes for rhythms and 10+ minutes for repeated cycles and rare events. Include multiple seeds, resolutions, browser engines and actual owner-relevant Windows Firefox performance. Use matched comparisons with old accepted or rejected candidates when available. Distinguish wall-clock from simulated seconds, actual render FPS from simulation tick rate, target speed from achieved displacement, and a route attempt from movement.

Suggested diagnostics:
- Per species, rest/travel/activity duration distribution; time to first purposeful movement; net distance and path length; acceleration/deceleration, turn rate and facing reversals/minute; prolonged inactivity or inability to reach goals. Detect near-zero progress with repeated direction changes. Record rest drift separately. Measure behavior near edges, hills, moving grains and after resize.
- Per shoal, number of persistent groups, pairwise spacing/overlap, spatial spread in both dimensions, speed by mode, coherent direction, response to close encounters and recovery. Sample visibility and silhouette overlap rather than relying on actor centers alone. Compare fixed-ring/line adverse examples.
- Per crayfish, actual support height and rigid collision, resting and walking time, crawl distance, genuine dig successes/grains transferred, grain conservation, return to support after chase, no artificial climbing of floating grains. Use controlled approach/encounter tests plus natural observation; an unexercised pursuit is not a passed pursuit.
- Per shrimp, sustained travel speed vs rest, wall/corner escape, actual encounter-triggered retreat, stable facing across backward motion, repeat-event cooldown. Render ordering and sprite stability in mirrored poses.
- Per cuttlefish and other animated creatures, verify connectivity of all authored frames, actual in-game render positions, stable anchors, current/appearance effects and footprint size admission. Both hero selections and switches must preserve all unaffected inhabitants and material.
- For layered ecology, root admission, growth progression, visible and masked cells, genuine shared coolant/plant occupancy, conservation, erase/paint behavior, supported vs unsupported roots, no invalid writes into solids, and performance/memory bounds. Test extended growth and multiple resize/crop cycles; validate remaining plan budgets.
- For resize, preserved overlap cell records, correct substance/region/protection, continuous natural base in new columns, legal grounded poses and retained cast IDs; explicitly measure new/cropped material; no duplicated mature vegetation or unexplained ornamental layers. Exercise live resize through the same UI path the owner uses.
- For performance, compare simulation p50/p95/p99, render/frame pacing, memory growth, per-actor routing work, scaling at larger population, layer compositing cost and ordinary tank hot-path impact. An isolated benchmark or a single still is insufficient to establish smooth live presentation.

### Baseline expectations and acceptance rubric

The reported v19 100s result (56.6% resting, 337 cells horizontal travel, nominal 10 cells/s walking, 3 facing changes, 3 dig strokes / 30 grains, one swimming pursuit/landing) is a useful measured middle ground between hyperactivity and near-freeze. It is not a strict target for every run or animal. The final v20 changes restore terrain interest and shrimp vitality without intentionally changing crayfish behavior. For a future candidate, investigate if rest occupies nearly the whole observation, if all actors constantly move, or if multiple turns occur in a fraction of a second. Preserve meaningful contrast. A calmer system should not make the owner wait a minute before anything happens.

Acceptance is conjunctive: actual runtime correctness, observable coherent behaviour, attractive scene composition, continuity across resize, performance and no regression of preserved functionality. Aesthetic improvements are not proved by syntax checks, frame-connectivity assertions or telemetry alone. Show the actual in-game build (including startup and later snapshots, ideally moving real-time capture), not a sprite concept. Review the real scene and actual selected species before explaining a defect. If tests pass but a person finds the scene boring, visually noisy or artificial, the tests missed the criterion.

### Implementation workflow and stop conditions

Make small, accountable changes to individual axes; state what was preserved. When fixing movement speed, do not change art or terrain unless causal. When fixing terrain, preserve the established activity controller. When resolving a report, identify the actual active default and code path, and compare with a prior known-good visual result. Retain adverse evidence and reason from it. A diagnosis should explain the visual symptom, the mechanism, the specific intervention, and how the intervention was exercised in the real product. If a test cannot run, disclose it and retain the build's unqualified status rather than giving a false pass.

**Practical governing principle:** Build a habitat that appears to continue living when nobody watches it. It should alternate between stillness and purposeful movement, with local interactions that visibly arise from the world. The best result is not the most motion, the least motion, the most systems, or the highest count of completed state transitions; it is an aquarium that feels alive, coherent, attractive and relaxing, and remains interesting when watched for longer than a short demo.

---

**Next implementer:** Read this issue before touching generic critter behavior. Open the exact v20 reference in a browser; use the observations and rejected endpoints above to calibrate design choices. Reconcile the accepted bespoke product first, then promptly backport the shared behavioral and physical primitives in reviewed, testable increments. Retain the evidence and explicitly report any deviations from these design principles.

[Tracking issue](https://github.com/techrote/xenocean/issues/26)


## 11. Subsequent owner observation — persistent intent must not become a scripted circuit (v21, 12 December 2026)

### Explicit feedback and correction to the earlier design record

After accepting v20 as a useful exhibit baseline, the owner noticed a significant remaining defect: shrimp had specific resting locations and specific paths between them. All three repeatedly followed one another around essentially the same course, often resting at the same coordinates and perfectly overlapping. A crayfish encounter disturbed the circuit temporarily, but the animals soon returned to it or briefly reversed its direction. The owner wants more intelligent selection of resting sites, e.g. the upper bounds of foliage; no destination selection that leads to overlapping another shrimp; and mild disturbance of silver shoalers by moving shrimp.

Retain v20 as the frozen historical baseline; the owner's feedback is further refinement, not a contradiction of the earlier acceptance. The description of persistent travel stations in section 6 is **historical evidence, not a pattern to propagate**. A persistent individual destination is good; a shared ordered itinerary is not. The same anti-pattern should be investigated for cuttlefish (v20 still has its own fixed station sequence), and any generic role controllers using cycling normalized coordinates.

### Root cause and inferred design rule

Inspection of v20 confirms that all Duncan shrimp advance the same six-element array of normalized coordinates in order via `crDuncanVisit`. An initial phase offset only staggers the start of the same circuit. A time-limited escape changes the immediate target but does not create a new meaningful post-encounter choice. The route solver checks terrain but not other shrimp's space, and the system does not reserve rest destinations. This is a clear example of a superficially purposeful state machine becoming a railway: its individual modes and transitions may be valid while its long-term spatial behavior is conspicuously artificial.

**Persistent goals, dynamically chosen in a changing world, are the desired abstraction. Persistent itineraries are not.** Avoid both extremes: per-tick random wandering and deterministic cycling through common destinations. Animals should choose a worthwhile, reachable next place from local habitat affordances, remember recent visits, respond to changing vegetation, nearby animals and material, commit to the journey while it remains useful, and settle naturally. Reusing a genuinely attractive site after a time is fine; exact shared circuits and overlapping occupants are not. Distinct individuals need not be artificially assigned exclusive territories, but should have a meaningful notion of personal space, site availability and recent experience.

A resting location should be a consequence of the scene, not an invisible authored coordinate. In a vegetated aquarium, visible upper foliage surfaces are particularly valuable: resting animals look supported or sheltered, their departure has a recognizable starting point, and a growing/recovered habitat naturally changes the available resting sites. Treat foliage as a habitat affordance without making it a rigid fluid or locomotion obstacle. Open-water hovering remains a legitimate fallback when no appropriate free perch exists. Do not automatically manufacture vegetation or teleport an animal to a perch merely to satisfy a counter.

### Reusable implementation approach

- At activity transitions, sample a bounded set of actual candidate sites. Score them by suitable foliage/support, travel distance, nearby threats, space around current residents, recent visits, and other animals' active routes. Use small individual variation and retained short-term memory, not independent white-noise steering. Reserve a chosen destination for the duration of the journey; occupancy at a resting site is implicit in the resident's actual position. Reject overlapping body/appendage clearance envelopes, including other agents' reservations. Prefer independent travel paths, and yield/replan if a previously clear route becomes occupied.
- Goal clearance is insufficient by itself: actual motion substeps must not allow two shrimp to cross through one another. Use conservative silhouette/footprint clearance and a bounded local detour or wait. In larger populations use spatial indexing rather than unbounded all-pairs queries. Distinguish different species' allowable visual overlaps from same-species personal-space rules; do not turn soft flora into collision geometry.
- A predator escape is an encounter with a new outcome, not a temporary interruption of an otherwise fixed playlist. Select a safe destination that increases clearance, retain backward-escape facing and the encounter cooldown, then choose a fresh context-dependent rest/foraging destination rather than resume an authored loop.
- Mild cross-species disturbance must be graded by actual relative proximity and movement. A moving shrimp can cause nearby small fish to gently yield and accelerate locally, even while the overall shoal continues its cruise/rest rhythm. A stationary shrimp should not continually alarm the school. Use local filtered influence with bounded magnitude and release, not a full-school panic, rigid exclusion halo, or artificial synchronized speed burst. Preserve stronger predator responses as a separate policy.
- Test the actual spatial trajectories, not merely mode counts: destination history diversity, path recurrence, shared destinations, pairwise body overlap, completed journeys versus retries, whether arrivals are genuinely associated with available foliage, and speed/turn behavior. Inspect real-time movement over enough cycles to see repetition. A successful unit test of goal selection is not proof of actual arrival, just as a completed journey is not proof of visual non-overlap.

### v21 local prototype and evidence

A further standalone, `xenocean-duncans-barbershop-v21.html`, derives from the exact v20 archive. SHA-256 `36efe430cd68c0fc2d7c66a30160cd2b06db8364b0d3f537e4161178ed20cf28`; Git blob identity computed locally `17c5c5db3f74b6e138197e8925b571fdd784e68f` (not a claim that this blob has been uploaded). v21 is pending owner visual acceptance and source reconciliation; the existing v20 archive remains unchanged.

The new native helpers `crDuncanShrimpGoal`, `crDuncanShrimpPerch`, `crDuncanShrimpSpace`, `crDuncanShrimpRay`, `crDuncanShrimpDepart`, `crDuncanShrimpRest` and `crDuncanShrimpDisturbance` replace the shrimp's fixed itinerary. Bounded candidate sampling reads the actual independent flora occupancy, checks native terrain, favors exposed local canopy, excludes occupied/reserved sites, penalizes repeated recent visits and another shrimp's active travel corridor, and allows a hovering fallback. The last five arrived sites are remembered. Routes account for other shrimp, actual movement substeps reject same-species footprint intersections, and a blocked or non-progressing journey can choose a fresh target. Resize remaps goal/history, revalidates destinations and corrects invalid overlapping shrimp placement. Moving shrimp contribute a filtered local repulsion and modest pace allowance to individual fish; shrimp are removed from the existing strong school alarm input, which remains available for larger animals.

Actual deterministic Chromium browser stepping at 60 Hz, 60 simulated seconds each, with real scenes and full cast:
| Grid | Completed shrimp journeys | Foliage-associated arrivals | Rest samples near foliage | Same-species AABB overlaps | Reserved destination overlaps | Fish-ticks with filtered shrimp-yield > 0.05 |
|---|---:|---:|---:|---:|---:|---:|
| 192×120 | 20 | 20 | 112/117 | 0 | 0 | 33,924 |
| 384×240 | 22 | 22 | 117/122 | 0 | 0 | 5,984 |

Across 21,600 pair-tick samples there were zero sampled shrimp AABB overlaps, zero sampled rapid (<0.5s) facing reversals and no sampled rigid terrain intersections. All 28 residents retained after four remaps per run, with no post-remap shrimp overlaps or runtime errors. Candidate selection is still heuristic rather than a complete ecological intelligence engine; attractive perches can legitimately be revisited, and some selected journeys were replanned or did not arrive before the observation ended. The smaller grid has more crowding and substantially more local fish-yield activity, so inspect amplitude and frequency visually rather than assuming a larger count is better. No long-duration visual acceptance, normal real-time hardware FPS or generalized scene qualification claimed. Do not equate AABB tests with exhaustive pixel-level verification or a guarantee that all future routes will complete.

**Generic adoption priority:** include environment-dependent destination selection, occupancy/reservations, personal-space-aware travel, recent-site memory, post-encounter re-selection and graded cross-species local response in the P1 behavior programme. Preserve the distinction between purposeful state progression and a scripted spatial loop. Add negative controls using the old shared waypoint circuit, simultaneous requests for the same perch, an occupied route, blocked/cropped perches, and stationary versus moving nearby shrimp. This lesson materially refines sections 4, 6, 9 and 10.

