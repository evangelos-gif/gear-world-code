// Import rules for Guzzini EU (Daisycon programme 21196 "Guzzini (EU)", guzzini.com, euros) on Home Gear World — Priority B
// of «Λείπουν 28-11» (row 201), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 1,457 rows of Italian design
// kitchen and tableware with English names in capitals ('BOWL Ø16CM "VANITY"', 'FRYING PAN "COOK&SPACE"') and the shop's
// folders ("Glasses", "Trays", "Cutlery", "Pans", "Fridge / Freezer Containers"). The card name is written in normal
// letters; the place comes from the shop's folder, then from the English home words (lib/wave-a.mjs hgwPlace); a kitchen
// item no word places goes to Kitchen Utensil (CHECK). Spare filters and parts stay out. Its line: Germany,
// France and Italy (English names: the all view with «delivers to …», never the UK view; sites/_shared/wave-c.js).
import { legacyB, WORD } from './lib/wave-b.mjs';

const KD = 'Kitchen & Dining', HA = 'Home Appliances';
// 'BOWL Ø16CM "VANITY"' -> 'Bowl Ø16cm "Vanity"'.
const normal = n => (/[a-z]/.test(n) ? n : n.toLowerCase().replace(/(^|[\s"'(/&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ø/g, 'Ø'));
const S = legacyB({
  key: 'wb-guzzini-eu', network: 'daisycon', advertiserId: 21196, retailer: 'Guzzini EU', site: 'hgw',
  shopUrl: 'https://guzzini.com/', minPrice: 5, maxPrice: 600, maxPerSubcategory: 400, brand: 'Guzzini',
  name: normal,
  not: [[WORD(['filter', 'filters', 'spare', 'replacement', 'gasket', 'seal']), 'a spare part or filter']],
  folderFirst: true,
  places: [
    [KD, 'Glassware', /^(?:glasses|glass)$/iu],
    [KD, 'Drinkware', /^(?:thermal bottles|bottles and jugs|cups and mugs|mugs|drink and accessories)$/iu],
    [KD, 'Tableware', /^(?:trays|bowls|plates|cake stands and servers|hors d'oeuvres|napkin holders|tableware|centrepieces|salad bowls)$/iu],
    [KD, 'Cutlery', /^(?:cutlery|salad servers|serving cutlery)$/iu],
    [KD, 'Food Storage', /^(?:fridge \/ freezer containers|jars|on the go|lunch boxes|food storage|containers)$/iu],
    [KD, 'Table Linen', /^(?:placemats|table linens)$/iu],
    [KD, 'Frying Pan', /^pans$/iu],
    [KD, 'Cookware', /^(?:casseroles|glass covers|pots)$/iu],
    [KD, 'Kitchen Utensil', /^(?:worktop organizers|kitchen utensils|kitchen tools)$/iu],
    // Guzzini's vacuum containers and pumps keep food (it sells no vacuum cleaners).
    [KD, 'Food Storage', WORD(['vacuum'])],
    [HA, 'Small Appliances', WORD(['juicer', 'citrus juicer', 'kitchen scale', 'scale', 'milk frother'])]
  ],
  english: true,
  fallback: [KD, 'Kitchen Utensil']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
