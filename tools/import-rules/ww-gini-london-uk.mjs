// Import rules for Gini London (Awin 115405, feed 101760, ginilondon.com, pounds) on Women's Gear World (chat 4,
// 4 Dec 2026, lessons L193, L272). Feed sample of 4 Dec 2026: 1,754 rows = one row per size (?variant=), every row in
// the Awin folder "Women's Dresses & Skirts" whatever it is (trousers, corset tops, joggers, shirts), so the name decides.
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page, at its cheapest size. A name without a garment word is left out (listed in the report).
import { SERVICE, womenPlace, pagePath, withoutBrand } from './lib/womens-1204.mjs';
import { rulesOf, shopOf } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'ww-gini-london-uk', advertiserId: 115405, retailer: 'Gini London', currency: 'GBP',
  shop: shopOf('ginilondon.com'), sites: ['wgw'], minPrice: 5, maxPrice: 250, maxPerSubcategory: 400 });

export const productKey = get => pagePath(get);

export function displayBrand() { return 'Gini London'; }

export const displayName = name => withoutBrand(name, ['Gini London']);

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  // The folder is the same for everything, so only the name places a card.
  const p = womenPlace(n, '');
  if (!p) return { reject: 'no garment word in the name' };
  return { ...p, name: n };
}
