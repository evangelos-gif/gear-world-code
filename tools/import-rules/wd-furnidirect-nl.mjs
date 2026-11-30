// Import rules for Furnidirect NL (Daisycon programme 18269, furnidirect.nl) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1563. Feed of 30 Nov 2026: 2,689 rows of furniture and decoration with Dutch names and Google folders (cabinets, dining chairs, rugs, coat racks). Shown only in the Netherlands, in Dutch (sites/_shared/wave-d.js).
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-furnidirect-nl', advertiserId: 18269, retailer: 'Furnidirect NL', language: 'nl',
  shopUrl: 'https://www.furnidirect.nl/', minPrice: 5, maxPrice: 4000,
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
