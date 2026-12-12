# Organisms / ecology — checkpoint A2

Experimental / Draft / HOLD. Builds on A1 `776ccb4d9758b108f8c9f7be6f6e8749f1c6ff13`.

## Implemented behavior

- A deterministic temperament distinguishes residents of the same native species: boldness changes response/pace, sociability changes affinity strength, and exploration changes travel cadence and remembered direction. These values are stable for a scene seed and admission identity.
- Territorial return persists across idle-cycle changes and temporary alarm. Real hunger and fatigue can interrupt it. Arrival is measured from the native actor position.
- The existing local lattice planner now also admits obstacle-respecting home, escape, rejoin and exploration routes. It checks every edge, retains real waypoints, invalidates a blocked segment, and does not mark a node unreachable merely because one incoming edge failed.
- Eight recent actual positions and a short blocked-goal memory discourage repeating the same failed local trip. Exploration can retain a destination beyond the immediate perception radius without acquiring global pathfinding or remote perception.
- A school resident retains the last visible compatible group centre and limited motion estimate for twelve seconds. After separation it attempts a real local return; stale memories expire, and the social switch clears them immediately.
- Route following reduces social/threat steering that would otherwise pull an actor through a detour wall. Native movement, collision, region and material authorities remain unchanged.

The same hard bounds apply: 72 neighbor candidates per decision, 128 visited lattice nodes per navigation query, 512 across the whole population per tick. Local routes can still fail at obstacles larger than their roughly 32-cell reach.

## Qualification

The actual extracted native suite passes 26 witnesses. Selected measured results:

| Fixture | Observed result |
|---|---|
| Territorial resident displaced 42 cells with a protected wall in the way | Reaches within 0.1351 cells of remembered home; ends 2.1399 cells away after 30 simulated seconds |
| Protected wall traversal | Zero footprint overlaps; one bounded 128-node route query |
| Cached route interrupted by new protected terrain | Path rejected; final native x=89.5826 remains before wall x=94 |
| Separated school resident | Re-establishes native proximity, minimum separation 27.3870 cells, with three measured neighbor reacquisitions over twelve seconds |
| Temperament replay | Exact repeat across fresh fixture resets, distinct individuals within one species |
| Shared route budget / retained memory | At most 512 visited nodes in one tick; at most eight recent places per resident |

The complete standalone disturbance and fresh-runtime wake campaigns both pass after this change. OFF/OFF and ON/ON produce exact paths and final state again. The matched ON/OFF comparison spans 340 actual path points, with mean separation 3.8881 cells and maximum 42.7989 cells. All runs retain finite state and protected material.

Tested generated source digest: `3cc01c8c9309d5c5b51f22aeb1557a585463bfb0da7c2f5d03776089eda0fa2d`.

Tested HTML SHA-256: `d534754ddeea231797d2654487c60cf358f2f37c5d12542ff18611f98cb933a6`.

These receipts identify the component checkpoint, not the eventual integrated product. Detailed evidence: `evidence/organisms-a2-native.json`, `evidence/response-a2-chromium.json`, and `evidence/causality-a2-chromium.json`. Software Chromium evidence does not constitute owner physical GPU acceptance.

## Next work

Run fresh-runtime multi-seed resource/lifecycle experiments, extend resource depletion and replenishment behavior, and qualify with the parent's new native aquatic flora integration. Preserve original predecessor lifecycle evidence unchanged.
