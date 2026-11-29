// Import rules for Verfuitverkoop.nl NL (Daisycon programme 21219 "Verfuitverkoop.nl", euros) on Construction Gear World — Priority B of «Λείπουν 28-11»
// (row 252), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 6,095 rows of paints, stains and oils with Dutch names ("Wixx Steigerhoutbeits UV+ Bosgroen 1L", "DCC PU Betonverf PRO Wit 10L") in two folders ("Lak en verf", "Beits").
// Construction Gear World has no paint group yet: they go to Site Equipment, in two new groups (L56) "Wood Stain & Oil"
// (stains, oils, impregnation) and "Paint & Coatings" (the rest: wall, wood, floor, concrete and metal paints, primers,
// varnishes), at most 400 each. Brushes, rollers, tape, thinners and cleaners stay out. Shown only in the Netherlands, in Dutch
// (sites/_shared/wave-c.js).
import { legacyB, END } from './lib/wave-b.mjs';

const SE = 'Site Equipment';
const S = legacyB({
  key: 'wb-verfuitverkoop-nl', network: 'daisycon', advertiserId: 21219, retailer: 'Verfuitverkoop.nl NL', site: 'cgw', language: 'nl',
  shopUrl: 'https://www.verfuitverkoop.nl/', minPrice: 5, maxPrice: 1500, maxPerSubcategory: 400,
  not: [[END(['kwast', 'kwasten', 'roller', 'rollers', 'tape', 'afplaktape', 'verdunner', 'reiniger', 'kit']), 'a painting tool or thinner (not paint)']],
  folder: false,
  places: [
    [SE, 'Wood Stain & Oil', END(['beits', 'houtbeits', 'steigerhoutbeits', 'tuinmeubelbeits', 'olie', 'houtolie', 'terrasolie', 'teakolie', 'impregneer', 'impregneermiddel'])]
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
