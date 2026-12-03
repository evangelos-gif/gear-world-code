// Import rules for Didriksons UK (Awin 127569, feed 115771, didriksons.com/uk, pounds) on Men's and Kids' Gear World (wave H,
// chat 3, 3 Dec 2026, lessons L272). Approved by Awin (plan block «2/12 ~14:00» of chat 7); feed of 7,015 rows read on
// 3 Dec 2026 (Awin refresh 2 Dec, one row per colour and size, 399 styles).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - The shop's folder decides: "Men > ..." -> MGW, "Kids > ..." and "Youths > ..." -> KGW. "Women > ..." stays out (L193:
//    the women's lines are chat 4's, plan block «2/12 ~14:00»). "Archive Sale > Men/Kids" by the name ("Men's", "Kids").
//  - One card per style (parent_product_id), at the lowest in-stock price. No sale words on a card (L107).
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-didriksons-uk',
  advertiserId: 127569,
  retailer: 'Didriksons UK',
  currency: 'GBP',
  shop: /^https:\/\/www\.didriksons\.com\/uk\//i,
  sites: ['mgw', 'kgw'],
  minPrice: 8,
  maxPrice: 600
};

export function displayBrand() { return 'Didriksons'; }

const KIDS_NAME = W(["kid'?s", 'kids', 'youth', "youth'?s", 'junior', 'baby', 'children']);
const MEN_NAME = W(["men'?s", 'men']);

function who(folder, name) {
  if (/^women\b/i.test(folder)) return 'women';
  if (/^men\b/i.test(folder)) return 'men';
  if (/^(kids|youths?)\b/i.test(folder)) return 'kids';
  if (KIDS_NAME.test(name)) return 'kids';
  if (MEN_NAME.test(name) && !/women/i.test(name)) return 'men';
  return '';
}

function menPlace(f, n) {
  const c = (sub) => ({ site: 'mgw', siteCategory: 'Clothing', subcategory: sub });
  const a = (sub) => ({ site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: sub });
  if (/rubber boots/i.test(f) || W(['boots?', 'wellies', 'wellingtons?']).test(n)) return { site: 'mgw', siteCategory: 'Shoes', subcategory: 'Boots' };
  if (/hats|caps/i.test(f) || W(['beanie', 'hats?', 'caps?', 'headband', 'sou.?wester']).test(n)) return a('Hats');
  if (/gloves/i.test(f) || W(['gloves?', 'mittens?']).test(n)) return a('Gloves');
  if (/scarves/i.test(f) || W(['scarf', 'neck ?gaiter', 'tube']).test(n)) return a('Scarves');
  if (/shorts/i.test(f) || W(['shorts']).test(n)) return c('Shorts');
  if (/bottoms|trousers|pants/i.test(f) || W(['pants?', 'trousers?', 'bibs?', 'joggers?']).test(n)) return c('Trousers');
  if (/hoodies/i.test(f) || W(['hoodie', 'hood']).test(n)) return W(['hoodie']).test(n) || /hoodies/i.test(f) ? c('Hoodies') : c('Jackets');
  if (/jackets|parkas|vests/i.test(f) || W(['jackets?', 'parka', 'coat', 'anorak', 'vest', 'gilet', 'shell']).test(n)) return c('Jackets');
  if (/fleece|midlayer|sweat/i.test(f) || W(['fleece', 'half zip', 'full zip', 'sweater', 'sweatshirt', 'pullover', 'midlayer']).test(n)) return c('Sweatshirts');
  if (/t-shirts|polos/i.test(f) || W(['t-?shirts?', 'tees?', 'polos?', 'tops?', 'base ?layers?', 'long ?sleeve']).test(n)) return c('T-Shirts');
  return c('Clothing');
}

function kidsPlace(f, n) {
  if (/rubber boots/i.test(f) || W(['boots?', 'wellies', 'wellingtons?']).test(n)) return { site: 'kgw', siteCategory: 'Shoes', subcategory: 'Winter Boots' };
  if (/accessories/i.test(f) || W(['beanie', 'hats?', 'caps?', 'gloves?', 'mittens?', 'scarf', 'balaclava', 'sou.?wester', 'neck ?gaiter']).test(n))
    return { site: 'kgw', siteCategory: 'Accessories', subcategory: 'Accessories' };
  return { site: 'kgw', siteCategory: 'Clothing', subcategory: 'Clothing' };
}

export function classify({ name, feedCategory = '' }) {
  const n = noSale(clean(name));
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const f = String(feedCategory || '').replace(/^archive sale\s*>\s*/i, '').trim();
  const w = who(f, n);
  if (w === 'women') return { reject: "women's (L193: chat 4's lines)" };
  if (!w) return { reject: 'not marked for men or children' };
  if (/gear$/i.test(f)) return { reject: 'gear, not clothing' };
  const cardName = n.replace(/\s+(?:Men'?s|Kid'?s|Kids'?|Youths?'?|Women'?s)\s+/i, ' ').replace(/\s{2,}/g, ' ').trim();
  return { ...(w === 'men' ? menPlace(f, n) : kidsPlace(f, n)), name: cardName };
}
