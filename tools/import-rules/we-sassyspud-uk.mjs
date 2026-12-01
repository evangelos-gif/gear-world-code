// Import rules for Sassyspud (Awin 37412, sassyspud.com, pounds) on Men's Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 25 Nov 2026: 10,160 rows (one per size and colour) of embroidered novelty hoodies, T-shirts, sweatshirts and
// beanies, mostly unisex. Women's cuts, children's sizes, bags and drinkware stay out. UK (the UK default).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-sassyspud-uk', advertiserId: 37412, retailer: 'Sassyspud UK', currency: 'GBP',
  shop: shopOf('sassyspud.com'), sites: ['mgw'], minPrice: 10, maxPrice: 120, maxPerSubcategory: 1500, joinSameName: true });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name }) {
  const n = displayName(name);
  const sub = (c, s) => ({ site: 'mgw', siteCategory: c, subcategory: s, name: n });
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(women'?s|womens|ladies|kids?|children'?s|baby|toddler|youth|cropped|crop top)\b/i.test(n)) return { reject: "women's or children's" };
  if (/\bhoodies?\b|\bhoody\b/i.test(n)) return sub('Clothing', 'Hoodies');
  if (/\bsweatshirts?\b|\bsweater\b|\bcrew ?neck\b/i.test(n)) return sub('Clothing', 'Sweatshirts');
  if (/\bt-?shirts?\b|\btees?\b/i.test(n)) return sub('Clothing', 'T-Shirts');
  if (/\b(beanies?|caps?|hats?|bucket hat)\b/i.test(n)) return sub('Bags & Accessories', 'Hats');
  if (/\bsocks?\b/i.test(n)) return sub('Clothing', 'Socks');
  return { reject: 'not clothing for MGW' };
}
