// Fashion shops of Daisycon in Dutch, German or English names, one card per product page, on Women's, Men's and Kids' Gear World
// (wave L3, chat 3, 30 Dec 2026, lessons L396; the owner, 29 Dec 2026: «να βάλεις όσα μπορείς»). Google's folders in these feeds
// are often wide ("Bekleidung & Accessoires"), so: shoes, bags, belts, hats and the like by the folder, clothes by the LAST word
// of the name that says what it is, and by the folder only when the name says nothing. Who it is for: dc_gender, else the name.
import { programmeOf } from './daisycon-home.mjs';
import { daisyconField, pageKey } from './daisycon-shop.mjs';
import { rulesOf, shopOf, noSale, clean } from './wave-a.mjs';

const C = 'Clothing', S = 'Shoes', B = 'Bags & Accessories';
// [kind, name words]. Compounds: the word may end with it ("Damenpullover", "Paillettenrock").
const CLOTHES = [
  ['night', /pyjama|schlafanzug|nachthemd|nachtw|loungeset|bademantel|badjas|nightwear|sleepshirt/i],
  ['tights', /strumpfhose|\bpant(?:y|ies)s?\b|\btights?\b/i],
  ['socks', /(?:socken|sokken|kniestrümpfe)\b|\bsocks?\b/i],
  ['underwear', /boxer(?!-?hose)|unterhos|unterwäsche|unterhemd|\bbh\b|\bbra\b|\bbras\b|bralette|\bhipster\b|\bstring\b|\bslips?\b(?! (?:dress|on|skirt))/i],
  ['dress', /(?:jurk|jurkje|kleid|kleider|dress)\b/i],
  ['skirt', /(?:\brok|\w+rok|minirok|rock|skirt|skort)\b/i],
  ['overall', /overall|jumpsuit|playsuit|\bromper\b|latzhose|tuinbroek/i],
  ['suit', /\banzug\b|\bsuit\b/i],
  ['hoodie', /hoodie|\bhoody\b|kapuzen|hooded sweat/i],
  ['sweatshirt', /sweatshirt|\bsweat\b|\w*sweater\b|sweatjack|\bcrewneck\b|\btroyer\b/i],
  ['knit', /pullover|cardigan|kardigan|karteigan|\bstrick|\btrui\b|\w+trui\b|\bjumper\b|knit(?:ted)?\b|\bvest\b(?=.*(?:brei|knoop))/i],
  ['shorts', /shorts\b|\bshort\b(?! ?-?sleeve)|bermuda|\bjorts?\b/i],
  ['jeans', /jeans\b|\bdenim pants\b/i],
  ['trousers', /(?:hose|hosen|broek|chino|chinos|culotte|joggers?|pantalon|\w*pants?)\b|trousers?\b|leggings?\b/i],
  ['jacket', /(?:jacke|jacken|mantel|parka|weste|jas|jack)\b|jackets?\b|\bcoat\b|(?!gecoat)\w+coat\b|blazer|bodywarmer|gilet|\bpuffer|bomber|windbreaker|\bvest\b/i],
  ['tee', /t-? ?shirts?\b|\btees?\b|\bpolo|longsleeve/i],
  ['shirt', /(?:hemd|overhemd|overshirt|shirt)\b/i],
  ['top', /\btops?\b|\w+top\b|\bblus|blouse|bluse|tuni[ck]|\bbody\b|bodysuit|tank/i],
  ['swim', /bikini|badeanzug|badeshort|badehose|badpak|zwem|swim/i]
];
const WOMEN = { night: 'Nightwear', tights: 'Tights & Stockings', socks: 'Socks', underwear: 'Underwear', dress: 'Dresses', skirt: 'Skirts', overall: 'Clothing', suit: 'Clothing', hoodie: 'Sweatshirts',
  sweatshirt: 'Sweatshirts', knit: 'Knitwear', shorts: 'Shorts', jeans: 'Jeans', trousers: 'Trousers', jacket: 'Jackets & Coats', tee: 'T-Shirts', shirt: 'Tops & Blouses', top: 'Tops & Blouses', swim: 'Clothing' };
const MEN = { night: 'Nightwear', socks: 'Socks', underwear: 'Underwear', overall: 'Clothing', suit: 'Suits', hoodie: 'Hoodies', sweatshirt: 'Sweatshirts', knit: 'Knitwear', shorts: 'Shorts', jeans: 'Jeans',
  trousers: 'Trousers', jacket: 'Jackets', tee: 'T-Shirts', shirt: 'Shirts', top: 'T-Shirts', swim: 'Shorts' };
// [folder, kind]: only when the name has no word of its own.
const FOLDERS = [[/nachtw|loungewear/i, 'night'], [/unterwäsche|underwear|ondergoed/i, 'underwear'], [/mäntel|jackets|jassen|outerwear/i, 'jacket'], [/shorts/i, 'shorts'], [/jeans/i, 'jeans'],
  [/\bhosen\b|pants|trousers|broeken/i, 'trousers'], [/röcke|skirts|rokken/i, 'skirt'], [/kleider|dresses|jurken/i, 'dress'], [/shirts|tops|hemden/i, 'tee']];
const ACCESSORIES = [
  [/gürtel(?!tasche)|\briem\b|\bbelts?\b/i, 'Belts'], [/geldb|geldclip|portemon|portefeuille(?!s en koffer)|brieftasche|wallet|credit ?card|cardholder|kartenetui/i, 'Wallets & Purses'],
  [/mütze|beanie|\bpet\b|\bcap\b|\bhut\b|\bhats?\b|stirnband|\bmuts\b/i, 'Hats'], [/schal\b|schals|halstuch|halstücher|sjaal|scarf|scarves/i, 'Scarves'], [/handschuh|handschoen|gloves|fäustlinge/i, 'Gloves'],
  [/sonnenbrille|zonnebril|sunglass/i, 'Sunglasses'], [/tasche\b|\btas\b|\w+tas\b|\w+tasje\b|bags?\b|rucksack|rugzak|backpack|shopper|\btote\b|clutch|crossbody|koffer\b|weekender/i, 'Bags']
];
const SHOE_NAME = [[/hausschuh|pantoffel/i, 'Slippers'], [/sandal|pantolet|flip|zehentrenn|\bmules?\b|\bclogs?\b|slides?\b/i, 'Sandals'], [/stiefel|\w*laars|laarz|\bboots?\b|bootie|chelsea|winterschuh/i, 'Boots'],
  [/sneaker|trainers?\b|sportschuh|laufschuh|spikes?\b|\brunning\b/i, 'Trainers'], [/pumps?\b|high heel|hakken|stiletto|heeled/i, 'Heels']];
const SHOE_ANY = /schuhe?\b|\bshoes?\b|schoen|sneaker|stiefel|sandal|loafer|ballerina|mokassin|veterschoen|pumps?\b|laars|\bboots?\b/i;
const NOT = /gutschein|cadeaubon|geschenkkarte|gift ?card|einlegesohle|inlegzool|insole|fersenpolster|schuhspanner|schuhspannner|schuhcreme|(?:schuh|leder)pflege|pflege(?:creme|mittel|spray)|schuhdeo|imprägn|fleckenreiniger|schnürsenkel|veters?\b(?!laar|sch)|verschlussband|parfüm|parfum/i;
const NOT_FOLDER = /schuhpflege|körperpflege|\|pflege\b|zubehör/i;
const KID = /\b(?:kids?|girl'?s|boy'?s|junior|jungen|mädchen|baby|toddler|kinder)\b/i;

export function shoeKind(n, womens = true) {
  const s = (SHOE_NAME.find(([re]) => re.test(n)) || [0, 'Shoes'])[1];
  return s === 'Heels' && !womens ? 'Shoes' : s;
}

// { site, siteCategory, subcategory } or { reject }. info.unisex: where a product for everyone goes (a shop whose customers are mostly women).
export function fashionPlace({ name, folder = '', gender = '', unisex = '' }) {
  const n = String(name || '').replace(/\bjack\s*(?:&|and|und)\s*jones\b|\brockwell\b|\bpetrol\b/gi, ' ');
  const f = String(folder || '').split(' > ')[0];
  if (NOT.test(n) || NOT_FOLDER.test(f)) return { reject: 'gift card, insole, shoe care or perfume' };
  if (KID.test(n)) {
    if (/schuhe|schoenen|shoes/i.test(f) || SHOE_ANY.test(n)) return { site: 'kgw', siteCategory: S, subcategory: shoeKind(n, false) };
    return CLOTHES.some(([, re]) => re.test(n)) ? { site: 'kgw', siteCategory: C, subcategory: C } : { reject: 'children: not sure what it is' };
  }
  const g = /^(?:female|women)/i.test(gender) || /\b(?:damen\w*|women'?s|for woman)\b/i.test(n) ? 'w' : /^(?:male|men)/i.test(gender) || /\b(?:herren\w*|men'?s|männer|for man)\b/i.test(n) ? 'm' : '';
  const who = g || unisex;
  if (!who) return { reject: 'no men/women in the feed' };
  const W = who === 'w', site = W ? 'wgw' : 'mgw';
  const acc = s => ({ site, siteCategory: B, subcategory: s });
  if (/schmuck|jewel|halskett|ohrring|armb[aä]nd|sieraden/i.test(`${f} ${n}`)) {
    return W ? { site, siteCategory: "Women's Jewellery", subcategory: 'Jewellery' } : { reject: 'jewellery without a men\'s place' };
  }
  const last = f.split('|').pop() || '';
  if (/^(?:schuhe|schoenen|shoes|stiefel\w*|halbschuhe)$/i.test(last) || /\|(?:Stiefel|Stiefeletten|Halbschuhe|Schuhe)(?:\||$)/i.test(f)) {
    return { site, siteCategory: S, subcategory: /\|Stiefel(?:etten)?(?:\||$)/i.test(f) ? 'Boots' : shoeKind(n, W) };
  }
  if (!/handtas|handbag/i.test(last)) for (const [re, sub] of ACCESSORIES) {
    if (re.test(last) && sub !== 'Bags') return acc((ACCESSORIES.find(([r, x]) => x !== 'Bags' && r.test(n)) || [0, sub])[1]);
  }
  if (/tasche|tassen|handtas|handbag|rucksäcke|koffer/i.test(f)) return acc((ACCESSORIES.find(([re, s]) => (s === 'Belts' || s === 'Wallets & Purses') && re.test(n)) || [0, 'Bags'])[1]);
  // The last word of the name that says what it is wins ("Shorts met riem": shorts, "Vest top": top).
  let best = null;
  const words = n.replace(/\s(?:met|mit|with|aus|von|van|in|für|voor)\s.*$/i, '');
  for (const t of [words, n]) {
    for (const [kind, re] of CLOTHES) {
      const m = [...t.matchAll(new RegExp(re.source, 'gi'))].pop();
      if (m && (!best || m.index + m[0].length > best.end || (m.index + m[0].length === best.end && m.index < best.at))) best = { kind, at: m.index, end: m.index + m[0].length };
    }
    if (best) break;
  }
  if (!best) for (const [re, sub] of ACCESSORIES) if (re.test(n)) return acc(sub);
  if (!best && SHOE_ANY.test(n)) return { site, siteCategory: S, subcategory: shoeKind(n, W) };
  const kind = best ? best.kind : (FOLDERS.find(([re]) => re.test(last)) || [])[1];
  const sub = kind && (W ? WOMEN : MEN)[kind];
  return sub ? { site, siteCategory: C, subcategory: sub } : { reject: 'not sure what it is' };
}

// opts: key, advertiserId, retailer, shopUrl, sites, language; cut(name) = the card's name; keyOf(get) = one card per this;
// folderOf(get) = the folder when the feed has none; unisex = 'w' | 'm' where a product for everyone goes; minPrice, maxPrice; reject (names).
export function fashionShop(o) {
  const RULES = rulesOf({ key: o.key, network: 'daisycon', advertiserId: o.advertiserId, retailer: o.retailer, currency: 'EUR', shop: shopOf(new URL(o.shopUrl).host.replace(/^www\./, '')),
    sites: o.sites, minPrice: o.minPrice ?? 8, maxPrice: o.maxPrice ?? 1500, maxPerSubcategory: 20000 });
  const base = daisyconField(o.shopUrl);
  const root = o.shopUrl.replace(/\/?$/, '/');
  // The page from the link; a link that hides it (dl=link?id=...) gives the product's own number, only for this programme.
  const field = (c, column) => {
    if (c === 'category_name') return column('category_name');
    const v = base(c, column);
    if (c !== 'merchant_deep_link' || (v && !o.keyOf)) return v;
    if (programmeOf(column('aw_deep_link')) !== String(o.advertiserId)) return '';
    return `${root}#product-${encodeURIComponent(o.keyOf ? o.keyOf(column) : column('merchant_product_id'))}`;
  };
  const productKey = o.keyOf ? get => o.keyOf(get) : pageKey;
  const rowInfo = get => ({ gender: get('dc_gender') || '', folder: o.folderOf ? o.folderOf(get) : '' });
  const displayName = name => noSale(clean(o.cut ? o.cut(String(name || '')) : name)).trim();
  const classify = ({ name, feedCategory = '', info = null }) => {
    const n = displayName(name);
    if (!n || (o.bare && o.bare.test(n))) return { reject: 'no product name in the feed' };
    const p = fashionPlace({ name: o.placeName ? o.placeName(name) : name, folder: (info && info.folder) || feedCategory, gender: info && info.gender, unisex: o.unisex });
    if (p.reject) return p;
    if (!o.sites.includes(p.site)) return { reject: `for ${p.site}: not one of this shop's sites` };
    return { ...p, name: n };
  };
  return { RULES, field, productKey, rowInfo, displayName, classify };
}
