// Emma UK (Awin advertiser 19790, feed 65299, emma-sleep.co.uk, pounds) on Home Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Feed of 29 Dec 2026: 197 rows: mattresses, beds, pillows, duvets and bed linen, one row per size. Refurbished mattresses
// stay out (used goods). The second feed (118132) has the same products and is not read. A UK shop: no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wl-emma-uk', advertiserId: 19790, retailer: 'Emma UK', currency: 'GBP', shop: shopOf('emma-sleep.co.uk'),
  minPrice: 15, maxPrice: 3000, maxPerSubcategory: 300, joinSameName: true,
  before: [
    ['Bedding & Bath', 'Bed Linen', W(['fitted sheets?', 'pillowcases?', 'flat sheets?'])],
    ['Bedding & Bath', 'Mattress Protector', W(['mattress protectors?'])],
    ['Bedding & Bath', 'Duvet Cover', W(['duvet covers?'])],
    ['Bedding & Bath', 'Pillow', W(['pillows?'])],
    ['Bedding & Bath', 'Duvet', W(['duvets?'])],
    ['Furniture', 'Mattress', W(['mattress(?:es)?', 'topper'])],
    ['Furniture', 'Bed', W(['beds?', 'bed frame'])]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function feedFiles(archive) { return [`${archive}/AWIN_19790_65299.csv.gz`]; }
export function classify(args) {
  if (/refurbished/i.test(args.name || '')) return { reject: 'refurbished (used goods)' };
  return S.classify(args);
}
