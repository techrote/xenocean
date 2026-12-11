# Living Worlds environmental interaction

`xenocean-src/env/living-physics.js` is the canonical implementation. The module
uses the existing creature movement/collision and falling-sand liquid solver.
The core calls its `afterMove(crActors, dt)` extension once after native creature
movement and native decorative wake generation. It does not replace global
functions, own a second fluid solver, or change material types to draw effects.

## Liquid sensing and propulsion

`ENV.modules.livingPhysics.sample(actor, output)` samples nine bounded positions
around an organism, returning actual WATER occupancy (`wet`, also `fraction`),
the average native liquid velocities (`u`, `v`), a wetness gradient (`gx`, `gy`),
recent local disturbance and existing environmental nutrient concentration.
Sampling rejects water across a structural obstruction or a contained-region
boundary. `sampleAt(x, y, output)` is available to point inspectors; a radius
can also be supplied as the third argument, followed by the output object.
When local disturbance is present, four bounded probes also return
`disturbanceX` and `disturbanceY`: an unnormalized direction toward accessible,
quieter space. A solid/protected obstruction or contained boundary blocks that
probe. These are physical disturbance gradients, not a global navigation map.

The organism profile supplies `wake`, `impulse` and `sediment` capabilities.
Tail and jet propulsion push liquid opposite the organism's propulsion vector.
Fins add opposing lateral lobes. Pulsing and pumping use symmetric radial or
rotational stencils. The implementation reads effort and propulsion direction
from the organism's persistent state and falls back to actual movement when
that state is absent or organism intelligence has been disabled. Dormant cached
intelligence cannot continue imposing its old thrust direction or rest state.
Resting or passively drifting animals therefore need not
inject the same force as actively swimming animals.
Slow active fins and stationkeeping can impart recoil even when net movement
is nearly zero. A dense native test found that a fixed minimum displacement
incorrectly excluded the Trenchleviathan's active slow paddling; eligibility now
uses the organism's propulsion and effort, with native movement as fallback.
Zero-effort rest still injects no new tail or fin impulse.

Wake impulses are integrated over simulated seconds. The default budget is 512
liquid-cell writes per tick. A rotating cast cursor resumes after exhausted
budgets, preventing permanent privilege for the first actors in the array.
There is also a bounded aggregate impulse per cell per tick, and a configurable
component velocity limit (default 1.2 engine units). A larger velocity created
by another engine mechanism is not forcibly erased, but coupling cannot
increase it further. Delayed actors never release an unbounded accumulated
impulse; deferred work is reported in diagnostics.

When a budget is not divisible by the nine-cell stencil, the scheduler reserves
a whole stencil for the next animal instead of repeatedly assigning a partial
one to the same positions in the cast. This prevents unequal physical writes
even when event counts happen to look fair. Tiny budgets below nine cycle the
stencil's starting point. Per-actor diagnostics expose both events and writes.

Every write requires existing WATER, an unprotected cell, a clear local path,
and compatible region ownership. Terrain and other materials are untouched.
This is dimensionless gameplay fluid coupling. It is not calibrated
hydrodynamics and does not claim strict momentum or energy conservation.
Animal propulsion is an explicit kinetic-energy input; `motionWork` reports
positive changes in the squared-velocity proxy for diagnosis.

## Sediment and dry granular tracks

Sifters and burrow-capable organisms can exchange one exposed loose grain with
a nearby open cell. Wet sifters exchange with existing WATER; dry organisms
exchange with EMPTY space. Eligible grains are SOIL or SAND, with either a
granular substance tag or the legacy unsubtyped material. Structural ROCK,
cohesive dry walls and protected material are never excavated by this module.

The complete material record is exchanged: type, age, wetness, sunlight, gene,
velocity, movement stamp, burn timer and substance. Protection and region
layers remain attached to their spatial cells. Cell counts are unchanged.
The exchange supplies a modest grain velocity, allowing native gravity and
collision to produce suspension and deposition. Dry spoil clearing and foot
tracks complement the existing dry colony's excavation, inventory, supporting
structure and hauling machinery; they do not replace those systems.

Potential destinations are checked against a conservative spatial occupancy
stamp derived from the native actor bounds. Grains are never deliberately
deposited inside an organism's collision footprint. This check is assembled
once on a tick which actually attempts sediment interaction, avoiding a
population scan for each candidate grain.

Interaction reads a bounded contact neighbourhood and respects both endpoint
protection and environmental movement rules. The default maximum is 24 grain
exchanges per tick. Disturbed locations enter a sparse, decaying coarse field
that organisms and optional environmental presentation can inspect. No new
nutrients are created as an incidental consequence of stirring sediment.

## Resource entrainment

When enabled, a successful physical wake can redistribute existing nutrient
between adjacent coarse environmental cells in the sampled liquid-flow
direction. Both endpoints and every intervening fine cell must contain eligible
WATER. The transfer is paired and capacity limited. Actual Float32 removal and
addition are recorded as `living:transport-out` and `living:transport-in` in the
existing `field.nutrient` ledger, with measured rounding drift in diagnostics.

This adds local wake entrainment to the existing resource-consuming ecology.
Native field diffusion, authored circulation, finite environmental sources,
feeding and organism consumption remain separately authoritative. It does not
guarantee equilibrium or invent resources to support a population.

## Controls and lifecycle

New scene metadata is flat under `scene.env.living`:

| Setting | Effect |
| --- | --- |
| `enabled` | Opt into the new living-world mechanisms. |
| `wakes` | Enable new organism-generated liquid velocity writes. |
| `sediment` | Enable new wet or dry grain exchanges. |
| `resourceTransport` | Enable nutrient entrainment at physical wakes. |
| `wakeStrength` | Scale new wake impulse. |
| `wakeBudget` | Maximum liquid-cell writes per tick; zero means no writes. |
| `sedimentBudget` | Maximum grain exchanges per tick; zero means no exchanges. |

The API exposes `settings`/`options`, `configure`, `setOption`, `enable`,
`sample`, `sampleAt`, `snapshot`, `actorStats` and `disturbanceAt`.
`setOption` accepts the scene names and their internal aliases `strength`,
`maxWrites`, `maxSediment`. Options apply to the active scene and reset on scene
transition. Historical scenes remain inert unless explicitly enabled. Abiotic
mode and disabled creature simulation stop new physical interaction.

Turning wakes off stops all new liquid writes and their nutrient entrainment;
existing liquid motion then evolves under native physics. It does not erase
already imparted momentum. Turning sediment off stops new grain exchanges;
already displaced grains still fall and settle normally. Turning resource
transport off leaves native circulation and ecology active. Native decorative
hunting wake particles are an independent predecessor feature.

Scene unload, scene reload and allocation clear the cast cursor, actor-state
WeakMap, disturbance field, impulse scratch table and statistics. No reference
to a departing scene's actors is retained.

## Qualification scope

Run `node xenocean-src/tests/living-physics.test.mjs` for isolated execution of
the actual module against typed material records. The 20 witnesses
cover real velocity sampling, thrust direction, disabling, protected material,
contained regions, dense fairness, rate and grid-size comparisons, wet/dry
record conservation, paired resource transfer and lifecycle cleanup.

Observed initial witnesses: 240 coincident actors under a deliberately small
27-write budget each received 11–12 wake events across 900 ticks; component
velocities remained bounded. Integrated impulse differed by 0.28% across
15/30/60/120 Hz. Identical local experiments produced the same liquid response
at 192×120, 384×240, 512×320 and 768×480. One paired resource experiment recorded
−1.49×10⁻⁸ net Float32 rounding drift. These are controlled module results,
not claims of physical GPU performance or complete ecological stability.

Native-engine browser interaction, authored habitat outcomes and owner visual
acceptance are reported separately in cumulative qualification evidence.

## Dense native simulation cost

`tools/qualification/living-dense-physics.mjs` admits additional organisms through
the ordinary `PlayerAPI.critter` placement, footprint, ecology and species-limit
checks. The initial dense development run admitted 240 animals in 262 attempts.
It measures complete native simulation ticks separately from an instrumented
behavioral/fairness diagnostic. It does not measure rendered frames.

Initial Chromium software-browser measurements, after two simulated seconds of
warmup and across four simulated seconds of samples:

| Grid / population / rate | Mean complete tick | Mean coupling estimate |
| --- | ---: | ---: |
| 192×120 / 120 / 60 Hz | 2.63 ms | 0.131 ms |
| 384×240 / 240 / 60 Hz | 8.51 ms | 0.284 ms |
| 512×320 / 240 / 60 Hz | 11.15 ms | 0.275 ms |
| 384×240 / 240 / 30 Hz | 7.35 ms | 0.262 ms |
| 384×240 / 240 / 120 Hz | 8.49 ms | 0.169 ms |
| 384×240 / 240 / 60 Hz, wakes disabled | 7.26 ms | 0.015 ms |

Complete-tick values are direct elapsed samples. Coupling values are averages of
the module's production rolling time estimate. They include the native liquid
feedback path and local resource entrainment. The disabled comparison still runs
organism intelligence, sensing and ordinary native physics. These short software
runtime measurements establish scale and identify whether optimization is useful;
they are not desktop frame-rate guarantees, long-term performance acceptance or
physical GPU evidence. The measured coupling share did not justify a speculative
hot-path rewrite.

The deliberately small 27-write budget exposed the slow-fin eligibility defect
above. After refinement, all 240 wet active animals received physical writes;
the separate organism audit reported bounded 72-candidate neighborhoods, no
repeatedly eligible actor permanently missing social exposure, and no persistent
high-alarm individual over 900 native ticks. The initial failed diagnostic is
retained alongside the corrected witness with their exact generated-file hashes.

The mixed-target station witness admits 180 organisms, then explicitly drains
one chamber and marks a water patch in the other as protected. Across 900 native
steps it observes 108 dry individuals, 18 individuals inside protected water,
and 74 repeatedly eligible wet individuals; every repeatedly eligible individual
receives physical service despite the 27-write budget. Fifteen audited coupling
hooks change 395 actual velocity cells, with zero protected or non-liquid writes.

The initial sequential-load on/off comparison recorded an average 30.3-cell
position difference and retained exactly 72,956 WATER cells in both cases.
That result is exploratory: a later review identified possible retained-runtime
state as a confound in sequential scene loads. A fresh-runtime OFF/OFF replay
control is required before attributing this trajectory difference to coupling.

## Authored dry colony adoption

`ENV.modules.dry.adoptAuthoredRegion(region, options)` is a separate new entrypoint
for attaching the mature dry simulation to deliberately composed habitats.
Historical `adoptRegion` and `populate` behavior is preserved. The new API reads
authored nest, path and collector positions in world-cell coordinates. It admits
only existing open positions, links graph routes through genuinely open cells,
and introduces a bounded crew whose complete native footprints fit without
initial actor overlap. Invalid large crew members are explicitly reported as
refused; there is no hidden carve or teleport to make a placement succeed.

This initialization writes no material, substance, region or protection cell.
Native colony stores, finite payloads, excavation, haulage, support, energy
collectors and routed energy pulses then operate in that preserved geometry.
Optional `mineralUnits` declares a finite initial energy reserve on already
authored native mineral seams and records that reserve in the existing ledger.
Repeated adoption of the same authored region is idempotent.

An optional `gripReach` of zero to two cells, default two, lets articulated limbs
retain contact with nearby actual substrate while stepping through a slope.
The native collision footprint stays unchanged. Without this short reach, an
upward step could lose floor contact and fall back before the next sideways
step, even along an open authored route. No solid within reach means ordinary
native low-gravity falling. Historical colonies retain immediate-contact grip.
The native stair fixture holds the material grid fixed: immediate contact stalled
near x=106.5 through 720 steps, while two-cell grip reached x=153.5 at step 387.
No material was excavated, created or moved in either stair run.

Authored colonies can release one finite carried grain beside themselves when a
full payload prevents excavation of a blocked return route. Each deposit must
reach existing unprotected EMPTY space in the same region along a clear local
corridor, outside all actor footprints. A global 64-candidate budget and a
simulated-time cooldown bound this extra work. Historical colonies do not use
this relief mechanism. Grains remain native physical material and may settle
back into a route; relief does not promise that every collapse is recoverable.

A focused native Chromium comparison over 7,200 steps found 3,648 deposits with
relief, against zero in the preceding candidate. All ten actors remained finite;
world plus carried substrate stayed exactly 47,763 cells and the native energy
residual was zero. Some actors made further uphill progress, while others still
struggled with continued slumping. This is evidence of physical transfer and
improved escape from one deadlock, not a claim of stable autonomous haulage.

After widening the authored entrance clearances, the focused dry fixture suite
also recorded eight valid admitted animals at 192×120 and ten at 384×240.
Staged material/protection/region arrays were unchanged by adoption. Over 900
and 3,600 steps respectively, material totals stayed exactly 11,113 and 47,238;
all animals remained finite, no protected cell changed, no WATER appeared, and
native energy residuals were zero. The larger run included 809 real grain
deposits and 32 payload transfers. Large crew members which cannot fit the
smallest habitat are explicitly refused. Continued slump and route congestion
remain limitations; local spill relief is not proof of reliable surface haulage.

Run `tools/qualification/living-dry-fixtures.mjs` against a generated application
for the controlled stair comparison, unsupported-cavity falling check and these
two authored intervals. Reports include the exact generated-file digest.

The native browser witness runner is
`tools/qualification/living-physics-browser.mjs`. It compares actual generated
application velocity arrays with physical feedback enabled and disabled,
instruments individual material exchange hooks to verify their complete census,
compares dry initialization against staged geometry, measures dry mass/energy
ledgers, checks wet/dry transitions and steps selected worlds for sustained
simulation intervals. Chromium and Firefox runs are reported separately. Native
dry support collapse and haul-route tuning remain qualitative development
concerns even when accounting and placement invariants pass.
