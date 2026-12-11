// Wave J (chat 3, 9 Dec 2026, lessons L288): the delivery lines of the shops of wave J, the first part of the shops that
// are still missing (the Awin and Daisycon programmes joined, with a fresh feed, on no site yet; report of 6 Dec 2026),
// in the same form as WAVE_H (./wave-h.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo.
// Only shops in euros on the newer sites: the Danish, Swedish and Norwegian shops sell in kroner, which no site shows yet
// (QUALITY.currencies, foreignCurrencies), so they wait for wave J2. TGW and HGW take no new country (L280, 10 view
// groups until the fix of their 503s). The order never changes (L165, L194): FIRST these lines live with ALL UPDATES,
// THEN the import. No site passes its view-group limit (tests/worker/wave-j-list.test.mjs). Part J3 (11 Dec 2026) adds
// the Awin approvals of 9-10 Dec 2026, in euros or, for a shop of the US only, in US dollars.
const SRC = 'chat 3, 9 Dec 2026 (report of 6 Dec 2026: joined programmes with a fresh feed on no site)';
const SRC_J3 = 'chat 3, 11 Dec 2026 (Awin approvals of 9-10 Dec 2026, feed report of 10 Dec 2026 13:34)';

export const WAVE_J = Object.freeze([
  // AGW: banden.nl (Awin 12717), tyres with brand + model + size, the Netherlands only (as Autobandenmarkt.nl).
  { site: 'agw', retailer: 'Banden NL', countries: ['NL'], source: SRC },
  // SGW: Gigasport (Awin 14464, «Gigasport AT/DE»), German names, Austria and Germany.
  { site: 'sgw', retailer: 'Gigasport AT', countries: ['AT', 'DE'], language: 'de', source: SRC },
  // SGW: two Finnish shops in euros (Daisycon 17149, 20756), Finnish names, Finland only.
  { site: 'sgw', retailer: 'FitBalance FI', countries: ['FI'], language: 'fi', source: SRC },
  { site: 'sgw', retailer: 'Trainershop FI', countries: ['FI'], language: 'fi', source: SRC },
  // SGW: padel rackets (Daisycon 19068), Dutch names, the Netherlands only.
  { site: 'sgw', retailer: 'Padeldiscount NL', countries: ['NL'], language: 'nl', source: SRC },
  // Wave J3 (chat 3, 11 Dec 2026): the Awin programmes approved 9-10 Dec 2026 with a feed refreshed in December, on the
  // newer sites, outside the UK. The UK ones need no line (Salomon UK, Gray-Nicolls, Gilbert Rugby, ChildrensFootball.com
  // UK on SGW, XTRONS on AGW, Yuplay UK on PGW): the sites' default is GB. Feeds last refreshed in May to August wait (L238:
  // ISOTIGER FR, Maxpeedingrods US, Scooter-Globe UK). The US shops sell in dollars only, and the import reads only their
  // dollar rows. TGW still takes no new country (L280): the US view is one of its 10.
  // AGW: ATP Autoteile (Awin 20228), car parts in German, Germany only.
  { site: 'agw', retailer: 'ATP Autoteile DE', countries: ['DE'], language: 'de', source: SRC_J3 },
  // SGW: shop4runners (Awin 20372, «shop4runners DE/AT»), German names, Germany and Austria.
  { site: 'sgw', retailer: 'shop4runners DE', countries: ['DE', 'AT'], language: 'de', source: SRC_J3 },
  // TGW: INIU (Awin 62773), power banks and chargers, US dollars. EcoFlow (Awin 59181) waits: its power stations and solar
  // panels are "not tech" for TGW and "not travel" for VGW (dry run of 11 Dec 2026), so no site places them yet.
  { site: 'tgw', retailer: 'INIU US', countries: ['US'], source: SRC_J3 },
  // ZGW: Veehoo (Awin 97001), dog beds and cots, US dollars.
  { site: 'zgw', retailer: 'Veehoo US', countries: ['US'], source: SRC_J3 },
  // Wave J2 on the older sites (tools/massive/wave-j2-1212.txt): WGW Ouros Jewels (Awin 123706, tools/import-rules/wj-ouros-us.mjs),
  // lab-diamond jewellery in US dollars, the US only. The UK shops of J2 need no line.
  { site: 'wgw', retailer: 'Ouros Jewels US', countries: ['US'], source: SRC_J3 },
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
