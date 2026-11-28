// Import rules for OGStreetwear US (Awin advertiser 131731) — Priority A of «Λείπουν 28-11» (row 62), chat 3, 28 Nov 2026 (lessons L234, L238, L247).
// Feed 119031 (Awin refresh 2 Nov 2026: imported only while the network's date is 30 days old or newer, L238): 200 rows,
// all "Christmas 2026": printed tees, long-sleeve tees, sweatshirts and hoodies. Youth, toddler and baby sizes stay out.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-ogstreetwear-us', advertiserId: 131731, retailer: 'OGStreetwear US', currency: 'USD',
  shop: shopOf('ogstreetwear.com'), sites: ['mgw'], minPrice: 15, maxPrice: 150, maxPerSubcategory: 200 });

// Each row is one product (parent_product_id joins different prints): one card per product number.
export const productKey = get => get('merchant_product_id');

export const displayName = name => noSale(String(name || '').replace(/[“”]/g, '"'));

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(youth|toddler|kids?|baby|infant|onesie|women'?s|ladies)\b/i.test(n)) return { reject: "children's or women's" };
  const p = mgwFashion(n, '');
  if (!p) return { reject: "not men's clothing the site lists" };
  return { site: 'mgw', ...p, name: n };
}
