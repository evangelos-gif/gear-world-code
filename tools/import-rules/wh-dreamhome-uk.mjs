// Import rules for Dream Home Store (Rakuten Advertising MID 54397, dreamhomestore.co.uk, pounds) on Home Gear World (wave H,
// chat 3, 3 Dec 2026, lessons L272). Approved by Rakuten on 3 Dec 2026 09:32 (plan block «Πέμ 3/12 ~13:15» of chat 7);
// catalogue of 3 Dec 2026: 1,296 rows on 316 product pages, all in stock (beds, chests of drawers, wardrobes, dining sets,
// TV units, shoe cabinets, desks and chairs).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - One card per product page, at the lowest in-stock option price; the place by the words of the name (lib/hgw-home.mjs,
//    the site's own subcategories, L56), else by the shop's category. Radiator accessories stay out.
import { homePlace, homeName } from './lib/hgw-home.mjs';
import { clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-dreamhome-uk',
  network: 'rakuten',
  advertiserId: 54397,
  retailer: 'Dream Home Store',
  currency: 'GBP',
  shop: /^https:\/\/(www\.)?dreamhomestore\.co\.uk\//i,
  sites: ['hgw'],
  minPrice: 15,
  maxPrice: 3000
};

const BY_FOLDER = [
  [/beds|bed frames/i, 'Furniture', 'Bed Frame'], [/dressers|storage chests/i, 'Furniture', 'Chest Of Drawers'],
  [/armoires|wardrobes/i, 'Furniture', 'Wardrobe'], [/dining chairs/i, 'Furniture', 'Dining Chair'],
  [/dining room tables|kitchen & dining room tables/i, 'Furniture', 'Dining Table'], [/dining furniture sets/i, 'Furniture', 'Dining Set'],
  [/bedside/i, 'Furniture', 'Bedside Table'], [/end tables/i, 'Furniture', 'Side Table'], [/coffee tables/i, 'Furniture', 'Coffee Table'],
  [/sideboards/i, 'Furniture', 'Sideboard'], [/tv stands|entertainment/i, 'Furniture', 'TV Unit'], [/bookcases|shelves/i, 'Furniture', 'Bookcase'],
  [/mattresses/i, 'Furniture', 'Mattress'], [/vanities/i, 'Furniture', 'Dressing Table'], [/benches/i, 'Furniture', 'Bench'],
  [/arm chairs|recliners|hanging chairs|^chair$/i, 'Furniture', 'Armchair'], [/shoe racks/i, 'Storage & Organisation', 'Shoe Storage']
];

export function classify({ name, feedCategory = '' }) {
  const n = noSale(clean(name));
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/radiator/i.test(feedCategory) || /radiator/i.test(n)) return { reject: 'radiator accessories (not furniture)' };
  const cardName = homeName(n);
  const p = homePlace(n);
  if (p) return { site: 'hgw', ...p, name: cardName };
  for (const [re, cat, sub] of BY_FOLDER) if (re.test(feedCategory)) return { site: 'hgw', siteCategory: cat, subcategory: sub, name: cardName };
  return { reject: 'no home place for the name' };
}
