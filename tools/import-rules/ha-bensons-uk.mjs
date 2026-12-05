// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// Bensons for Beds (Adtraction 2039305618, bensonsforbeds.co.uk, pounds) on Home Gear World. Feed of 5 Dec 2026: 28,574 rows,
// one row per product page and size (divan beds, ottoman divans, divan bases, headboards, bed frames, adjustable beds,
// mattresses, wardrobes and bedroom furniture). Divan and bed sets ("... Mattress and ... Divan Bed Set") are beds, not
// mattresses. Every size and fabric has its own address (/products/<name>/<SKU>/), 979 names in all: one card per
// /products/<name>/ page, at its lowest price.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const BED = W(['divan bed sets?', 'bed sets?', 'divan beds?', 'divan bases?', 'divans?', 'ottoman beds?', 'bed frames?', 'adjustable beds?', 'bunk beds?', 'day ?beds?', 'sofa beds?', 'guest beds?', 'beds?']);
const S = hgwEnShop({
  key: 'ha-bensons-uk', network: 'adtraction', advertiserId: 2039305618, retailer: 'Bensons for Beds', currency: 'GBP',
  shop: shopOf('bensonsforbeds.co.uk'), minPrice: 20, maxPrice: 9000, maxPerSubcategory: 1500,
  before: [['Furniture', 'Headboard', W(['headboards?'])], ['Furniture', 'Bed Frame', BED]],
});
export const RULES = S.RULES;
export const displayName = S.displayName;
// One product = one /products/<name>/ page (the SKU after it is the size and fabric).
export function productKey(get) {
  const m = /^(https:\/\/www\.bensonsforbeds\.co\.uk\/products\/[^/?#]+)/i.exec(get('merchant_deep_link') || '');
  return m ? m[1] : '';
}
export function displayBrand(brand) { return String(brand || '').trim() || 'Bensons for Beds'; }
export function classify(args) {
  if (/gift ?card|voucher|delivery|assembly|removal|protection plan|warranty/i.test(String(args.name || ''))) return { reject: 'service, not a product' };
  return S.classify(args);
}
