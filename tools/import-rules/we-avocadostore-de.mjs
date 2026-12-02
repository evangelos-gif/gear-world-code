// Import rules for Avocadostore DE (Awin 19075, feed 69595, avocadostore.de, euros, German names), a marketplace of
// sustainable fashion and home brands, on Men's Gear World (men's and unisex clothes, shoes, bags and accessories), Kids'
// Gear World (children's and baby clothes and shoes, baby care, toys) and Home Gear World (bed linen, towels, table linen).
// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3, list
// tools/massive/wave-g-1203.json (lessons L267). Feed of 1 Dec 2026: 544,587 rows (one per size and colour), 60,537
// products (parent_product_id). The feed says nobody's gender, so the NAME decides: Herren, Männer, Men or Unisex to MGW;
// Kinder, Kids, Baby, Jungen, Mädchen (or the shop's baby folders and its toys) to KGW. Products named for women only, or
// for nobody, stay out (Women's Gear World's lines wait, L193). Posters and art prints, food, cosmetics, health, erotic
// products, books, office supplies and electronics stay out. Germany only, in German (sites/_shared/wave-g.js).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';
import { EXPLICIT } from './lib/wave-b.mjs';

export const RULES = rulesOf({ key: 'we-avocadostore-de', advertiserId: 19075, retailer: 'Avocadostore DE', currency: 'EUR',
  shop: shopOf('avocadostore.de'), sites: ['mgw', 'kgw', 'hgw'], minPrice: 5, maxPrice: 1500, maxPerSubcategory: 500,
  // KGW keeps all children's clothes in one "Clothing" group (L183): up to 2,000 there.
  maxPerSubcategoryIn: { Clothing: 2000 } });

// Only feed 69595 (the PC has three feeds of programme 19075; the profile of 1 Dec 2026 read this one).
export const feedFiles = archive => [join(archive, 'AWIN_19075_69595.csv.gz'), join(archive, 'AWIN_19075_69595.csv')];

// The card name: the feed name without a sale word (L107) and without the shop's " | FSC | Hergestellt im ..." tail.
export const displayName = name => noSale(String(name || '')).replace(/\s+\|\s+.*$/u, '').replace(/\s{2,}/g, ' ').trim();

const KIDS = /kinder|\bkids?\b|\bbab(y|ys|ies)\b|baby-|jungen|junge\b|mädchen|maedchen|kleinkind|toddler|\bjunior\b/i;
// A women's product whose design name has a children's word ("Damen Raglan Longsleeve Schaukelmädchen"): not for children.
const STRONG_KIDS = /kinder|\bkids?\b|\bbab(y|ys|ies)\b|baby-|\bjungen\b|kleinkind|toddler/i;
const WOMEN = /damen|frauen|\bwomen|\bladies\b/i;
const MEN = /herren|männer|maenner|\bmen'?s?\b|\bunisex\b/i;
const WOMEN_ONLY = /\b(kleid|kleider|rock|röcke|bluse|blusen|bh|bra|bralette|leggings?|still\w*|umstands\w*|schwangerschaft\w*|brautmode\w*)\b/i;
// [pattern on "name | folder" (lower case), category, subcategory]; the first match wins.
const W = (...w) => new RegExp(`(${w.join('|')})`, 'i');
// Men's Gear World: shoes by the shoe folder, accessories by their folders, clothes by the name (then the folder).
const MGW_SHOES = [
  [W('sneaker', 'turnschuh', 'laufschuh'), 'Shoes', 'Trainers'],
  [W('stiefel', '\\bboots?\\b', 'chelsea'), 'Shoes', 'Boots'],
  [W('sandale', 'zehentrenner', 'slides?\\b', 'badelatsch', 'clogs?\\b'), 'Shoes', 'Sandals'],
  [W('hausschuh', 'pantoffel', 'hüttenschuh', 'filzschuh', 'puschen'), 'Shoes', 'Slippers'],
];
const MGW_ACC = [
  [W('gürtel'), 'Bags & Accessories', 'Belts'],
  [W('sonnenbrille'), 'Bags & Accessories', 'Sunglasses'],
  [W('handschuh'), 'Bags & Accessories', 'Gloves'],
  [W('schals', 'schal\\b', 'halstuch', 'halstücher', 'bandana', 'loop\\b'), 'Bags & Accessories', 'Scarves'],
  [W('kopfbekleidung', 'hüte', 'mütze', 'beanie', '\\bcap\\b', '\\bhut\\b', 'stirnband', 'bucket hat', 'fischerhut'), 'Bags & Accessories', 'Hats'],
  [W('geldbeutel', 'geldbörse', 'portemonnaie', 'wallet', 'kartenetui'), 'Bags & Accessories', 'Wallets & Purses'],
  [W('schmuck > ringe'), "Men's Jewellery", 'Rings'],
  [W('schmuck > halsketten'), "Men's Jewellery", 'Necklaces'],
  [W('schmuck > armbänder'), "Men's Jewellery", 'Bracelets'],
  [W('rucksäcke', 'rucksack', 'tasche', 'taschen', '\\bbag\\b'), 'Bags & Accessories', 'Bags'],
];
const MGW_CLOTHES = [
  [W('socke', 'strumpf'), 'Clothing', 'Socks'],
  [W('boxershorts?', 'boxer\\b', 'unterhose', 'unterhemd', 'unterwäsche', '\\bslip\\b'), 'Clothing', 'Underwear'],
  [W('schlafanzug', 'pyjama', 'bademantel', 'nachtwäsche', 'loungewear'), 'Clothing', 'Nightwear'],
  [W('hoodie', 'hoody', 'kapuzen'), 'Clothing', 'Hoodies'],
  [W('sweatshirt', 'sweater', 'sweatjacke', 'crewneck'), 'Clothing', 'Sweatshirts'],
  [W('sakko', 'anzug', 'blazer'), 'Clothing', 'Suits'],
  [W('jacke', 'mantel', 'parka', 'weste', 'anorak', 'fleece'), 'Clothing', 'Jackets'],
  [W('pullover', 'strick', 'cardigan', '\\bpulli\\b'), 'Clothing', 'Knitwear'],
  [W('polo'), 'Clothing', 'T-Shirts'],
  [W('hemd'), 'Clothing', 'Shirts'],
  [W('t-shirt', 'shirt', 'longsleeve', 'tanktop', '\\btop\\b'), 'Clothing', 'T-Shirts'],
  [W('jeans'), 'Clothing', 'Jeans'],
  [W('shorts', 'kurze hose', 'badehose', 'bermuda'), 'Clothing', 'Shorts'],
  [W('hose', 'chino', 'jogger', 'sweatpants'), 'Clothing', 'Trousers'],
];
const KGW = [
  [W('sneaker', 'turnschuh'), 'Shoes', 'Trainers', true],
  [W('stiefel', '\\bboots?\\b'), 'Shoes', 'Winter Boots', true],
  [W('hausschuh', 'pantoffel', 'krabbelschuh', 'puschen'), 'Shoes', 'Slippers', true],
  [W('(?<!hand)schuh', 'sandale', 'ballerina'), 'Shoes', 'Shoes', true],
  [W('socke', 'strumpf'), 'Clothing', 'Socks'],
  [W('schlafanzug', 'pyjama', 'schlafsack', 'nachtwäsche'), 'Clothing', 'Nightwear & Loungewear'],
  [W('lätzchen'), 'Baby & Toddler', 'Bibs'],
  [W('stilltuch', 'stilltücher'), 'Baby & Toddler', 'Breastfeeding Covers'],
  [W('windel'), 'Baby & Toddler', 'Nappies'],
  [W('puckdecke', 'einschlagdecke', 'pucksack'), 'Baby & Toddler', 'Swaddling Blankets'],
  [W('rassel'), 'Baby & Toddler', 'Rattles'],
  [W('wickeltasche'), 'Baby & Toddler', 'Nappy Bags'],
  [W('babyspielwaren', 'greifling', 'beißring'), 'Baby & Toddler', 'Baby Activity Toys'],
  [W('kleinkindmöbel'), 'Baby & Toddler', 'Baby & Toddler Furniture'],
  [W('puzzle'), 'Toys & Games', 'Jigsaw Puzzles'],
  [W('brettspiel', 'kartenspiel', 'gesellschaftsspiel'), 'Toys & Games', 'Board Games'],
  [W('bausteine', 'bauspielzeug', 'bauklötze'), 'Toys & Games', 'Construction Set Toys'],
  [W('malen', 'zeichnen', 'bastel'), 'Toys & Games', 'Arts & Crafts'],
  [W('kuscheltier', 'plüsch', 'stofftier'), 'Toys & Games', 'Stuffed Animals & Cuddly Toys'],
  [W('puppe'), 'Toys & Games', 'Dolls'],
  [W('spielzeug', 'spiele\\b'), 'Toys & Games', 'Toys & Games'],
  [W('rucksack', 'rucksäcke', 'schulranzen', 'kindergartentasche'), 'School & Backpacks', 'School Bags'],
  [W('federmäppchen', 'mäppchen'), 'School & Backpacks', 'Pencil Cases'],
  [W('mütze', 'beanie', '\\bhut\\b', 'kopfbedeckung', 'schal', 'handschuh', 'sonnenbrille', 'halstuch'), 'Accessories', 'Accessories'],
  [W('wickelauflage'), 'Baby & Toddler', 'Changing Mats & Trays'],
  [W('wetbag', 'nasstasche'), 'Baby & Toddler', 'Nappy Wet Bags'],
  [W('bekleidung', 'kleidung', 'body', 'strampler', 'shirt', 'hose', 'jacke', 'pullover', 'kleid', 'overall', 'leggings', 'hoodie', 'sweater', 'sweatshirt',
    '\\btop\\b', 'shorts', 'rock\\b', 'kleidchen', 'cardigan', 'weste', 'mantel', 'anzug', 'tunika', 'bluse', 'pulli'), 'Clothing', 'Clothing'],
];
const HGW = [
  [W('tischdecke', 'tischläufer', 'tischwäsche', 'serviette', 'geschirrtuch', 'geschirrtücher', 'tischset'), 'Kitchen & Dining', 'Table Linen'],
  [W('spannbettla', 'spannbetttuch', 'bettlaken', 'betttuch', '\\blaken\\b'), 'Bedding & Bath', 'Bed Sheet'],
  [W('bettwäsche', 'bettbezug', 'kissenbezug', 'kopfkissenbezug', 'deckenbezug', 'bezug\\b', 'garnitur'), 'Bedding & Bath', 'Bed Linen'],
  [W('bettdecke', 'steppdecke', 'daunendecke'), 'Bedding & Bath', 'Duvet'],
  [W('bademantel'), 'Bedding & Bath', 'Bathrobe'],
  [W('badematte', 'badteppich', 'badvorleger'), 'Bedding & Bath', 'Bath Mat'],
  [W('handtuch', 'handtücher', 'saunatuch', 'duschtuch', 'badetuch', 'gästetuch', 'waschlappen'), 'Bedding & Bath', 'Towel'],
  [W('kissen'), 'Bedding & Bath', 'Pillow'],
];

const OUT = [
  [/^(nahrungsmittel|gesundheit|medien|elektronik|bürobedarf|kunst & unterhaltung|für erwachsene|heimwerkerbedarf|sportartikel|tiere)/, 'food, health, books, office, art, tools, sport, pets or adult products (no place on these sites)'],
  [/^heim & garten > dekoration > kunst|poster|leinwand/, 'a poster or art print'],
];

const placeIn = (list, text) => {
  for (const [re, cat, sub] of list) if (re.test(text)) return [cat, sub];
  return null;
};

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  const path = String(feedCategory || '').toLowerCase().replace(/\s*>\s*/g, ' > ').trim();
  const text = `${n.toLowerCase()} | ${path}`;
  if (SERVICE.test(n) || /gutschein/i.test(n)) return { reject: 'gift card or service' };
  if (EXPLICIT.test(text)) return { reject: 'explicit words (never on a card)' };
  for (const [re, why] of OUT) if (re.test(path) || (re.source.includes('poster') && re.test(n.toLowerCase()))) return { reject: why };
  // Home Gear World: the shop's bed, bath and table linen folders.
  if (/^heim & garten > (bett- und haushaltswäsche|badzubehör > badematten)/.test(path)) {
    const p = placeIn(HGW, n.toLowerCase()) || placeIn(HGW, path) || ['Bedding & Bath', 'Bed Linen'];
    return { site: 'hgw', siteCategory: p[0], subcategory: p[1], name: n };
  }
  if (/^(heim & garten|möbel(?! > baby)|taschen & gepäck > koffer)/.test(path)) return { reject: 'a home or furniture product (only bed, bath and table linen are planned)' };
  // Kids' Gear World: a children's or baby word, the shop's baby folders, or its toys.
  const kidsFolder = /baby- & kleinkind|^baby & kleinkind|^spielzeuge & spiele|baby- & kleinkindmöbel|wickeltaschen/.test(path);
  if ((KIDS.test(n) && !(WOMEN.test(n) && !STRONG_KIDS.test(n))) || kidsFolder) {
    const p = placeIn(KGW, n.toLowerCase()) || placeIn(KGW, path) || (/^baby & kleinkind/.test(path) ? ['Baby & Toddler', 'Baby & Toddler'] : null);
    if (!p) return { reject: "a children's product with no place on Kids' Gear World" };
    return { site: 'kgw', siteCategory: p[0], subcategory: p[1], name: n };
  }
  // Men's Gear World: named for men, or unisex.
  if (!MEN.test(n)) return { reject: "named for women only or for nobody (Women's Gear World's lines wait, L193)" };
  if (WOMEN_ONLY.test(n) || /kleider|röcke|brautmode|schwangerschaft|haaraccessoires|damenhygiene/.test(path)) return { reject: "a women's garment" };
  if (!/^(bekleidung & accessoires|taschen & gepäck)/.test(path)) return { reject: "no place on Men's Gear World for this folder" };
  const mgw = p => ({ site: 'mgw', siteCategory: p[0], subcategory: p[1], name: n });
  if (/^bekleidung & accessoires > schuhe/.test(path)) return mgw(placeIn(MGW_SHOES, n.toLowerCase()) || ['Shoes', 'Shoes']);
  if (/^(bekleidung & accessoires > (bekleidungsaccessoires|handtaschen|schmuck)|taschen & gepäck)/.test(path)) {
    const p = placeIn(MGW_ACC, path) || placeIn(MGW_ACC, n.toLowerCase());
    return p ? mgw(p) : { reject: "no place on Men's Gear World for this accessory" };
  }
  if (/unterwäsche & socken/.test(path)) return mgw(/socke|strumpf/i.test(n) ? ['Clothing', 'Socks'] : ['Clothing', 'Underwear']);
  const p = placeIn(MGW_CLOTHES, n.toLowerCase()) || placeIn(MGW_CLOTHES, path);
  if (p) return mgw(p);
  if (/^bekleidung & accessoires > bekleidung/.test(path)) return mgw(['Clothing', 'Clothing']);
  return { reject: "no place on Men's Gear World for this product" };
}
