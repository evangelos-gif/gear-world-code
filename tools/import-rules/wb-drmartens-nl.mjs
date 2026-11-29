// Import rules for Dr. Martens NL (Daisycon programme 15138 "Dr. Martens", drmartens.com, euros) on Men's Gear World —
// Priority B of «Λείπουν 28-11» (row 192), chat 3, 29 Nov 2026 (lessons L248). The overnight download of 28-29 Nov 2026 took
// the programme's feed per country (DAISYCON_15138_NL.csv.gz, 3,780 rows, one per size; "Dr. Martens 1460 Cappers Klassiek Kalfsleren Veterlaarzen in Rood, Grootte: 38").
// Daisycon's "gender_target": male 2,0xx / female 1,302 / unisex 4xx. Men's Gear World lists the men's and unisex shoes,
// bags and card holders; the women's wait for Women's Gear World's line (L193); key rings, laces and shoe care stay out.
// Shown only in the Netherlands, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wb-drmartens-nl', network: 'daisycon', advertiserId: 15138, retailer: 'Dr. Martens NL', site: 'mgw', language: 'nl',
  shopUrl: 'https://www.drmartens.com/', file: 'DAISYCON_15138_NL.csv.gz', minPrice: 20, maxPrice: 800, maxPerSubcategory: 400, gender: 'male', brand: 'Dr. Martens',
  cut: [/,\s*Grootte:?\s*\S+\s*$/iu],
  not: [[WORD(['sleutelhanger', 'keyring', 'veters', 'balsem', 'verzorging', 'inlegzool', 'inlegzolen', 'sokken', 'dames']), 'a key ring, laces, shoe care, socks or a women\'s product (not on Men\'s Gear World)']],
  places: [
    ['Bags & Accessories', 'Wallets & Purses', END(['kaarthouder', 'pasjeshouder', 'portemonnee', 'cardholder'])],
    ['Bags & Accessories', 'Bags', END(['tas', 'tassen', 'rugzak', 'rugzakken', 'handtas', 'tote bag', 'bag', 'schoudertas'])],
    ['Shoes', 'Boots', END(['laarzen', 'laars', 'veterlaarzen', 'enkellaarzen', 'boots', 'chelsea', 'chelsea boots'])],
    ['Shoes', 'Trainers', END(['sneaker', 'sneakers'])],
    ['Shoes', 'Sandals', END(['sandalen', 'sandaal', 'slides', 'slippers', 'mules', 'klompen', 'clogs'])],
    ['Shoes', 'Shoes', END(['schoenen', 'schoen', 'loafers', 'pennyloafers', 'mary jane', 'oxfords', 'derby', 'mocassins', 'brogues'])]
  ],
  fallback: ['Shoes', 'Shoes']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const feedFiles = S.feedFiles;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
