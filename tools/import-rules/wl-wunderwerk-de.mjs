// wunderwerk (Daisycon 16462 "wunderwerk (DE/NL)", organic fashion, euros, English names) on Women's and Men's Gear World. Feed of 4 Dec 2026:
// 979 rows without folders: the folder is read from the link (dl=en/men/t-shirts/...).
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

const S = fashionShop({ key: 'wl-wunderwerk-de', advertiserId: 16462, retailer: 'wunderwerk DE', shopUrl: 'https://www.wunderwerk.com/', sites: ['wgw', 'mgw'],
  folderOf: get => decodeURIComponent(((String(get('aw_deep_link')).match(/[?&]dl=([^&]+)/) || [])[1] || '')).split('/').slice(2, 3).join('').replace(/-/g, ' '),
  cut: name => `wunderwerk ${String(name).replace(/\s+(?:fe)?male$/i, '')}` });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
