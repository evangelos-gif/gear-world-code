// Import rules for Nilfisk UK (CJ Affiliate advertiser 6723006) — Priority A of «Λείπουν 28-11» (row 111), chat 3, 28 Nov 2026 (lessons L234, L247).
// Feed of 22 Nov 2026: 11 rows in GBP (the UK, the site's default, so no delivery line): pressure washers on Garden Gear World
// (Power Garden Tools > Outdoor Power Tools, as Karcher UK) and wet & dry vacuums on Home Gear World (Vacuum Cleaner).
import { rulesOf, shopOf, noSale, SERVICE, PART } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-nilfisk-uk', network: 'cj', advertiserId: 6723006, retailer: 'Nilfisk UK', currency: 'GBP',
  shop: shopOf('shop.nilfisk.com'), sites: ['ggw', 'hgw'], minPrice: 50, maxPrice: 1200, maxPerSubcategory: 50 });

export const displayName = name => noSale(name);

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || PART.test(n)) return { reject: 'service, spare part or accessory' };
  if (/pressure washer/i.test(n)) return { site: 'ggw', siteCategory: 'Power Garden Tools', subcategory: 'Outdoor Power Tools', name: n };
  if (/vac(?:uum)?\b|wet ?& ?dry/i.test(n)) return { site: 'hgw', siteCategory: 'Home Appliances', subcategory: 'Vacuum Cleaner', name: n };
  return { reject: 'not a pressure washer or vacuum' };
}
