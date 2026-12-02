// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50», chat 3, lessons L266): the
// delivery lines of the shops chat 3 imports that evening (tools/massive/wave-g-1203.json, dry runs on staged copies of
// 1 Dec 2026), in the same form as WAVE_F (./wave-f.js), spread by waveDelivery(code) of ./wave-a.js into each site's
// deliversTo. Each shop only in its own country and its language (chat 7, 1 Dec 2026: Vevor FR only the French view). No
// site passes 10 view groups (L199, tests/worker/wave-g-list.test.mjs): Vevor FR gives CGW its first French group and GGW
// its tenth; the others use groups the sites already have. The order never changes (L165, L194): FIRST these lines live
// with ALL UPDATES, THEN the import.
const SRC = 'chat 3, 3 Dec 2026 (tools/massive/wave-g-1203.json)';

export const WAVE_G = Object.freeze([
  // CGW, GGW, HGW, SGW: Vevor's French shop (CJ 6050938).
  { site: 'cgw', retailer: 'Vevor FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'ggw', retailer: 'Vevor FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'hgw', retailer: 'Vevor FR', countries: ['FR'], language: 'fr', source: SRC },
  { site: 'sgw', retailer: 'Vevor FR', countries: ['FR'], language: 'fr', source: SRC },
  // MGW, KGW: Spartoo's Dutch-language shops (Awin 8299 feed 31087, 8412 feed 113551).
  { site: 'mgw', retailer: 'Spartoo BE', countries: ['BE'], language: 'nl', source: SRC },
  { site: 'kgw', retailer: 'Spartoo BE', countries: ['BE'], language: 'nl', source: SRC },
  { site: 'mgw', retailer: 'Spartoo NL', countries: ['NL'], language: 'nl', source: SRC },
  { site: 'kgw', retailer: 'Spartoo NL', countries: ['NL'], language: 'nl', source: SRC },
  // MGW, KGW, HGW: Avocadostore (Awin 19075 feed 69595).
  { site: 'mgw', retailer: 'Avocadostore DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'kgw', retailer: 'Avocadostore DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'hgw', retailer: 'Avocadostore DE', countries: ['DE'], language: 'de', source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
