// Import rules for Vista Expert UK (Adtraction programme 1840836743, vistaexpert.it/en, pounds) on Men's Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 72,416 rows of an Italian optician's designer eyewear for the UK; every name says what it is and for
// whom ("Polo Ralph Lauren PH4183U 5057/3 Man Sunglasses Injected Turtle Transparent Pantos Normal"). Only the men's
// sunglasses (folder "Sunglasses", "Man" in the name): Bags & Accessories > Sunglasses, as Optica Bassol. Women's and unisex
// eyewear waits for Women's Gear World (chat 4, L193); optical frames, reading glasses and lenses have no place on MGW (L56).
// One card per model and colour (its size variants join). The UK default: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-vistaexpert-uk', network: 'adtraction', advertiserId: 1840836743, retailer: 'Vista Expert UK',
  currency: 'GBP', shop: shopOf('vistaexpert.it'), sites: ['mgw'], minPrice: 30, maxPrice: 1500, maxPerSubcategory: 1500, joinSameName: true });

export const displayName = name => noSale(String(name || '')).replace(/\s+Man\s+Sunglasses\b.*$/i, ' Sunglasses').replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const raw = String(name || '');
  const n = displayName(raw);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (String(feedCategory).trim().toLowerCase() !== 'sunglasses') return { reject: 'not sunglasses (optical frames, lenses: no place on MGW)' };
  if (!/\bMan\s+Sunglasses\b/i.test(raw)) return { reject: "not men's (Women's Gear World waits, L193)" };
  return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
}
