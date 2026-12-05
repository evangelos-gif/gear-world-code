// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Hideaway Beds (Adtraction 1512218749, wallbeds.co.uk, pounds) on Home Gear World. Feed of 5 Dec 2026: 26 wall bed systems
// (Multimo and others), 18 in stock: each a fold-away bed, some in a bookcase, desk or sofa unit.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'ha-hideaway-uk', network: 'adtraction', advertiserId: 1512218749, retailer: 'Hideaway Beds', currency: 'GBP',
  shop: shopOf('wallbeds.co.uk'), minPrice: 200, maxPrice: 12000,
  before: [['Furniture', 'Bed Frame', W(['wall beds?', 'wall bed systems?', 'beds?', 'murphy beds?'])]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) { return S.classify(args); }
