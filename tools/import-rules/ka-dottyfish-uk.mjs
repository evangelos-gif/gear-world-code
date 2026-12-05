// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Dotty Fish (Adtraction 1525876021, dottyfish.com, pounds) on Kids' Gear World. Feed of 5 Dec 2026: 710 rows (one per
// size), 178 product pages: soft leather baby and toddler shoes, sandals and swim shoes, bibs, and gift sets for new
// babies and Christmas. One card per product page at its lowest size price.
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = { key: 'ka-dottyfish-uk', network: 'adtraction', advertiserId: 1525876021, retailer: 'Dotty Fish', currency: 'GBP',
  shop: /^https:\/\/(www\.)?dottyfish\.com\//i, sites: ['kgw'], minPrice: 5, maxPrice: 200 };
export function displayBrand() { return 'Dotty Fish'; }
export const displayName = name => noSale(clean(name));
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const k = (cat, sub) => ({ site: 'kgw', siteCategory: cat, subcategory: sub, name: n });
  if (W(['shoes?', 'sandals?', 'boots?', 'trainers?', 'slippers?', 'pre-?walkers?', 'swim shoes?', 'moccasins?']).test(n) || /shoes|sandals/i.test(feedCategory)) return k('Shoes', /boots?/i.test(n) ? 'Winter Boots' : 'Shoes');
  if (W(['bibs?', 'bandana bibs?']).test(n) || /bibs/i.test(feedCategory)) return k('Accessories', 'Accessories');
  if (W(['gift sets?', 'gift box(?:es)?', 'sets?']).test(n) || /gift/i.test(feedCategory)) return k('Accessories', 'Accessories');
  if (W(['hats?', 'socks?', 'bags?', 'blankets?', 'mittens?']).test(n)) return k('Accessories', 'Accessories');
  return { reject: "not a kids' product the site lists" };
}
