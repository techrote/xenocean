// Exact cumulative catalogue. Retaining the predecessor list is an explicit gate.
export const RETAINED_SCENES=[
  'enceladus-vents','europa-abyss','titan-kraken','trappist1e-terminator',
  'lhs1140b-eyeball','toi270d-continuum','lua-facility','lua-crustdust',
  'aquatic-luminous-abyss','aquatic-spectral-reef','aquatic-tidal-estuary',
  'aquatic-plankton-weather','aquatic-submerged-facility','aquatic-vortex-garden','aquatic-critter-cove'
];
export const LIVING_SCENES=[
  'living-kelp-cathedral','living-vent-basin','living-migration-corridor','living-silt-garden',
  'living-subglacial-reservoir','living-regolith-colony','living-research-station','living-colonial-gardens','living-plasma-grove','living-duncans-barbershop'
];
export const EXPECTED_SCENES=[...RETAINED_SCENES,...LIVING_SCENES];
