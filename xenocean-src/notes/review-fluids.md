# Fluids code review

Scope: `xenocean-src/env/fluids.js` on `xo/fluids`, checked against the fluids brief and `xenocean-src/ARCHITECTURE.md`.

Verdict: Needs fixes.

## Findings

- **[High] Releasing a domain silently destroys its gas and solute inventory.** `release()` zeroes `gm`, `gw`, and `sol` for every coarse cell, then drops the domain without recording any negative `ENV.account` flux; the UI's Release button calls this same path. This violates the architecture's matter-ledger rule and makes release/adopt cycles lose mass. (`xenocean-src/env/fluids.js:487-495`, especially 490-491.)

- **[High] `adoptRegion` can silently omit parts of regions that share a 4×4 coarse cell.** `rebuildMask()` assigns each coarse cell to just the first non-protected region it finds. With adjacent chamber regions on non-coarse-aligned boundaries, later domains lose those cells entirely; their WATER is neither counted nor simulated by that domain. The API does not reject or otherwise handle mixed-region coarse cells. (`xenocean-src/env/fluids.js:127-142`, `560-569`.)

- **[Medium] `closed: true` is not a movement boundary for adopted regions.** `adoptRegion()` defaults to closed, but the module only guards legacy `set()` writes; core WATER movement still swaps cells across region boundaries. The scan's lateral push also accepts an EMPTY neighbor without checking region/protection. An un-walled region can leak WATER and be charged as external loss instead of remaining a closed box. (`xenocean-src/env/fluids.js:560-569`, `171-176`, `865-881`; movement is in `xenocean-src/core.html:3178-3200`.)

- **[Medium] The public heat perturbation API can poison convection with NaNs for a zero radius.** `perturb(x,y,0,dT)` divides by `r*r`; at a coarse-cell center this evaluates `0/0`, then `clamp()` leaves `T[c]` as NaN. The next physics pass propagates it into buoyancy/`om`/`psi`; temperature cleanup at line 320 does not reset those persistent fields. This violates the no-NaN contract. (`xenocean-src/env/fluids.js:637-646`, `279-304`, `320`.)

- **[High / incomplete] A–D are setup helpers, not qualification tests; no fluids test suite is present.** `testCase()` constructs and returns a single stats snapshot, while `xenocean-src/tests/` contains only generic `smoke.mjs` and no `fluids.test.mjs`. Nothing asserts the brief's 10,000-tick <0.5% mass error, no-NaN/positive inventory, or A/B/C/D phase/interface behaviors. (`xenocean-src/env/fluids.js:909-930`; `xenocean-src/tests/smoke.mjs:1-20`; requirement: `xenocean-src/ARCHITECTURE.md:132`, `C:/temp/xo-notes/briefs.md:17-18` and issue-20 §7.6.)

- **[Medium] Resize can double-count external flux in the ledger.** `alloc()` saves `d.last.total`, but `d.last` is refreshed only every 30 fluid ticks. If an external liquid change was already reconciled since the last stats refresh, `remapDomains()` compares the new total to that stale snapshot and books the same difference to `lg.external`/`ENV.account` again. (`xenocean-src/env/fluids.js:92-115`, `455`.)

- **[Medium] Custom zero-duration looping machine paths can hang a simulation tick.** `setPath()` accepts a path object without validating durations; `machineTick()` repeatedly wraps while `m.t > seg.dur`. A looping path whose segments have `dur: 0` never advances `m.t` or exits the loop. This violates bounded-work expectations. (`xenocean-src/env/fluids.js:593-603`, `605-610`, `983-985`.)

