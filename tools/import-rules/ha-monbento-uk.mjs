// Monbento UK (Awin 18179, feed 67693, monbento.co.uk, pounds) on Home Gear World (wave H part 4, chat 3, Sat 5 Dec 2026,
// lessons L272). New feed of 5 Dec 2026 (the joined programmes' download): 174 rows, 169 pages of bento and lunch boxes,
// insulated food jars, bottles and lunch bags, sets with Opinel knives. A UK shop: no delivery line, no ALL UPDATES.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'ha-monbento-uk', advertiserId: 18179, retailer: 'monbento', currency: 'GBP',
  shop: shopOf('monbento.co.uk'), minPrice: 5, maxPrice: 300,
  before: [
    ['Kitchen & Dining', 'Tableware', W(['bowls?', 'trays?', 'plates?'])],
    ['Kitchen & Dining', 'Food Storage', W(['moulds?', 'backpacks?', 'transport bags?', 'pochettes?', 'bags?'])],
    ['Kitchen & Dining', 'Drinkware', W(['bottles?', 'cups?', 'mugs?', 'tumblers?', 'flasks?'])],
    ['Kitchen & Dining', 'Food Storage', W(['bento', 'lunch box(?:es)?', 'lunch bags?', 'lunch kits?', 'food jars?', 'boxes', 'box', 'snack pots?', 'containers?', 'kits?', 'sets?'])],
    ['Kitchen & Dining', 'Cutlery', W(['cutlery', 'sporks?', 'chopsticks'])],
  ],
});
export const RULES = S.RULES;
export const displayName = name => S.displayName(String(name || '').replace(/^the\s+/i, '').replace(/\s+-\s+monbento\s+/i, ' - '));
export function displayBrand() { return 'monbento'; }
export function classify(args) { return S.classify(args); }
