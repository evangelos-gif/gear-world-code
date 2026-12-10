// Import rules for Pergolux UK (Awin 62435, pergolux.co.uk, pounds) on Garden Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed 91077 of 1 Dec 2026 (Awin refreshed it that morning): 374 rows of aluminium louvred pergolas, retractable screens
// and outdoor heaters; no folders, placed by the name. Its other feed (117829) has only screens and is older: not read.
// Mainland UK (the UK default).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-pergolux-uk', advertiserId: 62435, retailer: 'Pergolux UK', currency: 'GBP',
  shop: shopOf('pergolux.co.uk'), sites: ['ggw'], minPrice: 50, maxPrice: 20000, maxPerSubcategory: 400, joinSameName: true });

export const feedFiles = archive => [join(archive, 'AWIN_62435_91077.csv.gz'), join(archive, 'AWIN_62435_91077.csv')];
export const displayName = name => noSale(String(name || '')).replace(/\s*,\s*,/g, ',').replace(/\s{2,}/g, ' ').trim();

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /\b(installation|fitting service|survey)\b/i.test(n)) return { reject: 'service, not a product' };
  if (/\bheaters?\b/i.test(n)) return { site: 'ggw', siteCategory: 'Garden Furniture & Outdoor Living', subcategory: 'Fire pits & heaters', name: n };
  if (/\b(pergolas?|gazebos?|louvred?|awnings?|canopy|canopies|screens?|blinds?|shade)\b/i.test(n)) return { site: 'ggw', siteCategory: 'Garden Furniture & Outdoor Living', subcategory: 'Parasols, gazebos & shade', name: n };
  return { reject: 'not a pergola, screen or heater' };
}
