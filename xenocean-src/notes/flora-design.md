# Xenocean flora: cell-grown flowers, vines and bushes

Design proposal only; no implementation or repository edits. All extraterrestrial organisms below are speculative visual/ecological hypotheses, not claims of detected life. This first-pass document will be refined against the current scene definitions and core growth/render paths.

## Proposed collection

| Species | Form | Intended habitat | Visual pitch |
|---|---|---|---|
| Brinebell Crown | Flower | Enceladus vent shoulders | Ice-blue hanging bells on a forked, luminous stalk. |
| Mirrorcup Anemoflower | Flower | Europa under-ice shelves | A silver-violet cup with alternating petal rings. |
| Ladderlace | Vine | Europa fractures; Lua Facility wet chamber | A two-rail climber with tiny ladder rungs and curled tips. |
| Amber Lantern Heath | Bush | Titan hydrocarbon shores | Low charcoal fans carrying warm amber lanterns. |
| Switchlight Wisteria | Vine | Lua Facility managed growth chamber | Scaffold-climbing cables with descending programmable-looking flower clusters. |
| Dust-Crown Aster | Flower | Lua Crustdust; Facility dry chamber | A rust-red rosette opening into a bone-white star without water. |
| Copperwire Briar | Bush | Lua Crustdust; Facility dry chamber | A hollow copper tumble-crown with turquoise growing tips. |
| Terminator Ribbon | Vine | TRAPPIST-1 e twilight habitat | Braided ribbons that climb toward light without entering overheated cells. |
| Duskfan Myrtle | Bush | TRAPPIST-1 e temperate margins | Layered indigo fans with pink marginal buds and deep negative space. |
| Pressure Rosette | Flower | LHS 1140 b ocean/vent refugia | A squat nested rose of jade plates and pearl centres. |
| Ventglass Thicket | Bush | LHS 1140 b; TOI-270 d liquid-ocean hypothesis | A glass-green antler shrub tipped with chartreuse bead clusters. |
| Embercoil | Vine-like biomorph | TOI-270 d continuum experiment | A mineral-analogue coil; explicitly abiotic in supercritical/abiotic scenes. |

## Architecture constraints already checked

- Modules are IIFE-inlined beside core bindings. Use `ENV.register('flora', api)` and existing events, not a new simulation engine.
- `envSub` is an 8-bit substance identity attached to legacy material types; `set()` resets the substance to that material's scene default. A successful flora write must explicitly restore its registered substance variant.
- Use `postStep(dt)` for bounded growth and `render(data,census)` for cell recolouring; overlay is optional and decorative only. Render must never drive growth or consume simulation RNG.
- Standard fields are `temp` (normalised 0–1), `nutrient`, `chem`, and `light`; flow is available through the fields module. Missing optional modules require explicit fallback behaviour.
- Respect both scene and destination-region policies, protected cells, containment, and finite nutrient/energy stocks. Dry organisms must not create WATER, coolant, drips, or liquid death products.
- Use `ENV.simTime`, `ENV.tick`, `ENV.rng`, and `ENV.hashSeed` for reproducibility. No wall-clock animation or `Math.random` in flora logic.
- Existing scenes with `ENV.scene === null` remain unchanged. Scene unload/reset must clear flora state. Matter changes must use `ENV.account`.

## Refinement checklist

Check legacy plant types, growth API, ownership and core render behaviour; identify actual scene/region IDs and abiotic regimes; then specify connected-cell algorithms, hex palettes and stable cell variation, FLASHY/reduced-flash behaviour, field and creature interactions, dry policy, per-species budgets, ASCII silhouettes, lifecycle integration and validation targets.
