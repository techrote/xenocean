## scenes — reviewed after reading 4 files

**Needs fixes.** `scenes.js:750-795` claims an atomic commit but has no rollback: after `snapshot()`, it emits `sceneUnload`, applies parameters/resizes, clears the live world and begins copying staged data; any exception is merely logged and returned. The saved checkpoint is not restored, so a failed commit leaves a partially reset/mutated simulation (and unload listeners may already have discarded module state), violating the loader contract. Restore the snapshot or make all potentially throwing work occur before live mutation, and do not report a recoverable load failure with corrupted state.

`scenes.js:786` catches and suppresses every deferred `after()` failure after the scene is already live, then emits `sceneLoaded` and returns `ok:true` (`:790-804`). Lua recipes rely on this hook for critical cross-module setup (`scenes-lua.js:174-177,289-292`), so a missing/failing integration silently produces a scene whose advertised containment/crustdust mechanics are absent. Treat required post-commit setup as validated/transactional, or surface failure and restore.

## fields — reviewed after reading 2 files

**Incomplete.** `fields.js:374,377` call `startFieldJob()` / `runFieldRows()`, which are defined nowhere (only the generator `fieldJob` at `:203`). The first `postStep` after any scene activates fields (`:508`) throws ReferenceError, so sources, diffusion, light and flow scheduling never run and the step loop errors. Leftover `overridden`/`nextCost` (`:30,33`) indicate an unfinished refactor.

Workload cap not enforced: `:370-373` lets light/flow run as first job of a tick even when cost exceeds `workCap`; `flowRun` (`:292-355`) does ~(iters+4)×fw×fh (~46k at 96×60) vs a 14k cap, and scene `flowParams.iters` is unvalidated (`:486`).

`:481-489` `env.ambient`/`flowParams` bypass `define()` validation, so NaN/out-of-range values can enter layers.

`devices.js:323` sluice removal clears every protected ROCK in its planned cells, not just gate cells it installed, so authored protected terrain can be excavated. `devices.js:301` `place()` activates fields with `ENV.scene===null` (legacy guard).
