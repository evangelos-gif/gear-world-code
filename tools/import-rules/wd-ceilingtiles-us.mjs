// Import rules for Decorative Ceiling Tiles US (Awin programme 88083, decorativeceilingtiles.net) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 21 Nov 2026: 3,908 rows in US dollars: ceiling tiles, ceiling medallions, backsplash kits, wall panels, corbels
// and brackets. In US dollars, so the US only (delivery line in sites/_shared/wave-d.js).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const WORDS = W(['ceiling medallions?', 'medallions?', 'ceiling tiles?', 'tiles?', 'backsplash(?: kit)?', 'wall panels?', 'glue-up', 'drop-in', 'tin tiles?', 'brackets?', 'corbels?', 'onlays?', 'appliques?', 'plinth blocks?', 'rosettes?']);
// The feed folder of every row is "... Wall & Ceiling Tile", so the test reads the card name only.
const ONLY = { test: s => WORDS.test(String(s).replace(/\s+Hardware > .*$/, '')) };
const S = hgwEnShop({
  key: 'wd-ceilingtiles-us', advertiserId: 88083, retailer: 'Decorative Ceiling Tiles US', currency: 'USD',
  shop: shopOf('decorativeceilingtiles.net'),
  minPrice: 5, maxPrice: 3000, maxPerSubcategory: 1500,
  cut: /\s+-?\s*#\S+\s*$/,
  before: [['Home Decor', 'Ceiling Medallion', W(['ceiling medallions?', 'medallions?'])],
    ['Home Decor', 'Wall & Ceiling Panels', W(['ceiling tiles?', 'tiles?', 'backsplash(?: kit)?', 'wall panels?', 'glue-up', 'drop-in', 'tin tiles?'])],
    ['Home Decor', 'Corbels & Brackets', W(['brackets?', 'corbels?', 'onlays?', 'appliques?', 'plinth blocks?', 'rosettes?'])]],
  only: ONLY,
  onlyWhy: 'not a ceiling tile, medallion, panel or bracket (moulding, adhesive, trim)',
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
