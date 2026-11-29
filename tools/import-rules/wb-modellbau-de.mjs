// Import rules for Modellbau-Universe DE (Awin advertiser 17471, modellbau-universe.de, euros) on Kids' Gear World —
// Priority B of «Λείπουν 28-11» (row 172), chat 3, 29 Nov 2026 (lessons L248). Feed 81661 of 25 Nov 2026: 49,486 rows of a
// German scale-model shop in six folders: "Modellbausätze" (17,853 kits), "Modellbauzubehör" (20,528 parts: etched
// details, barrels, decals), "Farben & Werkzeuge" (8,703 paints, glues, brushes), "Modelleisenbahn" (2,261), "Vitrinen"
// and "Fertigmodelle". Kids' Gear World lists the kits, the finished models and the model railway (at most 400 a group);
// the spare parts, paints and display cases stay out (hobby supplies, not toys). Never a name with Nazi symbols or units.
// Shown only in Germany, in German (sites/_shared/wave-c.js).
import { legacyB, WORD, KT, shopOf } from './lib/wave-b.mjs';

const NAZI = WORD(['ss', 'waffen-ss', 'ss-panzer', 'hakenkreuz', 'swastika', 'hitler', 'nsdap', 'totenkopf', 'leibstandarte']);
const S = legacyB({
  key: 'wb-modellbau-de', advertiserId: 17471, retailer: 'Modellbau-Universe DE', site: 'kgw', language: 'de',
  hosts: ['modellbau-universe.de'], minPrice: 5, maxPrice: 600, maxPerSubcategory: 400,
  not: [[NAZI, 'a Nazi symbol or unit in the name (never on a card)'],
    [/(?:^|\|\s*)(?:Modellbauzubehör|Farben & Werkzeuge|Vitrinen)\s*$/iu, 'spare parts, paints or a display case (hobby supplies, not a toy)']],
  folderFirst: true,
  places: [
    [KT, 'Toy Trains & Train Sets', /^modelleisenbahn$/iu],
    [KT, 'Model Kits', /^(?:modellbausätze|fertigmodelle)$/iu]
  ]
});
export const RULES = S.RULES;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
