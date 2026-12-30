// Anastasia Beverly Hills US (Rakuten Advertising MID 52750, anastasiabeverlyhills.com, dollars) on Women's Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Catalogue of 6 Dec 2026: 702 rows, one per shade: brows, lips, face and eye make-up. The names have no shade, so one card per page
// and name. Waited for Women's Gear World since wave E. The US only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-anastasia-us', network: 'rakuten', advertiserId: 52750, retailer: 'Anastasia Beverly Hills US', currency: 'USD',
  shop: shopOf('anastasiabeverlyhills.com'), sites: ['wgw'], minPrice: 5, maxPrice: 300, joinSameName: true });
export const displayName = name => noSale(clean(name));
export const displayBrand = () => 'Anastasia Beverly Hills';
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /e-?gift|sample|\brise\b/i.test(n)) return { reject: 'gift card or sample' };
  const sub = /brush|sharpener|tweezers?|scissors?|sponge|bag\b/i.test(n) ? 'Beauty tools' : /\b(?:primer|serum|cleanser|moisturi[sz]er|setting spray)\b/i.test(n) && !/brow|lip|eye/i.test(n) && /skin/i.test(feedCategory) ? 'Skincare' : 'Make-up';
  return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: sub, name: n };
}
