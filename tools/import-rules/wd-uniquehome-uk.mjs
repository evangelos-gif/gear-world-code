// Import rules for Unique Home Furniture UK (Daisycon programme 20630, uniquehomefurniture.co.uk) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1557. Feed of 30 Nov 2026: 915 rows of furniture in pounds (sideboards, bedside tables, TV stands, cabinets),
// English names and Google folders. Outdoor furniture (Garden Gear World) stays out. The UK default: no delivery line.
import { daisyconEuShop, hgwPlace } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-uniquehome-uk', advertiserId: 20630, retailer: 'Unique Home Furniture UK', language: 'en', currency: 'GBP',
  shopUrl: 'https://uniquehomefurniture.co.uk/', minPrice: 15, maxPrice: 3000,
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export function classify({ name, feedCategory = '' }) {
  const n = S.displayName(name);
  if (!n) return { reject: 'no name' };
  if (/Outdoor/i.test(feedCategory) || /\b(?:garden|patio|outdoor)\b/i.test(n)) return { reject: 'outdoor or garden (Garden Gear World)' };
  const p = hgwPlace(n, feedCategory);
  if (p.reject) return p;
  return { site: 'hgw', siteCategory: p.siteCategory, subcategory: p.subcategory, name: n, ...(p.doubt ? { doubt: true } : {}) };
}
