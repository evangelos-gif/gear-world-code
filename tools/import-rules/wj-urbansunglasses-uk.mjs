// Urban Sunglasses UK (Awin advertiser 121462, feed 111270, urbansunglasses.co.uk, pounds) on Women's and Men's Gear World
// (wave J2, chat 3, 11 Dec 2026, lessons L288). Feed of 11 Dec 2026 07:22: 879 rows, two folders, «Women's Sunglasses» 760
// and «Men's Sunglasses» 119, designer frames named "<brand> <model> <colour code> Sunglasses" (Ray-Ban, Prada, Celine,
// Gucci, Dior, Miu Miu), about £90 to £450. The folder picks the site. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wj-urbansunglasses-uk', advertiserId: 121462, retailer: 'Urban Sunglasses', currency: 'GBP',
  shop: shopOf('urbansunglasses.co.uk'), sites: ['wgw', 'mgw'], minPrice: 30, maxPrice: 900, maxPerSubcategory: 900 });

export const displayName = name => noSale(String(name || '').replace(/\s+/g, ' ').trim());

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /\b(cases?|cloths?|cleaners?|lens(es)?|straps?|chains?)\b/i.test(n)) return { reject: 'gift card, case, cloth or lens' };
  if (!/sunglasses/i.test(n)) return { reject: 'not sunglasses' };
  const c = String(feedCategory || '');
  if (/women/i.test(c)) return { site: 'wgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
  if (/\bmen/i.test(c)) return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
  return { reject: "neither the women's nor the men's folder" };
}
