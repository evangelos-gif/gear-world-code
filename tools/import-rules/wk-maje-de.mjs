// Maje DE (Daisycon programme 19593, de.maje.com, euros) on Women's Gear World (wave K3, chat 3, 19 Dec 2026, lessons
// L288; owner 15/12: «να μπουν όλα» for Germany and the other countries of the list; approved by Daisycon on 15 Dec 2026
// together with Maje FR, UK, ES and EU, which have no feed). Feed of 19 Dec 2026: 1,827 rows, one per size, women's
// clothes, shoes, bags and jewellery of the Paris brand, German names («Strass-kleid Mit Floralem Print - Schwarz -
// Größe 34 - Maje») and Google-style English folders («Clothing|Outerwear|Coats & Jackets», «Shoes», «Jewelry|Rings»).
// The folder places each row in WGW's own groups; shoes by their German word (slingbacks and pumps are heels). The sizes
// of one dress are one card (the page's model part and the name without its size, productKey). The card drops «- Größe 34» and «- Maje». Costume capes, ties
// and balaclavas stay out. Shown only in Germany, in German (sites/_shared/wave-k.js).
import { legacyB, END } from './lib/wave-b.mjs';

const C = 'Clothing', BA = 'Bags & Accessories', SH = 'Shoes', J = "Women's Jewellery";
const S = legacyB({
  key: 'wk-maje-de', network: 'daisycon', advertiserId: 19593, retailer: 'Maje DE', site: 'wgw', language: 'de',
  shopUrl: 'https://de.maje.com/', minPrice: 20, maxPrice: 3000, maxPerSubcategory: 3000,
  cut: [/\s+-\s+Größe\s+[^-]+(?=\s+-|$)/i, /\s+-\s+Maje\s*$/i],
  not: [[/Costume|Neckties|Balaclava|Arm Warmers/i, 'costume, tie or balaclava (not listed on WGW)']],
  pathPlaces: [
    [/Coats & Jackets|^Clothing\|Outerwear/i, C, 'Jackets & Coats'],
    [/Dresses/i, C, 'Dresses'],
    [/Shirts & Tops/i, C, 'Tops & Blouses'],
    [/Clothing\|Pants/i, C, 'Jeans', /jeans/i],
    [/Clothing\|Pants/i, C, 'Trousers'],
    [/Skirts|Skorts/i, C, 'Skirts'],
    [/Clothing\|Shorts/i, C, 'Shorts'],
    [/Clothing\|Suits|Outfit Sets/i, C, 'Suits'],
    [/One-Pieces/i, C, 'Clothing'],
    [/Socks/i, C, 'Socks'],
    [/Handbags/i, BA, 'Bags'],
    [/Wallets|Handbag & Wallet Accessories|^Handbags, Wallets & Cases$/i, BA, 'Wallets & Purses'],
    [/Belts/i, BA, 'Belts'],
    [/Scarves|Bandanas/i, BA, 'Scarves'],
    [/Hats/i, BA, 'Hats'],
    [/Gloves/i, BA, 'Gloves'],
    [/Sunglasses/i, BA, 'Sunglasses'],
    [/Hair Accessories/i, BA, 'Accessories'],
    [/Jewelry\|Necklaces/i, J, 'Necklaces'],
    [/Jewelry\|Earrings/i, J, 'Earrings'],
    [/Jewelry\|Rings/i, J, 'Rings'],
    [/Jewelry\|Bracelets/i, J, 'Bracelets']
  ],
  // «Shoes», «Clothing» and the rows with no folder: the German name decides.
  places: [
    [SH, 'Boots', END(['stiefel', 'stiefeletten', 'boots', 'ankle-boots', 'chelsea-boots'])],
    [SH, 'Heels', END(['slingbacks', 'pumps', 'pumps', 'sandaletten', 'mules', 'absatzschuhe'])],
    [SH, 'Sandals', END(['sandalen', 'sandale', 'espadrilles', 'pantoletten'])],
    [SH, 'Trainers', END(['sneakers', 'sneaker', 'turnschuhe'])],
    [SH, 'Shoes', END(['ballerinas', 'loafers', 'mokassins', 'derbys', 'schuhe', 'slipper'])],
    [C, 'Jeans', END(['jeans'])],
    [C, 'Knitwear', END(['pullover', 'strickjacke', 'cardigan', 'strickpullover'])],
    [C, 'Tops & Blouses', END(['hemd', 'bluse', 'top', 'shirt', 'stricktop'])],
    [C, 'T-Shirts', END(['t-shirt'])],
    [C, 'Dresses', END(['kleid', 'minikleid', 'maxikleid'])],
    [C, 'Trousers', END(['hose', 'strickhose'])],
    [C, 'Skirts', END(['rock', 'minirock'])],
    [C, 'Jackets & Coats', END(['jacke', 'mantel', 'blazer', 'parka', 'weste', 'blouson'])]
  ],
  unplacedWhy: 'not sure where it goes on WGW (left out)'
});
export const RULES = S.RULES;
export const field = S.field;
// One card per model and colour: the shop's page has one address per size («…/p/strickhose/3661601987427.html», the
// number is the size's EAN), so the key is the page's model part and the name without its size.
export const productKey = get => {
  let model = '';
  try { model = new URL(get('merchant_deep_link')).pathname.replace(/\/\d{8,14}\.html$/i, '').replace(/^\/+|\/+$/g, '').toLowerCase(); } catch { /* no page */ }
  const n = S.displayName(get('product_name')).toLowerCase();
  return model && n ? `${model}|${n}` : S.productKey(get);
};
export const displayName = S.displayName;
export const rowInfo = S.rowInfo;
export function classify(args) {
  const c = S.classify(args);
  return c.reject ? c : { site: c.site, siteCategory: c.siteCategory, subcategory: c.subcategory, name: c.name };
}
