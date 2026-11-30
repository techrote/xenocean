# Optics review — xo/optics

## Finding 1 — required ENV UI module is absent (missing spec item)
- **Evidence:** `xenocean-src/env/manifest.json:20` declares `env-ui.js`, but `xenocean-src/env/env-ui.js` is absent (the worktree's `env/` inventory contains only `env-core.js`, `manifest.json`, `optics.js`, and `render-base.js`).
- **Contract/spec:** `briefs.md:14-15` assigns `env-ui.js` and requires the ENV panel in `#envHost`; `xenocean-src/ARCHITECTURE.md:107-110` requires REALISM/FLASHY/MECHA toggles, event triggers, diagnostics overlays, and inspector hosted via the `ui` event.
- **Impact:** No ENV panel can expose the required feature toggles, reduced-flash, abiotic, MECHA intensity, event trigger, diagnostics, inspector, or HUD. Marking the missing module `optional` only prevents a build failure; it does not satisfy the owned deliverable.
- **Recommendation:** Add `xenocean-src/env/env-ui.js`, subscribe to `ENV.on('ui', ...)`, mount a card in `hosts.env` / `#envHost`, wire controls through `ENV.setFeature` and the relevant module APIs, and verify accessibility/state synchronization.

**Verdict: Incomplete (at minimum, the required ENV UI deliverable is missing).**
