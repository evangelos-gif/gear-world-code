// Import rules for Isenvi NL (Daisycon programme 16742, isenvi.com) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1569. Feed of 30 Nov 2026: 188 rows of pans, pan sets and kitchen utensils with Dutch names (ISENVI). Shown only in the Netherlands, in Dutch (sites/_shared/wave-d.js).
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-isenvi-nl', advertiserId: 16742, retailer: 'Isenvi NL', language: 'nl',
  shopUrl: 'https://www.isenvi.com/', minPrice: 5, maxPrice: 4000,
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
