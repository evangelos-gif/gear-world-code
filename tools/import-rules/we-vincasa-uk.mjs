// Import rules for Vincasa UK (Daisycon programme 20839 "Vincasa (EU)", winerack-plus.com, pounds) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 21 Nov 2026: 126 rows in pounds of wine racks, wine fridges and bar accessories with English names; photos on
// www.winerack-plus.com. The UK default: no delivery line.
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'we-vincasa-uk', advertiserId: 20839, retailer: 'Vincasa UK', language: 'en', currency: 'GBP',
  shopUrl: 'https://www.winerack-plus.com/',
  minPrice: 8, maxPrice: 3000,
  pathPlaces: [[/Wine Racks|Cabinets & Storage/i, 'Storage & Organisation', 'Storage Rack'], [/Refrigerators|Wine Fridges|Kitchen Appliances/i, 'Home Appliances', 'Refrigerator'],
    [/Drinkware/i, 'Kitchen & Dining', 'Glassware'], [/Barware|Corkscrews|Beverage Tubs/i, 'Kitchen & Dining', 'Bar Accessories']],
  pathOnly: true, pathOnlyWhy: 'not a wine rack, wine fridge or bar accessory folder of the shop',
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
