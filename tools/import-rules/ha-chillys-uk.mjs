// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Chilly's Bottles (Adtraction 2039338391, chillys.com, pounds) on Home Gear World. Feed of 5 Dec 2026: 252 rows, 184
// product pages: reusable water bottles (Original, Series 2 and 3, Flip), coffee cups, food pots and bundles. Lids, straws
// and other spare parts stay out.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'ha-chillys-uk', network: 'adtraction', advertiserId: 2039338391, retailer: 'Chillys Bottles', currency: 'GBP',
  shop: shopOf('chillys.com'), minPrice: 8, maxPrice: 200,
  before: [
    ['Kitchen & Dining', 'Food Storage', W(['food pots?', 'lunch box(?:es)?', 'bento', 'food jars?'])],
    ['Kitchen & Dining', 'Drinkware', W(['bottles?', 'cups?', 'mugs?', 'tumblers?', 'flasks?', 'bundles?', 'sets?'])],
  ],
});
export const RULES = S.RULES;
export const displayName = name => S.displayName(String(name || '').replace(/\s*\|\s*\d+\s*ml\s*$/i, ''));
export function displayBrand() { return "Chilly's"; }
// The shop name has no apostrophe (legacy-import.ps1 hands it to wrangler, L63): "Chillys Bottles", the Adtraction name.
export function classify(args) {
  if (/\b(lids?|straws?|caps?|spare|replacement|sleeves?|carry straps?|gift card)\b/i.test(String(args.name || '')) && !/bottle|cup|pot/i.test(String(args.name || '').replace(/lids?|caps?/gi, ''))) return { reject: 'a spare part or gift card, not a bottle' };
  const c = S.classify(args);
  // "Series 2 Switch", "Big Mouth", "Flip Duo": every other Chilly's product is a bottle or cup.
  if (c.reject && /no home place/.test(c.reject)) return { site: 'hgw', siteCategory: 'Kitchen & Dining', subcategory: 'Drinkware', name: displayName(args.name) };
  return c;
}
