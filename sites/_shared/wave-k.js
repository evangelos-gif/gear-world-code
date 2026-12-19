// Wave K1 (chat 3, 15 Dec 2026, lessons L288; owner 15/12 ~00:40: «τσέκαρε τι feeds έχουμε και τι προϊόντα δεν έχουν μπει
// για Αγγλία, Ιρλανδία, Βέλγιο, Ολλανδία, Γερμανία, Αυστρία, Αμερική και να μπουν όλα με ένα massive import αύριο»; his
// choices 15/12: the ready shops + the UK + Germany, Austria, the Netherlands, Belgium and the US, at most 50,000 per very
// big shop, no marketplaces): the delivery lines of the new shops of wave K1 outside the UK, in the same form as WAVE_J
// (./wave-j.js), spread by waveDelivery(code) of ./wave-a.js into each site's deliversTo. The UK shops of K1 need no line
// (Sneakin UK on WGW, MGW and KGW, Trek-Expert UK on SGW): the sites' default is GB. The order never changes (L165, L194):
// FIRST these lines live with ALL UPDATES, THEN the import. No site passes its view-group limit and TGW and HGW take no
// new country (tests/worker/wave-k-list.test.mjs).
const SRC = 'chat 3, 15 Dec 2026 (Awin joined-programme report of 14 Dec 2026 12:17, feeds refreshed 12-14 Dec 2026)';
const SRC_K2 = 'chat 3, 18 Dec 2026 (wave K2: Awin, Daisycon and Linkwise downloads and feed profile of 18 Dec 2026 07:19-07:58)';
const SRC_K3 = 'chat 3, 19 Dec 2026 (wave K3: Awin and Daisycon downloads of 19 Dec 2026 14:04)';
const SRC_K4 = 'chat 3, 19 Dec 2026 evening (wave K4: Awin and Daisycon downloads of 19 Dec 2026 13:43-14:31, approvals of 15-18 Dec 2026)';

export const WAVE_K = Object.freeze([
  // WGW + MGW: Ventis (Awin 80046, «Ventis EU», Awin region NL), its English feed, the Netherlands only.
  { site: 'wgw', retailer: 'Ventis NL', countries: ['NL'], source: SRC },
  { site: 'mgw', retailer: 'Ventis NL', countries: ['NL'], source: SRC },
  // WGW + MGW: bruno banani (Awin 23321, «bruno banani DE», Awin region DE), German feed, Germany only.
  { site: 'wgw', retailer: 'bruno banani DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'mgw', retailer: 'bruno banani DE', countries: ['DE'], language: 'de', source: SRC },
  // Wave K2 (chat 3, 18 Dec 2026, feeds downloaded 18 Dec 2026 07:19-07:58; owner 15/12, the same list as K1). The UK shop of
  // K2 (Formadore UK on HGW) needs no line, and The Body Shop GR (open again) keeps its line of sites/wgw/linkwise-gr.js.
  // CGW: online-schrauben (Awin 28052, Awin region DE), German feed, Germany only.
  { site: 'cgw', retailer: 'online-schrauben DE', countries: ['DE'], language: 'de', source: SRC_K2 },
  // WGW: goettgen.de (Awin 17453, Awin region DE), German names, Germany only.
  { site: 'wgw', retailer: 'Goettgen DE', countries: ['DE'], language: 'de', source: SRC_K2 },
  // WGW: Salontopper.nl (Daisycon 12554, the Netherlands only in the feed), Dutch folders, the Netherlands only.
  { site: 'wgw', retailer: 'Salontopper NL', countries: ['NL'], language: 'nl', source: SRC_K2 },
  // WGW: Jessup Beauty (Awin 94341, Awin region US), feed in US dollars: the US only.
  { site: 'wgw', retailer: 'Jessup Beauty US', countries: ['US'], source: SRC_K2 },
  // HGW: Layla Sleep (Awin 76100, Awin region US), feeds in US dollars: the US only (HGW's US group is already there).
  { site: 'hgw', retailer: 'Layla Sleep US', countries: ['US'], source: SRC_K2 },
  // Wave K3 (chat 3, 19 Dec 2026, feeds downloaded 19 Dec 2026 14:04; the approvals of 15-18 Dec 2026, plan block 13:55).
  // WGW: Maje (Daisycon 19593, «Maje (DE)», the feed's country DE), German names, Germany only.
  { site: 'wgw', retailer: 'Maje DE', countries: ['DE'], language: 'de', source: SRC_K3 },
  // KGW: Kids-World (Daisycon 19868, «Kids-World (INT)»), its German feed (7683, country DE, euros), Germany only.
  { site: 'kgw', retailer: 'Kids-World DE', countries: ['DE'], language: 'de', source: SRC_K3 },
  // SGW (new engine, sites/sgw/sources.json): Laufbar (Awin 13795, «Laufbar DE», Awin region DE), German, Germany only.
  { site: 'sgw', retailer: 'Laufbar DE', countries: ['DE'], language: 'de', source: SRC_K3 },
  // ZGW (new engine, sites/zgw/sources.json): Ultra Premium Direct (Daisycon 21834 NL, 21835 BE), pet food with Dutch names.
  { site: 'zgw', retailer: 'Ultra Premium Direct NL', countries: ['NL'], language: 'nl', source: SRC_K4 },
  { site: 'zgw', retailer: 'Ultra Premium Direct BE', countries: ['BE'], language: 'nl', source: SRC_K4 },
  // TGW (new engine, sites/tgw/sources.json): tink (Awin 19655, «tink AT»), smart home in German, Austria only: TGW's AT
  // group is already there (13/13 groups, no new one).
  { site: 'tgw', retailer: 'tink AT', countries: ['AT'], language: 'de', source: SRC_K4 },
  // SGW (new engine): Addmotor (Awin 95937), electric bikes and trikes in US dollars, the US only.
  { site: 'sgw', retailer: 'Addmotor US', countries: ['US'], source: SRC_K4 }
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
