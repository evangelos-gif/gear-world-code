// Yadore (pay per click, lessons L235). Yadore GmbH (Munich) pays for every click on an offer of one of its stores
// (70% to us). Manager's order of 25 Nov 2026 (rules of Anna Andrews, Yadore, 20 Nov 2026):
//   - first the Greek market (gr) in the categories that are empty in the Greek view, then the UK; the owner's decision
//     of 30 Nov 2026: "Greece, Cyprus and the UK at the start, then every open market if it goes well" (the UK with
//     the same categories, Cyprus when Yadore says its clicks count: Yadore has no Cyprus market);
//   - few stores at the start, few and steady clicks every day, raised step by step (Yadore is told before a rise of
//     20% or more, contract); live on Wed 2 Dec 2026 18:00 (UK time) in Greece, the UK a week later and then one
//     country a week (owner, 2 Dec 2026, L265), never in the Black Friday week ("no peaks");
//   - clicks and sales per store from the Report and Conversion APIs; a store with 300 clicks and no sale is paused;
//     target conversion at least 1%;
//   - the same product of the same store once (the rule of Kelkoo and Connexity); never the 5 big stores of Linkwise
//     (Public, Sephora, e-shop.gr, AB Vasilopoulos, Kotsovolos), no Amazon on a site that watches prices (here: no
//     Amazon at all), and Aliexpress and Panora only on Mega Stores (L230);
//   - no iframes, buttons rel="sponsored nofollow", a note that we are paid for the click, no word of L107.
// «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ» (owner, 3 Dec 2026, lessons L269): Greece, the UK and Cyprus (each visitor only the stores of
// their own country's market), every category and product page of the 13 sites, as many offers as the API gives, every
// store of the market (but the never ones, paused ones, our own retailers on that site and stores that do not allow SEO
// traffic), and ONE ceiling of clicks a day for the network, raised step by step (YADORE_DAILY).
// The API key is a Worker secret, YADORE_API_KEY, put there by tools/yadore.ps1 from a hidden PowerShell prompt (never in
// chat, GitHub or the plan). Without it nothing of this file runs: no box, and /out/y/ links go back to the page.
// API: https://docs.yadore.com/ (GET /v2/offer with the header API-Key; all prices in euros).
import { categoryPath } from './text.js';
import { YADORE_WORDS } from './yadore-words.js';
import { YADORE_OWN } from './yadore-own.js';
import { KELKOO_NAME, KELKOO_CLICK_PREFIX, kelkooKey, kelkooCountry, kelkooCaps, kelkooStoreAllowed, kelkooHost, kelkooGoUrl,
  askKelkoo, kelkooMerchantRules, readKelkooOffers } from './kelkoo.js';

export const YADORE_API = 'https://api.yadore.com/v2/offer';
export const YADORE_NAME = 'Yadore';
// The visitor's own country (request.cf.country, never the Group's ?for= browsing), the Yadore market for it and the
// moment it opens there (lessons L265). The owner's decision of 2 Dec 2026 (chat 1, plan block «2/12 ~13:15»): Greece
// first (Wed 2 Dec 2026 18:00, the Manager's date, after Black Friday and Cyber Monday), the UK one week later, then one
// country a week, each on a Wednesday at 18:00 UK time. A new country is ONE line here with its date, in an ALL UPDATES
// before that day, after the owner's phrase (and Yadore's email, when the clicks rise 20% or more); the stores of a
// market already in the list are paused or freed with tools/yadore.ps1 -Step pause, without a new version. No CY yet:
// Yadore has no Cyprus market, and whether a click from Cyprus on the Greek market counts is asked first (chat 7,
// 30 Nov 2026); then CY: { market: 'gr', from: … } is one line here.
// Then «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ» (owner, 3 Dec 2026, plan blocks «Πέμ 3/12 ~13:45» and «~13:55», lessons L269): the UK
// and Cyprus together with Greece, from the ALL UPDATES of Fri 4 Dec 2026 17:30 (UK time). Yadore opened Cyprus as its
// own market (cy, Anna, 3 Dec 2026), and a click from Cyprus on a Greek store is not valid: a visitor in Cyprus sees only
// the cy market, never gr.
export const YADORE_MARKETS = Object.freeze({
  GR: Object.freeze({ market: 'gr', from: '2026-12-02T18:00:00Z' }),
  GB: Object.freeze({ market: 'uk', from: '2026-12-04T17:00:00Z' }),
  CY: Object.freeze({ market: 'cy', from: '2026-12-04T17:00:00Z' }),
  // «ΕΓΚΡΙΝΩ YADORE ΙΡΛΑΝΔΙΑ» (owner, 16 Dec 2026, lessons L326): Ireland as its own market (ie, open on our account, the
  // read-only plan of that day), with the English words of the UK; from the weekend update (never before Sat 19 Dec 2026
  // 10:00 UTC, even in an earlier version). The Irish view opened on 15 Dec 2026 (L322) with few retailers of its own.
  IE: Object.freeze({ market: 'ie', from: '2026-12-19T10:00:00Z' })
});
// The first moment of any market: nothing of Yadore runs before it.
export const YADORE_FROM = Math.min(...Object.values(YADORE_MARKETS).map(m => Date.parse(m.from)));
// The line of a visitor's country (null: not a market of ours; never a name of Object such as "constructor").
function marketEntry(country) {
  const cc = String(country || '').toUpperCase();
  return Object.prototype.hasOwnProperty.call(YADORE_MARKETS, cc) ? YADORE_MARKETS[cc] : null;
}
// The Yadore market of a visitor's country at this moment, or '' (not a market of ours, or its day has not come).
export function marketOf(country, at) {
  const m = marketEntry(country);
  return m && at >= Date.parse(m.from) ? m.market : '';
}
// The box shows on page 1 of a category without filters, in the categories of src/lib/yadore-words.js ("the empty
// categories of the Greek view": no Greek retailer there; the Greek view shows retailers that deliver mostly to the UK).
// «As many offers as the API allows, without a heavy page» (owner, 3 Dec 2026, L269): Yadore's most (100) asked per word,
// 24 cards on a category page and 12 on a product page, photos loaded only when seen (loading="lazy").
export const YADORE_SHOWN = 24; // offers in the box of a category page
export const YADORE_SHOWN_PRODUCT = 12; // offers in the box of a product page
export const YADORE_PER_STORE = 4; // offers of one store in the box
// L324 (chat 1, 16 Dec 2026; Yadore's email of the same morning: the Greek stores with the most clicks): their offers come
// first in the box of the Greek market, each with its usual limits, and then the others in Yadore's order. A store that
// is our own retailer on a site stays out there as always (Notino on Women's and Men's, Autodoc on Car, ownStores and
// YADORE_EXCLUDE): our own link pays more. nextdigitalkey.com (digital game keys) is never in the box (NEVER_LABELS).
export const YADORE_FIRST = Object.freeze({ gr: Object.freeze(['intersport.gr', 'notino.gr', 'drele.com', 'autodoc.gr', 'gemimarket.gr']) });
export const YADORE_ASK = 100; // offers asked from Yadore per word (the API allows 1-100: the most)
export const YADORE_CACHE_SECONDS = 3600; // one answer of Yadore kept per data centre
export const YADORE_TIMEOUT_MS = 2500; // a slow Yadore never holds the page
export const YADORE_LINK_HOURS = 26; // a /out/y/ link older than this goes back to the page (fresh offers there)
export const YADORE_GAP_SECONDS = 3; // at most one Yadore click per site in this many seconds (no bursts, "steady")
export const YADORE_PER_VISITOR = 3; // clicks in the box a day per visitor and site (a one-way hash of the IP, cache only)
// Clicks a day (UTC day). Until 3 Dec 2026: 15 per site and 5 per store. «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ» (owner, 3 Dec 2026,
// L269): those two limits go; ONE ceiling for the whole network, raised step by step (Anna, 3 Dec 2026: no sudden peak
// "from 0 to 1000 a day"). The 13 sites have no shared database, so each site may use an equal part of it,
// ceil(total / 13): the network never passes the total. A step is a new line with its date, after the owner's decision
// (and an email to Yadore before a rise of 20% or more). The store limit is the site's part (no separate store limit);
// a store with 300 clicks and no sale is paused (YADORE_PAUSE, tools/yadore.ps1 -Step pause).
export const YADORE_SITE_COUNT = 13;
export const YADORE_DAILY = Object.freeze([
  Object.freeze({ from: '2026-12-02', total: 195 }),
  Object.freeze({ from: '2026-12-04', total: 260 }),
  Object.freeze({ from: '2026-12-07', total: 390 }),
  Object.freeze({ from: '2026-12-10', total: 520 }),
  Object.freeze({ from: '2026-12-14', total: 780 })
]);
// The ceilings of a day: { total, site, store } (site = store = the site's equal part), or null before the start.
export function capsFor(at) {
  const day = new Date(at).toISOString().slice(0, 10);
  let step = null;
  for (const c of YADORE_DAILY) if (c.from <= day) step = c;
  if (!step) return null;
  const site = Math.ceil(step.total / YADORE_SITE_COUNT);
  return { total: step.total, site, store: site };
}
// The stores allowed now, per market and site, by the name Yadore gives (merchant.name, lower case, without "www."), from
// the read-only list of tools/yadore.ps1 -Step plan (26 Nov 2026). Greece, the owner's decision of 27 Nov 2026 («όπως η 4,
// χωρίς Intersport στο Biker»): intersport.gr on Sporty and Travel, drele.com on Technology and Gaming, autodoc.gr on
// Construction, Garden and Biker (not Car: Autodoc GR is ours there through Linkwise); no box on Pets, Home, Kids, Car,
// Men's, Women's; never lovesexshop.gr (an adult shop). A store that reaches 300 clicks without a sale is taken out (or
// paused at once with the secret YADORE_PAUSE). A list (not per site) applies to every site: the tests use that.
// The UK, the owner's decision of 30 Nov 2026 («Yadore UK σε 11 sites», from the read-only plan -Market uk of that day,
// none of them our own retailer on its site): onbuy.com on all 11 sites, and one store of the site's own kind beside it:
// autodoc.co.uk on Construction, Biker and Car, gardenfurniturecentre.co.uk on Garden, wexphotovideo.com on Technology
// (not gameseal.com: game codes), awd-it.co.uk on Gaming, miinto.co.uk on Sporty and Travel (not on workwear: fashion);
// Men's and Women's no box; never lovesexshop.co.uk.
// «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ» (owner, 3 Dec 2026, L269): «with as many products as we can» — every store of the market
// ('*') on every one of the 13 sites, except the never stores below, a store paused with YADORE_PAUSE, and a store that
// is our own retailer on that site (YADORE_EXCLUDE: Autodoc GR on Car comes through Linkwise there).
export const ALL_STORES = '*';
export const YADORE_STORES = Object.freeze({ gr: ALL_STORES, uk: ALL_STORES, cy: ALL_STORES, ie: ALL_STORES });
export const YADORE_EXCLUDE = Object.freeze({
  gr: Object.freeze({ agw: Object.freeze(['autodoc.gr']) })
});
// The tests set other lists (like useClock of src/lib/visibility.js); the live Worker never calls this.
let STORES = YADORE_STORES;
export function useYadoreStores(map) {
  STORES = map || YADORE_STORES;
}
// The stores of a market on one site (code), or of all its sites (no code: the plan's list). ['*']: every store of the
// market (L269).
export function storesOf(market, code) {
  const m = STORES[market];
  if (!m) return [];
  if (m === ALL_STORES) return [ALL_STORES];
  if (Array.isArray(m)) return m.map(storeKey);
  const lists = code === undefined ? Object.values(m) : [m[String(code || '').toLowerCase()] || []];
  return [...new Set(lists.flat().map(storeKey))].sort();
}
// Never, whatever the lists say: the 5 big Linkwise stores, Amazon, and Aliexpress and Panora (only for Mega Stores).
// L324 (chat 1, 16 Dec 2026): nextdigitalkey.com sells digital game keys, outside our rules (the Greek market's 6th store).
const NEVER_LABELS = ['public', 'sephora', 'e-shop', 'eshop', 'ab', 'abvasilopoulos', 'ab-vasilopoulos', 'kotsovolos', 'amazon', 'aliexpress', 'panora',
  'nextdigitalkey'];
// Adult shops never either (the sites are for everyone, Kids and Pets too): lovesexshop.gr came in the plan of 26 Nov 2026.
// 14 Dec 2026 (chat 2's check of 13 Dec, lessons L314): bondara.co.uk (an adult store: its adult board games showed in the
// box of Kids' toys and Gaming's games) and the other big adult stores of the UK, and uk.voghion.com ("designer" belts
// and wallets that look like copies of brands, under Men's bags and everyday carry).
const NEVER_WORDS = /amazon|aliexpress|sephora|kotsovolos|κωτσόβολος|κωτσοβολος|βασιλόπουλος|βασιλοπουλος|vasilopoulos|\bpanora\b|e-?shop\.gr|\bpublic\.gr\b|sex|erotic|ερωτικ|adult|porn|xxx|bondara|lovehoney|ann ?summers|uberkinky|voghion/i;
// The words the sites never use (lessons L107). A title or a store name with one of them is left out (never rewritten).
export const L107_WORDS = /\bshop|\bcart\b|\bsale\b|\bdeals?\b|\bofficial\b|\bpartner|lowest price|% ?off\b|\bsave\b|buy now|\bwas\s*£|uk retailers/i;
// Sale words of a title in Greek too (L107 is about our texts; a store's title with them is left out, never rewritten):
// προσφορά, έκπτωση/εκπτωτικό, ευκαιρία, εκκαθάριση, ξεπούλημα, χαμηλότερη τιμή, Black Friday/Week, Cyber Monday/Week,
// and a percentage only as a discount ("-30%", "έως 50%", "up to 40%"), never a material ("95% βαμβάκι", "0% λιπαρά").
// A minus straight before the number (any dash) makes it a discount: "-30%", "[-30%]", "-20€"; a spaced dash is a range
// or a list ("10 - 99%", "– 90% μπαταρία") and "up to 99.97%" a performance, never a discount (round 4 of the review).
export const PROMO_TITLE = /προσφορ|εκπτ|ευκαιρι|εκκαθαρισ|ξεπουλ|χαμηλοτερη τιμη|μειωμενη τιμη|τιμη σοκ|\boffers?\b|\bdiscount|\bclearance\b|\bpromo\b|black[\s-]?(?:friday|week(?!e))|cyber[\s-]?(?:monday|week(?!e))|(?<![\p{L}\p{N}])[-−–‑—]\d{1,3}(?:[.,]\d+)?\s?(?:[%％]|€|eur\b)|\d{1,2}\s?[%％]\s?(?:discount|off\b)/iu;
export function promoTitle(t) {
  return PROMO_TITLE.test(String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
}
const BAD_STOCK = new Set(['UNAVAILABLE', 'SOON', 'PREORDER', 'BACKORDER']);

// The store's name as compared everywhere: lower case, no "www.", single spaces.
// A final sigma is folded to σ, as Windows PowerShell's ToLowerInvariant does (tools/yadore.ps1 -Step pause).
export function storeKey(name) {
  return String(name || '').normalize('NFKC').trim().toLowerCase().replace(/ς/g, 'σ').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/\s+/g, ' ');
}
export function neverStore(name) {
  const k = storeKey(name);
  if (!k) return true;
  // The first word or label: "public.gr", "Public GR", "Public Greece", "AB Vasilopoulos" (independent review).
  const labels = [k.split(/[.\s]/)[0], k.split(/[.\s-]/)[0]];
  return labels.some(l => NEVER_LABELS.includes(l)) || NEVER_WORDS.test(k);
}

export function yadoreKey(env) {
  const k = String((env && env.YADORE_API_KEY) || '').trim();
  return /^[\x21-\x7e]{16,200}$/.test(k) ? k : '';
}
// Stores paused at once without a new code version (the 300-click rule): the secret YADORE_PAUSE, names separated by
// commas or new lines, set by tools/yadore.ps1 -Step pause.
export function pausedStores(env) {
  return new Set(String((env && env.YADORE_PAUSE) || '').split(/[,\n]/).map(storeKey).filter(Boolean));
}
// Our own retailers of a site in a market (sites/<code>/sources.json, the feeds we import, written into
// src/lib/yadore-own.js by tools/yadore-own.mjs): a Yadore store that is one of them never shows on that site (the same
// product twice; Autodoc GR on Car, 27 Nov 2026). Names compare without the country word, the domain ending and anything
// but letters and digits: "Tooled Up" = "tooledup.com", "Autodoc GR" = "autodoc.gr", "Back to the Office IE" =
// "backtotheoffice.ie". A retailer with a country word belongs to that market ("Autodoc GR": gr); without one, to the UK.
const COUNTRY_WORDS = new Set(['uk', 'gb', 'gr', 'ie', 'de', 'at', 'nl', 'be', 'fr', 'it', 'es', 'pt', 'pl', 'us', 'eu', 'cy']);
export function retailerKey(name) {
  let k = storeKey(name).replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  k = k.replace(/\.(co\.uk|org\.uk|com|co|net|org|shop|store|eu|uk|gr|ie|de|at|nl|be|fr|it|es|pt|pl|us|cy)$/g, '');
  k = k.replace(/\.(co\.uk|com|co|net|org|eu|uk|gr|ie|de|at|nl|be|fr|it|es|pt|pl|us|cy)$/g, '');
  const parts = k.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  while (parts.length > 1 && COUNTRY_WORDS.has(parts[parts.length - 1])) parts.pop();
  return parts.join('');
}
export function retailerMarket(name) {
  const parts = storeKey(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  if (!COUNTRY_WORDS.has(last)) return 'uk';
  return last === 'gb' ? 'uk' : last;
}
// The retailer keys of our own retailers on a site in a market (tests may set another table).
let OWN = YADORE_OWN;
export function useYadoreOwn(table) { OWN = table || YADORE_OWN; }
export function ownStores(market, code) {
  return new Set(((OWN[market] || {})[String(code || '').toLowerCase()] || []));
}
export function storeAllowed(env, market, name, code) {
  const k = storeKey(name);
  if (!k || neverStore(k) || L107_WORDS.test(k)) return false;
  if (pausedStores(env).has(k)) return false;
  const excluded = ((YADORE_EXCLUDE[market] || {})[String(code || '').toLowerCase()] || []).map(storeKey);
  if (excluded.includes(k)) return false;
  if (code && ownStores(market, code).has(retailerKey(k))) return false;
  // No site: no store of a per-site list (only a list for every site applies).
  const list = storesOf(market, code || '');
  return list.includes(ALL_STORES) || list.includes(k);
}

// A site's code in lower case ('' when there is none: then only a list for every site applies).
function siteCode(site) {
  return String((site && site.code) || '').toLowerCase();
}

// The market of this visitor on this site's category, or '' (no box): the key is set, the date has come, the country is
// a Yadore market of ours and the site has words for the category in that market.
// anyCategory (L269, a product page before its product is read): the market when the site has the box at all; the
// category's own words are checked once the product is known.
export function yadoreMarket(site, env, cat, country, at, { anyCategory = false } = {}) {
  // Yadore's key or Kelkoo's (L276: one box for both; each network still needs its own key for its offers).
  if (!(yadoreKey(env) || kelkooKey(env)) || !(at >= YADORE_FROM) || !capsFor(at)) return '';
  const market = marketOf(country, at);
  if (!market || !storesOf(market, siteCode(site)).length) return '';
  if (anyCategory) return market;
  return categoryWords(site, cat, market).length ? market : '';
}

// The words Yadore searches for a category (src/lib/yadore-words.js), at most 2. Cyprus (cy) searches with the Greek
// words: its stores write in Greek (L269). Ireland (ie, L326) the English words of the UK.
export const WORDS_OF_MARKET = Object.freeze({ cy: 'gr', ie: 'uk' });
export function categoryWords(site, cat, market) {
  const bySite = (YADORE_WORDS[WORDS_OF_MARKET[market] || market] || {})[String((site && site.code) || '').toLowerCase()] || {};
  const words = bySite[cat && cat.slug] || [];
  return words.filter(w => typeof w === 'string' && w.trim()).slice(0, 2);
}
export function placementId(site, market, cat, where = '') {
  return `${String(site.code).toLowerCase()}-${market}-${where ? `${where}-` : ''}${cat.slug}`.replace(/[^\x21-\x7e]/g, '').slice(0, 128);
}
// The word of a product page (L269): its name without sizes, codes in brackets and punctuation, at most 6 words and 60
// characters (Yadore's fuzzy search finds the same product, or the nearest ones, in the stores of the market).
export function productKeyword(product) {
  const name = String((product && product.product_name) || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[|/,;:+_"“”'’!?*#]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const words = name.split(' ').filter(Boolean).slice(0, 6);
  let out = '';
  for (const w of words) {
    if ((out ? `${out} ${w}` : w).length > 60) break;
    out = out ? `${out} ${w}` : w;
  }
  return out.length >= 3 ? out : '';
}

// Offers of one Yadore answer that may be shown: an https link of Yadore, a price, a photo, a title and store without an
// L107 word, a store of the list, not out of stock. No promoText, no original price ("Was", L107), no CPC on the page.
// anyStore (the read-only plan of tools/yadore-api.mjs only): every store but the never ones, to choose the list.
// An offer must carry a word of its search (4 Dec 2026, live check from Greece: "αλτήρες" gave clutch kits and engine
// gaskets of autodoc.gr, "καναπές" tyre repair sets, "κονσόλα" a radiator; 10 of 12 cards on Home furniture, 8 of 12 on
// Gaming consoles had none of the words; the UK boxes had none of that). Second round, same evening, after the first
// ALL UPDATES (786 Greek cards checked one by one, 491 kept): "τραπεζαρία" still let in V-belts ("τραπεζοειδής"),
// "γυναικείο κολιέ" every women's T-shirt, "σκούπα" a "σκούρο μπλε" jacket, "playstation 5" a "PlaySteam" pyjama,
// "power bank" "POWERFUL" boxers; and car-parts stores turned up on furniture, consoles and pet pages.
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');
const wordsOf = s => fold(s).split(/[^a-z0-9α-ω]+/).filter(Boolean);
// Little words that never count; words for whom, what kind or what occasion count only when the search has nothing else
// ("δώρο για γυναίκα", "gaming pc" keep their words; "γυναικείο κολιέ" is about the necklace, "gaming ποντίκι" the mouse;
// "mini pc" the PC, not an Instax Mini camera or a Mini vacuum: live check 5 Dec 2026 after ALL UPDATES 6e3d73ef).
const STOP = new Set(['για', 'με', 'και', 'σε', 'απο', 'του', 'τησ', 'των', 'το', 'τα', 'οι', 'for', 'and', 'with', 'the', 'of', 'in', 'to']);
const SOFT = new Set(['σετ', 'δωρο', 'set', 'gift', 'gifts', 'women', 'womens', 'woman', 'ladies', 'mens', 'men', 'kids', 'kid',
  'childrens', 'baby', 'unisex', 'gaming', 'mini', 'pro', 'max', 'plus', 'ultra', 'lite', 'smart', 'wireless', 'portable', 'electric', 'new']);
const SOFT_STEM = /^(γυναικ|ανδρικ|αντρικ|παιδικ|μωρου|εξυπν|ηλεκτρικ|επιτραπεζ|αθλητικ|ηλιακ)/;
const soft = w => SOFT.has(w) || SOFT_STEM.test(w);
// A Greek word loses its ending (καναπ-ές/-έδες, σκούπ-α/-ες, κράν-ος/-η; never fewer than 4 letters: κολι-έ, not κολ-άν);
// another word matches itself, its plural or its singular (power never powerful, playstation never PlaySteam).
function stemOf(w) {
  if (w.length <= 3 || /^[0-9]/.test(w)) return { w, exact: true };
  if (/[α-ω]/.test(w)) {
    const bare = w.replace(/σ$/, '').replace(/[αεηιουω]+$/, '');
    return { w: bare.length >= 4 ? bare : w.slice(0, Math.min(w.length, 4)), exact: false };
  }
  return { w, latin: true };
}
const latinForms = w => [w, `${w}s`, `${w}es`, w.endsWith('s') ? w.slice(0, -1) : '', w.endsWith('es') ? w.slice(0, -2) : '',
  w.endsWith('ies') ? `${w.slice(0, -3)}y` : '', w.endsWith('y') ? `${w.slice(0, -1)}ies` : ''].filter(Boolean);
export function searchStems(keyword) {
  const words = wordsOf(keyword).filter(w => w.length >= 2 && !STOP.has(w));
  const strong = words.filter(w => !soft(w));
  return (strong.length ? strong : words).map(stemOf);
}
export function onTopic(title, keyword) {
  const stems = searchStems(keyword);
  // Nothing left to test (an empty search): the offer stays.
  if (!stems.length) return true;
  const words = wordsOf(title);
  const set = new Set(words);
  return stems.some(s => (s.exact ? set.has(s.w) : s.latin ? latinForms(s.w).some(f => set.has(f)) : words.some(t => t.startsWith(s.w))));
}
// Car and motorbike parts stores: only on the sites where parts and tools are the subject (4 Dec 2026, the same check:
// autodoc.gr and autodoc.co.uk offers turned up on furniture, consoles, kitchen and baby pages).
const PARTS_STORES = /^autodoc($|[ .])/;  // autodoc.gr, autodoc.co.uk (Yadore), Autodoc, Autodoc UK (Kelkoo)
const PARTS_SITES = new Set(['agw', 'bgw', 'cgw']);
export function storeFitsSite(store, code) {
  return !PARTS_STORES.test(storeKey(store)) || !code || PARTS_SITES.has(String(code).toLowerCase());
}

// The offer's title fits the site (14 Dec 2026, chat 2's check of 13 Dec, lessons L314): every site is for everyone, so
// never a title for adults only; on Kids' and Pets' nothing for adults, drink or smoking either; and on Pets only what
// names an animal (a car shampoo came under Pets › Grooming and a face cream under Pets › Food, because the words of the
// category, "shampoo" and "food", were all they had in common). Accents and case do not matter (Greek titles too).
const ADULT_TITLE = /\bsex(y|ual|toys?)?\b|erotic|ερωτικ|\bporn|\bxxx\b|\bkinky\b|\bbondage\b|\bfetish|\bbdsm\b|\bdildo|\bvibrators?\b|\bcondoms?\b|προφυλακτικ|\bstrip ?poker\b|\bstripper|\bx-rated\b|\badult (party |board |card |drinking )?games?\b|\bgames? for adults\b|\bdrinking games?\b|\bwilly\b|\bboobs?\b|\bnaughty (dice|game|cards?|gift|coupons?)\b/;
const FAMILY_SITES = new Set(['kgw', 'zgw']);
const FAMILY_TITLE = /\badults?\b|ενηλικ|\b18\s?\+|\bnaughty\b|\blingerie\b|εσωρουχ|\bhen (party|night|do)\b|\bstag (party|night|do)\b|\bbeer\b|\bwine\b|\bvodka\b|\bgin\b|\bwhisk(e)?y\b|\brum\b|\bprosecco\b|\bchampagne\b|\bcocktails?\b|\bshots? glass|\bvapes?\b|\bvaping\b|e-?cig|\bcbd\b|\bcigar|\bshisha\b|\bhookah\b|κρασι|μπυρα|μπιρα|βοτκα|τσιγαρ/;
const PET_TITLE = /\b(dogs?|doggy|doggie|pupp(y|ies)|cats?|kittens?|kitty|pets?|birds?|parrots?|budgies?|canar(y|ies)|fish|aquariums?|rabbits?|bunn(y|ies)|hamsters?|guinea pigs?|gerbils?|ferrets?|reptiles?|tortoises?|turtles?|lizards?|snakes?|horses?|equine|pon(y|ies)|chickens?|poultry|hens?|ducks?|hutch|kennel|litter|leash|collar|harness|aviary|terrarium|vivarium)\b|σκυλ|σκυλακ|κουταβ|γατ|γατακ|κατοικιδ|πτην|πουλ|παπαγαλ|καναρ|ψαρ|ενυδρει|κουνελ|χαμστερ|ινδικο χοιριδιο|χελων|ερπετ|αλογ|κοτ(ες|ας|α)\b|κλουβ|λουρ|κολαρ|σαγην|αμμος γατ|τροφη (για )?(σκυλ|γατ)/;
// Car care named after an animal (Turtle Wax) is not for pets.
const NOT_PET_TITLE = /\bturtle wax\b|\bcar (shampoo|wash|wax|polish)\b/;
const foldTitle = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/\s+/g, ' ');
export function titleFitsSite(title, code) {
  const t = foldTitle(title);
  if (!t) return false;
  if (ADULT_TITLE.test(t)) return false;
  const c = String(code || '').toLowerCase();
  if (FAMILY_SITES.has(c) && FAMILY_TITLE.test(t)) return false;
  if (c === 'zgw' && (!PET_TITLE.test(t) || NOT_PET_TITLE.test(t))) return false;
  return true;
}
// Both together, for an offer of either network in the box.
export function offerFitsSite(offer, code) {
  return Boolean(offer) && storeFitsSite(offer.store, code) && titleFitsSite(offer.title, code);
}

export function readOffers(json, env, market, { anyStore = false, site = null } = {}) {
  const list = json && Array.isArray(json.offers) ? json.offers : [];
  const out = [];
  for (const o of list) {
    if (!o || typeof o !== 'object') continue;
    const click = httpsUrl(o.clickUrl);
    // A very long click address would make a link the click path refuses (TOKEN_RE): left out.
    if (!click || !/(^|\.)yadore\.com$/i.test(click.hostname) || click.toString().length > 1800) continue;
    const store = String((o.merchant && o.merchant.name) || '').trim();
    if (anyStore ? (neverStore(store) || L107_WORDS.test(storeKey(store))) : !storeAllowed(env, market, store, siteCode(site))) continue;
    const title = String(o.title || '').replace(/\s+/g, ' ').trim();
    if (!title || title.length > 200 || L107_WORDS.test(title) || promoTitle(title)) continue;
    const price = Number.parseFloat(String((o.price && o.price.amount) || '').replace(',', '.'));
    const currency = String((o.price && o.price.currency) || '').toUpperCase();
    if (!(price > 0 && price < 100000) || !/^[A-Z]{3}$/.test(currency)) continue;
    if (BAD_STOCK.has(String(o.availability || '').toUpperCase())) continue;
    const img = offerImage(o, store);
    if (!img) continue;
    const cpc = Number.parseFloat(String((o.estimatedCpc && o.estimatedCpc.amount) || '0')) || 0;
    out.push({ title: title.slice(0, 160), store, price, currency, image: img.toString(), click: click.toString(), cpc });
  }
  return out;
}
function httpsUrl(v) {
  try {
    const u = new URL(String(v || ''));
    return u.protocol === 'https:' ? u : null;
  } catch { return null; }
}

// The photo of an offer (lessons L265). Yadore's thumbnail is Kelkoo's resizer (https://r.kelkoo.com/resize.php?…&image=
// <the store's own picture>&sign=…). On 2 Dec 2026 the resizer answered 404 for every Intersport photo, which is on
// intersport.gr (200, 80 KB), so the Sporty and Travel cards showed the empty photo; the resizer's own pictures are also
// only 100×100. So: the store's own picture when it is https on the store's own site (its domain or a subdomain of it),
// otherwise Yadore's thumbnail (or image), as before. Never a picture of another host taken from the address.
export function offerImage(o, store) {
  const yd = httpsUrl((o && o.thumbnail && o.thumbnail.url) || (o && o.image && o.image.url));
  if (!yd) return null;
  const inner = httpsUrl(yd.searchParams.get('image') || '');
  const own = storeKey(store);
  if (inner && own.includes('.') && (inner.hostname === own || inner.hostname.endsWith(`.${own}`))) return inner;
  return yd;
}

// The same product of the same store once, with the link that pays more (Kelkoo/Connexity rule). Against our own cards:
// a product that one of our own retailers already lists on the page keeps our card (we cannot compare a commission on a
// sale with a payment per click), so Yadore's copy is left out.
export function titleKey(t) {
  return String(t || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// A store's name without "www.", its ending (.gr, .com, .co.uk ...), a country word at the end (GR, UK) and anything but
// letters and digits: "Tsakiris Mallas GR" and "tsakirismallas.gr" are the same store.
export function storeLabel(name) {
  return storeKey(name).replace(/\.(co\.uk|com\.gr|com|gr|uk|eu|net|org|de|cy|ie)$/, '').replace(/\s+(gr|uk|cy|ie|eu)$/, '').replace(/[^\p{L}\p{N}]+/gu, '');
}
export function dedupe(offers, own = []) {
  const keyOf = (store, title) => `${storeLabel(store)}|${titleKey(title)}`;
  const best = new Map();
  for (const o of offers) {
    const k = keyOf(o.store, o.title);
    const had = best.get(k);
    if (!had || o.cpc > had.cpc) best.set(k, o);
  }
  const ownKeys = new Set((own || []).map(p => keyOf(p.retailer, p.product_name)));
  return offers.filter(o => {
    const k = keyOf(o.store, o.title);
    return best.get(k) === o && !ownKeys.has(k);
  });
}

// Picks the offers of the box: Yadore's order (relevance for the words), the words taken in turn, at most 2 per store,
// at most 8, and no store whose clicks of the day are used up (nor any when the site's are).
export function pickOffers(lists, counts, cap, shown = YADORE_SHOWN, first = []) {
  if (!cap || counts.total >= cap.site) return [];
  const merged = [];
  const longest = Math.max(0, ...lists.map(l => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) merged.push(l[i]);
  // L324: the stores of YADORE_FIRST before the others; within each part the order stays (a stable sort).
  if (first && first.length) {
    const lead = new Set(first.map(storeKey));
    const rank = o => (lead.has(storeKey(o.store)) ? 0 : 1);
    merged.sort((a, b) => rank(a) - rank(b));
  }
  const perStore = new Map();
  const out = [];
  for (const o of merged) {
    const k = storeKey(o.store);
    if ((counts.byStore.get(k) || 0) >= cap.store) continue;
    const n = perStore.get(k) || 0;
    if (n >= YADORE_PER_STORE) continue;
    perStore.set(k, n + 1);
    out.push(o);
    if (out.length >= shown) break;
  }
  return out;
}

// Clicks of today (UTC) to Yadore stores on this site: the click table of both database layouts has retailer and
// clicked_at (with an index on clicked_at), and a Yadore click is kept as retailer "Yadore · <store>".
export const CLICK_PREFIX = `${YADORE_NAME} · `;
// Kelkoo's clicks (L276) the same way, as "Kelkoo · <store>" (prefix).
export async function clicksToday(db, at, prefix = CLICK_PREFIX) {
  const day = new Date(at).toISOString().slice(0, 10);
  const counts = { total: 0, byStore: new Map() };
  const r = await db.prepare('SELECT retailer, COUNT(*) AS n FROM affiliate_clicks WHERE clicked_at >= ? AND retailer LIKE ? GROUP BY retailer')
    .bind(day, `${prefix}%`).all();
  for (const row of (r && r.results) || []) {
    const n = Number(row.n) || 0;
    counts.total += n;
    const store = storeKey(String(row.retailer || '').slice(prefix.length));
    counts.byStore.set(store, (counts.byStore.get(store) || 0) + n);
  }
  return counts;
}

// The stores of a market that do not allow our kind of traffic (L269). With every store of the market on the page, the
// merchant list of Yadore (GET /v2/merchant?market=…, its trafficTypes "seo": allowed / not_allowed) decides: a store
// that does not allow SEO traffic (ours, as registered with Yadore; the plan of tools/yadore.ps1 left them out since
// 26 Nov 2026) never shows. Kept 6 hours in this data centre's cache. When the list cannot be read: null, and no box
// (a click Yadore would not pay is never sent).
export const YADORE_MERCHANT_API = 'https://api.yadore.com/v2/merchant';
export const YADORE_MERCHANT_SECONDS = 6 * 3600;
export function seoBlocked(json) {
  const out = new Set();
  for (const x of (json && Array.isArray(json.merchants) ? json.merchants : [])) {
    const types = Array.isArray(x && x.trafficTypes) ? x.trafficTypes : [];
    const seo = types.find(t => t && String(t.type || '').toLowerCase() === 'seo');
    if (seo && String(seo.permission || '').toLowerCase() !== 'allowed') out.add(storeKey(x.name));
  }
  return out;
}
export async function merchantRules(env, ctx, { market, origin }) {
  const key = yadoreKey(env);
  if (!key) return null;
  const cacheUrl = `${origin}/api/yadore-merchants?${new URLSearchParams({ m: market })}`;
  let cache = null;
  try { cache = typeof caches !== 'undefined' && caches.default && env.EDGE_CACHE !== 'off' ? caches.default : null; } catch { cache = null; }
  if (cache) {
    try {
      const hit = await cache.match(new Request(cacheUrl));
      if (hit) return seoBlocked(await hit.json());
    } catch { /* the cache is only a help */ }
  }
  const api = new URL(YADORE_MERCHANT_API);
  api.searchParams.set('market', market);
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), YADORE_TIMEOUT_MS);
  let json = null;
  try {
    const res = await (env.YADORE_FETCH || fetch)(api.toString(), { headers: { 'API-Key': key, Accept: 'application/json' }, signal: timer.signal });
    if (!res || !res.ok) { console.warn('yadore merchants', market, res ? res.status : 'no answer'); return null; }
    json = await res.json();
  } catch (err) {
    console.warn('yadore merchants', market, err && err.name === 'AbortError' ? 'timeout' : 'failed');
    return null;
  } finally {
    clearTimeout(stop);
  }
  if (!json || !Array.isArray(json.merchants)) return null;
  if (cache) {
    const slim = { merchants: json.merchants.map(x => ({ name: x && x.name, trafficTypes: x && x.trafficTypes })) };
    const copy = new Response(JSON.stringify(slim), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${YADORE_MERCHANT_SECONDS}` } });
    const put = cache.put(new Request(cacheUrl), copy).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  }
  return seoBlocked(json);
}

// One answer of Yadore for one word, kept for an hour in this data centre's cache (the page itself is kept 5 minutes).
// Returns { json, at } or null. Never throws: a slow or failing Yadore means no box, never a broken page.
export async function askYadore(env, ctx, { market, keyword, placement, origin, at, timeout = YADORE_TIMEOUT_MS }) {
  const key = yadoreKey(env);
  if (!key) return null;
  const api = new URL(YADORE_API);
  api.searchParams.set('market', market);
  api.searchParams.set('keyword', keyword);
  api.searchParams.set('precision', 'fuzzy');
  api.searchParams.set('sort', 'rel_desc');
  api.searchParams.set('limit', String(YADORE_ASK));
  api.searchParams.set('placementId', placement);
  // The copy is kept under this site's own address (never served: /api/ answers only its own paths).
  const cacheUrl = `${origin}/api/yadore-cache?${new URLSearchParams({ m: market, k: keyword, p: placement, n: String(YADORE_ASK) })}`;
  let cache = null;
  try { cache = typeof caches !== 'undefined' && caches.default && env.EDGE_CACHE !== 'off' ? caches.default : null; } catch { cache = null; }
  if (cache) {
    try {
      const hit = await cache.match(new Request(cacheUrl));
      if (hit) {
        const when = Number(hit.headers.get('X-GW-Fetched')) || at;
        return { json: await hit.json(), at: when };
      }
    } catch { /* the cache is only a help */ }
  }
  const doFetch = env.YADORE_FETCH || fetch;
  let json = null;
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), timeout);
  try {
    const res = await doFetch(api.toString(), { headers: { 'API-Key': key, Accept: 'application/json' }, signal: timer.signal });
    if (!res || !res.ok) { console.warn('yadore', market, placement, res ? res.status : 'no answer'); return null; }
    json = await res.json();
  } catch (err) {
    console.warn('yadore', market, placement, err && err.name === 'AbortError' ? 'timeout' : 'failed');
    return null;
  } finally {
    clearTimeout(stop);
  }
  if (!json || !Array.isArray(json.offers)) return null;
  // The time of the request (the engine's clock: the real time on the live site, the fixed day in the tests).
  const fetched = at;
  if (cache) {
    const copy = new Response(JSON.stringify({ offers: json.offers }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${YADORE_CACHE_SECONDS}`, 'X-GW-Fetched': String(fetched) } });
    const put = cache.put(new Request(cacheUrl), copy).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  }
  return { json, at: fetched };
}

// The box of a category page: { market, checked: 'YYYY-MM-DD', offers: [{ title, store, price, currency, image, href }] },
// or null. own: the products of the page (for the "same product of the same store" rule).
// product (L269): the box of a product page: the product's own words first (a shorter wait: the page never waits long
// for them), then the first word of its category; at most YADORE_SHOWN_PRODUCT offers.
export const YADORE_PRODUCT_TIMEOUT_MS = 1500;
// Kelkoo in the same box (owner, «ΕΓΚΡΙΝΩ KELKOO ΚΟΥΤΙ: Α», 4 Dec 2026, L276): the same words asked of Kelkoo too (Greece
// and the UK: Kelkoo has no Cyprus), each network with its own rules of stores and its own clicks of the day, the same
// product of the same store once across both (the link that pays more), at most YADORE_PER_STORE offers of one store in
// the whole box, and the two networks in turn. page: the path of the page (Kelkoo's originReferer, kept in the link).
// The box says which networks pay for its clicks (networks).
export async function yadoreBox(env, ctx, { site, cat, market, own, at, origin, product = null, page = '' }) {
  const cap = capsFor(at);
  if (!cap) return null;
  const kcap = kelkooKey(env) ? kelkooCaps(at) : null;
  const kcountry = kcap ? kelkooCountry(market) : '';
  const ycap = yadoreKey(env) ? cap : null;
  const placement = placementId(site, market, cat, product ? 'p' : '');
  const asks = product
    ? [productKeyword(product), ...categoryWords(site, cat, market).slice(0, 1)].filter(Boolean).map((keyword, i) => ({ keyword, timeout: i === 0 ? YADORE_PRODUCT_TIMEOUT_MS : YADORE_TIMEOUT_MS }))
    : categoryWords(site, cat, market).map(keyword => ({ keyword, timeout: YADORE_TIMEOUT_MS }));
  const none = Promise.resolve(null);
  const [blocked, kblocked, yAnswers, kAnswers] = await Promise.all([
    ycap ? merchantRules(env, ctx, { market, origin }) : none,
    kcountry ? kelkooMerchantRules(env, ctx, { country: kcountry, origin }) : none,
    Promise.all(asks.map(a => (ycap ? askYadore(env, ctx, { market, keyword: a.keyword, placement, origin, at, timeout: a.timeout }) : none))),
    Promise.all(asks.map(a => (kcountry ? askKelkoo(env, ctx, { country: kcountry, keyword: a.keyword, origin, at, timeout: a.timeout }) : none)))
  ]);
  // Each answer keeps only the offers that carry a word of its own search (onTopic). A network whose rules of stores
  // could not be read gives nothing (a click it would not pay is never sent).
  const yLists = blocked ? yAnswers.map((a, i) => (a ? readOffers(a.json, env, market, { site })
    .filter(o => !blocked.has(storeKey(o.store)) && offerFitsSite(o, siteCode(site)) && onTopic(o.title, asks[i].keyword)).map(o => ({ ...o, net: 'y' })) : null)).filter(Boolean) : [];
  const kLists = kblocked ? kAnswers.map((a, i) => (a ? readKelkooOffers(a.json, env, market, { site, blocked: kblocked })
    .filter(o => offerFitsSite(o, siteCode(site)) && onTopic(o.title, asks[i].keyword)) : null)).filter(Boolean) : [];
  if (![...yLists, ...kLists].some(l => l.length)) return null;
  let counts;
  let kcounts = { total: 0, byStore: new Map() };
  try {
    counts = await clicksToday(env.DB, at);
    if (kLists.length) kcounts = await clicksToday(env.DB, at, KELKOO_CLICK_PREFIX);
  } catch (err) { console.warn('yadore clicks', err && err.message); return null; }
  const shown = product ? YADORE_SHOWN_PRODUCT : YADORE_SHOWN;
  const allowed = new Set(dedupe([...yLists, ...kLists].flat(), own));
  const ys = ycap ? pickOffers(yLists.map(l => l.filter(o => allowed.has(o))), counts, ycap, shown, YADORE_FIRST[market] || []) : [];
  const ks = kcap ? pickOffers(kLists.map(l => l.filter(o => allowed.has(o))), kcounts, kcap, shown) : [];
  // The two networks in turn; one store at most YADORE_PER_STORE times in the whole box (its name in either network).
  const picked = [];
  const perStore = new Map();
  for (let i = 0; i < Math.max(ys.length, ks.length) && picked.length < shown; i++) {
    for (const o of [ys[i], ks[i]]) {
      if (!o || picked.length >= shown) continue;
      const k = storeLabel(o.store);
      if ((perStore.get(k) || 0) >= YADORE_PER_STORE) continue;
      perStore.set(k, (perStore.get(k) || 0) + 1);
      picked.push(o);
    }
  }
  if (!picked.length) return null;
  const used = [...yAnswers, ...kAnswers].filter(Boolean);
  const fetchedAt = Math.min(...used.map(a => a.at));
  const signKey = await linkKey(env, site);
  if (!signKey) return null;
  const path = String(page || '').startsWith('/') ? String(page).slice(0, 200) : '';
  const offers = [];
  for (const o of picked) {
    const kk = o.net === 'k';
    const token = await signLink(signKey, { u: o.click, m: o.store, c: cat.slug, k: market, t: Math.floor(fetchedAt / 1000), ...(product ? { w: 'p' } : {}), ...(kk ? { n: 'k', r: path } : {}) });
    offers.push({ title: o.title, store: o.store, price: o.price, currency: o.currency, image: o.image, href: `/out/y/${token}`, net: kk ? 'k' : 'y' });
  }
  const networks = [];
  if (offers.some(o => o.net === 'y')) networks.push(YADORE_NAME);
  if (offers.some(o => o.net === 'k')) networks.push(KELKOO_NAME);
  return { market, checked: new Date(fetchedAt).toISOString().slice(0, 10), offers, networks };
}

// Clicks of one visitor in the box (independent review of L235: one person could use a site's clicks of the day, or click
// the same offer twice). A one-way hash of the IP address, the site and the UTC day, kept only in this data centre's
// cache until the end of that day (the privacy page says so): at most YADORE_PER_VISITOR clicks, and one per offer link.
// Returns { ok, reason, save }: save() writes the new count after the click is recorded. Without a cache: no limit
// here (the caps of the day still hold).
// An IPv6 address counts by its /64 (one home or phone gets a whole /64 and can change the rest at will).
export function visitorAddress(ip) {
  let a = String(ip || '').trim().toLowerCase().replace(/%.*$/, '');
  if (!a.includes(':')) return a;
  // An IPv4 address at the end ("::ffff:192.0.2.1") as two groups of 16 bits.
  const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a);
  if (v4) {
    const n = v4.slice(1).map(Number);
    a = a.slice(0, -v4[0].length) + ((n[0] << 8) | n[1]).toString(16) + ':' + ((n[2] << 8) | n[3]).toString(16);
  }
  const [head, tail = ''] = a.split('::');
  const h = head ? head.split(':') : [];
  const t = a.includes('::') ? (tail ? tail.split(':') : []) : [];
  const full = (a.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h).map(x => x.replace(/^0+(?=.)/, '') || '0');
  // IPv4-mapped (::ffff:a.b.c.d in any spelling): the IPv4 address itself.
  if (full.length === 8 && full.slice(0, 5).every(x => x === '0') && full[5] === 'ffff') {
    const w = [parseInt(full[6], 16), parseInt(full[7], 16)];
    return [w[0] >> 8, w[0] & 255, w[1] >> 8, w[1] & 255].join('.');
  }
  return full.slice(0, 4).join(':') + '::/64';
}
// token: what makes one offer link the same for this visitor: the store and Yadore's address it leads to (a new page
// copy makes new tokens for the same offers, round 4 of the review).
export async function visitorGate({ origin, site, ip, token, at, cache, secret = '' }) {
  const ok = { ok: true, reason: '', save: async () => {} };
  if (!cache || !ip) return ok;
  const day = new Date(at).toISOString().slice(0, 10);
  // Keyed with the API key, so the hash cannot be turned back into an address by trying all IPv4 addresses.
  const hex = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`${secret}|${text}`)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
  const who = await hex(`gw-yadore-visitor|${day}|${String(site.code).toLowerCase()}|${visitorAddress(ip)}`);
  const link = (await hex(`gw-yadore-token|${token}`)).slice(0, 16);
  const key = new Request(`${origin}/api/yadore-seen?v=${who}`);
  let seen = { n: 0, links: [] };
  try {
    const hit = await cache.match(key);
    if (hit) seen = await hit.json();
  } catch { seen = { n: 0, links: [] }; }
  const links = Array.isArray(seen.links) ? seen.links : [];
  if (links.includes(link)) return { ok: false, reason: 'again', save: ok.save };
  if ((Number(seen.n) || 0) >= YADORE_PER_VISITOR) return { ok: false, reason: 'visitor', save: ok.save };
  const end = Date.parse(`${day}T00:00:00Z`) + 86400000;
  const seconds = Math.max(60, Math.ceil((end - at) / 1000));
  return {
    ok: true,
    reason: '',
    save: async () => {
      const body = JSON.stringify({ n: (Number(seen.n) || 0) + 1, links: [...links, link].slice(-20) });
      try { await cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${seconds}` } })); } catch { /* best effort */ }
    }
  };
}
// A request that a browser makes on its own or that does not come from a click on our page: prefetch or prerender, or
// a page of another site (Sec-Fetch-Site other than same-origin, when the browser sends it).
export function notAClick(headers) {
  const h = name => String(headers.get(name) || '').toLowerCase();
  if (/prefetch|prerender/.test(h('sec-purpose')) || /prefetch|prerender/.test(h('purpose')) || h('x-moz') === 'prefetch') return 'prefetch';
  const site = h('sec-fetch-site');
  if (site && site !== 'same-origin') return 'not from our page';
  return '';
}

// ---- The /out/y/<token> links. The token carries Yadore's click address and the store, ENCRYPTED (AES-GCM, with a key
// made from the API key and the site): nobody can read Yadore's address out of our page and skip our checks and record
// (independent review, round 3), and a changed token fails, so this site's address never sends anyone to a place it did
// not list. A link of one site never works on another.
const enc = new TextEncoder();
function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(text) {
  const s = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
export async function linkKey(env, site) {
  // Yadore's key (the links of the box since 2 Dec 2026 stay valid), else Kelkoo's (L276).
  const k = yadoreKey(env) || kelkooKey(env);
  if (!k) return null;
  const code = String((site && site.code) || '').toLowerCase();
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`gw-yadore-link-v2|${code}|${k}`));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
export async function signLink(key, payload) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload))));
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv, 0);
  out.set(sealed, iv.length);
  return b64url(out);
}
export const TOKEN_RE = /^[A-Za-z0-9_-]{40,3000}$/;
// The payload of a token made by this site, or null (another key or site, changed, damaged).
export async function readLink(key, token) {
  if (!key || !TOKEN_RE.test(String(token || ''))) return null;
  try {
    const bytes = unb64url(token);
    // Only the one spelling this site writes (the last letter has spare bits: another letter there decodes the same).
    if (bytes.length < 12 + 16 + 2 || b64url(bytes) !== token) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    const p = JSON.parse(new TextDecoder().decode(plain));
    if (!p || typeof p !== 'object' || typeof p.u !== 'string' || typeof p.m !== 'string' || typeof p.k !== 'string' || !Number.isFinite(p.t)) return null;
    const u = httpsUrl(p.u);
    const net = p.n === 'k' ? 'k' : 'y';
    if (!u || !(net === 'k' ? kelkooHost(u) : /(^|\.)yadore\.com$/i.test(u.hostname))) return null;
    const page = net === 'k' && typeof p.r === 'string' && p.r.startsWith('/') ? p.r : '';
    return { url: u.toString(), store: p.m, category: typeof p.c === 'string' ? p.c : '', market: p.k, at: p.t * 1000, where: p.w === 'p' ? 'p' : '', net, page };
  } catch { return null; }
}

// Where a /out/y/ click goes. { to, log, reason, prefix, cap } : to = the store through Yadore or Kelkoo, or back to the
// page; log = the click row to keep (only for a click that goes on); prefix and cap = that network's name in the click
// table and its clicks of the day (for the one statement that records it). Never on for a bot, a test address, another
// country's visitor, an old link, a store no longer allowed, or once the day's clicks are used up.
// origin: this site's address (Kelkoo's originReferer is the full address of the page of the click, L276).
// countsOf(prefix): the clicks of today of that network (the read-only button check of L358 asks it once per network).
export async function yadoreClick({ env, site, token, country, bot, preview, at, categories, origin = '', countsOf = null }) {
  const key = await linkKey(env, site);
  const link = key ? await readLink(key, token) : null;
  const back = link && link.category && categories.has(link.category) ? categoryPath(link.category) : '/';
  const no = reason => ({ to: back, log: null, reason });
  if (!link) return { to: '/', log: null, reason: 'link' };
  if (preview) return no('test address');
  if (bot) return no('bot');
  if (!(at >= YADORE_FROM)) return no('not yet');
  const own = marketEntry(country);
  if (!own || own.market !== link.market) return no('country');
  if (!(at >= Date.parse(own.from))) return no('not yet');
  if (!(at - link.at <= YADORE_LINK_HOURS * 3600 * 1000) || link.at > at + 600000) return no('old link');
  const kk = link.net === 'k';
  const code = String(site.code).toLowerCase();
  if (kk ? !(kelkooKey(env) && kelkooCountry(link.market)) : !yadoreKey(env)) return no('off');
  if (kk ? !kelkooStoreAllowed(env, link.market, link.store, siteCode(site)) : !storeAllowed(env, link.market, link.store, siteCode(site))) return no('store');
  const cap = kk ? kelkooCaps(at) : capsFor(at);
  const prefix = kk ? KELKOO_CLICK_PREFIX : CLICK_PREFIX;
  let counts;
  try { counts = await (countsOf ? countsOf(prefix) : clicksToday(env.DB, at, prefix)); } catch { return no('database'); }
  if (!cap || counts.total >= cap.site || (counts.byStore.get(storeKey(link.store)) || 0) >= cap.store) return no('cap');
  const cat = categories.get(link.category);
  const page = link.page || back;
  return {
    to: kk ? kelkooGoUrl(link.url, { origin, page, code }) : link.url,
    reason: '',
    prefix,
    cap,
    log: {
      product_id: 0,
      awin_advertiser_id: 0,
      awin_product_id: '',
      retailer: `${prefix}${storeKey(link.store)}`.slice(0, 120),
      brand: '',
      category_slug: link.category,
      site_category: cat ? cat.name : '',
      product_name: `${kk ? KELKOO_NAME : YADORE_NAME} ${link.market}`,
      source: kk ? 'kelkoo_click' : 'yadore_click',
      click_ref: `${code}-${kk ? 'kk' : 'yd'}-${link.market}-${link.where ? `${link.where}-` : ''}${link.category}`.slice(0, 80)
    }
  };
}
