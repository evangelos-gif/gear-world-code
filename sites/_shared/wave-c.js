// Priority A of the sheet «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β», lessons L234, L247): the
// delivery lines of the shops chat 3 imports from it (tools/massive/wave-c-1128.json, the dry run of 28 Nov 2026), in the
// same form as sites/_shared/wave-a.js, whose waveDelivery(code) spreads these lines into each site's deliversTo too (so
// the 13 site configs do not change). Each line: the shop's name exactly as the import writes it (its rules file
// tools/import-rules/wc-*.mjs or sources.json), the countries (a feed in US dollars = the US only; never GB or WORLD), the
// row of «Λείπουν 28-11». The order never changes (L165, L194): FIRST these lines live with ALL UPDATES, THEN the import.
// No line for a shop that is not imported (tests/worker/wave-c-rules.test.mjs): the rows that wait (feeds Awin last
// refreshed in May 2026, L238; countries still to check; AUD; ...) are listed with the reason in tools/massive/wave-c-1128.txt.
// The UK shops of the list (MelodySusie UK, Nilfisk UK) and the Greek Linkwise shops need no line here. The 7 lines of
// Women's Gear World waited (7 more names hidden in its UK view made the walk of «Gifts for Her» longer than D1 takes,
// L193); with one list of the other offers per statement (chat 4, 1 Dec 2026, L260) they are here, live with the ALL
// UPDATES of Wed 2 Dec 2026, and chat 3 imports them after it (pairs in tools/massive/wave-c-a-1128.txt).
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
  // WGW (L260: they waited for one list of the other offers per statement)
  { site: 'wgw', retailer: 'Anine Bing US', countries: ['US'], row: 141, source: SRC },
  { site: 'wgw', retailer: 'Chiko Shoes US', countries: ['US'], row: 21, source: SRC },
  { site: 'wgw', retailer: 'ECCO US', countries: ['US'], row: 144, source: SRC },
  { site: 'wgw', retailer: 'HottPerfume US', countries: ['US'], row: 46, source: SRC },
  { site: 'wgw', retailer: 'VOOGME US', countries: ['US'], row: 89, source: SRC },
  { site: 'wgw', retailer: 'VY Jewelry US', countries: ['US'], row: 124, source: SRC },
  { site: 'wgw', retailer: 'WOWANGEL US', countries: ['US'], row: 125, source: SRC },
  // ZGW
  { site: 'zgw', retailer: 'Raw Paws Pet Food US', countries: ['US'], row: 116, source: SRC },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));

// Priority B of «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β»; chat 3, 29 Nov 2026, lessons L165,
// L199, L248): the shops whose feeds are in German, Dutch, French, Spanish or Polish, or in English for countries outside
// the UK (tools/massive/wave-c-1128.json partB, the dry runs of 29 Nov 2026). Same form as WAVE_C, with the feed's
// language: a shop with one is seen only in its countries that speak it (src/lib/delivery.js FEED_LANGUAGES). The older
// sites import them with tools/import-rules/wb-*.mjs (pairs file tools/massive/wave-c-b-1128.txt), the new-engine sites
// with their sources.json ("sections": "eu", tools/import-rules/lib/eu-sections.mjs). The order never changes (L165,
// L194): FIRST these lines live with ALL UPDATES, THEN the import. The 10 lines of Women's Gear World wait
// (wave-c-1128.json partB waitingLines): the walk of «Gifts for Her» has room for them since L260 (1 Dec 2026), but they
// still need their import rules (tools/import-rules/wb-*.mjs, chat 3); with every line here no site has more than 10 view
// groups (L199, tests/worker/wave-c-b-list.test.mjs).
const SRC_B = 'chat 3, 29 Nov 2026 (tools/massive/wave-c-1128.json partB)';

export const WAVE_C_B = Object.freeze([
  // AGW
  { site: 'agw', retailer: 'Tirendo BE', countries: ['BE'], language: 'nl', row: 176, source: SRC_B },
  { site: 'agw', retailer: 'Tirendo ES', countries: ['ES'], language: 'es', row: 177, source: SRC_B },
  // BGW
  { site: 'bgw', retailer: 'MKC Moto DE', countries: ['AT', 'DE'], language: 'de', row: 213, source: SRC_B },
  // CGW
  { site: 'cgw', retailer: 'Gereedschapspecialist NL', countries: ['NL'], language: 'nl', row: 199, source: SRC_B },
  { site: 'cgw', retailer: 'Verfuitverkoop.nl NL', countries: ['NL'], language: 'nl', row: 252, source: SRC_B },
  { site: 'cgw', retailer: 'Wixx Coatings DE', countries: ['DE'], language: 'de', row: 252, source: SRC_B },
  // GGW
  { site: 'ggw', retailer: 'Gabiona DE', countries: ['AT', 'DE'], language: 'de', row: 198, source: SRC_B },
  // HGW
  { site: 'hgw', retailer: 'Colchones Aznar ES', countries: ['ES'], language: 'es', row: 188, source: SRC_B },
  { site: 'hgw', retailer: 'Decoprof NL', countries: ['NL'], language: 'nl', row: 189, source: SRC_B },
  { site: 'hgw', retailer: 'Guzzini EU', countries: ['DE', 'FR', 'IT'], row: 201, source: SRC_B },
  { site: 'hgw', retailer: 'LTT Versand EU', countries: ['DE', 'ES', 'FR'], row: 206, source: SRC_B },
  // KGW
  { site: 'kgw', retailer: 'Go Puzzle DE', countries: ['DE'], language: 'de', row: 224, source: SRC_B },
  { site: 'kgw', retailer: 'Go Puzzle FR', countries: ['FR'], language: 'fr', row: 224, source: SRC_B },
  { site: 'kgw', retailer: 'Mein kleines Baby DE', countries: ['DE'], language: 'de', row: 209, source: SRC_B },
  { site: 'kgw', retailer: 'Mijn Hummeltje NL', countries: ['NL'], language: 'nl', row: 212, source: SRC_B },
  { site: 'kgw', retailer: 'Modellbau-Universe DE', countries: ['DE'], language: 'de', row: 172, source: SRC_B },
  { site: 'kgw', retailer: 'Moj-Maly-Slodziak PL', countries: ['PL'], language: 'pl', row: 216, source: SRC_B },
  { site: 'kgw', retailer: 'Petit Bateau FR', countries: ['FR'], language: 'fr', row: 218, source: SRC_B },
  { site: 'kgw', retailer: 'Puzzle BE', countries: ['BE'], language: 'fr', row: 224, source: SRC_B },
  { site: 'kgw', retailer: 'Puzzle DE', countries: ['DE'], language: 'de', row: 224, source: SRC_B },
  { site: 'kgw', retailer: 'Puzzle FR', countries: ['FR'], language: 'fr', row: 224, source: SRC_B },
  { site: 'kgw', retailer: 'Spelhuis BE', countries: ['BE'], language: 'nl', row: 233, source: SRC_B },
  // MGW
  { site: 'mgw', retailer: 'Bamboo Basics BE', countries: ['BE'], language: 'nl', row: 183, source: SRC_B },
  { site: 'mgw', retailer: 'Dr. Martens DE', countries: ['DE'], language: 'de', row: 192, source: SRC_B },
  { site: 'mgw', retailer: 'Dr. Martens NL', countries: ['NL'], language: 'nl', row: 192, source: SRC_B },
  { site: 'mgw', retailer: 'Prydligt EU', countries: ['DK', 'SE'], row: 222, source: SRC_B },
  { site: 'mgw', retailer: 'Shoes4Gentlemen DE', countries: ['DE'], language: 'de', row: 230, source: SRC_B },
  { site: 'mgw', retailer: 'Timeshop24 DE', countries: ['DE'], language: 'de', row: 175, source: SRC_B },
  { site: 'mgw', retailer: 'Van Arendonk NL', countries: ['NL'], language: 'nl', row: 250, source: SRC_B },
  // PGW
  { site: 'pgw', retailer: 'Razer EU', countries: ['DE', 'NL'], row: 226, source: SRC_B },
  { site: 'pgw', retailer: 'Ubisoft DE', countries: ['AT', 'DE'], language: 'de', row: 243, source: SRC_B },
  { site: 'pgw', retailer: 'Ubisoft ES', countries: ['ES'], language: 'es', row: 244, source: SRC_B },
  { site: 'pgw', retailer: 'Ubisoft FR', countries: ['FR'], language: 'fr', row: 245, source: SRC_B },
  { site: 'pgw', retailer: 'Ubisoft IT', countries: ['IT'], language: 'it', row: 247, source: SRC_B },
  { site: 'pgw', retailer: 'Ubisoft NL', countries: ['BE', 'NL'], language: 'nl', row: 248, source: SRC_B },
  // SGW
  { site: 'sgw', retailer: '365Rider DE', countries: ['DE'], language: 'de', row: 154, source: SRC_B },
  { site: 'sgw', retailer: 'Donnay.nl NL', countries: ['NL'], language: 'nl', row: 191, source: SRC_B },
  { site: 'sgw', retailer: 'Fietsparadijs.com NL', countries: ['NL'], language: 'nl', row: 195, source: SRC_B },
  { site: 'sgw', retailer: 'Fietstas.com NL', countries: ['NL'], language: 'nl', row: 196, source: SRC_B },
  { site: 'sgw', retailer: 'Merrell PL', countries: ['PL'], language: 'pl', row: 171, source: SRC_B },
  { site: 'sgw', retailer: 'PUMA ES', countries: ['ES'], language: 'es', row: 223, source: SRC_B },
  { site: 'sgw', retailer: 'Sinner NL', countries: ['NL'], language: 'nl', row: 232, source: SRC_B },
  { site: 'sgw', retailer: 'Sportsprofi DE', countries: ['DE'], language: 'de', row: 234, source: SRC_B },
  { site: 'sgw', retailer: 'Tafeltennistafel.nl NL', countries: ['NL'], language: 'nl', row: 253, source: SRC_B },
  { site: 'sgw', retailer: 'Topoutdoorshop.nl NL', countries: ['NL'], language: 'nl', row: 239, source: SRC_B },
  { site: 'sgw', retailer: 'Topsnowshop.nl NL', countries: ['NL'], language: 'nl', row: 240, source: SRC_B },
  { site: 'sgw', retailer: 'Trail NL', countries: ['NL'], language: 'nl', row: 241, source: SRC_B },
  { site: 'sgw', retailer: 'TT Shop DE', countries: ['DE'], language: 'de', row: 242, source: SRC_B },
  { site: 'sgw', retailer: 'Voetbaltafel.nl NL', countries: ['NL'], language: 'nl', row: 253, source: SRC_B },
  { site: 'sgw', retailer: 'Zwemshop.com BE', countries: ['BE'], language: 'nl', row: 255, source: SRC_B },
  // TGW
  { site: 'tgw', retailer: 'Acculaders.nl NL', countries: ['NL'], language: 'nl', row: 182, source: SRC_B },
  { site: 'tgw', retailer: 'Akku.net DE', countries: ['DE'], language: 'de', row: 155, source: SRC_B },
  { site: 'tgw', retailer: 'AV Access US', countries: ['US'], row: 156, source: SRC_B },
  { site: 'tgw', retailer: 'BlazeVideo DE', countries: ['DE'], language: 'de', row: 158, source: SRC_B },
  { site: 'tgw', retailer: 'Coolblue BE', countries: ['BE'], language: 'nl', row: 160, source: SRC_B },
  { site: 'tgw', retailer: 'Coolblue NL', countries: ['NL'], language: 'nl', row: 161, source: SRC_B },
  { site: 'tgw', retailer: 'Creality US', countries: ['US'], row: 180, source: SRC_B },
  { site: 'tgw', retailer: 'GSMnet DE', countries: ['DE'], language: 'de', row: 164, source: SRC_B },
  { site: 'tgw', retailer: 'GSMnet FR', countries: ['FR'], language: 'fr', row: 164, source: SRC_B },
  { site: 'tgw', retailer: 'GSMnet NL', countries: ['NL'], language: 'nl', row: 164, source: SRC_B },
  { site: 'tgw', retailer: 'HIFI-REGLER DE', countries: ['DE'], language: 'de', row: 165, source: SRC_B },
  { site: 'tgw', retailer: 'hm-sat.de DE', countries: ['DE'], language: 'de', row: 166, source: SRC_B },
  { site: 'tgw', retailer: 'iRepairshop BE', countries: ['BE'], language: 'nl', row: 203, source: SRC_B },
  { site: 'tgw', retailer: 'Phonecases 3D EU', countries: ['ES', 'FI', 'FR', 'PT'], row: 219, source: SRC_B },
  { site: 'tgw', retailer: 'Quadcopter-shop NL', countries: ['NL'], language: 'nl', row: 225, source: SRC_B },
  { site: 'tgw', retailer: 'Remarkt NL', countries: ['NL'], language: 'nl', row: 227, source: SRC_B },
  { site: 'tgw', retailer: 'Teufel NL', countries: ['NL'], language: 'nl', row: 238, source: SRC_B },
  // VGW
  { site: 'vgw', retailer: 'Koffer.de DE', countries: ['DE'], language: 'de', row: 169, source: SRC_B },
  // ZGW
  { site: 'zgw', retailer: 'MaJa Koi NL', countries: ['NL'], language: 'nl', row: 208, source: SRC_B },
  { site: 'zgw', retailer: 'Plein.nl NL', countries: ['NL'], language: 'nl', row: 221, source: SRC_B }
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
