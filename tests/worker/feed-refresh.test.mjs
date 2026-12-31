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
  feedHeld, SITE_DATE_DAYS, inNightWindow, nightStart, settingsOf, stamp, addWanted, idsSql, loadIds, MAX_SITE_ROWS, RUNNING_NOTE, bestFirst, bestFeeds, FeedStore, FeedIndex,
  siteAdvertisers, feedNames, claimKey, shopBinds, vatDrop } from '../../src/feed-refresh.js';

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
    assert.match(sql, layout === 'native' ? /WHERE is_active = 1 AND retailer = \? AND awin_advertiser_id = \? AND id > \? ORDER BY id LIMIT 5000/ : /WHERE \+is_active = 1 AND retailer = \? AND id > \? ORDER BY id LIMIT 5000/);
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
  // L292: the sites give only the wanted ids (never their rows) before the rest of the feed is read.
  const want = { aw: new Set(), mid: new Set() };
  for (const r of [{ id: 1, awin_product_id: '5', merchant_product_id: '' }, { id: 2, awin_product_id: '30645:M7', merchant_product_id: '' },
    { id: 9, awin_product_id: '', merchant_product_id: 'M1999' }]) addWanted(want, r);
  const out = await readFeedFor(chunksOf(head + body, 4096), async merchant => {
    asked = merchant;
    return { sites: [{ code: 'cgw', ids: new Set([1, 2]) }, { code: 'hgw', ids: new Set([9]) }], want };
  });
  assert.equal(asked, 'Coes');
  assert.equal(out.feed.rows, 2000);
  assert.equal(out.feed.newest, '2026-12-01 20:00:00');
  assert.deepEqual([...out.feed.byAw.keys()].sort(), ['1999', '5', '7']);
  assert.equal(out.feed.byMid.size, 3);
  assert.deepEqual(out.sites.map(s => s.code), ['cgw', 'hgw']);
  // Never a picture (L283, L292): a kept product carries no picture, even when the file has one.
  for (const p of out.feed.byAw.values()) assert.equal(p.image, '');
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
function addNative(db, { aw, price = 10, stock = 1, date = '2026-11-01 00:00:00', retailer = 'Coes', adv = 30645 }) {
  n++;
  db.sql.prepare(`INSERT INTO products (stable_key, awin_advertiser_id, awin_product_id, merchant_product_id, retailer, category_slug, product_name, product_slug, price, currency, in_stock, image_url, affiliate_url, is_active, first_seen_at, last_seen_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'tools', 'P', 'p', ?, 'GBP', ?, ?, 'https://www.awin1.com/cread.php?x', 1, '2026-10-01 00:00:00', ?, '2026-10-01 00:00:00')`).run(`awin:${n}`, adv, String(aw), `m${aw}`, retailer, price, stock, `https://img.example/${aw}.jpg`, date);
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
  addNative(env.DB_AGW, { aw: 9, retailer: 'Someone Else', adv: 4242 });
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

// ================================================================ PHASE 2: WRITE (owner 7 Dec 2026, lessons L283) ======
import {
  planWrite, writeStatements, runWrites, siteCosts, multiFeeds, MAX_BINDS, STATEMENTS_PER_BATCH, WRITE_BUDGET, MODES, BUSY_WAIT_MS, isBusy
} from '../../src/feed-refresh.js';

const MIGRATIONS = ['sites/awin/migrations/0001_awin.sql', 'sites/feed-refresh/migrations/0001_feed_refresh.sql', 'sites/feed-refresh/migrations/0002_feed_refresh_write.sql'];
function writeWorld(patch = {}) {
  const env = { SALES_DB: fakeD1(MIGRATIONS, 'sales'), AWIN_FEED_KEY: KEY, REFRESH_MODE: 'write', ...patch };
  for (const s of FEED_SITES) env[s.binding] = fakeD1(s.layout === 'legacy' ? LEGACY : NATIVE, s.code);
  return env;
}
// A feed whose pictures are all NEW addresses (the rehearsal counted every one as a change, L283 finding 1).
function csvOf(merchant, rows, updated = '2026-12-01 20:00:00') {
  return 'merchant_name,aw_product_id,merchant_product_id,search_price,currency,in_stock,merchant_image_url,last_updated\n' +
    rows.map(r => `${merchant},${r.aw},m${r.aw},${r.price ?? 10},GBP,${r.stock ?? 1},https://img.example/new-${r.aw}.jpg,${updated}`).join('\n') + '\n';
}
// feeds: [{ fid, adv, name, merchant, rows, updated }] in the order of the Awin list.
function awinWith(feeds) {
  const A = { calls: [] };
  const list = 'Advertiser ID,Advertiser Name,Membership Status,Feed ID,No of products\n' + feeds.map(f => `${f.adv},${f.name},active,${f.fid},${f.rows.length}`).join('\n') + '\n';
  A.fetch = async url => {
    A.calls.push(url);
    const u = new URL(url);
    if (u.pathname.startsWith('/datafeed/list/')) return new Response(list);
    const f = feeds.find(x => u.pathname.includes(`/fid/${x.fid}/`));
    if (!f) return new Response('not here', { status: 404 });
    return new Response(gzipSync(csvOf(f.merchant || f.name, f.rows, f.updated)));
  };
  return A;
}
const siteWrites = db => db.log.filter(l => /^\s*(UPDATE|INSERT|DELETE|REPLACE|ALTER|DROP|CREATE)\b/i.test(l.text));
const rowOf = (db, aw) => db.sql.prepare('SELECT * FROM products WHERE awin_product_id = ?').get(String(aw));
const noSleep = () => { const waits = []; const fn = async ms => { waits.push(ms); }; fn.waits = waits; return fn; };
const AT = '2026-12-02 01:37:00';

test('L283 write: price, stock and the "price checked" date only, never a picture; legacy and native columns; every UPDATE guarded by retailer', async () => {
  const env = writeWorld();
  for (const aw of [1, 2, 3, 5, 6]) addLegacy(env.DB_CGW, { aw, date: '2026-11-01 00:00:00' });
  addLegacy(env.DB_CGW, { aw: 4, date: '2026-12-01 00:00:00' });
  addLegacy(env.DB_CGW, { aw: 7, retailer: 'Someone Else' });
  for (const aw of [1, 2, 3]) addNative(env.DB_AGW, { aw, date: '2026-11-01 00:00:00' });
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }, { aw: 2, stock: 0 }, { aw: 3 }, { aw: 4 }, { aw: 6, price: 100 }, { aw: 7, price: 1 }] }]);
  const sleep = noSleep();
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: sleep });
  assert.equal(r.state, 'ok', r.message);
  assert.equal(r.mode, 'write');
  const c = env.DB_CGW;
  assert.equal(rowOf(c, 1).price, 12);
  assert.equal(rowOf(c, 1).updated_at, AT);
  assert.equal(rowOf(c, 2).stock_status, '0', 'the shop\'s own word, as the PC refresh writes it');
  assert.equal(rowOf(c, 2).updated_at, AT);
  assert.equal(rowOf(c, 3).updated_at, AT, 'confirmed, date older than 7 days: the date only');
  assert.equal(rowOf(c, 3).price, 10);
  assert.equal(rowOf(c, 4).updated_at, '2026-12-01 00:00:00', 'checked yesterday: not written');
  assert.equal(rowOf(c, 5).is_active, 0, 'no longer in the feed: hidden');
  assert.equal(rowOf(c, 6).price, 10, 'a jump over 3 times is never applied');
  assert.equal(rowOf(c, 6).updated_at, '2026-11-01 00:00:00', 'and its date is not written (the price was not confirmed)');
  assert.equal(rowOf(c, 7).price, 10, 'another shop\'s row is never touched');
  for (const aw of [1, 2, 3, 4, 5, 6]) assert.equal(rowOf(c, aw).image_url, `https://img.example/${aw}.jpg`, 'never a picture');
  const g = env.DB_AGW;
  assert.equal(rowOf(g, 1).price, 12);
  assert.equal(rowOf(g, 1).updated_at, AT, 'native: updated_at goes with a price change (as the bol.com refresh)');
  assert.equal(rowOf(g, 1).last_seen_at, AT);
  assert.equal(rowOf(g, 2).in_stock, 0);
  assert.equal(rowOf(g, 2).last_seen_at, AT);
  assert.equal(rowOf(g, 2).updated_at, '2026-10-01 00:00:00', 'no price change: updated_at stays');
  assert.equal(rowOf(g, 3).last_seen_at, AT);
  for (const aw of [1, 2, 3]) assert.equal(rowOf(g, aw).image_url, `https://img.example/${aw}.jpg`);
  for (const s of FEED_SITES) {
    for (const w of siteWrites(env[s.binding])) {
      assert.match(w.text, /^UPDATE products SET /, s.code + ': only UPDATE');
      assert.match(w.text, /WHERE id (=|IN) [^]*AND \+?retailer IN \(\?(, \?)*\) AND \+?is_active = 1$/, s.code + ': retailer guard');
      assert.doesNotMatch(w.text, /image_url|currency|images/, s.code + ': never a picture or a currency');
      assert.ok(w.args.length <= MAX_BINDS, s.code + ': at most 92 values');
    }
  }
  assert.ok(siteWrites(c).every(w => w.args.slice(-1)[0] === 'Coes'), 'the shop name bound in every UPDATE');
  const plan = env.SALES_DB.sql.prepare("SELECT * FROM feed_refresh_plan WHERE site = 'cgw'").get();
  assert.deepEqual([plan.applied, plan.price, plan.image, plan.to_out, plan.to_in, plan.hides, plan.big_price, plan.date_bumps], [1, 1, 0, 1, 0, 1, 1, 1]);
  assert.ok(plan.writes > 0);
  const hidden = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_hidden').all();
  assert.equal(hidden.length, 1);
  assert.deepEqual([hidden[0].site, hidden[0].product_id, hidden[0].feed_id, hidden[0].retailer, hidden[0].old_date], ['cgw', rowOf(c, 5).id, 114093, 'Coes', '2026-11-01 00:00:00']);
  const run = runsOf(env).pop();
  assert.equal(run.mode, 'write');
  assert.match(run.message, /night budget \d+ of 1000000/);
  const budget = JSON.parse(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'budget'").get().value);
  assert.equal(budget.total, 1000000);
  assert.ok(budget.used > 0 && budget.used === plan.writes + env.SALES_DB.sql.prepare("SELECT SUM(writes) AS w FROM feed_refresh_plan WHERE site = 'agw'").get().w);
  assert.equal(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'mode'").get().value, 'write');
  assert.equal(sleep.waits.length, 0);
  // The same night again: the cycle is done, nothing written twice.
  const before = siteWrites(c).length;
  const r2 = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T02:37:00Z').now, sleepFn: sleep });
  assert.equal(r2.state, 'held');
  assert.equal(siteWrites(c).length, before);
});

test('L283 write: the rehearsal is unchanged (also with the phase 2 tables): nothing applied, no site write; L292: no picture counted', async () => {
  const env = writeWorld({ REFRESH_MODE: 'rehearsal' });
  for (const aw of [1, 2, 3]) addLegacy(env.DB_CGW, { aw });
  const before = productsOf(env.DB_CGW);
  const r = await refreshRun(env, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }, { aw: 2 }] }]).fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(r.mode, 'rehearsal');
  assert.equal(productsOf(env.DB_CGW), before);
  assert.equal(siteWrites(env.DB_CGW).length, 0);
  const plan = env.SALES_DB.sql.prepare("SELECT * FROM feed_refresh_plan WHERE site = 'cgw'").get();
  // L292: the rehearsal now shows exactly what the write would do: a picture is never counted (never written, L283).
  assert.deepEqual([plan.applied, plan.price, plan.image, plan.hides], [0, 1, 0, 1], 'the rehearsal counts no picture changes');
  assert.equal(env.SALES_DB.sql.prepare('SELECT COUNT(*) AS n FROM feed_refresh_hidden').get().n, 0);
  assert.equal(runsOf(env).pop().mode, 'rehearsal');
});

test('L283: an unknown mode is held and recorded as it was given; write mode without migration 0002 writes nothing', async () => {
  for (const mode of ['apply', 'Write', 'write; DROP']) {
    const env = writeWorld({ REFRESH_MODE: mode });
    addLegacy(env.DB_CGW, { aw: 1 });
    const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]);
    const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now });
    assert.equal(r.state, 'held', mode);
    assert.equal(A.calls.length, 0);
    assert.equal(siteWrites(env.DB_CGW).length, 0);
    assert.match(runsOf(env).pop().mode, /^[A-Za-z0-9_-]+$/);
  }
  assert.deepEqual(MODES, ['rehearsal', 'write']);
  const env = world();
  env.REFRESH_MODE = 'write';
  addLegacy(env.DB_CGW, { aw: 1 });
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]);
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(r.state, 'error');
  assert.match(r.message, /migration 0002/);
  assert.equal(A.calls.length, 0);
  assert.equal(siteWrites(env.DB_CGW).length, 0);
  // The kill switch still holds everything in write mode.
  const off = writeWorld();
  addLegacy(off.DB_CGW, { aw: 1 });
  off.SALES_DB.sql.prepare("UPDATE feed_refresh_meta SET value = '0' WHERE key = 'enabled'").run();
  const B = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]);
  assert.equal((await refreshRun(off, { fetchFn: B.fetch, now: clock('2026-12-02T01:37:00Z').now })).state, 'held');
  assert.equal(B.calls.length, 0);
  assert.equal(siteWrites(off.DB_CGW).length, 0);
  // And the night window.
  const day = writeWorld();
  addLegacy(day.DB_CGW, { aw: 1 });
  const C = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]);
  assert.equal((await refreshRun(day, { fetchFn: C.fetch, now: clock('2026-12-02T12:37:00Z').now })).state, 'held');
  assert.equal(C.calls.length + day.DB_CGW.log.length, 0);
});

test('L283: one shop on one site is done by ONE feed per cycle; later feeds are "duplicate" and change nothing (both modes); a shop with several feeds hides nothing', async () => {
  for (const mode of ['write', 'rehearsal']) {
    const env = writeWorld({ REFRESH_MODE: mode });
    for (const aw of [1, 2, 3]) addLegacy(env.DB_CGW, { aw, retailer: 'Pneus - BE' });
    const feed = rows => ({ adv: 93972, name: 'Pneus - BE', rows });
    const A = awinWith([{ fid: 93972, ...feed([{ aw: 1, price: 12 }, { aw: 2 }]) }, { fid: 112042, ...feed([{ aw: 1, price: 13 }, { aw: 2 }]) }, { fid: 112049, ...feed([{ aw: 1, price: 14 }]) }]);
    const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
    assert.equal(r.feedsDone, 3, mode);
    const plan = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_plan').all();
    assert.deepEqual(plan.map(p => p.feed_id), [93972], mode + ': counted once');
    const states = Object.fromEntries(env.SALES_DB.sql.prepare('SELECT feed_id, state, message FROM feed_refresh_feeds').all().map(f => [f.feed_id, f]));
    assert.equal(states[112042].state, 'duplicate');
    assert.equal(states[112049].state, 'duplicate');
    assert.match(states[112042].message, /cgw by feed 93972/);
    if (mode === 'write') {
      assert.equal(rowOf(env.DB_CGW, 1).price, 12, 'the first feed only');
      assert.equal(rowOf(env.DB_CGW, 3).is_active, 1, 'not hidden: the shop has 3 feeds');
      assert.match(states[93972].message, /1 not hidden \(the shop has several feeds\)/);
      assert.equal(env.SALES_DB.sql.prepare('SELECT COUNT(*) AS n FROM feed_refresh_hidden').get().n, 0);
    } else {
      assert.equal(siteWrites(env.DB_CGW).length, 0);
    }
  }
  assert.deepEqual([...multiFeeds([{ fid: 1, adv: 5, name: 'A Shop' }, { fid: 2, adv: 5, name: 'A Shop FR' }, { fid: 3, adv: 6, name: 'Other' }, { fid: 4, adv: 7, name: 'other' }])].sort(), [1, 2, 3, 4]);
  assert.deepEqual([...multiFeeds([{ fid: 1, adv: 5, name: 'A Shop' }, { fid: 3, adv: 6, name: 'Other' }])], []);
});

test('L283: the night write budget stops the cycle; the rest goes first the next night, and only the differences are left', async () => {
  const env = writeWorld({ FEED_WRITE_BUDGET: '10000' });
  const N = 4000;
  const ins = env.DB_CGW.sql.prepare(`INSERT INTO products (awin_product_id, retailer, site_category, product_name, price, currency, stock_status, image_url, affiliate_url, is_active, created_at, updated_at)
    VALUES (?, 'Coes', 'Tools', 'P', 10, 'GBP', 'in stock', 'https://img.example/x.jpg', 'https://www.awin1.com/cread.php?x', 1, '2026-10-01 00:00:00', '2026-11-30 00:00:00')`);
  env.DB_CGW.sql.exec('BEGIN');
  for (let aw = 1; aw <= N; aw++) ins.run(String(aw));
  env.DB_CGW.sql.exec('COMMIT');
  addLegacy(env.DB_CGW, { aw: 'R1', retailer: 'Reidl' });
  const A = awinWith([
    { fid: 114093, adv: 30645, name: 'Coes', rows: Array.from({ length: N }, (_, i) => ({ aw: i + 1, price: 12 })) },
    { fid: 999, adv: 888, name: 'Reidl', rows: [{ aw: 'R1', price: 15 }] }
  ]);
  const sleep = noSleep();
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: sleep });
  const changed = () => env.DB_CGW.sql.prepare("SELECT COUNT(*) AS n FROM products WHERE retailer = 'Coes' AND price = 12").get().n;
  const first = changed();
  const cost = siteCosts(env.DB_CGW.sql.prepare("SELECT name, sql FROM sqlite_master WHERE type IN ('index', 'trigger') AND tbl_name = 'products'").all(), 'legacy').price;
  assert.equal(cost, 3, 'legacy fixture: the row + the search trigger (L59)');
  assert.equal(first, Math.floor(10000 / cost));
  assert.match(r.message, /night budget 9999 of 10000: used up/);
  assert.equal(r.feedsLeft, 2, 'the Coes feed stays first in line, Reidl was not reached');
  assert.equal(rowOf(env.DB_CGW, 'R1').price, 10);
  const f = env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_feeds WHERE feed_id = 114093').get();
  assert.equal(f.state, 'budget');
  assert.equal(f.rows_last, N, 'a good read: its size is kept for L168');
  const callsNight1 = A.calls.length;
  // 02:37 the same night: held, no Awin call, nothing written.
  const r2 = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T02:37:00Z').now, sleepFn: sleep });
  assert.equal(r2.state, 'held');
  assert.match(r2.message, /write budget of the night used \(9999 of 10000/);
  assert.equal(A.calls.length, callsNight1);
  assert.equal(changed(), first);
  // The next night: the unread feeds first, the rest of Coes written, then Reidl.
  const r3 = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-03T01:37:00Z').now, sleepFn: sleep });
  assert.equal(r3.state, 'ok', r3.message);
  const cycle = JSON.parse(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'cycle'").get().value);
  assert.deepEqual(cycle.queue.map(j => j.fid), [114093, 999]);
  assert.equal(changed(), N);
  assert.equal(rowOf(env.DB_CGW, 'R1').price, 15);
  const plans = env.SALES_DB.sql.prepare("SELECT cycle_at, price, applied FROM feed_refresh_plan WHERE feed_id = 114093 ORDER BY cycle_at").all();
  assert.deepEqual(plans.map(p => [p.price, p.applied]), [[first, 1], [N - first, 1]], 'each night records what it wrote');
  // The range of the setting.
  assert.equal(settingsOf({}).writeBudget, WRITE_BUDGET.def);
  assert.equal(settingsOf({ FEED_WRITE_BUDGET: '5' }).writeBudget, 10000);
  assert.equal(settingsOf({ FEED_WRITE_BUDGET: '99000000' }).writeBudget, 5000000);
  assert.equal(settingsOf({ FEED_WRITE_BUDGET: '1.500.000' }).writeBudget, 1500000);
  assert.equal(settingsOf({ FEED_WRITE_BUDGET: 'lots' }).writeBudget, WRITE_BUDGET.def);
});

const OVERLOADED = 'D1_ERROR: D1 DB is overloaded. Requests queued for too long.';
function failingBatches(db, times) {
  const real = db.batch.bind(db);
  db.failures = 0;
  db.batch = async list => { if (db.failures < times) { db.failures++; throw new Error(OVERLOADED); } return real(list); };
}

test('L283: an overloaded D1 is waited for 2 s and the batch tried once more', async () => {
  const env = writeWorld();
  addLegacy(env.DB_CGW, { aw: 1 });
  failingBatches(env.DB_CGW, 1);
  const sleep = noSleep();
  const r = await refreshRun(env, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]).fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: sleep });
  assert.equal(r.state, 'ok');
  assert.deepEqual(sleep.waits, [BUSY_WAIT_MS]);
  assert.equal(BUSY_WAIT_MS, 2000);
  assert.equal(rowOf(env.DB_CGW, 1).price, 12);
  assert.equal(env.SALES_DB.sql.prepare('SELECT state FROM feed_refresh_feeds').get().state, 'ok');
  assert.equal(isBusy(new Error('too many SQL variables')), false);
  assert.equal(isBusy(new Error(OVERLOADED)), true);
});

test('L283: overloaded twice: that site is left alone for the rest of the run, the feed is an error, the other sites are written', async () => {
  const env = writeWorld();
  addLegacy(env.DB_CGW, { aw: 1 });
  addLegacy(env.DB_CGW, { aw: 'R1', retailer: 'Reidl' });
  addNative(env.DB_AGW, { aw: 1 });
  failingBatches(env.DB_CGW, 2);
  const sleep = noSleep();
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }, { fid: 999, adv: 888, name: 'Reidl', rows: [{ aw: 'R1', price: 15 }] }]);
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: sleep });
  assert.equal(r.state, 'ok', 'the run goes on');
  assert.deepEqual(sleep.waits, [BUSY_WAIT_MS], 'one wait, one more try, then stop');
  assert.equal(rowOf(env.DB_CGW, 1).price, 10);
  assert.equal(rowOf(env.DB_AGW, 1).price, 12, 'the other site is written');
  assert.equal(rowOf(env.DB_CGW, 'R1').price, 10, 'the later feed does not write to the stopped site in this run');
  const feeds = Object.fromEntries(env.SALES_DB.sql.prepare('SELECT feed_id, state, message FROM feed_refresh_feeds').all().map(f => [f.feed_id, f]));
  assert.equal(feeds[114093].state, 'error');
  assert.match(feeds[114093].message, /cgw: 0 of 1 statements written, then stopped \(D1 busy twice/);
  assert.equal(feeds[999].state, 'error');
  assert.match(feeds[999].message, /cgw: not written \(D1 busy or failed earlier in this run\)/);
  assert.equal(env.DB_CGW.failures, 2);
  const plan = env.SALES_DB.sql.prepare("SELECT * FROM feed_refresh_plan WHERE site = 'cgw'").get();
  assert.deepEqual([plan.applied, plan.price, plan.writes], [1, 0, 0], 'the report says what was really written: nothing');
});

test('L283 write: held (L168), stale (L39) and unsafe (half missing) feeds write nothing that the planner did not decide', async () => {
  // held: far fewer products than last time
  const held = writeWorld();
  for (let aw = 1; aw <= 10; aw++) addLegacy(held.DB_CGW, { aw });
  held.SALES_DB.sql.prepare("INSERT INTO feed_refresh_feeds (network, feed_id, rows_last, state) VALUES ('awin', 114093, 10, 'ok')").run();
  await refreshRun(held, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }, { aw: 2 }, { aw: 3 }] }]).fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(held.SALES_DB.sql.prepare('SELECT state FROM feed_refresh_feeds').get().state, 'held');
  assert.equal(siteWrites(held.DB_CGW).length, 0);
  // stale: products older than 30 days
  const stale = writeWorld();
  for (const aw of [1, 2]) addLegacy(stale.DB_CGW, { aw, date: '2026-10-01 00:00:00' });
  await refreshRun(stale, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', updated: '2026-10-15 00:00:00', rows: [{ aw: 1, price: 12 }] }]).fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(stale.SALES_DB.sql.prepare('SELECT state FROM feed_refresh_feeds').get().state, 'stale');
  assert.equal(siteWrites(stale.DB_CGW).length, 0);
  const sp = stale.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_plan').get();
  assert.deepEqual([sp.stale, sp.applied, sp.price, sp.hides, sp.date_bumps, sp.writes], [1, 1, 0, 0, 0, 0]);
  // unsafe: 120 active, the feed has 40: prices are written, nothing is hidden
  const unsafe = writeWorld();
  for (let aw = 1; aw <= 120; aw++) addLegacy(unsafe.DB_CGW, { aw, date: '2026-12-01 00:00:00' });
  await refreshRun(unsafe, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: Array.from({ length: 40 }, (_, i) => ({ aw: i + 1, price: 11 })) }]).fetch, now: clock('2026-12-02T01:37:00Z').now });
  assert.equal(unsafe.DB_CGW.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE is_active = 0').get().n, 0);
  assert.equal(unsafe.DB_CGW.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE price = 11').get().n, 40);
  assert.equal(unsafe.SALES_DB.sql.prepare('SELECT COUNT(*) AS n FROM feed_refresh_hidden').get().n, 0);
  assert.equal(unsafe.SALES_DB.sql.prepare('SELECT safe FROM feed_refresh_plan').get().safe, 0);
});

test('L283 write: the time limit leaves the feed in line, the next run of the night goes on with it', async () => {
  const env = writeWorld();
  addLegacy(env.DB_CGW, { aw: 1 });
  const c = clock('2026-12-02T01:37:00Z');
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]);
  let slow = true;
  const fetchFn = async url => { const res = await A.fetch(url); if (url.includes('/fid/') && slow) { slow = false; c.tick(800e3); } return res; };
  const r = await refreshRun(env, { fetchFn, now: c.now, sleepFn: noSleep() });
  assert.equal(rowOf(env.DB_CGW, 1).price, 10, 'past the hard limit: no batch started');
  assert.equal(r.feedsLeft, 1);
  assert.match(env.SALES_DB.sql.prepare('SELECT message FROM feed_refresh_feeds').get().message, /time limit after 0 of 1/);
  c.tick(3600e3);
  const r2 = await refreshRun(env, { fetchFn, now: c.now, sleepFn: noSleep() });
  assert.equal(r2.feedsLeft, 0);
  assert.equal(rowOf(env.DB_CGW, 1).price, 12);
});

test('L283: the statements of a plan: only changed columns, the retailer guard, at most 92 values, never a picture', () => {
  const rows = Array.from({ length: 300 }, (_, i) => row(i + 1, { site_date: '2026-11-01 00:00:00', retailer: 'Coes' }));
  rows.push(row(301, { retailer: 'COES' }), row(302, { price: 10 }));
  const feed = feedOf([...Array.from({ length: 300 }, (_, i) => fp(i + 1, { image: `https://img.example/other-${i}.jpg` })), fp(301, { price: 9, image: 'https://x/new.jpg' }), fp(302, { price: 50 })]);
  for (const layout of ['legacy', 'native']) {
    const plan = planWrite({ rows, feed, indexRows: [], layout, now: NOW, maxWrites: 1e9 });
    assert.equal(plan.changes.length, 1, 'only 301 (its price): a new picture alone is never a change in write mode');
    const st = writeStatements({ layout, names: ['Coes', 'COES'], plan, at: AT });
    for (const s of st) {
      assert.ok(s.binds.length <= MAX_BINDS, `${layout} ${s.kind}: ${s.binds.length} values`);
      assert.doesNotMatch(s.sql, /image_url|currency|INSERT|DELETE/);
      assert.match(s.sql, s.kind === 'change' ? /AND retailer IN \(\?, \?\) AND is_active = 1$/ : /AND \+retailer IN \(\?, \?\) AND \+is_active = 1$/);
      assert.equal((s.sql.match(/\?/g) || []).length, s.binds.length);
    }
    const ch = st.find(s => s.kind === 'change');
    assert.equal(ch.sql, layout === 'legacy'
      ? 'UPDATE products SET price = ?, updated_at = ? WHERE id = ? AND retailer IN (?, ?) AND is_active = 1'
      : 'UPDATE products SET price = ?, updated_at = ?, last_seen_at = ? WHERE id = ? AND retailer IN (?, ?) AND is_active = 1');
    assert.equal(st.filter(s => s.kind === 'date').reduce((a, s) => a + s.rows, 0), 300);
    assert.ok(st.filter(s => s.kind === 'date').every(s => s.sql.startsWith(`UPDATE products SET ${layout === 'legacy' ? 'updated_at' : 'last_seen_at'} = ? WHERE id IN (`)));
    assert.equal(plan.bigPrice, 1);
    assert.ok(plan.noDate.has(302), 'a 5x jump: no date');
  }
  assert.throws(() => writeStatements({ layout: 'legacy', names: [], plan: { changes: [], dateIds: [], hideIds: [], noDate: new Set(), costs: {} }, at: AT }), /retailer names/);
  assert.equal(STATEMENTS_PER_BATCH, 50);
  // Native write costs count in_stock and last_seen_at like the older names (an index that holds them is written too).
  const nat = siteCosts([{ sql: 'CREATE INDEX a ON products (is_active, category_slug, retailer, last_seen_at, in_stock, brand, price, gtin)' }], 'native');
  assert.deepEqual([nat.price, nat.stock_status, nat.date, nat.image_url], [2, 2, 2, 2]);
});

test('L283: runWrites counts only what D1 accepted, and stops after the second busy answer', async () => {
  const db = fakeD1(LEGACY, 'cgw');
  for (let aw = 1; aw <= 120; aw++) addLegacy(db, { aw });
  const st = Array.from({ length: 120 }, (_, i) => ({ kind: 'change', sql: 'UPDATE products SET price = ? WHERE id = ? AND retailer IN (?) AND is_active = 1', binds: [20, i + 1, 'Coes'], rows: 1, cost: 3, price: 1, toOut: 0, toIn: 0 }));
  let calls = 0;
  const real = db.batch.bind(db);
  db.batch = async list => { calls++; if (calls >= 2) throw new Error(OVERLOADED); return real(list); };
  const sleep = noSleep();
  const w = await runWrites(db, st, { sleep });
  assert.equal(w.applied.statements, 50);
  assert.equal(w.applied.price, 50);
  assert.equal(w.applied.writes, 150);
  assert.match(w.error, /D1 busy twice/);
  assert.equal(calls, 3, 'first batch, second batch, its one more try');
  assert.equal(db.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE price = 20').get().n, 50);
});

// ================================================================ L283: the nightly hide limit, and the way back ======
import { HIDE_LIMIT } from '../../src/feed-refresh.js';
import * as unhide from '../../tools/feed-refresh-unhide.mjs';
import { mkdtempSync, writeFileSync as writeFile, readFileSync as readFile } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { execFileSync } from 'node:child_process';

test('L283: the night hide limit stops the hides, never the price, stock and date writes; 0 hides nothing', async () => {
  const env = writeWorld({ FEED_HIDE_LIMIT: '2' });
  for (let aw = 1; aw <= 8; aw++) addLegacy(env.DB_CGW, { aw });
  addNative(env.DB_AGW, { aw: 50 });
  addNative(env.DB_AGW, { aw: 51 });
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }, { aw: 2, price: 12 }, { aw: 3 }, { aw: 50, price: 12 }] }]);
  const r = await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
  assert.equal(r.state, 'ok', r.message);
  const hiddenCgw = env.DB_CGW.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE is_active = 0').get().n;
  const hiddenAgw = env.DB_AGW.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE is_active = 0').get().n;
  assert.equal(hiddenCgw + hiddenAgw, 2, 'the limit of the night across the sites');
  assert.equal(rowOf(env.DB_CGW, 1).price, 12);
  assert.equal(rowOf(env.DB_CGW, 2).price, 12);
  assert.equal(rowOf(env.DB_AGW, 50).price, 12, 'prices still written after the limit');
  assert.equal(env.SALES_DB.sql.prepare('SELECT COUNT(*) AS n FROM feed_refresh_hidden').get().n, 2, 'only what was hidden is recorded');
  const msg = env.SALES_DB.sql.prepare('SELECT state, message FROM feed_refresh_feeds').get();
  assert.equal(msg.state, 'ok', 'waiting hides are not a problem');
  assert.match(msg.message, /to hide wait for the next night \(hide limit 2\)/);
  const b = JSON.parse(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'budget'").get().value);
  assert.deepEqual([b.hidden, b.hide_limit, b.hides_out], [2, 2, true]);
  assert.match(runsOf(env).pop().message, /hidden 2 of 2: the rest waits for the next night/);
  // 0 = hide nothing
  const none = writeWorld({ FEED_HIDE_LIMIT: '0' });
  for (let aw = 1; aw <= 3; aw++) addLegacy(none.DB_CGW, { aw });
  await refreshRun(none, { fetchFn: awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 12 }] }]).fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
  assert.equal(none.DB_CGW.sql.prepare('SELECT COUNT(*) AS n FROM products WHERE is_active = 0').get().n, 0);
  assert.equal(rowOf(none.DB_CGW, 1).price, 12);
  assert.deepEqual([settingsOf({}).hideLimit, settingsOf({ FEED_HIDE_LIMIT: '0' }).hideLimit, settingsOf({ FEED_HIDE_LIMIT: '-5' }).hideLimit,
    settingsOf({ FEED_HIDE_LIMIT: '999999' }).hideLimit, settingsOf({ FEED_HIDE_LIMIT: 'x' }).hideLimit], [20000, 0, 0, 200000, 20000]);
  assert.deepEqual(HIDE_LIMIT, { def: 20000, min: 0, max: 200000 });
  // planWrite: the limit cuts the hides only, and is not a budget stop
  const rows = [row(1), row(2), row(3), row(4)];
  const p = planWrite({ rows, feed: feedOf([fp(1, { price: 11 })]), indexRows: [], layout: 'legacy', now: NOW, maxWrites: 1e9, maxHides: 1 });
  assert.deepEqual([p.changes.length, p.hideIds.length, p.hidesWaiting, p.budgetOut], [1, 1, 2, false]);
});

// A site with rows the Worker hid at HID (updated_at = HID), and their records as feed_refresh_hidden has them.
const HID = '2026-12-05 01:40:00';
function hiddenSite() {
  const db = fakeD1(LEGACY, 'cgw');
  const add = (aw, o) => addLegacy(db, { aw, active: 0, date: HID, ...o });
  add(1, {});                                     // shown again
  add(2, { retailer: 'Other' });                  // another shop name now: left alone
  add(3, { active: 1 });                          // already shown by someone else: left alone
  add(4, { date: '2026-12-06 09:00:00' });        // changed since (another date): left alone
  add(6, { retailer: "O'Neill" });                // a name with an apostrophe: shown again
  const idOf = aw => rowOf(db, aw).id;
  const records = [
    { site: 'cgw', product_id: idOf(1), retailer: 'Coes', hidden_at: HID, old_date: '2026-11-01 00:00:00' },
    { site: 'cgw', product_id: idOf(2), retailer: 'Coes', hidden_at: HID, old_date: '2026-11-01 00:00:00' },
    { site: 'cgw', product_id: idOf(3), retailer: 'Coes', hidden_at: HID, old_date: '2026-11-01 00:00:00' },
    { site: 'cgw', product_id: idOf(4), retailer: 'Coes', hidden_at: HID, old_date: '2026-11-01 00:00:00' },
    { site: 'cgw', product_id: 99999, retailer: 'Coes', hidden_at: HID, old_date: '2026-11-01 00:00:00' }, // row deleted since
    { site: 'cgw', product_id: idOf(6), retailer: "O'Neill", hidden_at: HID, old_date: null }
  ];
  return { db, records, idOf };
}
const readRows = (db, layout, records) => unhide.selectSql(layout, records.map(r => r.product_id)).flatMap(sql => db.sql.prepare(sql).all().map(x => ({ ...x })));

test('L283 unhide: only recorded rows still hidden, with the recorded shop name and the date the Worker wrote; their old date back', () => {
  const { db, records, idOf } = hiddenSite();
  const p = unhide.planFiles({ site: 'cgw', cycle: '2026-12-05 01:37:00', at: '2026-12-12 10:00:00', records, rows: readRows(db, 'legacy', records) });
  assert.equal(p.eligible, 2);
  assert.deepEqual(p.left, { gone: 1, active: 1, retailer: 1, date: 1 });
  const before = Object.fromEntries([2, 3, 4].map(aw => [aw, JSON.stringify(rowOf(db, aw))]));
  for (const f of p.files) db.sql.exec(f.unhide.text);
  assert.deepEqual([rowOf(db, 1).is_active, rowOf(db, 1).updated_at], [1, '2026-11-01 00:00:00']);
  assert.deepEqual([rowOf(db, 6).is_active, rowOf(db, 6).updated_at], [1, null], 'no old date on the older layout: empty again');
  for (const aw of [2, 3, 4]) assert.equal(JSON.stringify(rowOf(db, aw)), before[aw], `row ${aw} left alone`);
  for (const f of p.files) for (const line of f.unhide.text.trim().split('\n')) {
    assert.match(line, /^UPDATE products SET is_active = 1, updated_at = CASE id .* END WHERE id IN \([\d, ]+\) AND is_active = 0 AND retailer = '.*' AND updated_at = '2026-12-05 01:40:00';$/);
    assert.doesNotMatch(line, /image_url|price|currency|DELETE|INSERT/);
  }
  // The undo hides exactly those rows again, with the date of the hide.
  for (const f of p.files) db.sql.exec(f.undo.text);
  assert.deepEqual([rowOf(db, 1).is_active, rowOf(db, 1).updated_at, rowOf(db, 6).is_active], [0, HID, 0]);
  assert.equal(idOf(1) > 0, true);
});

test('L283 unhide: the WHERE of every UPDATE guards too: a row changed between the plan and the write is left alone', () => {
  const { db, records } = hiddenSite();
  const rows = readRows(db, 'legacy', records);
  const p = unhide.planFiles({ site: 'cgw', cycle: '2026-12-05 01:37:00', at: '2026-12-12 10:00:00', records, rows });
  // After the plan: row 1 is imported again under another name, row 6 gets a new date from an import.
  db.sql.prepare("UPDATE products SET retailer = 'Coes UK' WHERE awin_product_id = '1'").run();
  db.sql.prepare("UPDATE products SET updated_at = '2026-12-12 09:59:00' WHERE awin_product_id = '6'").run();
  for (const f of p.files) db.sql.exec(f.unhide.text);
  assert.equal(rowOf(db, 1).is_active, 0);
  assert.equal(rowOf(db, 6).is_active, 0);
  // The new layout: last_seen_at, and a row without an old date keeps the date it has.
  const n = fakeD1(NATIVE, 'agw');
  addNative(n, { aw: 7, date: HID });
  addNative(n, { aw: 8, date: HID });
  n.sql.prepare('UPDATE products SET is_active = 0').run();
  const recs = [{ site: 'agw', product_id: rowOf(n, 7).id, retailer: 'Coes', hidden_at: HID, old_date: '2026-11-20 00:00:00' },
    { site: 'agw', product_id: rowOf(n, 8).id, retailer: 'Coes', hidden_at: HID, old_date: null }];
  const pn = unhide.planFiles({ site: 'agw', cycle: '2026-12-05 01:37:00', at: '2026-12-12 10:00:00', records: recs, rows: readRows(n, 'native', recs) });
  for (const f of pn.files) n.sql.exec(f.unhide.text);
  assert.deepEqual([rowOf(n, 7).is_active, rowOf(n, 7).last_seen_at, rowOf(n, 8).is_active, rowOf(n, 8).last_seen_at], [1, '2026-11-20 00:00:00', 1, HID]);
  assert.match(pn.files[0].unhide.text, /AND last_seen_at = '2026-12-05 01:40:00';/);
});

test('L283 unhide: at most 50 statements a file and 90 ids a statement; the shown and undo files hold the same rows; the CLI', () => {
  const N = 5000;
  const records = Array.from({ length: N }, (_, i) => ({ site: 'mgw', product_id: i + 1, retailer: i % 2 ? 'A' : 'B', hidden_at: HID, old_date: '2026-11-01 00:00:00' }));
  const rows = records.map(r => ({ id: r.product_id, retailer: r.retailer, is_active: 0, d: HID }));
  const p = unhide.planFiles({ site: 'mgw', cycle: '2026-12-05 01:37:00', at: '2026-12-12 10:00:00', records, rows });
  assert.equal(p.eligible, N);
  assert.equal(p.files.reduce((a, f) => a + f.rows, 0), N);
  for (const f of p.files) {
    const lines = f.unhide.text.trim().split('\n');
    assert.ok(lines.length <= unhide.STATEMENTS_PER_FILE);
    for (const l of lines) assert.ok(l.match(/WHERE id IN \(([^)]*)\)/)[1].split(',').length <= unhide.IDS_PER_STATEMENT);
    const shownIds = [...f.shown.text.matchAll(/product_id IN \(([^)]*)\)/g)].flatMap(m => m[1].split(', ').map(Number)).sort((a, b) => a - b);
    const unhideIds = [...f.unhide.text.matchAll(/WHERE id IN \(([^)]*)\)/g)].flatMap(m => m[1].split(', ').map(Number)).sort((a, b) => a - b);
    assert.deepEqual(shownIds, unhideIds);
  }
  assert.throws(() => unhide.recordsSql("2026-12-05'; DROP"), /bad cycle/);
  assert.throws(() => unhide.recordsSql('2026-12-05 01:37:00', ['xyz']), /unknown site/);
  assert.equal(unhide.recordsSql('2026-12-05 01:37:00', ['cgw', 'agw']),
    "SELECT site, product_id, retailer, hidden_at, old_date FROM feed_refresh_hidden WHERE cycle_at = '2026-12-05 01:37:00' AND shown_at IS NULL AND site IN ('cgw', 'agw') ORDER BY site, product_id");
  assert.ok(unhide.selectSql('legacy', Array.from({ length: 900 }, (_, i) => i + 1)).length === 3);
  assert.doesNotMatch(unhide.selectSql('native', [1, 2, '3; DROP'])[0], /DROP/);
  // The CLI as the setup tool runs it: wrangler's --json answers in files, the SQL files and a JSON summary out.
  const dir = mkdtempSync(joinPath(tmpdir(), 'gw-unhide-'));
  const { db, records: recs } = hiddenSite();
  writeFile(joinPath(dir, 'records.txt'), 'Executing on remote database gear-world-awin:\n' + JSON.stringify([{ results: recs, success: true }]));
  const sel = execFileSync(process.execPath, ['tools/feed-refresh-unhide.mjs', '--mode', 'select-sql', '--site', 'cgw', '--records', joinPath(dir, 'records.txt')], { encoding: 'utf8' }).trim().split('\n');
  writeFile(joinPath(dir, 'rows-1.txt'), JSON.stringify([{ results: sel.flatMap(s => db.sql.prepare(s).all().map(x => ({ ...x }))), success: true }]));
  const out = JSON.parse(execFileSync(process.execPath, ['tools/feed-refresh-unhide.mjs', '--mode', 'plan', '--site', 'cgw', '--cycle', '2026-12-05 01:37:00', '--at', '2026-12-12 10:00:00',
    '--records', joinPath(dir, 'records.txt'), '--rows', joinPath(dir, 'rows-1.txt'), '--out-dir', dir], { encoding: 'utf8' }));
  assert.deepEqual([out.site, out.database, out.eligible, out.left.retailer, out.files.length], ['cgw', 'construction-gear-customers', 2, 1, 1]);
  assert.match(readFile(joinPath(dir, out.files[0].shown), 'utf8'), /^UPDATE feed_refresh_hidden SET shown_at = '2026-12-12 10:00:00' WHERE site = 'cgw' AND cycle_at = '2026-12-05 01:37:00' AND shown_at IS NULL AND product_id IN \(/);
});

test('L283 unhide end to end: the Worker hides, the owner shows again, the next night does not hide it again', async () => {
  const env = writeWorld();
  for (const aw of [1, 2, 3, 4]) addLegacy(env.DB_CGW, { aw, date: '2026-11-01 00:00:00' });
  const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: [{ aw: 1 }, { aw: 2 }, { aw: 3 }] }]);
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
  assert.equal(rowOf(env.DB_CGW, 4).is_active, 0);
  const records = env.SALES_DB.sql.prepare(unhide.recordsSql('2026-12-02 01:37:00')).all().map(x => ({ ...x }));
  assert.equal(records.length, 1);
  const p = unhide.planFiles({ site: 'cgw', cycle: '2026-12-02 01:37:00', at: '2026-12-02 10:00:00', records, rows: readRows(env.DB_CGW, 'legacy', records) });
  for (const f of p.files) { env.DB_CGW.sql.exec(f.unhide.text); env.SALES_DB.sql.exec(f.shown.text); }
  assert.deepEqual([rowOf(env.DB_CGW, 4).is_active, rowOf(env.DB_CGW, 4).updated_at], [1, '2026-11-01 00:00:00']);
  assert.equal(env.SALES_DB.sql.prepare('SELECT shown_at FROM feed_refresh_hidden').get().shown_at, '2026-12-02 10:00:00');
  assert.equal(env.SALES_DB.sql.prepare(unhide.recordsSql('2026-12-02 01:37:00')).all().length, 0, 'shown once: not listed again');
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-03T01:37:00Z').now, sleepFn: noSleep() });
  assert.equal(rowOf(env.DB_CGW, 4).is_active, 1, 'the next night does not hide a row the owner showed again');
  assert.match(env.SALES_DB.sql.prepare('SELECT message FROM feed_refresh_feeds').get().message, /1 not hidden again \(shown again by the owner\)/);
});

// ================================================================ L292: memory (10 Dec 2026) =========================
// On the nights of 9 and 10 Dec 2026 Cloudflare stopped the Worker ("exceededMemory") at every feed of AliExpress UK
// (~215,000 active rows on 11 sites, all held at once with name and picture). These tests keep the new shape: ids before
// the feed, the full rows one site at a time after it, no name and no picture, and a row for every run that reads.

test('L292: no picture column from Awin; the rows SQL reads no name and no picture; the ids SQL reads only ids, page by page', () => {
  for (const c of core.IMAGE_COLUMNS) assert.ok(!AWIN_COLUMNS.includes(c), c);
  for (const c of ['merchant_name', 'aw_product_id', 'merchant_product_id', 'search_price', 'currency', 'in_stock', 'last_updated']) assert.ok(AWIN_COLUMNS.includes(c), c);
  for (const layout of ['legacy', 'native']) {
    assert.doesNotMatch(rowsSql(layout), /product_name|image_url|description|affiliate_url/);
  }
  assert.equal(idsSql('native'), `SELECT id, awin_product_id, merchant_product_id FROM products WHERE is_active = 1 AND retailer = ? AND awin_advertiser_id = ? AND id > ? ORDER BY id LIMIT ${PAGE_ROWS}`);
  // The older layout keeps idx_products_active out ("+is_active"): only the shop's rows are read, not every active row (L292).
  assert.equal(idsSql('legacy'), `SELECT id, awin_product_id, merchant_product_id FROM products WHERE +is_active = 1 AND retailer = ? AND id > ? ORDER BY id LIMIT ${PAGE_ROWS}`);
  assert.match(rowsSql('legacy'), /WHERE \+is_active = 1 AND retailer = \? AND id > \?/);
  assert.ok(MAX_SITE_ROWS >= 3 * 63383, 'room for the biggest shop of 10 Dec 2026 (AliExpress UK on TGW) three times');
});

test('L292: loadIds keeps no row, only the wanted keys and the row ids, page by page; over the limit the site is left out', async () => {
  const db = fakeD1(LEGACY, 'cgw');
  for (let aw = 1; aw <= PAGE_ROWS + 3; aw++) addLegacy(db, { aw });
  const want = { aw: new Set(), mid: new Set() };
  const got = await loadIds(db, ['Coes'], want, { layout: 'legacy' });
  assert.equal(got.tooMany, 0);
  assert.equal(got.ids.size, PAGE_ROWS + 3);
  assert.equal(want.aw.size, PAGE_ROWS + 3);
  assert.equal(db.log.length, 2);
  assert.ok(db.log.every(l => l.text === idsSql('legacy')));
  const small = await loadIds(db, ['Coes'], { aw: new Set(), mid: new Set() }, { max: 3, layout: 'legacy' });
  assert.deepEqual([small.ids, small.tooMany > 3], [null, true]);
  // loadRows with only: a row that was not among the ids is not read into the plan.
  const rows = await loadRows(db, 'legacy', ['Coes'], { only: new Set([1, 2]) });
  assert.deepEqual(rows.map(r => r.id), [1, 2]);
  assert.ok(rows.every(r => !('product_name' in r) && !('image_url' in r) && r.retailer === 'Coes'));
});

// A run against a big shop on three sites, with the order of every site query and of the feed's last bytes.
function orderedWorld(patch) {
  const env = writeWorld(patch);
  const seq = [];
  const kind = t => (t === idsSql('legacy') || t === idsSql('native') ? 'ids' : (/ AS site_date/.test(t) ? 'rows' : 'other'));
  for (const s of FEED_SITES) {
    const db = env[s.binding];
    const orig = db.prepare;
    const wrap = st => ({ ...st, bind: (...a) => wrap(st.bind(...a)), all: async () => { const r = await st.all(); seq.push([s.code, kind(st.text)]); if (db.afterAll) db.afterAll(st.text); return r; } });
    db.prepare = text => wrap(orig(text));
  }
  return { env, seq };
}
// The feed's gzip bytes handed out in small pieces; 'feed-end' when the reader has taken the last one.
function piecewise(bytes, seq, size = 256) {
  let i = 0;
  return new ReadableStream({ pull(c) { if (i >= bytes.length) { seq.push(['awin', 'feed-end']); c.close(); return; } c.enqueue(bytes.slice(i, i + size)); i += size; } });
}

for (const mode of ['rehearsal', 'write']) {
  test(`L292 ${mode}: the ids of every site before the feed, the full rows one site at a time after it; a row added in between is never planned or hidden`, async () => {
    const { env, seq } = orderedWorld({ REFRESH_MODE: mode });
    for (let aw = 1; aw <= 6; aw++) addLegacy(env.DB_CGW, { aw });
    addLegacy(env.DB_CGW, { aw: 7000 }); // not in the feed: hidden in write mode (one feed, safe)
    for (let aw = 1; aw <= 6; aw++) { addNative(env.DB_TGW, { aw }); addNative(env.DB_AGW, { aw }); }
    // An import adds a row to CGW right after CGW's ids were read (it is not in the feed).
    let added = false;
    env.DB_CGW.afterAll = text => { if (!added && text === idsSql('legacy')) { added = true; addLegacy(env.DB_CGW, { aw: 9999 }); } };
    const feedRows = []; for (let aw = 1; aw <= 3000; aw++) feedRows.push({ aw, price: aw <= 6 ? 12 : 10 });
    const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: feedRows }]);
    const fetchFn = async url => {
      const r = await A.fetch(url);
      if (!new URL(url).pathname.includes('/fid/')) return r;
      return new Response(piecewise(new Uint8Array(await r.arrayBuffer()), seq));
    };
    const r = await refreshRun(env, { fetchFn, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
    assert.equal(r.state, 'ok', r.message);
    const at = k => seq.findIndex(x => x[0] === k[0] && x[1] === k[1]);
    const ids = seq.filter(x => x[1] === 'ids'), rows = seq.filter(x => x[1] === 'rows');
    assert.deepEqual(ids.map(x => x[0]), ['cgw', 'tgw', 'agw']);
    assert.deepEqual(rows.map(x => x[0]), ['cgw', 'tgw', 'agw']);
    const end = at(['awin', 'feed-end']);
    assert.ok(end > 0, 'the feed was read to its end');
    assert.ok(seq.findLastIndex(x => x[1] === 'ids') < seq.findIndex(x => x[1] === 'rows'), 'every site gave its ids before any full row was read');
    assert.ok(seq.findIndex(x => x[1] === 'rows') > end, 'no full row was read before the end of the feed');
    // The row added after the ids is left for the next night: not planned, not hidden.
    assert.equal(rowOf(env.DB_CGW, 9999).is_active, 1);
    const plan = env.SALES_DB.sql.prepare("SELECT active, matched, price, image, hides FROM feed_refresh_plan WHERE site = 'cgw'").get();
    assert.deepEqual([plan.active, plan.matched, plan.price, plan.image], [7, 6, 6, 0]);
    assert.equal(plan.hides, 1);
    assert.equal(rowOf(env.DB_CGW, 7000).is_active, mode === 'write' ? 0 : 1);
    if (mode === 'write') {
      assert.deepEqual(env.SALES_DB.sql.prepare('SELECT product_id FROM feed_refresh_hidden').all().map(x => x.product_id), [rowOf(env.DB_CGW, 7000).id]);
      assert.equal(rowOf(env.DB_CGW, 1).price, 12);
      assert.equal(rowOf(env.DB_TGW, 1).price, 12);
    }
  });
}

test('L292: a run that reads has its row from the start ("running", with the feed it reads); a finished run completes the same row', async () => {
  const env = world();
  for (const aw of [1, 2]) addLegacy(env.DB_CGW, { aw });
  // Finished: one row, ok.
  await refreshRun(env, { fetchFn: fakeAwin({ feedRows: [{ aw: 1 }, { aw: 2 }] }).fetch, now: clock('2026-12-02T01:37:00Z').now });
  let runs = runsOf(env);
  assert.equal(runs.length, 1);
  assert.deepEqual([runs[0].state, runs[0].ok], ['ok', 1]);
  assert.doesNotMatch(runs[0].message, /not finished/);
  // Stopped while reading (as when Cloudflare stops it): a feed that never ends. The row says so, with the feed.
  const env2 = world();
  for (const aw of [1, 2]) addLegacy(env2.DB_CGW, { aw });
  const stall = async url => (new URL(url).pathname.startsWith('/datafeed/list/') ? new Response(LIST) : new Response(new ReadableStream({ pull() { return new Promise(() => {}); } })));
  refreshRun(env2, { fetchFn: stall, now: clock('2026-12-02T01:37:00Z').now });
  for (let i = 0; i < 1000 && !/Reading feed/.test(runsOf(env2)[0]?.message || ''); i++) await new Promise(resolve => setTimeout(resolve, 5));
  runs = runsOf(env2);
  assert.equal(runs.length, 1);
  assert.deepEqual([runs[0].state, runs[0].ok, runs[0].cycle_at], ['running', 0, '2026-12-02 01:37:00']);
  assert.ok(runs[0].message.startsWith(RUNNING_NOTE));
  assert.match(runs[0].message, /Reading feed 114093 \(Coes\)/);
  // Outside the night window nothing is started: one finished row, as before.
  const env3 = world();
  await refreshRun(env3, { fetchFn: stall, now: clock('2026-12-02T12:37:00Z').now });
  assert.deepEqual(runsOf(env3).map(x => x.state), ['held']);
});

test('L292: the feeds of one shop take the shop\'s places in the queue best first; other shops and unmeasured feeds keep their order', () => {
  const q = [{ fid: 115671, adv: 7035, name: 'AliExpress UK' }, { fid: 1, adv: 30645, name: 'Coes' }, { fid: 115675, adv: 7035, name: 'AliExpress UK' },
    { fid: 115677, adv: 7035, name: 'AliExpress UK' }, { fid: 2, adv: 9, name: 'Solo' }, { fid: 115678, adv: 7035, name: 'AliExpress UK' }];
  // The numbers of the rehearsal of 10 Dec 2026 (rows found on the 13 sites); 115678 was never measured.
  const best = new Map([[115671, 138], [115675, 161], [115677, 193540]]);
  const out = bestFirst(q, best);
  assert.deepEqual(out.map(j => j.fid), [115677, 1, 115675, 115671, 2, 115678]);
  assert.deepEqual(bestFirst(q, new Map()).map(j => j.fid), q.map(j => j.fid), 'no report yet: the list order');
  assert.equal(out.length, q.length);
});

test('L292: in a new cycle the feed that found the most rows claims the shop (L283: one feed per shop and site), the other is a duplicate', async () => {
  const env = writeWorld();
  for (let aw = 1; aw <= 5; aw++) addLegacy(env.DB_CGW, { aw });
  // The report of an earlier cycle: feed 500 (first in the Awin list) found 1 row, feed 600 found 5.
  env.SALES_DB.sql.exec(`INSERT INTO feed_refresh_plan (cycle_at, site, network, feed_id, merchant, active, matched) VALUES
    ('2026-12-01 01:37:00', 'cgw', 'awin', 500, 'Coes', 5, 1), ('2026-12-01 01:37:00', 'cgw', 'awin', 600, 'Coes', 5, 5)`);
  assert.deepEqual([...(await bestFeeds(env.SALES_DB)).entries()].sort(), [[500, 1], [600, 5]]);
  const A = awinWith([{ fid: 500, adv: 30645, name: 'Coes', rows: [{ aw: 1, price: 20 }] },
    { fid: 600, adv: 30645, name: 'Coes', rows: [1, 2, 3, 4, 5].map(aw => ({ aw, price: 15 })) }]);
  await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
  const states = Object.fromEntries(env.SALES_DB.sql.prepare('SELECT feed_id, state FROM feed_refresh_feeds').all().map(x => [x.feed_id, x.state]));
  assert.deepEqual(states, { 500: 'duplicate', 600: 'ok' });
  assert.deepEqual([1, 2, 3, 4, 5].map(aw => rowOf(env.DB_CGW, aw).price), [15, 15, 15, 15, 15]);
});

test('L292: the compact feed store gives the planner the same answers as feedProduct objects, never a picture', () => {
  const store = new FeedStore();
  const byAw = new FeedIndex(store);
  const items = [{ aw: '1', price: 12.5, currency: 'GBP', inStock: true, stockText: 'in stock', image: 'https://img.example/1.jpg' },
    { aw: '2', price: NaN, currency: 'EUR', inStock: false, stockText: '0' }, { aw: '3', price: 9, currency: 'GBP', inStock: null, stockText: '' }];
  for (const p of items) byAw.set(p.aw, store.add(p));
  assert.deepEqual(byAw.get('1'), { price: 12.5, currency: 'GBP', inStock: true, stockText: 'in stock', image: '' });
  assert.deepEqual(byAw.get('2'), { price: null, currency: 'EUR', inStock: false, stockText: '0', image: '' });
  assert.deepEqual(byAw.get('3'), { price: 9, currency: 'GBP', inStock: null, stockText: '', image: '' });
  assert.equal(byAw.get('4'), undefined);
  assert.deepEqual([byAw.has('1'), byAw.has('4'), byAw.size, [...byAw.keys()]], [true, false, 3, ['1', '2', '3']]);
  assert.deepEqual(store.list, ['GBP', 'in stock', 'EUR', '0', ''], 'each currency and stock word kept once');
  // The planner on the compact store decides exactly as on plain objects.
  const rows = [row(1, { price: 10 }), row(2), row(3, { stock_status: 'out_of_stock' }), row(4)].map(r => ({ ...r, image_url: undefined, product_name: undefined }));
  const plain = feedOf(items.map(p => ({ ...p, mid: '', image: '' })));
  const compact = { byAw, byMid: new FeedIndex(store), rows: 3, newest: '2026-12-01 20:00:00', newestFile: 0 };
  assert.deepEqual(planSite({ rows, feed: compact, indexRows: [], now: NOW }), planSite({ rows, feed: plain, indexRows: [], now: NOW }));
});

test('L292: on the older layout the shop is read through the retailer index, never every active row (D1 insights of 10 Dec 2026)', () => {
  // The same plan as the live MGW, WGW, KGW, HGW and GGW: without "+" idx_products_active (is_active, rowid) was chosen,
  // and each page read every active row from the last id on (HGW: 92,510,275 rows in 116 pages in one night).
  const legacy = fakeD1(LEGACY, 'hgw').sql;
  const planOf = (sql, args) => legacy.prepare('EXPLAIN QUERY PLAN ' + sql).all(...args).map(r => r.detail).join(' | ');
  assert.match(planOf('SELECT id FROM products WHERE is_active = 1 AND retailer = ? AND id > ? ORDER BY id LIMIT 5000', ['Coes', 0]), /idx_products_active/);
  for (const sql of [idsSql('legacy'), rowsSql('legacy')]) {
    const plan = planOf(sql, ['Coes', 0, ...(sql.includes('LIMIT ?') ? [PAGE_ROWS] : [])]);
    assert.match(plan, /USING INDEX idx_products_retailer \(retailer=\? AND rowid>\?\)/, plan);
    assert.doesNotMatch(plan, /TEMP B-TREE/);
  }
  // The new layout's own index already starts with is_active: its WHERE stays as it was.
  const native = fakeD1(NATIVE, 'tgw').sql;
  const plan = native.prepare('EXPLAIN QUERY PLAN ' + idsSql('native')).all('Coes', 0).map(r => r.detail).join(' | ');
  assert.match(plan, /idx_products_retailer|PRIMARY KEY|rowid/, plan);
});

test('L404: the date and hide statements find their rows by id alone, never through an index on is_active (D1 insights of 31 Dec 2026)', () => {
  const rows = Array.from({ length: 300 }, (_, i) => row(i + 1, { site_date: '2026-11-01 00:00:00', retailer: 'Coes' }));
  const feed = feedOf(Array.from({ length: 200 }, (_, i) => fp(i + 1, {})));
  for (const [layout, schema, code] of [['legacy', LEGACY, 'hgw'], ['native', NATIVE, 'tgw']]) {
    const db = fakeD1(schema, code).sql;
    db.exec('CREATE INDEX IF NOT EXISTS idx_products_old_cover ON products(is_active, id)');
    const planOf = st => db.prepare('EXPLAIN QUERY PLAN ' + st.sql).all(...st.binds).map(r => r.detail).join(' | ');
    const st = writeStatements({ layout, names: ['Coes'], plan: planWrite({ rows, feed, indexRows: [], layout, now: NOW, maxWrites: 1e9 }), at: AT });
    for (const kind of ['date', 'hide']) {
      const s = st.find(x => x.kind === kind);
      assert.ok(s, `${layout}: a ${kind} statement`);
      assert.match(planOf(s), /USING INTEGER PRIMARY KEY \(rowid=\?\)/, `${layout} ${kind}: ${planOf(s)}`);
      assert.doesNotMatch(planOf(s), /USING INDEX|SCAN/, `${layout} ${kind}`);
    }
  }
});

test('L405: a feed whose prices are the old ones divided by 1.20 (no VAT) writes nothing and is held; a real reduction is written', async () => {
  const run = async price => {
    const env = writeWorld();
    const ins = env.DB_CGW.sql.prepare(`INSERT INTO products (awin_product_id, retailer, site_category, product_name, price, currency, stock_status, image_url, affiliate_url, is_active, created_at, updated_at)
      VALUES (?, 'Coes', 'Tools', 'P', ?, 'GBP', 'in stock', 'https://img.example/x.jpg', 'https://www.awin1.com/cread.php?x', 1, '2026-10-01 00:00:00', '2026-11-20 00:00:00')`);
    const old = i => Math.round((20 + i * 1.37) * 100) / 100;
    for (let i = 1; i <= 300; i++) ins.run(String(i), old(i));
    const A = awinWith([{ fid: 114093, adv: 30645, name: 'Coes', rows: Array.from({ length: 290 }, (_, i) => ({ aw: i + 1, price: price(old(i + 1), i + 1) })) }]);
    await refreshRun(env, { fetchFn: A.fetch, now: clock('2026-12-02T01:37:00Z').now, sleepFn: noSleep() });
    return { q: x => env.DB_CGW.sql.prepare(x).get().n, feed: env.SALES_DB.sql.prepare('SELECT * FROM feed_refresh_feeds WHERE feed_id = 114093').get(), old };
  };
  const vat = await run((p, i) => (i % 10 ? Math.round(p / 1.2 * 100) / 100 : p - 1));
  assert.equal(vat.feed.state, 'held');
  assert.match(vat.feed.message, /cgw: 261 prices are the old ones divided by 1\.20/);
  assert.equal(vat.q("SELECT COUNT(*) AS n FROM products WHERE updated_at > '2026-11-20 00:00:00'"), 0, 'no price, no date');
  assert.equal(vat.q('SELECT COUNT(*) AS n FROM products WHERE is_active = 1'), 300, 'no hide');
  const sale = await run(p => Math.round(p * 0.85 * 100) / 100);
  assert.equal(sale.feed.state, 'ok');
  assert.equal(sale.q("SELECT COUNT(*) AS n FROM products WHERE updated_at > '2026-11-20 00:00:00' AND is_active = 1"), 290);
  const c = (a, b) => ({ old: { price: a }, set: { price: b } });
  assert.equal(vatDrop(Array.from({ length: 99 }, () => c(74.3, 61.92))), 0, 'too few to be sure');
  assert.equal(vatDrop(Array.from({ length: 200 }, () => c(61.92, 74.3))), 0, 'the VAT coming back is written');
  assert.equal(vatDrop([...Array.from({ length: 150 }, () => c(74.3, 61.92)), ...Array.from({ length: 200 }, () => c(50, 45))]), 0, 'not most of them');
});

// ================================================================ L308: price drift waits (chat 4, 13 Dec 2026) =========
import { isDrift, DRIFT_SHARE } from '../../src/feed-refresh.js';
test('L308: a price change of at most 1% waits while the date is newer than 7 days; then it is written with the date', () => {
  assert.equal(DRIFT_SHARE, 0.01);
  const recent = '2026-11-30 01:00:00'; // 2 days before NOW
  const old = '2026-11-20 01:00:00'; // 12 days before NOW
  const rows = [
    row(1, { price: 8.06, site_date: recent }), // AliExpress pennies: waits
    row(2, { price: 8.06, site_date: old }), // the same, but the date is old: written, with its date
    row(3, { price: 10, site_date: recent }), // 2%: a real change, written now
    row(4, { price: 10, site_date: recent, stock_status: 'out of stock' }), // the stock changes too: written now
    row(5, { price: 10, site_date: recent }) // 1% exactly: waits
  ];
  const feed = feedOf([fp(1, { price: 8.09 }), fp(2, { price: 8.09 }), fp(3, { price: 10.2 }), fp(4, { price: 10.05 }), fp(5, { price: 10.1 })]);
  const p = planWrite({ rows, feed, indexRows: [], layout: 'legacy', now: NOW, maxWrites: 1e9 });
  assert.deepEqual(p.changes.map(c => c.id).sort(), [2, 3, 4]);
  assert.equal(p.drift, 2);
  assert.ok(!p.dateIds.includes(1) && !p.dateIds.includes(5), 'a waiting drift gets no date either');
  assert.equal(p.budgetOut, false);
  // isDrift alone
  const ch = (before, after) => ({ set: { price: after }, old: { price: before } });
  assert.equal(isDrift(ch(100, 101), { site_date: recent }, NOW), true);
  assert.equal(isDrift(ch(100, 101.5), { site_date: recent }, NOW), false);
  assert.equal(isDrift(ch(100, 99), { site_date: old }, NOW), false);
  assert.equal(isDrift({ set: { price: 100.5, stock_status: 'out of stock' }, old: { price: 100 } }, { site_date: recent }, NOW), false);
});

test('L308: the drift takes no write budget: the other products of the night get it', () => {
  const recent = '2026-11-30 01:00:00';
  const rows = [];
  const entries = [];
  for (let id = 1; id <= 50; id++) { rows.push(row(id, { price: 10, site_date: recent })); entries.push(fp(id, { price: 10.03 })); } // drift
  rows.push(row(51, { price: 10, site_date: recent })); entries.push(fp(51, { price: 12 })); // a real change
  const p = planWrite({ rows, feed: feedOf(entries), indexRows: [], layout: 'legacy', now: NOW, maxWrites: 3 });
  assert.deepEqual(p.changes.map(c => c.id), [51]);
  assert.equal(p.drift, 50);
  assert.equal(p.left.changes, 0);
  assert.equal(p.budgetOut, false);
});

// ---------------------------------------------------------------- L345: a shop is its Awin advertiser id on the new layout --
// 21 Dec 2026: 147,943 active Awin rows of the 7 new-engine sites had a shop name other than the feed's ("Joybuy" for
// "Joybuy UK", "123pneus.be", "Gigasport AT", "TV Cables UK") and 64,659 more belonged to advertisers whose feed never
// came into the queue (Eiretyres IE, ESR DE, Tiny Lux UK): never refreshed, most last checked on 8 Dec.
test('L345: the new layout reads a shop by its advertiser id; the other networks (negative ids) are never an Awin shop', async () => {
  const db = fakeD1(NATIVE, 'sgw');
  addNative(db, { aw: 1, retailer: 'Joybuy', adv: 123932 });
  addNative(db, { aw: 2, retailer: 'Joybuy', adv: 123932 });
  addNative(db, { aw: 3, retailer: 'Joybuy UK', adv: 123932 });
  addNative(db, { aw: 4, retailer: 'Joybuy', adv: 999 });
  addNative(db, { aw: 5, retailer: 'Anker GR', adv: -500000014184 });
  const map = await siteAdvertisers(db);
  assert.deepEqual(Object.keys(map).sort(), ['123932', '999']);
  assert.deepEqual(map['123932'].sort(), ['Joybuy', 'Joybuy UK']);
  const cycle = { advNames: { sgw: map }, retailers: { sgw: ['Joybuy', 'Joybuy UK', 'Anker GR'] } };
  const native = FEED_SITES.find(s => s.code === 'sgw');
  assert.deepEqual(feedNames(native, cycle, { adv: 123932, name: 'Joybuy UK' }, 'Joybuy UK').sort(), ['Joybuy', 'Joybuy UK']);
  assert.deepEqual(feedNames(native, cycle, { adv: 555, name: 'Anker GR' }, 'Anker GR'), [], 'a name alone never brings rows of the new layout');
  const legacy = FEED_SITES.find(s => s.code === 'cgw');
  assert.deepEqual(feedNames(legacy, { retailers: { cgw: ['Coes', 'Tooled Up'] } }, { adv: 30645, name: 'Coes' }, 'Coes'), ['Coes'], 'the older layout keeps the name rule (L58)');
  // The rows of "Joybuy" for advertiser 123932 only: the row of advertiser 999 with the same name is never read.
  const want = { aw: new Set(), mid: new Set() };
  const got = await loadIds(db, ['Joybuy'], want, { layout: 'native', adv: 123932 });
  assert.deepEqual(Array.from(got.ids).sort(), [1, 2]);
  const rows = await loadRows(db, 'native', ['Joybuy', 'Joybuy UK'], { adv: 123932 });
  assert.deepEqual(rows.map(r => r.id).sort(), [1, 2, 3]);
  assert.throws(() => shopBinds('native', 'Joybuy', 0, 0), /no Awin advertiser id/);
  assert.deepEqual(shopBinds('legacy', 'Coes', 0, 7), ['Coes', 7]);
  assert.equal(claimKey('sgw', 'Joybuy', 123932), 'sgw|Joybuy#123932');
  assert.equal(claimKey('cgw', 'Coes'), 'cgw|Coes');
});

test('L345 write: "Joybuy" on the site and "Joybuy UK" in the list are one shop; a name match of another advertiser is not touched', async () => {
  const env = writeWorld();
  for (const aw of [1, 2]) addNative(env.DB_SGW, { aw, retailer: 'Joybuy', adv: 123932, date: '2026-12-08 00:00:00' });
  addNative(env.DB_SGW, { aw: 3, retailer: 'Joybuy', adv: 123932, date: '2026-12-08 00:00:00' });
  addNative(env.DB_SGW, { aw: 50, retailer: 'Joybuy', adv: 777, date: '2026-12-08 00:00:00' });
  // An advertiser whose name is no shop name on any site: it comes into the queue by its id (Eiretyres IE).
  addNative(env.DB_AGW, { aw: 60, retailer: 'Eiretyres IE', adv: 10562, date: '2026-12-08 00:00:00' });
  const A = awinWith([
    { fid: 9001, adv: 123932, name: 'Joybuy UK', rows: [{ aw: 1, price: 12 }, { aw: 2 }] },
    { fid: 9002, adv: 10562, name: 'Eire Tyres', rows: [{ aw: 60, price: 18 }] }
  ]);
  const c = clock('2026-12-22T01:37:00Z');
  const r = await refreshRun(env, { fetchFn: A.fetch, now: c.now, sleepFn: noSleep() });
  assert.equal(r.feedsDone, 2);
  assert.equal(rowOf(env.DB_SGW, 1).price, 12, 'the price of the feed');
  assert.equal(rowOf(env.DB_SGW, 2).last_seen_at, '2026-12-22 01:37:00', 'confirmed and older than 7 days: the date');
  assert.equal(rowOf(env.DB_SGW, 3).is_active, 0, 'gone from its only feed: hidden (3 rows, the safety rule is for 100+)');
  const other = rowOf(env.DB_SGW, 50);
  assert.equal(other.is_active, 1, 'the same name, another advertiser: never read, never hidden');
  assert.equal(other.last_seen_at, '2026-12-08 00:00:00');
  assert.equal(rowOf(env.DB_AGW, 60).price, 18, 'an advertiser that came in by its id');
  for (const st of siteWrites(env.DB_SGW)) assert.match(st.text, /retailer IN \(/);
  const cycle = JSON.parse(env.SALES_DB.sql.prepare("SELECT value FROM feed_refresh_meta WHERE key = 'cycle'").get().value);
  assert.deepEqual(cycle.advNames.sgw['123932'], ['Joybuy']);
  assert.equal(cycle.queue.length, 2);
});

test('L345: a feed that finds none of the shop\'s rows lets the next feed of the same advertiser refresh them (Gigasport AT/DE)', async () => {
  const env = writeWorld();
  for (const aw of [21, 22]) addNative(env.DB_SGW, { aw, retailer: 'Gigasport AT', adv: 14464, date: '2026-12-08 00:00:00' });
  const A = awinWith([
    { fid: 7001, adv: 14464, name: 'Gigasport AT/DE', merchant: 'Gigasport DE', rows: [{ aw: 901 }, { aw: 902 }] },
    { fid: 7002, adv: 14464, name: 'Gigasport AT/DE', merchant: 'Gigasport AT', rows: [{ aw: 21, price: 13 }, { aw: 22 }] }
  ]);
  const c = clock('2026-12-22T01:37:00Z');
  const r = await refreshRun(env, { fetchFn: A.fetch, now: c.now, sleepFn: noSleep() });
  assert.equal(r.feedsDone, 2);
  assert.equal(rowOf(env.DB_SGW, 21).price, 13, 'the second feed of the advertiser was not stopped as a duplicate');
  assert.equal(rowOf(env.DB_SGW, 21).is_active, 1);
  assert.equal(rowOf(env.DB_SGW, 22).is_active, 1, 'several feeds of one advertiser: never a hide (L283)');
});
