// Import rules for BricoInn (Tradeinn's DIY shop, Daisycon 20604, pounds, English) on Construction, Garden and Home Gear World (wave L3, chat 3,
// 30 Dec 2026, lessons L396; the owner, 29 Dec 2026: «να βάλεις όσα μπορείς»). Feed of 21 Dec 2026: 290,000 rows, one per size: workwear
// and safety shoes (Mascot, U-Power, Helly Hansen), tools (Bosch, Jbm, Cofan), garden, kitchen, lamps, office chairs. Pet supplies go to
// Pets Gear World (sites/zgw/sources.json). As KidInn and Tradeinn's other shops: it ships to the UK and its links say country=UK, so the
// default UK view, no deliversTo line.
//  - Google's folder says which site may take it; the site's own live rules (sites/_shared) say if and where, by the name.
//  - Electric things of this shop have a European plug ("EU Plug 220V"): not for UK buyers (L64), out.
//  - One card per model (sizes and colours are options: 83,000 rows are the same few hundred office chairs in every colour); the size, the
//    colour and "Men/Woman" leave the name.
import { daisyconField } from './lib/daisycon-shop.mjs';
import { rulesOf, noSale, clean } from './lib/wave-a.mjs';
import { makeRules as trade } from '../../sites/_shared/construction-rules.js';
import { makeRules as homeGarden } from '../../sites/_shared/home-garden-rules.js';

export const SHOP_URL = 'https://www.tradeinn.com/';
export const RULES = rulesOf({ key: 'wl-bricoinn', network: 'daisycon', advertiserId: 20604, retailer: 'BricoInn', currency: 'GBP', shop: /^https:\/\/(www\.|partners\.)?tradeinn\.com\//i,
  sites: ['cgw', 'ggw', 'hgw'], minPrice: 5, maxPrice: 5000, maxPerSubcategory: 20000 });
export const field = daisyconField(SHOP_URL);
// One card per model: the page's words have no size and no colour (".../bricoinn/en/mascot-crossover-00782-short-sleeve-t-shirt/142116320/p").
export const productKey = get => (String(get('merchant_deep_link')).match(/\/bricoinn\/en\/([^/?#]+)\//i) || [])[1] || '';

const CGW = trade('cgw').classify, HGW = homeGarden('hgw').classify, GGW = homeGarden('ggw').classify;
const COLOUR = '(?:Black|White|Grey|Silver|Golden|Gold|Clear|Blue|Red|Green|Yellow|Orange|Brown|Beige|Pink|Purple|Multicolor|Transparent)';
const TAIL = [/\s+EU \d{2}(?:[ /.-]\d+(?:\/\d+)?)?$/i, /\s+(?:Men|Woman|Women|Unisex)$/i, /\s+(?:\d{0,2}XS|XS|S|M|L|XL|\d{1,2}XL|XXL|XXXL)$/, /\s+(?:C|D)?\d{2} ?\/ ?\d{2}$/i, /\s+One Size(?: \/ .*)?$/i,
  new RegExp(`\\s+${COLOUR}(?:,${COLOUR})*(?:\\s+(?:C|D)?\\d{1,3}(?: x .*)?)?$`)];

export function displayName(name) {
  let n = noSale(clean(name)), before = '';
  while (n !== before) { before = n; for (const re of TAIL) n = n.replace(re, '').trim(); }
  return n;
}

const NOT = /\bEU plug\b|\brefurbished\b|replacement|spare part|\binsoles?\b|\bbooks?\b|energy drink|\bseeds?\b|pesticide|poison|mouse ?trap|rat ?trap|\bcage for rodents\b|water filter|insect (?:catcher|killer)|thermal paper|welded ring|\bjbm ref\b|rubber rotating|\bfixed wheel\b|gate automation|drawer (?:slide|base)|outer drawer|\bpants\b.*\b(?:kit|wardrobe)|lifting mechanism|(?:bed|table) legs?\b|\bcap \d|syphon|sanitary rubber|bed bugs|fleas|anti-scale|outdoor heater|wheel weights|iron chelate/i;
// Creative Cables sells lamp cables, holders and lamps: Home Gear World's lighting, never tools.
const LAMPS = /^Creative Cables\b/i;
const WEAR = /^(?:Apparel & Accessories|Business & Industrial\|Work Safety)/i, TOOLS = /^(?:Hardware|Business & Industrial)/i, GARDEN = /^Home & Garden\|Lawn & Garden/i;
const HOME = /^(?:Home & Garden|Furniture|Electronics\|Marine Electronics|Sporting Goods\|Outdoor Recreation\|Camping & Hiking\|Camping Cookware)/i;
// What the site's rules do not name, by Google's folder.
const BY_FOLDER = [[/Hardware Fasteners/i, 'Hand Tools', 'Hand Tools'], [/Sanding|Grinding|Tool Blades|Drill & Screwdriver/i, 'Power Tools', 'Power Tool Accessories'], [/\|Tools\|(?:Tool Keys|Screwdrivers|Pliers|Hammers|Tool Files|Carving|Cutters)/i, 'Hand Tools', 'Hand Tools']];
const kitchen = /pan\b|pot\b|knife|plate|bowl|cup|mug|glass|lid\b|lunch|mill\b|kitchen|mixer|cutlery|spoon|fork|tray|jar|bottle|flask|thermos|kettle|teapot|mould|mold|grater|colander/i;

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (NOT.test(String(name))) return { reject: 'European plug, spare part, filter, seeds or pest control' };
  const f = String(feedCategory).split(' > ')[0];
  if (/^Animals/i.test(f)) return { reject: 'pet supplies: Pets Gear World reads them' };
  const answer = (site, r) => ({ site, siteCategory: r.category, subcategory: r.subcategory, name: n });
  const path = f.replace(/\|/g, ' > ');
  if (LAMPS.test(n)) {
    const h = HGW(n, 'Lighting', '', null);
    return h.ok && h.category === 'Lighting' ? answer('hgw', h) : { reject: 'a lamp part without a lighting place' };
  }
  if (WEAR.test(f) && /jumpsuit|boiler ?suit|overalls?\b/i.test(n)) return { site: 'cgw', siteCategory: 'Workwear', subcategory: 'Coveralls & Overalls', name: n };
  if (GARDEN.test(f)) {
    const g = GGW(n, path, '', null);
    if (g.ok) return answer('ggw', g);
    const h = HGW(n, '', '', null);
    return h.ok ? answer('hgw', h) : { reject: `garden folder: ${g.reason}` };
  }
  if (WEAR.test(f) || TOOLS.test(f)) {
    const c = CGW(n, path, '', { tradeShop: true, sectionHints: false });
    if (c.ok && (!WEAR.test(f) || /Boots|Workwear|PPE/.test(c.category))) return answer('cgw', c);
    if (!WEAR.test(f)) {
      // Screws, bolts and hooks are never a home or garden product ("Split Ring Hanger" is no storage).
      if (!/Fasteners|Hardware Accessories$/i.test(f)) for (const r of [['ggw', GGW(n, '', '', null)], ['hgw', HGW(n, '', '', null)]]) if (r[1].ok) return answer(...r);
      for (const [re, siteCategory, subcategory] of BY_FOLDER) if (re.test(f)) return { site: 'cgw', siteCategory, subcategory, name: n, doubt: true };
    }
    return { reject: `tools and workwear: ${c.ok ? 'not workwear' : c.reason}` };
  }
  if (HOME.test(f)) {
    if (/^Sporting/i.test(f) && !kitchen.test(n)) return { reject: 'not a kitchen product' };
    const h = HGW(n, /^(?:Sporting|Electronics)/i.test(f) ? '' : path, '', null);
    if (h.ok) return answer('hgw', h);
    for (const r of [['ggw', GGW(n, '', '', null)], ['cgw', CGW(n, '', '', { sectionHints: false })]]) if (r[1].ok) return answer(...r);
    return { reject: `home: ${h.reason}` };
  }
  return { reject: 'a folder these sites do not take' };
}
