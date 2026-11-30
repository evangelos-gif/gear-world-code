// Import rules for PlayPress Toys UK (Awin programme 101445, playpresstoys.com) on Kids' Gear World.
// «Αχρησιμοποίητα 29-11» third group (the approvals of 29-30 Nov 2026, approvals rows 1585-1596, chat 7 at 30 Nov ~12:30: «ΟΛΑ τα νέα εγκεκριμένα»), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 30 Nov 2026: 41 press-out cardboard playsets in pounds (The Gruffalo, pirate island). The UK default.
import { legacyB, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-playpress-uk', advertiserId: 101445, retailer: 'PlayPress Toys UK', site: 'kgw', language: 'en', currency: 'GBP',
  hosts: ['playpresstoys.com'], minPrice: 3, maxPrice: 150, maxPerSubcategory: 400,
  not: [[WORD(['gift card', 'gift voucher']), 'gift card (a service)']],
  places: [['Toys & Games', 'Playsets', WORD(['playsets?', 'play sets?', 'mini sets?', 'sets?'])]],
  fallback: ['Toys & Games', 'Playsets']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
