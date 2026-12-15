// bruno banani (Awin advertiser 23321, «bruno banani DE», feed 91982, brunobanani.com, euros) on Women's and Men's Gear
// World (wave K1, chat 3, 15 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for Germany, Austria, the Netherlands,
// Belgium, Ireland, the UK and the US). Feed of 12 Dec 2026: 5,054 rows, all in stock: the German underwear and
// swimwear brand's own shop. Short model names ("Light Padded Bra Berenice", "Short Infinity", "Hipster Lacy"), German
// folders «Damen|Herren > kind > sub-kind» («Damen > Unterwäsche > BHs», «Herren > Bademode > Badeshorts»).
//  - «Damen» -> WGW, «Herren» -> MGW. Underwear -> Clothing / Underwear; swimwear -> WGW Clothing / Clothing, MGW
//    Clothing / Shorts; lounge and nightwear -> Nightwear; the shop's own lists («Basics», «Bestseller», «SALE», «Curvy
//    Line») by the sub-kind's word, else underwear (it sells nothing else).
//  - Germany only, German feed (sites/_shared/wave-k.js).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wk-brunobanani-de', advertiserId: 23321, retailer: 'bruno banani DE', currency: 'EUR',
  shop: shopOf('brunobanani.com', 'bruno-banani.com'), sites: ['wgw', 'mgw'], minPrice: 5, maxPrice: 400, maxPerSubcategory: 3000, joinSameName: true });

export const displayName = name => noSale(String(name || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim());

const SWIM = /bademode|bikini|badeanz|badeshort|badehose|tankini/i;
const NIGHT = /nachtw|lounge|pyjama|schlaf/i;

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /gutschein/i.test(n)) return { reject: 'gift card or voucher' };
  const p = String(feedCategory || '').split('>').map(s => s.trim()).filter(Boolean);
  const who = p[0] || '';
  const path = p.slice(1).join(' > ');
  if (/accessoires|socken|masken?/i.test(path) && !/unterw/i.test(path)) return { reject: 'accessory, socks or mask' };
  const women = /^damen/i.test(who);
  const men = /^herren/i.test(who);
  if (!women && !men) return { reject: 'not under «Damen» or «Herren»' };
  const site = women ? 'wgw' : 'mgw';
  if (SWIM.test(path)) return { site, siteCategory: 'Clothing', subcategory: women ? 'Clothing' : 'Shorts', name: n };
  if (NIGHT.test(path)) return { site, siteCategory: 'Clothing', subcategory: 'Nightwear', name: n };
  return { site, siteCategory: 'Clothing', subcategory: 'Underwear', name: n };
}
