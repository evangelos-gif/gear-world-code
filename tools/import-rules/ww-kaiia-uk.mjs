// Import rules for Kaiia (Awin 25820, feed 63217, kaiiathelabel.com, pounds) on Women's Gear World (chat 4, 4 Dec 2026,
// lessons L193, L272). Feed sample of 4 Dec 2026: 8,124 rows = one row per size (?variant=), 1,856 of them out of stock.
// Shop folders: Joggers & Leggings 2,889, Sweatshirts & Hoodies 2,189, Tops & Bralets 1,630, Trousers 436, Shorts 310,
// Knitwear 258, Outerwear & Jackets 198, Kidswear 86, Accessories 71 (socks), Pyjamas 40, Skirts 16, none 1 (a paper bag).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page, at its cheapest size in stock. Kidswear and "Kids" names are children's: not WGW.
//  - The Awin folder (category_name) is often wrong ("Women's Jewellery" for tops): never used, the shop's folder is.
import { SERVICE, womenPlace, pagePath, withoutBrand } from './lib/womens-1204.mjs';
import { rulesOf, shopOf } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'ww-kaiia-uk', advertiserId: 25820, retailer: 'Kaiia', currency: 'GBP',
  shop: shopOf('kaiiathelabel.com'), sites: ['wgw'], minPrice: 5, maxPrice: 200, maxPerSubcategory: 400 });

export const productKey = get => pagePath(get);

export function displayBrand() { return 'Kaiia'; }

export const displayName = name => withoutBrand(name, ['Kaiia']);

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const f = String(feedCategory || '').trim();
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (!f) return { reject: 'no shop folder (packaging, not a product)' };
  if (/kids/i.test(f) || /\b(kids?|baby grow|toddler)\b/i.test(n)) return { reject: "children's, not WGW" };
  const p = womenPlace(n, f);
  if (!p) return { reject: `not placed (folder "${f}")` };
  return { ...p, name: n };
}
