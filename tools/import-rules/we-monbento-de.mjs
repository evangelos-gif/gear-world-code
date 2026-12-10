// Import rules for Monbento DE (Awin programme 17531, monbento.de) on Home Gear World.
// «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7 (1 Dec 2026: the approved shops not yet in), chat 3, 1 Dec 2026, list tools/massive/wave-e-1201.json (lessons L259).
// Feed of 22 Nov 2026: 178 rows of lunch boxes, bento boxes, insulated bottles, lunch bags and cutlery sets with German
// names. Germany only, in German (sites/_shared/wave-e.js).
import { hgwEuShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEuShop({
  key: 'we-monbento-de', advertiserId: 17531, retailer: 'Monbento DE', language: 'de',
  shop: shopOf('monbento.de', 'monbento.com'),
  minPrice: 5, maxPrice: 300,
  pathPlaces: [[/Flasche/i, 'Kitchen & Dining', 'Drinkware'], [/Besteck/i, 'Kitchen & Dining', 'Cutlery'],
    [/Lunchbox|Bento|Lunch-Tasche|Saucedöschen|Set/i, 'Kitchen & Dining', 'Food Storage']],
  pathOnly: true, pathOnlyWhy: 'a spare part or accessory folder of the shop',
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
