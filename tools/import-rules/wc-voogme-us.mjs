// Import rules for VOOGME US (Awin advertiser 87163) — Priority A of «Λείπουν 28-11» (row 89), chat 3, 28 Nov 2026 (lessons L234, L238, L246).
// Only feed 115654 (Awin refresh 19 Nov 2026); feed 115652 was last refreshed on 31 May 2026 and stays out (L238).
// 748 rows of moissanite jewellery: rings, earrings, necklaces, bracelets, sets. Loose stones stay out.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-voogme-us', advertiserId: 87163, retailer: 'VOOGME US', currency: 'USD',
  shop: shopOf('voogmechic.com'), sites: ['wgw'], minPrice: 30, maxPrice: 2000, maxPerSubcategory: 300 });

// The one fresh feed (L238): the import reads only this file of the shop.
export const feedFiles = archive => [join(archive, 'AWIN_87163_115654.csv.gz')];

export const displayName = name => noSale(name);

const SUB = [['Rings', /\brings?\b|wedding bands?|eternity bands?|\bband\b/i], ['Earrings', /earrings?|studs?|hoops?/i],
  ['Necklaces', /necklaces?|pendants?|chains?/i], ['Bracelets', /bracelets?|bangles?|tennis/i]];

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/loose stones?/i.test(feedCategory) || /\bloose\b.*\bstones?\b|\bloose moissanite\b/i.test(n)) return { reject: 'loose stone (not jewellery)' };
  if (/\bmen'?s\b/i.test(n)) return { reject: "men's" };
  for (const [sub, re] of SUB) if (re.test(n)) return { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: sub, name: n };
  for (const [sub, re] of SUB) if (re.test(feedCategory)) return { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: sub, name: n };
  return { reject: 'not jewellery the site lists' };
}
