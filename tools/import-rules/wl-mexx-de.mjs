// Mexx (Daisycon 15549, mexx.com, euros, German folders, English names) on Women's and Men's Gear World. Feed of 6 Dec 2026: 5,108 rows.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-mexx-de', advertiserId: 15549, retailer: 'Mexx DE', shopUrl: 'https://www.mexx.com/de/', sites: ['wgw', 'mgw'], cut: name => `Mexx ${String(name).replace(/^([A-Z]{3,}\s+){1,2}/, '').trim()}` });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
