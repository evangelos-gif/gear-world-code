// gear-world-feed-refresh (the owner's «Γ»: nightly refresh of prices, 1 Dec 2026 «όλα τα σάιτ όλο τον κόσμο»; lessons L265).
// The private Worker that keeps price, stock, picture and the "price checked" date of the products ALREADY on the 13
// Gear World sites fresh from their Awin feeds (phase 1; Linkwise next, then CJ, Daisycon, Adtraction, Rakuten), every
// night, in the cloud, without the owner's PC.
//
// PHASE 1 IS A REHEARSAL (REFRESH_MODE 'rehearsal', the only mode this code has): it reads the feeds and the sites'
// rows and records what a refresh WOULD change (counts per site and shop) in its own tables of gear-world-awin. It never
// writes to a site database. Writing comes only after the owner has seen two nights of rehearsal reports and given his
// phrase, in a later version with its own tests.
//
// The decisions are exactly the PC refresh's (src/lib/refresh-core.js = tools/legacy-refresh-plan.mjs, lessons L58-L60):
// price, picture and stock only where they differ; a price jump of more than 3 times is listed, not changed; a feed whose
// products are older than 30 days changes nothing (L39); a feed missing more than half of the active products hides
// nothing. On top, like the bol.com refresh (L205): the sites' own date (new layout last_seen_at, older layout updated_at)
// would be written for a product the feed confirms when that date is older than SITE_DATE_DAYS, so a product whose shop
// still sells it at the same price is never hidden by the 30-day rule (L107), and no row is written every night.
//
// The Awin key is the Worker secret AWIN_FEED_KEY (put by the setup tool from the owner's DPAPI copy on his PC, never
// typed in a chat); it only goes to productdata.awin.com and never into a message, a table or a log (maskKey).
import { readCsvRecords } from './lib/csv.js';
import { feedProduct, keyOf, planRefresh, writeCosts, inStockText } from './lib/refresh-core.js';

export const WORKER_NAME = 'gear-world-feed-refresh';
export const AWIN_HOST = 'productdata.awin.com';
// The sites' own date is written when the feed confirms a product and the date is older than this (L107: hidden after 30
// days, "check at the retailer" after 14). The same as the bol.com refresh (src/bol-refresh.js SITE_DATE_DAYS).
export const SITE_DATE_DAYS = 7;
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
// Only the columns the refresh reads (a full Awin row is ~2 KB, these ~250 bytes): less to download and to parse.
export const AWIN_COLUMNS = ['merchant_name', 'aw_product_id', 'merchant_product_id', 'search_price', 'store_price', 'currency',
  'in_stock', 'stock_quantity', 'stock_status', 'merchant_image_url', 'large_image', 'merchant_thumb_url', 'aw_image_url',
  'aw_thumb_url', 'last_updated', 'data_feed_last_updated'];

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
export function rowsSql(layout, names) {
  const ph = names.map(() => '?').join(', ');
  if (layout === 'native') {
    return `SELECT id, awin_product_id, merchant_product_id, price, currency, CASE WHEN in_stock = 1 THEN 'in stock' ELSE 'out_of_stock' END AS stock_status,
      image_url, is_active, last_seen_at AS site_date, product_name FROM products WHERE retailer IN (${ph})`;
  }
  return `SELECT id, awin_product_id, merchant_product_id, price, currency, stock_status, image_url, is_active, updated_at AS site_date, product_name
    FROM products WHERE retailer IN (${ph})`;
}

// The retailer names on a site that are this shop: the same key as the feed's merchant_name (the PC tool's rule, L58).
export function namesFor(siteRetailers, merchantName) {
  const want = keyOf(merchantName);
  return want ? siteRetailers.filter(r => keyOf(r) === want) : [];
}

// One feed read as a stream, keeping only the rows some site has (by Awin id or the shop's own id): a feed of 700,000
// products never fills the memory, only the products on the sites do. merchant_name is read from the first row, before
// the sites are asked (rowsFor), so the rows are known before the rest of the feed is read.
export async function readFeedFor(chunks, rowsFor) {
  const byAw = new Map(), byMid = new Map();
  let h = null, rows = 0, newest = '', merchant = '', sites = null;
  const wantAw = new Set(), wantMid = new Set();
  for await (const rec of readCsvRecords(chunks)) {
    if (!h) { h = rec.map(x => String(x).trim().toLowerCase().replace(/^﻿/, '')); continue; }
    if (rec.length < 3) continue;
    const get = c => { const i = h.indexOf(c); return i >= 0 ? String(rec[i] ?? '').trim() : ''; };
    rows++;
    if (sites === null) {
      merchant = get('merchant_name');
      sites = await rowsFor(merchant);
      for (const s of sites) for (const r of s.rows) {
        const id = String(r.awin_product_id || '');
        if (id) { wantAw.add(id); const c = id.indexOf(':'); if (c > 0) wantMid.add(id.slice(c + 1)); }
        if (r.merchant_product_id) wantMid.add(String(r.merchant_product_id));
      }
    }
    const upd = get('last_updated') || get('data_feed_last_updated');
    if (upd && upd > newest) newest = upd;
    const aw = get('aw_product_id'), mid = get('merchant_product_id');
    const hit = (aw && wantAw.has(aw) && !byAw.has(aw)) || (mid && wantMid.has(mid) && !byMid.has(mid));
    if (!hit) continue;
    const p = feedProduct(get);
    if (p.aw && !byAw.has(p.aw)) byAw.set(p.aw, p);
    if (p.mid && !byMid.has(p.mid)) byMid.set(p.mid, p);
  }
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
