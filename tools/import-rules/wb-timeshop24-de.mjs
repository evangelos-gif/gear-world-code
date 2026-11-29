// Import rules for Timeshop24 DE (Awin advertiser 14609, timeshop24.de, euros) on Men's Gear World — Priority B of
// «Λείπουν 28-11» (row 175), chat 3, 29 Nov 2026 (lessons L248). Feed 33677 of 26 Nov 2026: 8,279 rows with German names
// in the shop's folders "Armbanduhr" (7,076), "Armband", "Ring", "Ohrringe", "Kette", "Uhrenarmband", "Uhrenbeweger",
// "Uhrenbox", "Wecker", "Wanduhr" ("CASIO LCW-M100DSE-1AER Funk-Solar Herrenuhr 40mm 5ATM"), as tools/import-rules/
// uhrcenter.mjs reads its German twin. Men's Gear World lists the men's and unisex watches and the men's jewellery; the
// women's watches and jewellery ("Damenuhr", "Damenring") wait for Women's Gear World's line (L193); straps, winders,
// boxes and clocks stay out. Shown only in Germany, in German (sites/_shared/wave-c.js).
import { legacyB, WORD, END } from './lib/wave-b.mjs';

const MEN = /herren|männer|\bmen'?s\b|für ihn/iu;
const WOMEN = /damen|frauen|\bladies\b|\bwomen'?s\b|für sie|mädchen/iu;
const KIDS = /kinder|\bkids?\b|jungen|mädchen|\bbaby\b/iu;
const S = legacyB({
  key: 'wb-timeshop24-de', advertiserId: 14609, retailer: 'Timeshop24 DE', site: 'mgw', language: 'de',
  hosts: ['timeshop24.de'], minPrice: 15, maxPrice: 6000, maxPerSubcategory: 400,
  not: [[(all, raw) => KIDS.test(raw), "a children's watch or jewellery (not on Men's Gear World)"],
    [(all, raw) => WOMEN.test(raw) && !MEN.test(raw), "a women's watch or jewellery (Women's Gear World's line waits, L193)"],
    [/(?:^|\|\s*)(?:Uhrenarmband|Uhrenbeweger|Uhrenbox|Wecker|Wanduhr|Tischuhr|Charm)\s*$/iu, 'a strap, winder, box, clock or charm (not a watch or jewellery)'],
    [END(['uhrenarmband', 'uhrenbeweger', 'uhrenbox', 'wecker', 'wanduhr', 'tischuhr']), 'a strap, winder, box, clock or charm (not a watch or jewellery)']],
  folderFirst: true,
  places: [
    ['Watches', "Men's Watches", /^(?:armbanduhr|taschenuhr)$/iu, MEN],
    ['Watches', 'Unisex Watches', /^(?:armbanduhr|taschenuhr)$/iu],
    ["Men's Jewellery", 'Bracelets', /^(?:armband|fußkettchen)$/iu, MEN],
    ["Men's Jewellery", 'Necklaces', /^kette$/iu, MEN],
    ["Men's Jewellery", 'Jewellery', /^(?:ring|ohrringe)$/iu, MEN]
  ],
  unplacedWhy: "jewellery not said to be for men (Women's Gear World's line waits, L193)"
});
export const RULES = S.RULES;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
