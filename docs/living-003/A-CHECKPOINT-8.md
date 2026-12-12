# Organisms / ecology — checkpoint A8

Experimental / Draft / HOLD. This checkpoint corrects a real continuity defect found while reviewing prolonged exhibition use and retains the completed checkpoint-4 ecology campaign separately.

## Native resize continuity

Previously, native `remapGrid()` retained and translated actors but emitted the ordinary allocation event first. The organism module interpreted that event as a fresh episode: living identities, home/food/school memory and actual reserves were discarded, then surviving actors imported a new 0.18 reserve on their next tick.

The parent supplies optional core hooks in commit `618cc5f`. The organism module now brackets native reconstruction with `beforeGridRemap(metadata)` and `afterGridRemap(metadata)`. Native actor placement and pruning remain authoritative. A surviving actor retains the same living object, ID, temperament, appetite, fatigue, birth state, actual reserve and prior food receipts. Home anchors translate and clamp to native full-footprint bounds; remembered food/school locations translate while retained and expire if actually cropped. Bounded recent-place memories translate too.

Routes, cached native `forageI` and living `grazeI` indices, and geometric steering vectors are invalidated, preventing use of an old grid stride. Native resize motion is excluded from movement/stall bookkeeping. Only an actor actually removed by native pruning exports its remaining reserve. Edge-clamped native survivors retain it. Dormant living state also survives; ordinary fresh allocation and scene reset still reset the episode.

This work preserves the organism account and remembered behavior. It does not change historical field reallocation or claim total-world conservation through an arbitrary simulation-grid reconstruction. Display-only exhibition resizing remains distinct from changing the native grid.

## Actual browser qualification

The generated input is parent source `618cc5f` plus this organism implementation. Standalone SHA-256: `5a25ef22765e3389cf18af48d3214b783b6087e306b14e8a6e5f19d636837168`; module digest: `f1a8ac5ee392074bc6b535b38dd0eee267d6d22369a41d4d7c95c00aebca3421`.

After thirty simulated seconds of ordinary field-fed behavior, seventeen authored Kelp residents hold **3.3949965691566657** reserve, including **0.4785665273666382** actual field uptake. Six actual `applyValues()` crop/expand operations preserve that reserve exactly, with no new admission or feeding credit. Seventeen remembered food locations and ten school memories translate correctly; every checked identity, temperament and appetite remains unchanged. Dormant resize also preserves the same objects and stores. After resuming native simulation, the reserve residual is `−2.73e−14`.

Two independent historical Critter Cove runtimes compare the new hooks present against absent. Their initial state, post-transform native material/velocity/RNG/actor state and resumed trajectories match exactly. All **eight** browser witnesses pass.

The extracted native suite passes **39** witnesses. Specific cases retain the finite 0.012 material receipt through nine coordinate transformations without importing a replacement reserve, and export exactly **0.194** from one actually pruned large native actor while the retained actor keeps **0.18**. The latter account residual is zero. Cropped remembered food is discarded; ordinary allocation still resets state.

Receipts: `evidence/organisms-a8-remap-browser.json`, `evidence/organisms-a8-native.json`. Full-runtime harness: `xenocean-src/tests/living-organism-remap-browser.mjs`.

## Completed multi-seed ecology

The exact checkpoint-4 standalone has now passed all seven twenty-minute simulated ecological trials. Kelp/71237 develops from 16 to 39 residents with 23 births; Kelp/71239 from 16 to 37 with 21 births; Silt/90317 from 12 to 23 with 11 births. Each fed condition has zero deaths. Matched field withdrawal leaves 4, 5 and 8 residents respectively. Restoring field feeding at 600 seconds leads to three recovery births and 19 final residents in the seventh condition.

All eight campaign witnesses pass. Full outcomes, source limits and precise identities are in `A-ECOLOGY-CHECKPOINT-4.md`; the lossless receipt and concise summary are retained alongside it. That earlier candidate has no default-cast paid-tissue consumption, a finding explicitly preserved and used to motivate subsequent authored-grazer refinement. Its long results are not relabeled as evidence for the resize or later species changes.
