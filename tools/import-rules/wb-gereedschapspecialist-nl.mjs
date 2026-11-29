// Import rules for Gereedschapspecialist NL (Daisycon programme 13231 "Gereedschapspecialist", gereedschapspecialist.nl,
// euros) on Construction Gear World — Priority B of «Λείπουν 28-11» (row 199), chat 3, 29 Nov 2026 (lessons L248). Feed of
// 28 Nov 2026: 7,502 rows of a Dutch workshop-tool shop with Dutch names (HBM, AOK, RODAC, PROXXON, Mannesmann) in the
// shop's folders ("Producten|Handgereedschap|...", "Werkplaats & Zakelijk|Werkplaatsgereedschap|Luchtgereedschap|...",
// "...|Gereedschapswagens") or none (2,991 rows). Construction Gear World's tool groups are broad (lib/bol-nl.mjs
// SITE_NAMES: "Hand Tools", "Power Tools"): hand tools, sockets and spanners, measuring tools and tool sets -> Hand Tools;
// electric, battery and air tools, compressors, welders -> Power Tools; workbenches, tool trolleys and cabinets, ladders,
// scaffolds, jacks and work lights -> Site Equipment. Trailer parts, car lights, lifting straps, pumps and loose
// consumables (taps, sandpaper, electrodes, wire) stay out. Shown only in the Netherlands, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const HT = 'Hand Tools', PT = 'Power Tools', SE = 'Site Equipment';
const S = legacyB({
  key: 'wb-gereedschapspecialist-nl', network: 'daisycon', advertiserId: 13231, retailer: 'Gereedschapspecialist NL', site: 'cgw', language: 'nl',
  shopUrl: 'https://www.gereedschapspecialist.nl/', minPrice: 5, maxPrice: 5000, maxPerSubcategory: 400,
  not: [[/Aanhangeronderdelen|Rondstroppen|Olie- & vetgereedschappen|Lastechniek\s*$|Verlichting\s*$/iu, 'a trailer part, a lifting strap, a pump, welding consumables or a lamp of a vehicle'],
    [END(['aanhanger', 'aanhangwagen', 'disselslot', 'koppelingsslot', 'kogelkoppeling', 'neuswiel', 'spatbord', 'kentekenplaat', 'remgarnituur', 'draaikrans', 'as ongeremd',
      'mistlamp', 'achterlicht', 'achterlichten', 'lampenset', 'rondstrop', 'hijsband', 'spanband', 'dieselpomp', 'stookoliepomp', 'vatpomp', 'oliepomp', 'laselektroden',
      'lasdraad', 'machinetap', 'schuurpapier', 'schuurschijf', 'schuurschijven', 'slijpschijf', 'slijpschijven', 'zaagblad', 'zaagbladen', 'boor', 'boren', 'bit']),
      'a trailer part, a lifting strap, a pump or a loose consumable (taps, discs, sandpaper, electrodes, drill bits)']],
  pathPlaces: [
    [/Gereedschapswagens|Gereedschapskasten|Werkplaatsinrichting|Gereedschapopslag/iu, SE, 'Site Equipment'],
    [/Garagekrikken|Lagerpersen/iu, SE, 'Site Equipment'],
    [/Luchtgereedschap|Compressoren|Elektrisch & Accu|Zaagmachines|Slijpmachines|Schuurmachines|Boormachines|Slagmoersleutels|Straalkasten/iu, PT, 'Power Tools'],
    [/Handgereedschap|Werkplaatsgereedschap|Doppen|Doppendozen|Steekringsleutels|Schroevendraaiers|Meetgereedschap|Hamers|Tangen|Krachtdoppen|Assortimentsdozen|Timmeren|Speciaal gereedschap|Remgereedschap|Auto \(motive\)/iu, HT, 'Hand Tools']
  ],
  places: [
    [SE, 'Site Equipment', END(['werkbank', 'werkbanken', 'gereedschapswagen', 'gereedschapskast', 'gereedschapskist', 'bakkenkast', 'steiger', 'ladder', 'trap',
      'garagekrik', 'krik', 'assteun', 'werklamp', 'bouwlamp', 'werkplaatspers', 'pers', 'kraan', 'motorkraan', 'takel'])],
    [PT, 'Power Tools', END(['compressor', 'slagmoersleutel', 'schuurmachine', 'slijpmachine', 'boormachine', 'zaagmachine', 'afkortzaag', 'lasapparaat', 'accu', 'machine',
      'straalcabine', 'heteluchtpistool', 'pneumatische', 'luchtdruk'])],
    [HT, 'Hand Tools', END(['set', 'sets', 'doppenset', 'doppendoos', 'dop', 'doppen', 'krachtdop', 'sleutel', 'sleutels', 'tang', 'tangen', 'schroevendraaier',
      'schroevendraaierset', 'hamer', 'voorhamer', 'beitel', 'vijl', 'meetlat', 'blokhaak', 'schuifmaat', 'kantentasterset', 'stootijzer', 'trekker', 'uitdeukset',
      'assortiment', 'gereedschap', 'pick-up tool', 'momentsleutel', 'ratel'])]
  ],
  bol: true
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
