// Import rules for Weird Fish UK (Awin programme 6069, weirdfish.co.uk) on Men's Gear World.
// «Αχρησιμοποίητα 29-11» third group (the approvals of 29-30 Nov 2026, approvals rows 1585-1596, chat 7 at 30 Nov ~12:30: «ΟΛΑ τα νέα εγκεκριμένα»), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 30 Nov 2026: 6,573 rows in pounds of casual clothing for men and women, one row per size ("... Size L"). Only the
// men's clothing (its folders start with "men"); the women's stays out (Women's Gear World waits for chat 4, L193). The
// sizes of one item become one card. The UK default: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wd-weirdfish-uk', advertiserId: 6069, retailer: 'Weird Fish UK', currency: 'GBP',
  shop: shopOf('weirdfish.co.uk'), sites: ['mgw'], minPrice: 8, maxPrice: 300, maxPerSubcategory: 600, joinSameName: true });

// The men's and women's marks are in the feed's product_type ("men  men  all-mens  men  tshirts ..."), not in its folder:
// the planner reads product_type as the folder.
export const field = (c, column) => ((c === 'merchant_category' || c === 'category_name') ? (column('product_type') || column(c)) : column(c));

export const displayName = name => noSale(name).replace(/\s+Size\s+\S+(?:\s+\S+)?$/i, '').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const f = String(feedCategory).toLowerCase().split(/\s+/);
  if (!f.includes('all-mens') || f.includes('all-womens') || f.includes('womens')) return { reject: "not men's (Women's Gear World waits, L193)" };
  let p = mgwFashion(n, feedCategory);
  // The shop's folder "loungewear" made fleeces and zip tops «Nightwear» (lessons L256): only a name that says so is nightwear.
  if (p && p.subcategory === 'Nightwear' && !/pyjamas?|pajamas?|lounge pants?|robes?|dressing gown|nightwear|sleepwear|loungewear/i.test(n)) p = mgwFashion(n, '') || (/fleece|zip/i.test(n) ? { siteCategory: 'Clothing', subcategory: 'Sweatshirts' } : p);
  // Men's fleeces ("Newark 1/4 Zip Grid Fleece") have no word of the lists: they are sweatshirts (L257).
  if (!p && /\bfleece\b/i.test(n) && !/blanket|throw|dog/i.test(n)) p = { siteCategory: 'Clothing', subcategory: 'Sweatshirts' };
  if (!p) return { reject: "not men's clothing the site lists" };
  return { site: 'mgw', ...p, name: n };
}
