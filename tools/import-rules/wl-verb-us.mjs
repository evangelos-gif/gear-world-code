// Verb Products US (Rakuten Advertising MID 49434, verbproducts.com, dollars) on Women's Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Catalogue of 6 Dec 2026: 270 rows of hair care. Bundles the visitor builds, T-shirts, totes and gift cards stay out.
// The US only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-verb-us', network: 'rakuten', advertiserId: 49434, retailer: 'Verb Products US', currency: 'USD',
  shop: shopOf('verbproducts.com'), sites: ['wgw'], minPrice: 8, maxPrice: 200, joinSameName: true });
export const displayName = name => { const n = noSale(clean(name)); return n ? n[0].toUpperCase() + n.slice(1) : n; };
export const displayBrand = () => 'Verb';
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /pick your|build your|sample|sachet|mystery|gift with|\bfree\b|\btee\b|t-shirt|\btote\b|\bhat\b/i.test(n) || !/Personal Care/i.test(feedCategory)) return { reject: 'gift, merchandise, sample or a bundle to build' };
  return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: /brush|comb|towel|clip/i.test(n) ? 'Hair tools' : 'Hair care', name: n };
}
