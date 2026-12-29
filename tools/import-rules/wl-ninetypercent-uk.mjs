// Ninety Percent (Rakuten Advertising MID 45032, ninetypercent.com, pounds) on Women's Gear World (wave L1, chat 3, 29 Dec 2026,
// lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»). Catalogue of 29 Dec 2026: 1,131
// rows, one per size, of 175 pages, all in stock: a UK women's label (tops, T-shirts, dresses, trousers, skirts) with Google
// folders. The names end with the fabric and the brand («... in Black - MicroModal Ninety Percent»): both are cut. One card per
// page. Anything for men stays out. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, clean, wgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-ninetypercent-uk', network: 'rakuten', advertiserId: 45032, retailer: 'Ninety Percent', currency: 'GBP',
  shop: shopOf('ninetypercent.com'), sites: ['wgw'], minPrice: 10, maxPrice: 400, maxPerSubcategory: 400 });
export const displayName = name => noSale(clean(String(name || '').replace(/\s+-\s+[^-]*Ninety Percent\s*$/i, '').replace(/^Ninety Percent Women's\s+/i, ''))).trim();
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/\bmen'?s\b|gift card/i.test(n)) return { reject: 'for men, or a gift card' };
  const c = subcategory => ({ site: 'wgw', siteCategory: 'Clothing', subcategory, name: n });
  if (/> Dresses/i.test(feedCategory)) return c('Dresses');
  if (/> Skirts/i.test(feedCategory)) return c('Skirts');
  const p = wgwFashion(n, feedCategory.replace(/> Sleepwear.*$/i, ''));
  if (p && p.siteCategory === 'Clothing') return { site: 'wgw', ...p, name: n };
  if (/Shirts & Tops/i.test(feedCategory)) return c('Tops & Blouses');
  return { reject: 'no clear kind of clothing' };
}
