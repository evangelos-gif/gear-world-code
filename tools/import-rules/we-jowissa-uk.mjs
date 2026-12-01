// Import rules for Jowissa UK (Awin programme 59933, jowissa.com, pounds) on Men's Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Awin gives 4 feeds of the same Swiss watches (USD, GBP, CAD, EUR): only the pounds feed 117074 is read (one feed per
// shop and country). Feed of 17 Nov 2026 (Awin refresh 29 Nov): 818 rows; only its men's watches ("... Swiss Men's Watch
// ...") to Watches > Men's Watches; ladies' watches, straps and jewellery stay out. The UK default.
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';
import { clean } from './lib/wave3-legacy.mjs';

export const RULES = rulesOf({ key: 'we-jowissa-uk', advertiserId: 59933, retailer: 'Jowissa UK', currency: 'GBP',
  shop: shopOf('jowissa.com'), sites: ['mgw'], minPrice: 50, maxPrice: 3000 });
export const feedFiles = archive => [join(archive, 'AWIN_59933_117074.csv.gz'), join(archive, 'AWIN_59933_117074.csv')];

export const displayName = name => noSale(clean(name)).trim();

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!/\bMen'?s\s+Watch\b/i.test(n)) return { reject: "not a men's watch (ladies' watches wait for Women's Gear World, L193)" };
  return { site: 'mgw', siteCategory: 'Watches', subcategory: "Men's Watches", name: n };
}
