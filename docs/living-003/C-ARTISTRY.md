# Living Worlds 003 — habitat artistry checkpoint 1

Experimental / Draft / HOLD. Source base: `42d527308b75b0656b9be05e5794548eb1e729c7`.

## Implemented

Eight existing habitats retain their IDs, native actor admission and physical materials. Kelp keeps its asymmetrical nave and tall crowns, now with broad twisted ribbons, seagrass and lavender branching fans. The mineral basin has subordinate vent outcrops and weathered mineral crowns. Migration retains open pelagic lanes with restrained reef-edge vegetation. Silt fossils now have broken crescent silhouettes and low rooted cover. Ice has a deeper roof, small hanging splinters and restrained inclined frozen strata. The research station keeps pump plenums and gate passage clear while differentiating its two culture beds. Fixed garden rafts have tapered mineral undersides, living crowns and branched trailing filaments.

Regolith chambers now have actual six-cell-thick reinforced arches in the existing ceiling rock. No open travel cell is filled. Small exposed charged-ore lenses lie near each chamber floor, while all seven remote veins remain. These material changes are coordinated with Specialist B; they are not a claim of successful delivery before B's native haul qualification.

All authored plant silhouettes are native STEM, FROND, CORAL or TENDRIL material. The new authored ribbons and fans establish visual structure; runtime submerged growth is a separate parent-owned mechanism to be integrated next. This checkpoint does not claim that every authored plant is a live programmed specimen.

## Qualification

Generated standalone SHA-256: `3d112f45af8e5f54efd56bf780a89886a49815161b621f2059be2ee2a11b6759`.

- 48 deterministic staged/admitted cases passed: 8 habitats × 3 grids (192×120, 384×240, 512×320) × 2 seeds. No invalid native footprints or overlapping admitted actors.
- Four actual-browser art checks passed: native bloom lineage, vent field change, field-derived plume pixels and historical-scene art inactivity.
- Fresh-page gallery capture at the prior colour-tuning intermediate produced all 8 scene images without errors. Its own `gallery.json` retains the exact intermediate HTML hash; it is not relabelled as final evidence.
- The browser uses Chromium headless shell and software ANGLE/SwiftShader. No physical GPU acceptance is claimed.

Compact exact receipts: `C-layout-checkpoint1.json`, `C-art-checkpoint1.json`. Local screenshots/raw reports: `ci-evidence/living-003/`; selected final integrated product must be recaptured before delivery.

## Reproduction

Use the existing build, `living-layout-check.mjs --all`, `living-art-check.mjs`, and `living-capture.mjs`. These browser harnesses accept optional `XO_CHROMIUM` for an existing Chromium executable; default installed-Playwright behavior is retained. `XO_PLAYWRIGHT` points to a directory whose node_modules contains Playwright.

## Immediate next work

Integrate conservative parent-owned living flora anchors into every wet habitat. Improve the four original species' internal pixel shading without changing their collision ink. Add a bounded material-aware edge-light pass, then repeat gallery and art/actor invariants on the integrated product.
