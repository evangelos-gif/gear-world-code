// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Kitchen Knives (Adtraction 1734121041, kitchenknives.co.uk, pounds) on Home Gear World. Feed of 5 Dec 2026: 2,187 rows of
// kitchen knives (Global, Wüsthof, Victorinox, Sabatier, Laguiole Style de Vie), knife sets and blocks, sharpeners and
// steels, chopping boards and some cutlery. The feed gives in_stock 0 on EVERY row (not kept up to date by the shop), so
// the stock counts as not given (the card still shows the price checked on the import day).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'ha-kitchenknives-uk', network: 'adtraction', advertiserId: 1734121041, retailer: 'Kitchen Knives', currency: 'GBP',
  shop: shopOf('kitchenknives.co.uk'), minPrice: 5, maxPrice: 3000, maxPerSubcategory: 1500,
  before: [
    ['Kitchen & Dining', 'Chopping Board', W(['chopping boards?', 'cutting boards?', 'boards?'])],
    ['Kitchen & Dining', 'Kitchen Utensil', W(['sharpeners?', 'sharpening steels?', 'steels?', 'whetstones?', 'water ?stones?', 'honing rods?', 'knife blocks?', 'magnetic (?:knife )?racks?', 'knife rolls?', 'knife cases?', 'scissors', 'shears', 'peelers?'])],
    ['Kitchen & Dining', 'Cutlery', W(['cutlery sets?', 'steak knife sets?', 'steak knives', 'forks?', 'spoons?', 'teaspoons?', 'cheese knife sets?'])],
    ['Kitchen & Dining', 'Bar Accessories', W(['corkscrews?', 'bottle openers?', 'waiters? friends?'])],
    ['Kitchen & Dining', 'Kitchen Knives', W(['knife', 'knives', 'cleavers?', 'santoku', 'gyuto', 'nakiri', 'usuba', 'petty', 'cook\'?s knife', 'chef\'?s knife'])],
  ],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function field(c, column) { return c === 'in_stock' ? '' : column(c); }
// Knives named only by series and length ("Mac Professional Series Slicer 10.5\"", "MAC Japanese Series Yanagiba 20cm") and
// the shop's small tools (tweezers, garlic press, cut-resistant glove, knife roll) have no home word: placed here.
export function classify(args) {
  const c = S.classify(args);
  if (!c.reject || !/no home place/.test(c.reject)) return c;
  const n = S.displayName(args.name);
  if (/slicers?|yanagiba|deba|usuba|sujihiki|bunka|kiritsuke|carvers?|carving|filleting|boning|paring|bread|utility/i.test(n) && /\d+(?:\.\d+)?\s*(?:cm|"|in\b)/i.test(n)) return { site: 'hgw', siteCategory: 'Kitchen & Dining', subcategory: 'Kitchen Knives', name: n };
  if (/tweezers|garlic press|gloves?|rolls?|scissors?|graters?|zesters?|mandolines?|slicers?|tongs|presses?|openers?/i.test(n)) return { site: 'hgw', siteCategory: 'Kitchen & Dining', subcategory: 'Kitchen Utensil', name: n };
  if (/sets?\b/i.test(n) && /knives|knife|cutler|sabatier|w[uü]sthof|global|victorinox|laguiole/i.test(`${n} ${args.feedCategory || ''}`)) return { site: 'hgw', siteCategory: 'Kitchen & Dining', subcategory: 'Kitchen Knives', name: n };
  return c;
}
