// Import rules for ECCO US (Rakuten Advertising MID 39558) — Priority A of «Λείπουν 28-11» (row 144), chat 3, 28 Nov 2026 (lessons L234, L247).
// Feed of 26-27 Nov 2026: 5,234 rows, one per size, of ECCO shoes, sandals, boots, golf shoes and a few bags and belts. The shop's
// folders are wrong (boots filed under "Jewelry"), so the name decides: men's on MGW, women's on WGW, one card per style and
// colour (the size at the end of the name is dropped and the sizes join, lowest price in stock). At most 400 cards a subcategory.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-ecco-us', network: 'rakuten', advertiserId: 39558, retailer: 'ECCO US', currency: 'USD',
  shop: shopOf('us.ecco.com'), sites: ['mgw', 'wgw'], minPrice: 20, maxPrice: 600, maxPerSubcategory: 400, joinSameName: true });

// "ECCO Move - Men's Suede Sneaker - Brown - 9-9.5" -> "ECCO Move - Men's Suede Sneaker - Brown".
export const displayName = name => noSale(String(name || '').replace(/\s+-\s+(?:EU\s*)?\d{1,2}(?:\.5)?(?:\s*-\s*\d{1,2}(?:\.5)?)?(?:\s*(?:M|W|US|EU))?\s*$/i, ''));

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/shoe care|insoles?|laces|cleaner|protector|spray|socks?/i.test(n)) return { reject: 'shoe care or accessory' };
  if (/\b(kids?|boys?|girls?|toddlers?|youth)\b/i.test(n)) return { reject: "children's" };
  const men = /\bmen'?s\b/i.test(n) && !/women/i.test(n);
  const women = /\bwomen'?s\b/i.test(n);
  if (!men && !women) return { reject: "neither men's nor women's in the name" };
  const p = men ? mgwFashion(n, 'shoes') : wgwFashion(n, 'shoes');
  if (!p) return { reject: 'not footwear the site lists' };
  return { site: men ? 'mgw' : 'wgw', ...p, name: n };
}
