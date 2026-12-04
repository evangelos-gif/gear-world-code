// Import rules for Goddiva (Awin 2894, feeds 59769 and 94129, goddiva.co.uk, pounds) on Women's Gear World (chat 4,
// 4 Dec 2026, lessons L193, L272). Feed sample of 4 Dec 2026 (Awin refresh 3 Dec): 22,288 rows = one row per size,
// two feeds of the same shop (folders "Dresses", "Clothing", "Shoes", "Skirt", "Accessories" in one, "Women > Dresses >
// Maxi" and the like in the other). Brands Goddiva, Goddiva Plus, Cosmochic, Goddiva denim, Goddiva Accessories, Danaya.
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page (one page per colour), at its cheapest size in stock; both feeds join on the page.
//  - in_stock is 1 on every row; the shop's stock_status says "out_of_stock" on 4,688: those sizes count as out of stock.
//  - Phone straps ("Mobile Accessories") are not fashion the site lists. At most 400 cards a subcategory (19,701 rows
//    are dresses).
import { SERVICE, womenPlace, pagePath, withoutBrand } from './lib/womens-1204.mjs';
import { rulesOf, shopOf } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'ww-goddiva-uk', advertiserId: 2894, retailer: 'Goddiva', currency: 'GBP',
  shop: shopOf('goddiva.co.uk'), sites: ['wgw'], minPrice: 5, maxPrice: 300, maxPerSubcategory: 400 });

export function field(c, column) {
  if (c === 'stock_quantity' && /^out[ _-]?of[ _-]?stock$/i.test(column('stock_status'))) return '0';
  return column(c);
}

export const productKey = get => pagePath(get);

export function displayBrand(brand) {
  return /plus/i.test(String(brand || '')) ? 'Goddiva Plus' : /goddiva/i.test(String(brand || '')) ? 'Goddiva' : String(brand || '').trim();
}

export const displayName = name => withoutBrand(name, ['Goddiva Plus', 'Goddiva Accessories', 'Goddiva denim', 'Goddiva']);

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/mobile|phone/i.test(`${n} | ${feedCategory}`)) return { reject: 'phone strap, not fashion the site lists' };
  const p = womenPlace(n, feedCategory);
  if (!p) return { reject: `not placed (folder "${feedCategory || 'none'}")` };
  return { ...p, name: n };
}
