// Import rules for SLF24 UK (Awin programme 130421, slf24.co.uk) on Home Gear World.
// «Αχρησιμοποίητα 29-11» third group (the approvals of 29-30 Nov 2026, approvals rows 1585-1596, chat 7 at 30 Nov ~12:30: «ΟΛΑ τα νέα εγκεκριμένα»), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 24 Nov 2026 (Awin refresh): 26,868 rows in pounds of sofas, armchairs, footstools, beds and dining chairs, one
// row per colour ("Plia 2 Seater Sofa, cream"), numbered folders. At most 1,000 per subcategory (the same ones every run).
// The UK default: no delivery line.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wd-slf24-uk', advertiserId: 130421, retailer: 'SLF24 UK', currency: 'GBP',
  shop: shopOf('slf24.co.uk'), minPrice: 50, maxPrice: 6000, maxPerSubcategory: 1000,
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
