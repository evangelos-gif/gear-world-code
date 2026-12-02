// Import rules for moebel.de DE (Daisycon programme 20557, moebel.de, euros, German names), a German furniture marketplace
// (XXXLutz Marktplatz, OTTO, home24, vidaXL ...), on Home Gear World: beds, mattresses, sofas, armchairs, tables, chairs,
// cabinets, desks, lamps, rugs and mirrors. Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block
// «1/12 ~22:50»), chat 3, list tools/massive/wave-g-1203.json (lessons L266): ONLY a dry run on the PC that day (the feed
// file is 590 MB, too big to copy here); the import comes after that dry run is checked, in a later command, with its
// delivery line (Germany only, in German).
// - Only the folders below (pathOnly): kitchens and sinks, garden furniture (Garden Gear World), children's rooms and
//   everything else stay out.
// - The feed is huge (about 300,000 products in the first 300,000 rows of the profile), so the plan reads only the rows of
//   these folders and of those only one product in five, chosen by its page (the same ones at every refresh, like the
//   caps of L164), and keeps at most 300 cards per subcategory: HGW already has 72,000 beds and 36,000 sofas, and a
//   marketplace must not bury the shops already there. The other rows are skipped while reading (field gives them no id,
//   so tools/legacy-import-plan.mjs does not keep them in memory).
// - The card name: the feed name up to its first comma, without "(1-St)" and without a word said twice ("Konsolentisch
//   Konsolentisch Braun" -> "Konsolentisch Braun").
import { legacyB } from './lib/wave-b.mjs';

const F = 'Furniture', HO = 'Home Office', LI = 'Lighting', HD = 'Home Decor', ST = 'Storage & Organisation';
// [folder pattern (the shop's "Schlafzimmermöbel|Betten|Boxspringbetten > Boxspringbett"), category, subcategory]
const PLACES = [
  [/küchenzeile|einbauküche|küchenblock|küchenmöbel|küchenschr|spüle|spülen|armatur|garten|outdoor|balkon|terrasse|kinderzimmer|babyzimmer|jugendzimmer/i, null, null],
  [/matratze|topper/i, F, 'Mattress'],
  [/kopfteil/i, F, 'Headboard'],
  [/boxspringbett|polsterbett|doppelbett|einzelbett|futonbett|bettgestell|massivholzbett|metallbett|\|betten\b/i, F, 'Bed Frame'],
  [/relaxsessel|fernsehsessel|tv-sessel/i, F, 'Recliner'],
  [/barhocker|tresenhocker|bars?tühle/i, F, 'Bar Stool'],
  [/bürostuhl|bürostühle|chefsessel|drehstuhl|gamingstuhl/i, HO, 'Office Chair'],
  [/schreibtisch/i, HO, 'Office Desk'],
  [/sofa|couch|wohnlandschaft|polstergarnitur|ecksofas/i, F, 'Sofa'],
  [/ohrensessel|sessel/i, F, 'Armchair'],
  [/hocker|pouf|poufs/i, F, 'Footstool'],
  [/essgruppe|tischgruppe/i, F, 'Dining Set'],
  [/esszimmerstuhl|esszimmerstühle|küchenstuhl|küchenstühle|stühle|freischwinger/i, F, 'Dining Chair'],
  [/esstisch|küchentisch/i, F, 'Dining Table'],
  [/couchtisch|wohnzimmertisch/i, F, 'Coffee Table'],
  [/beistelltisch/i, F, 'Side Table'],
  [/konsolentisch|konsolen/i, F, 'Console Table'],
  [/nachttisch|nachtkommode|nachtschr/i, F, 'Bedside Table'],
  [/schminktisch|frisiertisch/i, F, 'Dressing Table'],
  [/kleiderschr|schwebetürenschr|drehtürenschr|falttürenschr/i, F, 'Wardrobe'],
  [/tv-|lowboard|medienmöbel|fernsehtisch/i, F, 'TV Unit'],
  [/sideboard|highboard|anrichte/i, F, 'Sideboard'],
  [/kommode/i, F, 'Chest Of Drawers'],
  [/vitrine/i, F, 'Display Cabinet'],
  [/bücherregal|standregal|raumteiler|\|regale\b/i, F, 'Bookcase'],
  [/sitzbank|sitzbänke|\|bänke\b/i, F, 'Bench'],
  [/badmöbel|badezimmermöbel|waschtisch|spiegelschrank|badschr/i, 'Bedding & Bath', 'Bathroom Furniture'],
  [/garderobe/i, ST, 'Coat Stand'],
  [/schuhschr|schuhregal|schuhbank/i, ST, 'Shoe Rack'],
  [/spiegel/i, HD, 'Mirror'],
  [/teppich/i, HD, 'Rug'],
  [/pendelleuchte|hängeleuchte|hängelampe/i, LI, 'Pendant Light'],
  [/deckenleuchte|deckenlampe/i, LI, 'Ceiling Light'],
  [/stehleuchte|stehlampe/i, LI, 'Floor Lamp'],
  [/tischleuchte|tischlampe/i, LI, 'Table Lamp'],
  [/wandleuchte|wandlampe/i, LI, 'Wall Light'],
];
const OUT_WHY = 'a kitchen, sink, garden, outdoor or children\'s-room folder (not planned for Home Gear World)';

const S = legacyB({
  key: 'we-moebel-de', network: 'daisycon', advertiserId: 20557, retailer: 'moebel.de DE', site: 'hgw', language: 'de',
  shopUrl: 'https://www.moebel.de/', minPrice: 80, maxPrice: 6000, maxPerSubcategory: 300,
  cut: [/\s*\(\d+-St\)/giu],
  name: n => {
    // Up to the first comma, or the second when the first part is short ("AltaBeds Boxbett, Türkis").
    const parts = n.split(', ');
    let s = parts[0];
    if (s.length < 24 && parts.length > 1) s = `${s}, ${parts[1]}`;
    s = s.replace(/\b([\p{L}-]{4,})\s+\1\b/giu, '$1');
    if (s.length > 120) s = s.slice(0, 120).replace(/\s+\S*$/u, '');
    return s;
  },
  pathPlaces: PLACES.filter(p => p[1]).map(([re, cat, sub]) => [re, cat, sub]),
  pathOnly: 'not a furniture, mattress, lamp, rug or mirror folder of the planned list',
});

// A plain FNV-1a hash of the page (the same product gets the same answer at every refresh).
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const place = path => PLACES.find(([re]) => re.test(path));
// Is this row read at all? A row of a planned folder, one product in five (by its page). Worked out once per row: the
// planner makes a new column reader for every row.
let lastRow = null, lastKeep = false;
function keepRow(column) {
  if (column === lastRow) return lastKeep;
  lastRow = column;
  const p = place(String(column('merchant_category') || ''));
  if (!p) { lastKeep = false; return false; }
  if (!p[1]) { lastKeep = false; return false; } // kitchens, garden ...: not read either
  const k = S.productKey(c => S.field(c, column));
  lastKeep = Boolean(k) && hash(k) % 5 === 0;
  return lastKeep;
}
// A skipped row gets no id in any column: the planner's key is empty and the row is not kept.
export const field = (c, column) => (keepRow(column) ? S.field(c, column) : '');
export const productKey = S.productKey;

export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  const p = place(String(args.feedCategory || ''));
  if (p && !p[1]) return { reject: OUT_WHY };
  return S.classify(args);
}
