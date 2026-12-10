// Import rules for Papersmiths (Awin 116341, papersmiths.co.uk, pounds) on Home Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feeds of 1 Dec 2026: three copies of the same 844 products; only 103775 has the shop's folders. Pens, inks, notebooks
// and desk items go to Home Office > Stationery; books, cards, gifts, bags and toys stay out (chat 7: only office items,
// never books). UK (the UK default).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-papersmiths-uk', advertiserId: 116341, retailer: 'Papersmiths UK', currency: 'GBP',
  shop: shopOf('papersmiths.co.uk'), sites: ['hgw'], minPrice: 3, maxPrice: 200, maxPerSubcategory: 600 });

export const feedFiles = archive => [join(archive, 'AWIN_116341_103775.csv.gz'), join(archive, 'AWIN_116341_103775.csv')];
export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const f = String(feedCategory || '');
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!/^(Office Supplies|Arts & Crafts|Art)\b/i.test(f)) return { reject: 'books, cards, gifts or other (only office items)' };
  if (/\b(books?|magazines?|cards?|wrapping|gift wrap|calendars?|diary|diaries|planners? \d{4})\b/i.test(n)) return { reject: 'book, card or dated item' };
  return { site: 'hgw', siteCategory: 'Home Office', subcategory: 'Stationery', name: n };
}
