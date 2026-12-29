// Klaiyi Hair US (Awin advertiser 30175, feed 97864, klaiyihair.com, dollars): wigs and hair extensions, rules in lib/wigs.mjs (lessons L395).
import { wigShop } from './lib/wigs.mjs';

const S = wigShop({ key: 'wl-klaiyi-us', advertiserId: 30175, retailer: 'Klaiyi Hair US', brand: 'Klaiyi Hair', host: 'klaiyihair.com', feed: 97864 });
export const { RULES, displayName, classify, feedFiles, displayBrand } = S;
