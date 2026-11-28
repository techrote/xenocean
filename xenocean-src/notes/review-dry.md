# Dry module review — `xo/dry`

Scope: read-only review of `C:/temp/xo-wt/dry/xenocean-src/env/dry.js` (1659 lines; tracked, clean vs branch HEAD) against
`C:/temp/xo-notes/briefs.md:20-21` (dry C1), `C:/temp/xo-notes/issue-22.md`, issue-21 chamber C, and
`xenocean-src/ARCHITECTURE.md`. Line refs are `dry.js:N` unless noted. Findings are added as verified.

**Verdict: REVIEW IN PROGRESS.**

## Findings

### F1 — HIGH — Buried-actor self-rescue can never dig out of loose material (permanent freeze)
`dry.js:729-745`. Rescue work per tick is `d.power * DP.digRate * .07` (max 2.8*.07 = .196 for ionbadger; .056-.119 for the
others). If `d.work < k` the code sets `d.work = -0.0001`, breaks, then clamps to 0 (`:740`, `:743`), so work never
accumulates across ticks. Loose SAND costs .24 and SOIL .30 (`costOf`, `:148`), so at default `digRate=1` no species can
remove a single rubble grain. Only hard material or a full inventory falls back to `findPose` (`:735-738`). `dryTick`
returns early every tick while `buried>0` (`:745`), so any actor with a grain resting in its footprint (ejected spoil falling
back into the shaft, slumped ceiling, collapse rubble, legacy granular physics, which does not know about sprites) is frozen
until it starves. This defeats CRD-R3 "rescue/reroute trapped actors" and the seismic recolonisation story.
Fix: accumulate work like `tryStep` does (do not reset on shortfall), or fall back to `findPose` after N ticks.

### F2 — MEDIUM — Missing required tests / evidence
`xenocean-src/tests/` has only `smoke.mjs`; no `dry.test.mjs` for matter moved, exact mass conservation, zero water over
5k ticks, tunnels persisting >=3 eras, collapse before/during/after screenshots (brief `briefs.md:21`; `issue-22.md:54-56`;
`ARCHITECTURE.md:132`). `C:/temp/xo-notes/dry/` evidence was not checked by any test. None of F1, F3-F6 would survive such a
test suite, which is why they are still present.
