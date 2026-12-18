// Jessup Beauty (Awin advertiser 94341, «Jessup Trading HK CO., Limited», feed 105141, jessupbeauty.com, US dollars) on
// Women's Gear World (wave K2, chat 3, 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for the US and the other
// countries of the list). Feed of 18 Dec 2026: 317 rows, all in stock, no folders: the shop's own make-up brushes, brush
// sets, sponges and cases ("Galaxy 18PCS EYE MAKEUP BRUSH SET T492", "Precision Definer Brush 213", "Travel Case CB006").
// Sets of brushes are Beauty tools like the single brushes (a set is the same tool in several sizes, not a gift set).
// Shown only in the US (sites/_shared/wave-k.js).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wk-jessup-us', advertiserId: 94341, retailer: 'Jessup Beauty US', currency: 'USD',
  shop: shopOf('jessupbeauty.com'), sites: ['wgw'], minPrice: 4, maxPrice: 200 });

export const displayName = name => noSale(String(name || '').replace(/\s+/g, ' ').trim());

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(`${n} | ${feedCategory}`)) return { reject: 'gift card or protection plan' };
  if (!/brush|sponge|blender|puff|case|bag|pouch|holder|cleaner|kit|set\b|pcs\b|\b\d{3}\b/i.test(n)) return { reject: 'not a beauty tool of this shop (left out)' };
  return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Beauty tools', name: n };
}
