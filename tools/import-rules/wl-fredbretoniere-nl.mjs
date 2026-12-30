// Fred de la Bretoniere (Daisycon 14363, Dutch leather shoes and bags, euros) on Women's Gear World. Feed of 6 Dec 2026: 2,824 rows, one per
// size: one card per model and colour (the number before the size).
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-fredbretoniere-nl', advertiserId: 14363, retailer: 'Fred de la Bretoniere NL', shopUrl: 'https://www.fredbretoniere.com/', sites: ['wgw'], keyOf: get => String(get('merchant_product_id') || '').replace(/-[^-]*$/, ''), cut: name => `Fred de la Bretoniere ${String(name).replace(/^Fred\s+/, '')}`, unisex: 'w' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
