// Import rules for DSBO24 DE (Daisycon programme 20858) on Kids' Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1551. Feed of 30 Nov 2026: 1,916 rows with German names: school bags and their sets (Schulranzen,
// Schulrucksack), pencil cases, sports bags; its Christmas lights and decorations stay out. Germany only, in German.
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-dsbo24-de', network: 'daisycon', advertiserId: 20858, retailer: 'DSBO24 DE', site: 'kgw', language: 'de',
  shopUrl: 'https://www.dsbo24.de/', minPrice: 5, maxPrice: 400, maxPerSubcategory: 600,
  not: [[WORD(['lichterkette', 'weihnachten', 'dekoration', 'led']), 'Christmas lights or decoration (not a kids product)']],
  places: [
    ['School & Backpacks', 'School Bags', END(['schulranzen', 'schulrucksack', 'schulrucksack-set', 'schulranzen-set', 'ranzen', 'rucksack', 'kinderrucksack', 'kindergartenrucksack'])],
    ['School & Backpacks', 'Pencil Cases', END(['mäppchen', 'maxi-mäppchen', 'federmäppchen', 'schlamperbox', 'etui'])],
    ['School & Backpacks', 'Sports Bags', END(['sportbeutel', 'sporttasche', 'turnbeutel'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
