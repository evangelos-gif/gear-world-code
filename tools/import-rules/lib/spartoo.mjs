// Spartoo's Dutch-language shops on Awin (Spartoo BE 8299 feed 20059 since 3 Dec 2026 (31087 was not refreshed), spartoo.be; Spartoo NL 8412 feed 113551, spartoo.nl):
// shoes, clothes and bags of many brands, one row per size. The shared part of tools/import-rules/we-spartoo-be.mjs and
// we-spartoo-nl.mjs. Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3,
// lessons L267.
//
// - Who the product is for is in the shop's link: ?sx=H (heren, men) goes to Men's Gear World, ?sx=B (jongens, boys) and
//   ?sx=G (meisjes, girls) to Kids' Gear World; ?sx=F (dames, women) stays out until Women's Gear World's lines are ready
//   (chat 4, L193). One shoe page can be sold for men and for women (the same x-number with ?sx=H and ?sx=F), so one card
//   is one page AND one audience ("x95-H" for men, "x95-K" for boys and girls together), and its link keeps ?sx=
//   (RULES.keepQuery) so the visitor lands on the men's or the children's sizes.
// - Where it goes is the shop's folder ("Schoenen > Sneakers > Heren sneakers"), read from merchant_product_category_path
//   (rowInfo) first: Spartoo BE feed 20059 writes only the last folder in merchant_category, Spartoo NL only the path. Beauty, home textiles, sport accessories, luggage and
//   shoe-care items stay out (no place on these sites); men's perfume goes to MGW Grooming & Fragrances > Fragrance.
// - The card name puts the brand first, as the NL feed already does ("Hoge Sneakers Converse  CHUCK TAYLOR" -> "Converse
//   Hoge Sneakers CHUCK TAYLOR"); a missing model ("Sneakers Joma  -") leaves "Joma Sneakers".
// - Caps (L164, L183): at most 600 cards per subcategory, 1,200 in Clothing (KGW has one Clothing group for all children's
//   clothes), so a catalogue of about 110,000 pages adds variety without burying the other shops. Shown only in its
//   country, in Dutch (sites/_shared/wave-g.js).
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, SERVICE } from './wave-a.mjs';

export const sxOf = url => (String(url || '').match(/[?&]sx=([A-Z])\b/) || [])[1] || '';
const pageId = url => (String(url || '').match(/-x(\d+)\.php/i) || [])[1] || '';

const SITE_OF = { H: 'mgw', B: 'kgw', G: 'kgw' };

// [folder pattern on "L1 > L2 > L3" (lower case, the gender word removed), MGW place, KGW place]; null = out on that site.
const SH = 'Shoes', CL = 'Clothing', BA = 'Bags & Accessories';
const PLACES = [
  [/schoenaccessoires|schoenonderhoud|veters|^accessoires > veters/, null, null, 'shoe care or laces'],
  [/^schoonheidsproducten > eau de (cologne|parfum|toilette)/, ['Grooming & Fragrances', 'Fragrance'], null, 'perfume (not for children)'],
  [/^(schoonheidsproducten|wonen|sport & outdoor|kantoor > (?!opbergmiddelen))/, null, null, 'beauty, home or sport accessory (no place on these sites)'],
  [/koffers|beautycases|koeltassen/, null, null, 'luggage or cool bag'],
  [/bh's|bh’s/, null, null, 'a bra'],
  // Shoes.
  [/sneakers|sportschoenen|hardloopschoenen|voetbalschoenen|basketbalschoenen|tennisschoenen|skateschoenen|fitness-schoenen|indoor sportschoenen|^schoenen > trail|schoenen met wieltjes/,
    [SH, 'Trainers'], [SH, 'Trainers']],
  [/laarzen|laarsjes|snowboots|wandelschoenen/, [SH, 'Boots'], [SH, 'Winter Boots']],
  [/pantoffels/, [SH, 'Slippers'], [SH, 'Slippers']],
  [/sandalen|slippers|teenslippers|sandaal/, [SH, 'Sandals'], [SH, 'Shoes']],
  [/^schoenen\b/, [SH, 'Shoes'], [SH, 'Shoes']],
  // Clothing.
  [/kousen|sokken|sportsokken|high socks|^accessoires > socks|panty/, [CL, 'Socks'], [CL, 'Socks']],
  [/pyjama|nachthemd/, [CL, 'Nightwear'], [CL, 'Nightwear & Loungewear']],
  [/^ondergoed|onderhemd|bodies|body's/, [CL, 'Underwear'], [CL, 'Clothing']],
  [/capuchon/, [CL, 'Hoodies'], [CL, 'Clothing']],
  [/trainingspak/, [CL, 'Tracksuits'], [CL, 'Clothing']],
  [/blazers|colberts/, [CL, 'Suits'], [CL, 'Clothing']],
  [/jassen|jacks|gilets|technische jassen|mantels/, [CL, 'Jackets'], [CL, 'Clothing']],
  [/truien > sweaters|^kleding > sweaters/, [CL, 'Sweatshirts'], [CL, 'Clothing']],
  [/truien|vesten/, [CL, 'Knitwear'], [CL, 'Clothing']],
  [/overhemden|blouses/, [CL, 'Shirts'], [CL, 'Clothing']],
  [/t-shirts|longsleeves|polo shirts|^kleding > tops|singlets|^kleding > topjes/, [CL, 'T-Shirts'], [CL, 'Clothing']],
  [/korte broeken|zwembroeken|sportbroeken > korte/, [CL, 'Shorts'], [CL, 'Clothing']],
  [/jeans|flared|bootcut/, [CL, 'Jeans'], [CL, 'Clothing']],
  [/broeken|pantalons|leggings|straight/, [CL, 'Trousers'], [CL, 'Clothing']],
  [/^kleding\b/, [CL, 'Clothing'], [CL, 'Clothing']],
  // Bags and accessories.
  [/schooltassen|rugzakken|rugtassen/, [BA, 'Bags'], ['School & Backpacks', 'School Bags']],
  [/etuis|schooletuis/, null, ['School & Backpacks', 'Pencil Cases'], 'pencil case (children only)'],
  [/sporttassen/, [BA, 'Bags'], ['School & Backpacks', 'Sports Bags']],
  [/tassen/, [BA, 'Bags'], ['Accessories', 'Bags & Backpacks']],
  [/portemonnees|portomonnees/, [BA, 'Wallets & Purses'], ['Accessories', 'Accessories']],
  [/zonnebrillen/, [BA, 'Sunglasses'], ['Accessories', 'Accessories']],
  [/petten|hoeden|mutsen/, [BA, 'Hats'], ['Accessories', 'Accessories']],
  [/riemen/, [BA, 'Belts'], ['Accessories', 'Accessories']],
  [/sjaals/, [BA, 'Scarves'], ['Accessories', 'Accessories']],
  [/handschoenen/, [BA, 'Gloves'], ['Accessories', 'Accessories']],
  [/^horloges/, ['Watches', "Men's Watches"], ['Accessories', 'Kids Watches']],
  [/^sieraden > armbanden/, ["Men's Jewellery", 'Bracelets'], null, 'jewellery (not for children)'],
  [/^sieraden > kettingen/, ["Men's Jewellery", 'Necklaces'], null, 'jewellery (not for children)'],
];

// The folder without the gender words: "Schoenen > Sneakers > Heren sneakers" -> "schoenen > sneakers > sneakers".
export function folderOf(path) {
  return String(path || '').toLowerCase().split(/\s*>\s*/).map(s => s.replace(/^(heren|dames|jongens|meisjes|kinder|kinderen)\s+/, '').trim())
    .filter(Boolean).join(' > ');
}

// The card name, the brand first: "Hoge Sneakers Converse  CHUCK TAYLOR" (BE) and "Converse  Hoge Sneakers CHUCK TAYLOR"
// (NL) both give "Converse Hoge Sneakers CHUCK TAYLOR".
export function cardName(name, brand = '') {
  let n = noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim().replace(/\s+-$/u, '').trim();
  const b = String(brand || '').trim();
  if (b && !n.toLowerCase().startsWith(b.toLowerCase() + ' ')) {
    const i = n.toLowerCase().indexOf(' ' + b.toLowerCase());
    if (i > 0) {
      const after = n.slice(i + 1 + b.length);
      if (after === '' || /^\s/.test(after)) n = `${n.slice(i + 1, i + 1 + b.length)} ${n.slice(0, i)}${after}`.replace(/\s{2,}/g, ' ').trim();
    }
  }
  return n.replace(/\s+-$/u, '').trim();
}

export function spartooShop(o) {
  // sameNameCheapest (L161): each colour of a model is its own page with the same name; one card per model and site,
  // the cheapest colour with its own link and picture (the NL dry run of 2 Dec 2026 had half of the cards twice or more).
  const RULES = Object.freeze({ ...rulesOf({ key: o.key, advertiserId: o.advertiserId, retailer: o.retailer, currency: 'EUR', shop: shopOf(o.host),
    sites: ['mgw', 'kgw'], minPrice: 10, maxPrice: 1500, maxPerSubcategory: 600, maxPerSubcategoryIn: { Clothing: 1200 }, keepQuery: true }),
  sameNameCheapest: true, sameNameCheapestReason: 'another colour of the same model at a higher price (the cheapest colour is kept, with its own link and picture)' });
  const feedFiles = archive => [join(archive, `${o.file}.csv.gz`), join(archive, `${o.file}.csv`)];
  // One card per page and audience (see above): the x-number of the page and H (men), K (boys and girls) or F (women).
  const productKey = get => {
    const link = get('merchant_deep_link');
    const id = pageId(link), sx = sxOf(link);
    return id && sx ? `x${id}-${sx === 'B' || sx === 'G' ? 'K' : sx}` : '';
  };
  // Spartoo NL writes its folders only in merchant_product_category_path.
  const rowInfo = get => ({ path: get('merchant_product_category_path') });
  const displayName = name => cardName(name);
  function classify({ name, feedCategory = '', url = '', brand = '', info = null }) {
    const n = cardName(name, brand);
    if (!n) return { reject: 'no name' };
    if (SERVICE.test(n)) return { reject: 'gift card or service' };
    const sx = sxOf(url);
    if (sx === 'F') return { reject: "a women's product (Women's Gear World's lines wait, L193)" };
    const site = SITE_OF[sx];
    if (!site) return { reject: 'no men\'s or children\'s mark in the link (?sx=)' };
    // The full folder path first (Spartoo BE feed 20059 writes only the last folder, "Nette schoenen", in merchant_category).
    const folder = folderOf((info && info.path) || feedCategory || '');
    if (!folder) return { reject: 'no shop folder' };
    for (const [re, men, kids, why] of PLACES) {
      if (!re.test(folder)) continue;
      const place = site === 'mgw' ? men : kids;
      if (!place) return { reject: why || 'no place for this folder' };
      return { site, siteCategory: place[0], subcategory: place[1], name: n };
    }
    return { reject: 'no place for this folder on these sites' };
  }
  return { RULES, feedFiles, productKey, rowInfo, displayName, classify };
}
