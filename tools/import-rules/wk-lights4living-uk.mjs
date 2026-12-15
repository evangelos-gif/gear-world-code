// Lights 4 Living (Awin advertiser 5723, feed 17887, lights4living.com, pounds) on Home Gear World (wave K1, chat 3,
// 15 Dec 2026, lessons L288). Feed of 14 Dec 2026: 7,007 rows, all in stock, one lighting shop (Dar, Endon, Firstlight,
// Franklite, Laura Ashley, Searchlight): ceiling, wall, floor, table and outdoor lights, named with their model codes
// ("Endon BOYER-5AB 5 Light Antique Brass Semi Flush Ceiling Light"). No folders: the name places each row with the HGW
// word lists, and what they miss is still a light (Lighting, listed under CHECK). A UK shop: no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wk-lights4living-uk', advertiserId: 5723, retailer: 'Lights 4 Living', currency: 'GBP',
  shop: shopOf('lights4living.com'), minPrice: 10, maxPrice: 5000, maxPerSubcategory: 4000,
  only: W(['lights?', 'lighting', 'lamps?', 'lanterns?', 'pendants?', 'chandeliers?', 'spotlights?', 'downlights?', 'sconces?', 'shades?', 'bulbs?', 'fittings?', 'flush', 'bollards?', 'uplighters?']),
  onlyWhy: 'not a light (switch, cable or spare)'
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
