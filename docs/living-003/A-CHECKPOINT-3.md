# Organisms / ecology — checkpoint A3

Experimental / Draft / HOLD. Builds on A2 `fd14e9cdf68d9544e6dbe426b4da5ef60b088e2e`.

## Actual resource behavior

Hungry residents remember a feeding patch they actually perceived for at most sixty seconds. A displaced resident can return through local native routes. The remembered field is not sampled remotely: arrival can reveal that the patch has been depleted. A depleted local patch is forgotten, and sustained exploration searches beyond the immediate neighborhood. Replenishment resumes real field consumption. Chemical and photosymbiotic profiles use their respective chemical/light eligibility.

A territorial return now permits a complete feeding or rest cycle before resuming. This corrects a potential conflict where a pending home trip could repeatedly interrupt hunger relief as soon as appetite fell slightly below its threshold.

## Focused evidence

The extracted native suite passes **29 witnesses**. In controlled actual-movement fixtures:

- A hungry resident displaced sixty cells from a previously observed feeding patch returns within **0.3055 cells** of its location and consumes **0.08665** real resource units. The specific reserve ledger residual is `6.94e-15`.
- After local depletion, a resident travels **69.2948 cells** over ten simulated seconds of search. Replenishment then produces **0.03999** real uptake units. Disabling resource behavior produces **zero** additional uptake and clears its food memory.
- A pending territorial return remains interrupted while appetite falls from 0.9 through 0.6, then resumes after reaching 0.25.
- The fresh-runtime localized disturbance campaign continues to pass.

The tested local standalone SHA-256 is `9b68d4baf9ed421f1a3e9ff01e6cee0ca66251ce8faa20337de2fb59a5f011a0`. Detailed component receipts are `evidence/organisms-a3-native.json` and `evidence/response-a3-chromium.json`.

## Longer experiment harness

`xenocean-src/tests/living-succession-browser.mjs` runs three fresh-runtime fed/withdrawn pairs (two Kelp seeds and one Silt seed) plus an optional mid-run recovery condition. It records native paths, population, births/deaths, explicit source budgets, field inventories, macro-organism reserve accounting and the integrated aquatic-flora resource account when present. All experimental lifecycle settings are enabled explicitly; ordinary exhibition defaults remain off.

A sixty-second smoke campaign passed all initial-state, numerical, protection, budget and switch witnesses across all six conditions (`evidence/succession-a3-smoke.json`). This is harness qualification, **not** a completed twenty-minute lifecycle result. The substantial 1,200-second multi-seed campaign will run on the frozen integrated product containing new aquatic flora and authored roots.

The original predecessor twenty-minute lifecycle evidence is retained unchanged. Native material grazing, microbial ecology and field relaxation remain active in the new comparisons, so resource OFF is explicitly withdrawal of the added macro-organism uptake pathway rather than a claim of an absolutely food-free tank.
