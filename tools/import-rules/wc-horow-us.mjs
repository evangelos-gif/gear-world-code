// Import rules for HOROW US (CJ Affiliate advertiser 8041662, "HOROW NA") — Priority A of «Λείπουν 28-11» (row 107), chat 3, 28 Nov 2026 (lessons L234, L247).
// Feed of 22 Nov 2026: 169 rows: toilets and smart toilets, bidet and toilet seats, shower bases and doors, bathroom sinks. Only
// the US shop (horow.com, USD); the 28 rows of horow.ca (CAD) stay out. The shop's folders are often wrong (a sink under "Hair
// Accessories"), so the name decides, into Home Gear World's bathroom subcategories (Bedding & Bath).
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE, PART } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-horow-us', network: 'cj', advertiserId: 8041662, retailer: 'HOROW US', currency: 'USD',
  shop: shopOf('horow.com'), sites: ['hgw'], minPrice: 30, maxPrice: 3000, maxPerSubcategory: 200 });

export const displayName = name => noSale(String(name || '').replace(/\s*\|\s*/g, ', ').replace(/,\s*$/, ''));

const BB = 'Bedding & Bath';
export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (PART.test(n) || /\b(hinge|seal|wax ring|bolt|valve|flapper|handle kit)\b/i.test(n)) return { reject: 'spare part' };
  if (/kitchen sink|bar sink|farmhouse/i.test(n)) return { reject: 'kitchen sink (not a bathroom product)' };
  if (/shower (?:door|base|pan|enclosure|panel|screen|system|head)|shower\b/i.test(n)) return { site: 'hgw', siteCategory: BB, subcategory: 'Shower', name: n };
  if (/toilets?|bidets?|toilet seats?/i.test(n)) return { site: 'hgw', siteCategory: BB, subcategory: 'Bathroom Accessories', name: n };
  if (/sinks?|basins?|vanit(?:y|ies)/i.test(n)) return { site: 'hgw', siteCategory: BB, subcategory: 'Bathroom Furniture', name: n };
  return { reject: 'not a bathroom product the site lists' };
}
