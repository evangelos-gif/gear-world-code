// Women's Gear World, the women's lines of chat 4 (4 Dec 2026, lessons L193, plan blocks «1/12 ~13:40» and «Παρ 4/12 ~17:00»):
// Goddiva, Gini London and Kaiia (UK shops, Awin), and the women's half of Didriksons UK. UK shops need no delivery line
// (the sites' default is GB), so their import needs no ALL UPDATES first.
//
// womenPlace(name, folder): where a women's garment goes on WGW. The name decides first, in this order, because a dress
// can have a "halter" neck and a skirt can sit in the shop's "Dresses" folder (feed of Goddiva, 4 Dec 2026):
// shoes, bags, scarves, gloves, hats, socks and tights, swimwear, skirts, jumpsuits and co-ords, dresses (also "Maxi",
// "Midi", "Midaxi" alone), then the garment words of the site (womenClothSub). Only when the name says nothing does the
// shop's folder decide. null: not a garment the site lists.
import { W, clean, noSale, SERVICE, shoeSub, womenClothSub } from './wave-a.mjs';

export { W, clean, noSale, SERVICE };

const SHOE = W(['shoes?', 'sneakers?', 'trainers?', 'boots?', 'booties', 'sandals?', 'heels', 'stilettos?', 'slingbacks?', 'pumps', 'mules?', 'loafers?',
  'ballet flats?', 'wellies', 'wellingtons?', 'slippers?']);
const BAG = W(['bags?', 'handbags?', 'totes?', 'clutch(?:es)?', 'purses?', 'crossbody', 'backpacks?', 'wallets?']);
const SCARF = W(['scarf', 'scarves', 'shawls?', 'snoods?', 'pashminas?']);
const GLOVE = W(['gloves?', 'mittens?']);
const HAT = W(['hats?', 'beanies?', 'berets?', 'caps?(?! sleeves?)', 'headbands?']);
const SOCK = W(['socks?']);
const TIGHT = W(['tights', 'stockings', 'hold-?ups']);
const SWIM = W(['swimsuits?', 'bikinis?', 'tankinis?', 'swimwear', 'one[- ]piece swimsuit']);
const SKIRT = W(['skirts?', 'skorts?']);
const ONE_PIECE = W(['jumpsuits?', 'playsuits?', 'rompers?', 'co[- ]?ords?', 'two[- ]piece', 'short sets?', 'lounge sets?']);
const DRESS = W(['dress', 'dresses', 'gowns?', 'maxi', 'midi', 'midaxi']);
// Singular words the shared table has only in the plural ("Scuba Crepe Jogger", "Satin Trouser").
const SINGULAR = [[W(['joggers?', 'trousers?', 'sweatpants?']), 'Trousers'], [W(['leggings?']), 'Leggings']];

const c = sub => ({ siteCategory: 'Clothing', subcategory: sub });
const a = sub => ({ siteCategory: 'Bags & Accessories', subcategory: sub });

function byName(n) {
  if (SHOE.test(n)) return { siteCategory: 'Shoes', subcategory: shoeSub(n, 'wgw') };
  if (BAG.test(n)) return a(/wallets?|purses?/i.test(n) && !/handbag/i.test(n) ? 'Wallets & Purses' : 'Bags');
  if (SCARF.test(n)) return a('Scarves');
  if (GLOVE.test(n)) return a('Gloves');
  if (HAT.test(n)) return a('Hats');
  if (SOCK.test(n)) return c('Socks');
  if (TIGHT.test(n)) return c('Tights & Stockings');
  if (SWIM.test(n)) return c('Clothing');
  if (SKIRT.test(n)) return c('Skirts');
  if (ONE_PIECE.test(n)) return c('Clothing');
  if (DRESS.test(n)) return c('Dresses');
  // "Hot Pants" are shorts (the shared table reads "pants" as trousers).
  if (W(['hot pants']).test(n)) return c('Shorts');
  const sub = womenClothSub(n, null);
  if (sub) return c(sub);
  for (const [re, s] of SINGULAR) if (re.test(n)) return c(s);
  if (/corsets?|bustiers?|bodysuits?|bralets?|bralettes?|crop\b|vests?/i.test(n)) return c('Tops & Blouses');
  return null;
}

function byFolder(f) {
  if (/boots/i.test(f)) return { siteCategory: 'Shoes', subcategory: 'Boots' };
  if (/shoe/i.test(f)) return { siteCategory: 'Shoes', subcategory: 'Shoes' };
  if (/hats|caps/i.test(f)) return a('Hats');
  if (/skirt/i.test(f)) return c('Skirts');
  if (/dress|maxi|midi|mini/i.test(f)) return c('Dresses');
  if (/jumpsuit|playsuit/i.test(f)) return c('Clothing');
  if (/swim/i.test(f)) return c('Clothing');
  if (/pyjama|loungewear|nightwear/i.test(f)) return c('Nightwear');
  if (/legging/i.test(f)) return c('Leggings');
  if (/jogger|trouser/i.test(f)) return c('Trousers');
  if (/shorts/i.test(f)) return c('Shorts');
  if (/hood/i.test(f)) return c('Hoodies');
  if (/sweatshirt/i.test(f)) return c('Sweatshirts');
  if (/knit/i.test(f)) return c('Knitwear');
  if (/outerwear|jacket|coat/i.test(f)) return c('Jackets & Coats');
  if (/tops|bralet/i.test(f)) return c('Tops & Blouses');
  if (/scar(f|ves)|shawl/i.test(f)) return a('Scarves');
  if (/gloves/i.test(f)) return a('Gloves');
  if (/bags/i.test(f)) return a('Bags');
  if (/^(women\s*>\s*)?clothing$/i.test(f)) return c('Clothing');
  return null;
}

export function womenPlace(name, folder = '') {
  const n = String(name || '');
  const f = String(folder || '').trim();
  const p = byName(n) || byFolder(f);
  return p ? { site: 'wgw', ...p } : null;
}

// The shop's own product page (one card per page: the feed has one row per size), as a short stable id.
export function pagePath(get) {
  try {
    const path = new URL(get('merchant_deep_link')).pathname.replace(/^\/+|\/+$/g, '');
    if (/^[A-Za-z0-9][A-Za-z0-9/._-]{2,180}$/.test(path)) return path;
  } catch { /* no link */ }
  return '';
}

// A name that starts or ends with the shop's own brand ("Goddiva Petal Bow ...", "... - Black by Goddiva"): the brand is on
// the card already. Kept when fewer than 2 words would be left.
export function withoutBrand(name, brands) {
  let n = noSale(clean(name));
  for (const b of brands) {
    const e = b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = n.replace(new RegExp(`\\s+by\\s+${e}\\s*$`, 'i'), '').replace(new RegExp(`^${e}\\s+`, 'i'), '').trim();
    if (m !== n && m.split(/\s+/).length >= 2) n = m;
  }
  return n.replace(/\s{2,}/g, ' ').trim();
}
