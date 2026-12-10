// Import rules for Norbreck Bathrooms UK (Adtraction programme 2052357672, norbreckbathrooms.co.uk) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 1,472 rows in pounds (numeric folders only): vanity units and basins, showers, taps and mixers,
// bathroom cabinets and mirrors, designer radiators. Toilets, baths, tiles and plumbing parts stay out (HGW does not list
// them, as Sanifun). The UK default.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const NOT = W(['toilets?', 'wc', 'cisterns?', 'pans?', 'bath', 'baths', 'bathtubs?', 'tiles?', 'wastes?', 'traps?', 'valves?', 'flush plates?', 'frames?', 'pipes?', 'brackets?', 'seats?']);
const S = hgwEnShop({
  key: 'we-norbreck-uk', network: 'adtraction', advertiserId: 2052357672, retailer: 'Norbreck Bathrooms UK', currency: 'GBP',
  shop: shopOf('norbreckbathrooms.co.uk'),
  minPrice: 20, maxPrice: 4000, maxPerSubcategory: 600,
  before: [['Home Appliances', 'Heater', W(['radiators?', 'towel rails?', 'towel warmers?'])],
    ['Bedding & Bath', 'Shower', W(['showers?', 'shower enclosures?', 'shower screens?', 'shower trays?', 'shower heads?', 'shower kits?', 'wet ?room screens?'])],
    ['Bedding & Bath', 'Tap', W(['taps?', 'mixers?', 'mixer taps?'])],
    ['Bedding & Bath', 'Bathroom Furniture', W(['vanity', 'vanity units?', 'basins?', 'washbasins?', 'cabinets?', 'drawer units?', 'furniture', 'mirrors?', 'mirrored'])]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  const n = S.displayName(args.name);
  if (NOT.test(n) && !/\b(basin|vanity|shower|radiator|mirror|cabinet)\b/i.test(n)) return { reject: 'toilet, bath, tile or plumbing part (not listed on HGW)' };
  return S.classify(args);
}
