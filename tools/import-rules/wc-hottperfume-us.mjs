// Import rules for HottPerfume US (Awin advertiser 87957) — Priority A of «Λείπουν 28-11» (row 46), chat 3, 28 Nov 2026 (lessons L234, L238, L246).
// Feed 117854 (Awin refresh 25 Nov 2026): 1,589 rows: women's perfume (WGW, Beauty & Fragrances) and men's cologne (MGW,
// Grooming & Fragrances), lib/fragrance-us.mjs. Never "Open Box" (not new), a tester, a mini or a sample.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, TESTER } from './lib/wave-a.mjs';
import { placeFragrance } from './lib/fragrance-us.mjs';

export const RULES = rulesOf({ key: 'wc-hottperfume-us', advertiserId: 87957, retailer: 'HottPerfume US', currency: 'USD',
  shop: shopOf('hottperfume.com'), sites: ['wgw', 'mgw'], minPrice: 10, maxPrice: 400, maxPerSubcategory: 400 });

export const displayName = name => noSale(String(name || '').replace(/\*+\s*open box\s*\*+/gi, ' ').replace(/\s*\*+\s*final sale\s*\*+/gi, ' '));

export function classify({ name, feedCategory = '', url = '' }) {
  const raw = String(name || '');
  if (/open box/i.test(`${raw} ${feedCategory}`)) return { reject: 'open box (not new)' };
  const n = displayName(raw);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (TESTER.test(n) || /\bmini\b|\bvial\b|\bsample\b|unboxed|tester/i.test(n)) return { reject: 'tester, mini, vial or sample' };
  const men = /men'?s cologne/i.test(feedCategory) && !/women/i.test(feedCategory);
  const p = placeFragrance(n, men ? "Men's Cologne" : "Women's Perfume", '', url);
  if (p.reject) return p;
  return { ...p, name: p.name || n };
}
