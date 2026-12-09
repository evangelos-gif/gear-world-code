// Wave J (chat 3, 9 Dec 2026, lessons L288): the delivery lines of the shops of wave J, the first part of the shops that
// are still missing (the Awin and Daisycon programmes joined, with a fresh feed, on no site yet; report of 6 Dec 2026),
// in the same form as WAVE_H (./wave-h.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo.
// Only shops in euros on the newer sites: the Danish, Swedish and Norwegian shops sell in kroner, which no site shows yet
// (QUALITY.currencies, foreignCurrencies), so they wait for wave J2. TGW and HGW take no new country (L280, 10 view
// groups until the fix of their 503s). The order never changes (L165, L194): FIRST these lines live with ALL UPDATES,
// THEN the import. No site passes its view-group limit (tests/worker/wave-j-list.test.mjs).
const SRC = 'chat 3, 9 Dec 2026 (report of 6 Dec 2026: joined programmes with a fresh feed on no site)';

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
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
