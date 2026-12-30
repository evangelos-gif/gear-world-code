// HANRO (Awin advertiser 21511, «Hanro DE», feed 112380, hanro.com/de, euros) on Women's and Men's Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Feed of 29 Dec 2026: 9,407 rows, one per size, of 1,850 pages: underwear, nightwear and loungewear, names half German and
// half English («Cotton Seamless Spaghetti Top | beige 071600-070274»), the kind in product_type («Bügel BH», «Pyjama lang»).
//  - No gender column: the article number tells it (073 and 075 are the men's lines, 070-072, 074, 077 and 078 the
//    women's); 076 and 079 are mixed and stay out, as do sets without a number and the shop's own packaging (970, 972).
//  - in_stock is 1 on every row, but stock_status says «out of stock» on 6,037 of them: those sizes are not read.
//  - One card per page (model and colour). Germany only, in German (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-hanro-de', advertiserId: 21511, retailer: 'HANRO DE', currency: 'EUR',
  shop: shopOf('hanro.com'), sites: ['wgw', 'mgw'], minPrice: 10, maxPrice: 600, maxPerSubcategory: 3000 });

export const displayName = name => noSale(clean(String(name || '').replace(/&amp;/g, '&')
  .replace(/\bL\/SLV\b/i, 'Long-Sleeved').replace(/\bS\/SLV\b/i, 'Short-Sleeved').replace(/\bU\/wire\b/i, 'Underwired')
  .replace(/\s*\|\s*/, ', ').replace(/,?\s*\d{6}-\d{6}\s*$/, ''))).trim();
// The feed's brand is «HA».
export function displayBrand() { return 'HANRO'; }
export const rowInfo = get => ({ stock: get('stock_status'), type: get('product_type') });

const NIGHT = /pyjama|pajama|nachthemd|negligee|sleepshirt|mantel|kimono|sleep|night|nacht|loung/i;
export function classify({ name, info = null }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/out of stock/i.test((info && info.stock) || '')) return { reject: 'sold out (stock_status)' };
  const art = (String(name).match(/(\d{3})\d{3}-\d{6}/) || [])[1];
  // A few women's pieces have a men's number («Satin Deluxe Bodydress 073692»).
  const site = /^07[35]$/.test(art) && !/dress|\bbra\b|spaghetti|\bBH\b|nachthemd/i.test(name) ? 'mgw' : /^07[0-578]$/.test(art) ? 'wgw' : '';
  if (!site) return { reject: 'the article number does not say men or women (076, 079, sets, packaging)' };
  const t = `${n} ${(info && info.type) || ''}`;
  if (/Div\. Accessoires|extender|Tuch|etikett|verpackung/i.test(t)) return { reject: 'small accessory' };
  const c = subcategory => ({ site, siteCategory: 'Clothing', subcategory, name: n });
  return NIGHT.test(t) || art === '074' || art === '075' ? c('Nightwear') : c('Underwear');
}
