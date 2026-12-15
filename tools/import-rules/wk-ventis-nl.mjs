// Ventis (Awin advertiser 80046, «Ventis EU», feed 93349, ventis.com, euros) on Women's and Men's Gear World (wave K1,
// chat 3, 15 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for the UK, Ireland, Belgium, the Netherlands, Germany,
// Austria and the US). Feed of 6 Dec 2026: 18,260 rows, one per size, 6,742 products, all in stock: a Dutch streetwear
// and sneaker shop (adidas Originals, New Balance, ASICS, Carhartt WIP, Ugg, Birkenstock). Eight feeds, one per language;
// this is the English one, the one feed of the shop for the Netherlands (Awin region NL, lessons L267: one feed per shop
// and country). English names ("Miles Sweatshirt Letterman - Fig", "Gessato Navy Blazer").
//  - Only the folders that name the gender («Women's Footwear», «Men's Tops» ...) come in: the feed has no gender
//    column, and «Shoes», «General Clothing», «Bags» and «Clothing Accessories» do not say for whom.
//  - The card name drops the colour after " - "; its sizes are the options of one card (joinSameName).
//  - The Netherlands only, English names (sites/_shared/wave-k.js).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wk-ventis-nl', advertiserId: 80046, retailer: 'Ventis NL', currency: 'EUR',
  shop: shopOf('ventis.com', 'ventis.eu'), sites: ['wgw', 'mgw'], minPrice: 10, maxPrice: 1500, maxPerSubcategory: 600, joinSameName: true });

// Only the English feed 93349 (the PC keeps all eight: 96398 is a smaller English copy, the others Spanish, Italian and
// German): one feed per shop and country (L267), so no card comes twice in two languages.
export function feedFiles(archive) {
  return [join(archive, 'AWIN_80046_93349.csv.gz')];
}

export const displayName = name => noSale(String(name || '').replace(/\s+-\s+[^-]+$/, '').replace(/\s+/g, ' ').trim());

const WORDS = [
  [/footwear/i, 'shoes'], [/tops/i, 't-shirt top sweatshirt'], [/trousers/i, 'trousers'], [/outerwear/i, 'jacket coat'],
  [/dresses & skirts/i, 'dress skirt'], [/jewellery/i, 'jewellery'], [/accessories/i, '']
];

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const c = String(feedCategory || '').split(/\s*[>|]\s*/).filter(Boolean).pop() || '';
  const women = /^women's /i.test(c);
  const men = /^men's /i.test(c);
  if (!women && !men) return { reject: 'a folder that does not say for whom' };
  const w = (WORDS.find(([re]) => re.test(c)) || [null, ''])[1];
  // The name decides first ("Vilde T-shirt" in «Women's Tops» is a T-shirt, "Mini Dress" in «Women's Dresses & Skirts» a
  // dress); the folder's words only when the name alone says nothing the lists know.
  const f = women ? wgwFashion : mgwFashion;
  const p = f(n, '') || f(n, w);
  if (!p) return { reject: 'not fashion the site lists' };
  return { site: women ? 'wgw' : 'mgw', ...p, name: n };
}
