// Import rules for 4kidsonly NL (Awin programme 83599, 4kidsonly.eu) on Kids' Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 14 Nov 2026: 7,393 rows of toys with short Dutch names and no folders ("Sluban Klassieke sportwagen", "Star Wars
// pluche - 18 cm", "RiDD skateboard 28\""). The shop's own words first, then the bol.com word lists of KGW (lib/bol-nl.mjs).
// Shown only in the Netherlands, in Dutch (sites/_shared/wave-d.js).
import { legacyB, END, WORD, KT, KA } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-4kidsonly-nl', advertiserId: 83599, retailer: '4kidsonly NL', site: 'kgw', language: 'nl',
  hosts: ['4kidsonly.eu'], minPrice: 3, maxPrice: 500, maxPerSubcategory: 400,
  places: [
    [KT, 'Building Sets', END(['bouwset', 'bouwsets', 'bouwpakket', 'bouwstenen', 'bouwblokken', 'constructieset'])],
    [KT, 'Building Sets', WORD(['sluban', 'lego', 'duplo', 'mega bloks', 'cobi'])],
    [KT, 'Soft Toys', END(['pluche', 'knuffel', 'knuffels', 'knuffeldier'])],
    [KT, 'Dolls & Accessories', END(['pop', 'poppen', 'poppenhuis', 'barbie'])],
    [KT, 'Jigsaw Puzzles', END(['puzzel', 'puzzels', 'legpuzzel'])],
    [KT, 'Board Games', END(['bordspel', 'spel', 'spellen', 'kaartspel'])],
    [KT, 'Ride-ons & Outdoor Toys', END(['skateboard', 'step', 'loopfiets', 'fiets', 'skelter', 'trampoline', 'zwembad', 'waterpistool', 'speelhuis'])],
    [KT, 'Toy Vehicles', END(['auto', 'sportwagen', 'vrachtwagen', 'trein', 'tractor', 'brandweerwagen', 'politieauto', 'racebaan'])],
    [KT, 'Arts & Crafts', END(['knutselset', 'tekenset', 'kleurboek', 'klei', 'verf', 'stiften'])],
    [KA, 'Bags & Backpacks', END(['rugzak', 'rugtas', 'schooltas', 'tas', 'trolley'])],
    [KA, 'Umbrellas', END(['paraplu'])]
  ],
  bol: true,
  fallback: [KT, 'Toys & Games']
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
export const rowInfo = S.rowInfo;
