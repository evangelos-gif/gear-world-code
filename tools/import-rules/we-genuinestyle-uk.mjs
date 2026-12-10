// Import rules for Genuine Style (Awin 38444, genuinestyle.com, pounds) on Men's Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 30 Nov 2026: 12,536 rows of designer glasses and sunglasses (Ray-Ban, Oakley, Lacoste ...). Only the men's
// sunglasses: prescription glasses (optical), women's frames (Women's Gear World, L193) and ski helmets stay out. Chat 7:
// UK only until its delivery page is checked (the UK default).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-genuinestyle-uk', advertiserId: 38444, retailer: 'Genuine Style UK', currency: 'GBP',
  shop: shopOf('genuinestyle.com'), sites: ['mgw'], minPrice: 30, maxPrice: 1200, maxPerSubcategory: 2500 });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const f = String(feedCategory || '');
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!/sunglasses/i.test(f)) return { reject: 'prescription glasses or other (optical)' };
  if (!/\bmen'?s\b/i.test(f) || /women/i.test(f)) return { reject: "not men's sunglasses" };
  return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
}
