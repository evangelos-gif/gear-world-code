// Import rules for NinGo US (Awin programme 130241, ningo.com, US dollars) on Construction Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 17 Nov 2026 (Awin refresh 30 Nov): 54 rows of work footwear: steel-toe and composite-toe work boots, and
// slip-resistant kitchen and work shoes, for men and women. Boots to Safety Boots > Safety Boots, shoes to Safety Shoes.
// The US only (sites/_shared/wave-e.js).
import { rulesOf, shopOf, noSale } from './lib/wave-a.mjs';
import { clean } from './lib/wave3-legacy.mjs';

export const RULES = rulesOf({ key: 'we-ningo-us', advertiserId: 130241, retailer: 'NinGo US', currency: 'USD',
  shop: shopOf('ningo.com'), sites: ['cgw'], minPrice: 20, maxPrice: 400 });

export const displayName = name => noSale(clean(name)).trim();

export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/\bboots?\b/i.test(n) && /steel toe|composite toe|safety toe|safety boots?|work boots?/i.test(n)) return { site: 'cgw', siteCategory: 'Safety Boots', subcategory: 'Safety Boots', name: n };
  if (/slip[- ]resistant|non[- ]slip|work shoes?|kitchen shoes?|steel toe|composite toe/i.test(n)) return { site: 'cgw', siteCategory: 'Safety Boots', subcategory: 'Safety Shoes', name: n };
  return { reject: 'not work or safety footwear' };
}
