// Import rules for Agadon Designer Radiators UK (Adtraction programme 2039704268, agadondesignerradiators.co.uk) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 29 Nov 2026: 461 rows in pounds of designer radiators: glass picture radiators, vertical and horizontal designer
// radiators, infrared panels and towel radiators, all in stock. Radiator valves stay out (parts). The UK default.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const RADIATOR = W(['radiators?', 'heaters?', 'infrared', 'heating panels?', 'electric towel rails?', 'towel rails?', 'towel warmers?']);
const S = hgwEnShop({
  key: 'we-agadon-uk', network: 'adtraction', advertiserId: 2039704268, retailer: 'Agadon Designer Radiators UK', currency: 'GBP',
  shop: shopOf('agadondesignerradiators.co.uk'),
  minPrice: 40, maxPrice: 3000, maxPerSubcategory: 600,
  only: RADIATOR, onlyWhy: 'a valve or part, not a radiator',
  before: [['Home Appliances', 'Heater', RADIATOR]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  if (/\bvalves?\b|brackets?\b|thermostats?\b|\bthermostatic\b/i.test(String(args.name || ''))) return { reject: 'a valve or part, not a radiator' };
  const c = S.classify(args);
  // A radiator whose name has no radiator word ("Porta Electric - 1140 x 600 - White") is placed by its folder.
  if (/Radiators/i.test(String(args.feedCategory || '')) && (c.reject ? /no home place/.test(c.reject) : c.siteCategory !== 'Home Appliances')) return { site: 'hgw', siteCategory: 'Home Appliances', subcategory: 'Heater', name: S.displayName(args.name) };
  return c;
}
