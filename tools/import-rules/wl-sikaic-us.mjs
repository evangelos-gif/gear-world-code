// sikaic US (Awin advertiser 127601, feed 116501, sikaic.com, dollars) on Home Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Feed of 11 Dec 2026: 497 rows, no folders: TV stands, vanities, beds, sofas, cabinets. The US only (sites/_shared/wave-l.js).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({ key: 'wl-sikaic-us', advertiserId: 127601, retailer: 'sikaic US', currency: 'USD', shop: shopOf('sikaic.com'),
  minPrice: 20, maxPrice: 3000, joinSameName: true, cut: /\s+(?:Free Shipping|Pre-?Sale)\s*$/i,
  before: [['Bedding & Bath', 'Bathroom Furniture', W(['bathroom vanity', 'medicine cabinet', 'bathroom cabinets?', 'bathroom storage cabinet'])], ['Furniture', 'Dressing Table', W(['makeup vanity', 'vanity desk', 'vanity table', 'vanity set'])]] });
export const { RULES, displayName, classify } = S;
