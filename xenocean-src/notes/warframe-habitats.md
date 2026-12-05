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
