// Estella Bartlett (Rakuten Advertising MID 45162, estellabartlett.com, pounds) on Women's Gear World (wave L1, chat 3, 29 Dec
// 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»). Catalogue of 6 Dec
// 2026: 973 rows, one per design, all in stock: plated jewellery with Google folders, pouches, purses, jewellery boxes, sunglasses. «Men's» pieces
// (the shop's Bartlett London brand), candles and gift wrap stay out. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-estella-uk', network: 'rakuten', advertiserId: 45162, retailer: 'Estella Bartlett', currency: 'GBP',
  shop: shopOf('estellabartlett.com'), sites: ['wgw'], minPrice: 8, maxPrice: 300, maxPerSubcategory: 500 });
export const displayName = name => noSale(clean(name)).trim();
const J = "Women's Jewellery", B = 'Bags & Accessories';
const PLACE = [[/> Necklaces/i, J, 'Necklaces'], [/> Bracelets/i, J, 'Bracelets'], [/> Earrings/i, J, 'Earrings'], [/> Rings/i, J, 'Rings'],
  [/> Charms|Jewelry Sets/i, J, 'Jewellery'], [/Wallets/i, B, 'Wallets & Purses'], [/Bags/i, B, 'Bags'], [/Sunglasses/i, B, 'Sunglasses']];
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/\bmen'?s\b|gift (?:card|wrap|bag)/i.test(n)) return { reject: 'men\'s piece or gift wrap' };
  for (const [re, siteCategory, subcategory] of PLACE) if (re.test(feedCategory)) return { site: 'wgw', siteCategory, subcategory, name: n };
  return { reject: 'not jewellery, a purse or sunglasses' };
}
