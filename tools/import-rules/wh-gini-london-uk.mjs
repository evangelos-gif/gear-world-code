// Import rules for Gini London (Awin 115405, feed 101760, ginilondon.com, pounds) on Women's Gear World (wave H, chat 3,
// 4 Dec 2026, lessons L272; asked by the owner the same evening so that the women's shops of «Λείπουν 4-12» group B with a
// fresh feed go in at once; chat 4 told). Feed of 1,754 rows read on 4 Dec 2026 (copy of 2 Dec 2026), one row per size,
// 577 product pages, every row in the feed folder "Women's Dresses & Skirts" whatever it is (trousers, tops, coats ...).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page (the planner's default key), at the lowest in-stock price; the place comes from the name.
import { rulesOf, shopOf, noSale, SERVICE, COSTUME, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wh-gini-london-uk', advertiserId: 115405, retailer: 'Gini London', currency: 'GBP',
  shop: shopOf('ginilondon.com'), sites: ['wgw'], minPrice: 8, maxPrice: 400 });

export const displayName = name => noSale(String(name || '').replace(/\s+-\s+(?:UK\s*)?\d{1,2}$/i, ''));

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (COSTUME.test(n)) return { reject: 'costume' };
  if (/\bmen'?s\b|\bkids?\b|\bgirls?\b/i.test(n)) return { reject: "not women's" };
  const p = wgwFashion(n);
  if (!p) return { reject: "not women's fashion the site lists" };
  return { site: 'wgw', ...p, name: n };
}
