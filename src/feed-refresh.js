// gear-world-feed-refresh (the owner's «Γ»: nightly refresh of prices, 1 Dec 2026 «όλα τα σάιτ όλο τον κόσμο»; lessons L266,
// L283). The private Worker that keeps price, stock and the "price checked" date of the products ALREADY on the 13 Gear
// World sites fresh from their Awin feeds (phase 1; Linkwise next, then CJ, Daisycon, Adtraction, Rakuten), every night,
// in the cloud, without the owner's PC.
//
// Two modes (REFRESH_MODE; anything else is held, so a wrong setting can never write to a site):
//  - 'rehearsal' (the template's default, phase 1): it reads the feeds and the sites' rows and records what a refresh
//    WOULD change (counts per site and shop) in its own tables of gear-world-awin. It never writes to a site database.
//  - 'write' (phase 2, the owner's decision of 7 Dec 2026, lessons L283; only through the setup tool's write step and
//    its own phrase): it WRITES to the 13 site databases, but ONLY price, stock and the "price checked" date (and hides
//    what the planner hides), NEVER a picture, never a currency, never a new row. Every UPDATE names only the columns that
//    change and says WHERE id ... AND retailer IN (<the shop's names on that site>) AND is_active = 1. Writes go in
//    batches (at most 50 statements, at most 92 values each, L193); an "overloaded"/busy D1 is waited for 2 s and the
//    batch tried once more, then that site is left alone for the rest of the run and the feed is recorded as an error
//    (the next night recomputes: only differences are ever written). A night has a WRITE BUDGET (FEED_WRITE_BUDGET,
//    estimated row writes, L59): when it is used up the night stops and the unread feeds go first the next night. A night
//    also has a HIDE LIMIT (FEED_HIDE_LIMIT, rows hidden on all sites, default 20,000; 0 = hide nothing): above it the
//    hides wait for the next night while prices, stock and dates go on. Every hidden row is recorded in
//    feed_refresh_hidden (gear-world-awin) before it is hidden; the setup tool's unhide step can show it again
//    (shown_at), and the Worker never hides such a row again while its record is kept (90 days).
//
// In both modes (L283, from the rehearsal nights of 5-7 Dec 2026): one shop on one site is processed by ONE feed per
// cycle (the first one reached; later feeds of the same shop names are recorded as 'duplicate' and change nothing), and
// a shop that has several Awin feeds hides nothing (a product missing from one of its feeds may be in another; it is
// hidden by the sites' own 30-day rule, L107, once no feed confirms it).
//
// The decisions are exactly the PC refresh's (src/lib/refresh-core.js = tools/legacy-refresh-plan.mjs, lessons L58-L60):
// price and stock only where they differ; a price jump of more than 3 times is listed, not changed; a feed whose
// products are older than 30 days changes nothing (L39); a feed missing more than half of the active products hides
// nothing; a feed far smaller than last time is held (L168). On top, like the bol.com refresh (L205): the sites' own
// date (new layout last_seen_at, older layout updated_at) is written for a product the feed confirms when that date is
// older than SITE_DATE_DAYS, so a product whose shop still sells it at the same price is never hidden by the 30-day rule
// (L107), and no row is written every night. In write mode the date is never written on a row whose price the feed did
// not confirm (a jump over 3 times, another currency, no price in the feed).
//
// The Awin key is the Worker secret AWIN_FEED_KEY (put by the setup tool from the owner's DPAPI copy on his PC, never
// typed in a chat); it only goes to productdata.awin.com and never into a message, a table or a log (maskKey).
import { readCsvRecords } from './lib/csv.js';
import { feedProduct, keyOf, planRefresh, writeCosts, inStockText, matchRow } from './lib/refresh-core.js';
import { isDbBusy } from './lib/http.js';

export const WORKER_NAME = 'gear-world-feed-refresh';
export const AWIN_HOST = 'productdata.awin.com';
// The sites' own date is written when the feed confirms a product and the date is older than this (L107: hidden after 30
// days, "check at the retailer" after 14). The same as the bol.com refresh (src/bol-refresh.js SITE_DATE_DAYS).
export const SITE_DATE_DAYS = 7;
// Lessons L308 (chat 4, first write night 12-13 Dec 2026): AliExpress UK's prices move by pennies every day (8.06 ->
// 8.09, 10.50 -> 10.47), and those changes took 76% of the night's write budget, so the other shops waited 3-4 nights.
// A price change of at most DRIFT_SHARE that leaves the stock as it is waits while the product's date is newer than
// SITE_DATE_DAYS (the page says the day it was checked); once the date is older, the new price is written with it. So a
// price is at most 1% off for at most SITE_DATE_DAYS, and every real change (more than 1%, or the stock) is written the
// same night as before.
export const DRIFT_SHARE = 0.01;
// A feed that brings fewer than this share of its products of the last night is not used (L168: a broken download).
export const MIN_FEED_SHARE = 0.8;
// The 13 sites (the same databases as src/bol-refresh.js, plus TGW, BGW, PGW). layout 'legacy' = the 6 older sites
// (stock_status text, updated_at, no advertiser column), 'native' = the 7 new-engine sites (in_stock, last_seen_at,
// awin_advertiser_id). Bindings are made at deploy time by the setup tool, by database name.
export const FEED_SITES = [
  { code: 'cgw', binding: 'DB_CGW', database: 'construction-gear-customers', layout: 'legacy' },
  { code: 'mgw', binding: 'DB_MGW', database: 'mens-gear-world', layout: 'legacy' },
  { code: 'wgw', binding: 'DB_WGW', database: 'womens-gear-world', layout: 'legacy' },
  { code: 'kgw', binding: 'DB_KGW', database: 'kids-gear-world', layout: 'legacy' },
  { code: 'hgw', binding: 'DB_HGW', database: 'home-gear-world', layout: 'legacy' },
  { code: 'ggw', binding: 'DB_GGW', database: 'garden-gear-world', layout: 'legacy' },
  { code: 'tgw', binding: 'DB_TGW', database: 'technology-gear-world', layout: 'native' },
  { code: 'agw', binding: 'DB_AGW', database: 'car-gear-world', layout: 'native' },
  { code: 'vgw', binding: 'DB_VGW', database: 'travel-gear-world', layout: 'native' },
  { code: 'sgw', binding: 'DB_SGW', database: 'sporty-gear-world', layout: 'native' },
  { code: 'bgw', binding: 'DB_BGW', database: 'biker-gear-world', layout: 'native' },
  { code: 'pgw', binding: 'DB_PGW', database: 'gaming-gear-world', layout: 'native' },
  { code: 'zgw', binding: 'DB_ZGW', database: 'pets-gear-world', layout: 'native' }
];
// Only the columns the refresh reads (a full Awin row is ~2 KB, these ~100 bytes): less to download and to parse. No
// picture column (L292): the refresh never writes a picture (owner 7 Dec 2026, L283), in either mode, and the five
// picture addresses were most of the bytes of every row.
export const AWIN_COLUMNS = ['merchant_name', 'aw_product_id', 'merchant_product_id', 'search_price', 'store_price', 'currency',
  'in_stock', 'stock_quantity', 'stock_status', 'last_updated', 'data_feed_last_updated'];

export function awinListUrl(key) {
  return `https://${AWIN_HOST}/datafeed/list/apikey/${encodeURIComponent(key)}`;
}
export function awinFeedUrl(key, fid) {
  if (!/^\d{1,9}$/.test(String(fid))) throw new Error('bad feed id');
  return `https://${AWIN_HOST}/datafeed/download/apikey/${encodeURIComponent(key)}/fid/${fid}/format/csv/language/any/delimiter/%2C/compression/gzip/adultcontent/1/columns/${AWIN_COLUMNS.join(',')}/`;
}
// A message never carries the key: the key itself and anything after "apikey/" become ***.
export function maskKey(text, key = '') {
  let s = String(text ?? '');
  if (key) s = s.split(String(key)).join('***');
  return s.replace(/(apikey\/)[^/\s]+/gi, '$1***');
}

// The Awin feed list (CSV): one entry per feed of a programme we are a member of ("active"/"joined"), with its products.
export async function parseAwinFeedList(chunks) {
  const out = [];
  let h = null;
  for await (const rec of readCsvRecords(chunks)) {
    if (!h) { h = rec.map(x => String(x).trim().toLowerCase().replace(/^﻿/, '')); continue; }
    const col = re => { const i = h.findIndex(c => re.test(c)); return i >= 0 ? String(rec[i] ?? '').trim() : ''; };
    const member = col(/membership/);
    const fid = col(/^feed.?id$/);
    const advertiserId = col(/^advertiser.?id$/);
    if (!/^\s*(active|joined)\s*$/i.test(member) || !/^\d+$/.test(fid) || !/^\d+$/.test(advertiserId)) continue;
    out.push({
      advertiserId: Number(advertiserId), advertiserName: col(/^advertiser.?name$/), fid: Number(fid),
      products: Number(col(/(no|number).?of.?products/)) || 0, lastImported: col(/last.?imported/), region: col(/region/), language: col(/^language$/)
    });
  }
  return out;
}

// The rows of one shop on one site, in the shape the planner reads (src/lib/refresh-core.js planRefresh), found by the
// retailer names of the shop on that site (the PC tool's way, L58; every site has an index on retailer). The new layout's
// in_stock becomes the stock words the planner compares, and each layout's own date is site_date.
export const PAGE_ROWS = 5000;
// L292 (10 Dec 2026): on the nights of 9 and 10 Dec the Worker was stopped by Cloudflare ("exceededMemory", 128 MB) at
// every feed of AliExpress UK: since the import of 8 Dec the shop has ~215,000 active rows on 11 sites (TGW 63,383,
// AGW 58,109, SGW 36,158 ...), and every row of every site was held at once, with its name and picture address (~600
// bytes each), before the feed was read. Now a row carries only what the planner reads (no name, no picture), the
// feed is matched against the ids alone (idsSql, loadIds), and the full rows are read one site at a time, after the
// feed, and let go before the next site: at most one site's rows of one shop are in memory.
// L292, D1 query insights of 10 Dec 2026: on the older layout SQLite answered "is_active = 1 AND retailer = ? AND id > ?"
// with idx_products_active (is_active, rowid), i.e. every active row from the last id on, then the shop: on HGW 116 such
// pages read 92,510,275 rows in one night (~800,000 a page), on WGW 67,618,231. "+is_active" keeps that index out, so
// the older sites use idx_products_retailer (retailer, rowid) (MGW, WGW, KGW, HGW, GGW; CGW the retailer index without
// the id order): only the shop's own rows. The new layout already uses idx_products_retailer (is_active, retailer,
// rowid) and keeps its WHERE.
// L345 (21 Dec 2026): on the new layout a shop is its Awin advertiser id too (awin_advertiser_id, the id of the feed list),
// so a feed reads only its own advertiser's rows, under whatever name the site gave the shop ("Joybuy" for "Joybuy UK").
export function shopWhere(layout) {
  return layout === 'native' ? 'is_active = 1 AND retailer = ? AND awin_advertiser_id = ? AND id > ?' : '+is_active = 1 AND retailer = ? AND id > ?';
}
// The binds of shopWhere: a row of the new layout is never read without its advertiser id (L345).
export function shopBinds(layout, name, adv, after) {
  if (layout !== 'native') return [name, after];
  if (!(Number(adv) > 0)) throw new Error(`refused: no Awin advertiser id for ${name} (L345)`);
  return [name, Number(adv), after];
}
export function rowsSql(layout) {
  const stock = layout === 'native' ? "CASE WHEN in_stock = 1 THEN 'in stock' ELSE 'out_of_stock' END AS stock_status" : 'stock_status';
  const date = layout === 'native' ? 'last_seen_at' : 'updated_at';
  return `SELECT id, awin_product_id, merchant_product_id, price, currency, ${stock}, is_active, ${date} AS site_date
    FROM products WHERE ${shopWhere(layout)} ORDER BY id LIMIT ${PAGE_ROWS}`;
}
// The ids only: what the feed is matched against before any full row is read.
export function idsSql(layout) {
  return `SELECT id, awin_product_id, merchant_product_id FROM products WHERE ${shopWhere(layout)} ORDER BY id LIMIT ${PAGE_ROWS}`;
}
// A shop with more active rows than this on ONE site is left out on that site for the run (recorded, never a crash):
// ~3 times the biggest shop of 10 Dec 2026 (AliExpress UK on TGW, 63,383).
export const MAX_SITE_ROWS = 200000;
// The ids a feed is matched against (the PC tool's keys, L58): the Awin product id, the shop's own id after
// "<advertiser>:", and merchant_product_id.
export function addWanted(want, r) {
  const id = String(r.awin_product_id || '');
  if (id) { want.aw.add(id); const c = id.indexOf(':'); if (c > 0) want.mid.add(id.slice(c + 1)); }
  if (r.merchant_product_id) want.mid.add(String(r.merchant_product_id));
}
// A D1 that is "overloaded" or busy (lessons L283: Avocadostore DE, 3 big feeds, 5-7 Dec 2026, even when only reading):
// wait BUSY_WAIT_MS and try once more. "too many SQL variables" is a mistake of the code, never busy (L193).
export const BUSY_WAIT_MS = 2000;
export const isBusy = e => isDbBusy(e) || (!/too many SQL variables/i.test(String(e && e.message || e)) && /overloaded|SQLITE_BUSY|database is (locked|busy)/i.test(String(e && e.message || e)));
const waitMs = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function busyRetry(fn, sleep = waitMs) {
  try { return await fn(); } catch (e) {
    if (!isBusy(e)) throw e;
    await sleep(BUSY_WAIT_MS);
    return fn();
  }
}

// The active rows of these retailer names on one site, a page at a time (a big shop never comes back as one huge result).
// Each row keeps the retailer name it was found by (the hidden-rows record says which name a hidden row had).
// only (L292): the ids read before the feed (loadIds); a row that came after them is left for the next night, so a row
// the feed was never matched against is never planned (it would look "gone" and be hidden).
export async function loadRows(db, layout, names, { sleep, only = null, adv = 0 } = {}) {
  const sql = rowsSql(layout);
  const out = [];
  for (const name of names) {
    let after = 0;
    for (;;) {
      const page = (await busyRetry(() => db.prepare(sql).bind(...shopBinds(layout, name, adv, after)).all(), sleep)).results || [];
      for (const r of page) { if (only && !only.has(Number(r.id))) continue; r.retailer = name; out.push(r); }
      if (page.length < PAGE_ROWS) break;
      after = Number(page[page.length - 1].id);
    }
  }
  return out;
}
// L292: the ids of these retailer names on one site, a page at a time, straight into the feed's wanted keys (want: { aw,
// mid } Sets, shared by all sites of the feed); no row is kept. Returns the row ids (for loadRows' only), or tooMany
// when the shop has more than MAX_SITE_ROWS rows there.
export async function loadIds(db, names, want, { sleep, max = MAX_SITE_ROWS, layout = 'native', adv = 0 } = {}) {
  const sql = idsSql(layout);
  const ids = new Set();
  for (const name of names) {
    let after = 0;
    for (;;) {
      const page = (await busyRetry(() => db.prepare(sql).bind(...shopBinds(layout, name, adv, after)).all(), sleep)).results || [];
      if (ids.size + page.length > max) return { ids: null, tooMany: ids.size + page.length };
      for (const r of page) { ids.add(Number(r.id)); addWanted(want, r); }
      if (page.length < PAGE_ROWS) break;
      after = Number(page[page.length - 1].id);
    }
  }
  return { ids, tooMany: 0 };
}
// The active retailer names of a site (once per cycle; the index on retailer answers it).
export async function siteRetailers(db) {
  return ((await db.prepare('SELECT DISTINCT retailer FROM products WHERE is_active = 1 AND retailer IS NOT NULL').all()).results || []).map(r => String(r.retailer));
}
// L345: the shop names of each Awin advertiser on a site of the new layout ({ "<advertiser id>": [names] }), once per
// cycle. Only Awin rows: the other networks keep a negative id there (Daisycon -2..., Rakuten -3..., Linkwise -5...).
// One read of the active rows a night (~1 million on Car Gear World, about a cent a month), so a shop the site names
// differently from the feed ("Joybuy" / "Joybuy UK", "123pneus.be", "TV Cables UK") is still refreshed.
export async function siteAdvertisers(db) {
  const out = {};
  const rows = (await db.prepare('SELECT retailer, awin_advertiser_id AS adv FROM products WHERE is_active = 1 AND awin_advertiser_id > 0 AND retailer IS NOT NULL GROUP BY retailer, awin_advertiser_id').all()).results || [];
  for (const r of rows) { const k = String(Number(r.adv)); (out[k] = out[k] || []).push(String(r.retailer)); }
  return out;
}
// The names one feed reads on one site: on the new layout every name of the feed's advertiser (L345); on the older
// layout the names with the same key as the feed's merchant_name or its programme's name (L58).
export function feedNames(site, cycle, job, merchantName) {
  const byAdv = cycle && cycle.advNames && cycle.advNames[site.code];
  if (site.layout === 'native' && byAdv) return Array.from(new Set(byAdv[String(Number(job.adv))] || []));
  const list = (cycle && cycle.retailers && cycle.retailers[site.code]) || [];
  return Array.from(new Set([...namesFor(list, merchantName), ...namesFor(list, job.name)]));
}

// The site's indexes AND triggers, for the write costs of each column (refresh-core writeCosts; L59: on MGW, WGW, KGW, HGW
// and GGW the search trigger rewrites the product's search entry on every update, +2 per changed row).
export async function indexRowsOf(db) {
  return (await db.prepare("SELECT name, sql FROM sqlite_master WHERE type IN ('index', 'trigger') AND tbl_name = 'products'").all()).results || [];
}

// The retailer names on a site that are this shop: the same key as the feed's merchant_name (the PC tool's rule, L58).
export function namesFor(siteRetailers, merchantName) {
  const want = keyOf(merchantName);
  return want ? siteRetailers.filter(r => keyOf(r) === want) : [];
}

// L292: the products a feed brought for the sites, kept compact. AliExpress UK feed 115677 matched 193,540 rows on 10
// Dec 2026; as one object per product in two Maps that was ~48 MB, here ~25 MB: one Map from the key (Awin id or the
// shop's id) to a slot, and the slot's price, currency, stock and stock word in plain arrays of numbers. get() gives the
// planner the same shape as feedProduct (never a picture).
export class FeedStore {
  constructor() { this.price = []; this.cur = []; this.stock = []; this.word = []; this.words = new Map(); this.list = []; }
  code(s) { let c = this.words.get(s); if (c === undefined) { c = this.list.length; this.list.push(s); this.words.set(s, c); } return c; }
  add(p) {
    this.price.push(Number.isFinite(p.price) ? p.price : NaN);
    this.cur.push(this.code(String(p.currency || '')));
    this.stock.push(p.inStock === true ? 1 : (p.inStock === false ? 0 : 2));
    this.word.push(this.code(String(p.stockText ?? '')));
    return this.price.length - 1;
  }
  at(i) {
    const s = this.stock[i];
    return { price: Number.isFinite(this.price[i]) ? this.price[i] : null, currency: this.list[this.cur[i]], inStock: s === 1 ? true : (s === 0 ? false : null),
      stockText: this.list[this.word[i]], image: '' };
  }
}
export class FeedIndex {
  constructor(store) { this.store = store; this.map = new Map(); }
  has(k) { return this.map.has(k); }
  get(k) { const i = this.map.get(k); return i === undefined ? undefined : this.store.at(i); }
  set(k, i) { this.map.set(k, i); return this; }
  get size() { return this.map.size; }
  keys() { return this.map.keys(); }
  *values() { for (const i of this.map.values()) yield this.store.at(i); }
}

// One feed read as a stream, keeping only the products some site has (by Awin id or the shop's own id): a feed of
// 900,000 products never fills the memory. merchant_name is read from the first row, before the sites are asked
// (wantFor), so the wanted ids are known before the rest of the feed is read. L292: wantFor gives the sites of the shop
// and the wanted ids ({ sites, want: { aw, mid } }), never the rows (they are read one site at a time after the feed),
// and a kept product never carries a picture (the refresh never writes one, L283).
export async function readFeedFor(chunks, wantFor) {
  const store = new FeedStore();
  const byAw = new FeedIndex(store), byMid = new FeedIndex(store);
  let h = null, rows = 0, newest = '', merchant = '', sites = null;
  let want = { aw: new Set(), mid: new Set() };
  for await (const rec of readCsvRecords(chunks)) {
    if (!h) { h = rec.map(x => String(x).trim().toLowerCase().replace(/^﻿/, '')); continue; }
    if (rec.length < 3) continue;
    const get = c => { const i = h.indexOf(c); return i >= 0 ? String(rec[i] ?? '').trim() : ''; };
    rows++;
    if (sites === null) {
      merchant = get('merchant_name');
      const w = (await wantFor(merchant)) || {};
      sites = Array.isArray(w.sites) ? w.sites : [];
      if (w.want && w.want.aw && w.want.mid) want = w.want;
    }
    const upd = get('last_updated') || get('data_feed_last_updated');
    if (upd && upd > newest) newest = upd;
    const aw = get('aw_product_id'), mid = get('merchant_product_id');
    const hit = (aw && want.aw.has(aw) && !byAw.has(aw)) || (mid && want.mid.has(mid) && !byMid.has(mid));
    if (!hit) continue;
    const p = feedProduct(get);
    const slot = store.add(p);
    if (p.aw && !byAw.has(p.aw)) byAw.set(p.aw, slot);
    if (p.mid && !byMid.has(p.mid)) byMid.set(p.mid, slot);
  }
  // The wanted ids are let go here: only the products the feed brought for the sites stay.
  want = null;
  return { feed: { byAw, byMid, rows, newest, newestFile: 0 }, merchant, sites: sites || [] };
}

const DAY = 864e5;
const dateMs = s => { const t = Date.parse(String(s || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(s || '')) ? '' : 'Z')); return Number.isFinite(t) ? t : NaN; };

// What one feed WOULD change on one site: the planner's decision (no write budget in a rehearsal: everything counted),
// plus the products the feed confirms whose site date would be written (older than SITE_DATE_DAYS, not already changed).
export function planSite({ rows, feed, indexRows, now = new Date() }) {
  const costs = writeCosts(indexRows || []);
  const p = planRefresh({ rows, feed, costs, maxWrites: Number.MAX_SAFE_INTEGER, now });
  const changed = new Set(p.changes.map(c => c.id));
  const hidden = new Set(p.hides);
  let dateBumps = 0;
  if (!p.stale) {
    const limit = now.getTime() - SITE_DATE_DAYS * DAY;
    for (const r of rows) {
      if (Number(r.is_active) !== 1 || changed.has(Number(r.id)) || hidden.has(Number(r.id))) continue;
      const t = dateMs(r.site_date);
      if (!(t >= limit) && isConfirmed(r, feed)) dateBumps++;
    }
  }
  const dateWrites = dateBumps * (costs.price || 1);
  return {
    active: p.active, matched: p.matched, same: p.same, price: p.counts.price, image: p.counts.image_url, toOut: p.counts.toOut, toIn: p.counts.toIn,
    hides: p.hides.length, gone: p.gone, safe: p.safe, stale: p.stale, staleDays: p.staleDays, bigPrice: p.bigPrice.length,
    currencySkip: p.currencySkip.length, dateBumps, writes: p.writes + dateWrites
  };
}
function isConfirmed(r, feed) {
  const id = String(r.awin_product_id || '');
  if (feed.byAw.has(id)) return true;
  const c = id.indexOf(':');
  if (c > 0 && feed.byMid.has(id.slice(c + 1))) return true;
  const mid = String(r.merchant_product_id || '');
  return Boolean(mid && feed.byMid.has(mid));
}

// L168: a feed that brings far fewer products than the same feed did last time is more likely a broken download.
export function feedHeld(rowsNow, rowsBefore) {
  return rowsBefore > 0 && rowsNow < rowsBefore * MIN_FEED_SHARE;
}

export { inStockText };

// ---------------------------------------------------------------- phase 2: WRITE (owner 7 Dec 2026, lessons L283) -----
export const MODES = ['rehearsal', 'write'];
// The night's write budget (estimated D1 row writes of the 13 sites, writeCosts): default 1,000,000, kept between these.
export const WRITE_BUDGET = { def: 1000000, min: 10000, max: 5000000 };
// The night's hide limit (rows hidden on the 13 sites in one night, FEED_HIDE_LIMIT; 0 = hide nothing): above it the
// hides wait for the next night, while prices, stock and dates go on being written.
export const HIDE_LIMIT = { def: 20000, min: 0, max: 200000 };
export const STATEMENTS_PER_BATCH = 50;
export const MAX_BINDS = 92;
// Writing a feed may go on after FEED_MAX_SECONDS (a feed is never left half-planned for nothing), at most this long
// after the start of the run, well inside the 15 minutes of a cron run; the rest is written by the next run.
export const WRITE_HARD_SECONDS = 780;
export const HIDDEN_KEEP_DAYS = 90;
// The columns each layout writes, exactly as the bol.com refresh (src/bol-refresh.js LAYOUTS): the older layout has
// stock_status text and updated_at (its "price checked" date); the new layout has in_stock 1/0, last_seen_at (the
// "price checked" date) and updated_at, which goes with a price change.
export const WRITE_LAYOUTS = {
  legacy: { date: 'updated_at', priceExtra: '', stock: text => ['stock_status', String(text)] },
  native: { date: 'last_seen_at', priceExtra: 'updated_at', stock: text => ['in_stock', inStockText(text) ? 1 : 0] }
};

const chunks = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
const short = e => String(e && e.message || e).slice(0, 120);

// The write costs of one site (writeCosts, L59, L193), with the new layout's own column names (in_stock, last_seen_at)
// counted like the older ones, and the cost of a date-only write.
export function siteCosts(indexRows, layout) {
  const rows = (indexRows || []).map(r => ({ name: r.name, sql: r.sql && layout === 'native'
    ? String(r.sql).replace(/\blast_seen_at\b/gi, 'updated_at').replace(/\bin_stock\b/gi, 'stock_status') : r.sql }));
  const sqls = rows.map(r => String(r.sql || '')).filter(Boolean);
  const isTrigger = s => /^\s*CREATE\s+TRIGGER\b/i.test(s);
  const holdsDate = s => /\bupdated_at\b/i.test(s.replace(/^[^(]*\(/, ''));
  const fires = sqls.filter(isTrigger).map(s => /\bAFTER\s+UPDATE\b(?:\s+OF\s+([\s\S]*?))?\s+ON\s+["'`]?products\b/i.exec(s)).filter(Boolean)
    .filter(m => !m[1] || /\bupdated_at\b/i.test(m[1])).length;
  return { ...writeCosts(rows), date: 1 + sqls.filter(s => !isTrigger(s) && holdsDate(s)).length + 2 * fires };
}

// What one feed WILL write on one site (pure): the planner's decision within the budget left (maxWrites), never a
// picture, then the "price checked" dates. hides false: nothing is hidden (a shop with several feeds). maxHides: the
// night's hide limit left (the rest waits, hidesWaiting). keep: row ids the owner showed again (unhide step): never
// hidden again. budgetOut: the budget did not cover all of it (the night stops; the next night goes on, only the
// differences are left by then).
// A price-only change of at most DRIFT_SHARE on a row whose date is newer than SITE_DATE_DAYS (L308): it waits.
export function isDrift(change, row, now = new Date()) {
  const keys = Object.keys((change && change.set) || {});
  if (keys.length !== 1 || keys[0] !== 'price' || !row) return false;
  const before = Number(change.old && change.old.price), after = Number(change.set.price);
  if (!(before > 0) || !(after > 0) || Math.abs(after - before) > before * DRIFT_SHARE + 1e-9) return false;
  return dateMs(row.site_date) >= now.getTime() - SITE_DATE_DAYS * DAY;
}

// L405 (31 Dec 2026, PCHUB.UK): when most price changes of a shop are the old price divided by exactly 1.20, the feed left the
// 20% VAT out; it is no reduction. 11,124 of 12,235 price changes of one night were so. Returns how many (0: no such feed).
export const VAT_MIN = 100;
export function vatDrop(changes) {
  let moved = 0, same = 0;
  for (const c of changes || []) {
    const before = Number(c.old && c.old.price), after = Number(c.set && c.set.price);
    if (!(before > 0) || !(after > 0) || before === after) continue;
    moved++;
    if (Math.abs(before - after * 1.2) <= 0.0061 + after * 0.0005) same++;
  }
  return same >= VAT_MIN && same >= moved / 2 ? same : 0;
}

export function planWrite({ rows, feed, indexRows, layout, now = new Date(), maxWrites, hides = true, maxHides = Infinity, keep = null }) {
  const costs = siteCosts(indexRows, layout);
  const budget = Math.max(0, Number(maxWrites) || 0);
  // The planner's decisions without a budget; the budget is spent here, after the drift (L308) is set aside: changes
  // first (cheap, and they fix prices), then hides, in the planner's order, as planRefresh does.
  const p = planRefresh({ rows, feed, costs, maxWrites: Number.MAX_SAFE_INTEGER, now });
  const vat = vatDrop(p.changes);
  // L405: nothing of such a feed is written, not even the date: its prices are not what the visitor pays.
  if (vat) {
    return { active: p.active, matched: p.matched, stale: p.stale, safe: p.safe, gone: p.gone, bigPrice: p.bigPrice.length, currencySkip: p.currencySkip.length,
      changes: [], hideIds: [], dateIds: [], noDate: new Set(), costs, writes: 0, budgetOut: false, drift: 0,
      left: { changes: 0, hides: 0, dates: 0 }, hidesHeld: 0, hidesWaiting: 0, kept: 0, vat };
  }
  const byId = new Map((rows || []).map(r => [Number(r.id), r]));
  // Never a picture (owner 7 Dec 2026): the feed's pictures are emptied before planning; this is the second lock.
  const wanted = [];
  let drift = 0;
  for (const c of p.changes) {
    const set = { ...c.set };
    delete set.image_url;
    if (!Object.keys(set).length) continue;
    const change = { ...c, set };
    if (isDrift(change, byId.get(Number(c.id)), now)) { drift++; continue; }
    wanted.push(change);
  }
  let used = 0;
  const changes = [];
  for (const c of wanted) { if (used + c.writes > budget) break; changes.push(c); used += c.writes; }
  const budgetHides = [];
  for (const id of p.hides) { if (used + costs.is_active > budget) break; budgetHides.push(id); used += costs.is_active; }
  const left = { changes: wanted.length - changes.length, hides: p.hides.length - budgetHides.length };
  let hideIds = hides ? budgetHides.slice() : [];
  let kept = 0, hidesWaiting = 0;
  if (keep && keep.size) { const all = hideIds.length; hideIds = hideIds.filter(id => !keep.has(Number(id))); kept = all - hideIds.length; }
  const cap = Math.max(0, Math.floor(Number(maxHides)));
  if (hideIds.length > cap) { hidesWaiting = hideIds.length - cap; hideIds = hideIds.slice(0, cap); }
  let writes = changes.reduce((a, c) => a + c.writes, 0) + hideIds.length * costs.is_active;
  // The date only where the feed confirmed the price: not with a jump over 3 times, another currency or no price.
  const noDate = new Set([...p.bigPrice.map(b => Number(b.id)), ...p.currencySkip.map(c => Number(c.id))]);
  for (const r of rows) {
    if (Number(r.is_active) !== 1) continue;
    const f = matchRow(r, feed);
    if (f && !(Number.isFinite(f.price) && f.price > 0)) noDate.add(Number(r.id));
  }
  // Hides the write budget did not reach count as a budget stop only when the hide limit did not hold them anyway.
  const cut = left.changes > 0 || (hides && left.hides > 0 && hidesWaiting === 0);
  const dateIds = [];
  let dateCut = 0;
  if (!p.stale && !cut) {
    const changed = new Set(changes.map(c => c.id));
    const hidden = new Set(hideIds);
    const limit = now.getTime() - SITE_DATE_DAYS * DAY;
    for (const r of rows) {
      const id = Number(r.id);
      if (Number(r.is_active) !== 1 || changed.has(id) || hidden.has(id) || noDate.has(id)) continue;
      if (dateMs(r.site_date) >= limit || !isConfirmed(r, feed)) continue;
      if (writes + costs.date > budget) { dateCut++; continue; }
      dateIds.push(id);
      writes += costs.date;
    }
  }
  return {
    active: p.active, matched: p.matched, stale: p.stale, safe: p.safe, gone: p.gone, bigPrice: p.bigPrice.length, currencySkip: p.currencySkip.length,
    changes, hideIds, dateIds, noDate, costs, writes, budgetOut: cut || dateCut > 0, drift,
    left: { changes: left.changes, hides: hides && hidesWaiting === 0 ? left.hides : 0, dates: dateCut }, hidesHeld: hides ? 0 : p.hides.length,
    hidesWaiting, kept, vat: 0
  };
}

// The UPDATE statements of a plan, for one site: { sql, binds, kind, rows, cost, price, toOut, toIn, ids }. Every one
// names only the columns that change and says WHERE id ... AND retailer IN (<names>) AND is_active = 1; at most
// MAX_BINDS values each. Never image_url, currency, an INSERT or a DELETE.
export function writeStatements({ layout, names, plan, at }) {
  const L = WRITE_LAYOUTS[layout];
  if (!L) throw new Error('unknown layout ' + layout);
  const list = Array.from(new Set((names || []).map(String))).filter(Boolean);
  if (!list.length || list.length > 40) throw new Error(`refused: ${list.length} retailer names`);
  const inNames = `retailer IN (${list.map(() => '?').join(', ')})`;
  const out = [];
  for (const c of plan.changes) {
    const sets = [], binds = [];
    let price = 0, toOut = 0, toIn = 0;
    if ('price' in c.set) {
      sets.push('price = ?'); binds.push(Number(c.set.price)); price = 1;
      if (L.priceExtra) { sets.push(`${L.priceExtra} = ?`); binds.push(at); }
    }
    if ('stock_status' in c.set) {
      const [col, v] = L.stock(c.set.stock_status);
      sets.push(`${col} = ?`); binds.push(v);
      if (inStockText(c.set.stock_status)) toIn = 1; else toOut = 1;
    }
    if (!sets.length) continue;
    if (!plan.noDate.has(Number(c.id))) { sets.push(`${L.date} = ?`); binds.push(at); }
    out.push({ kind: 'change', sql: `UPDATE products SET ${sets.join(', ')} WHERE id = ? AND ${inNames} AND is_active = 1`,
      binds: [...binds, Number(c.id), ...list], rows: 1, cost: c.writes, price, toOut, toIn });
  }
  // L404 (31 Dec 2026, D1 query insights): with "id IN (...) AND retailer IN (...) AND is_active = 1" SQLite took the index on
  // is_active and read the whole catalogue (HGW: 1,090,174 rows for 50 ids). The "+" keeps both guards but not their indexes:
  // the rows are found by id alone (100 rows).
  const per = MAX_BINDS - 1 - list.length;
  const marks = n => Array.from({ length: n }, () => '?').join(', ');
  for (const part of chunks(plan.dateIds, per)) {
    out.push({ kind: 'date', sql: `UPDATE products SET ${L.date} = ? WHERE id IN (${marks(part.length)}) AND +${inNames} AND +is_active = 1`,
      binds: [at, ...part, ...list], rows: part.length, cost: part.length * plan.costs.date });
  }
  for (const part of chunks(plan.hideIds, per)) {
    out.push({ kind: 'hide', sql: `UPDATE products SET is_active = 0, ${L.date} = ? WHERE id IN (${marks(part.length)}) AND +${inNames} AND +is_active = 1`,
      binds: [at, ...part, ...list], rows: part.length, cost: part.length * plan.costs.is_active, ids: part });
  }
  return out;
}

// Runs the statements on one site, STATEMENTS_PER_BATCH at a time. A busy D1: 2 s, the batch once more; a second
// failure (or any other error) stops the writing on this site. deadline: no new batch after it. applied counts only
// what D1 accepted.
export async function runWrites(db, statements, { sleep, deadline = 0, now = () => new Date() } = {}) {
  const applied = { statements: 0, price: 0, toOut: 0, toIn: 0, dates: 0, hides: 0, writes: 0 };
  const hidden = new Set();
  let error = '', timeUp = false;
  for (const part of chunks(statements, STATEMENTS_PER_BATCH)) {
    if (deadline && now().getTime() >= deadline) { timeUp = true; break; }
    const prepared = part.map(s => db.prepare(s.sql).bind(...s.binds));
    try { await busyRetry(() => db.batch(prepared), sleep); } catch (e) { error = (isBusy(e) ? 'D1 busy twice: ' : '') + short(e); break; }
    for (const s of part) {
      applied.statements++;
      applied.writes += s.cost;
      if (s.kind === 'change') { applied.price += s.price; applied.toOut += s.toOut; applied.toIn += s.toIn; }
      else if (s.kind === 'date') applied.dates += s.rows;
      else if (s.kind === 'hide') { applied.hides += s.rows; for (const id of s.ids) hidden.add(id); }
    }
  }
  return { applied, hidden, error, timeUp };
}

// The record of the rows a site is about to hide (gear-world-awin feed_refresh_hidden), written BEFORE they are hidden:
// ?1 site, ?2 cycle, ?3 feed, ?4 time, then (product id, retailer name, the site date before) x 29 = 91 values.
export function hiddenStatements(sales, { site, cycleAt, fid, rows, at }) {
  return chunks(rows, 29).map(part => sales.prepare(`INSERT INTO feed_refresh_hidden (site, product_id, cycle_at, feed_id, retailer, hidden_at, old_date) VALUES
    ${part.map((_, i) => `(?1, ?${5 + 3 * i}, ?2, ?3, ?${6 + 3 * i}, ?4, ?${7 + 3 * i})`).join(', ')}
    ON CONFLICT (site, product_id) DO UPDATE SET cycle_at = excluded.cycle_at, feed_id = excluded.feed_id, retailer = excluded.retailer,
    hidden_at = excluded.hidden_at, old_date = excluded.old_date, shown_at = NULL`).bind(site, cycleAt, fid, at, ...part.flatMap(r => [Number(r.id), String(r.retailer || ''), r.site_date ?? null])));
}

// L283: the feeds of a cycle that belong to a shop with more than one feed (the same Awin programme, or the same shop
// name): such a shop hides nothing (a product missing from one feed may be in another).
// L292: with one feed per shop and site in a cycle (L283) the first feed of a shop decides what is refreshed. On 10 Dec
// 2026 the first of AliExpress UK's 15 feeds (115671) found 138 of its 215,286 rows on the sites, feed 115677 found
// 193,540; the first of AliExpress PL's 21 found 0 (the best 10,338), of Coolblue BE's 16 found 27 (the best 6,345). So
// the feeds of each shop take the queue places the shop already has, best first: the most rows found in one cycle of
// the kept report (feed_refresh_plan, 7 cycles); a feed never measured goes after the measured ones, in list order.
export async function bestFeeds(sales) {
  const best = new Map();
  try {
    const r = await sales.prepare('SELECT feed_id, MAX(m) AS best FROM (SELECT cycle_at, feed_id, SUM(matched) AS m FROM feed_refresh_plan GROUP BY cycle_at, feed_id) GROUP BY feed_id').all();
    for (const x of r.results || []) best.set(Number(x.feed_id), Number(x.best) || 0);
  } catch { /* no report yet: list order */ }
  return best;
}
export function bestFirst(queue, best) {
  const groups = new Map();
  (queue || []).forEach((j, i) => { const k = keyOf(j.name) || `#${j.adv}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
  const out = (queue || []).slice();
  for (const places of groups.values()) {
    if (places.length < 2) continue;
    const jobs = places.map((i, n) => ({ j: queue[i], n, b: best && best.has(Number(queue[i].fid)) ? best.get(Number(queue[i].fid)) : -1 }));
    jobs.sort((x, y) => (y.b - x.b) || (x.n - y.n));
    places.forEach((at, n) => { out[at] = jobs[n].j; });
  }
  return out;
}

export function multiFeeds(queue) {
  const byAdv = new Map(), byName = new Map();
  for (const j of queue || []) {
    byAdv.set(j.adv, (byAdv.get(j.adv) || 0) + 1);
    const k = keyOf(j.name);
    if (k) byName.set(k, (byName.get(k) || 0) + 1);
  }
  return new Set((queue || []).filter(j => byAdv.get(j.adv) > 1 || (keyOf(j.name) && byName.get(keyOf(j.name)) > 1)).map(j => j.fid));
}
// L283: the claim of one shop name on one site in a cycle (the first feed that reaches it; later feeds skip it).
// L345: on the new layout the claim is the name AND the advertiser (two advertisers may share a name on one site).
export const claimKey = (site, name, adv = 0) => (Number(adv) > 0 ? `${site}|${name}#${Number(adv)}` : `${site}|${name}`);

// ---------------------------------------------------------------- the nightly run (cron every hour at :37) ----------
export const DEFAULTS = { cycleHour: 1, nightHours: 6, maxSeconds: 480, keepCycles: 7, keepRuns: 1000 };
// The message of a run's row while it reads (L292). Left like this, the run was stopped before its end.
export const RUNNING_NOTE = 'Started, not finished: if the run is over, Cloudflare stopped it (memory or time limit).';
export const stamp = d => d.toISOString().replace('T', ' ').slice(0, 19);
export function settingsOf(env) {
  const int = (v, d, lo, hi) => { const n = Number.parseInt(String(v ?? ''), 10); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  // The write budget is kept inside its range (a value too small or too large becomes the nearest limit, not more).
  const b = Number.parseInt(String(env.FEED_WRITE_BUDGET ?? '').replace(/[\s,._]/g, ''), 10);
  const writeBudget = Number.isFinite(b) ? Math.min(WRITE_BUDGET.max, Math.max(WRITE_BUDGET.min, b)) : WRITE_BUDGET.def;
  const h = Number.parseInt(String(env.FEED_HIDE_LIMIT ?? '').replace(/[\s,._]/g, ''), 10);
  const hideLimit = Number.isFinite(h) ? Math.min(HIDE_LIMIT.max, Math.max(HIDE_LIMIT.min, h)) : HIDE_LIMIT.def;
  return { mode: String(env.REFRESH_MODE || 'rehearsal').trim(), cycleHour: int(env.FEED_CYCLE_HOUR, DEFAULTS.cycleHour, 0, 23),
    nightHours: int(env.FEED_NIGHT_HOURS, DEFAULTS.nightHours, 1, 24), maxSeconds: int(env.FEED_MAX_SECONDS, DEFAULTS.maxSeconds, 30, 840), writeBudget, hideLimit };
}
// The night window (UTC): from FEED_CYCLE_HOUR for FEED_NIGHT_HOURS hours (01:00–07:00 by default, runs 01:37–06:37).
// Outside it nothing is read, neither Awin nor a site database: the sites' D1 databases are busiest in the day and
// evening (TGW was "overloaded" for ~5 s at 18:12 on 2 Dec 2026), so the rehearsal never adds to that.
export function inNightWindow(d, set) { return ((d.getUTCHours() - set.cycleHour + 24) % 24) < set.nightHours; }
// The start of the night that d belongs to: the last FEED_CYCLE_HOUR:00 UTC at or before d (works across midnight).
export function nightStart(d, set) {
  const s = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), set.cycleHour, 0, 0));
  if (s > d) s.setUTCDate(s.getUTCDate() - 1);
  return s;
}
const hh = h => String(h % 24).padStart(2, '0') + ':00';
async function getMeta(db, key) { const r = await db.prepare('SELECT value FROM feed_refresh_meta WHERE key = ?').bind(key).first(); return r ? r.value : null; }
async function setMeta(db, key, value, at) {
  await db.prepare('INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(key, value, at).run();
}
// A feed belongs in the cycle when its programme's name is a shop on some site (same key, or one name contains the other
// and the shorter is at least 4 letters: "Joybuy" and "Joybuy UK"). The feed's own merchant_name decides the rows later.
export function feedWanted(advertiserName, siteKeys) {
  const k = keyOf(advertiserName);
  if (!k) return false;
  if (siteKeys.has(k)) return true;
  for (const s of siteKeys) { const short = s.length < k.length ? s : k; if (short.length >= 4 && (k.includes(s) || s.includes(k))) return true; }
  return false;
}
// The bytes of a gzip feed as a stream of text-less chunks for readCsvRecords (the platform's gzip, no library).
function gunzip(body) { return body.pipeThrough(new DecompressionStream('gzip')); }

// The plan row of one feed on one site. Rehearsal: what WOULD change (applied 0, the column's default, the same statement
// as phase 1). Write mode (applied 1): what was WRITTEN, pictures always 0; a feed written in two runs of one cycle (the
// time limit) adds up.
const PLAN_SUMMED = ['price', 'to_out', 'to_in', 'hides', 'date_bumps', 'writes'];
const PLAN_KEPT = ['merchant', 'active', 'matched', 'image', 'big_price', 'stale', 'safe'];
function planRowStatement(sales, { cycleAt, site, fid, merchant, v, applied }) {
  const binds = [cycleAt, site, fid, merchant, v.active, v.matched, v.price, v.image, v.toOut, v.toIn, v.hides, v.bigPrice, v.dateBumps, v.writes, v.stale ? 1 : 0, v.safe ? 1 : 0];
  if (!applied) {
    return sales.prepare(`INSERT INTO feed_refresh_plan (cycle_at, site, network, feed_id, merchant, active, matched, price, image, to_out, to_in, hides, big_price, date_bumps, writes, stale, safe)
      VALUES (?, ?, 'awin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (cycle_at, site, network, feed_id) DO UPDATE SET merchant = excluded.merchant, active = excluded.active,
      matched = excluded.matched, price = excluded.price, image = excluded.image, to_out = excluded.to_out, to_in = excluded.to_in, hides = excluded.hides,
      big_price = excluded.big_price, date_bumps = excluded.date_bumps, writes = excluded.writes, stale = excluded.stale, safe = excluded.safe`).bind(...binds);
  }
  const upd = [...PLAN_KEPT.map(c => `${c} = excluded.${c}`),
    ...PLAN_SUMMED.map(c => `${c} = CASE WHEN feed_refresh_plan.applied = 1 THEN feed_refresh_plan.${c} + excluded.${c} ELSE excluded.${c} END`)].join(', ');
  return sales.prepare(`INSERT INTO feed_refresh_plan (cycle_at, site, network, feed_id, merchant, active, matched, price, image, to_out, to_in, hides, big_price, date_bumps, writes, stale, safe, applied)
    VALUES (?, ?, 'awin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT (cycle_at, site, network, feed_id) DO UPDATE SET ${upd}, applied = 1`).bind(...binds);
}

export async function refreshRun(env, { fetchFn = fetch, now = () => new Date(), sites = FEED_SITES, sleepFn } = {}) {
  const sales = env.SALES_DB;
  const t0 = now();
  const set = settingsOf(env);
  const sleep = sleepFn || waitMs;
  const key = String(env.AWIN_FEED_KEY || '');
  const known = MODES.includes(set.mode);
  const writing = set.mode === 'write';
  // The real mode of the run (L283); an unknown value is recorded as it was given (letters only), and held below.
  const modeName = (known ? set.mode : set.mode.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20)) || 'unknown';
  const run = { state: 'ok', ok: 1, mode: modeName, feedsDone: 0, feedsLeft: 0, cycleAt: null, message: '', writes: 0 };
  // L292: a run that reads is recorded when it starts ('running', ok 0) and its row is completed at the end; a row left
  // 'running' is a run Cloudflare stopped (memory or time), with the feed it was reading. Before, such a run left no row.
  let runId = null;
  const finish = async () => {
    const secs = Math.round((now() - t0) / 1000);
    const msg = maskKey(run.message, key).slice(0, 500);
    if (runId) {
      await sales.prepare('UPDATE feed_refresh_runs SET ok = ?, state = ?, mode = ?, feeds_done = ?, feeds_left = ?, seconds = ?, cycle_at = ?, message = ? WHERE id = ?')
        .bind(run.ok, run.state, run.mode, run.feedsDone, run.feedsLeft, secs, run.cycleAt, msg, runId).run();
    } else {
      await sales.prepare('INSERT INTO feed_refresh_runs (ran_at, ok, state, mode, feeds_done, feeds_left, seconds, cycle_at, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(stamp(t0), run.ok, run.state, run.mode, run.feedsDone, run.feedsLeft, secs, run.cycleAt, msg).run();
    }
    await sales.prepare('DELETE FROM feed_refresh_runs WHERE id <= (SELECT MAX(id) FROM feed_refresh_runs) - ?').bind(DEFAULTS.keepRuns).run();
    return run;
  };
  // The code version this Worker runs (deploy --var GW_COMMIT:<commit>), for the setup tool's live-version guard (L156),
  // and its mode, for the setup tool's check. Written at every run, before anything else, also with the switch off.
  const commit = String(env.GW_COMMIT || '');
  if (/^[0-9a-f]{40}$/.test(commit)) { try { await setMeta(sales, 'commit', commit, stamp(t0)); } catch { /* the run goes on */ } }
  try { await setMeta(sales, 'mode', modeName, stamp(t0)); } catch { /* the run goes on */ }
  // Only 'rehearsal' and 'write' exist: anything else is held, so a wrong setting can never write to a site.
  if (!known) { run.state = 'held'; run.ok = 2; run.message = 'mode ' + modeName + ' does not exist (rehearsal or write): nothing read or written'; return finish(); }
  if ((await getMeta(sales, 'enabled')) === '0') { run.state = 'held'; run.ok = 2; run.message = 'switched off'; return finish(); }
  if (!key) { run.state = 'error'; run.ok = 0; run.message = 'no AWIN_FEED_KEY secret'; return finish(); }
  if (!inNightWindow(t0, set)) {
    run.state = 'held'; run.ok = 2;
    run.message = `outside the night window (${hh(set.cycleHour)}-${hh(set.cycleHour + set.nightHours)} UTC): nothing read`;
    return finish();
  }
  try {
    const r = await sales.prepare("INSERT INTO feed_refresh_runs (ran_at, ok, state, mode, feeds_done, feeds_left, seconds, cycle_at, message) VALUES (?, 0, 'running', ?, 0, 0, 0, NULL, ?) RETURNING id")
      .bind(stamp(t0), run.mode, RUNNING_NOTE).first();
    runId = r && Number(r.id) > 0 ? Number(r.id) : null;
  } catch { runId = null; }
  // The feed this run is reading, in its row (one small write per feed): what a stopped run was doing.
  const progress = async job => {
    if (!runId) return;
    try {
      await sales.prepare('UPDATE feed_refresh_runs SET feeds_done = ?, seconds = ?, cycle_at = ?, message = ? WHERE id = ?')
        .bind(run.feedsDone, Math.round((now() - t0) / 1000), run.cycleAt, `${RUNNING_NOTE} Reading feed ${job.fid} (${String(job.name || '').slice(0, 60)}).`, runId).run();
    } catch { /* the run goes on */ }
  };
  let cycle = null;
  const saveBudget = async () => {
    try {
      await setMeta(sales, 'budget', JSON.stringify({ cycle_at: cycle.at, used: cycle.used, total: cycle.budget, out: Boolean(cycle.out),
        hidden: cycle.hidden, hide_limit: cycle.hideLimit, hides_out: Boolean(cycle.hidesOut) }), stamp(now()));
    } catch { /* shown next run */ }
  };
  try {
    // Write mode needs its own record of hidden rows and the applied column (migration 0002): without them nothing is
    // written at all.
    if (writing) {
      try {
        await sales.prepare('SELECT applied FROM feed_refresh_plan LIMIT 1').all();
        await sales.prepare('SELECT site, product_id, shown_at FROM feed_refresh_hidden LIMIT 1').all();
      } catch (e) {
        run.state = 'error'; run.ok = 0; run.message = 'write mode needs migration 0002 (feed_refresh_hidden with shown_at, feed_refresh_plan.applied): nothing read or written';
        return finish();
      }
    }
    try { cycle = JSON.parse((await getMeta(sales, 'cycle')) || 'null'); } catch { cycle = null; }
    // A new cycle once a night, at the first run of the night window: the feed list and the shop names of each site.
    // A cycle the last night did not finish is replaced, with its unread feeds first (below).
    if (!cycle || String(cycle.at || '') < stamp(nightStart(t0, set))) {
      const listRes = await fetchFn(awinListUrl(key));
      if (!listRes.ok) throw new Error('Awin feed list HTTP ' + listRes.status);
      const feeds = await parseAwinFeedList(listRes.body);
      const retailers = {};
      const advNames = {};
      const keys = new Set();
      const advs = new Set();
      for (const s of sites) {
        const db = env[s.binding];
        if (!db) continue;
        retailers[s.code] = await busyRetry(() => siteRetailers(db), sleep);
        for (const r of retailers[s.code]) keys.add(keyOf(r));
        // L345: the advertisers of the new layout, so a feed whose name matches no shop name still comes in by its id.
        if (s.layout === 'native') {
          advNames[s.code] = await busyRetry(() => siteAdvertisers(db), sleep);
          for (const a of Object.keys(advNames[s.code])) advs.add(Number(a));
        }
      }
      const queue = feeds.filter(f => feedWanted(f.advertiserName, keys) || advs.has(Number(f.advertiserId))).map(f => ({ fid: f.fid, adv: f.advertiserId, name: f.advertiserName }));
      // The feeds the last cycle did not reach go first, so a night that cannot read every feed (or whose write budget
      // ran out) never leaves the same ones out again (the queue would otherwise always start from the top of the list).
      const left = new Set(cycle && Array.isArray(cycle.queue) ? cycle.queue.slice(Number(cycle.pos) || 0).map(j => j.fid) : []);
      const carried = queue.filter(j => left.has(j.fid));
      // L292: and the feeds of one shop best first (the one that found the most of its rows in the kept cycles).
      const ordered = bestFirst(carried.concat(queue.filter(j => !left.has(j.fid))), await bestFeeds(sales));
      cycle = { at: stamp(t0), queue: ordered, pos: 0, retailers, advNames, listed: feeds.length, carried: carried.length, used: 0, budget: set.writeBudget,
        hidden: 0, hideLimit: set.hideLimit, claims: {} };
      run.message = `new cycle: ${ordered.length} feeds of ${feeds.length} listed` + (carried.length ? `, ${carried.length} first (not reached last cycle)` : '');
      await setMeta(sales, 'cycle', JSON.stringify(cycle), stamp(t0));
      // Keep the newest cycles of the report only, and the hidden-rows record of the last HIDDEN_KEEP_DAYS.
      await sales.prepare('DELETE FROM feed_refresh_plan WHERE cycle_at NOT IN (SELECT DISTINCT cycle_at FROM feed_refresh_plan ORDER BY cycle_at DESC LIMIT ?)').bind(DEFAULTS.keepCycles - 1).run();
      if (writing) { try { await sales.prepare('DELETE FROM feed_refresh_hidden WHERE hidden_at < ?').bind(stamp(new Date(t0.getTime() - HIDDEN_KEEP_DAYS * DAY))).run(); } catch { /* next night */ } }
    }
    if (!cycle || cycle.pos >= cycle.queue.length) {
      run.state = 'held'; run.ok = 2; run.cycleAt = cycle ? cycle.at : null; run.message = cycle ? 'cycle done' : 'no cycle yet';
      return finish();
    }
    run.cycleAt = cycle.at;
    if (!cycle.claims || typeof cycle.claims !== 'object') cycle.claims = {};
    cycle.used = Number(cycle.used) || 0;
    cycle.hidden = Number(cycle.hidden) || 0;
    const keep = new Map(); // write mode: site -> ids the owner showed again (unhide step); the Worker never hides them again
    if (writing) {
      // The budget and the hide limit of the night are the ones set now (a redeploy may change them); used is the night's.
      cycle.budget = set.writeBudget;
      cycle.hideLimit = set.hideLimit;
      if (cycle.out || cycle.used >= cycle.budget) {
        cycle.out = true;
        await saveBudget();
        run.state = 'held'; run.ok = 2; run.feedsLeft = cycle.queue.length - cycle.pos;
        run.message = `write budget of the night used (${cycle.used} of ${cycle.budget} row writes): the ${run.feedsLeft} feeds left go first next night`;
        return finish();
      }
      for (const r of (await sales.prepare('SELECT site, product_id FROM feed_refresh_hidden WHERE shown_at IS NOT NULL').all()).results || []) {
        if (!keep.has(r.site)) keep.set(r.site, new Set());
        keep.get(r.site).add(Number(r.product_id));
      }
    }
    const multi = multiFeeds(cycle.queue);
    const costsBySite = {};
    const stopped = new Map(); // write mode: site -> why it is left alone for the rest of this run
    const deadline = t0.getTime() + Math.min(set.maxSeconds + 240, WRITE_HARD_SECONDS) * 1000;
    let stopAll = false;
    while (cycle.pos < cycle.queue.length && (now() - t0) / 1000 < set.maxSeconds && !stopAll) {
      if (writing && cycle.used >= cycle.budget) { cycle.out = true; break; }
      const job = cycle.queue[cycle.pos];
      await progress(job);
      const f0 = now();
      let state = 'ok', rowsNow = 0, merchant = '', advance = true;
      const msgs = [];
      try {
        const res = await fetchFn(awinFeedUrl(key, job.fid));
        if (!res.ok || !res.body) throw new Error('feed HTTP ' + res.status);
        const before = await sales.prepare("SELECT rows_last FROM feed_refresh_feeds WHERE network = 'awin' AND feed_id = ?").bind(job.fid).first();
        const dups = [], siteErrors = [];
        // L292: before the feed only the ids of every site go into the wanted keys; the rows come one site at a time below.
        const read = await readFeedFor(gunzip(res.body), async m => {
          const out = [];
          const want = { aw: new Set(), mid: new Set() };
          for (const s of sites) {
            const db = env[s.binding];
            const all = feedNames(s, cycle, job, m);
            if (!db || !all.length) continue;
            // L283: one feed per shop name and site in a cycle, the first one that reaches it (L345: name and advertiser
            // on the new layout).
            const adv = s.layout === 'native' ? Number(job.adv) : 0;
            const ck = nm => claimKey(s.code, nm, adv);
            const names = all.filter(nm => { const o = cycle.claims[ck(nm)]; return o === undefined || o === job.fid; });
            if (names.length < all.length) dups.push(`${s.code} by feed ${Array.from(new Set(all.filter(nm => !names.includes(nm)).map(nm => cycle.claims[ck(nm)]))).join(', ')}`);
            if (!names.length) continue;
            if (stopped.has(s.code)) { siteErrors.push(`${s.code}: not written (${stopped.get(s.code)})`); continue; }
            for (const nm of names) cycle.claims[ck(nm)] = job.fid;
            try {
              const got = await loadIds(db, names, want, { sleep, layout: s.layout, adv });
              if (got.tooMany) { siteErrors.push(`${s.code}: left out, more than ${MAX_SITE_ROWS} active rows of the shop (L292)`); continue; }
              out.push({ code: s.code, layout: s.layout, db, names, adv, ids: got.ids, rows: null });
            } catch (e) {
              siteErrors.push(`${s.code}: rows not read (${short(e)})`);
              if (writing) stopped.set(s.code, 'D1 busy or failed earlier in this run');
            }
          }
          return { sites: out, want };
        });
        // L292: the full rows of ONE site, read after the feed and let go after that site (planOne/finally).
        // L345: a feed that found none of a site's rows of its shop lets go of the claim, so another feed of the same
        // advertiser (another country's feed, e.g. Gigasport AT/DE or 123pneus BE) can still refresh them this cycle.
        const release = s => { for (const nm of s.names) { const k = claimKey(s.code, nm, s.adv); if (cycle.claims[k] === job.fid) delete cycle.claims[k]; } };
        const rowsOf = async s => {
          s.rows = await loadRows(s.db, s.layout, s.names, { sleep, only: s.ids, adv: s.adv });
          s.ids = null;
          return s.rows;
        };
        rowsNow = read.feed.rows;
        merchant = read.merchant;
        msgs.push(...siteErrors);
        const dupNote = dups.length ? `already done in this cycle: ${dups.join('; ')}` : '';
        if (!read.sites.length) {
          state = siteErrors.length ? 'error' : (dups.length ? 'duplicate' : 'no-sites');
          if (dupNote) msgs.push(dupNote);
        } else if (feedHeld(rowsNow, before ? Number(before.rows_last) : 0)) {
          state = 'held';
          msgs.unshift(`feed brought ${rowsNow} products, last time ${before.rows_last}`);
        } else if (!writing) {
          // REHEARSAL: what WOULD change, only into the report.
          const stmts = [];
          let stale = false;
          let failed = siteErrors.length > 0;
          for (const s of read.sites) {
            try {
              if (!costsBySite[s.code]) costsBySite[s.code] = await busyRetry(() => indexRowsOf(s.db), sleep);
              const p = planSite({ rows: await rowsOf(s), feed: read.feed, indexRows: costsBySite[s.code], now: t0 });
              if (p.active > 0 && p.matched === 0) release(s);
              if (p.stale) stale = true;
              stmts.push(planRowStatement(sales, { cycleAt: cycle.at, site: s.code, fid: job.fid, merchant, v: p, applied: false }));
            } catch (e) {
              msgs.push(`${s.code}: rows not read (${short(e)})`); failed = true;
            } finally {
              s.rows = null; s.ids = null;
            }
          }
          if (stmts.length) await sales.batch(stmts);
          if (failed) state = 'error'; else if (stale) state = 'stale';
          if (dupNote) msgs.push(dupNote);
        } else {
          // WRITE (L283): price, stock and the "price checked" date; NEVER a picture: the feed keeps none (readFeedFor,
          // FeedStore, L292), and planWrite drops image_url again.
          let stale = false, budgetOut = false, timeUp = false, vatHeld = false, failed = siteErrors.length > 0;
          for (const s of read.sites) {
            // L292: one site's rows at a time; the site before lets go of its rows here.
            for (const o of read.sites) if (o !== s) { o.rows = null; o.ids = null; }
            const room = cycle.budget - cycle.used;
            if (room <= 0) { budgetOut = true; msgs.push(`${s.code}: not reached (write budget)`); break; }
            let plan, statements;
            const at = stamp(now());
            try {
              await rowsOf(s);
            } catch (e) {
              msgs.push(`${s.code}: rows not read (${short(e)})`); failed = true;
              stopped.set(s.code, 'D1 busy or failed earlier in this run');
              continue;
            }
            try {
              if (!costsBySite[s.code]) costsBySite[s.code] = await busyRetry(() => indexRowsOf(s.db), sleep);
              plan = planWrite({ rows: s.rows, feed: read.feed, indexRows: costsBySite[s.code], layout: s.layout, now: t0, maxWrites: room,
                hides: !multi.has(job.fid), maxHides: Math.max(0, cycle.hideLimit - cycle.hidden), keep: keep.get(s.code) || null });
              statements = writeStatements({ layout: s.layout, names: s.names, plan, at });
              if (plan.active > 0 && plan.matched === 0) release(s);
            } catch (e) {
              msgs.push(`${s.code}: not planned (${short(e)})`); failed = true;
              continue;
            }
            if (plan.stale) stale = true;
            if (plan.vat) { vatHeld = true; msgs.push(`${s.code}: ${plan.vat} prices are the old ones divided by 1.20 (no VAT in the feed?): nothing written (L405)`); }
            if (plan.hidesHeld) msgs.push(`${s.code}: ${plan.hidesHeld} not hidden (the shop has several feeds)`);
            if (plan.kept) msgs.push(`${s.code}: ${plan.kept} not hidden again (shown again by the owner)`);
            // L308: small price moves wait for the date (at most 1% for at most SITE_DATE_DAYS), so the budget goes further.
            if (plan.drift) run.drift = (run.drift || 0) + plan.drift;
            if (plan.hidesWaiting) { cycle.hidesOut = true; msgs.push(`${s.code}: ${plan.hidesWaiting} to hide wait for the next night (hide limit ${cycle.hideLimit})`); }
            // The rows to hide are recorded FIRST; without the record nothing is hidden.
            if (plan.hideIds.length) {
              const byId = new Map(s.rows.map(r => [Number(r.id), r]));
              try {
                const recs = hiddenStatements(sales, { site: s.code, cycleAt: cycle.at, fid: job.fid, rows: plan.hideIds.map(id => byId.get(id)).filter(Boolean), at });
                for (const part of chunks(recs, STATEMENTS_PER_BATCH)) await busyRetry(() => sales.batch(part), sleep);
              } catch (e) {
                msgs.push(`${s.code}: hidden rows not recorded (${short(e)}): nothing hidden`); failed = true;
                plan.hideIds = [];
                statements = statements.filter(x => x.kind !== 'hide');
              }
            }
            const w = await runWrites(s.db, statements, { sleep, deadline, now });
            cycle.used += w.applied.writes;
            cycle.hidden += w.applied.hides;
            run.writes += w.applied.writes;
            if (w.error) {
              msgs.push(`${s.code}: ${w.applied.statements} of ${statements.length} statements written, then stopped (${w.error})`);
              failed = true;
              stopped.set(s.code, 'D1 busy or failed earlier in this run');
            }
            if (w.timeUp) { timeUp = true; msgs.push(`${s.code}: time limit after ${w.applied.statements} of ${statements.length} statements; the next run goes on`); }
            // The record of rows that were not hidden after all (the writing stopped before them) is dropped again.
            const notHidden = plan.hideIds.filter(id => !w.hidden.has(id));
            if (notHidden.length) {
              try {
                for (const part of chunks(notHidden, MAX_BINDS - 2)) {
                  await sales.prepare(`DELETE FROM feed_refresh_hidden WHERE site = ? AND cycle_at = ? AND product_id IN (${part.map(() => '?').join(', ')})`).bind(s.code, cycle.at, ...part).run();
                }
              } catch { /* an extra record only lists a row that is still shown */ }
            }
            const v = { active: plan.active, matched: plan.matched, price: w.applied.price, image: 0, toOut: w.applied.toOut, toIn: w.applied.toIn, hides: w.applied.hides,
              bigPrice: plan.bigPrice, dateBumps: w.applied.dates, writes: w.applied.writes, stale: plan.stale, safe: plan.safe };
            await busyRetry(() => planRowStatement(sales, { cycleAt: cycle.at, site: s.code, fid: job.fid, merchant, v, applied: true }).run(), sleep);
            if (plan.budgetOut && !w.error && !w.timeUp) {
              budgetOut = true;
              msgs.push(`${s.code}: write budget used (left: ${plan.left.changes} changes, ${plan.left.hides} hides, ${plan.left.dates} dates)`);
            }
            if (budgetOut || timeUp) break;
          }
          for (const o of read.sites) { o.rows = null; o.ids = null; }
          if (failed) state = 'error'; else if (budgetOut) state = 'budget'; else if (vatHeld) state = 'held'; else if (stale) state = 'stale';
          if (dupNote) msgs.push(dupNote);
          // The budget used up: the night stops, and this feed goes first next night (only its differences are left).
          // The time limit: the next run goes on with this same feed.
          if (budgetOut) { advance = false; cycle.out = true; stopAll = true; } else if (timeUp) { advance = false; stopAll = true; }
        }
      } catch (e) {
        state = 'error';
        msgs.unshift(String(e && e.message || e));
      }
      await sales.prepare(`INSERT INTO feed_refresh_feeds (network, feed_id, advertiser_id, merchant, rows_last, read_at, seconds, state, message) VALUES ('awin', ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (network, feed_id) DO UPDATE SET advertiser_id = excluded.advertiser_id, merchant = excluded.merchant,
        rows_last = CASE WHEN excluded.state IN ('ok', 'stale', 'no-sites', 'duplicate', 'budget') THEN excluded.rows_last ELSE feed_refresh_feeds.rows_last END,
        read_at = excluded.read_at, seconds = excluded.seconds, state = excluded.state, message = excluded.message`)
        .bind(job.fid, job.adv, merchant || job.name, rowsNow, stamp(f0), Math.round((now() - f0) / 1000), state, maskKey(msgs.filter(Boolean).join('; '), key).slice(0, 300)).run();
      if (advance) cycle.pos++;
      run.feedsDone++;
      await setMeta(sales, 'cycle', JSON.stringify(cycle), stamp(now()));
      if (writing) await saveBudget();
    }
    run.feedsLeft = cycle.queue.length - cycle.pos;
    if (writing) {
      await saveBudget();
      run.message = [run.message, `wrote ~${run.writes} rows; night budget ${cycle.used} of ${cycle.budget}` + (cycle.out ? ': used up, the rest waits for the next night' : '') + (run.drift ? `; ${run.drift} price moves of at most 1% wait for their date` : ''),
        `hidden ${cycle.hidden} of ${cycle.hideLimit}` + (cycle.hidesOut ? ': the rest waits for the next night' : '')].filter(Boolean).join('; ');
    }
  } catch (e) {
    run.state = 'error'; run.ok = 0; run.message = String(e && e.message || e);
  }
  return finish();
}

// The Worker: cron only (no address). fetch answers 404 to anything, so nothing can start a run from outside.
export function createFeedRefresh({ fetchFn } = {}) {
  return {
    async scheduled(event, env, ctx) { ctx.waitUntil(refreshRun(env, { fetchFn: fetchFn || fetch })); },
    async fetch() { return new Response('Not found', { status: 404 }); }
  };
}
