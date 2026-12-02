// Import rules for Rasendoktor DE (Awin programme 26999, rasendoktor.de) on Garden Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 22 Nov 2026 (Awin refresh 29 Nov): 87 rows of lawn care with German names: lawn fertiliser, lawn seed,
// hydrogel, spreaders. Fertiliser to Plants, Growing & Garden Care > Plant feed, seed to Seeds & bulbs, spreaders to Lawn
// Spreaders; weed killer stays out. Germany only, in German (sites/_shared/wave-e.js).
import { rulesOf, shopOf, noSale } from './lib/wave-a.mjs';
import { clean } from './lib/wave3-legacy.mjs';

export const RULES = rulesOf({ key: 'we-rasendoktor-de', advertiserId: 26999, retailer: 'Rasendoktor DE', currency: 'EUR',
  shop: shopOf('rasendoktor.de'), sites: ['ggw'], minPrice: 5, maxPrice: 600 });

export const displayName = name => noSale(clean(name)).trim();

// CLOSED (lessons L225, L267): Awin suspends the programme about Thu 3 Dec 2026 08:40 ("no longer interested", email of
// 26 Nov; chat 7, plan block «1/12 ~15:00»). Every product is rejected from now on; the 54 cards on GGW are hidden by
// tools/cleanup-rules/closed.mjs. If the programme comes back: CLOSED = '' (classifyOpen is the placement of 1 Dec 2026).
export const CLOSED = '3 Dec 2026: programme suspended by Awin (26999)';
export function classify(args) { return CLOSED ? { reject: `programme closed (${CLOSED})` } : classifyOpen(args); }

export function classifyOpen({ name, feedCategory = '' }) {
  const n = displayName(name);
  const t = `${n} ${feedCategory}`;
  if (!n) return { reject: 'no name' };
  if (/Herbic|Unkraut|Moosvernichter/i.test(t)) return { reject: 'weed killer (not listed)' };
  if (/Streuwagen|Streuer|Spreader|Outdoor Power/i.test(t)) return { site: 'ggw', siteCategory: 'Plants, Growing & Garden Care', subcategory: 'Lawn Spreaders', name: n };
  if (/Seeds|Samen|Rasensaat|Saatgut|Nachsaat/i.test(t)) return { site: 'ggw', siteCategory: 'Plants, Growing & Garden Care', subcategory: 'Seeds & bulbs', name: n };
  if (/Fertil|Dünger|Hydrogel|Bodenaktivator|Kalk/i.test(t)) return { site: 'ggw', siteCategory: 'Plants, Growing & Garden Care', subcategory: 'Plant feed', name: n };
  return { reject: 'not lawn feed, seed or a spreader' };
}
