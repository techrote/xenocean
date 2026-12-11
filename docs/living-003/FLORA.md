# Native aquatic flora

New explicitly aquatic programs use the existing native `plantInst`, `plantTick`, material arrays, collision and ecology gates. Historical programs retain their EMPTY-only writer. Five differentiated morphologies are available through `ENV.modules.livingFlora.plant(x,y,{kind,height,maxCells,direction,substances})`: kelp, fan, filament, seagrass, lumen. Coordinates and extents are native cells; direction is a world-space axis vector.

Roots require actual adjacent soil, sand or rock. Tissue extension requires connected living parent tissue, a legal region, no protected target or actor footprint, adequate native light and finite nutrient. Native field Float32 changes are measured and recorded as tissue resource; removed tissue is an explicitly exported resource account. This is a bounded plant account, not full thermodynamic closure.

Every WATER placement first finds a connected fine-cell path to actual EMPTY. Vacancy propagation exchanges complete material records one adjacent step at a time; protection and region layers remain spatial. All endpoints pass the native policy gate. A refused native write rolls the path and resource charge back. No fluid reservoir is used. Fully flooded sealed chambers refuse growth until physical space exists. Rooted colonies retain bounded regrowth attempts after disturbance and stop extending after losing attachment.

Work bounds: 24 colonies, 420 cells per colony, 8 placements per tick, 2,048 visited nodes per displacement search and 4,096 total search visits per tick. The lookup is a directed bounded search toward a reachable free surface, not a whole-world fluid solver. Current samples and local light bias candidate growth.

`tools/qualification/living-flora-browser.mjs` exercises native growth, water-record conservation, dark/depleted conditions, full chambers, protected targets, obstacle detours, regrowth, attachment loss and a sealed lower chamber. Receipts contain exact generated HTML hashes. `flora-development.json` is the initial nine-case development receipt; subsequent morphology and integrated habitat changes require newer receipts.
