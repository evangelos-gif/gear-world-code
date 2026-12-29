// Rit Concept (Awin advertiser 131305, feed 120246, ritconcept.com, pounds) on Home Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Feed of 22 Dec 2026: 4,997 rows, one per size and colour, of 1,004 pages (4,470 in stock): sofas, dining tables, chairs, desks,
// beds, rugs, with Google folders. Outdoor furniture and fabric swatches («Textiles > Fabric», from £0.10) stay out.
// One card per page, at its lowest in-stock price. A UK shop: the default is GB, no delivery line.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wl-ritconcept-uk', advertiserId: 131305, retailer: 'Rit Concept', currency: 'GBP', shop: shopOf('ritconcept.com'),
  minPrice: 20, maxPrice: 14000, maxPerSubcategory: 500, cut: /\s+-\s+[^-]*$/, joinSameName: true
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  if (/Fabric|Outdoor|Swatch/i.test(`${args.feedCategory || ''} ${args.name || ''}`) && /Textiles|Outdoor|swatch/i.test(`${args.feedCategory || ''} ${args.name || ''}`)) return { reject: 'fabric swatch or outdoor furniture' };
  if (/beanbag|sample|swatch|display\)|damaged|\bservice\b|free gift/i.test(args.name || '')) return { reject: 'sample, display piece, service or bean bag' };
  return S.classify(args);
}
