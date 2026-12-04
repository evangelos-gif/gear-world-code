// Import rules for the women's half of Didriksons UK (Awin 127569, feed 115771, didriksons.com/uk, pounds) on Women's Gear
// World (chat 4, 4 Dec 2026, lessons L193, L272). Chat 3's wh-didriksons-uk puts men on MGW and children on KGW and leaves
// "Women > ..." out, because the women's lines are chat 4's (plan block «2/12 ~14:00»). This file takes exactly those.
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - The shop's folder decides ("Women > ...", "Archive Sale > Women"), or "Women's" in the name. One card per style
//    (parent_product_id), at the lowest in-stock price; "Women's" leaves the card name. No sale words (L107).
import { W, clean, noSale, SERVICE, womenPlace } from './lib/womens-1204.mjs';

export const RULES = {
  key: 'ww-didriksons-women-uk',
  advertiserId: 127569,
  retailer: 'Didriksons UK',
  currency: 'GBP',
  shop: /^https:\/\/www\.didriksons\.com\/uk\//i,
  sites: ['wgw'],
  minPrice: 8,
  maxPrice: 600
};

export function displayBrand() { return 'Didriksons'; }

const WOMEN_NAME = W(["women'?s", 'women', 'ladies', "ladies'?"]);

export function classify({ name, feedCategory = '' }) {
  const n = noSale(clean(name));
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const f = String(feedCategory || '').replace(/^archive sale\s*>\s*/i, '').trim();
  const women = /^women\b/i.test(f) || (!/^(men|kids|youths?)\b/i.test(f) && WOMEN_NAME.test(n));
  if (!women) return { reject: 'not women\'s (men and children: wh-didriksons-uk, chat 3)' };
  if (/gear$/i.test(f)) return { reject: 'gear, not clothing' };
  const cardName = n.replace(/\s+(?:Women'?s|Ladies'?)\s+/i, ' ').replace(/\s{2,}/g, ' ').trim();
  const p = womenPlace(cardName, f.replace(/^women\s*>\s*/i, ''));
  return p ? { ...p, name: cardName } : { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Clothing', name: cardName };
}
