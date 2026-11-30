// Import rules for Bioetanol-chimeneas ES (Daisycon programme 20104) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 22 Nov 2026: 2,039 rows of the Spanish shop of the bioethanol fireplace company already on HGW in DE and NL (bioethanol, electric and hybrid fireplaces, heaters), Spanish names, English folders. Garden fires, barbecue tools and spare parts stay out. Shown only in Spain, in Spanish.
// The retailer name is the shop's delivery line in sites/_shared/wave-d.js (shown only where the shop delivers, in its language).
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-bioetanol-es', advertiserId: 20104, retailer: 'Bioetanol-chimeneas ES', language: 'es',
  shopUrl: 'https://www.bioetanol-chimeneas.es/',
  minPrice: 20, maxPrice: 5000, maxPerSubcategory: 1000,
  fallback: ['Home Decor', 'Fireplaces'],
  cut: /\s+\|\s+.*$/,
  notPath: /Outdoor|Garden|Brazier|Fire bowl|BBQ|Skewers|Spare parts|^Cover|Biopejs/i, notPathWhy: 'garden or outdoor fire, barbecue or spare part (not an HGW fireplace)',
  pathPlaces: [[/Heater/i, 'Home Appliances', 'Heater'], [/Fireplace|Fire place|Burner|Glass|Mantel|Opti-myst|Tables with fireplace/i, 'Home Decor', 'Fireplaces']],
  pathOnly: true, pathOnlyWhy: 'not in a fireplace or heater folder of the shop',
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
