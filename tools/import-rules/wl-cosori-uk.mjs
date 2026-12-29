// Cosori UK (Awin advertiser 119831, feed 110003, cosori.co.uk, pounds) on Home Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Feed of 14 Dec 2026: 13 rows: air fryers, a rice cooker, two spare parts (out). The second feed (111645) has the same
// products and is not read. A UK shop: no delivery line.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({ key: 'wl-cosori-uk', advertiserId: 119831, retailer: 'Cosori UK', currency: 'GBP', shop: shopOf('cosori.co.uk'), minPrice: 15, maxPrice: 600, joinSameName: true });
export const { RULES, displayName } = S;
export const feedFiles = archive => [`${archive}/AWIN_119831_110003.csv.gz`];
export function classify(a) {
  if (/spares?/i.test(a.feedCategory || '')) return { reject: 'spare part' };
  return S.classify(a);
}
