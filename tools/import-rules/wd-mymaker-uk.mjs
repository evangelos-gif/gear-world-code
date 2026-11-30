// Import rules for My Mini Maker UK (Awin programme 68962, myminimaker.com) on Kids' Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1515. Feed of 22 Nov 2026 (Awin refresh): 83 rows in pounds of craft and activity kits for children,
// colouring pencils and sensory kits. The UK default: no delivery line.
import { legacyB, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-mymaker-uk', advertiserId: 68962, retailer: 'My Mini Maker UK', site: 'kgw', language: 'en', currency: 'GBP',
  hosts: ['myminimaker.com'], minPrice: 3, maxPrice: 200, maxPerSubcategory: 400,
  not: [[WORD(['gift card', 'gift voucher', 'subscription']), 'gift card or subscription (a service)']],
  places: [['Toys & Games', 'Arts & Crafts', WORD(['kits?', 'craft', 'crafts', 'pencils?', 'colouring', 'sensory', 'activity', 'paint', 'clay', 'stickers?'])]],
  fallback: ['Toys & Games', 'Arts & Crafts']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
