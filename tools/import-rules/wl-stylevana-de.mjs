// Stylevana (Awin advertiser 25546, «Stylevana DE», feed 62319, stylevana.com/de_DE, euros) on Women's Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Waited since 1 Dec 2026 (wave E: «beauty: Women's Gear World waits»). Feed of 29 Dec 2026: 23,035 rows, all in stock: Korean and Japanese
// beauty, German Google folders. The folder places each row in WGW's own beauty groups (as Salontopper NL). No limit per
// group (the owner, 29 Dec 2026: «βγάλε το όριο μόνο στο Stylevana»; 30,000 is above the whole feed). Food supplements, medicine, mouth care, baby and pet care, and rows without a beauty folder stay out. The second
// feed (102800) has the same products. Germany only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-stylevana-de', advertiserId: 25546, retailer: 'Stylevana DE', currency: 'EUR',
  shop: shopOf('stylevana.com'), sites: ['wgw'], minPrice: 5, maxPrice: 400, maxPerSubcategory: 30000 });
export function feedFiles(archive) { return [`${archive}/AWIN_25546_62319.csv.gz`]; }
export const displayName = name => noSale(clean(name)).trim();
const P = [
  [/Nagel/i, 'Nails'], [/Haarentfernung|Rasur/i, 'Hair removal'], [/Haarkosmetik|Haarstyling|Haarpflege/i, 'Hair care'],
  [/Kosmetikwerkzeug|Kosmetik-Tools|Make-up-Werkzeuge|Hilfsmittel/i, 'Beauty tools'], [/Parfüm|Eau de/i, 'Fragrance'], [/Make-up/i, 'Make-up'],
  [/Badeartikel|Deo|Fußpflege/i, 'Bath & body'], [/Hautpflege/i, 'Skincare'], [/Cosmetic Sets/i, 'Gift sets']
];
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/toothpaste|toothbrush|mouthwash|supplement|vitamin (?:gummies|tablets)|collagen (?:powder|jelly|drink|stick)|condom|pain|patch (?:relief)|baby|\bkids?\b|pet\b|\bmen'?s\b|for men|\bhomme\b|medicated|mediquick|whitening|medicine/i.test(n)) return { reject: 'mouth care, supplement, medicine, whitening, baby, pet or men\'s product' };
  if (/\((?:[2-9]|\d\d)ea\)/i.test(n) && !/ \+ | & /.test(n)) return { reject: 'a multipack of one product (the single one is listed)' };
  if (!/Kosmetik|Cosmetic/i.test(feedCategory)) return { reject: 'not in a beauty folder' };
  if (/shampoo|conditioner|hair (?:mask|oil|treatment)/i.test(n)) return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Hair care', name: n };
  for (const [re, subcategory] of P) if (re.test(feedCategory)) return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory, name: n };
  return { reject: 'not in a beauty folder' };
}
