// Import rules for WOWANGEL US (CJ Affiliate advertiser 6786518) — Priority A of «Λείπουν 28-11» (row 125), chat 3, 28 Nov 2026 (lessons L234, L246).
// Feed of 22 Nov 2026: 3,940 rows of human-hair wigs, closures, bundles and braiding hair. On Women's Gear World under Beauty &
// Fragrances, a new subcategory "Wigs & hair extensions" (L56). The "Clearance Deal |" in front of a name is dropped (L107).
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-wowangel-us', network: 'cj', advertiserId: 6786518, retailer: 'WOWANGEL US', currency: 'USD',
  shop: shopOf('wowangel.com'), sites: ['wgw'], minPrice: 20, maxPrice: 1200, maxPerSubcategory: 400 });

export const displayName = name => noSale(String(name || '').replace(/^\s*(?:clearance|flash)?\s*deals?\s*\|\s*/i, '').replace(/^\s*clearance\s*\|\s*/i, ''));

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(cap|glue|adhesive|tape|brush|comb|stand|mannequin|net|band|spray|shampoo)\b/i.test(n) && !/wig|bundles?|hair weave|closure|frontal/i.test(n)) return { reject: 'wig accessory' };
  if (!/wigs?|bundles?|weaves?|closures?|frontals?|braiding hair|extensions?|ponytail|bangs|toupee|topper/i.test(n)) return { reject: 'not a wig or hair extension' };
  return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Wigs & hair extensions', name: n };
}
