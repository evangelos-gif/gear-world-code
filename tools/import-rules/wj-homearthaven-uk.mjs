// Home Art Haven (Awin advertiser 74626, feed 91401, homearthaven.com, pounds) on Home Gear World (wave J2, chat 3,
// 11 Dec 2026, lessons L288). Feed of 11 Dec 2026 07:25: 27,011 rows, all in one folder «Art», all in stock, one row per
// size: 8,990 designs, names ending with what it is ("Geometric Peaks Canvas" 20,563 rows, "... Cotton Cushion" 4,965,
// "... Blanket" 935, "... Print" 532). Canvases and prints -> Home Decor > Wall Art; cushions and blankets as the home
// word lists place them. One card per design (its sizes are the options), at most 1,000 per subcategory. A UK shop: no
// delivery line.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wj-homearthaven-uk', advertiserId: 74626, retailer: 'Home Art Haven', currency: 'GBP',
  shop: shopOf('homearthaven.com'), minPrice: 8, maxPrice: 600, maxPerSubcategory: 1000, joinSameName: true,
  // The design's title holds any words ("Park Bench in Autumn Cotton Cushion", "Teacup Hen Blanket"): only the LAST word,
  // what the product is, places it.
  before: [
    ['Home Decor', 'Wall Art', /\b(?:canvas(?:es)?|prints?|posters?)\s*$/i],
    ['Home Decor', 'Cushion', /\bcushions?\s*$/i],
    ['Home Decor', 'Throw', /\bblankets?\s*$/i],
  ],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function displayBrand() { return 'Home Art Haven'; }
export function classify(args) {
  const n = S.displayName(args.name);
  if (!/\b(?:canvas(?:es)?|prints?|posters?|cushions?|blankets?)\s*$/i.test(n)) return { reject: 'not a canvas, print, cushion or blanket (cards, night lights)' };
  return S.classify(args);
}
