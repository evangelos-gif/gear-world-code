// gear-world-feed-refresh (the owner's «Γ»: nightly refresh of prices, 1 Dec 2026 «όλα τα σάιτ όλο τον κόσμο»; lessons L266).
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
export const PAGE_ROWS = 5000;
export function rowsSql(layout) {
  const stock = layout === 'native' ? "CASE WHEN in_stock = 1 THEN 'in stock' ELSE 'out_of_stock' END AS stock_status" : 'stock_status';
  const date = layout === 'native' ? 'last_seen_at' : 'updated_at';
  return `SELECT id, awin_product_id, merchant_product_id, price, currency, ${stock}, image_url, is_active, ${date} AS site_date, product_name
    FROM products WHERE is_active = 1 AND retailer = ? AND id > ? ORDER BY id LIMIT ${PAGE_ROWS}`;
}
// The active rows of these retailer names on one site, a page at a time (a big shop never comes back as one huge result).
export async function loadRows(db, layout, names) {
  const sql = rowsSql(layout);
  const out = [];
  for (const name of names) {
    let after = 0;
    for (;;) {
      const page = (await db.prepare(sql).bind(name, after).all()).results || [];
      out.push(...page);
      if (page.length < PAGE_ROWS) break;
      after = Number(page[page.length - 1].id);
    }
  }
  return out;
}
// The active retailer names of a site (once per cycle; the index on retailer answers it).
export async function siteRetailers(db) {
  return ((await db.prepare('SELECT DISTINCT retailer FROM products WHERE is_active = 1 AND retailer IS NOT NULL').all()).results || []).map(r => String(r.retailer));
}
// The site's indexes, for the write costs of each column (refresh-core writeCosts).
export async function indexRowsOf(db) {
  return (await db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = 'products'").all()).results || [];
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

// ---------------------------------------------------------------- the nightly run (cron every hour at :37) ----------
export const DEFAULTS = { cycleHour: 1, nightHours: 6, maxSeconds: 480, keepCycles: 7, keepRuns: 1000 };
export const stamp = d => d.toISOString().replace('T', ' ').slice(0, 19);
export function settingsOf(env) {
  const int = (v, d, lo, hi) => { const n = Number.parseInt(String(v ?? ''), 10); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  return { mode: String(env.REFRESH_MODE || 'rehearsal'), cycleHour: int(env.FEED_CYCLE_HOUR, DEFAULTS.cycleHour, 0, 23),
    nightHours: int(env.FEED_NIGHT_HOURS, DEFAULTS.nightHours, 1, 24), maxSeconds: int(env.FEED_MAX_SECONDS, DEFAULTS.maxSeconds, 30, 840) };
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

export async function refreshRun(env, { fetchFn = fetch, now = () => new Date(), sites = FEED_SITES } = {}) {
  const sales = env.SALES_DB;
  const t0 = now();
  const set = settingsOf(env);
  const key = String(env.AWIN_FEED_KEY || '');
  const run = { state: 'ok', ok: 1, feedsDone: 0, feedsLeft: 0, cycleAt: null, message: '' };
  const finish = async () => {
    const secs = Math.round((now() - t0) / 1000);
    await sales.prepare('INSERT INTO feed_refresh_runs (ran_at, ok, state, mode, feeds_done, feeds_left, seconds, cycle_at, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(stamp(t0), run.ok, run.state, 'rehearsal', run.feedsDone, run.feedsLeft, secs, run.cycleAt, maskKey(run.message, key).slice(0, 500)).run();
    await sales.prepare('DELETE FROM feed_refresh_runs WHERE id <= (SELECT MAX(id) FROM feed_refresh_runs) - ?').bind(DEFAULTS.keepRuns).run();
    return run;
  };
  // The code version this Worker runs (deploy --var GW_COMMIT:<commit>), for the setup tool's live-version guard (L156).
  // Written at every run, before anything else, so the guard can read it even when the switch is off.
  const commit = String(env.GW_COMMIT || '');
  if (/^[0-9a-f]{40}$/.test(commit)) { try { await setMeta(sales, 'commit', commit, stamp(t0)); } catch { /* the run goes on */ } }
  // Phase 1 has no other mode: anything but 'rehearsal' is held, so a wrong setting can never write to a site.
  if (set.mode !== 'rehearsal') { run.state = 'held'; run.ok = 2; run.message = 'mode ' + set.mode + ' does not exist in phase 1 (rehearsal only)'; return finish(); }
  if ((await getMeta(sales, 'enabled')) === '0') { run.state = 'held'; run.ok = 2; run.message = 'switched off'; return finish(); }
  if (!key) { run.state = 'error'; run.ok = 0; run.message = 'no AWIN_FEED_KEY secret'; return finish(); }
  if (!inNightWindow(t0, set)) {
    run.state = 'held'; run.ok = 2;
    run.message = `outside the night window (${hh(set.cycleHour)}-${hh(set.cycleHour + set.nightHours)} UTC): nothing read`;
    return finish();
  }
  try {
    let cycle = null;
    try { cycle = JSON.parse((await getMeta(sales, 'cycle')) || 'null'); } catch { cycle = null; }
    // A new cycle once a night, at the first run of the night window: the feed list and the shop names of each site.
    // A cycle the last night did not finish is replaced, with its unread feeds first (below).
    if (!cycle || String(cycle.at || '') < stamp(nightStart(t0, set))) {
      const listRes = await fetchFn(awinListUrl(key));
      if (!listRes.ok) throw new Error('Awin feed list HTTP ' + listRes.status);
      const feeds = await parseAwinFeedList(listRes.body);
      const retailers = {};
      const keys = new Set();
      for (const s of sites) {
        const db = env[s.binding];
        if (!db) continue;
        retailers[s.code] = await siteRetailers(db);
        for (const r of retailers[s.code]) keys.add(keyOf(r));
      }
      const queue = feeds.filter(f => feedWanted(f.advertiserName, keys)).map(f => ({ fid: f.fid, adv: f.advertiserId, name: f.advertiserName }));
      // The feeds the last cycle did not reach go first, so a night that cannot read every feed never leaves the same
      // ones out again (the queue would otherwise always start from the top of Awin's list).
      const left = new Set(cycle && Array.isArray(cycle.queue) ? cycle.queue.slice(Number(cycle.pos) || 0).map(j => j.fid) : []);
      const carried = queue.filter(j => left.has(j.fid));
      const ordered = carried.concat(queue.filter(j => !left.has(j.fid)));
      cycle = { at: stamp(t0), queue: ordered, pos: 0, retailers, listed: feeds.length, carried: carried.length };
      run.message = `new cycle: ${ordered.length} feeds of ${feeds.length} listed` + (carried.length ? `, ${carried.length} first (not reached last cycle)` : '');
      await setMeta(sales, 'cycle', JSON.stringify(cycle), stamp(t0));
      // Keep the newest cycles of the report only.
      await sales.prepare('DELETE FROM feed_refresh_plan WHERE cycle_at NOT IN (SELECT DISTINCT cycle_at FROM feed_refresh_plan ORDER BY cycle_at DESC LIMIT ?)').bind(DEFAULTS.keepCycles - 1).run();
    }
    if (!cycle || cycle.pos >= cycle.queue.length) {
      run.state = 'held'; run.ok = 2; run.cycleAt = cycle ? cycle.at : null; run.message = cycle ? 'cycle done' : 'no cycle yet';
      return finish();
    }
    run.cycleAt = cycle.at;
    const costsBySite = {};
    while (cycle.pos < cycle.queue.length && (now() - t0) / 1000 < set.maxSeconds) {
      const job = cycle.queue[cycle.pos];
      const f0 = now();
      let state = 'ok', message = '', rowsNow = 0, merchant = '';
      try {
        const res = await fetchFn(awinFeedUrl(key, job.fid));
        if (!res.ok || !res.body) throw new Error('feed HTTP ' + res.status);
        const before = await sales.prepare("SELECT rows_last FROM feed_refresh_feeds WHERE network = 'awin' AND feed_id = ?").bind(job.fid).first();
        const read = await readFeedFor(gunzip(res.body), async m => {
          const out = [];
          for (const s of sites) {
            const db = env[s.binding];
            const names = Array.from(new Set([...namesFor(cycle.retailers[s.code] || [], m), ...namesFor(cycle.retailers[s.code] || [], job.name)]));
            if (!db || !names.length) continue;
            out.push({ code: s.code, layout: s.layout, db, rows: await loadRows(db, s.layout, names) });
          }
          return out;
        });
        rowsNow = read.feed.rows;
        merchant = read.merchant;
        if (!read.sites.length) state = 'no-sites';
        else if (feedHeld(rowsNow, before ? Number(before.rows_last) : 0)) { state = 'held'; message = `feed brought ${rowsNow} products, last time ${before.rows_last}`; }
        else {
          const stmts = [];
          for (const s of read.sites) {
            if (!costsBySite[s.code]) costsBySite[s.code] = await indexRowsOf(s.db);
            const p = planSite({ rows: s.rows, feed: read.feed, indexRows: costsBySite[s.code], now: t0 });
            if (p.stale) state = 'stale';
            stmts.push(sales.prepare(`INSERT INTO feed_refresh_plan (cycle_at, site, network, feed_id, merchant, active, matched, price, image, to_out, to_in, hides, big_price, date_bumps, writes, stale, safe)
              VALUES (?, ?, 'awin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (cycle_at, site, network, feed_id) DO UPDATE SET merchant = excluded.merchant, active = excluded.active,
              matched = excluded.matched, price = excluded.price, image = excluded.image, to_out = excluded.to_out, to_in = excluded.to_in, hides = excluded.hides,
              big_price = excluded.big_price, date_bumps = excluded.date_bumps, writes = excluded.writes, stale = excluded.stale, safe = excluded.safe`)
              .bind(cycle.at, s.code, job.fid, merchant, p.active, p.matched, p.price, p.image, p.toOut, p.toIn, p.hides, p.bigPrice, p.dateBumps, p.writes, p.stale ? 1 : 0, p.safe ? 1 : 0));
          }
          if (stmts.length) await sales.batch(stmts);
        }
      } catch (e) {
        state = 'error';
        message = String(e && e.message || e);
      }
      await sales.prepare(`INSERT INTO feed_refresh_feeds (network, feed_id, advertiser_id, merchant, rows_last, read_at, seconds, state, message) VALUES ('awin', ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (network, feed_id) DO UPDATE SET advertiser_id = excluded.advertiser_id, merchant = excluded.merchant,
        rows_last = CASE WHEN excluded.state IN ('ok', 'stale', 'no-sites') THEN excluded.rows_last ELSE feed_refresh_feeds.rows_last END,
        read_at = excluded.read_at, seconds = excluded.seconds, state = excluded.state, message = excluded.message`)
        .bind(job.fid, job.adv, merchant || job.name, rowsNow, stamp(f0), Math.round((now() - f0) / 1000), state, maskKey(message, key).slice(0, 300)).run();
      cycle.pos++;
      run.feedsDone++;
      await setMeta(sales, 'cycle', JSON.stringify(cycle), stamp(now()));
    }
    run.feedsLeft = cycle.queue.length - cycle.pos;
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
