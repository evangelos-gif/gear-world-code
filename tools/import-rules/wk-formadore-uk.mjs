// Formadore UK (Awin advertiser 130025, feed 118984, formadore.co.uk, pounds) on Home Gear World (wave K2, chat 3,
// 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for the UK, Ireland, Belgium, the Netherlands, Germany, Austria
// and the US, at most 50,000 per very big shop). Feed of 18 Dec 2026: 51,716 rows, all in stock, a Danish-run homeware
// shop (Elegante, Serax, Bloomingville, Villeroy & Boch, Ferm Living, Hay, Cawo) in English, with 583 English folders
// («Bedding», «Pillowcases», «Snack Bowls», «Bath Towels», «Candles», «Drinking Glasses»). The HGW word lists place each
// row from its name and folder. Notebooks, stationery and toys stay out (not a home product of HGW). A UK shop: no delivery
// line (the sites' default is GB).
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'wk-formadore-uk', advertiserId: 130025, retailer: 'Formadore UK', currency: 'GBP',
  shop: shopOf('formadore.co.uk'), minPrice: 4, maxPrice: 6000, maxPerSubcategory: 2500,
  before: [['Home Decor', 'Candles & Home Fragrance', W(['candles?', 'candlesticks?', 'tealights?', 'candle holders?', 'diffusers?', 'scented'])]]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  const all = `${args.name || ''} ${args.feedCategory || ''}`;
  if (/\b(notebooks?|notepads?|planners?|calendars?|pens?|pencils?|stationery|greeting cards?|wrapping paper|toys?|teddy|puzzles?)\b/i.test(all)) {
    return { reject: 'stationery, cards or toys (not a home product of HGW)' };
  }
  return S.classify(args);
}
