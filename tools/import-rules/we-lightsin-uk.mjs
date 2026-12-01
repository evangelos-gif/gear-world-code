// Import rules for Lightsin UK (Awin 106979, lightsin.co.uk, pounds) on Home Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 1 Dec 2026: 1,642 rows, all in stock, of ceiling, pendant, wall, table and floor lights; the Awin category is
// wrong ("Baby Clothes"), so the place comes from the name. "Extra Shipping Fee" and other non-products stay out. The UK default.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-lightsin-uk', advertiserId: 106979, retailer: 'Lightsin UK', currency: 'GBP',
  shop: shopOf('lightsin.co.uk'), sites: ['hgw'], minPrice: 15, maxPrice: 2000, maxPerSubcategory: 1500, joinSameName: true });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

const PLACES = [
  [/\bchandeliers?\b/i, 'Chandelier'],
  [/\bpendant\b/i, 'Pendant Light'],
  [/\b(ceiling|flush|semi-flush)\b/i, 'Ceiling Light'],
  [/\b(wall (light|lamp|sconce)s?|sconces?)\b/i, 'Wall Light'],
  [/\bfloor lamps?\b/i, 'Floor Lamp'],
  [/\b(table|desk|bedside) lamps?\b/i, 'Table Lamp'],
  [/\blamp ?shades?\b/i, 'Lampshade'],
];
export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /\b(shipping|delivery|fee|deposit|sample)\b/i.test(n)) return { reject: 'fee or service, not a light' };
  if (/\b(outdoor|garden|exterior)\b/i.test(n)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Outdoor Light', name: n };
  for (const [re, sub] of PLACES) if (re.test(n)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: sub, name: n };
  if (/\b(lights?|lamps?|lighting)\b/i.test(n)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Lighting Accessories', name: n };
  return { reject: 'not a light' };
}
