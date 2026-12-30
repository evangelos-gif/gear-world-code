// Robell (Daisycon 17900, women's trousers, jackets and tops, euros, German) on Women's Gear World. Feed of 4 Dec 2026: 910 rows.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-robell-de', advertiserId: 17900, retailer: 'Robell DE', shopUrl: 'https://robell.de/', sites: ['wgw'] });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
