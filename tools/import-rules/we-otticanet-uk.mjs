// Import rules for Otticanet UK (Adtraction programme 2085248127, otticanet.it/en-gb, pounds) on Men's Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 24,722 rows of an Italian optician's designer eyewear for the UK ("Polo Ralph Lauren Ph 4212
// Sunglasses Men Green Rectangle Green 55mm"), folders sunglasses, eyeglasses and goggles. Only the men's sunglasses
// ("Sunglasses Men" in the name): Bags & Accessories > Sunglasses. Women's and unisex wait for Women's Gear World (chat 4,
// L193); eyeglasses have no place on MGW (L56). The lens size joins into one card. The UK default: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-otticanet-uk', network: 'adtraction', advertiserId: 2085248127, retailer: 'Otticanet UK',
  currency: 'GBP', shop: shopOf('otticanet.it'), sites: ['mgw'], minPrice: 30, maxPrice: 1500, maxPerSubcategory: 1500, joinSameName: true });

export const displayName = name => noSale(String(name || '')).replace(/\s+\d{2,3}\s?mm$/i, '').replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (String(feedCategory).trim().toLowerCase() !== 'sunglasses') return { reject: 'not sunglasses (eyeglasses, goggles: no place on MGW)' };
  if (!/\bSunglasses\s+Men\b/i.test(n)) return { reject: "not men's (Women's Gear World waits, L193)" };
  return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
}
