# Living 003 — dry physical loop work log

Status: in development, Draft/HOLD. Native browser observations use software Chromium; no physical GPU acceptance.

## Intake and causal findings

Selected published source: `42d527308b75b0656b9be05e5794548eb1e729c7`, tree `31942c079e07a95d29f24370ba25ed09b860b5dd`.

The published living-physics disturbance sampler already includes the bounded four-probe quiet-space gradient. It is byte-identical to the recovered predecessor scratch file. No duplicate recovery is necessary.

A fresh-runtime authored Regolith baseline at 384×240 and 7,200 native ticks delivered no ore. It excavated 1,958 grains, redeposited 1,403 and slumped 1,761 cells. Material total remained 47,238 and the native energy residual was zero. Workers mostly entered full-payload spoil-return loops before collecting any charged mineral. Merely increasing relief does not solve this.

Observed causes:

- Graph markers float within wide chambers. Requiring the actor centre to exactly reach them makes a grounded worker repeatedly climb into unsupported space and fall.
- Broad chamber ceilings have too little native reinforced depth for their computed span. Their continued slumping fills workers and reburies paths.
- A full inventory encountered on the return journey overwrites the original interrupted mining task with the return task itself.
- Local relief pops the final payload item even when it contains charged mineral.
- The legacy buried-worker rescue can reposition its body up to three cells. New authored loops must not rely on this.

## First correction checkpoint

Authored graph markers admit a physical body/limb contact range through clear open space, while native material collision still owns movement. Authored interrupted tasks retain their original identity across return-route excavation and resume after actual spoil disposal. Relief prefers uncharged carried grains and refuses a charged-only payload. Authored mining checks material protection and hardness and pays native excavation energy. Mineral collection, spill and actual positive-resource delivery trips gain explicit diagnostics. Authored rescue no longer uses the legacy pose relocation.

The original isolated rescue-work accumulation test still passes. This first correction alone is **not** haulage completion: at 7,200 authored ticks it still delivered zero ore, with persistent ceiling failure. Next work adds bounded body-aware route following and physically reachable resource/service geometry, coordinated with the habitat specialist.

## Immediate next actions

1. Add a controlled native single-worker mining/return/repeat witness with explicit finite source material.
2. Add bounded open-footprint route following and local paid infrastructure maintenance.
3. Combine with physically thicker native roof arches and exposed near-colony ore lenses authored by Specialist C.
4. Qualify repeated delivery, protected cells, finite world-plus-carried material and native energy/mineral accounts on the combined authored habitat.

## Repeated delivery checkpoint

The native runner `tools/qualification/living-dry-haulage.mjs` now observes real finite resource collection, transport and repeated delivery. It never assigns delivery counters or payloads. A controlled flat fixture supplies finite native ore geometry and initial reserves, then ordinary native sensing, decisions, work and collision drive the complete loop. Each authored/fixture run starts in a separate fresh browser runtime with the same deterministic random initialization.

| Case | Native ticks | Real delivery trips | Mineral units delivered | World + carried substrate | Energy / mineral residual |
|---|---:|---:|---:|---:|---|
| Controlled flat miner | 7,200 | 4 | 1,152 | 36,168, unchanged | 0 / 0 |
| Authored Regolith, integrated development geometry | 10,800 | 7 | 576 | 45,818, unchanged | 0 / 0 |

Neither run changed a protected cell, created water or moved an actor more than two native cells within a tick. The authored run included 434 native worker payload transfers, 3,159 local deposits of finite carried spoil, and 62 native roof slumps. The seven positive delivery trips came from one worker completing three trips and another completing four; these are actual finite mineral units removed from native ore cells.

The successful authored run combines this work with Specialist C's material support/ore changes and the subsequent real spoil alcoves. Its exact generated standalone SHA-256 is `5a28cbe52596f470436a6d8ea80575cb4891ee6e17281d3998e8a62093bce751`; canonical input digest `3fd917c770a463c2c170b0a1e5865925d98ceb66da8f526239ba3debf8a6b836`. This is a development composite, not a claim that the earlier published checkpoint has these results. The selected cumulative source will be rerun after integration. Raw events, trajectories, counts and browser receipt are in `B-haulage-development-chromium.json`.

New bounded local route search considers at most 128 expanded body poses per plan and a shared 384-pose per-tick budget. Every movement still goes through native `tryStep`; open paths never authorize clipping or terrain deletion. Every pose requires the native full footprint; unsupported poses can fall but cannot propel sideways. Resource discoveries interrupt unproductive exploration, and real nearby ore is mined from reachable local contact. An impossible exploratory point expires instead of causing an endless climb/fall cycle.

New optional authored `spoilSites` describe a physical `dock` and `pit` in existing open dry space. Only the dock joins the walking graph. Actual carried inert grains are deposited within six cells of the worker footprint toward the pit through an open, unprotected, same-region corridor. Gravity, settling and native collision then own the grain. A filled alcove retires as a destination; it is never an abstract reservoir or a deletion sink. Charged mineral cargo is retained for actual nest delivery.

A fresh matched 7,200-tick diagnostic with additional sediment interaction disabled did not improve the loop (zero deliveries versus one with it enabled in the preceding geometry). It does not justify removing the physical sediment mechanism.

Remaining work: stable physical nest service footholds after floor excavation, longer/multiple-seed runs, non-default grid sizes, protected/blocked-route adversarial tests and exact cumulative rerun. Some residents still become dormant when they cannot reach a stocked nest. Repeated haulage is demonstrated in the specified intervals, not universal autonomous colony survival.

## Sustained service and adversarial checkpoint

A ten-minute native continuation exposed a real flaw despite the earlier successful hauls: all ten workers eventually became dormant beside stocked colonies. Low energy could not interrupt an already selected full-payload return; the dormant early-return also prevented a physically present worker from using its nest.

Authored workers now reserve energy for the actual distance home and can pause spoil handling to rest. At actual body/limb contact range, with an open line to the nest, critical or resting workers receive a paired transfer from the finite colony store at 2.5 energy units per simulated second. This runs before the dormant early-return. No energy source is added and no material or worker is repositioned. The original task and carried payload survive the rest.

With this correction, the same 384×240 authored seed `6201206` completed **11 deliveries / 704 mineral units through 36,000 native ticks**, with the last delivery at tick **35,774**. Six of ten workers remained active at the end; four were stranded or dormant. World-plus-carried material stayed 45,818; energy and mineral residuals were zero; protected material stayed unchanged; maximum movement within a tick was two cells. 369.389612 energy units were transferred from existing nest stores to workers. This is sustained productivity in the observed interval, not a guarantee that every resident avoids stranding.

The standalone used by these tests has the exact hash and canonical input digest embedded in the raw report. The source combines B's dry mechanisms with C's no-plinth native arches, ore lenses and real finite spoil pits. Broad/narrow experimental service plinths were rejected after they reduced productive hauling; no-plinth geometry remains selected.

Firefox independently passes all four new native cases: controlled flat mining (four trips / 1,152 units), completely protected mineral (zero extraction), an impassable protected return wall (real collection, **zero delivery**), and the authored habitat (seven trips / 640 units in 10,800 ticks). Every case retains exact material/energy/mineral accounts, unchanged protected cells and no actor jump beyond two cells. The original Chromium dry fixture suite also remains **4/4 passing**, including the no-floating cavity and articulated stair witness.

The new body-path checks additionally consult the native ecological movement authority for the full destination footprint. Mining refuses protected/hard resource candidates, and construction commitments are no longer blindly interrupted by nearby ore.

An expanded 18,000-tick grid/seed matrix is deliberately retained with failures: 192×120 seed6201206 produced six deliveries / 208 units, but 384×240 seed6201217 and 512×320 seed6201229 produced no successful deliveries despite conserving material and energy. These are outstanding route/resource-access cases under investigation; they are not silently treated as passes. See `B-haulage-grid-seed-initial.json`.

## Floor-relative service and resource admission

The two grid/seed failures were traced to authored geometry: a fixed fractional ore depth placed several full-footprint excavation rows between a worker and its first useful mineral, while scaled chamber centres could put service markers far above real footholds.

An optional authored `service:[x,y]` now identifies a physical delivery/recharge point in existing unprotected open space, connected to an existing authored route. The original nest and crew-admission composition remain unchanged. Native body movement and contact-range service remain mandatory. Historical colonies retain their original nest behaviour. Native worker-to-worker payload handoff now also requires an open local line, preventing transfer through a structural wall.

Specialist C's geometry commit `8dc187dd324361768437c72fdf90e38aefa8d8bc` derives service points from actual floors, adds only a flush three-cell floor inlay, and places small finite mineral lenses on actual exposed eligible floor material. No raised plinth is selected. All seven remote veins remain.

The corrected fresh-runtime matrix passes all three 18,000-tick cases:

| Grid / habitat seed | Delivery trips | Mineral units | Unchanged material total | Energy / mineral residual |
|---|---:|---:|---:|---|
| 192×120 / 6201206 | 5 | 192 | 10,805 | 0 / 0 |
| 384×240 / 6201217 | 6 | 240 | 46,149 | 0 / 0 |
| 512×320 / 6201229 | 13 | 1,552 | 82,006 | 0 / 0 |

All cases preserve protected material and stay within two native movement cells per tick. Failed predecessor matrix receipts remain alongside the correction. The new ENV dry-status readout reports actual delivery trips, delivered mineral units and finite spoil-pit deposits. Per-colony diagnostics distinguish which colony received each delivery.

A subsequent ten-minute default-seed continuation recorded 11 deliveries / 624 units, exact accounts, four active and six dormant residents at the end. Its last delivery was at tick18,268, so that receipt does **not** establish continued hauling through the entire ten-minute interval. All delivered mineral in this particular run reached the Cobalt colony; the Ochre colony retained route problems. Firefox passes the flat, protected, blocked-return and authored cases on the floor-service composite, with two authored deliveries / 48 units in 10,800 ticks.

There is still excessive spoil reburial despite successful finite delivery. The next physical experiment examines native loose grains entering the existing full actor collision boxes and being repeatedly re-excavated. Any selected correction must preserve source material on refused moves, use the existing body bounds and remain opt-in for authored colonies.

## Cumulative B6 advancement

`B6-QUALIFICATION.md` records the clean cumulative successor `af8075568bf9a465247b6d76b7e7ee97a65dc6a5`, built directly on published checkpoint4. Supported full-body graph guides repair the B5 alternate-seed failure. Both material-contact configurations pass repeated hauling in all three grids, with exact conservation and protection. Selected guard OFF makes sixteen real trips / 1,328 units through 36,000 ticks, including a delivery at tick34,196. The guarded comparison makes twenty-one / 1,504 across both colonies and has zero measured body penetration, but its later interval is limited by finite storage and access. Controlled finite service7/7, route guides3/3, granular contact4/4 and guarded Firefox haulage4/4 all pass at the exact cumulative input digest. The guard remains explicitly configurable and OFF in that source snapshot while final outlet behaviour is investigated.
