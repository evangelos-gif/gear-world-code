// Import rules for Chiko Shoes US (Awin advertiser 82497) — Priority A of «Λείπουν 28-11» (row 21), chat 3, 28 Nov 2026 (lessons L234, L238, L247).
// Feed 105562 (Awin refresh 26 Nov 2026): 2,329 rows, all "Women's Footwear": pumps, Mary Janes, mules, clogs, boots, oxfords, sandals.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-chiko-us', advertiserId: 82497, retailer: 'Chiko Shoes US', currency: 'USD',
  shop: shopOf('chikoshoes.com'), sites: ['wgw'], minPrice: 20, maxPrice: 600, maxPerSubcategory: 400 });

// "CHIKO Coryn Round Toe Wedge Pumps Shoes | Women Shoes, Boots, Booties, Pumps Shoes, Bow" -> "CHIKO Coryn Round Toe Wedge Pumps Shoes".
export const displayName = name => noSale(String(name || '').split(/\s+\|\s+/)[0]).replace(/^Chiko\b/, 'CHIKO');

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const shoe = n.replace(/thigh[- ]high/ig, 'over-the-knee');
  const p = wgwFashion(/shoes?|boots?|booties|pumps|heels|sandals|mules|clogs|loafers|oxfords|flats|sneakers|slippers|wedges/i.test(shoe) ? shoe : `${shoe} shoes`, `${feedCategory} shoes`);
  if (!p) return { reject: "not women's footwear the site lists" };
  return { site: 'wgw', ...p, name: n };
}
