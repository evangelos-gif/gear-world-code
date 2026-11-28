// Import rules for Serwall US (Awin advertiser 107462) — Priority A of «Λείπουν 28-11» (row 72), chat 3, 28 Nov 2026 (lessons L234, L238, L246).
// Feeds 117641 and 118590 (Awin refresh 25 Nov 2026): the same 1,005 products of outdoor furniture: Adirondack and rocking chairs,
// benches, chaise lounges, sofa sets, bar chairs, side tables, planters. One card per product (the second feed is a copy).
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';
import { furnitureSub } from './lib/garden.mjs';

export const RULES = rulesOf({ key: 'wc-serwall-us', advertiserId: 107462, retailer: 'Serwall US', currency: 'USD',
  shop: shopOf('serwalloutdoor.com'), sites: ['ggw'], minPrice: 20, maxPrice: 3000, maxPerSubcategory: 300 });

export const displayName = name => noSale(name);

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/replacement|cushion cover|spare|hardware kit/i.test(n)) return { reject: 'spare part or cover' };
  // Every product of this shop is outdoor furniture (HDPE, all-weather): the garden furniture places of lib/garden.mjs.
  if (!/chairs?|rockers?|benches?|loungers?|lounges?|sofas?|loveseats?|tables?|stools?|ottomans?|footrests?|sets?|swings?|gliders?|planters?|couch|sectional|daybeds?/i.test(n)) return { reject: 'not garden furniture' };
  return { site: 'ggw', siteCategory: 'Garden Furniture & Outdoor Living', subcategory: furnitureSub(n), name: n };
}
