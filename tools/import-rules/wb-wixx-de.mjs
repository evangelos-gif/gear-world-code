// Import rules for Wixx Coatings DE (Daisycon programme 21467 "Wixx Coatings", euros) on Construction Gear World — Priority B of «Λείπουν 28-11»
// (row 252), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 3,357 rows of the shop's own paints, stains and oils with German names ("Wixx PU 250 Betonfarbe Innen & Außen - RAL 7016", "Wixx Zaunöl UV+ - Grau - 5L") in two folders ("Lacke & Beschichtungen", "Farbstoffe").
// Construction Gear World has no paint group yet: they go to Site Equipment, in two new groups (L56) "Wood Stain & Oil"
// (stains, oils, impregnation) and "Paint & Coatings" (the rest: wall, wood, floor, concrete and metal paints, primers,
// varnishes), at most 400 each. Brushes, rollers, tape, thinners and cleaners stay out. Shown only in Germany, in German
// (sites/_shared/wave-c.js).
import { legacyB, END } from './lib/wave-b.mjs';

const SE = 'Site Equipment';
const S = legacyB({
  key: 'wb-wixx-de', network: 'daisycon', advertiserId: 21467, retailer: 'Wixx Coatings DE', site: 'cgw', language: 'de',
  shopUrl: 'https://www.wixxcoatings.com/', minPrice: 5, maxPrice: 1500, maxPerSubcategory: 400,
  not: [[END(['pinsel', 'rolle', 'farbrolle', 'klebeband', 'verdünner', 'reiniger']), 'a painting tool or thinner (not paint)']],
  folder: false,
  places: [
    [SE, 'Wood Stain & Oil', END(['beize', 'holzbeize', 'zaunbeize', 'gartenbeize', 'douglasbeize', 'gartenhausbeize', 'öl', 'holzöl', 'zaunöl', 'decköl', 'terrassenöl', 'imprägnierung', 'lasur', 'holzlasur'])]
  ],
  fallback: [SE, 'Paint & Coatings']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
// A paint shop: every product is paint unless its name says stain or oil, so "Paint & Coatings" is not a doubt here.
export function classify(args) {
  const c = S.classify(args);
  return c.reject ? c : { site: c.site, siteCategory: c.siteCategory, subcategory: c.subcategory, name: c.name };
}
