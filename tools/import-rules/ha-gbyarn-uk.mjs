// The Great British Yarn Company (Awin 114768, feed 101172, thegreatbritishyarncompany.com, pounds) on Home Gear World
// (wave H part 4, chat 3, Sat 5 Dec 2026, lessons L272). New feed of 5 Dec 2026: 2,085 rows (one per colour), 127 product
// pages of knitting and crochet yarn (Stylecraft, King Cole, Paintbox ...) and needles: one card per product page at its
// lowest colour price, in Home Decor > Craft & Sewing. A UK shop: no delivery line, no ALL UPDATES.
import { shopOf, noSale } from './lib/wave-a.mjs';

export const RULES = { key: 'ha-gbyarn-uk', advertiserId: 114768, retailer: 'The Great British Yarn Company', currency: 'GBP',
  shop: shopOf('thegreatbritishyarncompany.com'), sites: ['hgw'], minPrice: 1, maxPrice: 300 };
export const displayName = name => noSale(String(name || '').replace(/\s+\(\d{3,5}\)\s*$/, '').replace(/\s+(?:White|Black|Cream|Grey|Navy|Red|Blue|Green|Pink|Yellow|Aster|Lipstick|Sherbet|\w+)\s*$/i, m => m)).trim();
export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/gift ?card|voucher/i.test(n)) return { reject: 'gift card' };
  return { site: 'hgw', siteCategory: 'Home Decor', subcategory: 'Craft & Sewing', name: n };
}
