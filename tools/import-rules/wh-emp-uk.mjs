// Import rules for EMP UK (Awin 11298, feed 85874, emp.co.uk, pounds) on Men's Gear World (wave H, chat 3, 3 Dec 2026, lessons
// L272). Approved by Awin (plan block «1/12 ~14:00» of chat 5); feed 85874 (60,182 rows on 2 Dec 2026, Google categories,
// names such as "Motörhead T-shirt - England - S to 5XL - for Men - black"); the other two EMP feeds (43053, 43055) have
// the same products without "for Men"/"for Women" in the name, so only 85874 is read.
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - Only what the name says is "for Men" (29,811 rows): women's stay out (L193, chat 4's lines), music (LPs, CDs),
//    costumes, skirts and the unmarked rows too. One card per style (parent_product_id), at the lowest in-stock price.
//  - The card name without sizes, "for Men", the colour and "EMP Exclusive Merchandise!"; at most 2,500 cards per
//    subcategory (L164), so band T-shirts do not bury the site's other shops.
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-emp-uk',
  advertiserId: 11298,
  retailer: 'EMP UK',
  currency: 'GBP',
  shop: /^https:\/\/www\.emp\.co\.uk\//i,
  sites: ['mgw'],
  minPrice: 8,
  maxPrice: 400,
  maxPerSubcategory: 2500
};

export function feedFiles(archive) { return [`${archive}/AWIN_11298_85874.csv.gz`, `${archive}/AWIN_11298_85874.csv`]; }

export function displayName(name) {
  return noSale(clean(String(name || '')
    .replace(/\s*-\s*EMP Exclusive Merchandise!?\s*$/i, '')
    .replace(/\s*-\s*for (?:Men|Women|Unisex)\b.*$/i, '')
    .replace(/\s*-\s*(?:[A-Z0-9]{1,4}|W\d+L\d+|\d+(?:\.\d)?) to (?:[A-Z0-9]{1,4}|W\d+L\d+|\d+(?:\.\d)?)\s*$/i, '')
    .replace(/\s*-\s*(?:One size|Onesize)\s*$/i, '')));
}

function place(cat, n) {
  const c = sub => ({ siteCategory: 'Clothing', subcategory: sub });
  const a = sub => ({ siteCategory: 'Bags & Accessories', subcategory: sub });
  if (/> shoes/i.test(cat)) return { siteCategory: 'Shoes', subcategory: W(['boots?']).test(n) ? 'Boots' : W(['trainers?', 'sneakers?']).test(n) ? 'Trainers' : W(['sandals?', 'flip-?flops?']).test(n) ? 'Sandals' : W(['slippers?']).test(n) ? 'Slippers' : 'Shoes' };
  if (/> hats/i.test(cat)) return a('Hats');
  if (/scarves/i.test(cat)) return a('Scarves');
  if (/belts/i.test(cat)) return a('Belts');
  if (/wallets/i.test(cat)) return a('Wallets & Purses');
  if (/jewelry > necklaces/i.test(cat)) return { siteCategory: "Men's Jewellery", subcategory: 'Necklaces' };
  if (/jewelry > bracelets/i.test(cat)) return { siteCategory: "Men's Jewellery", subcategory: 'Bracelets' };
  if (/underwear slips|underwear/i.test(cat) && !/socks$/i.test(cat)) return c('Underwear');
  if (/socks/i.test(cat)) return c('Socks');
  if (/sleepwear|loungewear/i.test(cat)) return c('Nightwear');
  if (/swimwear|> shorts/i.test(cat) || W(['shorts', 'swim shorts', 'board shorts']).test(n)) return c('Shorts');
  if (/coats & jackets|> vests|> outerwear/i.test(cat) || W(['jackets?', 'windbreaker', 'parka', 'coat', 'vest', 'gilet']).test(n)) return c('Jackets');
  if (/> pants/i.test(cat)) return W(['jeans']).test(n) ? c('Jeans') : c('Trousers');
  if (W(['hoodies?', 'hoodie jacket', 'hooded']).test(n)) return c('Hoodies');
  if (W(['sweatshirts?', 'sweater', 'jumper', 'knitted']).test(n)) return W(['knitted', 'jumper']).test(n) ? c('Knitwear') : c('Sweatshirts');
  if (W(['shirts?']).test(n) && !W(['t-?shirts?', 'long-sleeved top', 'tank ?top']).test(n)) return c('Shirts');
  if (/shirts & tops|activewear/i.test(cat)) return c('T-Shirts');
  return null;
}

export function classify({ name, feedCategory = '' }) {
  const raw = clean(name);
  if (!raw) return { reject: 'no name' };
  if (SERVICE.test(raw)) return { reject: 'gift card or service' };
  if (!/\s-\s*for Men\b/i.test(raw)) return { reject: /\s-\s*for Women\b/i.test(raw) ? "women's (L193: chat 4's lines)" : 'not marked "for Men"' };
  if (/^media\b|costumes|skirts|overalls/i.test(feedCategory)) return { reject: 'music, costumes, skirts or overalls' };
  const n = displayName(raw);
  const p = place(feedCategory, n);
  if (!p) return { reject: 'no place for this folder on MGW' };
  return { site: 'mgw', ...p, name: n };
}
