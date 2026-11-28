// Import rules for Anine Bing US (Rakuten Advertising MID 46089) — Priority A of «Λείπουν 28-11» (row 141), chat 3, 28 Nov 2026 (lessons L234, L246).
// Feed of 26-27 Nov 2026: 2,099 rows of women's fashion: tops, sweatshirts, knitwear, pants and jeans, blazers, coats, dresses, shoes, bags.
// The shop's folder decides the subcategory when the name does not ("Elga Blazer - Black" is a jacket). At most 400 cards a subcategory.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-aninebing-us', network: 'rakuten', advertiserId: 46089, retailer: 'Anine Bing US', currency: 'USD',
  shop: shopOf('aninebing.com'), sites: ['wgw'], minPrice: 20, maxPrice: 1500, maxPerSubcategory: 400 });

export const displayName = name => noSale(name);

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(`${n} | ${feedCategory}`)) return { reject: 'gift card or service' };
  if (/candle|home|fragrance|beauty|\bmen'?s\b/i.test(`${n} ${feedCategory}`)) return { reject: "not women's fashion" };
  const p = wgwFashion(n, feedCategory.replace(/^Apparel & Accessories > (Clothing > )?/i, ''));
  if (!p) return { reject: "not women's fashion the site lists" };
  return { site: 'wgw', ...p, name: n };
}
