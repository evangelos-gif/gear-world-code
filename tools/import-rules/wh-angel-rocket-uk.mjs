// Import rules for Angel and Rocket (Awin 40734, feed 85324, angelandrocket.com, pounds) on Kids' Gear World (wave H, chat 3,
// 3 Dec 2026, lessons L272). Approved by Awin (plan block «2/12 ~14:00» of chat 7); feed of 7,399 rows read on 3 Dec 2026
// (one row per size, 806 product pages, names such as "Girls White Piped Bow Dress | Angel & Rocket / 3 yrs").
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - Children's clothes and shoes only: the adult sizes of the "Family" knits (S, M, L ...) are not read at all.
//  - One card per product page (parent_product_id), at the lowest in-stock size price; the card name is the part before
//    " | " or " / " (no shop name, no size).
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-angel-rocket-uk',
  advertiserId: 40734,
  retailer: 'Angel and Rocket',
  currency: 'GBP',
  shop: /^https:\/\/(www\.)?angelandrocket\.com\//i,
  sites: ['kgw'],
  minPrice: 5,
  maxPrice: 300
};

export function displayBrand() { return 'Angel & Rocket'; }

const ADULT_SIZE = /\/\s*(?:XXS|XS|S|M|L|XL|XXL|\d?XL|\d{1,2}\s*-\s*\d{1,2}\s*UK|UK\s*\d{1,2})\s*$/i;
// A row in an adult size gives no columns at all, so the planner skips it while reading (a card never takes its price).
export function field(c, column) {
  if (ADULT_SIZE.test(column('product_name') || '')) return '';
  return column(c);
}

export function displayName(name) {
  return noSale(clean(String(name || '').split(' | ')[0].split(' / ')[0]));
}

export function classify({ name, feedCategory = '' }) {
  const n = clean(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const f = String(feedCategory || '');
  const cardName = displayName(n);
  const k = (cat, sub) => ({ site: 'kgw', siteCategory: cat, subcategory: sub, name: cardName });
  if (/shoes|sandals/i.test(f) || W(['shoes?', 'sandals?', 'boots?', 'trainers?', 'footwear']).test(n)) return k('Shoes', W(['boots?']).test(cardName) ? 'Winter Boots' : 'Shoes');
  if (/pyjama/i.test(f) || W(['pyjamas?', 'nightdress', 'nightie', 'dressing gown', 'robe']).test(cardName)) return k('Clothing', 'Nightwear & Loungewear');
  if (/baby accessories|blankets/i.test(f) || W(['hair ?(?:clips?|bands?|bows?)', 'headbands?', 'bags?', 'hats?', 'blankets?']).test(cardName)) return k('Accessories', 'Accessories');
  return k('Clothing', 'Clothing');
}
