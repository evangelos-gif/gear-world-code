// Import rules for VY Jewelry US (CJ Affiliate advertiser 7455697) — Priority A of «Λείπουν 28-11» (row 124), chat 3, 28 Nov 2026 (lessons L234, L247).
// Feed of 22 Nov 2026: 1,803 rows of handmade sterling silver jewellery: rings, bracelets, necklaces and pendants, earrings.
// The feed names a piece only by its style ("Genoa", "Spinner Braid"), so the card name adds the kind from the shop's folder
// ("Genoa Sterling Silver Bracelet"). Rings, bracelets and chains filed under "Men's" go to Men's Gear World (Men's Jewellery),
// the others to Women's Gear World (Women's Jewellery). Figurines stay out.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-vyjewelry-us', network: 'cj', advertiserId: 7455697, retailer: 'VY Jewelry US', currency: 'USD',
  shop: shopOf('vyjewelry.shop'), sites: ['wgw', 'mgw'], minPrice: 20, maxPrice: 1500, maxPerSubcategory: 300 });

const KIND = [['Rings', 'Ring', /^rings?$/i], ['Bracelets', 'Bracelet', /^(bracelets?|anklets?)$/i], ['Necklaces', 'Necklace', /^(necklaces?|chains?)$/i],
  ['Necklaces', 'Pendant', /^pendants?$/i], ['Earrings', 'Earrings', /^earrings?$/i]];
const kindOf = cat => { const k = String(cat || '').split(' > ')[1] || ''; return KIND.find(x => x[2].test(k.trim())) || null; };

export const displayName = name => noSale(name);

export function classify({ name, feedCategory = '' }) {
  const base = displayName(name);
  if (!base) return { reject: 'no name' };
  if (SERVICE.test(base)) return { reject: 'gift card or service' };
  const k = kindOf(feedCategory);
  if (!k) return { reject: 'not jewellery the sites list (figurines, loose silver)' };
  const n = new RegExp(`\\b${k[1]}s?\\b`, 'i').test(base) ? base : `${base} Sterling Silver ${k[1]}`;
  const men = /men'?s (ring|bracelet|chain|necklace|jewel)/i.test(feedCategory) && !/women'?s (ring|bracelet|necklace|earring)/i.test(feedCategory);
  if (men) {
    const sub = k[0] === 'Earrings' ? null : k[0];
    if (!sub) return { reject: "men's earrings (not on MGW)" };
    return { site: 'mgw', siteCategory: "Men's Jewellery", subcategory: sub, name: n };
  }
  return { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: k[0], name: n };
}
