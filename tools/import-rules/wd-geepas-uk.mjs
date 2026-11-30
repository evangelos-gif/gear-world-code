// Import rules for Geepas UK (Awin programme 46851, geepas.co.uk) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 29 Nov 2026: 611 rows of small kitchen and home appliances in pounds (toasters, kettles, food processors, air
// fryers, cookware, extension leads). The UK default: no delivery line.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wd-geepas-uk', advertiserId: 46851, retailer: 'Geepas UK', currency: 'GBP',
  shop: shopOf('geepas.co.uk'),
  minPrice: 5, maxPrice: 1500,
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
