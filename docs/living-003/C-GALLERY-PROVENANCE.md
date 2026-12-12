# Living Worlds exhibition images and embedded previews

The eight embedded Living Worlds previews were regenerated from genuine full-HD browser captures of one frozen cumulative candidate. No native scene, creature, material or physical lane was changed to produce the images.

| Capture property | Recorded value |
|---|---|
| Standalone SHA-256 | `bc012b45bb759d8d47fb661488606c389070c655be8440e00fefd558bc018c28` |
| Embedded source digest | `77d623cbff5ca3e4e21249fcc18abea1d904251269cddab7e7e4ba6419fcde73` |
| Browser | Chromium 159.0.8154.59 |
| Renderer | ANGLE Vulkan / SwiftShader, software |
| Viewport / native grid | 1920×1080 / 384×240 |
| Initial scene seed / native ticks | 71237 / 1,800 |
| Presentation | Actual Exhibition, native control auto-hide, reduced flash, disco off |
| Embedded thumbnail format | 200×125 WebP, quality .9, nearest-neighbour resampling |

All eight capture cases pass. Kelp's corrected ordinary defaults have 27 residents, including two Nibblebytes and zero outbreak-tagged arrivals. Gardens has 20 residents, one Nibblebyte and zero outbreak-tagged arrivals. Full species counts, world hashes, image hashes and the actual Exhibition state are retained in `C-preview-capture.json`.

The original full images, observation-controls screenshot, clean full-display Kelp image, contact sheet and complete runtime receipt are in `ci-evidence/living-003/calm-gallery-previews/`. The contact sheet is labelled Experimental / Draft / HOLD. The native five-form comparison from the preceding immutable mechanism candidate is in `ci-evidence/living-003/morphology-branchlets/`, with its own exact identity and `C-morphology-branchlets.json` receipt.

## Why the thumbnail input is a separate identity

Embedding the captured bytes changes `living-previews.js`, hence the generated product's content digest. The preview metadata deliberately preserves the exact input candidate above. It must not be relabelled as the later rebuilt evaluator. The final evaluator's gallery can be photographed again without changing this embedded capture provenance. A later selected dry-physics correction may also require a new Regolith gallery image; this earlier image remains accurately identified.

## Reproduction

Run `living-capture.mjs` with `--html <frozen.html> --ticks 1800 --viewport 1920x1080 --exhibition --out <captures>`, then `living-contact-sheet.mjs --captures <captures> --label 'Living Worlds · Draft / HOLD'` and `embed-living-previews.mjs --captures <captures>`. Rebuild the canonical standalone afterwards. Optional `XO_PLAYWRIGHT` and `XO_CHROMIUM` select existing runtime/browser installations. Ordinary product builds use the committed previews and require no browser dependency.

These software captures support presentation review; they do not establish physical GPU or monitor acceptance.
