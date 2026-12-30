// &Keep (Awin advertiser 21291, feed 47449, andkeep.com, pounds) on Home Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Feed of 29 Dec 2026: 949 rows of 621 pages, a UK shop of plastic-free home goods: food storage, dish cloths, candles and
// wax melts, baskets, bowls, decorations. Toiletries, seeds, food, paper tape, brooches and bags stay out.
// The sites' default is GB, no delivery line. The card says «And Keep»: a name cannot start with «&» (LEGACY_NAME).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wl-andkeep-uk', advertiserId: 21291, retailer: 'And Keep', currency: 'GBP', shop: shopOf('andkeep.com'),
  minPrice: 5, maxPrice: 300, maxPerSubcategory: 200, joinSameName: true,
  before: [
    ['Kitchen & Dining', 'Food Storage', W(['lunch box(?:es)?', 'lunch bag', 'food (?:box|container|containers)', 'meal prep.*', 'freezer bags', 'snack bags', 'sandwich.*bags'])],
    ['Kitchen & Dining', 'Table Linen', W(['tablemats?', 'placemats?', 'napkins(?:/tea towels)?', 'table ?cloth', 'table runner', 'tea towels?'])],
    ['Cleaning & Laundry', 'Laundry Detergent', W(['laundry.*', 'dryer balls'])],
    ['Cleaning & Laundry', 'Dishwashing', W(['dishwasher.*', 'dish ?cloths?', 'bottle brush'])]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  const c = String(args.feedCategory || '');
  if (!/home|kitchen|candle|wax melt|food (storage|container)|basket|cleaning|decor/i.test(c) || /Seeds|Plants|Garden(ing)?\b(?! >)|Gardening|Personal Care|Food Items/i.test(c.replace(/Home & Garden/i, 'Home'))) return { reject: 'toiletries, seeds, gifts or not a home folder' };
  if (/quiz|plant pot|crackers? kit|deodorant|soap(?! dish)/i.test(args.name || '')) return { reject: 'game, plant pot, craft kit or toiletries' };
  return S.classify(args);
}
