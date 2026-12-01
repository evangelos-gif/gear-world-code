// Import rules for Bare Kind UK (Awin programme 30533, barekind.co.uk) on Men's Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 605 rows in pounds of bamboo socks with animal prints, one row per size ("Save the Turtles Bamboo
// Socks | UK Adult 7-11"). The adult sizes join into one card in Clothing > Socks; children's sizes stay out. The UK default.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';
import { clean } from './lib/wave3-legacy.mjs';

export const RULES = rulesOf({ key: 'we-barekind-uk', advertiserId: 30533, retailer: 'Bare Kind UK', currency: 'GBP',
  shop: shopOf('barekind.co.uk'), sites: ['mgw'], minPrice: 5, maxPrice: 100, joinSameName: true });

export const displayName = name => noSale(clean(name)).replace(/\s*\|.*$/, '').trim();

export function classify({ name }) {
  const raw = clean(name);
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!/\bsocks?\b/i.test(n)) return { reject: 'not socks' };
  if (!/\|\s*UK Adult\b/i.test(raw)) return { reject: "children's size (Kids' Gear World)" };
  return { site: 'mgw', siteCategory: 'Clothing', subcategory: 'Socks', name: n };
}
