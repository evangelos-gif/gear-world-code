// Import rules for Prydligt EU (Daisycon programme 18476 "Prydligt (EU)", prydligt.com, euros) on Men's Gear World —
// Priority B of «Λείπουν 28-11» (row 222), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 1,789 rows with English
// names of watches (Kompass, Nibosi, Philippe Palmer) and jewellery (Céleste, Tom Cole); the shop's page path says for whom
// ("mens-watches/...", "ladies-watches/...", "mens-accessories/...", "jewellery/..."). Listed in the B list under Home
// Gear World, but it is a watch and jewellery shop: Men's Gear World lists its men's watches and men's bracelets; the
// ladies' watches and the jewellery (Céleste, 18K gold necklaces and earrings) wait for Women's Gear World's line (L193).
// Its line: Denmark and Sweden (English names: the all view with «delivers to …», never the UK view; sites/_shared/wave-c.js).
import { legacyB, END } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wb-prydligt-eu', network: 'daisycon', advertiserId: 18476, retailer: 'Prydligt EU', site: 'mgw',
  shopUrl: 'https://prydligt.com/', minPrice: 15, maxPrice: 3000, maxPerSubcategory: 400,
  notUrl: [[/^https?:\/\/[^/]+\/(?:ladies-watches|jewellery|watch-tools|smart-watches)\//i, "ladies' watches, jewellery, tools or smart watches (not a men's watch; Women's Gear World's line waits, L193)"]],
  urlPlaces: [
    [/^https?:\/\/[^/]+\/mens-watches\//i, 'Watches', "Men's Watches"]
  ],
  places: [
    ["Men's Jewellery", 'Bracelets', END(['bracelet', 'bracelets', 'bangle'])],
    ["Men's Jewellery", 'Necklaces', END(['necklace', 'chain'])],
    ["Men's Jewellery", 'Jewellery', END(['ring', 'rings', 'cufflinks'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
