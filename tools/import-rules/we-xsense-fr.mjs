// Import rules for X-Sense FR (CJ advertiser 7286313, fr.x-sense.com, EUR) on Home Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// One CJ catalogue holds X-Sense's US (dollars), German, French and EU shops (euros). This key takes only the rows of the
// FR shop (brand X-Sense FR in the feed): smoke, heat and combination alarms to Smart Home > Smoke Alarm, carbon monoxide
// alarms to Smart Home > CO Alarm. Delivery page of chat 7 (US + EU except CY, MT, BE, NL, LU): line FR in
// sites/_shared/wave-f.js. Base stations, mounts and spare batteries stay out (parts).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-xsense-fr', network: 'cj', advertiserId: 7286313, retailer: 'X-Sense FR', currency: 'EUR',
  shop: shopOf('fr.x-sense.com'), sites: ['hgw'], minPrice: 10, maxPrice: 600, maxPerSubcategory: 300 });

const BRANDS = /^(X-Sense FR)$/i;
export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name, brand = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (!BRANDS.test(String(brand || '').trim())) return { reject: 'another X-Sense shop (other country)' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(base ?station|mount(ing)? (plate|bracket)|batter(y|ies)|ersatz|remplacement|replacement)\b/i.test(n)) return { reject: 'part or accessory' };
  if (/\b(co|carbon monoxide|kohlenmonoxid\w*|monoxyde)\b/i.test(n) && !/\b(smoke|rauch|fum[ée]e|combination|kombi)\b/i.test(n)) return { site: 'hgw', siteCategory: 'Smart Home', subcategory: 'CO Alarm', name: n };
  if (/\b(smoke|heat|rauch\w*|hitze\w*|fum[ée]es?|chaleur|alarms?|melder|d[ée]tecteurs?|combination|kombi\w*)\b/i.test(n)) return { site: 'hgw', siteCategory: 'Smart Home', subcategory: 'Smoke Alarm', name: n };
  return { reject: 'not an alarm' };
}
