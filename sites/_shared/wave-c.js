// Priority A of the sheet «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β», lessons L234, L246): the
// delivery lines of the shops chat 3 imports from it (tools/massive/wave-c-1128.json, the dry run of 28 Nov 2026), in the
// same form as sites/_shared/wave-a.js, whose waveDelivery(code) spreads these lines into each site's deliversTo too (so
// the 13 site configs do not change). Each line: the shop's name exactly as the import writes it (its rules file
// tools/import-rules/wc-*.mjs or sources.json), the countries (a feed in US dollars = the US only; never GB or WORLD), the
// row of «Λείπουν 28-11». The order never changes (L165, L194): FIRST these lines live with ALL UPDATES, THEN the import.
// No line for a shop that is not imported (tests/worker/wave-c-rules.test.mjs): the rows that wait (feeds Awin last
// refreshed in May 2026, L238; countries still to check; AUD; ...) are listed with the reason in tools/massive/wave-c-1128.txt.
// The UK shops of the list (MelodySusie UK, Nilfisk UK) and the Greek Linkwise shops need no line here. The 7 lines of
// Women's Gear World wait (wave-c-1128.json waitingLines): 7 more names hidden in its UK view would make the walk of
// «Gifts for Her» longer than D1 takes (L193); they come with chat 4's «one hidden list per statement».
const SRC = 'chat 3, 28 Nov 2026 (tools/massive/wave-c-1128.json)';

export const WAVE_C = Object.freeze([
  // AGW
  { site: 'agw', retailer: 'KSP Performance US', countries: ['US'], row: 108, source: SRC },
  { site: 'agw', retailer: 'Nilight US', countries: ['US'], row: 112, source: SRC },
  { site: 'agw', retailer: 'OEDRO US', countries: ['US'], row: 113, source: SRC },
  // BGW
  { site: 'bgw', retailer: 'FRP Moto US', countries: ['US'], row: 104, source: SRC },
  // GGW
  { site: 'ggw', retailer: 'Serwall US', countries: ['US'], row: 72, source: SRC },
  // HGW
  { site: 'hgw', retailer: 'HOROW US', countries: ['US'], row: 107, source: SRC },
  // MGW
  { site: 'mgw', retailer: 'Bellroy US', countries: ['US'], row: 142, source: SRC },
  { site: 'mgw', retailer: 'ECCO US', countries: ['US'], row: 144, source: SRC },
  { site: 'mgw', retailer: 'HottPerfume US', countries: ['US'], row: 46, source: SRC },
  { site: 'mgw', retailer: 'OGStreetwear US', countries: ['US'], row: 62, source: SRC },
  { site: 'mgw', retailer: 'VY Jewelry US', countries: ['US'], row: 124, source: SRC },
  // SGW
  { site: 'sgw', retailer: 'Alpenhaus US', countries: ['US'], row: 97, source: SRC },
  { site: 'sgw', retailer: 'Currex US', countries: ['US'], row: 143, source: SRC },
  { site: 'sgw', retailer: 'JD Sports US', countries: ['US'], row: 147, source: SRC },
  { site: 'sgw', retailer: 'Play Baseball US', countries: ['US'], row: 115, source: SRC },
  // TGW
  { site: 'tgw', retailer: 'Aurzen US', countries: ['US'], row: 98, source: SRC },
  { site: 'tgw', retailer: 'Mac of All Trades US', countries: ['US'], row: 148, source: SRC },
  { site: 'tgw', retailer: 'OtterBox US', countries: ['US'], row: 114, source: SRC },
  { site: 'tgw', retailer: 'Revopoint US', countries: ['US'], row: 68, source: SRC },
  { site: 'tgw', retailer: 'Soundcore US', countries: ['US'], row: 119, source: SRC },
  { site: 'tgw', retailer: 'TORRAS US', countries: ['US'], row: 120, source: SRC },
  { site: 'tgw', retailer: 'VAIO US', countries: ['US'], row: 122, source: SRC },
  { site: 'tgw', retailer: 'VIVIDSTORM US', countries: ['US'], row: 123, source: SRC },
  // ZGW
  { site: 'zgw', retailer: 'Raw Paws Pet Food US', countries: ['US'], row: 116, source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
