// Richard Haworth (Awin advertiser 22438, feed 52153, richardhaworth.co.uk, pounds) on Home Gear World (wave K1, chat 3,
// 15 Dec 2026, lessons L288). Feed of 12 Dec 2026: 346 rows, all in stock: Lancashire linen (tablecloths, napkins, duvet
// covers, pillowcases, sheets, towels, bathrobes, throws), in English folders («Dining and Kitchen > Table Linen >
// Tablecloths»). The HGW word lists place each row from its name and folder;
// a bed runner goes with the throws. A UK shop: no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wk-richardhaworth-uk', advertiserId: 22438, retailer: 'Richard Haworth', currency: 'GBP',
  shop: shopOf('richardhaworth.co.uk'), minPrice: 5, maxPrice: 1500, maxPerSubcategory: 400,
  // A bed runner is a strip of fabric across the bed, not a bed frame.
  before: [['Home Decor', 'Throw', W(['bed runners?'])]]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
