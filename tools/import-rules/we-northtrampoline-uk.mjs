// Import rules for North Trampoline UK (Adtraction programme 2069610433, uk.northtrampoline.com) on Kids' Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 34 rows in pounds of garden and in-ground trampolines with safety nets, and their covers and LED
// lights. Trampolines to Sports & Outdoors > Trampolines; weed membranes, covers and lights stay out. The UK default.
import { rulesOf, shopOf, noSale } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-northtrampoline-uk', network: 'adtraction', advertiserId: 2069610433, retailer: 'North Trampoline UK',
  currency: 'GBP', shop: shopOf('uk.northtrampoline.com', 'northtrampoline.com'), sites: ['kgw'], minPrice: 100, maxPrice: 4000 });

export const displayName = name => noSale(String(name || '')).replace(/\s*\/\s*Trampoline$/i, '').trim();

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (!/trampoline/i.test(n) || /membrane|cover|lights?\b/i.test(n)) return { reject: 'an accessory, not a trampoline' };
  return { site: 'kgw', siteCategory: 'Sports & Outdoors', subcategory: 'Trampolines', name: n };
}
