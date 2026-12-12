# Xenocean v6 / Living Worlds

An original pixel-art environmental sandbox with falling-sand materials, procedural flora, native autonomous organisms, real liquid feedback, and dry excavation colonies. **Experimental / Draft / HOLD** pending cumulative qualification and owner acceptance.

v6 extends the exact cumulative Critter Cove product, preserves its fifteen worlds and sixteen companion species, and adds eight original Living Worlds plus four native species. Useful behavioural and liquid-feedback ideas from the separate Fishing Worlds investigation are implemented as reusable organism capabilities; that content pack is not a v6 dependency.

## Play the standalone candidate

Download **[xenocean-v6.html](xenocean-v6.html)** using GitHub's download button, then open the saved file in Firefox or Chromium. Everything is embedded; there is no backend, installation, external asset request, or account requirement. The [Living Worlds workflow](https://github.com/techrote/xenocean/actions/workflows/xenocean-living-worlds.yml) also supplies a standalone evaluator artifact for each successful candidate.

The startup environment is **Kelp Cathedral**. Use **SCENES** to visit the complete catalogue and **LIVING** for organism/environment experiments. **L** enters Lab Mode; the full **ENV**, presets, material controls, optics, and original tools remain available. Reduced flash starts on and disco palette cycling starts off. The unchanged v1–v5 public editions remain historical comparisons.

- [Owner testing guide](docs/living-002/OWNER-GUIDE.md) — useful interventions, comparison switches, and what to look for.
- [Implementation and qualification](docs/living-002/REPORT.md) — demonstrated capabilities, measurements, and limitations.
- [Exact-source provenance](docs/living-002/PROVENANCE.md) — selected cumulative source, independently based donor, and publication authentication.
- [Organism architecture](xenocean-src/LIVING-ORGANISMS.md) — native extension points, bounded navigation, state, and resource accounting.

## Reproduce the build

From the repository root, run `node xenocean-src/build.mjs` with Node.js (CI uses Node 24). The resulting `xenocean-v6.html` is generated from `xenocean-src/core.html`, `product.json`, and the ordered environment manifest. Run `node xenocean-src/build.mjs --check` to verify exact byte reproducibility. The embedded `XO_PRODUCT.sourceDigest` identifies the canonical inputs without introducing a build timestamp or self-referential commit hash.

Normal builds need only Node. Browser qualification and preview recapture additionally use Playwright. The captured scene thumbnails are committed generated assets; they are never separate implementations. Do not hand-edit the standalone HTML.

## Scope and limits

Living Worlds is a speculative, controllable artificial-life simulation. Its velocity feedback and conservative material exchange are real native simulation operations, but they are not calibrated hydrodynamics. Ecological lifecycle is an explicitly experimental, opt-in mechanism. Long-term equilibrium and owner desktop GPU performance require additional evaluation. See the linked report for evidence boundaries.

## Reef companions

Worlds v3 adds four small animated pixel-art companions: seahorses (upright hover and fluttering fin), starfish (slow seabed crawler), angelfish (striped shoaling glider), and bug-eyed goldfish (round orange body and wagging tail). They recruit in the legacy-style v3 tank and selected water worlds, especially Spectral Reef. Dry/abiotic habitat and population limits still apply. Press **L → ENV → Reef critters**, choose a companion, select **Place critter**, and click an eligible location. Aim near the seabed for starfish. Esc cancels placement. The historical v2 HTML remains unchanged.

### Critter Cove

Open **SCENES → Critter Cove** to load a dedicated fantasy aquarium with all sixteen companions present at the start: seahorse, starfish, angelfish, bug-eyed goldfish, puffer fish, clown loach, clown fish, microcrab, catfish, ratfish, furry mossball fish, Skunk Clown, Three-band Anemonefish, guppy, nanoshark and decactopus. Calm currents, clear swimming lanes, a flat seabed and sparse coral/kelp leave space for the full collection. The Cove starts with 23 residents across sixteen species, including small companion shoals. Species-specific timed routines, local homes, mixed-family shoaling, personal space, startle and curiosity use the normal steering and habitat gates. The Critters group exposes Sprite edge highlights; Cove also reduces water and terrain edge lighting. Predation and era retirements are disabled in this scene by default; all sixteen are also available through the ENV placement picker. The new catalogue tile uses a clearly identified source-sprite illustration; older scene screenshots are unchanged. This is a fantasy aquarium, not real-world mixed-species husbandry advice.

## Layout
- `xenocean-src/core.html` and `xenocean-src/env/` — authoritative editable v6 source
- `xenocean-v6.html` — generated standalone distribution (not a second editable source)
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
