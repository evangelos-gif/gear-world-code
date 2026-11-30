// Import rules for Ecovacs UK (Awin programme 30761, ecovacs.com/uk) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1501. Feed of 30 Nov 2026: 17 DEEBOT robot vacuums and WINBOT window robots in pounds (Technology Gear
// World's planner sends home appliances to HGW). The UK default: no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wd-ecovacs-uk', advertiserId: 30761, retailer: 'Ecovacs UK', currency: 'GBP',
  shop: shopOf('ecovacs.com'), minPrice: 50, maxPrice: 2500,
  before: [['Home Appliances', 'Robot Vacuum', W(['robot vacuums?', 'robot vacuum (?:&|and) mop', 'deebot'])], ['Home Appliances', 'Window Cleaning Robot', W(['window cleaning robots?', 'winbot'])]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
