// Vooglam (Awin advertiser 90179, feed 110035, vooglam.com, US dollars) on Women's Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Out since 30 Nov 2026 because Awin had not refreshed its feed (L238); refreshed on 22 Dec 2026: 878 rows, 869 in stock:
// eyeglass frames and sunglasses («Lennon - Round Tortoise Eyeglasses»). Rows whose stock_status says out of stock, cases and
// chains stay out. The US only (dollars; sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-vooglam-us', advertiserId: 90179, retailer: 'Vooglam US', currency: 'USD',
  shop: shopOf('vooglam.com'), sites: ['wgw'], minPrice: 10, maxPrice: 300, maxPerSubcategory: 1000 });
export const displayName = name => noSale(clean(name)).trim();
export const rowInfo = get => ({ stock: get('stock_status') });
export function classify({ name, info = null }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/out of stock/i.test((info && info.stock) || '')) return { reject: 'sold out (stock_status)' };
  if (/case|cloth|chain|\bmen'?s\b|\bkids?\b/i.test(n)) return { reject: 'accessory, or a men\'s or children\'s frame' };
  const c = subcategory => ({ site: 'wgw', siteCategory: 'Bags & Accessories', subcategory, name: n });
  if (/sunglasses/i.test(n)) return c('Sunglasses');
  if (/glasses/i.test(n)) return c('Eyeglasses');
  return { reject: 'not glasses' };
}
