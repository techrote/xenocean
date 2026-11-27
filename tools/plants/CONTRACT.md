# Plant program contract (xenocean)

You write a standalone JS module that registers growth programs for a falling-sand alien fish-tank game.
Test with: `node C:\temp\plants\harness.js C:\temp\plants\<yourfile>.js <programIndex|-1 for all> [rootX]` (prints ASCII + stats). Iterate until the shapes look good. Do NOT edit xenocean.html or harness.js. Do not run a browser.

## Module shape (plain JS, no imports, no DOM)
```js
PLANT_PROGRAMS.push({
  name:'hilbert thicket',      // shown in the UI genome list, 2-3 words
  seed:'#a1b2c3',              // seed colour (distinct, pleasant)
  every:6,                     // sim ticks between step() calls (default 6)
  maxCells:400,                // framework stops the plant after this many placed cells
  init(p,a){ /* p.x,p.y = empty cell just above the soil where the seed sat; p.s = {} your state; p.g gene id */ },
  step(p,a){ /* place a few cells (1-4); return false when finished/blocked */ }
});
```
`a` API: `a.W,a.H` grid size (y grows DOWN; up = y-1); `a.mats` = {STEM,FROND,VINE,TENDRIL,REED,CORAL,CRYSTAL,THORN,GLOW,PETAL,LILY,POD,BLOOM,CACTUS,FUNGUS}; `a.empty(x,y)`; `a.at(x,y)` (material id, 0=empty, out of bounds=8 rock); `a.put(x,y,mat)` -> true if it placed (only into EMPTY cells; rounds coords); `a.rand(n)` int in [0,n); use Math.random() for floats. Plant cells are static once placed; they do not fall.

## Rules
- Plants must be attached: every placed cell must be 8-neighbour-adjacent to the root or an earlier cell of the same plant (so it looks continuous). Gaps are allowed ONLY as deliberate holes inside the pattern (space-filling curve with gap-iness = the curve is sampled with periodic or random holes, or large voids, but the visible structure stays connected via diagonals).
- NO solid triangles/blobs: filled area must stay <= ~55% of the bounding box. This is the opposite of the old fern fan.
- Size: grid is ~384x240; a plant should span roughly 15-70 cells wide/high and reach up to ~60-80 cells tall at most. Grow from the root upward/outward (the root is on the ground). Growth must stop (return false) when blocked for ~10 consecutive steps or finished.
- Use varied materials per plant (2-4 of: VINE, TENDRIL, STEM, REED, CORAL, CRYSTAL, THORN, GLOW, PETAL, LILY, POD, BLOOM, CACTUS, FUNGUS) for colour variety: trunk/backbone one material, accents (GLOW/PETAL/BLOOM/POD) sparingly at tips or every Nth cell. Avoid FROND (reserved/removed).
- Randomise per instance (orientation, mirrored, size, gap seed) so no two plants are identical.
- Keep code compact (< ~90 lines per program), fast (step() must be O(small), no per-step allocation of big arrays — precompute the curve in init), no globals except PLANT_PROGRAMS, deterministic crash-free for blocked cells (skip blocked curve cells and continue; never loop forever).
- Reply with: file path, program names, and a 1-line description each. Keep the reply under 15 lines.
