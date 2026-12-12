# Organisms / ecology — checkpoint A11

Experimental / Draft / HOLD. Final short behavioral checks use the calmer cumulative standalone SHA-256 `bc012b45bb759d8d47fb661488606c389070c655be8440e00fefd558bc018c28`, module digest `77d623cbff5ca3e4e21249fcc18abea1d904251269cddab7e7e4ba6419fcde73`. No organism implementation changes were needed for this checkpoint.

## Untouched authored arrival defaults

Six independent fresh runtimes compare two habitats under three conditions: the earlier `2d4b4b59…` product's untouched default, that same earlier product with only `crOutbreakShare` set to zero, and the new product's untouched default. Clock, seed and 384 × 240 native grid match. Ordinary arrival rates and weights remain at their authored values. Each condition advances thirty simulated seconds.

| Habitat / default seed | Earlier default population / Nibblebytes / outbreak arrivals | Calmer default population / Nibblebytes / outbreak arrivals | Ordinary arrivals in calmer default |
|---|---:|---:|---:|
| Kelp Cathedral / 6201201 | 36 / 14 / 13 | 24 / 2 / 0 | 7 |
| Colonial Gardens / 6201208 | 20 / 1 / 0 | 20 / 1 / 0 | 6 |

All initial material, field, actor and RNG states match. The calmer default's complete final native state—materials, velocities, fields, actors and RNG—matches the earlier product's zero-outbreak control **exactly** in both habitats. This identifies the outbreak setting as the cause of the changed early Kelp population, rather than attributing it to an unrelated render or species change. Ordinary external arrivals remain available.

Nibblebyte's template count is scaled by the existing native abundance multiplier: the compiled per-species limit is 18. Fourteen observed grazers in the earlier default therefore do not indicate a cap violation; the defect was unwanted outbreak crowding in a contemplative default. No native cap, lifespan, admission authority or historical behavior was changed to correct it.

All **eight** arrival-default witnesses pass. This short comparison establishes calmer initial recruitment, not permanent role balance; the separate A10 renewal experiment retains the late occupancy limit.

Receipt: `evidence/arrival-defaults-calm.json`. Reproduction: `xenocean-src/tests/living-arrival-defaults-browser.mjs`.

## Fresh wake causality at this exact candidate

The four-context causal replay passes all **eight** witnesses. OFF/OFF and ON/ON repeat exactly with matched initial state. Wakes ON produce **14,742** actual native liquid writes per run; OFF produces zero. Across 340 matched trajectory samples, mean ON/OFF path separation is **6.4121043 cells**, maximum **41.3386582 cells**. Native material and velocity hashes differ. Protection and finite-state checks pass; field feeding and sediment interactions are disabled to isolate the wake mechanism.

Receipt: `evidence/causality-calm.json`. The identical numerical outcome to the earlier A7 fixture is a new replay on this exact standalone, not a reused receipt.

## Fresh disturbance response

The separate four-context disturbance comparison also passes all **eight** witnesses. In its first simulated second, the quieter-left case travels **−3.59913 cells** in x and the quieter-right case **+3.46885 cells**. The left replay matches exactly. Sensing OFF removes the additional alarm response, and transient alarms recover. Actual native trajectories, finite state, protected material and independent wake/resource switches are recorded.

Receipt: `evidence/response-calm.json`.

## Review and limits

`A-BEHAVIOR-REVIEW.md` consolidates the actual evidence, owner-control semantics and remaining limits: bounded local navigation and memory, external admission reserves, finite resource-account boundaries, native lifetimes, intermittent grazing roles, opt-in lifecycle and the distinction between grid reconstruction and display-only resizing.

All tests here run actual generated products in software Chromium 159.0.8154.59. They do not claim physical GPU acceptance or substitute for the parent's separately recorded sustained presentation/performance campaign.
