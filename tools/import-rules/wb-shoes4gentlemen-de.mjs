// Import rules for Shoes4Gentlemen DE (Daisycon programme 20915 "Shoes4Gentlemen (DACH)", shoes4gentlemen.de, euros) on
// Men's Gear World — Priority B of «Λείπουν 28-11» (row 230), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 525
// rows (one per size) of Italian leather shoes with German names ("Italienische Lederschuhe (134) - 46", "Chelsea Herren
// schwarz (300) - 44"), one folder ("Schuhe"), Daisycon's "gender_target" male 243 / female 282. Men's Gear World lists
// the men's shoes; the women's wait for Women's Gear World's line (L193). Shown only in Germany, in German
// (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const SHOE = END(['schuhe', 'schuh', 'stiefel', 'stiefeletten', 'stiefelette', 'chelsea', 'boots', 'sneaker', 'sneakers', 'loafer', 'loafers', 'budapester', 'derby', 'oxford',
  'monk', 'mokassin', 'mokassins', 'slipper', 'brogues', 'sandalen', 'pantoffeln']);

const S = legacyB({
  key: 'wb-shoes4gentlemen-de', network: 'daisycon', advertiserId: 20915, retailer: 'Shoes4Gentlemen DE', site: 'mgw', language: 'de',
  shopUrl: 'https://shoes4gentlemen.de/', minPrice: 30, maxPrice: 1500, maxPerSubcategory: 400, gender: 'male',
  cut: [/\s+[-–]\s+\d{2}(?:[.,]5)?\s*$/u],
  // "Dezent modisch (122)" says only the style: the card says it is a men's shoe (Daisycon's gender_target, a shoe shop).
  name: n => (SHOE.test(n) ? n : `${n} – Herrenschuh`),
  not: [[WORD(['damen', 'ballerinas', 'pumps', 'mules']), "a women's shoe (Women's Gear World's line waits, L193)"]],
  places: [
    ['Shoes', 'Boots', END(['stiefeletten', 'stiefelette', 'stiefel', 'boots', 'chelsea', 'schnürboots'])],
    ['Shoes', 'Trainers', END(['sneaker', 'sneakers', 'turnschuhe'])],
    ['Shoes', 'Slippers', END(['pantoffeln', 'pantoffel', 'hausschuhe'])],
    ['Shoes', 'Sandals', END(['sandalen', 'sandale'])],
    ['Shoes', 'Shoes', END(['schuhe', 'schuh', 'budapester', 'derby', 'derbys', 'oxford', 'oxfords', 'monk', 'loafer', 'loafers', 'mokassin', 'mokassins', 'halbschuhe',
      'slipper', 'brogues', 'klassiker'])]
  ],
  fallback: ['Shoes', 'Shoes']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
