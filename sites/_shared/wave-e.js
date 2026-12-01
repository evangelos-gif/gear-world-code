// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: «Βάλε ό,τι εγκεκριμένο ΔΕΝ έχει μπει μέχρι τώρα», the 171 fresh feeds of
// «Αχρησιμοποίητα 29-11» and the new approvals; chat 3, lessons L259): the delivery lines of the shops chat 3 imports on
// Tue 1 Dec 2026 (tools/massive/wave-e-1201.json, the dry runs of 1 Dec 2026 on staged copies), in the same form as
// WAVE_D (sites/_shared/wave-d.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo. Each line: the
// shop's name exactly as the import writes it (sources.json, or tools/import-rules/we-*.mjs on the older sites), its
// countries (a feed in US dollars = the US only; other countries only from the network's programme country, never
// guessed; never GB or WORLD) and, for a feed whose names are not English, its language (src/lib/delivery.js
// FEED_LANGUAGES). The order never changes (L165, L194): FIRST these lines live with ALL UPDATES, THEN the import. The UK
// shops of the wave need no line (the UK default). No line for a shop that is not imported, and with these lines no site
// has more than 10 view groups (L199, tests/worker/wave-e-list.test.mjs).
const SRC = 'chat 3, 1 Dec 2026 (tools/massive/wave-e-1201.json)';

export const WAVE_E = Object.freeze([
  // AGW
  { site: 'agw', retailer: 'pneucity.com PT', countries: ['PT'], language: 'pt', source: SRC },
  { site: 'agw', retailer: 'EKR US', countries: ['US'], source: SRC },
  // BGW
  { site: 'bgw', retailer: 'Kohl DE', countries: ['DE'], language: 'de', source: SRC },
  // CGW
  { site: 'cgw', retailer: 'NinGo US', countries: ['US'], source: SRC },
  // GGW
  { site: 'ggw', retailer: 'Rasendoktor DE', countries: ['DE'], language: 'de', source: SRC },
  // HGW
  { site: 'hgw', retailer: 'Vincasa FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'hgw', retailer: 'Monbento DE', countries: ['DE'], language: 'de', source: SRC },
  // MGW
  { site: 'mgw', retailer: 'Rollda US', countries: ['US'], source: SRC },
  // SGW
  { site: 'sgw', retailer: 'Sportolino DE', countries: ['DE'], language: 'de', source: SRC },
  // TGW
  { site: 'tgw', retailer: 'TORRO US', countries: ['US'], source: SRC },
  { site: 'tgw', retailer: 'Weofly US', countries: ['US'], source: SRC },
  // ZGW
  { site: 'zgw', retailer: 'Miscota DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'zgw', retailer: 'Miscota FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'zgw', retailer: 'Miscota ES', countries: ['ES'], language: 'es', source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
