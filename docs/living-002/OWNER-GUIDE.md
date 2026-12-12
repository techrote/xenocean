# Xenocean v6 / Living Worlds — owner evaluator guide

**Experimental / Draft / HOLD.** Download the standalone `xenocean-v6.html` and open the saved file in Firefox or Chromium. It works without a server or network connection. The proposed production URL is reserved; a draft preview does not replace v1–v5.

## Start with the exhibition

The application starts in **Kelp Cathedral**. Leave it running for a minute before intervening. Look for ribbonrays using the central lane, small companion shoals, lanternbells pulsing between the tall fronds, and siltcombs near the substrate. The native terrain and each organism's full collision footprint remain authoritative.

Use **SCENES** for the complete 23-world gallery. The eight Living Worlds appear together, followed by the seven Aquatic Renaissance/Cove worlds and the earlier planetary habitats. Every new tile is captured from the actual application. The old Critter Cove tile retains its explicitly labelled source-sprite illustration.

**LIVING** opens observation and experiment controls. **All controls** exposes the full existing Environment panel. **L** switches between Player and Lab Mode; **ENV**, **PRESETS**, original creature placement, material tools, fields, devices, FLASHY, REALISM and MECHA remain available. **Escape** cancels an armed tool or closes a panel.

## Observe an individual

Choose **Inspect an organism**, then click a creature. This is an observation click: it must not also apply your material or Player tool. The inspector follows the selected organism and reports its activity, region, energy, hunger, fatigue and nearby actual liquid velocity and resource conditions. **Selection marker** and the field overlays are optional. **Clear selection** returns to an uncluttered view.

Try a ribbonray and a lanternbell in the same scene. Their locomotion, preferred habitat, social decisions and resource use should differ. Try a siltcomb near the bed to compare substrate-oriented motion with pelagic swimming. The display uses synthetic simulation units.

## Compare the mechanisms

Change one setting at a time and allow several seconds for persistent behavioural commitments to change. These switches affect the continuing world; they do not rewind it. **Rebuild same seed** restores the selected world's initial arrangement and authored defaults. For a strict repeat, rebuild first and then apply the same experimental switch immediately.

| Control | What changes | What continues |
|---|---|---|
| Living organism behaviour | Reusable perception, decisions and persistent internal state | Historical native movement and collision |
| Social behaviour | Attraction, alignment, separation and mixed-group decisions | Individual habitat and resource responses |
| Environmental sensing | Water/refuge, actual local flow and obstacle-aware decisions | Native collision and physical material simulation |
| Resource-driven behaviour | New hunger-driven destinations and field-resource consumption | Existing native meals and microbial ecology |
| Large-organism lifecycle | Experimental reserve maintenance, bounded reproduction and mortality | Native age, removal and recruitment rules |
| Organism–material interaction | Master for the added physical coupling | Organism intelligence, ordinary water and native material rules |
| Physical liquid wakes | Propulsion feedback into actual liquid velocity arrays | Flow sensing, if enabled |
| Sediment interaction | Conservative loose-grain exchanges by suitable organisms | Structural terrain and native granular rules |
| Wake-driven resource transport | Paired local resource transfers driven by the wake mechanism | Existing field transport and diffusion; this control requires wakes |
| Authored nutrient inlets | Pauses/resumes explicit finite scene nutrient supplies | Nutrients already present, organism stores and other native sources |
| Living habitat optics | Plant radiance, field-dependent plume tint and disturbance haze | Ordinary optical depth, lighting and creature rendering |

**Individual movement / Social movement** and **One-way liquid / Two-way liquid** provide convenient controlled combinations. They state which other settings remain unchanged. Switching off new resource behaviour while leaving the lifecycle enabled deliberately creates a starvation experiment; it is not an exhibition default.

## Eight useful visits

| World | Watch first | Useful intervention |
|---|---|---|
| Kelp Cathedral | Tall living fronds, mixed companion shoals, rays and filter feeders | Inspect two species, compare social movement, feed a local habitat |
| Emberwell Chimneys | Mineral chimneys, actual vent heat/chemistry and upwelling | Compare thermal/chemical overlays with plume appearance; adjust native devices |
| Azure Migration | Open-water mixed groups navigating a large central obstruction | Compare social movement and one-way/two-way liquid feedback |
| Abyssal Silt Garden | Fossil ribs, soft sediment and slow bottom feeders | Enable/disable sediment interaction and watch local material displacement |
| Glassdark Reservoir | Ice vaults, sheltered corners and connected waterways | Introduce a suitable swimmer into an open channel and observe refuge choices |
| Regolith Burrow Colony | Two dry native worker colonies, bounded excavation and inventories | Observe excavation/haul behaviour and the dry diagnostics; do not expect aquatic mechanics here |
| Xenobiological Station | Separate culture chambers, real transfer devices and synthetic currentmenders | Inspect the two resource regimes and experiment with pumps/valves in full Environment controls |
| Suspended Colonial Gardens | Fixed mineral rafts, trailing living roots and vertical habitat use | Pause nutrient inlets and compare resource-seeking behaviour over time |

The gardens' mineral rafts are fixed physical terrain, not a buoyancy model. The vents use the existing synthetic field/device simulation. The dry colony's detailed haul-loop status is recorded in the qualification report; mass conservation alone is not proof of useful delivery.

## Intervene deliberately

**Feed local habitat** adds an explicitly accounted nutrient supply at the selected location. **Create a local current** uses the existing native current tool. **Introduce selected organism** uses native admission, full-footprint, habitat, protection and population checks. A refusal should produce feedback. Choose open compatible habitat and stay below the native population cap; aim near a traversable bed for crawlers.

The original material placement, erasure, Null field and Player tools remain available. Avoid combining a material intervention with a mechanism comparison if you want an understandable cause. Scene changes cancel stale selections and armed tools.

## Owner acceptance pass

1. Open the saved file in ordinary hardware-accelerated Firefox on your desktop. Confirm Kelp Cathedral, calm defaults and visible controls.
2. Spend a few minutes in the flagship and Azure Migration at the normal grid. Check movement continuity, creature visibility, responsive input and sustained frame behaviour.
3. Visit Critter Cove, a legacy planetary scene and Lua Crustdust. Check that familiar tools and species still work.
4. Try Inspect, Feed and Introduce, including an intentionally invalid placement on protected structure. Escape should cancel cleanly.
5. Compare social and liquid-feedback switches. Return to the same seed for a fresh initial world.
6. Visit the silt, ice, station, gardens and dry colony. Look for meaningful differences in habitat and interactions rather than only colour changes.
7. Increase grid size through the ordinary controls. Record the grid, scene, browser, renderer, active switches and observed frame behaviour with any problem.

Local headless browser results include software rendering; they do not establish your TITAN RTX/Firefox performance. Keep this candidate separate from accepted historical editions until that physical comparison and cumulative review are complete.
