// Which products a visitor sees (Google Ads compliance, 9 Nov 2026, lessons L107). Google suspended the Ads account for
// "unacceptable business practices": offering products the visitor cannot get, and claims that are not true. So:
//
// A. Delivery country (Cloudflare request.cf.country). The countries of each retailer are the site config's deliversTo
//    (src/lib/delivery.js): `default` for every retailer that is not named, `retailers` for the others.
//    Since 14 Nov 2026 (the open-country rule, owner 12 and 14 Nov 2026, lessons L151, src/lib/open-countries.js):
//    - An OPEN country (OPEN_COUNTRIES, today only the UK) sees only the retailers that deliver there.
//    - The United States keep their view of 14 Nov 2026 (lessons L141): what ships to the US where a retailer of the site
//      does, otherwise the UK view with the bar.
//    - Every other country, and an unknown one, sees ALL the products ("all" view), each card, product page and code
//      card with "<retailer> delivers to ..." (src/pages/layout.js deliveryLine), and the bar below. Until L151 every
//      European country had a view of its own (only what delivered there) and the rest the UK view.
//    - Since 15 Nov 2026 (owner, lessons L165) the all view leaves out the shops that ship only to the US, and a feed in
//      another language than English (deliversTo.languages) is shown only in the countries that speak it and that its
//      retailer delivers to: a visitor from Germany sees the all view plus the German feeds, one from Greece no German.
//    Google's crawlers get the UK view (src/engine.js), so the sitemaps, Search and Merchant Center see what they saw
//    before. A site without deliversTo shows every retailer.
//    The countries that see the same retailers share one "group" (gb, all, us), and the page cache keeps one copy per
//    group, so one country never gets another country's page.
//    A visitor of the UK view or the all view whose country the UK retailers do not deliver to (an unknown country, any
//    country but the UK, the US where no retailer ships) sees a slim bar at the top of every page: "We're adding
//    retailers for your country..." (owner's option A, 9 Nov 2026; needsUkBar below). The engine adds it to each answer
//    after the page cache, so it costs no D1 read and no cache copy of its own.
//    strictCountries (site config, empty today): a country in that list gets only what delivers there (its own group,
//    empty when nothing does), as an open country does.
// B. Freshness. A product whose price was last checked more than 30 days ago is not listed (its page says so), and one
//    checked 14-30 days ago says "Check price and stock at the retailer" instead of a stock claim, next to the real
//    "Price checked" date. The date is last_seen_at (the older layout: updated_at, which the import changes only when
//    the price or stock changes).
//
// D1 cost (lessons L51, L105): the filter is one more WHERE term on each query, written with a unary + on the columns and
// inside likelihood(..., 1.0), so SQLite keeps the index of today for every hot query (category, price, group key).
// One plan changes on the new layout: the brands of a category are counted from the category's rows and a sort,
// instead of a walk of the whole brand index (every active row of the site). That reads far fewer rows for every
// category except a huge one that is nearly all shown (AGW tyres for a visitor from Belgium: about 61,000 rows instead of
// 38,000), measured with tools/d1-view-bench.mjs.
// D1 counts the rows a query steps through in its index or table, not the reads of a row by its id that follow an
// index (measured with the D1 of wrangler: COUNT(*) over an index range with or without the filter, the same rows), so a
// filter over a range that is read anyway costs nothing, and fewer rows reach the sorts and window functions after it.
// Only a list that stops at a LIMIT walks further when rows are filtered out; "similar products" bounds that walk
// (src/db.js). tests/worker/visibility.test.mjs checks the plans and the results.
import { deliveryCountries, shownCountries, WORLDWIDE, EU_COUNTRIES } from './delivery.js';
import { OPEN_COUNTRIES } from './open-countries.js';

export { EU_COUNTRIES };
// The European Economic Area outside the EU.
export const EEA_ONLY = ['IS', 'LI', 'NO'];
// The countries with a view of their own (lessons L151, owner 12 and 14 Nov 2026): the open countries
// (src/lib/open-countries.js, today the UK), which see only what delivers there, and the United States, which keep the
// view of 14 Nov 2026 (L141). Every other country, and an unknown one, sees ALL the products ("all" view), each with
// where its retailer delivers. Until L151 every European country had a view of its own and the rest the UK view.
export const OWN_VIEW_COUNTRIES = [...new Set([...OPEN_COUNTRIES, 'US'])];
export const HOME_COUNTRY = 'GB';
export const HOME_GROUP = 'gb';
export const ALL_GROUP = 'all';

// Days after the last price check: over HIDE_AFTER_DAYS a product is not listed, over CHECK_AFTER_DAYS it says
// "Check price and stock at the retailer" (owner, 9 Nov 2026).
export const HIDE_AFTER_DAYS = 30;
export const CHECK_AFTER_DAYS = 14;

// The clock (tests set a fixed day; the Worker always uses the real time).
let clock = () => Date.now();
export function useClock(fn) {
  clock = typeof fn === 'function' ? fn : () => Date.now();
}
export function now() {
  return clock();
}

// Does a list of country codes (deliversTo) cover a country? 'WORLD' covers all, 'EU' every EU country.
export function listCovers(list, cc) {
  const codes = Array.isArray(list) ? list : [];
  return codes.includes(WORLDWIDE) || codes.includes(cc) || (codes.includes('EU') && EU_COUNTRIES.includes(cc));
}

// Is a retailer shown to a visitor from cc? It delivers there, and a feed in another language than English is shown only
// where that language is spoken (src/lib/delivery.js shownCountries, lessons L165).
function retailerCovers(site, retailer, cc) {
  return hasLanguage(site, retailer)
    ? shownCountries(site, retailer).includes(cc)
    : listCovers(deliveryCountries(site, retailer), cc);
}
const hasLanguage = (site, name) => Boolean(site && site.deliversTo && site.deliversTo.languages) &&
  Object.prototype.hasOwnProperty.call(site.deliversTo.languages, name);

// The retailers of a site with a feed language (deliversTo.languages, L165).
export function languageRetailers(site) {
  const langs = site && site.deliversTo && site.deliversTo.languages;
  return langs ? Object.keys(langs).sort() : [];
}

// A short stable name for a group of countries: the codes themselves for up to 3, else "eu-" and a hash of the list.
function groupId(codes) {
  if (codes.length <= 3) return codes.join('-').toLowerCase();
  let h = 2166136261;
  for (const ch of codes.join(',')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `eu-${(h >>> 0).toString(16).padStart(8, '0').slice(0, 6)}`;
}

// The country groups of a site: { home: group, all: group, byCountry: Map(code -> group), byLanguage: Map(code -> group),
// list: [group] }. group = { id, countries, hidden: [names] (NOT IN) or null, only: [names] (IN) or null, language: true
// for the all view plus the feeds in a country's language (L165) }.
// all (L151): the view of every country without a view of its own, every retailer; on a site whose UK view hides no
// retailer it is the UK group itself (one cached copy, as before).
// The retailers of a site that deliver to one country: { sig, hidden: [names] (NOT IN) or null, only: [names] (IN) or
// null }, or null when none of them does.
function deliveryRule(site, cc) {
  const cfg = site && site.deliversTo;
  if (!cfg) return { sig: 'not:', hidden: null, only: null };
  const names = Object.keys(cfg.retailers || {}).sort();
  if (listCovers(cfg.default, cc)) {
    const hidden = names.filter(n => !retailerCovers(site, n, cc));
    return { sig: `not:${hidden.join('|')}`, hidden: hidden.length ? hidden : null, only: null };
  }
  const only = names.filter(n => retailerCovers(site, n, cc));
  return only.length ? { sig: `only:${only.join('|')}`, hidden: null, only } : null;
}

// Retailers seen only in the views of the countries they deliver to, never in the all view:
//  - every country of the retailer is an open country other than the UK (owner, 15 Nov 2026, lessons L157: AliExpress
//    PL, Polish names, prices in zloty), or the United States (owner, 15 Nov 2026, lessons L165: "only in the USA", the
//    shops that ship only there, in dollars, such as TEMU US), so a visitor from Germany or Greece never gets Polish
//    names or a shop that cannot deliver to them;
//  - a feed in another language than English (deliversTo.languages, L165): only where that language is spoken.
// The UK view hides them anyway (none of them delivers to the UK, or the UK does not speak the language).
export const LOCAL_ONLY_COUNTRIES = [...OPEN_COUNTRIES.filter(c => c !== HOME_COUNTRY), 'US'];
export function localOnlyRetailers(site) {
  const cfg = site && site.deliversTo;
  if (!cfg) return [];
  const byCountry = Object.keys(cfg.retailers || {}).filter(n => {
    const list = deliveryCountries(site, n);
    return list.length > 0 && list.every(c => LOCAL_ONLY_COUNTRIES.includes(c));
  });
  return [...new Set([...byCountry, ...languageRetailers(site)])].sort();
}

// Page groups per site (each group is one cached copy of every page, L199): at most 10 until 5 Dec 2026, now 20 (owner,
// 5 Dec 2026: «Ναι» to "20 on every site; new countries on HGW and TGW only after the fix for TGW's 503", block
// «Σάβ 5/12 ~11:50 · 4 →», L280). HGW and TGW stay at 10 until then: a first (cold) page in a new country's copy is a
// full D1 render, and on those two big databases that is where the 503s come from. Checked by the tests of every wave.
export const VIEW_GROUP_LIMIT = 20;
// HGW 11 since 14 Dec 2026 (owner's decision to open Greece and Cyprus, L320): Greece takes the place of its Greek
// language view, Cyprus is the one more copy (3 retailers deliver there); TGW stayed at its 10 with both.
// 15 Dec 2026 (L322, Ireland, the Netherlands, Belgium, Germany, Austria and Spain open): HGW 14 and TGW 13. The 503s
// that held them (L280) came from the one primary database; since L285 every GET reads through a D1 session from the
// nearest read replica, and the read replication of both databases is on («auto», checked 15 Dec 2026). The new copies
// are made only for visitors from those countries (Google's crawlers count as the UK).
const VIEW_GROUP_HOLD = Object.freeze({ hgw: 14, tgw: 13 });
export function viewGroupLimit(code) {
  return VIEW_GROUP_HOLD[String(code || '').toLowerCase()] || VIEW_GROUP_LIMIT;
}

const groupCache = new WeakMap();
export function countryGroups(site) {
  if (site && groupCache.has(site)) return groupCache.get(site);
  const ruleFor = cc => deliveryRule(site, cc);
  const homeRule = ruleFor(HOME_COUNTRY) || { sig: 'not:', hidden: null, only: null };
  const strict = new Set([...strictCountries(site), ...OPEN_COUNTRIES.filter(c => c !== HOME_COUNTRY)]);
  const bySig = new Map();
  const home = { id: HOME_GROUP, countries: [], hidden: homeRule.hidden, only: homeRule.only };
  bySig.set(homeRule.sig, home);
  // Every retailer: the same rows as the UK view when that view hides none (sig 'not:'). Without the retailers that
  // deliver only to an open country other than the UK (L157) or only to the US, and the feeds in another language (L165).
  const local = localOnlyRetailers(site);
  const allRule = { sig: `not:${local.join('|')}`, hidden: local.length ? local : null, only: null };
  let all = bySig.get(allRule.sig);
  if (!all) { all = { id: ALL_GROUP, countries: [], hidden: allRule.hidden, only: null }; bySig.set(allRule.sig, all); }
  const byCountry = new Map();
  for (const cc of [...OWN_VIEW_COUNTRIES, ...[...strict].filter(c => !OWN_VIEW_COUNTRIES.includes(c))]) {
    // An open or strict country with no retailer that delivers there: its own empty view (only: []), never the UK view.
    // The US with no retailer that ships there: the UK view, with the bar (L141).
    // An open country other than the UK with no retailer of the site that delivers there (Poland on a site without
    // AliExpress PL, L157): the all view, not an empty page.
    const openAway = OPEN_COUNTRIES.includes(cc) && cc !== HOME_COUNTRY && !strictCountries(site).includes(cc);
    const rule = ruleFor(cc) || (openAway ? allRule : strict.has(cc) ? { sig: 'none', hidden: null, only: [] } : homeRule);
    let g = bySig.get(rule.sig);
    if (!g) { g = { id: '', countries: [], hidden: rule.hidden, only: rule.only }; bySig.set(rule.sig, g); }
    g.countries.push(cc);
    byCountry.set(cc, g);
  }
  // A country without a view of its own where a retailer with a feed language is shown (L165: Reidl in German for
  // Germany and Austria): the all view plus those retailers, one copy per set of countries that see the same ones. Not
  // in byCountry, so Gear World Hub's search keeps what delivers there (hubViewFor) and the bar stays as in the all view.
  const byLanguage = new Map();
  const langNames = languageRetailers(site);
  const langCountries = [...new Set(langNames.flatMap(n => shownCountries(site, n)))].sort();
  for (const cc of langCountries) {
    if (cc === HOME_COUNTRY || byCountry.has(cc)) continue;
    const hidden = local.filter(n => !(langNames.includes(n) && retailerCovers(site, n, cc)));
    const sig = `not:${hidden.join('|')}`;
    let g = bySig.get(sig);
    if (!g) { g = { id: '', countries: [], hidden: hidden.length ? hidden : null, only: null, language: true }; bySig.set(sig, g); }
    g.countries.push(cc);
    byLanguage.set(cc, g);
  }
  // A language group's id has a prefix of its own: the browse view of one country (browseView, the Group's country
  // pages, L160) is named by groupId of that country too, and the two must never share a cached copy (independent
  // review, 15 Nov 2026: a language group of Germany alone and ?for=DE were both "de").
  for (const g of bySig.values()) if (g !== home && g !== all) g.id = g.language ? `lang-${groupId(g.countries)}` : groupId(g.countries);
  const list = [...bySig.values()].filter(g => g === home || g === all || g.countries.length);
  const out = { home, all, byCountry, byLanguage, list };
  if (site) groupCache.set(site, out);
  return out;
}

// The countries of a site that see only what delivers there, never the UK view (site.strictCountries, 2-letter codes;
// empty on every site: the network-wide list is OPEN_COUNTRIES, lessons L151).
export function strictCountries(site) {
  return (Array.isArray(site && site.strictCountries) ? site.strictCountries : []).filter(c => /^[A-Z]{2}$/.test(c) && c !== HOME_COUNTRY);
}

// Does this visitor get the bar "We're adding retailers for your country..."? Yes when they see the UK view or the
// "all" view (L151) and the UK retailers do not deliver to their country: unknown, no view of their own, or the US where
// none of the site's retailers ships. Never for the UK (Google's crawlers count as the UK, src/engine.js), a country with
// a view of its own (an open or strict country, the US with its retailers), or a country the UK retailers deliver to.
export function needsUkBar(site, country) {
  const cc = cleanCountry(country);
  if (cc === HOME_COUNTRY) return false;
  if (!cc) return true;
  const groups = countryGroups(site);
  const g = groups.byCountry.get(cc);
  if (g && g !== groups.home && g !== groups.all) return false;
  const cfg = site && site.deliversTo;
  return !(cfg && listCovers(cfg.default, cc));
}

const DAY = 86400000;
const isoDay = t => new Date(t).toISOString().slice(0, 10);

// The cleaned 2-letter country of a request: Cloudflare's request.cf.country ("XX" and "T1" mean unknown or Tor).
export function cleanCountry(value) {
  const cc = String(value || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1' ? cc : '';
}

// What one visitor sees. country: the visitor's country ('' = unknown). The dates are whole UTC days:
//   cutoff     a product is listed only when last checked on or after this day (HIDE_AFTER_DAYS ago)
//   checkFrom  checked before this day (CHECK_AFTER_DAYS ago): "Check price and stock at the retailer"
export function viewFor(site, country, at = now()) {
  const cc = cleanCountry(country);
  const groups = countryGroups(site);
  // The UK and Google's crawlers: the UK view; the US and an open or strict country: theirs; a country that speaks the
  // language of a feed it gets: the all view with that feed (L165); everyone else: all (L151).
  const g = cc === HOME_COUNTRY ? groups.home : (cc && (groups.byCountry.get(cc) || groups.byLanguage.get(cc))) || groups.all;
  return {
    group: g.id,
    country: cc,
    hidden: g.hidden,
    only: g.only,
    // The all view of a site whose UK view hides some retailers: the code cards say where their retailer delivers too.
    everyRetailer: (g === groups.all && g !== groups.home) || Boolean(g.language),
    // The retailers with a feed in another language (L165): a product of theirs that this view hides gets the notice
    // "described in a language other than English", not "does not deliver to your country" (it may well deliver here).
    languages: languageRetailers(site).length ? languageRetailers(site) : null,
    cutoff: isoDay(at - HIDE_AFTER_DAYS * DAY),
    checkFrom: isoDay(at - CHECK_AFTER_DAYS * DAY)
  };
}

// Gear World Hub's search (/api/products?deliver_to=, src/engine.js) keeps the views of before L151 until its cards say
// where each retailer delivers (it then asks with &badges=1): the UK, the US and an open or strict country as on the
// site; a European country only what delivers there; every other country, or one no retailer of the site delivers to,
// the UK view with the Hub's own bar, as before L151. So the Hub lists no more than it did before L151.
const HUB_VIEW_COUNTRIES = [...EU_COUNTRIES, ...EEA_ONLY, 'CH'];
export function hubViewFor(site, country, at = now()) {
  const cc = cleanCountry(country);
  const v = viewFor(site, cc, at);
  const groups = countryGroups(site);
  const own = groups.byCountry.get(cc);
  // A country with a view of its own keeps it (the US: what ships there, US-only shops included, lessons L141; since
  // L165 the all view leaves those shops out, so the US always has a group of its own where one of them is listed).
  if (cc === HOME_COUNTRY || own) return v;
  const rule = HUB_VIEW_COUNTRIES.includes(cc) ? deliveryRule(site, cc) : null;
  if (!rule) return { ...homeView(site, at), country: cc };
  return { ...v, group: `hub-${cc.toLowerCase()}`, hidden: rule.hidden, only: rule.only, everyRetailer: false };
}

// Gear World Hub's search with &badges=1 (the Hub, gearworld.gr, the app; lessons L322, "a customer check before every
// live"): a visitor from an open country other than the UK, or from the US, asks for what delivers there. A site where
// no retailer is shown to that country answers with no products, never with its all view or its UK view (the site's own
// pages keep the all view with the bar, L157). The Hub lists the other sites' products, which do deliver there.
export function apiNoProductsFor(site, country) {
  const cc = cleanCountry(country);
  if (!cc || cc === HOME_COUNTRY || (!OPEN_COUNTRIES.includes(cc) && cc !== 'US')) return false;
  return !deliveryRule(site, cc);
}

// The suggestions under a product (similar products and the other retailers' offers, lessons L306, Ελεγκτής 12 Dec 2026:
// a visitor from Greece saw, under a product that ships to Greece, only UK retailers in pounds). The all view shows every
// retailer with its "delivers to" badge, which suits a category page; under a product the visitor came to buy, only
// retailers that deliver to the visitor's country are suggested. Any other view (the UK, a country with a group of its
// own, an unknown country, Google) is kept as it is. The group name changes with the country, so the page copy kept by
// the edge cache (cacheKeyUrl) is one per country only where the suggestions differ.
export function suggestionView(site, view) {
  if (!view || !view.everyRetailer || !view.country || view.country === HOME_COUNTRY) return view;
  const rule = deliveryRule(site, view.country);
  if (!rule || (!rule.hidden && !rule.only)) return view;
  const own = new Set(view.hidden || []);
  if (rule.only) {
    const only = rule.only.filter(n => !own.has(n));
    return { ...view, group: `${view.group}-s-${view.country.toLowerCase()}`, only, everyRetailer: false };
  }
  const hidden = [...new Set([...(view.hidden || []), ...rule.hidden])].sort();
  return { ...view, group: `${view.group}-s-${view.country.toLowerCase()}`, hidden, everyRetailer: false };
}

// The UK view: sitemaps, /api/stats and everything that must not depend on who asks.
export function homeView(site, at = now()) {
  return viewFor(site, HOME_COUNTRY, at);
}

// The extra WHERE term of a view on the rows named `alias` (the products table, or the older layout's view), or null.
// The + keeps SQLite from using an index for it and likelihood(..., 1.0) tells it the term removes no row, so its
// estimates and its plan stay as they were (the filter still removes the rows, it is only a hint).
// The retailer names are written into the SQL as quoted text, not bound as values (lessons L202): D1 binds at most 100
// values to one statement, and the UK view of a site hides every retailer that does not deliver to the UK, so with ~62
// such names a page query ran out of values (L193, L199: 140 Greek shops of Linkwise left out on 19 Nov 2026). The names
// come only from the site's config (deliversTo), never from a visitor; a quote in a name is doubled, as SQL wants.
// A statement stays far under D1's 100,000 characters: 600 names of ~25 characters, written three times by a walk
// (src/db.js), is ~50,000 (tests/worker/view-filter-l202.test.mjs).
export const sqlText = s => `'${String(s).replace(/'/g, "''")}'`;
export function visibleSql(view, alias = 'p') {
  if (!view) return null;
  const parts = [];
  const binds = [];
  if (view.hidden && view.hidden.length) {
    parts.push(`+${alias}.retailer NOT IN (${view.hidden.map(sqlText).join(', ')})`);
  }
  if (view.only && view.only.length) {
    parts.push(`+${alias}.retailer IN (${view.only.map(sqlText).join(', ')})`);
  } else if (view.only) {
    parts.push('0'); // a strict country that no retailer delivers to: nothing
  }
  if (view.cutoff) {
    parts.push(`+${alias}.last_seen_at >= ?`);
    binds.push(view.cutoff);
  }
  return parts.length ? { sql: `likelihood(${parts.join(' AND ')}, 1.0)`, binds } : null;
}

// The same test in JavaScript, on a row that was read: '' (shown), 'country' (the retailer does not deliver to the
// visitor's country), 'language' (a feed in another language, shown only where it is spoken, L165) or 'stale' (not
// checked for more than HIDE_AFTER_DAYS). Text compares as in SQLite (ASCII dates); a missing date counts as stale,
// like NULL in SQL.
export function hiddenReason(view, row) {
  if (!view || !row) return '';
  const r = typeof row.retailer === 'string' ? row.retailer : String(row.retailer ?? '');
  const out = view.languages && view.languages.includes(r) ? 'language' : 'country';
  if (view.hidden && view.hidden.includes(r)) return out;
  if (view.only && !view.only.includes(r)) return out;
  if (view.cutoff && !(typeof row.last_seen_at === 'string' && row.last_seen_at >= view.cutoff)) return 'stale';
  return '';
}

export function isShown(view, row) {
  return hiddenReason(view, row) === '';
}

// Is a retailer in this view, by its delivery countries only (no date)? The discount codes follow the same rule as the
// products: a code shows only to a visitor whose view lists its retailer (lessons L114). No view: every retailer.
export function retailerInView(view, retailer) {
  if (!view) return true;
  const r = typeof retailer === 'string' ? retailer : String(retailer ?? '');
  if (view.hidden && view.hidden.includes(r)) return false;
  if (view.only && !view.only.includes(r)) return false;
  return true;
}

// Checked 14-30 days ago: no stock claim, "Check price and stock at the retailer" (the price check date stays).
export function needsCheck(view, row) {
  if (!view || !view.checkFrom || !row) return false;
  return !(typeof row.last_seen_at === 'string' && row.last_seen_at >= view.checkFrom);
}

// Browsing a site as one country (owner, 15 Nov 2026, lessons L160: "when I press a country, show what that country
// sells", and a link a network can open to check its market, e.g. Linkwise for Greece). Only what delivers to that
// country, whatever the visitor's own country and whether the country is open or not: the numbers of the Group's country
// page. Reached only from the Group's country pages (?for=<cc>, kept in a cookie by src/engine.js until "Show what
// delivers to my country"). The UK: the UK view. One copy of the site per country, kept, so the groups are worked out once.
const browseSites = new WeakMap();
export function browseView(site, country, at = now()) {
  const cc = cleanCountry(country);
  if (!cc || cc === HOME_COUNTRY) return { ...viewFor(site, cc || HOME_COUNTRY, at), browse: cc || HOME_COUNTRY };
  let bySite = browseSites.get(site);
  if (!bySite) { bySite = new Map(); browseSites.set(site, bySite); }
  let strict = bySite.get(cc);
  if (!strict) { strict = { ...site, strictCountries: [...strictCountries(site), cc] }; bySite.set(cc, strict); }
  return { ...viewFor(strict, cc, at), browse: cc };
}

// The cache key of a page for a view: the page address plus the group (one copy per country group).
// Tracking and cache-busting additions that no page reads share one cached copy (lessons L159): on 14 Nov 2026 checks
// added ?v=<time> to every request to Car Gear World, so each of them built its page from D1 again.
// L375: via (via=hub on a page opened from the Hub) is added after the cache, so it shares the page's one copy.
export const NOISE_PARAMS = /^(utm_[a-z0-9_]*|gclid|gbraid|wbraid|dclid|fbclid|msclkid|ttclid|twclid|yclid|igshid|srsltid|mc_cid|mc_eid|_ga|_gl|v|cb|nocache|via|_)$/i;
// Lessons L263: the key of a kept /api/products answer. Only the parameters the answer depends on (src/engine.js
// apiProducts and readListingParams), so an address with other parameters (a cache-buster such as z= or r=, the app's
// own) gets the same copy instead of a new read of D1 each time; plus the visitor's view group (the Hub's Greek view is not
// the UK one) and whether the asker is a bot (a bot never gets a search translated, so its answer can differ).
export const API_PRODUCTS_PARAMS = ['badges', 'brand', 'category', 'condition', 'deliver_to', 'ids', 'images', 'limit', 'max', 'min', 'page', 'q', 'retailer', 'search', 'sort', 'stock', 'sub', 'translate'];
// GET /api/products?ids=12,34,... (lessons L302, 11 Dec 2026: the pages of gearworld.gr show products the Greek posts
// chose, each by its site and id): up to 60 product ids, positive whole numbers, the first time each, in the order asked.
export const API_IDS_MAX = 60;
export function apiIds(value) {
  const out = [];
  for (const part of String(value || '').split(',')) {
    const t = part.trim();
    if (!/^\d{1,12}$/.test(t)) continue;
    const n = Number(t);
    if (Number.isSafeInteger(n) && n > 0 && !out.includes(n)) out.push(n);
    if (out.length >= API_IDS_MAX) break;
  }
  return out;
}
export function apiProductsKey(url, view, bot = false) {
  const u = new URL(String(url));
  const key = new URL('/api/products', u.origin);
  for (const k of API_PRODUCTS_PARAMS) {
    const v = u.searchParams.get(k);
    // ids (L302): the whole list, cleaned by apiIds(), never cut at 120 characters, so two lists never share a copy.
    if (v !== null && v !== '') key.searchParams.set(k, k === 'ids' ? apiIds(v).join(',') : v.slice(0, 120));
  }
  if (view && view.group) key.searchParams.set('gw-view', view.group);
  if (bot) key.searchParams.set('gw-bot', '1');
  return key.toString();
}
export function cacheKeyUrl(url, view) {
  const u = new URL(String(url));
  // gw-* are the engine's own parts of the key (gw-view, gw-extra, gw-stale): a value in the visitor's address is dropped,
  // so no address can name another country's copy (independent review of L235, 25 Nov 2026).
  for (const k of [...new Set(u.searchParams.keys())]) if (NOISE_PARAMS.test(k) || /^gw-/i.test(k)) u.searchParams.delete(k);
  if (view && view.group) u.searchParams.set('gw-view', view.group);
  return u.toString();
}
