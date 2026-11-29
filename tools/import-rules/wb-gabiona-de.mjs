// Import rules for Gabiona DE (Daisycon programme 19568 "Gabiona (EU)", gabiona.de, euros) on Garden Gear World —
// Priority B of «Λείπουν 28-11» (row 198), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026 (the German feed): 3,962
// rows of a German gabion and fence maker (Gabiona, Idstedt) with German names and folders ("Heimwerkerbedarf|
// Hauseinzäunung|Zaunfelder", "Zubehör für Zäune & Gartentore", "Gittermattenzäune", "Hochbeet", "Gartenbänke",
// "Garten- & Trittsteine"). Garden Gear World's own groups (L56): the gabions -> a new group "Gabions" (2,000 of them would
// fill one group), fences and the parts -> Fencing & screening,
// raised beds and plant columns -> Pots & planters, benches and stools -> Chairs & benches, decorative stones -> Decking &
// landscaping. Aviary and animal mesh, the catalogue and leftovers without a kind stay out. Shown in Germany and Austria,
// in German (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const FE = 'Garden Buildings, Fencing & Storage', PL = 'Plants, Growing & Garden Care', GF = 'Garden Furniture & Outdoor Living';
const S = legacyB({
  key: 'wb-gabiona-de', network: 'daisycon', advertiserId: 19568, retailer: 'Gabiona DE', site: 'ggw', language: 'de',
  shopUrl: 'https://gabiona.de/', minPrice: 5, maxPrice: 5000, maxPerSubcategory: 400,
  not: [[/Volieren|Tiergitter|Geflügelgitter|Broschüren|katalog/iu, 'aviary or animal mesh, or the catalogue (not a garden product to list)']],
  places: [
    [PL, 'Pots & planters', END(['hochbeet', 'hochbeete', 'blumensäule', 'blumensäulen', 'pflanzsäule', 'hängetopf', 'pflanzkübel', 'pflanzkasten'])],
    [GF, 'Chairs & benches', END(['gartenbank', 'gartenbänke', 'bank', 'sitzbank', 'hocker', 'gabionenbank', 'tisch', 'gartentisch'])],
    [FE, 'Decking & landscaping', END(['stein', 'steine', 'zuckerstein', 'splitt', 'kies', 'schotter', 'bruchstein', 'trittsteine'])],
    [FE, 'Gabions', END(['gabione', 'gabionen', 'anbaugabione', 'gabionenzaun', 'gabionensäule', 'gabionensäulen', 'gabionenwand', 'gabionenset'])],
    [FE, 'Fencing & screening', END(['zaun', 'zäune', 'gittermattenzaun', 'gittermattenzäune',
      'doppelstabmatte', 'doppelstabmatten', 'zaunfelder', 'zaunfeld', 'rankgitter', 'dekogitter', 'sichtschutz', 'sichtschutzstreifen', 'pfosten', 'haube', 'spirale',
      'spiralringe', 'c-ringe', 'verbindungslaschen', 'abstandhalter', 'tor', 'gartentor', 'gittermatte', 'gittermatten', 'zubehör für zäune', 'hauseinzäunung'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
