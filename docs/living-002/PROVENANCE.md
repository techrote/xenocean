# Xenocean v6 / Living Worlds — source intake

Experimental / Draft / HOLD. No source or publication merge is authorised by this mission.

## Authenticated source

Remote refs were read on 11 December 2026 at mission commencement. All selected heads were unchanged.

| Role | Exact commit | Exact tree |
|---|---|---|
| Cumulative Critter Cove product | `f1c3b542775499356eef8b05ca7099a142b6c447` | `84d33430d1f423d3c0e6392cff0dfc2f8db67390` |
| Aquatic Renaissance ancestor | `251b5cb90adfaa20f31e5294c8760cd5577a0545` | `d08669d2ca8b11c97a9b6f4f6113fb7a1587ff80` |
| Behavioural donor, independently based | `78d78af8daa625df31346505294b35396b261b74` | `96898d260717ed97fef0398b93c49813b233f0e3` |
| Historical main / donor common ancestor | `cc0cbd28ffcda43cd02cabfd1b86ce97ed019863` | `e53ff9fbf6062d810e0a970d7edb19992a0ba44d` |

The cumulative product is 51 commits ahead of historical main. v6 starts from that exact product. The donor is not merged: its reusable ideas are reimplemented through explicit native actor extension hooks. Warframe content and names are not a primary v6 dependency.

## Live publication authentication

Live HTTP downloads of both Pages files exactly matched publication repository `88ab97ea37efbcad9959256d2ddd7cdbbe1f4595` (tree `640f16cae816ebcdfd115f26195d8cbcc88000fa`).

| File | SHA-256 |
|---|---|
| `xenocean-v4.html` | `05793371c78a89aef88dfd904242d37cc9cc0ba4d276f560ee29c73953b83624` |
| `xenocean-v5.html` | `d1f25bfaf64892990d262bfbde19f984b63ef4953210a8cf11b6224c61a019c2` |

The four requested publication commits were inspected: `7274bffbbd295b7f9b856bcd7247c3da0bda371e`, `f817932b0274959744df97a8ac0aa9984414bf32`, `2c3871af17093f54c62e04680c89482584c88e36`, `e7c5f262ffb658d4718610fa220684469ea86aea`.

Rebuilding the selected source and diffing it against live v4 found exactly three adaptations: provenance comment, page title, and no-query startup scene (`aquatic-critter-cove`). All 17 modules match the selected source. v5 adds the exact donor module to this cumulative v4, changes startup/title/provenance and adds an independent gallery group with clearly labelled source-sprite illustrations. Its gallery tests also exercise actual social and fluid interactions. v6 recovers useful engineering into modular source; no generated page is edited by hand.

## Execution ownership

Exactly three actual specialists are active: organism intelligence (`organisms.js`), environmental physics (`living-physics.js`), and worlds/artistry (`living-species.js`, `scenes-living.js`, `living-ui.js`). The supervising parent owns core integration, scene metadata validation, optical reconciliation, build, qualification and delivery. All use one native actor engine. New scene capabilities are declared in `scene.env.living`.

## Initial findings

- Native donor wake sampling and velocity writes are valuable, but ordered actor traversal needs fair budget allocation.
- Native scene validation previously discarded `env.flow`, `flowParams`, `circulation`, pump `to` and device `cycle` metadata. v6 preserves and bounds these fields so existing field/device mechanisms survive the load pipeline.
- Existing fifteen worlds and sixteen Critter Cove species remain the compatibility baseline. Historical HTML remains unchanged.
- Baseline static qualification passed locally. New candidate qualification remains separate.
- Browser qualification uses actual headless browsers. Any software GPU evidence is labelled as such and is not owner hardware acceptance.
