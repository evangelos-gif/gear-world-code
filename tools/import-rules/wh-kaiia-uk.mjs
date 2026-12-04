// Import rules for Kaiia the Label (Awin 25820, feed 63217, kaiiathelabel.com, pounds) on Women's Gear World (wave H, chat
// 3, 4 Dec 2026, lessons L272; owner's request of the same evening, group B of «Λείπουν 4-12», chat 4 told). Feed of 8,124
// rows read on 4 Dec 2026 (copy of 30 Nov 2026), one row per size ("UK 4" ... "UK 16"), 1,046 products (parent_product_id).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - Women's loungewear: joggers, leggings, hoodies, tops, knitwear, jackets. Kidswear (Kids' Gear World is another shop's
//    work) and the shop's own gift cards stay out.
//  - One card per product (parent_product_id), at the lowest in-stock size price; the folder helps the place.
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wh-kaiia-uk', advertiserId: 25820, retailer: 'Kaiia the Label', currency: 'GBP',
  shop: shopOf('kaiiathelabel.com'), sites: ['wgw'], minPrice: 5, maxPrice: 300 });

export const displayName = name => noSale(name);
export function displayBrand() { return 'Kaiia'; }

const FOLDER = [
  [/joggers|leggings/i, 'Clothing', 'Leggings'],
  [/trousers/i, 'Clothing', 'Trousers'],
  [/sweatshirts|hoodies/i, 'Clothing', 'Hoodies'],
  [/knitwear/i, 'Clothing', 'Knitwear'],
  [/outerwear|jackets/i, 'Clothing', 'Jackets & Coats'],
  [/shorts/i, 'Clothing', 'Shorts'],
  [/pyjamas/i, 'Clothing', 'Nightwear'],
  [/tops|bralets/i, 'Clothing', 'Tops & Blouses'],
];

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  // "Baby Blue", "Baby Tee" and "Mini Shorts" are women's (colour or cut): only the Kidswear folder and the words
  // kids/children/girls/boys are kids' (4 Dec 2026: 63 women's cards had been left out as kids').
  if (/kidswear/i.test(feedCategory) || /\bkids?\b|\bchildren|\bgirls?\b|\bboys?\b/i.test(n)) return { reject: "kids' (Kids' Gear World)" };
  // "Fluffy Knit Beanie" and "Knit Mittens" are hats and gloves, not knitwear.
  if (/\bbeanies?\b|\bbucket hats?\b|\bhats?\b/i.test(n)) return { site: 'wgw', siteCategory: 'Bags & Accessories', subcategory: 'Hats', name: n };
  if (/\bmittens?\b|\bgloves?\b/i.test(n)) return { site: 'wgw', siteCategory: 'Bags & Accessories', subcategory: 'Gloves', name: n };
  if (/\bmen'?s\b/i.test(n)) return { reject: "men's" };
  const p = wgwFashion(n, feedCategory);
  if (p) return { site: 'wgw', ...p, name: n };
  const f = FOLDER.find(([re]) => re.test(feedCategory));
  if (f) return { site: 'wgw', siteCategory: f[1], subcategory: f[2], name: n };
  return { reject: "not women's fashion the site lists" };
}
