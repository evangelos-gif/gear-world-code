// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// ALDO Shoes UK (Adtraction 2039342175, aldoshoes.co.uk, pounds) on Men's and Women's Gear World. Feed of 5 Dec 2026: 7,038
// rows (one per size), 2,489 product pages, names such as "ALDO Men's Black Loafer Dropwave | Men's Shoes" or "ALDO Women's
// Brown Bracelet Bruneetta | Fashion Accessory": men's shoes and bags on MGW, women's shoes, handbags and jewellery on WGW
// (chat 4 told, Women's is its site). Shoe care, the delivery fee and items with no men's/women's word stay out.
import { W, noSale, mgwFashion, wgwFashion } from './lib/wave-a.mjs';

export const RULES = { key: 'ma-aldo-uk', network: 'adtraction', advertiserId: 2039342175, retailer: 'ALDO', currency: 'GBP',
  shop: /^https:\/\/(www\.)?aldoshoes\.co\.uk\//i, sites: ['mgw', 'wgw'], minPrice: 8, maxPrice: 400, maxPerSubcategory: 600 };
export function displayBrand() { return 'ALDO'; }

// "ALDO Men's Black Loafer Dropwave | Men's Shoes" -> "Men's Black Loafer Dropwave".
export const displayName = name => noSale(String(name || '').split(' | ')[0].replace(/^ALDO\s+/i, '').trim());

const SHOE = W(['loafers?', 'boots?', 'ankle boots?', 'chelsea boots?', 'trainers?', 'sneakers?', 'sandals?', 'heels?', 'pumps?', 'mules?', 'slides?', 'flats?', 'ballerinas?', 'brogues?', 'derbys?', 'oxfords?', 'shoes?', 'slippers?', 'espadrilles?', 'wedges?', 'slingbacks?', 'clogs?']);
export function classify({ name }) {
  const full = String(name || '');
  const n = displayName(full);
  const type = (full.split(' | ')[1] || '').trim();
  if (!n) return { reject: 'no name' };
  if (/\b(?:delivery fee|shoe care|gift ?card|voucher|insoles?|shoe ?laces?|cleaner|spray|lotion|protector|shoe brush)\b/i.test(full)) return { reject: 'shoe care, fee or gift card' };
  const men = /\bmen'?s\b/i.test(full) && !/women/i.test(full);
  const women = /\bwomen'?s\b/i.test(full);
  if (!men && !women) return { reject: "no men's or women's word" };
  if (/sunglasses/i.test(n)) return { site: men ? 'mgw' : 'wgw', siteCategory: 'Bags & Accessories', subcategory: 'Sunglasses', name: n };
  const shoe = /shoes/i.test(type) || SHOE.test(n);
  if (men) {
    if (shoe) return { site: 'mgw', siteCategory: 'Shoes', subcategory: (mgwFashion(n) || {}).siteCategory === 'Shoes' ? mgwFashion(n).subcategory : 'Shoes', name: n };
    const p = mgwFashion(n, /bag/i.test(type) ? 'bag' : '');
    if (p) return { site: 'mgw', ...p, name: n };
    if (/bag/i.test(type)) return { site: 'mgw', siteCategory: 'Bags & Accessories', subcategory: 'Bags', name: n };
    return { reject: "not men's fashion the site lists" };
  }
  if (shoe) { const p = wgwFashion(n); return { site: 'wgw', siteCategory: 'Shoes', subcategory: p && p.siteCategory === 'Shoes' ? p.subcategory : 'Shoes', name: n }; }
  const p = wgwFashion(n, /handbag/i.test(type) ? 'handbag' : '');
  if (p) return { site: 'wgw', ...p, name: n };
  if (/handbag/i.test(type)) return { site: 'wgw', siteCategory: 'Bags & Accessories', subcategory: 'Bags', name: n };
  return { reject: "not women's fashion the site lists" };
}
