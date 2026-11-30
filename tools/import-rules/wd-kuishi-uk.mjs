// Import rules for Kuishi UK (Awin programme 111020, kuishi.com) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 29 Nov 2026 (feed 99400, English, the first of its 4 language feeds): 1,137 rows in pounds of soap and lotion
// dispensers, wall-mounted dispensers, glass bottles and spray bottles for the bathroom and kitchen. The UK default.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wd-kuishi-uk', advertiserId: 111020, retailer: 'Kuishi UK', currency: 'GBP',
  shop: shopOf('kuishi.com'),
  minPrice: 3, maxPrice: 300,
  before: [['Bedding & Bath', 'Bathroom Accessories', W(['soap dispensers?', 'dispensers?', 'pumps?', 'bottles?', 'spray bottles?', 'soap dish(?:es)?', 'toothbrush holders?'])]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
