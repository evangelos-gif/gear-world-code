// The shops whose Awin feed exists only in the Google format (wave M, chat 3, 1 Jan 2027, lessons L407; the owner, 31 Dec 2026 and
// 1 Jan 2027: «Ετοίμασέ το για Δευτέρα», «Αν προλαβαίνεις Κυριακή πρωί»). One engine for all of them; what each shop sells, where and
// why is in lib/wave-m-shops.mjs and every tools/import-rules/wm-*.mjs file is one line of it.
//
// The feeds are Shopify exports: one row per size and colour, the title is «<product> - <option> / <option>», the link is the
// shop's own page with ?variant=, and gender, age and sale_price are empty. So: one card per page, the words all its options share
// as the name, the lowest price in stock, and the place from the name first and Google's folder second. What has no clear place stays out.
import { join } from 'node:path';
import { googleField, stripOption } from './google-feed.mjs';
import { rulesOf, shopOf, noSale, clean, hgwPlace, hgwName, wgwFashion, mgwFashion, audience, CHARACTER, SERVICE, W } from './wave-a.mjs';
import { gardenPlace, furnitureSub } from './garden.mjs';
import { builderPlace } from './builders-merchant.mjs';
import { ggwSub } from './wave3-legacy.mjs';

// Never on any site (the owner's standing rules, L107, L238, L253): health, supplements, smoking, vapes, alcohol, adult, weapons,
// digital goods, services, subscriptions, samples, used goods.
export const NEVER = W(['gift ?cards?', 'e-?gift', 'vouchers?', 'samples?', 'swatch(?:es)?', 'subscriptions?', 'membership', 'downloads?', 'digital (?:file|pattern|download|gift|print|product|card)s?', 'pdf', 'e-?books?',
  'vitamins?', 'supplements?', 'gummies', 'probiotics?', 'collagen', 'capsules?(?! (?:dishwasher|coffee))', 'cbd', 'hemp (?:oil|seed|gumm\\w+)', 'cannabis', 'vapes?', 'vaping', 'e-?liquids?', 'nicotine', 'cigarettes?', 'cigars?',
  'ashtrays?', 'windaschenbecher', 'aschenbecher', 'lighters?', 'whisk(?:y|ey)', 'vodka', 'liqueur', '(?<!glue )(?<!massage )(?<!spray )(?<!caulking )guns?', 'rifles?', 'pistols?', 'ammo', 'machetes?', 'daggers?', 'swords?',
  'refurbished', 'refurbs?', 'pre-?owned', 'second hand', 'b-?ware', 'open[- ]box', 'price difference', 'extra (?:money|fee|payment)', 'deposit', 'donation', 'discontinued',
  'worry-free', 'order protection', 'route protection', 'mystery(?: box)?', 'custom order', 'test(?: product)?', 'do not (?:buy|order)', 'replacement fee', 'installation', 'rush fee',
  'free gift', 'not for sale', 'wholesale', 'pre-?orders?', 'rental', 'online courses?', 'tickets?', 'medical', 'prescription', 'pill', 'pills']);
export const ADULT = W(['sexy?', 'porn\\w*', 'nsfw', 'nude (?:woman|women|lady|art|photo)\\w*', 'naked', 'boobs?', 'tits?', 'dick', 'cock', 'pussy', 'penis', 'fuck\\w*', 'f\\*\\w*', 'sh[i*]t\\w*', 'bitch\\w*', 'wank\\w*', 'bastards?', 'arse\\w*',
  'whore', 'slut\\w*', 'bdsm', 'fetish', 'stoner', 'weed', 'marijuana', '420', 'stripper', 'erotic\\w*', 'lingerie costume', 'orgasm\\w*', 'twat', 'bollocks', 'cunt']);
const MORE_CHARACTERS = W(['grinch', 'griswold', 'christmas vacation', 'simpsons', 'family guy', 'rick and morty', 'nintendo', 'zelda', 'playstation', 'xbox', 'stranger things', 
  'beetlejuice', 'chucky', 'freddy krueger', 'jason voorhees', 'pennywise', 'michael myers', 'ghostbusters', 'wizard of oz', 'dc comics', 'harley quinn', 'wonder woman', 'deadpool',
  'wolverine', 'captain america', 'iron man', 'hulk', 'black panther', 'spongebob', 'ninja turtles', 'tmnt', 'scooby\\W?doo', 'looney tunes', 'bugs bunny', 'snoopy', 'garfield',
  'nfl', 'nba', 'mlb', 'nhl', 'ncaa', 'fifa', 'jurassic', 'transformers', 'power rangers', 'mandalorian', 'grogu', 'yoda', 'darth vader', 'stormtrooper', 'lord of the rings', 'naruto', 'dragon ball',
  'one piece figure', 'squid game', 'wednesday addams', 'addams', 'elvis', 'michael jackson', 'freddie mercury', 'biden', 'taylor swift', 'coca[- ]?cola', 'verstappen', 'lewis hamilton', 'formula 1', 'f1', 'premier league', 'liverpool fc', 'man(?:chester)? (?:utd|united|city)', 'arsenal', 'chelsea fc', 'peaky blinders', 'beatles', 'bowie', 'metallica', 'budweiser', 'jack daniels', 'nasa']);
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;
// An older price or an offer inside a name («【New Year Sale】», «(Save $20)», «| 50% Off»).
const OFFER = /[【[(（][^】\])）]{0,60}(?:sale|save|off|deal|new year|black friday|clearance|hot|free shipping|best seller|presale|limited)[^】\])）]{0,40}[】\])）]/gi;

const ALL_CAPS = s => s === s.toUpperCase() && /[A-Z]{4}/.test(s);
const titleCase = s => s.toLowerCase().replace(/(^|[\s/(&+-])([a-zà-ž])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Uv|Led|Usb|Uk|Us|Ii|Iii|Diy|Tv)\b/g, m => m.toUpperCase());

// The maker in front of a name that never says it (Electronic Express): the brand column is the supplier's company name in
// capitals («BOSE CORPORATION», «JBL HARMAN/KARDON»). Shared with tools/tgw-import-plan.mjs ("brandInName").
const MAKERS = { 'anolon gourmet cookware': 'Anolon', 'lodge manufacturing': 'Lodge', 'vornado air': 'Vornado', 'irobot': 'iRobot', 'stinger by aamp': 'Stinger', 'prestige by audiovox': 'Prestige', 'night owl security products': 'Night Owl', 'traeger grills': 'Traeger', 'napoleon grills': 'Napoleon', 'hyperx gaming': 'HyperX', 'tp-link': 'TP-Link', 'asus computer': 'ASUS', 'jbl harman/kardon': 'JBL', 'aamp of america': 'AAMP', 'sony': 'Sony', 'seiko corporation of usa': 'Seiko', 'ge': 'GE', 'go-pro': 'GoPro', 'micro-soft surface': 'Microsoft', 'kitchen aid': 'KitchenAid', 'yeti': 'YETI', 'amazon kindle': 'Amazon', 'asus': 'ASUS', 'hp': 'HP', 'lg': 'LG', 'jvc': 'JVC', 'zzzzzz': '', 'n/a': '', 'unbranded': '', 'generic': '' };
export function makerName(brand) {
  const b = String(brand || '').replace(/\s+/g, ' ').trim(), k = b.toLowerCase();
  if (k in MAKERS) return MAKERS[k];
  const t = b.replace(/,?\s*\b(?:llc|ltd|inc|co|corp|corporation|company|usa|u\.s\.a|of usa|of america|industries|indus|technology|international|electronics america|america|manufacturing|air conditioning|by aamp|by audiovox|security products)\b\.?/gi, '').replace(/[\s.,]+$/, '').trim();
  return t === t.toUpperCase() ? t.replace(/[A-Z]{4,}/g, w => w[0] + w.slice(1).toLowerCase()) : t;
}

// The name every option of a page shares. Shopify writes «<product> - <options>»: the last « - » is cut when it is the option.
export function sharedName(names) {
  const list = [...new Set(names.map(n => clean(n)))];
  if (!list.length) return '';
  const w = list.map(n => n.split(' '));
  const out = [];
  for (let i = 0; i < w[0].length && w.every(x => x[i] === w[0][i]); i++) out.push(w[0][i]);
  let s = out.join(' ').replace(/[\s\-–/,|(]+$/, '').trim();
  // all the sizes of one colour: «Sweater - Black» stays readable, a lone option letter does not.
  s = s.replace(/\s+[-–]\s+(?:UK|EU|US|Size|One|Default Title)$/i, '').trim();
  return s;
}

export function googleShop(o) {
  const region = o.region || (o.currency === 'GBP' ? 'en_GB' : o.currency === 'EUR' ? 'de_DE' : 'en_US');
  const RULES = rulesOf({ maxPerSubcategory: 2000, minPrice: 5, maxPrice: 5000, commonVariantName: true, ...o, shop: o.shop || shopOf(...[].concat(o.host)) });
  const feedFiles = archive => [join(archive, `${o.advertiserId}-retail-${region}.csv.gz`)];
  // keyByVariant (InStock UK): the sites already hold its cards under the number of the page's first option («122444:48129831141641»),
  // so the card keeps that number: the first ?variant= the feed gives for the page, the same on every run.
  const firstOption = new Map();
  const productKey = get => { const page = pageOf(get); if (!o.keyByVariant || !page) return page;
    if (!firstOption.has(page)) firstOption.set(page, (/[?&]variant=(\d+)/.exec(get('merchant_deep_link')) || [])[1] || page);
    return firstOption.get(page); };
  const pageOf = get => { try { const u = new URL(get('merchant_deep_link')); return `${u.origin}${u.pathname}`.replace(/\/+$/, ''); } catch { return ''; } };
  // Google's folder and the shop's own one, both for the rules.
  const field = (name, column) => {
    if (name === 'merchant_category' && o.googleFolder) return column('google_product_category') || column('product_type');
    if (name === 'merchant_category') return column('product_type') || column('google_product_category');
    return googleField(name, column);
  };
  const displayName = name => {
    let n = clean(name).replace(EMOJI, ' ').replace(OFFER, ' ').replace(/[®™©\u0080-\u009f]/g, '').replace(/\|\|?/g, '|').replace(/\s{2,}/g, ' ').trim();
    n = stripOption(n.replace(/\s+-\s+Default Title$/i, ''));
    if (o.cut) n = n.replace(o.cut, ' ').replace(/\s{2,}/g, ' ').trim();
    n = n.replace(/\bsexy\b\s*/gi, '').replace(/^x\s+/i, '');
    n = noSale(n).replace(/^[\s|,:;–-]+|[\s|,:;/–-]+$/g, '').trim();
    if (ALL_CAPS(n)) n = titleCase(n);
    if (o.suffix && !o.suffixUnless.test(n)) n = `${n} ${o.suffix}`;
    return n;
  };
  const at = (site, place, n, doubt) => ({ site, siteCategory: place[0], subcategory: place[1], name: n, ...(doubt ? { doubt: true } : {}) });
  const has = s => RULES.sites.includes(s);

  // The words that only describe a garment («shawl lapel», «with belt», «tie-dye», «self-tie») never say what it is.
  const plain = n => { const t = n.replace(/\b(?:shawl|notch(?:ed)?|peak(?:ed)?)[ -]*(?:lapel|collar)s?\b/gi, ' ').replace(/\b(?:tie[- ]dyed?|self[- ]tie|tie[- ](?:back|front|neck|waist)|tie-up|lace[- ]up back)\b/gi, ' ');
    const head = t.split(/\s+with\s+/i)[0]; return (head.trim().split(/\s+/).length >= 2 ? head : t).replace(/\s{2,}/g, ' ').trim(); };
  // Small things first: a «cashmere knit beanie» is a hat, «leather dress gloves» are gloves.
  const small = n => (/\bgloves?\b|mittens?\b|hand warmers?/i.test(n) ? 'Gloves' : /\bbeanies?\b|\bberets?\b|\b(?:bucket|baseball|trucker) (?:hat|cap)s?\b|\bhats?\b/i.test(n) ? 'Hats'
    : /\bscar(?:f|ves)\b|neck (?:warmer|gaiter)|\bstole\b/i.test(n) && !/cardigan|sweater|hoodie|coat|jacket|dress|top\b/i.test(n) ? 'Scarves' : '');
  const suit = n => /\b(?:suits?|tuxedos?|pantsuits?)\b/i.test(n) && !/swimsuit|jumpsuit|bodysuit|tracksuit|sweatsuit|suit ?case/i.test(n);
  function women(n, cat) { const t = plain(n), a = small(t); if (a) return at('wgw', ['Bags & Accessories', a], n); if (suit(t)) return at('wgw', ['Clothing', 'Suits'], n);
    const p = wgwFashion(t, '') || wgwFashion(t, cat); return p && at('wgw', [p.siteCategory, p.subcategory], n); }
  function men(n, cat) { const t = plain(n), a = small(t); if (a) return at('mgw', ['Bags & Accessories', a], n); if (suit(t)) return at('mgw', ['Clothing', 'Suits'], n);
    const p = mgwFashion(t, '') || mgwFashion(t, cat); return p && at('mgw', [p.siteCategory, p.subcategory], n); }
  function jewel(n, cat) {
    const t = `${n} ${cat}`;
    const sub = /earrings?|\bear (?:cuffs?|studs?)\b|\bhuggies\b|\bstuds?\b|\bhoops?\b|ohrring/i.test(n) ? 'Earrings' : /necklace|pendant|choker|\bchain\b|halskette/i.test(n) ? 'Necklaces' : /bracelet|bangle|anklet|\bcuff\b/i.test(n) ? 'Bracelets'
      : /\brings?\b|eternity|engagement|\bband\b|bridal set|solitaire/i.test(n) ? 'Rings' : /brooch|\bpins?\b|charm/i.test(n) ? 'Jewellery'
      : /> Earrings/i.test(t) ? 'Earrings' : /> Necklaces/i.test(t) ? 'Necklaces' : /> Bracelets/i.test(t) ? 'Bracelets' : /> Rings/i.test(t) ? 'Rings' : '';
    if (!sub || /loose diamond|loose stone|jewell?ery box|cleaner|ring sizer|\bsizer\b/i.test(n)) return { reject: 'no clear kind of jewellery' };
    if (/\b(?:men'?s|mens|gents?|for him)\b/i.test(n)) return has('mgw') ? at('mgw', ["Men's Jewellery", sub], n) : { reject: 'men\'s jewellery' };
    return at('wgw', ["Women's Jewellery", sub], n);
  }
  function kids(n) {
    if (/shoes?|sneakers?|trainers?|sandals?|slippers?/i.test(n)) return at('kgw', ['Shoes', 'Shoes'], n);
    if (/\bboots?\b/i.test(n)) return at('kgw', ['Shoes', 'Winter Boots'], n);
    if (/\bsocks?\b/i.test(n)) return at('kgw', ['Clothing', 'Socks'], n);
    if (/pyjamas?|pajamas?|nightwear|sleepwear/i.test(n)) return at('kgw', ['Clothing', 'Nightwear & Loungewear'], n);
    if (/\b(?:hats?|caps?|beanies?|gloves?|mittens?|scarf|scarves|bags?|backpacks?)\b/i.test(n)) return at('kgw', ['Accessories', 'Accessories'], n);
    return at('kgw', ['Clothing', 'Clothing'], n);
  }
  function people(n, cat) {
    const a = audience(`${n} ${/Women|Men(?!u)|Kids|Baby/i.test(cat) ? cat : ''}`);
    if (a === 'kids') return has('kgw') ? kids(n) : { reject: 'for children, not on the sites of this shop' };
    const who = a === 'women' ? 'women' : a === 'men' ? 'men' : a === 'unisex' ? 'men' : (/\b(?:dress|dresses|skirts?|blouses?|bras?|bralettes?|leggings|gowns?|heels|jumpsuits?|rompers?|bikinis?|tote|handbags?|corsets?|camis?)\b/i.test(n) ? 'women' : o.default || '');
    if (!who) return { reject: 'does not say women or men' };
    if (who === 'women') return has('wgw') ? women(n, cat) || { reject: 'no clear kind of clothing' } : { reject: 'women\'s, not on the sites of this shop' };
    return has('mgw') ? men(n, cat) || { reject: 'no clear kind of clothing' } : { reject: 'men\'s, not on the sites of this shop' };
  }
  function home(n, cat) {
    const h = hgwName(n), p = hgwPlace(h, cat);
    return p.reject ? p : at('hgw', [p.siteCategory, p.subcategory], h || n, p.doubt);
  }
  function garden(n, cat) {
    const p = gardenPlace(n, cat);
    if (!p) return { reject: 'not a garden product' };
    const q = ggwSub(p, n);
    return at('ggw', [q.siteCategory, q.subcategory], n);
  }
  const KINDS = { women: (n, c) => women(n, c) || { reject: 'no clear kind of clothing' }, men: (n, c) => men(n, c) || { reject: 'no clear kind of clothing' }, people, jewel, kids, home, garden,
    trade: (n, c) => { const p = builderPlace(n, c); return p.reject ? p : p.site === 'cgw' ? { ...p, name: n } : { reject: 'not a Construction Gear World product' }; },
    patio: n => at('ggw', ['Garden Furniture & Outdoor Living', furnitureSub(n) || 'Garden furniture sets'], n) };

  function classify({ name, feedCategory = '', awinCategory = '', brand = '' }) {
    const cat = [feedCategory, awinCategory].filter(Boolean).join(' > ');
    let n = displayName(name);
    if (o.brandInName) { const b = makerName(brand); if (b && !n.toLowerCase().includes(b.toLowerCase())) n = `${b} ${n}`; }
    if (o.rename) n = o.rename(n, cat);
    if (!n || n.length < 4) return { reject: 'no name' };
    const t = `${n} `;
    if (NEVER.test(t) && !(o.allow && o.allow.test(n))) return { reject: 'service, digital, health, smoking, weapon, used or not a product' };
    if (SERVICE.test(n) && !(o.allow && o.allow.test(n))) return { reject: 'gift card or service' };
    if (ADULT.test(n)) return { reject: 'adult or rude words' };
    // «Princess cut» is the cut of a stone, not a character.
    if ((CHARACTER.test(n.replace(/princess[- ]?cut/gi, ' ')) && !(o.allow && o.allow.test(n))) || MORE_CHARACTERS.test(n)) return { reject: 'film, game, team or famous name (licence)' };
    if (o.only && !o.only.test(`${n} | ${cat}`)) return { reject: o.onlyWhy || 'not what this shop is listed for' };
    if (o.notBrand && o.notBrand.test(brand)) return { reject: o.notBrandWhy };
    if (o.not && o.not.test(n)) return { reject: o.notWhy || 'part, accessory or a product this site does not show' };
    for (const [re, site, c, s] of o.places || []) if (re.test(n)) return site ? (has(site) ? at(site, [c, s], n) : { reject: `site ${site} is not in the plan` }) : { reject: c };
    for (const [re, site, c, s] of o.folders || []) if (re.test(feedCategory || cat)) return site ? (has(site) ? at(site, [c, s], n) : { reject: `site ${site} is not in the plan` }) : { reject: c };
    let last = { reject: 'no place for this name' };
    const by = (o.kindBy || []).find(x => x[0].test(feedCategory));
    if (o.kindBy && !by && !(o.goodBrand && o.goodBrand.test(brand))) return { reject: 'folder no older site shows' };
    for (const k of [].concat(by ? by[1] : o.kind || [])) { const r = KINDS[k](n, cat); if (r && !r.reject) return r; if (r) last = r; }
    if (o.fallback && !/licence|rude|garden, outdoor/.test(last.reject)) return at(o.fallback[0], [o.fallback[1], o.fallback[2]], n, true);
    return last;
  }
  return { RULES, feedFiles, field, productKey, displayName, classify, commonName: sharedName, displayBrand: b => (o.goodBrand ? (o.goodBrand.test(b) ? clean(b) : '') : o.brand === undefined ? (o.brandInName ? makerName(b) : clean(b)) : o.brand) };
}
