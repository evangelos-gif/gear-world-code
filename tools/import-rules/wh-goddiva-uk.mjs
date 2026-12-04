// Import rules for Goddiva (Awin 2894, feeds 59769 and 94129, goddiva.co.uk, pounds) on Women's Gear World (wave H, chat 3,
// 4 Dec 2026, lessons L272; owner's request of the same evening, group B of «Λείπουν 4-12», chat 4 told). Two feeds read on
// 4 Dec 2026 (copies of 2 Dec 2026): 10,691 and 11,597 rows, one row per size, ~2,000 product pages each, mostly the same
// dresses in both: occasion dresses (maxi, midi, mini), tops, jumpsuits, skirts and shoes.
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page (the planner's default key), at the lowest in-stock price, whichever feed has it.
//  - The card name without " by Goddiva" and without the shop name in front. A dress shop: up to 1,600 dresses (not the
//    usual 400 per subcategory), because the dresses are what the shop is.
import { rulesOf, shopOf, noSale, SERVICE, COSTUME, wgwFashion } from './lib/wave-a.mjs';
import { single } from './wh-gini-london-uk.mjs';

export const RULES = rulesOf({ key: 'wh-goddiva-uk', advertiserId: 2894, retailer: 'Goddiva', currency: 'GBP',
  shop: shopOf('goddiva.co.uk'), sites: ['wgw'], minPrice: 8, maxPrice: 400, maxPerSubcategory: 1600, joinSameNameAcrossFeeds: true });

// "... - Blue by Goddiva denim" / "... - Black by Goddiva Accessories": the shop's line name goes too.
export const displayName = name => noSale(String(name || '').replace(/\s+by Goddiva(?:\s+(?:denim|accessories))?\b/i, '').replace(/^Goddiva\s+/i, ''));
export function displayBrand() { return 'Goddiva'; }

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (COSTUME.test(n)) return { reject: 'costume' };
  if (/\bmen'?s\b|\bkids?\b|\bgirls?\b/i.test(n)) return { reject: "not women's" };
  // Phone straps are not jewellery (4 were placed as necklaces on 4 Dec 2026; they leave with the next import).
  if (/phone strap|phone charm|phone chain/i.test(n)) return { reject: 'phone accessory' };
  if (/dresses|maxi|midi|mini|midaxi/i.test(feedCategory) && !/co ?ord|jumpsuit|playsuit|skirt|top\b|trousers/i.test(n))
    return { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Dresses', name: n };
  // The feed's "Shoes" folder also holds corsets and dresses: the place comes from the name, not that folder.
  // "Lace Up" on a corset, top or dress is not a shoe.
  const garment = /corset|dress|\btops?\b|skirt|jumpsuit|playsuit|co ?ord|bodysuit/i.test(n);
  const p = wgwFashion(garment ? n.replace(/lace[- ]?up/gi, '') : n) || single(n);
  if (!p) return { reject: "not women's fashion the site lists" };
  return { site: 'wgw', ...p, name: n };
}
