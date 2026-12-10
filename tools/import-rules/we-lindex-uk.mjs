// Import rules for Lindex UK (Adtraction programme 1672916221, lindex.com/uk, pounds) on Kids' Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 14,072 rows, all in stock: lingerie, women's and children's clothing. Only its children's and baby
// folders ("Kids Wear - ...", "Baby Wear - ..."): pyjamas to Clothing > Nightwear & Loungewear, socks to Socks, the rest to
// Clothing. Women's clothing and lingerie wait for Women's Gear World (chat 4, L193). Names are short ("Quilted jacket"), so
// rows with the same name stay separate products. The UK default: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-lindex-uk', network: 'adtraction', advertiserId: 1672916221, retailer: 'Lindex UK', currency: 'GBP',
  shop: shopOf('lindex.com'), sites: ['kgw'], minPrice: 3, maxPrice: 150, maxPerSubcategory: 2500 });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const f = String(feedCategory || '');
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!/^(Kids|Baby) Wear\b/i.test(f)) return { reject: "not children's (women's and lingerie: Women's Gear World waits, L193)" };
  if (/Night Wear/i.test(f)) return { site: 'kgw', siteCategory: 'Clothing', subcategory: 'Nightwear & Loungewear', name: n };
  if (/Stockings - Sock/i.test(f)) return { site: 'kgw', siteCategory: 'Clothing', subcategory: 'Socks', name: n };
  return { site: 'kgw', siteCategory: 'Clothing', subcategory: 'Clothing', name: n };
}
