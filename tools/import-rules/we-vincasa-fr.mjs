// Import rules for Vincasa FR (Daisycon programme 20838, etagere-a-vin.fr) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 21 Nov 2026: 131 rows of wine racks, wine fridges and bar accessories with French names (the French shop of
// Vincasa DE, already on HGW); photos on www.etagere-a-vin.fr. France only, in French (sites/_shared/wave-e.js).
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'we-vincasa-fr', advertiserId: 20838, retailer: 'Vincasa FR', language: 'fr',
  shopUrl: 'https://www.etagere-a-vin.fr/',
  minPrice: 8, maxPrice: 3000,
  pathPlaces: [[/Étagères|Etagères|Armoires et meubles de rangement/i, 'Storage & Organisation', 'Storage Rack'], [/Réfrigérateurs/i, 'Home Appliances', 'Refrigerator'],
    [/Verres|Gobelets/i, 'Kitchen & Dining', 'Glassware'], [/Bar|Tire-bouchon|Seaux/i, 'Kitchen & Dining', 'Bar Accessories']],
  pathOnly: true, pathOnlyWhy: 'not a wine rack, wine fridge or bar accessory folder of the shop',
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
