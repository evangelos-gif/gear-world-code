// Import rules for Bellroy US (Rakuten Advertising MID 43345) — Priority A of «Λείπουν 28-11» (row 142), chat 3, 28 Nov 2026 (lessons L234, L246).
// Feed of 26-27 Nov 2026: 547 rows: wallets and card holders, bags, backpacks, pouches and tech organisers, phone cases. On Men's
// Gear World only wallets, bags and pouches (Bags & Accessories); phone cases and watch straps stay out.
// The retailer name is the shop's delivery line in sites/_shared/wave-c.js (shown only in the US view).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wc-bellroy-us', network: 'rakuten', advertiserId: 43345, retailer: 'Bellroy US', currency: 'USD',
  shop: shopOf('bellroy.com'), sites: ['mgw'], minPrice: 15, maxPrice: 600, maxPerSubcategory: 300 });

export const displayName = name => noSale(name);

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(case|cover|watch strap|airtag|apple watch|iphone|pixel|galaxy)\b/i.test(n)) return { reject: 'phone case or tech accessory (not for MGW)' };
  if (/\b(women'?s|ladies)\b/i.test(n)) return { reject: "women's" };
  if (/wallets?|card (?:holder|sleeve|case)|cardholder|money clip|note sleeve|passport/i.test(n)) return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Wallets & Purses', name: n };
  if (/backpacks?|bags?|tote|duffel|sling|briefcase|messenger|pouch|kit|caddy|organi[sz]er|weekender|carry ?all/i.test(n)) return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Bags', name: n };
  return { reject: 'not a wallet or bag' };
}
