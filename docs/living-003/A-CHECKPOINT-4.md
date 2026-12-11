# Organisms / ecology — checkpoint A4

Experimental / Draft / HOLD. This is a measured correction to a retained A3 failure, not an expansion to full-grid pathfinding.

## Cause and correction

A deeper protected U-shaped alcove defeated the A3 distance-only local planner. Over eighty simulated seconds, its resident issued 106 bounded queries and followed 33 locally valid routes, yet never got within 30.78 cells of home. A productive route needed an initial step farther from home. The failed receipt is preserved as `evidence/alcove-a3-retained-failure.json` at source `a926347caf4a67984680d1bc66ffc0408db9e4c2`.

The planner now retains a tangential detour preference across local queries when ordinary distance progress stalls. It reverses only when that side has no admitted local route, and releases the detour once the direct approach clears. It still checks every native footprint and segment, modifies no terrain, and visits at most 128 nodes per query / 512 across the population each tick. Temporary preferred-depth steering yields to a valid detour so it cannot press the resident back into the same wall.

A second refinement allows bounded search for genuinely quieter water when the four immediate disturbance probes have no gradient. The search scores actual disturbance samples and admits aquatic escape endpoints only in native water.

## Native outcomes

The extracted-native campaign passes **31 witnesses**. It uses the parent's shared core from `9e31d22` for consistency with current integration; that core is owned and committed by the parent, not duplicated by this specialist checkpoint. The exact combined component-input hash is in `evidence/organisms-a4-native.json`.

| Case | Actual arrival | Closest home distance | Protected overlaps | Query bound |
|---|---:|---:|---:|---:|
| Deep alcove, initial preference toward dead end | 15.07 seconds | 0.0324 cells | 0 | 128 |
| Deep alcove, initial preference toward exit | 7.53 seconds | 0.0150 cells | 0 | 128 |
| Zero immediate alarm gradient with short protected obstruction | Quieter native water reached in 1.57 seconds | Not a home task | 0 | 128 |

The dead-end preference performs one measured reversal. Both alcove residents later revisit their territory normally instead of remaining pinned to a particular coordinate. This does not establish completeness for arbitrary mazes or guarantee escape beyond the bounded planning reach.

## Parallel ecology

The seven-condition 1,200-second integrated ecology campaign is running independently against the immutable combined checkpoint-2 HTML hash. Its outcomes will receive a separate receipt; they are not relabelled as A4-source evidence.

Next: preserve eligible native grazing through the parent's bounded native food-target hook, qualify genuinely grown aquatic tissue consumption, and retain actual-write refusal/energy-credit invariants.
