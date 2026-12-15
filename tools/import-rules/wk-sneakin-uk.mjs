// Sneakin UK (Awin advertiser 85621, feed 94899, sneakin.co.uk, pounds) on Women's, Men's and Kids' Gear World (wave K1,
// chat 3, 15 Dec 2026, lessons L288; owner 15/12 ~00:40: «να μπουν όλα μα ένα massive import», at most 50,000 per very big
// shop). Feed of 12 Dec 2026: 939,201 rows, one per size, 204,315 products, all in stock, all in pounds: a French
// fashion and sneaker shop's UK site (s.Oliver, adidas, Urban Classics, G-Star, Superdry). English names that start with
// the kind ("T-shirt Urban Classic basic tall", "Sandals Birkenstock Arizona"); French folders «universe > kind > age >
// gender» («Lifestyle > Sneakers > Adulte > Femme»).
//  - Only the «Lifestyle» universe (fashion). Supporter shops (team shirts, L257), hunting, workwear, riding, hygiene,
//    prescription frames, insoles, keyrings, luggage, aprons and towels stay out.
//  - Adulte + Femme -> WGW; Adulte + Homme or Mixte -> MGW (a bra, a dress or a skirt of «Mixte» goes to WGW);
//    Junior and Baby -> KGW.
//  - The card name keeps the shop's English name; its sizes are the options of one card (joinSameName).
//  - At most 2,500 per subcategory: about 90,000 of the 204,315 products (owner 15/12: «βάλε περισσότερα προϊόντα να
//    γίνει overnight», up from 1,000 and the first pass's 50,000).
//    A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, SERVICE, wgwFashion, mgwFashion } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wk-sneakin-uk', advertiserId: 85621, retailer: 'Sneakin UK', currency: 'GBP',
  shop: shopOf('sneakin.co.uk'), sites: ['wgw', 'mgw', 'kgw'], minPrice: 5, maxPrice: 1500, maxPerSubcategory: 2500, joinSameName: true });

export const displayName = name => noSale(String(name || '').replace(/\s+/g, ' ').trim());

// The French kind of the folder, in the English words the fashion lists know.
const KIND = [
  [/^t-shirt|^top$|^débardeur|^tunique|^maillot$/i, 't-shirt top'],
  [/^sneakers|^chaussures de (marche|randonnée)|^chaussures bateau|^derbie|^mocassins|^ballerines|^escarpins|^espadrilles/i, 'shoes'],
  [/^bottines|^bottes/i, 'boots'],
  [/^sandales|^tongs|^claquettes|^mules|^sabots/i, 'sandals'],
  [/^chaussons|^pantoufles/i, 'slippers'],
  [/^sweatshirt|^pull|^cardigan|^polaire|^gilet$/i, 'sweatshirt jumper'],
  [/^soutien-gorge|^brassière/i, 'bra'],
  [/^culotte$|^string|^tanga|^shorty|^slip|^boxer|^caleçon|^panty/i, 'underwear'],
  [/^jeans$|^jupe en jean/i, 'jeans'],
  [/^pantalon|^legging/i, 'trousers'],
  [/^chemise|^chemisier|^surchemise|^blouse/i, 'shirt blouse'],
  [/^robe/i, 'dress'],
  [/^jupe|^mini jupe/i, 'skirt'],
  [/^short$|^bermuda/i, 'shorts'],
  [/^short de bain|maillot de bain|^haut de maillot|^bas de maillot/i, 'swimwear'],
  [/^veste|^doudoune|^parka|^manteau|^blouson|^bomber|^coupe-vent|^anorak|^blazer/i, 'jacket coat'],
  [/^polo/i, 'polo shirt'],
  [/^chaussettes|^collant/i, 'socks'],
  [/^pyjama|^nuisette/i, 'pyjamas'],
  [/^combinaison|^salopette|^ensemble$|^survêtement/i, 'jumpsuit tracksuit'],
  [/^costume|^gilet de costume/i, 'suit'],
  [/^bonnet|^casquette|^bob$|^béret|^chapeau|^bandeau/i, 'hat cap'],
  [/^écharpe|^foulard|^tour de cou/i, 'scarf'],
  [/^gants|^moufles/i, 'gloves'],
  [/^ceinture/i, 'belt'],
  [/^sac|^sacoche|^trousse$|^portefeuille/i, 'bag'],
  [/^lunettes de soleil/i, 'sunglasses'],
  [/^montre/i, 'watch']
];
const NOT_KIND = /^(boutique du supporter|lunettes de vue|semelles|serviette|tablier|parapluie|porte-clé|valise|sac de voyage|trousse de toilette|chaussures de (sécurité|chasse)|culotte menstruelle|grenouillère)$/i;
const AGES = new Set(['Adulte', 'Junior', 'Baby']);
const GENDERS = new Set(['Femme', 'Homme', 'Mixte']);
const WOMEN_ONLY = /^(soutien-gorge|brassière|robe|jupe|mini jupe|chemisier|blouse|collant|escarpins|ballerines|nuisette|string|tanga|culotte$|shorty|panty)/i;

// «Lifestyle > Sneakers > Adulte > Femme» -> { universe, kind, age, gender }.
export function folderOf(feedCategory = '') {
  const p = String(feedCategory || '').split('>').map(s => s.trim()).filter(Boolean);
  return { universe: p[0] || '', kind: p[1] || '', age: p.find(x => AGES.has(x)) || '', gender: p.find(x => GENDERS.has(x)) || '' };
}

function kidsPlace(n, words) {
  const t = `${n} ${words}`;
  if (/\b(shoes|boots|sandals|slippers|trainers|sneakers)\b/i.test(t)) return /\bboots\b/i.test(words) ? ['Shoes', 'Winter Boots'] : ['Shoes', 'Shoes'];
  if (/\bsocks\b/i.test(words)) return ['Clothing', 'Socks'];
  if (/\bpyjamas\b/i.test(words)) return ['Clothing', 'Nightwear & Loungewear'];
  if (/\b(hat cap|scarf|gloves|belt|bag|sunglasses|watch)\b/i.test(words)) return ['Accessories', 'Accessories'];
  return ['Clothing', 'Clothing'];
}

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const f = folderOf(feedCategory);
  if (f.universe !== 'Lifestyle') return { reject: 'not the fashion universe (supporter, hunting, workwear, riding, hygiene)' };
  if (NOT_KIND.test(f.kind)) return { reject: 'supporter shirt, frames, insoles, luggage or household' };
  const k = KIND.find(([re]) => re.test(f.kind));
  if (!k) return { reject: 'a kind of the shop the sites do not list' };
  const words = k[1];
  if (f.age === 'Junior' || f.age === 'Baby') {
    const [cat, sub] = kidsPlace(n, words);
    return { site: 'kgw', siteCategory: cat, subcategory: sub, name: n };
  }
  if (f.age !== 'Adulte' || !f.gender) return { reject: 'no age or gender in the folder' };
  const site = f.gender === 'Femme' || (f.gender === 'Mixte' && WOMEN_ONLY.test(f.kind)) ? 'wgw' : 'mgw';
  const p = site === 'wgw' ? wgwFashion(n, words) : mgwFashion(n, words);
  if (!p) return { reject: 'not fashion the site lists' };
  return { site, ...p, name: n };
}
