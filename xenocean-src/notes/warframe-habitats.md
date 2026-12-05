# Warframe-inspired habitat pack (unofficial)

Original pixel-art interpretations of the fishing roster, using the native Xenocean critter engine and nine authored Worlds v3 scenes. Reference: [Warframe Wiki – Fishing](https://wiki.warframe.com/w/Fishing). Warframe belongs to Digital Extremes; no extracted assets or affiliation are implied.

| Scene | Species |
|---|---|
| Gara Toht Lake | Mawfish, Charc Eel, Norg |
| Eidolon Reed Ponds | Yogwun, Khut-Khut, Mortus Lungfish, Cuthol |
| Cetus Ocean Coast | Goopolla, Tralok, Sharrac, Karkina, Murkray, Glappid |
| Coolant Reservoir Lake | Echowinder, Kriller, Sapcaddy, Longwinder |
| Vallis Coolant Ponds | Eye-Eye, Tink, Brickie, Recaster, Tromyzon |
| Vallis Coolant Caverns | Scrubber, Mirewinder, Charamote, Synathid |
| Cambion Drift Exocrine | Kymaeros, Cryptosuctus, Lobotriscid, Ostimyr, Glutinox, Aquapulmo, Flagellocanth |
| Cambion Drift Deep Caves | Barbisteo, Amniophysi, Vitreospina, Duroid, Chondricord, Myxostomata |
| Duviri Maw Pools | Seonn, Xiran, Haav, Namaes, Inaak |

Build with `node xenocean-src/build.mjs`, open `xenocean-v3.html`, press **L → SCENES**, choose a scene prefixed **WF ·** and Load. Reroll changes terrain and initial placement. Each batch seeds common and rare specimens and uses native bounded motion, species weights and collision footprints. The freshwater, coolant, exocrine and Duviri pools share the legacy coolant simulation; their differences are visual, not a recreation of the game rules. Day/night, temperature and wyrm cycle variants intentionally coexist. Boot items are not critters. All new types have zero automatic legacy spawn weight. Existing scene and v2 source files are preserved.

The browser test covers all nine scenes, all 44 initial species, seed identity/variation, movement, protection, regional roster isolation and exit to legacy, and saves screenshots in CI evidence. Owner visual review remains required. The reference is a design guide, not evidence of pixel-for-pixel accuracy.

## Behavioural expansion (version 2)

Nine recipes now stage deeper coolant: waterline fractions changed from 0.36, 0.39, 0.3, 0.39, 0.4, 0.35, 0.38, 0.36, 0.39 to 0.17, 0.21, 0.14, 0.18, 0.21, 0.25, 0.17, 0.24, 0.19 (smaller = deeper). Common species seed five, uncommon three and rares two, in bounded mixed/cohort clusters; admission of one per species is attempted first. The ordinary population cap is 64. Actual liquid inventory depends on grid, terrain and colonies.

44 explicitly authored behaviour profiles combine distinct temporal sequences, wet-depth preferences, mixed-species cohesion/alignment, non-lethal patrol startle, escorts, shelter, surface skimming, sediment probing and flow response. Coolant velocities are sampled from the actual cell solver; wakes apply bounded tail/jet/wing/pump/pulse/stir impulses only to existing unprotected WATER cells, at most 512 writes/tick. No material is created or deleted by the coupling. The optional ENV card exposes independent social, liquid sensing and wake controls and live counters. Pixel wakes are low-flash tracers and species retain crisp silhouettes over the water tint. Other scenes are untouched. These are gameplay behaviours inspired by the creatures, not canonical biology or calibrated fluid dynamics.

Qualification: focused V8 adapter witnesses for unique profiles, mixed-species steering, actual velocity response, wet refuge seeking, protected-cell and mass invariants, and legacy isolation. Real browser tests also assert deeper initial coverage, mixed interaction and actual wake writes in every scene. Full browser/visual qualification is separate.
