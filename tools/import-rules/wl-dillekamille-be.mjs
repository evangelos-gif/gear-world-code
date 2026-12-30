// Dille & Kamille BE (Daisycon 7737) on Home Gear World: as Dille & Kamille NL, for Belgium. Feed of 20 Nov 2026: 3,166 products, Dutch names.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Belgium only, in Dutch (sites/_shared/wave-l.js).
import { daisyconHomeRules } from './lib/daisycon-home.mjs';

const S = daisyconHomeRules({ key: 'wl-dillekamille-be', advertiserId: 7737, retailer: 'Dille Kamille BE', shopUrl: 'https://www.dille-kamille.be/', language: 'nl',
  minPrice: 3, maxPrice: 500, maxPerSubcategory: 2000 });
export const RULES = S.RULES;
export const SHOP_URL = S.SHOP_URL;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
