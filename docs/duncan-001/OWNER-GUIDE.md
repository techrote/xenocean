# Duncan's Barbershop Fishtank — Draft / HOLD

Base: 15a65cedb819e86962880b6740a788c667be4659, owner-authorized merged Plasma Grove tree e6ccea54ad5794ec98f691b2bf0152155baba54f. This is newer than the requested 1ffd2d7 intake; the existing 23 worlds and the canonical Plasma Grove startup remain retained.

## Open the exhibit
Download xenocean-duncans-barbershop.html and open it locally in Firefox or Chromium. It boots directly into Duncan's habitat, with the cuttlefish selected initially. Click EXHIBIT and **Use crayfish** to swap to the copper crayfish; **Use cuttlefish** switches back. The ordinary SCENES panel has the same two choices whenever Duncan's habitat is loaded. Switching preserves the grid and the nine companions; rebuilding the habitat restores the cuttlefish default. Click EXHIBIT to hide ordinary editing tools; Escape returns to the controls. Use SCENES to select any historical world; in the canonical xenocean-v6.html, choose Duncan's Barbershop Fishtank from SCENES. Use L → Critters → Pass through soft foliage to compare collision rules. Use the original Coolant Storm tool and inspect the real droplets; no full-column water fill is used.

Rebuild: node xenocean-src/build.mjs and node xenocean-src/build.mjs --duncan. Verify each with --check. Both files are generated from the same sources. Canonical SHA-256: e524623046b0fdcdc07feabb3806e71bf9467a39b5c9337aee7239292c46766d. Duncan SHA-256: 9b6bc32075a8a6e04a9ebe6b284a5fee5adc53d613d584b0462c4895b1a14c38.

## Authored decisions
One pearl/copper cuttlefish (or one copper crayfish), three coral shrimp and six silver/blue shoalers use the native actor engine. They are fictional open-plasma-adapted animals, not real-world husbandry models. The scene uses a low charcoal plinth, narrow brass accent, tropical side planting, open central lane, restrained cool plasma and a 4% initial native coolant budget. No top roof lip and no local optical water-column fill. All usual controls stay accessible. Soft foliage traversal is opt-in per scene: Duncan enables it; previous scenes default off. The native movement, crawler support, reef goals and living planning share selective actor-only passability. Protected cells, rock, soil, sand, rigid coral, crystal, cactus and thorn remain blocking for ordinary animals; the native burrower granular exception remains. The collision mode never makes plant cells open to fluid or rewrites them.

## Evidence and limits
- The pre-change canonical HTML was reconstructed byte-for-byte from the exact retained sources (SHA-256 61386b20f939938d21aaab7653df3a0bd5a16b40ace8a2c64253d651b3e425a7).
- Both complete generated scripts passed JavaScript parse checks. A deterministic static-grid test executed the actual extracted native movement and living planner: three swimmer species, a crawler, foliage preservation, historical mode and protected/rock/crystal/thorn adverse controls.
- The retained browser suite now includes the tenth living scene, exact population, trajectory, sparse coolant, bespoke startup and screenshot checks. Hosted results and aesthetic review are pending; no physical GPU or long-duration exhibition claims are made.
- The style-reference image was not available as a readable attachment in this session. The written visual direction was used. No mainline merge or deployment.


## Centerpiece alternative
Native crayfish uses the existing supported crawler and a dedicated segmented copper-and-orange sprite. Safe substitution locates a clear legal footprint before retiring the old hero, refuses if blocked, and preserves the other nine actor identities. The actual extracted native fixture passed: 43.2 cells of supported movement through foliage, unchanged material grid, companion identity preserved, blocked replacement preserves old centerpiece. Fresh Chromium/Firefox hosted targeted screenshots and population/motion tests are required before visual acceptance. The initial candidate’s source job passed, but the cumulative catalogue expectation and missing preview needed correction. The unchanged legacy xenocean.html WebGL overlay failed in recovery CI; its cause is not yet isolated.
