// Import rules for Dr. Martens DE (Daisycon programme 15138 "Dr. Martens", drmartens.com, euros) on Men's Gear World —
// Priority B of «Λείπουν 28-11» (row 192), chat 3, 29 Nov 2026 (lessons L248). The overnight download of 28-29 Nov 2026 took
// the programme's feed per country (DAISYCON_15138_DE.csv.gz, 3,780 rows, one per size; "Dr. Martens Buzz Hi Wyoming Leder Stiefel in Braun, Größe: 41").
// Daisycon's "gender_target": male 2,0xx / female 1,302 / unisex 4xx. Men's Gear World lists the men's and unisex shoes,
// bags and card holders; the women's wait for Women's Gear World's line (L193); key rings, laces and shoe care stay out.
// Shown only in Germany, in German (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wb-drmartens-de', network: 'daisycon', advertiserId: 15138, retailer: 'Dr. Martens DE', site: 'mgw', language: 'de',
  shopUrl: 'https://www.drmartens.com/', file: 'DAISYCON_15138_DE.csv.gz', minPrice: 20, maxPrice: 800, maxPerSubcategory: 400, gender: 'male', brand: 'Dr. Martens',
  cut: [/,\s*Größe:?\s*\S+\s*$/iu],
  not: [[WORD(['schlüsselanhänger', 'keyring', 'schnürsenkel', 'balsam', 'pflege', 'einlegesohle', 'einlegesohlen', 'socken', 'damen']), 'a key ring, laces, shoe care, socks or a women\'s product (not on Men\'s Gear World)']],
  places: [
    ['Bags & Accessories', 'Wallets & Purses', END(['kartenhalter', 'geldbörse', 'portemonnaie', 'cardholder', 'brieftasche'])],
    ['Bags & Accessories', 'Bags', END(['tasche', 'taschen', 'rucksack', 'rucksäcke', 'tote bag', 'bag', 'umhängetasche'])],
    ['Shoes', 'Boots', END(['stiefeletten', 'stiefelette', 'stiefel', 'boots', 'chelsea', 'schnürstiefel'])],
    ['Shoes', 'Trainers', END(['sneaker', 'sneakers'])],
    ['Shoes', 'Sandals', END(['sandalen', 'sandale', 'slides', 'slide', 'mules', 'clogs'])],
    ['Shoes', 'Shoes', END(['schuhe', 'schuh', 'halbschuhe', 'loafer', 'loafers', 'mary jane', 'oxford', 'oxfords', 'derby', 'mokassin', 'brogues', 'pennyloafer', 'pennyloafers'])]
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
