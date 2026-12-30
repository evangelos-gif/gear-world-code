// Musinsa US (Rakuten Advertising MID 50810, global.musinsa.com/us, dollars; approved 12 Nov 2026) on Women's and Men's Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Catalogue of 6 Dec 2026: 538,354 rows, one per product: a Korean marketplace of small fashion brands with Google folders. The
// feed does not say men or women, so only what is clear goes in: a women's word (Women's, WOMAN) or a women's folder (dresses,
// skirts, bras, earrings) to WGW, a men's word to MGW. The rest («STAFFONLY - PICK FLOWER T-SHIRT») waits. Names are
// «BRAND - product»: the brand goes to its own field. Characters, phone cases and children's clothes stay out.
// The site keeps at most 50,000 of a shop (L394). The US only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean, wgwFashion, mgwFashion, CHARACTER, SERVICE } from './lib/wave-a.mjs';
import { EXPLICIT } from './lib/wave-b.mjs';

export const RULES = rulesOf({ key: 'wl-musinsa-us', network: 'rakuten', advertiserId: 50810, retailer: 'Musinsa US', currency: 'USD',
  shop: shopOf('global.musinsa.com'), sites: ['wgw', 'mgw'], minPrice: 8, maxPrice: 1500 });
// Rows with a comma inside a field are shifted by the feed: without dollars or stock they are not read as products.
export const field = (c, column) => (c === 'merchant_image_url' ? column(c).replace(/^http:\/\//i, 'https://') : column(c));
export const rowInfo = get => ({ brand: get('brand_name') });
export const displayName = name => noSale(clean(String(name || '').replace(/^[^-]{1,45}?\s+-\s+/, '').replace(/_/g, ' ').replace(/\[(?:this season|gift box|exclusive|single|\d+\s*color)[^\]]*\]/gi, ' ')))
  .replace(/^(?:WOMENS?|MENS?|Women's|Men's)\s+/i, '').replace(/\s*\((?=[^)]*\d)[A-Z0-9_-]{5,}\)\s*$/, '').replace(/\s{2,}/g, ' ').trim();
const WOMEN = /\bwom[ae]n'?s?\b|\bladies\b/i, MEN = /\bmen'?s?\b(?!\s*(?:&|and|\/|,)\s*wom)/i;
const WFOLDER = /> Dresses|> Skirts|> Bras\b|> Lingerie|> Earrings/i;
// The Google folder is clearer than the name for these («Twin Clover Key Ring», «Chain Open Ring»).
const FOLDERS = [[/> Necklaces/i, 'J', 'Necklaces'], [/> Bracelets/i, 'J', 'Bracelets'], [/> Rings/i, 'J', 'Rings'], [/> Earrings/i, 'J', 'Earrings'], [/> Hats/i, 'B', 'Hats'], [/> Scarves/i, 'B', 'Scarves'],
  [/> Gloves/i, 'B', 'Gloves'], [/> Belts/i, 'B', 'Belts'], [/> Sunglasses/i, 'B', 'Sunglasses'], [/> Wallets/i, 'B', 'Wallets & Purses'], [/> Neckties/i, 'B', 'Ties'], [/> Socks/i, 'C', 'Socks'], [/> Shorts/i, 'C', 'Shorts'], [/> Sleepwear/i, 'C', 'Nightwear']];
export function classify({ name, brand = '', feedCategory = '', info = null }) {
  const n = displayName(name);
  if (n.length < 5 || !/[a-z]{3}/i.test(n)) return { reject: 'no name' };
  const t = `${name} ${(info && info.brand) || brand}`;
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/.test(n)) return { reject: 'a Korean name' };
  if (EXPLICIT.test(n) || CHARACTER.test(t) || /marvel|sanrio|pokemon|peanuts|snoopy|simpsons/i.test(t)) return { reject: 'a character or explicit words' };
  if (/\b(?:kids?|baby|toddler|junior|infant|boys?|girls?(?!\s+(?:generation)))\b/i.test(t)) return { reject: 'children\'s, or a name with girl or boy' };
  if (!/^Apparel & Accessories|^Luggage & Bags/i.test(feedCategory)) return { reject: 'not clothes, shoes, bags or jewellery' };
  const w = WOMEN.test(t), m = MEN.test(t.replace(WOMEN, ' '));
  if (/unisex/i.test(t) || (w && m)) return { reject: 'unisex: the sites are for women or for men' };
  if (m && WFOLDER.test(feedCategory)) return { reject: 'a men\'s word in a women\'s folder' };
  if (!w && !m && !WFOLDER.test(feedCategory)) return { reject: 'the feed does not say men or women' };
  if (/keychain|phone|> Handbag & Wallet Acc|Hair Acc|Leg Warmers|Swim|Costume/i.test(feedCategory)) return { reject: 'key rings, straps, hair accessories or swimwear' };
  for (const [re, k, subcategory] of FOLDERS) if (re.test(feedCategory)) {
    if (!m && subcategory === 'Ties') return { reject: 'no clear kind' };
    return { site: m ? 'mgw' : 'wgw', siteCategory: k === 'J' ? (m ? "Men's Jewellery" : "Women's Jewellery") : k === 'B' ? 'Bags & Accessories' : 'Clothing', subcategory, name: n };
  }
  if (m) { const p = mgwFashion(n, feedCategory); return p ? { site: 'mgw', ...p, name: n } : { reject: 'no clear kind' }; }
  if (/> Dresses/i.test(feedCategory)) return { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Dresses', name: n };
  if (/> Skirts/i.test(feedCategory)) return { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Skirts', name: n };
  if (/> Bras\b|> Lingerie/i.test(feedCategory)) return { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Underwear', name: n };
  const p = wgwFashion(n, feedCategory);
  return p ? { site: 'wgw', ...p, name: n } : { reject: 'no clear kind' };
}
