// Yolissa Hair US (Awin 98413, Google-format feed): what it is listed for is in lib/wave-m-shops.mjs, the rules in lib/google-shop.mjs (wave M, L407).
import { googleShop } from './lib/google-shop.mjs';
import { SHOPS } from './lib/wave-m-shops.mjs';

const S = googleShop({ key: 'wm-yolissa-us', ...SHOPS['wm-yolissa-us'] });
export const { RULES, feedFiles, field, productKey, displayName, classify, commonName, displayBrand } = S;
