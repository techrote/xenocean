# AQUATIC-RENAISSANCE-001 — Draft/HOLD

Base: accepted PR #18 / main merge cc0cbd28ffcda43cd02cabfd1b86ce97ed019863. Predecessor application f823ecede5aadfd7ee70d4f88d51dead65fe7d5b. Follow-up #19. No historical branch merge, v2 edit or deployment.

## Implementation and tour
Six new synthetic scenes: Luminous Abyss, Spectral Reef, Tidal Estuary, Plankton Weather, Submerged Facility and Vortex Garden. Existing Worlds catalogue preserved. Existing field transport, fluid and devices retained; authored aquatic region medium is distinct from legacy discrete WATER. No new fluid solver. Four bounded classes consume local nutrient and respond to chem/light, thermal state and currents. Reserve reproduction divides parent biomass. Respiration, intake and export are counted; residual is internal reserve accounting, not complete ocean mass. Suspended material is a coarse field, not persistent sediment. 
In ENV, compare regional optics, reference Canvas and Off. Use survey probe (arrow keys in Player mode) or Inspect next click, feed and disturb on wet cells. Dry cells reject these interventions. Current gain scales jets; thermal currents can remain. Existing player semantics are unchanged. Submerged Facility is a small scene recipe reusing regions/devices, not a new Facility architecture.

## Local qualification
Exact generated HTML tested in hosted Chromium via Playwright set_content (administrative browser policy prevented file and local HTTP navigation). 184×112. Six scenes each replayed deterministically and advanced 600 ticks. Vortex Garden 2,400 ticks: 249 survivors, 62 births, 3 deaths, no invalid positions, reserve-accounting residual -3.45494e-10. Population cap 384. Current control changed trajectories; chamber masks distinguish IDs and reject dry feed/disturb; nutrient in feed witness 0.45 → 0.57. Accepted scene transition and default disco/reduced-flash checks passed. Actual six scene browser captures retained in owner package. Aquatic step timing ~0.10–0.34 ms in hosted small-grid test, not physical GPU performance. Byte-identical repeat build; extracted package tested again. Test: python xenocean-src/aquatic-check.py after building. Requires Python Playwright and Chromium (CHROMIUM environment variable overrides default).
Generated evaluator SHA-256: 5d075f2013dae84d3d865cf745dcd678b44b403c824fa9d20bd2472f9d922c6f. Owner ZIP delivered through chat, corresponding changed blobs verified:
- aquatic.js 69c14ded0040e2123755899e80f9b53fe155d277
- core.html 5636ca9c1d71029dca0a8faf2d1d6abadf98f312
- manifest.json 618b922fc8eb8fba03d2eb841ef55fba2514322f
- aquatic-check.py ed2ff7a142cb0be680bb52dccb728a643366c119

## HOLD
WebGL2 unavailable in hosted browser. Masked shader path implemented, but not compiled or evaluated against a physical GPU. Firefox unavailable. Full inherited CI, storage/file-origin behavior, physical visual/interaction acceptance, higher-resolution and long-duration stress, comprehensive device and persistence/undo qualification outstanding. Existing v2 files are untouched, but full v2 regression suite has not been rerun. The optical reference is the qualified path. Do not merge or deploy until owner acceptance and appropriate CI. Preserve negative evidence and do not characterize these synthetic quantities as calibrated physical units.
