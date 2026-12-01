// Second command of 1 Dec 2026 (the extras of chat 7, sheet tab «Έξτρα 3 · 1-12», chat 3, lessons L260): the delivery
// lines of the shops chat 3 imports that day after wave E (tools/massive/wave-f-1201.json, dry runs on staged copies of
// 1 Dec 2026), in the same form as WAVE_E (./wave-e.js), spread by waveDelivery(code) of ./wave-a.js into each site's
// deliversTo. Countries only from the delivery pages chat 7 gave on 1 Dec 2026, and only those that already have a view
// on the site (L199: no site gets more than 10 view groups, tests/worker/wave-f-list.test.mjs). The order never changes
// (L165, L194): FIRST these lines live with ALL UPDATES, THEN the import. The UK shops need no line (the UK default).
const SRC = 'chat 3, 1 Dec 2026 (tools/massive/wave-f-1201.json)';

export const WAVE_F = Object.freeze([
  // HGW
  { site: 'hgw', retailer: 'X-Sense US', countries: ['US'], source: SRC },
  { site: 'hgw', retailer: 'X-Sense DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'hgw', retailer: 'X-Sense FR', countries: ['FR'], language: 'fr', source: SRC },
  // TGW
  { site: 'tgw', retailer: 'Ugreen US', countries: ['US'], source: SRC },
  { site: 'tgw', retailer: 'Ugreen FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'tgw', retailer: 'Ugreen DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'tgw', retailer: 'Ugreen EU', countries: ['BE', 'NL', 'GR', 'CY', 'PL'], source: SRC },
  // ZGW
  { site: 'zgw', retailer: 'Plein.be BE', countries: ['BE'], language: 'nl', source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
