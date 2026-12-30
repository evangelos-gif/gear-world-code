// Cowboystiefel Shop (Daisycon 20857, western and biker boots, belts and hats, euros, German) on Women's and Men's Gear World. Feed of 6 Dec
// 2026: 1,209 rows, one per size.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-cowboystiefel-de', advertiserId: 20857, retailer: 'Cowboystiefel Shop DE', shopUrl: 'https://www.cowboystiefel-shop.de/', sites: ['wgw', 'mgw'], cut: name => String(name).replace(/^(\S+) \1 /, '$1 '), placeName: name => (/Dallas Hats/i.test(name) ? `${name} Hut` : name), unisex: 'm' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
