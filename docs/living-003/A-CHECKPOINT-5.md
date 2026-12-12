# Organisms / ecology — checkpoint A5

Experimental / Draft / HOLD. Requires the parent's shared core correction `9e31d22` (native forage target, protection/policy refusal and actual-write energy gate).

## Native grazing remains authoritative

The native creature engine already samples nearby food twelve times while steering. Living intelligence previously replaced its desired motion and could steer away before a plant bite occurred. This checkpoint reuses that exact native food sample through `c.forageI`; it adds no second neighborhood scan or RNG calls.

A hungry eligible grazer commits briefly to the observed edible cell after a bounded visibility and ecological-policy check. Native movement and `crTouch` still decide whether contact, actual material consumption and energy credit occur. Alarm/refuge behavior takes precedence. A remembered edible target expires or is abandoned when consumed, protected or no longer visible.

Native material meals continue to matter when the separate field-resource switch is off. An actual successful native meal satisfies appetite even if the native energy meter is already capped. It does not add organism reserve or charge the field. The macro-organism reserve ledger remains distinct from historical native energy.

## Actual native fixture outcomes

The extracted-native campaign passes **34 witnesses** using the parent's exact core `9e31d22`. Detailed input hash and outcomes: `evidence/organisms-a5-native.json`.

| Controlled native fixture | Grazing ON | Grazing OFF |
|---|---:|---:|
| Initial edible material cells | 210 | 210 |
| Remaining after ten simulated seconds | 194 | 210 |
| Successful native meals | 16 | 0 |
| Initial / final native energy | 12 / 36 | 12 / 12 |
| Additional field-resource uptake | 0 | 0 |
| Organism reserve | 0.18 | 0.18 |

Three adversarial contact cases independently refuse protected material, cross-policy material and an authoritative writer rejection. All retain the plant material, leave energy exactly 18, and record zero successful native meals. A separate energy-cap witness consumes a real plant cell and satisfies appetite while leaving capped energy at 36 and reserve at 0.18.

This is native-material grazing qualification. A separate full-browser witness will connect genuinely newly grown aquatic tissue, the flora resource/export account, native consumption, energy and appetite on the integrated product. It will not infer a complete food web or calibrated energy equivalence from these different dimensionless accounts.
