// Import rules for Out at Home NL (Daisycon programme 16934, outathome.com) on Garden Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1568. Feed of 30 Nov 2026: 691 rows with Dutch names: above-ground pools, pool robots and covers, air beds,
// garden play tents and patio heaters. Spare parts ("Onderdelen") stay out. The Netherlands only, in Dutch (wave-d.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-outathome-nl', network: 'daisycon', advertiserId: 16934, retailer: 'Out at Home NL', site: 'ggw', language: 'nl',
  shopUrl: 'https://outathome.com/', minPrice: 10, maxPrice: 6000, maxPerSubcategory: 400,
  not: [[WORD(['onderdeel', 'onderdelen', 'pin', 'beam', 'pakking', 'o-ring', 'reserve', 'vervangings?']), 'a spare part'],
    // Bellus wall and fan heaters are for indoors (lessons L254: 8 went to «Patio Heaters» on 30 Nov 2026).
    [/bellus|wandverwarming|ventilatorkachel|elektrische kachel|binnen|wall heater|fan heater/i, 'an indoor heater, not a garden product']],
  places: [
    ['Garden Furniture & Outdoor Living', 'Pools & Hot Tubs', END(['zwembad', 'zwembaden', 'frame zwembad', 'opzetzwembad', 'spa', 'lay-z-spa', 'jacuzzi', 'bubbelbad'])],
    ['Garden Furniture & Outdoor Living', 'Pools & Hot Tubs', END(['zwembadrobot', 'stofzuiger', 'afdekzeil', 'zwembadverwarming', 'warmtepomp', 'zandfilter', 'filterpomp', 'ladder', 'luchtbed', 'zwemband'])],
    ['Garden Furniture & Outdoor Living', 'Patio Heaters & Fire Pits', END(['terrasverwarmer', 'heater', 'vuurkorf', 'vuurschaal'])],
    ['Garden Furniture & Outdoor Living', 'Garden Play', END(['speeltent', 'kinderspeeltent', 'speelhuis', 'zandbak', 'glijbaan', 'schommel', 'trampoline'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
