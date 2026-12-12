# Organisms / ecology — checkpoint A10

Experimental / Draft / HOLD. This checkpoint qualifies actual native replacement arrivals and preserves the limits found during that observation.

## Ordinary external renewal

Two fresh browser runtimes advance 900 simulated seconds on standalone SHA-256 `2d4b4b5938d349c4ef4f7f9b71b0e75f149a2d456c9d351d239e36b9bb2fc5bc`, module digest `26eb6b533c38fb480b68965cb97248bcaee6c69cdda3cd344083b89e3e50ac92`. The scene-authored `mossmunch: 0.4` arrival weights and ordinary native rates remain unchanged: 0.004 per tick in Kelp, 0.003 in Colonial Gardens. Grid: 256 × 160 at 60 Hz.

The harness explicitly disables outbreak recruitment to isolate ordinary arrivals. Lifecycle stays at the scene default OFF. It never admits creatures, supplies resources, changes destinations or pauses native growth. Every newcomer is recorded with native identity, source, time, sampled movement, meals and maximum observed reserve.

| Observation | Kelp Cathedral / 6201201 | Colonial Gardens / 6201208 |
|---|---:|---:|
| Initial authored residents | 17 | 14 |
| Ordinary external arrivals, all species | 55 | 56 |
| Ordinary Nibblebyte arrivals | 3 | 1 |
| New grazer arrival times, simulated seconds | 48, 123, 237 | 358 |
| Managed births | 0 | 0 |
| Exact admission-reserve imports | 12.96 | 12.60 |
| Final living population | 68 | 68 |
| Final living Nibblebytes | 0 | 0 |

Both habitats therefore admit a real replacement **after** the original grazer's unchanged 210-second native lifespan. Incoming residents and their initial 0.18 reserve are external imports. They are not reproduction, spontaneous biomass or nutrient supply. The observed import account equals `0.18 × (initial residents + external arrivals)` within numerical precision.

## A replacement really consumes paid tissue

The Colonial Gardens newcomer arriving at 358 seconds records fourteen successful native meals. Its reserve rises from 0.18 to **0.18195999667048454**. Because this dedicated grazer has no dissolved-field feeding and lifecycle is off, that gain is the 70% assimilation share of **0.002799995243549347** real paid tissue. The flora records two consumed paid cells and exactly the same consumer-transfer amount. The original Gardens grazer had zero paid-tissue uptake before it retired, so this is a demonstrated replacement-consumer pathway.

Kelp's newcomers also make real native meals, but their maximum reserve stays 0.18: the observed bites were historical/unowned tissue. Kelp's thirteen paid-cell consumptions and 0.0169999972 finite transfer belong to its original authored grazer. The evidence keeps those mechanisms and identities separate.

The largest absolute organism-reserve residual is `1.400e−11`; flora's specific residual is zero. Remaining reserves from normal native retirement export explicitly. Native field uptake and finite environmental source budgets continue to have separate accounts.

## Observed persistence limit and calm defaults

Low-weight ordinary arrivals provide replacement opportunities. They do **not** guarantee uninterrupted occupation of every ecological role. At the end of both trials the native population cap of 68 is occupied by longer-lived species, while every short-lived Nibblebyte has retired. Kelp has a living grazer in 237 of the 691 sampled seconds after the original-lifetime threshold; Gardens in 210 of 691. No forced turnover, reserved slots or artificial life extension is introduced to make those figures look continuous.

The earlier normal default also permitted the separate inherited outbreak pathway. Its grazer-only food filter made the newly eligible Nibblebyte the sole mapped candidate for abundant fronds; a small ordinary relative weight therefore did not limit those additional outbreak admissions. Habitat C's independent review found conspicuous early edge clustering. C11 changes only Kelp/Gardens scene defaults to `crOutbreakShare: 0`, while retaining native outbreak controls for deliberate Lab use and leaving historical behavior unchanged. That later default matches the intervention used in this receipt, but **does not change this receipt's exact input identity**. A separate untouched-default comparison qualifies the final calmer product.

## Qualification and receipts

All nine renewal witnesses pass: an authored founder; real low-weight ordinary configuration; observed ordinary grazer arrivals; replacement presence beyond the original lifetime; at least one replacement actually arriving after that lifetime; zero managed births; exact imported reserves; finite accounts/population/source budgets; and an unchanged input standalone. No browser errors occur.

- Summary: `evidence/grazer-renewal-checkpoint4-summary.json`.
- Full lossless receipt: `evidence/grazer-renewal-checkpoint4.json.gz` (236,085 bytes uncompressed; 26,372 compressed).
- Uncompressed receipt SHA-256: `4df511c219a26865c4006948fbdffa4ef3a1c668cf051343b0a1d6bfde6fd62d`.
- Actual replacement captures: `evidence/renewal-checkpoint4/living-kelp-cathedral-native-arrival.png` and `evidence/renewal-checkpoint4/living-colonial-gardens-native-arrival.png`.
- Reproduction harness: `xenocean-src/tests/living-grazer-renewal-browser.mjs`.

This is finite-duration ecological qualification in software Chromium, with rendering skipped while advancing the clock. It does not establish indefinite equilibrium, continuous grazing, complete food-web closure or physical GPU performance.
