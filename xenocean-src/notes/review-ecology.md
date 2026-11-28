# Ecology / eras review

Verdict: Needs fixes

## Findings

1. **[High] Seeded ecology/era simulation is nondeterministic.** `xenocean-src/env/ecology.js:224-229` chooses dry-seed compilation with `Math.random()`, and `xenocean-src/env/eras.js:192, 206-208, 294, 437, 448, 455, 466, 485, 489, 492` use `Math.random()` for event selection, transport impulses, actor outcomes, and transformations. This violates the architecture rule to use `ENV.simTime`/`ENV.rng` for scene logic (`ARCHITECTURE.md:115-117`) and the scene contract's deterministic `(version, seed, W, H)` behavior (`ARCHITECTURE.md:69-71`). Identical seed/tick inputs can produce different dry growth, footprints, and era results. Use event/context RNGs (or a deterministic per-cell/tick hash) throughout. The supplied tests do not perform a same-seed repeatability assertion.
