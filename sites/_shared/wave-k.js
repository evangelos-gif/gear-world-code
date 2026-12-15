// Wave K1 (chat 3, 15 Dec 2026, lessons L288; owner 15/12 ~00:40: «τσέκαρε τι feeds έχουμε και τι προϊόντα δεν έχουν μπει
// για Αγγλία, Ιρλανδία, Βέλγιο, Ολλανδία, Γερμανία, Αυστρία, Αμερική και να μπουν όλα με ένα massive import αύριο»; his
// choices 15/12: the ready shops + the UK + Germany, Austria, the Netherlands, Belgium and the US, at most 50,000 per very
// big shop, no marketplaces): the delivery lines of the new shops of wave K1 outside the UK, in the same form as WAVE_J
// (./wave-j.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo. The UK shops of K1 need no line
// (Sneakin UK on WGW, MGW and KGW, Trek-Expert UK on SGW): the sites' default is GB. The order never changes (L165, L194):
// FIRST these lines live with ALL UPDATES, THEN the import. No site passes its view-group limit and TGW and HGW take no
// new country (tests/worker/wave-k-list.test.mjs).
const SRC = 'chat 3, 15 Dec 2026 (Awin joined-programme report of 14 Dec 2026 12:17, feeds refreshed 12-14 Dec 2026)';

export const WAVE_K = Object.freeze([
  // WGW + MGW: Ventis (Awin 80046, «Ventis EU», Awin region NL), its English feed, the Netherlands only.
  { site: 'wgw', retailer: 'Ventis NL', countries: ['NL'], source: SRC },
  { site: 'mgw', retailer: 'Ventis NL', countries: ['NL'], source: SRC },
  // WGW + MGW: bruno banani (Awin 23321, «bruno banani DE», Awin region DE), German feed, Germany only.
  { site: 'wgw', retailer: 'bruno banani DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'mgw', retailer: 'bruno banani DE', countries: ['DE'], language: 'de', source: SRC }
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
