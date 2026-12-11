# Organisms / ecology — checkpoint A6

Experimental / Draft / HOLD. The new receiver requires the parent's corresponding exact aquatic-tissue ownership and successful native-consumption callbacks; those remain separately owned integration work.

## Conservative native organic receipt

`organisms.receiveOrganicResource(actor, amount)` accepts only positive finite input for an active living native actor. The caller must have removed that amount from a real, previously paid tissue store exactly once. The return value is the total accepted amount, including respiration. Dormant/dead/invalid recipients return zero so the caller can explicitly export the refused store.

The reserve cap remains 0.8. At most 70% of a receipt enters reserve; the remainder, including overflow, is respired. Actual native food is independent of the field-feeding switch. The new `materialUptake` counter is separate from `resourceUptake`, and the reserve account closes as:

`initial reserve + field uptake + material uptake = current reserve + respiration + exported reserve + returned nutrient`.

The previous field-switch reproduction gate is removed. Lifecycle still requires opt-in, actual age, energy, appetite, reserve, valid native footprint and population capacity. Therefore a genuine finite material supply can support a birth even with field feeding disabled. No source is created by flipping a switch.

The native suite passes **37 witnesses**, including an exact 0.0042-unit finite store transfer (0.00294 reserve, 0.00126 respiration, zero field withdrawal); capped overflow; invalid/dormant refusal; and a finite material-funded lifecycle admission with a residual below `1e-16`.

## Real grown-tissue witness, before organic transfer

A separate full-browser witness passes on intermediate checkpoint-3 HTML SHA-256 `f61d68c1ffdb116ccfb6801a510130ad315cd65a3d90dd71d67972824e1b1795`, **before** this receiver and the new tissue-transfer callback are integrated.

Authored native aquatic roots develop for sixty simulated seconds, paying 0.10815024 additional nutrient units and exposing 37 newly observed edible tissue cells. A native Nibblebyte is then admitted through the ordinary footprint checks, adjacent to the real growth. Field-resource feeding stays OFF. Growth pauses only during the twenty-second consumption comparison, then resumes for the loss audit.

| Matched condition | Tracked new tissue removed | Native meals | Native energy | Added field uptake |
|---|---:|---:|---:|---:|
| Grazing ON | 5 | 7 | 10 → 24 | 0 |
| Grazing OFF | 0 | 0 | 10 → 10 | 0 |
| Grazing ON, eligible tissue protected | 0 | 0 | 10 → 10 | 0 |

Appetite improves only in the consuming condition. Initial growth/admission state matches exactly. The specific flora audit exports 0.00419998 stored resource from three lost paid nodes; lineage-material removal and individually audited paid-node counts are kept distinct. At this pre-transfer product, reserve stays 0.18, as expected. This receipt is retained unchanged when later organic transfer adds a legitimate finite reserve credit.

Evidence: `evidence/flora-consumer-checkpoint3.json`, `evidence/native-flora-before-grazing.png`, `evidence/native-flora-after-grazing.png`. These are actual browser screenshots. The harness `living-flora-consumer-browser.mjs` now requires paid transfer for later products; `--legacy-no-transfer` supports reproducing the older mechanism boundary.

## Longer ecology

The completed seven-condition, twenty-minute-per-condition ecology campaign and exact older candidate are documented in `A-ECOSYSTEM-EVIDENCE.md`. Full records are compressed without information loss; the concise summary is separately readable. A subsequent final integrated run must retain its own source identity and distinguish field withdrawal from total food withdrawal.
