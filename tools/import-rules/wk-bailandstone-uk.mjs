// Bail & Stone (Awin advertiser 131964, feed 119495, bailandstone.com, pounds) on Women's Gear World (wave K1, chat 3,
// 15 Dec 2026, lessons L288). Feed of 10 Dec 2026: 3,574 rows in one folder «Jewellery / Women's»: gold, diamond and
// gemstone rings, earrings, necklaces and bracelets ("Diamond Stud Earrings in 18ct White Gold"), about £200 to £10,000.
// The kind comes from the name (wgwFashion's jewellery words); the rest stays out. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wk-bailandstone-uk', advertiserId: 131964, retailer: 'Bail and Stone', currency: 'GBP',
  shop: shopOf('bailandstone.com'), sites: ['wgw'], minPrice: 30, maxPrice: 15000, maxPerSubcategory: 1500 });

export const displayName = name => noSale(String(name || '').replace(/\s+/g, ' ').trim());

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const p = wgwFashion(n, '');
  if (!p || p.siteCategory !== "Women's Jewellery") return { reject: 'not a ring, earring, necklace or bracelet' };
  return { site: 'wgw', ...p, name: n };
}
