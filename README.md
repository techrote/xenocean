# Xenocean

A pixel falling-sand alien fish tank and environmental exploration sandbox. **Worlds v3** adds authored local/exoplanet scenes, environmental fields and devices, ecology, regional succession, optics, bounded fluid domains and dry regolith systems. No server or backend is required.

## Play Worlds v3

1. Install Node.js (CI uses Node 24), clone/download this repository, and run `node xenocean-src/build.mjs` from the root.
2. Open the generated `xenocean-v3.html` in Chromium or Firefox. Alternatively obtain the standalone HTML from a successful [Worlds qualification artifact](https://github.com/techrote/xenocean/actions/workflows/xenocean-worlds.yml).
3. Press **L**, choose **SCENES**, select a world and seed, then Load. Preset settings remain separate from destructive scene replacement. Explore **ENV** for fields, devices, diagnostics and optics. Disco palette cycling is off by default; the **Disco palette cycling** checkbox explicitly enables it. Reduced flash is on by default. Normal plasma animation and the FLASHY/REALISM/MECHA layers remain available.
4. For comparison, open the unchanged legacy `xenocean.html` (v2). The historic live v2 demonstration is https://techrote.github.io/xenocean-v2.html.

Worlds is a speculative sandbox, not calibrated planetary physics. Full-screen WaterField is suppressed in mixed/dry and non-water worlds; per-region masking, dedicated aquatic/facility subsystem expansions and physical GPU qualification remain follow-up work. See [reconciliation ledger](xenocean-src/notes/reconciliation-001.md).

## Reef companions

Worlds v3 adds four small animated pixel-art companions: seahorses (upright hover and fluttering fin), starfish (slow seabed crawler), angelfish (striped shoaling glider), and bug-eyed goldfish (round orange body and wagging tail). They recruit in the legacy-style v3 tank and selected water worlds, especially Spectral Reef. Dry/abiotic habitat and population limits still apply. Press **L → ENV → Reef critters**, choose a companion, select **Place critter**, and click an eligible location. Aim near the seabed for starfish. Esc cancels placement. The historical v2 HTML remains unchanged.

### Critter Cove

Open **SCENES → Critter Cove** to load a dedicated fantasy aquarium with all sixteen companions present at the start: seahorse, starfish, angelfish, bug-eyed goldfish, puffer fish, clown loach, clown fish, microcrab, catfish, ratfish, furry mossball fish, Skunk Clown, Three-band Anemonefish, guppy, nanoshark and decactopus. Calm currents, clear swimming lanes, a flat seabed and sparse coral/kelp leave space for the full collection. The Cove starts with 23 residents across sixteen species, including small companion shoals. Species-specific timed routines, local homes, mixed-family shoaling, personal space, startle and curiosity use the normal steering and habitat gates. The Critters group exposes Sprite edge highlights; Cove also reduces water and terrain edge lighting. Predation and era retirements are disabled in this scene by default; all sixteen are also available through the ENV placement picker. The new catalogue tile uses a clearly identified source-sprite illustration; older scene screenshots are unchanged. This is a fantasy aquarium, not real-world mixed-species husbandry advice.

## Layout
- `xenocean-src/core.html` and `xenocean-src/env/` — authoritative editable v3 source
- `xenocean-v3.html` — generated standalone distribution (not a second editable source)
- `xenocean.html` — unchanged legacy v2.0 compatibility application
- `versions/` — every surviving incremental backup, numbered in order. Each `NN-pre-X` file is the state *before* step X was done.
- `tools/plants/` — standalone plant-program modules and test harness (`node tools/plants/harness.js tools/plants/hilbert.js -1`)
- `tools/player/` — Player Mode modules (events, director, adapter, UI) with a mock API and tests
- `tools/calm_patch.js` — quiet-UI layer

## Biome presets
Press `L`, open **PRESETS**, choose a built-in biome and press **LOAD**. The collection ranges from Moonlit Sanctuary and Kelp Cathedral to Abyssal Hunt, Stormglass and Glitch Bloom.

Loading changes settings without rebooting the tank; use **LAB → Reboot biome** only if you want new banks. Built-ins preserve the grid, critter switch and population cap, respect group locks, and remain separate from your saved presets.

## Milestones (git tags)
| Tag | Snapshot | What it marks |
|---|---|---|
| `baseline` | 01 | Earliest surviving state (38 KB) |
| `critters-currents` | 06 | Plasma, currents and moving critters in place |
| `programmed-plants` | 09 | Triangle plant removed; vines, patterned and space-filling-curve plants (22 programs) |
| `pre-player` | 11 | Colourways and window-matched aspect ratio; last state before Player Mode |
| `v2.0` | 16 | Player Mode, tools/mods, LUT plasma, radial gravity, quiet UI, soil/sand texture |

Each snapshot is also one commit (author dates = backup file times), so `git log` walks the history. Snapshot descriptions are inferred from backup names and work notes.
