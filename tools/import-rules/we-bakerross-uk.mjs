// Import rules for Baker Ross (Awin 1902, bakerross.co.uk, pounds) on Kids' Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 1 Dec 2026: 3,851 rows of children's craft kits, craft supplies, art supplies, small toys and party bags (all
// Baker Ross). Placed by the shop's first folder. The UK default.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-bakerross-uk', advertiserId: 1902, retailer: 'Baker Ross UK', currency: 'GBP',
  shop: shopOf('bakerross.co.uk'), sites: ['kgw'], minPrice: 2, maxPrice: 60, maxPerSubcategory: 2500 });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const top = String(feedCategory || '').split('>')[0].trim().toLowerCase();
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (top === 'craft kits') return { site: 'kgw', siteCategory: 'Toys & Games', subcategory: 'Toy Craft Kits', name: n };
  if (top === 'craft supplies') return { site: 'kgw', siteCategory: 'Toys & Games', subcategory: 'Arts & Crafts', name: n };
  if (top === 'art supplies') return { site: 'kgw', siteCategory: 'School & Backpacks', subcategory: 'Stationery & Art Supplies', name: n };
  if (top === 'party') return { site: 'kgw', siteCategory: 'Accessories', subcategory: 'Party Supply Kits', name: n };
  if (top === 'toys') return { site: 'kgw', siteCategory: 'Toys & Games', subcategory: 'Toys & Games', name: n };
  return { reject: 'folder not for KGW' };
}
