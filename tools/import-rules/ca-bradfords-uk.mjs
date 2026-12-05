// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Bradfords (Adtraction 2040572774, bradfords.co.uk, pounds), a builders' merchant, on Construction and Garden Gear World.
// Feed of 5 Dec 2026: 28,005 rows in 522 folders, 11,948 in stock (garden sheds, log cabins and the KitchenKit units are all
// "0", made to order, and stay out with the planner's stock rule). Safety footwear comes one row per size ("... - Size 7"):
// one card per name without the size, at its lowest price. The place: lib/builders-merchant.mjs.
import { noSale } from './lib/wave-a.mjs';
import { builderPlace } from './lib/builders-merchant.mjs';

export const RULES = { key: 'ca-bradfords-uk', network: 'adtraction', advertiserId: 2040572774, retailer: 'Bradfords', currency: 'GBP',
  shop: /^https:\/\/(www\.)?bradfords\.co\.uk\//i, sites: ['cgw', 'ggw'], minPrice: 3, maxPrice: 15000, maxPerSubcategory: 3000 };

const SIZE = /\s+-\s+(?:UK\s*)?Size\s+[\w.\/ ]+$/i;
export const displayName = name => noSale(String(name || '').replace(SIZE, '').trim());
export function displayBrand(brand) { return String(brand || '').replace(/\s+Safety$/i, '').trim(); }
// One card per name without the size (each size of a boot has its own page in this feed).
export function productKey(get) { return displayName(get('product_name')).toLowerCase(); }

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  const p = builderPlace(n, feedCategory);
  if (p.reject) return p;
  return { ...p, name: n };
}
