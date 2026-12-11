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

The organism profile supplies `wake`, `impulse` and `sediment` capabilities.
Tail and jet propulsion push liquid opposite the organism's propulsion vector.
Fins add opposing lateral lobes. Pulsing and pumping use symmetric radial or
rotational stencils. The implementation reads effort and propulsion direction
from the organism's persistent state and falls back to actual movement when
that state is absent or organism intelligence has been disabled. Dormant cached
intelligence cannot continue imposing its old thrust direction or rest state.
Resting or passively drifting animals therefore need not
inject the same force as actively swimming animals.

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
the actual module against typed material records. The 18 witnesses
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

The native browser witness runner is
`tools/qualification/living-physics-browser.mjs`. It compares actual generated
application velocity arrays with physical feedback enabled and disabled,
instruments individual material exchange hooks to verify their complete census,
compares dry initialization against staged geometry, measures dry mass/energy
ledgers, checks wet/dry transitions and steps selected worlds for sustained
simulation intervals. Chromium and Firefox runs are reported separately. Native
dry support collapse and haul-route tuning remain qualitative development
concerns even when accounting and placement invariants pass.
