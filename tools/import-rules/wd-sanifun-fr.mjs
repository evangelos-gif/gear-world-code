// Import rules for Sanifun - Online-Sanitair FR (Daisycon programme 14263) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 22 Nov 2026: 4,580 rows of the French shop of Sanifun (already on HGW in NL): showers and shower trays, taps,
// bathroom furniture and mirrors, washbasins, radiators, bathroom accessories; French names and folders. Toilets, baths, spa
// panels, installation parts and the folder "Default Category" stay out. Shown only in France, in French.
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-sanifun-fr', advertiserId: 14263, retailer: 'Sanifun - Online-Sanitair FR', language: 'fr',
  shopUrl: 'https://www.online-sanitair.com/',
  minPrice: 10, maxPrice: 3000, maxPerSubcategory: 1500,
  cut: /\.$/,
  notPath: /Toilette|\bWC\b|Baignoire|Default Category|Spa panel|Matériel d'installation|Siphon|Bonde/i, notPathWhy: 'toilet, bath, spa panel or installation part (not listed on HGW)',
  pathPlaces: [[/Robinet/i, 'Bedding & Bath', 'Tap'], [/Douche/i, 'Bedding & Bath', 'Shower'], [/Meuble de salle de bains|Miroir/i, 'Bedding & Bath', 'Bathroom Furniture'],
    [/Lavabo/i, 'Bedding & Bath', 'Bathroom Furniture'], [/Chauffage|Radiateur/i, 'Home Appliances', 'Heater'], [/Accessoires/i, 'Bedding & Bath', 'Bathroom Accessories']],
  pathOnly: true, pathOnlyWhy: 'not in a bathroom folder of the shop',
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
