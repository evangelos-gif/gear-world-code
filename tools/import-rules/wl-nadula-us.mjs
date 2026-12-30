// Nadula US (Awin advertiser 30009, feed 99205, nadula.com, dollars): wigs and hair extensions, rules in lib/wigs.mjs (lessons L395).
import { wigShop } from './lib/wigs.mjs';

const S = wigShop({ key: 'wl-nadula-us', advertiserId: 30009, retailer: 'Nadula US', brand: 'Nadula', host: 'nadula.com', feed: 99205 });
export const { RULES, displayName, classify, feedFiles, displayBrand } = S;
