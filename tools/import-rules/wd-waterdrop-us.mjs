// Import rules for Waterdrop US (Rakuten Advertising MID 53950, waterdropfilter.com) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 29 Nov 2026: 284 rows in US dollars: reverse osmosis systems, under-sink and countertop water filter systems,
// filter pitchers and dispensers. Replacement filter cartridges stay out (consumables). The US only (wave-d.js).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const SYSTEM = W(['reverse osmosis', 'ro system', 'water filter system', 'filtration system', 'under ?sink(?: water filter)? system', 'countertop', 'dispensers?', 'pitchers?', 'purifiers?', 'shower filter system', 'whole house']);
const S = hgwEnShop({
  key: 'wd-waterdrop-us', network: 'rakuten', advertiserId: 53950, retailer: 'Waterdrop US', currency: 'USD',
  shop: shopOf('waterdropfilter.com'),
  minPrice: 20, maxPrice: 2000,
  only: SYSTEM, onlyWhy: 'a replacement filter or part (consumable), not a water filter system',
  before: [['Kitchen & Dining', 'Water Filter', SYSTEM]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
