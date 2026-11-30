// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: «Δες και πόσα feeds έχουμε αχρησιμοποίητα στον υπολογιστή και κάνε
// ένα μεγάλο import αύριο στις 22:00 με μια εντολή»; chat 3, 30 Nov 2026, lessons L253): the delivery lines of the unused
// feeds of the PC that chat 3 imports on Mon 30 Nov 2026 (tools/massive/wave-d-1130.json, the dry runs of 30 Nov 2026), in
// the same form as WAVE_C_B (sites/_shared/wave-c.js), spread by waveDelivery(code) of ./wave-a.js into each site's
// deliversTo. Each line: the shop's name exactly as the import writes it (sources.json, or tools/import-rules/wd-*.mjs on
// the older sites), its countries (a feed in US dollars = the US only; other countries only from the network's programme
// country, never guessed; never GB or WORLD) and, for a feed whose names are not English, its language: the shop is then
// seen only in its countries that speak it (src/lib/delivery.js FEED_LANGUAGES). The order never changes (L165, L194):
// FIRST these lines live with ALL UPDATES, THEN the import. The second group (the approvals of 29-30 Nov 2026, approvals
// rows 1497-1577, after their feeds came down with the import of 30 Nov morning) follows the same order. No line for a shop that is not imported, and with these lines
// no site has more than 10 view groups (L199, tests/worker/wave-d-list.test.mjs).
const SRC = 'chat 3, 30 Nov 2026 (tools/massive/wave-d-1130.json)';

export const WAVE_D = Object.freeze([
  // AGW
  { site: 'agw', retailer: 'Eiretyres IE', countries: ['IE'], source: SRC },
  { site: 'agw', retailer: 'AutoPartsToys US', countries: ['US'], source: SRC },
  // BGW
  { site: 'bgw', retailer: 'Chromeburner NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'bgw', retailer: 'Alpinestars DE', countries: ['DE'], language: 'de', source: SRC },
  // GGW (second group)
  { site: 'ggw', retailer: 'Out at Home NL', countries: ['NL'], language: 'nl', source: SRC },
  // HGW
  { site: 'hgw', retailer: 'Verlichting.nl NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'hgw', retailer: 'Bioetanol-chimeneas ES', countries: ['ES'], language: 'es', source: SRC },
  { site: 'hgw', retailer: 'Camino Bioetanolo IT', countries: ['IT'], language: 'it', source: SRC },
  { site: 'hgw', retailer: 'Bio-Cheminee FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'hgw', retailer: 'Sanifun - Online-Sanitair FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'hgw', retailer: 'Decorative Ceiling Tiles US', countries: ['US'], source: SRC },
  { site: 'hgw', retailer: 'Waterdrop US', countries: ['US'], source: SRC },
  // HGW (second group)
  { site: 'hgw', retailer: 'Made in Design DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'hgw', retailer: 'Made in Design FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'hgw', retailer: 'Furnidirect NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'hgw', retailer: 'Isenvi NL', countries: ['NL'], language: 'nl', source: SRC },
  // KGW
  { site: 'kgw', retailer: '4kidsonly NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'kgw', retailer: 'Planet Puzzles DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'kgw', retailer: 'DSBO24 DE', countries: ['DE'], language: 'de', source: SRC },
  // PGW
  { site: 'pgw', retailer: 'Valhalla Board Games NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'pgw', retailer: 'Wakkap ES', countries: ['ES'], language: 'es', source: SRC },
  // SGW
  { site: 'sgw', retailer: 'AktivWinter DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'sgw', retailer: 'Herqua Sports NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'sgw', retailer: 'AtmosferaSport FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'sgw', retailer: 'Wanderschuhe DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'sgw', retailer: 'Raddiscount DE', countries: ['DE'], language: 'de', source: SRC },
  // TGW
  { site: 'tgw', retailer: 'ESR DE', countries: ['DE'], source: SRC },
  { site: 'tgw', retailer: 'Alternate BE', countries: ['BE'], language: 'nl', source: SRC },
  { site: 'tgw', retailer: 'AmScope US', countries: ['US'], source: SRC },
  // VGW
  { site: 'vgw', retailer: 'WITTCHEN DE', countries: ['DE'], language: 'de', source: SRC },
  // ZGW
  { site: 'zgw', retailer: 'Petgamma NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'zgw', retailer: 'Paw.com US', countries: ['US'], source: SRC },
  { site: 'zgw', retailer: 'Hanako Koi DE', countries: ['DE'], language: 'de', source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
