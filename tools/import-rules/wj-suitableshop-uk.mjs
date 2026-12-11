// Suitableshop UK (Awin advertiser 22961, feed 53639, suitableshop.co.uk, pounds) on Men's Gear World (wave J2, chat 3,
// 11 Dec 2026, lessons L288). Feed of 11 Dec 2026 07:24: 17,294 rows, one per size ("... Navy Blue size 48"), 5,287
// products, all in stock: a Dutch men's outfitter's UK shop (OLYMP, Profuomo, Gant, Fred Perry, Desoto, Meyer). Folders:
// Shirts 4,321, Jumpers & Sweaters 2,903, Trousers 2,004, T-shirts 1,651, Polo Shirts 1,462, Jeans 961, Coats 718,
// Cardigans 683, Socks, Boxers, Jackets & Blazers, Men's Shoes, Belts, Suits, Tuxedos, Neckties, Scarves, Caps, Gloves,
// Cufflinks, Pocket Squares.
//  - The card name drops the size ("size 48", "size XXL"); its sizes are the options of one card.
//  - The men's word lists place what they know (mgwFashion with the folder); the shop's own folder places the rest.
//  - Shoe care, handkerchiefs and the one "Accessories" row stay out. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wj-suitableshop-uk', advertiserId: 22961, retailer: 'Suitableshop', currency: 'GBP',
  shop: shopOf('suitableshop.co.uk'), sites: ['mgw'], minPrice: 8, maxPrice: 1500, maxPerSubcategory: 600, joinSameName: true });

export const displayName = name => noSale(String(name || '').replace(/\s+size\s+\S+(?:\s+\S+)?$/i, '').replace(/\s+/g, ' ').trim());

const FOLDER = [
  [/^shirts$/i, 'Clothing', 'Shirts'],
  [/^(jumpers & sweaters|cardigans)$/i, 'Clothing', 'Knitwear'],
  [/^trousers$/i, 'Clothing', 'Trousers'],
  [/^jeans$/i, 'Clothing', 'Jeans'],
  [/^t-shirts$/i, 'Clothing', 'T-Shirts'],
  [/^polo shirts$/i, 'Clothing', 'Shirts'],
  [/^(coats|jackets & blazers)$/i, 'Clothing', 'Jackets'],
  [/^(suits|tuxedos|tuxedos & accessories|morning suit|wedding attire & suits|waistcoats)$/i, 'Clothing', 'Suits'],
  [/^socks$/i, 'Clothing', 'Socks'],
  [/^boxers$/i, 'Clothing', 'Underwear'],
  [/^swimshorts$/i, 'Clothing', 'Shorts'],
  [/^men's pajama's$/i, 'Clothing', 'Nightwear'],
  [/^men's shoes$/i, 'Shoes', 'Shoes'],
  [/^(neckties|bow ties & cummerbunds|pocket squares)$/i, 'Bags & Accessories', 'Ties'],
  [/^belts$/i, 'Bags & Accessories', 'Belts'],
  [/^braces$/i, 'Bags & Accessories', 'Belts'],
  [/^scarves$/i, 'Bags & Accessories', 'Scarves'],
  [/^(caps & hats|winterhats & beanies)$/i, 'Bags & Accessories', 'Hats'],
  [/^gloves$/i, 'Bags & Accessories', 'Gloves'],
  [/^bags$/i, 'Bags & Accessories', 'Bags'],
  [/^cufflinks$/i, "Men's Jewellery", 'Cufflinks']
];
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const c = (String(feedCategory || '').split(/\s*[>|]\s*/).filter(Boolean).pop() || '').trim();
  if (/^(shoe care & repair|handkerchiefs|accessories)$/i.test(c)) return { reject: 'shoe care, handkerchief or loose accessory' };
  const p = mgwFashion(n, c);
  if (p) return { site: 'mgw', ...p, name: n };
  for (const [re, cat, sub] of FOLDER) if (re.test(c)) return { site: 'mgw', siteCategory: cat, subcategory: sub, name: n };
  return { reject: "not men's fashion the site lists" };
}
