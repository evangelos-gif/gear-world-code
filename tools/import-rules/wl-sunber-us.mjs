// Sunber Hair US (Awin advertiser 30171, feed 116116, sunberhair.com, dollars): wigs and hair extensions, rules in lib/wigs.mjs (lessons L395).
import { wigShop } from './lib/wigs.mjs';

const S = wigShop({ key: 'wl-sunber-us', advertiserId: 30171, retailer: 'Sunber Hair US', brand: 'Sunber Hair', host: 'sunberhair.com', feed: 116116 });
export const { RULES, displayName, classify, feedFiles, displayBrand } = S;
