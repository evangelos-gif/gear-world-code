// Wave H (chat 3, 4 Dec 2026, lessons L272): the delivery lines of the shops of wave H outside the UK, in the same form as
// WAVE_G (./wave-g.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo. The UK shops of wave H
// (Lights.co.uk, Didriksons UK, Angel and Rocket, MojoFun, Dream Home Store, EMP UK, Ghost Bikes, Fytique, Gael Force
// Marine, Tech Trade) need no line: the sites' default is GB. No site passes 10 view groups (L199,
// tests/worker/wave-h-list.test.mjs). The order never changes (L165, L194): FIRST these lines live with ALL UPDATES,
// THEN the import.
const SRC = 'chat 3, 4 Dec 2026 (sites/sgw/sources.json, AsVIVA DE)';

export const WAVE_H = Object.freeze([
  // SGW: AsVIVA's German shop (Awin 11908 feed 114030), home fitness machines, Germany only, in German.
  { site: 'sgw', retailer: 'AsVIVA DE', countries: ['DE'], language: 'de', source: SRC },
  // Wave H part 4 (chat 3, 5 Dec 2026): HoukemaTools NL, Dutch tools on Construction Gear World, shown only in the Netherlands.
  { site: 'cgw', retailer: 'HoukemaTools NL', countries: ['NL'], language: 'nl', source: 'chat 3, 5 Dec 2026 (tools/import-rules/wh-houkematools-nl.mjs, Daisycon 18769)' },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
