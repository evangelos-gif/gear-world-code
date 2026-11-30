// Import rules for Planet Puzzles DE (Daisycon programme 20850, planet-puzzles.de) on Kids' Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1553. Feed of 30 Nov 2026: 5,866 jigsaw puzzles with German names, one folder ("Puzzles"). The programme is
// for DACH, but Austria and Switzerland would be new view groups of KGW (L199): Germany only, in German (wave-d.js).
import { legacyB, END } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-planetpuzzles-de', network: 'daisycon', advertiserId: 20850, retailer: 'Planet Puzzles DE', site: 'kgw', language: 'de',
  shopUrl: 'https://www.planet-puzzles.de/', minPrice: 5, maxPrice: 300, maxPerSubcategory: 2000,
  places: [['Toys & Games', 'Jigsaw Puzzles', END(['puzzle', 'puzzles', 'teile', 'puzzleteile'])]],
  fallback: ['Toys & Games', 'Jigsaw Puzzles']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
