// Import rules for Rollda US (Awin programme 130239, rollda.com, US dollars) on Men's Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 26 Nov 2026: 39 rows of western cowboy boots for men, women and children. Only the men's boots to Shoes > Boots.
// The US only (sites/_shared/wave-e.js).
import { rulesOf, shopOf, noSale } from './lib/wave-a.mjs';
import { clean } from './lib/wave3-legacy.mjs';

export const RULES = rulesOf({ key: 'we-rollda-us', advertiserId: 130239, retailer: 'Rollda US', currency: 'USD',
  shop: shopOf('rollda.com'), sites: ['mgw'], minPrice: 20, maxPrice: 400 });

export const displayName = name => noSale(clean(name)).trim();

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (!/^Men'?s\b/i.test(n)) return { reject: "not men's (Women's and Kids' Gear World)" };
  if (!/\bboots?\b/i.test(n)) return { reject: 'not boots' };
  return { site: 'mgw', siteCategory: 'Shoes', subcategory: 'Boots', name: n };
}
