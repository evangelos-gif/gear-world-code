// Import rules for Bennimarceau (Awin 128713, bennimarceau.com, pounds) on Men's Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 30 Nov 2026: 14,517 rows (one per size) of trainers (Nike, Adidas, New Balance, HOKA, Converse ...), boots,
// sandals, slippers and some streetwear; placed by the shop's folder. Women's lines stay out (Women's Gear World, L193).
// Only UK delivery (the UK default).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-bennimarceau-uk', advertiserId: 128713, retailer: 'Bennimarceau UK', currency: 'GBP',
  shop: shopOf('bennimarceau.com'), sites: ['mgw'], minPrice: 20, maxPrice: 2000, maxPerSubcategory: 5000, joinSameName: true });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

const PLACE = { trainers: ['Shoes', 'Trainers'], boots: ['Shoes', 'Boots'], sandals: ['Shoes', 'Sandals'], slippers: ['Shoes', 'Slippers'],
  shoes: ['Shoes', 'Shoes'], jacket: ['Clothing', 'Jackets'], 't-shirt': ['Clothing', 'T-Shirts'], hoodie: ['Clothing', 'Hoodies'],
  sweatshirt: ['Clothing', 'Sweatshirts'], pants: ['Clothing', 'Trousers'] };
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(wmns|women'?s|womens|ladies|girls?|kids?|junior|toddler|infants?|baby|\(gs\)|\(ps\)|\(td\))\b/i.test(n)) return { reject: "women's or children's line" };
  const p = PLACE[String(feedCategory || '').trim().toLowerCase()];
  if (!p) return { reject: 'folder not for MGW' };
  return { site: 'mgw', siteCategory: p[0], subcategory: p[1], name: n };
}
