// L265: the nightly feed refresh («Γ»), phase 1 = rehearsal. The decisions are the PC refresh's (shared module), the
// Awin key never leaves the Awin address, a big feed is read as a stream keeping only the sites' products.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../../src/lib/refresh-core.js';
import * as pcTool from '../../tools/legacy-refresh-plan.mjs';
import * as importTool from '../../tools/legacy-import-plan.mjs';
import * as tgwTool from '../../tools/tgw-import-plan.mjs';
import * as csv from '../../src/lib/csv.js';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync } from 'node:zlib';
import {
  refreshRun, feedWanted, createFeedRefresh, PAGE_ROWS, loadRows,
  FEED_SITES, AWIN_COLUMNS, awinListUrl, awinFeedUrl, maskKey, parseAwinFeedList, rowsSql, namesFor, readFeedFor, planSite,
  feedHeld, SITE_DATE_DAYS, inNightWindow, nightStart, settingsOf, stamp
} from '../../src/feed-refresh.js';

const NOW = new Date('2026-12-02T02:00:00Z');
const enc = new TextEncoder();
// A feed as the bytes of a web stream, split at awkward places (inside a Greek letter, inside a quoted field).
function* chunksOf(text, size = 7) { const b = enc.encode(text); for (let i = 0; i < b.length; i += size) yield b.slice(i, i + size); }

test('L266: the PC tools and the Worker use ONE copy of the refresh decisions and the CSV reader', () => {
  for (const k of ['planRefresh', 'matchRow', 'writeCosts', 'keyOf', 'inStockText', 'feedProduct', 'STALE_DAYS', 'PRICE_JUMP']) assert.equal(pcTool[k], core[k], k);
  assert.equal(importTool.stockFlag, core.stockFlag);
  assert.equal(importTool.pickImage, core.pickImage);
  assert.equal(tgwTool.readCsvRecords, csv.readCsvRecords);
  assert.equal(tgwTool.parsePrice, csv.parsePrice);
  for (const f of ['src/lib/refresh-core.js', 'src/lib/csv.js', 'src/feed-refresh.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /from 'node:/, f + ' must run in a Worker');
});

test('csv: bytes of a web stream split inside a Greek letter and a quoted comma read whole', async () => {
  const text = 'merchant_name,product_name,search_price\n"Κωτσόβολος","Τηλεόραση, 55""",499.00\nΑΒ,Γάλα,1.20\n';
  const recs = [];
  for await (const r of csv.readCsvRecords(chunksOf(text, 3))) recs.push(r);
  assert.deepEqual(recs, [['merchant_name', 'product_name', 'search_price'], ['Κωτσόβολος', 'Τηλεόραση, 55"', '499.00'], ['ΑΒ', 'Γάλα', '1.20']]);
});

test('Awin addresses: only productdata.awin.com, only the columns the refresh reads, and the key never in a message', () => {
  const key = 'k3y-SECRET';
  assert.equal(new URL(awinListUrl(key)).host, 'productdata.awin.com');
  const u = awinFeedUrl(key, 12345);
  assert.equal(new URL(u).host, 'productdata.awin.com');
  assert.ok(u.includes('/fid/12345/') && u.includes('/compression/gzip/') && u.includes('/columns/' + AWIN_COLUMNS.join(',') + '/'));
  assert.throws(() => awinFeedUrl(key, '1/../2'));
  const msg = maskKey(`fetch failed: ${u} (${key})`, key);
  assert.ok(!msg.includes(key) && msg.includes('apikey/***'));
  assert.ok(!maskKey('GET https://productdata.awin.com/datafeed/list/apikey/abc123').includes('abc123'));
});

test('the feed list: only programmes we are a member of, with feed id and products', async () => {
  const list = 'Advertiser ID,Advertiser Name,Primary Region,Membership Status,Feed ID,Feed Name,Language,Last Imported,No of products\n' +
    '30645,Coes,GB,active,114093,Coes UK,en,2026-12-01 20:00:00,12000\n' +
    '1234,Other,GB,notjoined,555,Other feed,en,,10\n' +
    '99013,Cozy,DE,joined,777,Cozy DE,de,2026-12-01 21:00:00,3500\n';
  const feeds = await parseAwinFeedList(chunksOf(list, 11));
  assert.deepEqual(feeds.map(f => [f.advertiserId, f.fid, f.products]), [[30645, 114093, 12000], [99013, 777, 3500]]);
});

test('the 13 sites, each with its layout; the rows SQL of each layout only reads active rows of one shop, page by page', () => {
  assert.equal(FEED_SITES.length, 13);
  assert.deepEqual(FEED_SITES.filter(s => s.layout === 'legacy').map(s => s.code).sort(), ['cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'wgw']);
  for (const layout of ['legacy', 'native']) {
    const sql = rowsSql(layout);
    assert.match(sql, /^SELECT /);
    assert.doesNotMatch(sql, /\b(UPDATE|INSERT|DELETE|DROP|ALTER)\b/i);
    assert.match(sql, /WHERE is_active = 1 AND retailer = \? AND id > \? ORDER BY id LIMIT 5000/);
    assert.match(sql, layout === 'native' ? /last_seen_at AS site_date/ : /updated_at AS site_date/);
  }
  assert.deepEqual(namesFor(['Coes', 'COES', 'Tooled-Up', 'Reidl'], 'coes'), ['Coes', 'COES']);
  assert.deepEqual(namesFor(['Coes'], ''), []);
});

test('a feed is read as a stream: only the products some site has are kept, merchant_name first', async () => {
  let asked = '';
  const head = 'merchant_name,aw_product_id,merchant_product_id,search_price,currency,in_stock,merchant_image_url,last_updated\n';
  let body = '';
  for (let i = 1; i <= 2000; i++) body += `Coes,${i},M${i},${(10 + i / 100).toFixed(2)},GBP,1,https://img.example/${i}.jpg,2026-12-01 20:00:00\n`;
  const out = await readFeedFor(chunksOf(head + body, 4096), async merchant => {
    asked = merchant;
    return [{ code: 'cgw', rows: [{ id: 1, awin_product_id: '5', merchant_product_id: '' }, { id: 2, awin_product_id: '30645:M7', merchant_product_id: '' }] },
      { code: 'hgw', rows: [{ id: 9, awin_product_id: '', merchant_product_id: 'M1999' }] }];
  });
  assert.equal(asked, 'Coes');
  assert.equal(out.feed.rows, 2000);
  assert.equal(out.feed.newest, '2026-12-01 20:00:00');
  assert.deepEqual([...out.feed.byAw.keys()].sort(), ['1999', '5', '7']);
  assert.equal(out.feed.byMid.size, 3);
});

function feedOf(entries, newest = '2026-12-01 20:00:00') {
  const byAw = new Map(), byMid = new Map();
  for (const e of entries) { if (e.aw) byAw.set(e.aw, e); if (e.mid) byMid.set(e.mid, e); }
  return { byAw, byMid, rows: entries.length, newest, newestFile: 0 };
}
const row = (id, o = {}) => ({ id, awin_product_id: String(id), merchant_product_id: '', price: 10, currency: 'GBP', stock_status: 'in stock',
  image_url: `https://img.example/${id}.jpg`, is_active: 1, site_date: '2026-11-30 01:00:00', product_name: 'P' + id, ...o });
const fp = (id, o = {}) => ({ aw: String(id), mid: '', price: 10, currency: 'GBP', inStock: true, stockText: 'in stock', image: `https://img.example/${id}.jpg`, ...o });

test('planSite: the same decisions as the PC refresh, plus the site date of confirmed products older than 7 days', () => {
  const rows = [row(1), row(2, { site_date: '2026-11-20 00:00:00' }), row(3), row(4), row(5, { site_date: '2026-11-01 00:00:00' }), row(6, { is_active: 0 })];
  const feed = feedOf([fp(1, { price: 12 }), fp(2), fp(3, { inStock: false, stockText: 'out of stock' }), fp(5, { price: 100 })]);
  const p = planSite({ rows, feed, now: NOW });
  assert.equal(p.active, 5);
  assert.equal(p.price, 1);          // 1: 10 -> 12
  assert.equal(p.toOut, 1);          // 3: sold out
  assert.equal(p.hides, 1);          // 4: no longer in the feed (5 active, 1 gone: under half)
  assert.equal(p.bigPrice, 1);       // 5: 10 -> 100 is listed, not changed
  assert.equal(p.dateBumps, 2);      // 2 and 5: confirmed, date older than 7 days; 1 and 3 change anyway
  const pc = pcTool.planRefresh({ rows, feed, costs: pcTool.writeCosts([]), maxWrites: Number.MAX_SAFE_INTEGER, now: NOW });
  assert.equal(pc.counts.price, p.price);
  assert.equal(pc.hides.length, p.hides);
  assert.equal(SITE_DATE_DAYS, 7);
});

test('planSite: a stale feed (products older than 30 days) changes nothing and confirms nothing', () => {
  const rows = [row(1, { site_date: '2026-10-01 00:00:00' }), row(2)];
  const p = planSite({ rows, feed: feedOf([fp(1, { price: 11 })], '2026-10-15 00:00:00'), now: NOW });
  assert.equal(p.stale, true);
  assert.equal(p.writes, 0);
  assert.equal(p.dateBumps, 0);
});

test('planSite: a feed missing more than half of 100+ active products hides nothing (broken download)', () => {
  const rows = Array.from({ length: 120 }, (_, i) => row(i + 1));
  const p = planSite({ rows, feed: feedOf(Array.from({ length: 40 }, (_, i) => fp(i + 1))), now: NOW });
  assert.equal(p.safe, false);
  assert.equal(p.hides, 0);
});

test('L168: a feed far smaller than last time is held', () => {
  assert.equal(feedHeld(790, 1000), true);
  assert.equal(feedHeld(800, 1000), false);
  assert.equal(feedHeld(5, 0), false);
});

// ---------------------------------------------------------------- the nightly run, against fake D1s and a fake Awin --
function fakeD1(files, label) {
  const sql = new DatabaseSync(':memory:');
  for (const f of files) sql.exec(readFileSync(f, 'utf8'));
  const log = [];
  const stmt = (text, args = []) => ({
    text, args,
    bind: (...a) => stmt(text, a),
    all: async () => { log.push({ text, args }); return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { log.push({ text, args }); const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { log.push({ text, args }); const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { label, sql, log, prepare: text => stmt(text),
    async batch(list) { sql.exec('BEGIN'); try { for (const s of list) { log.push({ text: s.text, args: s.args }); sql.prepare(s.text).run(...s.args); } sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; } return []; } };
}
const LEGACY = ['tests/fixtures/ggw-legacy-schema.sql'];
const NATIVE = ['sites/agw/migrations/0001_init.sql', 'sites/agw/migrations/0002_group_key_index.sql', 'sites/agw/migrations/0003_fast_lists.sql'];
const KEY = 'awin-key-SECRET-123';
function world() {
  const env = { SALES_DB: fakeD1(['sites/awin/migrations/0001_awin.sql', 'sites/feed-refresh/migrations/0001_feed_refresh.sql'], 'sales'), AWIN_FEED_KEY: KEY, REFRESH_MODE: 'rehearsal' };
  for (const s of FEED_SITES) env[s.binding] = fakeD1(s.layout === 'legacy' ? LEGACY : NATIVE, s.code);
  return env;
}
let n = 0;
function addLegacy(db, { aw, price = 10, stock = 'in stock', date = '2026-11-01 00:00:00', retailer = 'Coes', active = 1 }) {
  db.sql.prepare(`INSERT INTO products (awin_product_id, merchant_product_id, retailer, site_category, product_name, price, currency, stock_status, image_url, affiliate_url, is_active, created_at, updated_at)
    VALUES (?, NULL, ?, 'Tools', 'P', ?, 'GBP', ?, ?, 'https://www.awin1.com/cread.php?x', ?, '2026-10-01 00:00:00', ?)`).run(String(aw), retailer, price, stock, `https://img.example/${aw}.jpg`, active, date);
}
function addNative(db, { aw, price = 10, stock = 1, date = '2026-11-01 00:00:00', retailer = 'Coes' }) {
  n++;
  db.sql.prepare(`INSERT INTO products (stable_key, awin_advertiser_id, awin_product_id, merchant_product_id, retailer, category_slug, product_name, product_slug, price, currency, in_stock, image_url, affiliate_url, is_active, first_seen_at, last_seen_at, updated_at)
    VALUES (?, 30645, ?, ?, ?, 'tools', 'P', 'p', ?, 'GBP', ?, ?, 'https://www.awin1.com/cread.php?x', 1, '2026-10-01 00:00:00', ?, '2026-10-01 00:00:00')`).run(`awin:${n}`, String(aw), `m${aw}`, retailer, price, stock, `https://img.example/${aw}.jpg`, date);
}
const productsOf = db => JSON.stringify(db.sql.prepare('SELECT * FROM products ORDER BY id').all());
const LIST = 'Advertiser ID,Advertiser Name,Primary Region,Membership Status,Feed ID,Feed Name,Language,Last Imported,No of products\n' +
  '30645,Coes,GB,active,114093,Coes UK,en,2026-12-01 20:00:00,4\n' +
  '777,Nobody Here,GB,active,555,Other,en,2026-12-01 20:00:00,10\n';
function feedCsv(rows) {
  return 'merchant_name,aw_product_id,merchant_product_id,search_price,currency,in_stock,merchant_image_url,last_updated\n' +
    rows.map(r => `Coes,${r.aw},m${r.aw},${r.price ?? 10},GBP,${r.stock ?? 1},https://img.example/${r.aw}.jpg,2026-12-01 20:00:00`).join('\n') + '\n';
}
function fakeAwin({ feedRows, feedStatus = 200, listStatus = 200 } = {}) {
  const F = { calls: [] };
  F.fetch = async url => {
    const u = new URL(url);
    F.calls.push(url);
    if (u.pathname.startsWith('/datafeed/list/')) return new Response(LIST, { status: listStatus });
    if (u.pathname.includes('/fid/114093/')) return new Response(feedStatus === 200 ? gzipSync(feedCsv(feedRows)) : 'no', { status: feedStatus });
    return new Response('not here', { status: 404 });
  };
  return F;
}
const clock = iso => { let t = Date.parse(iso); return { now: () => new Date(t), tick: ms => { t += ms; } }; };
const runsOf = env => env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_runs ORDER BY id').all();

test('refreshRun (L266): a cycle reads the Awin list, only feeds of shops on the sites, and records what WOULD change; no site changes', async () => {
  const env = world();
  for (const aw of [1, 2, 3, 4]) addLegacy(env.DB_CGW, { aw, date: aw === 2 ? '2026-11-30 00:00:00' : '2026-11-01 00:00:00' });
  addNative(env.DB_AGW, { aw: 1 });
  addNative(env.DB_AGW, { aw: 9, retailer: 'Someone Else' });
  const before = FEED_SITES.map(s => productsOf(env[s.binding]));
  const A = fakeAwin({ feedRows: [{ aw: 1, price: 12 }, { aw: 2 }, { aw: 3, stock: 0 }] });
  const c = clock('2026-12-02T01:37:00Z');
  const r = await refreshRun(env, { fetchFn: A.fetch, now: c.now });
  assert.equal(r.state, 'ok');
  assert.equal(r.feedsDone, 1);
  assert.equal(A.calls.length, 2, 'the list and the one feed of a shop on the sites');
  for (const u of A.calls) assert.equal(new URL(u).host, 'productdata.awin.com');
  const plan = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_plan ORDER BY site').all();
  assert.deepEqual(plan.map(p => p.site), ['agw', 'cgw']);
  const cgw = plan.find(p => p.site === 'cgw');
  assert.equal(cgw.active, 4);
  assert.equal(cgw.price, 1);
  assert.equal(cgw.to_out, 1);
  assert.equal(cgw.hides, 1);
  assert.equal(cgw.date_bumps, 0, 'aw 2 was checked 2 days ago');
  const agw = plan.find(p => p.site === 'agw');
  assert.equal(agw.active, 1);
  assert.equal(agw.price, 1);
  assert.deepEqual(FEED_SITES.map(s => productsOf(env[s.binding])), before, 'a rehearsal never changes a site');
  for (const s of FEED_SITES) assert.ok(!env[s.binding].log.some(l => /\b(UPDATE|INSERT|DELETE)\b/i.test(l.text)), s.code + ': only reads');
  const feed = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_feeds').get();
  assert.equal(feed.state, 'ok');
  assert.equal(feed.rows_last, 3);
  // The same night again: the cycle is done, nothing is downloaded.
  c.tick(3600e3);
  const r2 = await refreshRun(env, { fetchFn: A.fetch, now: c.now });
  assert.equal(r2.state, 'held');
  assert.equal(A.calls.length, 2);
  assert.ok(!JSON.stringify(env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_runs').all()).includes(KEY));
  assert.ok(!JSON.stringify(env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_meta').all()).includes(KEY));
});

test('refreshRun: a confirmed product whose site date is older than 7 days would get the date (no 30-day hide)', async () => {
  const env = world();
  addLegacy(env.DB_CGW, { aw: 1, date: '2026-11-10 00:00:00' });
  addLegacy(env.DB_CGW, { aw: 2, date: '2026-11-30 00:00:00' });
  await refreshRun(env, { fetchFn: fakeAwin({ feedRows: [{ aw: 1 }, { aw: 2 }] }).fetch, now: clock('2026-12-02T01:37:00Z').now });
  const p = env.SALES_DB.sql.prepare("SELECT * FROM feed_refresh_plan WHERE site = 'cgw'").get();
  assert.equal(p.date_bumps, 1);
  assert.equal(p.price + p.to_out + p.hides, 0);
});

test('refreshRun: L168, a feed far smaller than last time is held and recorded, not planned', async () => {
  const env = world();
  for (let aw = 1; aw <= 10; aw++) addLegacy(env.DB_CGW, { aw });
  env.SALES_DB.sql.prepare("INSERT INTO feed_refresh_feeds (network, feed_id, rows_last, state) VALUES ('awin', 114093, 10, 'ok')").run();
  await refreshRun(env, { fetchFn: fakeAwin({ feedRows: [{ aw: 1 }, { aw: 2 }, { aw: 3 }] }).fetch, now: clock('2026-12-02T01:37:00Z').now });
  const f = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_feeds').get();
  assert.equal(f.state, 'held');
  assert.equal(f.rows_last, 10, 'the good count of last time is kept');
  assert.equal(env.SALES_DB.sql.prepare('SELECT COUNT(*) AS n FROM feed_refresh_plan').get().n, 0);
});

test('refreshRun: a feed that fails is recorded with the key masked and the cycle goes on', async () => {
  const env = world();
  addLegacy(env.DB_CGW, { aw: 1 });
  const r = await refreshRun(env, { fetchFn: fakeAwin({ feedStatus: 500 }).fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(r.state, 'ok');
  const f = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_feeds').get();
  assert.equal(f.state, 'error');
  assert.match(f.message, /HTTP 500/);
  assert.ok(!f.message.includes(KEY));
});

test('refreshRun: held without writing anything to a site when the switch is off, the mode is not rehearsal, before 01:00 UTC; error without a key', async () => {
  for (const [patch, iso, want] of [[{ REFRESH_MODE: 'apply' }, '2026-12-02T02:37:00Z', 'held'], [{}, '2026-12-02T00:37:00Z', 'held'], [{ AWIN_FEED_KEY: '' }, '2026-12-02T02:37:00Z', 'error']]) {
    const env = Object.assign(world(), patch);
    const A = fakeAwin({ feedRows: [] });
    const r = await refreshRun(env, { fetchFn: A.fetch, now: clock(iso).now });
    assert.equal(r.state, want, JSON.stringify(patch) + iso);
    assert.equal(A.calls.length, 0);
  }
  const env = world();
  env.SALES_DB.sql.prepare("UPDATE feed_refresh_meta SET value = '0' WHERE key = 'enabled'").run();
  const A = fakeAwin({ feedRows: [] });
  assert.equal((await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T02:37:00Z').now })).state, 'held');
  assert.equal(A.calls.length, 0);
});

test('refreshRun (L156): the code version (GW_COMMIT) is written at every run, even with the switch off; a bad value is not', async () => {
  const env = Object.assign(world(), { GW_COMMIT: 'ab'.repeat(20) });
  env.SALES_DB.sql.prepare("UPDATE feed_refresh_meta SET value = '0' WHERE key = 'enabled'").run();
  await refreshRun(env, { fetchFn: fakeAwin({ feedRows: [] }).fetch, now: clock('2026-12-02T02:37:00Z').now });
  const commitOf = e => (e.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'commit'").get() || {}).value;
  assert.equal(commitOf(env), 'ab'.repeat(20));
  const bad = Object.assign(world(), { GW_COMMIT: 'main; DROP TABLE x' });
  await refreshRun(bad, { fetchFn: fakeAwin({ feedRows: [] }).fetch, now: clock('2026-12-02T02:37:00Z').now });
  assert.equal(commitOf(bad), undefined);
});

test('refreshRun: the time budget stops between feeds and the next hour goes on from there', async () => {
  const env = world();
  addLegacy(env.DB_CGW, { aw: 1 });
  addLegacy(env.DB_CGW, { aw: 5, retailer: 'Reidl' });
  const list2 = 'Advertiser ID,Advertiser Name,Membership Status,Feed ID,No of products\n30645,Coes,active,114093,1\n888,Reidl,active,999,1\n';
  const calls = [];
  const c = clock('2026-12-02T01:37:00Z');
  const fetchFn = async url => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname.startsWith('/datafeed/list/')) return new Response(list2);
    c.tick(500e3); // every feed takes longer than the budget
    return new Response(gzipSync(feedCsv([{ aw: 1 }]).replace(/Coes/g, u.pathname.includes('/fid/999/') ? 'Reidl' : 'Coes')));
  };
  const r = await refreshRun(env, { fetchFn, now: c.now });
  assert.equal(r.feedsDone, 1);
  assert.equal(r.feedsLeft, 1);
  c.tick(3600e3);
  const r2 = await refreshRun(env, { fetchFn, now: c.now });
  assert.equal(r2.feedsDone, 1);
  assert.equal(r2.feedsLeft, 0);
  assert.equal(calls.filter(u => u.includes('/datafeed/list/')).length, 1, 'one list per night');
});

test('refreshRun: outside the night window nothing is read (no Awin call, no site query); inside it the cycle starts', async () => {
  const env = world();
  addLegacy(env.DB_CGW, { aw: 1 });
  const siteQueries = env.DB_CGW.log;
  siteQueries.length = 0;
  const A = fakeAwin({ feedRows: [{ aw: 1 }] });
  for (const at of ['2026-12-05T09:37:00Z', '2026-12-05T18:37:00Z', '2026-12-05T00:37:00Z', '2026-12-05T07:37:00Z']) {
    const r = await refreshRun(env, { fetchFn: A.fetch, now: clock(at).now });
    assert.equal(r.state, 'held', at);
    assert.equal(r.ok, 2, at);
    assert.match(r.message, /outside the night window \(01:00-07:00 UTC\)/);
  }
  assert.equal(A.calls.length, 0, 'no Awin call in the day');
  assert.equal(siteQueries.length, 0, 'no site query in the day');
  assert.equal(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'cycle'").get(), undefined);
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-06T01:37:00Z').now });
  assert.equal(r.state, 'ok');
  assert.match(r.message, /new cycle/);
  assert.ok(siteQueries.length > 0);
  // 06:37 is the last run of the window; FEED_NIGHT_HOURS changes it; a window across midnight works too.
  assert.equal(inNightWindow(new Date('2026-12-06T06:37:00Z'), settingsOf({})), true);
  assert.equal(inNightWindow(new Date('2026-12-06T07:37:00Z'), settingsOf({})), false);
  assert.equal(inNightWindow(new Date('2026-12-06T12:37:00Z'), settingsOf({ FEED_NIGHT_HOURS: '24' })), true);
  const late = settingsOf({ FEED_CYCLE_HOUR: '23', FEED_NIGHT_HOURS: '4' });
  assert.equal(inNightWindow(new Date('2026-12-06T01:37:00Z'), late), true);
  assert.equal(stamp(nightStart(new Date('2026-12-06T01:37:00Z'), late)), '2026-12-05 23:00:00');
  assert.equal(stamp(nightStart(new Date('2026-12-06T23:37:00Z'), late)), '2026-12-06 23:00:00');
});

test('refreshRun: one cycle per night, also when the window runs past midnight', async () => {
  const env = Object.assign(world(), { FEED_CYCLE_HOUR: '23', FEED_NIGHT_HOURS: '4' });
  addLegacy(env.DB_CGW, { aw: 1 });
  const A = fakeAwin({ feedRows: [{ aw: 1 }] });
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-05T23:37:00Z').now });
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-06T00:37:00Z').now });
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-06T01:37:00Z').now });
  assert.equal(A.calls.filter(u => u.includes('/datafeed/list/')).length, 1, 'one list for the night of 5-6 Dec');
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-06T23:37:00Z').now });
  assert.equal(A.calls.filter(u => u.includes('/datafeed/list/')).length, 2, 'a new night, a new list');
});

test('refreshRun: a new night puts first the feeds the last cycle did not reach', async () => {
  const env = world();
  addLegacy(env.DB_CGW, { aw: 1 });
  addLegacy(env.DB_CGW, { aw: 5, retailer: 'Nobody Here' });
  // Last night's cycle stopped before its second feed (555, Nobody Here).
  const old = { at: '2026-12-01 01:37:00', queue: [{ fid: 114093, adv: 30645, name: 'Coes' }, { fid: 555, adv: 777, name: 'Nobody Here' }], pos: 1, retailers: {}, listed: 2 };
  env.SALES_DB.sql.prepare("INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES ('cycle', ?, '2026-12-01 02:00:00')").run(JSON.stringify(old));
  const A = fakeAwin({ feedRows: [{ aw: 1 }] });
  const c = clock('2026-12-02T01:37:00Z');
  const r = await refreshRun(env, { fetchFn: A.fetch, now: () => { const d = c.now(); c.tick(1000); return d; } });
  const cycle = JSON.parse(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'cycle'").get().value);
  assert.deepEqual(cycle.queue.map(j => j.fid), [555, 114093]);
  assert.equal(cycle.carried, 1);
  assert.match(r.message, /new cycle: 2 feeds of 2 listed, 1 first/);
  assert.ok(A.calls.findIndex(u => u.includes('/fid/555/')) < A.calls.findIndex(u => u.includes('/fid/114093/')));
});

test('feedWanted: same shop key, or one name inside the other (4 letters or more)', () => {
  const keys = new Set(['coes', 'joybuy', 'abc']);
  assert.equal(feedWanted('Coes', keys), true);
  assert.equal(feedWanted('Joybuy UK', keys), true);
  assert.equal(feedWanted('ABCD Shop', keys), false);
  assert.equal(feedWanted('', keys), false);
});

test('the Worker has no address: any request is 404 and starts nothing', async () => {
  const w = createFeedRefresh({ fetchFn: async () => { throw new Error('no fetch'); } });
  assert.equal((await w.fetch(new Request('https://x/run'))).status, 404);
});

test('a shop with more rows than a page is read page by page', async () => {
  const db = fakeD1(LEGACY, 'cgw');
  for (let aw = 1; aw <= PAGE_ROWS + 3; aw++) addLegacy(db, { aw });
  const rows = await loadRows(db, 'legacy', ['Coes']);
  assert.equal(rows.length, PAGE_ROWS + 3);
  assert.equal(db.log.length, 2);
});
