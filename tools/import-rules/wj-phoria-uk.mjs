// PHORIA (Awin advertiser 120429, feed 110409, phoriajewellery.com, pounds) on Women's Gear World (wave J2, chat 3,
// 11 Dec 2026, lessons L288). Feed of 11 Dec 2026 07:22: 981 rows, all in one folder «Women's Jewellery»: rings, hoops,
// chains, bracelets and pendants in gold and silver (about £45 to £600). Rows at £0.00 (clasps, waist chains shown as
// parts) stay out by the lowest price. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wj-phoria-uk', advertiserId: 120429, retailer: 'PHORIA', currency: 'GBP',
  shop: shopOf('phoriajewellery.com'), sites: ['wgw'], minPrice: 15, maxPrice: 2000, joinSameName: true });

export function displayBrand() { return 'PHORIA'; }
// "Runaway-clasp-gold" and "THE I.D. WAIST CHAIN": dashes and capitals made readable.
export const displayName = name => {
  let n = noSale(String(name || '').replace(/\s+/g, ' ').trim());
  if (!/\s/.test(n) && /-/.test(n)) n = n.replace(/-/g, ' ');
  if (n === n.toUpperCase()) n = n.toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
  return n.charAt(0).toUpperCase() + n.slice(1);
};

const SUB = [
  // The kind is the LAST of these words in the name's order of checks: "Bond Chain Bracelet" is a bracelet and "Hookup Chain
  // Ring" a ring, so a chain is a necklace only when nothing else is named.
  ['Earrings', /\b(earrings?|hoops?|huggies?|studs?|ear cuffs?|climbers?)\b/i],
  ['Bracelets', /\b(bracelets?|bangles?|cuffs?|anklets?)\b/i],
  ['Rings', /\b(rings?|signets?|bands?)\b/i],
  ['Jewellery', /\b(hand|waist|body|belly) chains?\b/i],
  ['Necklaces', /\b(necklaces?|pendants?|chokers?|lockets?|chains?)\b/i]
];
export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(clasps?|extenders?|polishing|cleaning|pouch|box)\b/i.test(n)) return { reject: 'a part, box or care item' };
  for (const [sub, re] of SUB) if (re.test(n)) return { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: sub, name: n };
  return { reject: 'not a kind of jewellery the site lists' };
}
