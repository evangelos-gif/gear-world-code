// Layla Sleep (Awin advertiser 76100, feeds 108796 and 115780, laylasleep.com, US dollars) on Home Gear World (wave K2,
// chat 3, 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for the US and the other countries of the list). Feeds
// of 18 Dec 2026: 100 + 83 rows, all in stock, the shop's own mattresses (memory foam, hybrid), adjustable and platform
// bases, pillows, sheets and protectors ("Layla Twin Size - Cooling Sleep - Copper Infused w/ Flippable Firmness"). The
// two feeds list the same products: the plan keeps each once. The HGW word lists place each row; an adjustable base is a
// bed frame; a mattress is named by its size only. Shown only in the US (sites/_shared/wave-k.js; HGW's US group is already there, HOROW US).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wk-layla-us', advertiserId: 76100, retailer: 'Layla Sleep US', currency: 'USD',
  shop: shopOf('laylasleep.com'), minPrice: 20, maxPrice: 4000, maxPerSubcategory: 200,
  before: [
    ['Furniture', 'Bed Frame', W(['adjustable base( plus)?', 'platform base', 'platform bed', 'bed frame', 'foundation'])],
    ['Bedding & Bath', 'Mattress Topper', W(['mattress toppers?'])],
    ['Bedding & Bath', 'Mattress Protector', W(['mattress protectors?'])],
    // The mattresses are named by size only ("Layla Twin Size - Cooling Sleep", "Layla Hybrid Queen Size - ...").
    ['Furniture', 'Mattress', /^(?:Layla|The Essential by Layla)[\s-]+(?:Hybrid\s+|Essential\s+|Original\s+)?(?:Twin XL|Twin|Full|Queen|Cal(?:ifornia)? King|Split King|King)\s+Size\b/i]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
