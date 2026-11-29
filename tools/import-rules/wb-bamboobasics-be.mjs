// Import rules for Bamboo Basics BE (Daisycon programme 16649 "Bamboo Basics (INT)", bamboobasics.com, euros) on Men's Gear
// World — Priority B of «Λείπουν 28-11» (row 183), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 969 rows (one per
// size) of bamboo underwear, socks, T-shirts and loungewear with Dutch names, each line named after a first name
// ("Boxershorts Rico (3-pack) - Petrol", "Seamless Padded Bra Fleur - Rood"); Daisycon gives no gender. The men's lines are
// the shop's own men's names below (bamboobasics.com "Heren", read in the feed's descriptions on 29 Nov 2026): only they go
// to Men's Gear World; the women's and children's wait for their sites' lines. The place comes from the bol.com Dutch
// fashion words (lib/bol-nl.mjs). Shown only in Belgium, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const MEN_LINES = WORD(['rico', 'jack', 'liam', 'kay', 'ruben', 'velo', 'vance', 'ray', 'ralph', 'rolf', 'mike', 'boas', 'james', 'stef', 'toby', 'tyson',
  'nolan', 'nino', 'vigo', 'vinn', 'reno', 'dean', 'beau']);
const S = legacyB({
  key: 'wb-bamboobasics-be', network: 'daisycon', advertiserId: 16649, retailer: 'Bamboo Basics BE', site: 'mgw', language: 'nl',
  shopUrl: 'https://bamboobasics.com/', minPrice: 10, maxPrice: 300, maxPerSubcategory: 400, brand: 'Bamboo Basics',
  not: [[(all, raw) => !MEN_LINES.test(raw), "a women's or children's line of the shop (only Men's Gear World has a line for it)"]],
  places: [
    ['Clothing', 'Underwear', END(['boxershorts', 'boxershort', 'slips', 'slip', 'trunk', 'trunks', 'singlet', 'singlets', 'onderhemd'])],
    ['Clothing', 'Socks', END(['sokken', 'sneakersokken', 'enkelsokken'])],
    ['Clothing', 'T-Shirts', END(['t-shirts', 't-shirt', 'longsleeve'])],
    ['Clothing', 'Nightwear', END(['pyjama', 'pyjama set', 'lounge broek', 'loungebroek'])]
  ],
  bol: true
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
