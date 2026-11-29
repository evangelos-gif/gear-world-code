// Import rules for Van Arendonk NL (Daisycon programme 11852 "Van Arendonk (NL)", vanarendonk.nl, euros) on Men's Gear
// World — Priority B of «Λείπουν 28-11» (row 250), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 21,049 rows (one
// per size) of a Dutch shoe shop; the names give only the brand, the model and the colour ("4b12 4b12 Play.New Multi -
// Bruin - maat 42"), the description says what it is ("De 4B12 Play.New-U1006 herensneaker ..."). Daisycon's
// "gender_target": male 7,075 / female 13,897. Men's Gear World lists the men's shoes and the few men's T-shirts; the
// women's wait for Women's Gear World's line (L193). Van Arendonk BE waits (same products, its delivery page first).
// Shown only in the Netherlands, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wb-vanarendonk-nl', network: 'daisycon', advertiserId: 11852, retailer: 'Van Arendonk NL', site: 'mgw', language: 'nl',
  shopUrl: 'https://www.vanarendonk.nl/', minPrice: 30, maxPrice: 1500, maxPerSubcategory: 400, gender: 'male',
  cut: [/\s+[-–]\s+maat\s+\S+\s*$/iu],
  // "4b12 4b12 Play.New Multi" -> "4b12 Play.New Multi" (the feed repeats the brand).
  name: n => n.replace(/^(\S+(?:\s\S+){0,2}?)\s+\1(?=\s)/iu, '$1'),
  not: [[/(?:^|\|\s*)Accesoires\s*$/iu, 'not shoes (a clothing accessory of the shop)'], [WORD(['dames', 'damesschoen', 'damessneaker']), "a women's shoe (Women's Gear World's line waits, L193)"]],
  folder: false,
  description: true,
  places: [
    ['Shoes', 'Boots', END(['boot', 'boots', 'laars', 'laarzen', 'enkellaars', 'enkellaarzen', 'chelsea boot', 'veterboot', 'veterboots'])],
    ['Shoes', 'Trainers', END(['sneaker', 'sneakers', 'herensneaker', 'herensneakers'])],
    ['Shoes', 'Sandals', END(['sandaal', 'sandalen', 'slippers', 'slipper'])],
    ['Shoes', 'Slippers', END(['pantoffel', 'pantoffels', 'sloffen'])],
    ['Clothing', 'T-Shirts', END(['t-shirt', 't-shirts', 'polo', 'polo\'s'])],
    ['Clothing', 'Shirts', END(['overhemd', 'overhemden'])],
    ['Shoes', 'Shoes', END(['veterschoen', 'veterschoenen', 'mocassin', 'mocassins', 'loafer', 'loafers', 'brogue', 'brogues', 'derby', 'derbies', 'instapper',
      'instappers', 'schoen', 'schoenen', 'herenschoen', 'herenschoenen'])]
  ],
  fallback: ['Shoes', 'Shoes']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
