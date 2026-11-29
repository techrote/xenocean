# Xenocean

A pixel falling-sand "alien fish tank" in a single HTML file. Open `xenocean.html` in a browser (needs no build). Live: https://techrote.github.io/xenocean-v2.html

## Layout
- `xenocean.html` — current game (v2.0)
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
