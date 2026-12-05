// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// eve sleep (Adtraction 2039306920, evesleep.co.uk, pounds) on Home Gear World. Feed of 5 Dec 2026: 108 rows, 31 product
// pages: hybrid and foam mattresses, bed frames, pillows, duvets and toppers. Refurbished mattresses stay out (a used
// mattress is not listed). The feed gives in_stock 0 on every row (not kept up to date), so the stock counts as not given.
import { hgwEnShop, shopOf } from './lib/wave-a.mjs';

const S = hgwEnShop({
  key: 'ha-evesleep-uk', network: 'adtraction', advertiserId: 2039306920, retailer: 'eve sleep', currency: 'GBP',
  shop: shopOf('evesleep.co.uk'), minPrice: 20, maxPrice: 4000, joinSameName: true,
});
export const RULES = S.RULES;
export const displayName = name => S.displayName(String(name || '').replace(/\s+-\s+(?:single|small double|double|king|super king|cot|cot bed)\s*$/i, ''));
export function displayBrand() { return 'eve sleep'; }
export function field(c, column) { return c === 'in_stock' ? '' : column(c); }
export function classify(args) {
  if (/refurbished/i.test(`${args.name || ''} ${args.feedCategory || ''}`)) return { reject: 'refurbished mattress (not listed)' };
  return S.classify(args);
}
