// Import rules for Custom Splashbacks UK (Awin programme 50893, custom-splashbacks.co.uk) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 413 rows in pounds of made-to-measure kitchen splashbacks and shower wall panels (glass, acrylic,
// copper, printed tiles), price from the smallest size. The UK default.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'we-customsplashbacks-uk', advertiserId: 50893, retailer: 'Custom Splashbacks UK', currency: 'GBP',
  shop: shopOf('custom-splashbacks.co.uk'),
  minPrice: 20, maxPrice: 2000,
  only: W(['splashbacks?', 'shower panels?', 'shower wall', 'wall panels?']), onlyWhy: 'not a splashback or wall panel',
  before: [['Bedding & Bath', 'Shower', W(['shower panels?', 'shower wall'])], ['Kitchen & Dining', 'Splashback', W(['splashbacks?', 'wall panels?'])]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
