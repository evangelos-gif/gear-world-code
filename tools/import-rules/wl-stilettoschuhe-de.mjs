// Stilettoschuhe.com (Daisycon 20162, shoes, bags and fashion of known brands, euros, German) on Women's and Men's Gear World. Feed of 6 Dec
// 2026: 7,744 products.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-stilettoschuhe-de', advertiserId: 20162, retailer: 'Stilettoschuhe DE', shopUrl: 'https://www.stilettoschuhe.com/', sites: ['wgw', 'mgw'], unisex: 'w' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
