// Ouros Jewels US (Awin advertiser 123706, feed 119870, ourosjewels.com, US dollars) on Women's Gear World (wave J2, chat 3,
// 11 Dec 2026, lessons L288). Feed of 11 Dec 2026 07:22: 93,552 rows, all in stock, lab-grown diamond and gemstone jewellery:
// folders Rings 62,060 (one row per metal and size), Earrings 12,429, Bracelets 6,019, Loose Stones 3,548, Necklaces 3,294,
// Charms & Pendants 2,448, Wedding Bands 1,652, Engagement Rings 1,416. Prices about $250 to $9,000.
//  - The shop's own folder decides (Rings, Engagement Rings, Wedding Bands -> Rings; Earrings; Bracelets; Necklaces, Charms
//    & Pendants, Pendants -> Necklaces); loose stones, men's bands and anything else stay out.
//  - One card per name (the metal and size rows of a ring share it), at most 1,500 per subcategory.
// The retailer name is the shop's delivery line in sites/_shared/wave-j.js (US only: the prices are US dollars).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wj-ouros-us', advertiserId: 123706, retailer: 'Ouros Jewels US', currency: 'USD',
  shop: shopOf('ourosjewels.com'), sites: ['wgw'], minPrice: 50, maxPrice: 5000, maxPerSubcategory: 1500, joinSameName: true });

export function displayBrand() { return 'Ouros Jewels'; }
export const displayName = name => noSale(String(name || '').replace(/\s+/g, ' ').trim());

const FOLDER = [
  [/^(engagement rings|wedding bands|rings)$/i, 'Rings'],
  [/^earrings$/i, 'Earrings'],
  [/^bracelets$/i, 'Bracelets'],
  [/^(necklaces|charms & pendants|pendants)$/i, 'Necklaces']
];
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(men'?s|mens|for him|gents?)\b/i.test(n)) return { reject: "men's jewellery (not Women's Gear World)" };
  const c = String(feedCategory || '').split(/\s*[>|]\s*/).filter(Boolean).pop() || '';
  for (const [re, sub] of FOLDER) if (re.test(c.trim())) return { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: sub, name: n };
  return { reject: 'loose stone or a folder the site does not list' };
}
