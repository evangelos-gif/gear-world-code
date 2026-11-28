// Import rules for MelodySusie UK (CJ Affiliate advertiser 5619253) — Priority A of «Λείπουν 28-11» (row 110), chat 3, 28 Nov 2026 (lessons L234, L246).
// Feed of 22 Nov 2026: 40 rows, the same 20 nail lamps, nail drills, dust collectors and gel kits in GBP and in USD; only the GBP
// rows (the UK, the site's default, so no delivery line). On Women's Gear World, Beauty & Fragrances > Nails.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-melodysusie-uk', network: 'cj', advertiserId: 5619253, retailer: 'MelodySusie UK', currency: 'GBP',
  shop: shopOf('melodysusie.com'), sites: ['wgw'], minPrice: 5, maxPrice: 300, maxPerSubcategory: 100 });

export const displayName = name => noSale(name);

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/nail|manicure|pedicure|gel polish|uv lamp|led lamp/i.test(`${n} ${feedCategory}`)) return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Nails', name: n };
  if (/skin scrubber|blackhead|facial|face/i.test(n)) return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Skincare', name: n };
  return { reject: 'not a beauty product the site lists' };
}
