// Price history on the product page (owner, 10 Dec 2026, «1-2-3» point 3). The 13 sites ask the private price Worker
// gear-world-prices (service binding PRICES, GET /history) for the prices recorded for one product in the daily price log
// (lessons L100) and draw them as a small server-side SVG line. These tests prove: the block shows with at least 7
// recorded days and not with fewer; never for a product in another currency, out of stock, checked 14+ days ago, of
// bol.com, or hidden in the visitor's view; capped and failed log days are gaps, never guessed; the words are only facts
// in every language (no "was", "save", "deal", "lowest"...); the drawing has no red and no green; ONE question per page
// and ONE indexed SELECT in the price Worker; without the binding the page is byte for byte as before; and the config
// templates, the binding helper and the 7 site tools carry PRICES.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import * as db from '../../src/db.js';
import { homeView, hiddenReason, needsCheck } from '../../src/lib/visibility.js';
import {
  HISTORY_DAYS, HISTORY_MIN_DAYS, historyDays, historySql, buildSeries, splitRows, priceHistoryFor, historyAllowed,
  historyOn, priceKeyOf, legacyPriceKeySql, validDay
} from '../../src/lib/price-history.js';
import { priceHistorySection, LINE_BLUE, LAST_ORANGE, GUIDE_BLUE } from '../../src/pages/price-history.js';
import { siteSql } from '../../sites/prices/price-log.js';
import { PRICE_SITES } from '../../sites/prices/sites.js';
import pricesWorker from '../../sites/prices/worker.js';
import { addPricesJsonc } from '../../tools/prices-binding.mjs';
import { parseJsonc } from '../../tools/poster-config.mjs';
import { translatableTexts } from './i18n-keys.mjs';
import { TEST_DAY } from './test-clock.mjs';

const read = f => readFileSync(f, 'utf8');
const OLD = ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw'];
const NEW = ['tgw', 'agw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw'];
const ALL = [...OLD, ...NEW];
const config = {};
for (const s of ALL) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const KEYS = ['Price history', 'Prices we recorded on our site, {0} – {1}.'];
const DAY = 86400000;
const dayBefore = (end, n) => new Date(Date.parse(`${end}T00:00:00Z`) - n * DAY).toISOString().slice(0, 10);

// ---------- the price database and the price Worker ----------

const MIGRATION = read('sites/prices/migrations/0001_prices.sql');
// A D1 binding over node:sqlite that logs every statement.
function d1(sql) {
  const log = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { log.push({ text, args }); return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { log.push({ text, args }); const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { log.push({ text, args }); return { meta: { changes: Number(sql.prepare(text).run(...args).changes) } }; }
  });
  return { sql, log, prepare: text => stmt(String(text)), batch: async list => Promise.all(list.map(s => s.all())) };
}
function pricesDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(MIGRATION);
  return d1(sql);
}
// runs: { day: status } for one site; every other day of the line has no run.
function addRuns(p, site, runs) {
  for (const [day, status] of Object.entries(runs)) p.sql.prepare('INSERT INTO price_runs (day, site, status) VALUES (?, ?, ?)').run(day, site, status);
}
function okRuns(end, n = HISTORY_DAYS) {
  return Object.fromEntries(historyDays(end, n).map(d => [d, 'ok']));
}
function addLog(p, site, key, rows) {
  for (const [day, price, inStock = 1, listed = 1] of rows) {
    p.sql.prepare('INSERT INTO price_log (site, pkey, day, price, was_price, in_stock, listed) VALUES (?, ?, ?, ?, NULL, ?, ?)').run(site, key, day, price, inStock, listed);
  }
}
// The site's PRICES binding: the real price Worker on that database; every call counted.
function binding(p, calls = []) {
  return {
    calls,
    fetch: async (url, init) => { calls.push(String(url)); return pricesWorker.fetch(new Request(url, init), { PRICES_DB: p }); }
  };
}

// ---------- the sites ----------

function memD1(parts) {
  const sql = new DatabaseSync(':memory:');
  for (const p of parts) sql.exec(p);
  return d1(sql);
}
const schemaOf = (code, withImages = false) => {
  if (OLD.includes(code)) {
    const parts = [read('tests/fixtures/ggw-legacy-schema.sql'), read(`tests/fixtures/${code}-seed.sql`)];
    if (config[code].database.groupTable) parts.splice(1, 0, 'CREATE TABLE IF NOT EXISTS product_group_offers (group_id INTEGER NOT NULL, product_id INTEGER NOT NULL UNIQUE, PRIMARY KEY (group_id, product_id));');
    if (withImages) parts.push(read(`sites/${code}/migrations/0002_product_images.sql`));
    return parts;
  }
  const migs = readdirSync(`sites/${code}/migrations`).filter(f => f.endsWith('.sql')).sort();
  return [...migs.map(f => read(`sites/${code}/migrations/${f}`)), read(`tests/fixtures/${code}-seed.sql`)];
};
const workers = {};
const get = async (code, path, env) => {
  workers[code] ||= createWorker(config[code]);
  const res = await workers[code].fetch(new Request(`https://${config[code].domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } }), env, { waitUntil: p => p });
  return { status: res.status, text: await res.text() };
};
const legacy = code => OLD.includes(code);
const pathOf = (code, p) => `/product/${legacy(code) ? db.legacySlug(p.product_name) : p.product_slug}-${p.id}/`;

// A product whose page shows normally, in stock, checked in the last 14 days, in pounds, not bol.com: the history may
// show. And its key in the price log as the price Worker writes it (siteSql of sites/prices/price-log.js).
async function eligible(code, d, want = p => true) {
  db.useLayout(config[code]);
  const view = homeView(config[code]);
  const ids = d.sql.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id').all().map(r => r.id);
  const site = PRICE_SITES.find(s => s.code === code);
  const keys = new Map(d.sql.prepare(siteSql(site)).all(0, 1000000).map(r => [Number(r.id), String(r.k)]));
  for (const id of ids) {
    const p = await db.getProduct(d, id, { priceKey: true });
    if (!p || hiddenReason(view, p) || needsCheck(view, p)) continue;
    if (!historyAllowed(config[code], p, legacy(code)) || !want(p)) continue;
    if (!keys.has(id)) continue;
    return { id, product: p, key: keys.get(id), path: pathOf(code, p) };
  }
  throw new Error(`${code}: no product for the price history`);
}

// ---------- the pure parts ----------

test('the days of the line: 60 UTC days ending on the given day, real days only', () => {
  const days = historyDays('2026-12-10');
  assert.equal(days.length, HISTORY_DAYS);
  assert.equal(days[0], '2026-10-12');
  assert.equal(days[59], '2026-12-10');
  assert.ok(validDay('2026-02-28') && !validDay('2026-02-30') && !validDay('2026-1-01') && !validDay("2026-12-10' OR 1"));
  assert.throws(() => historyDays('2026-13-01'));
  assert.throws(() => historySql(["2026-12-10'; DROP TABLE price_log; --"]), /bad days/);
});

test('buildSeries: a day counts only after an "ok" run, while listed and in stock, once the log has seen the product', () => {
  const days = historyDays('2026-12-10', 12); // 11-29 .. 12-10
  const runs = days.map(d => [d, 'ok']);
  runs[3][1] = 'capped'; // 12-02: the run may have missed a change
  runs[4][1] = 'error'; // 12-03
  runs.pop(); // 12-10: not logged yet today
  const log = [
    ['2026-11-01', 10, 1, 1], // before the line: its state on the first day
    ['2026-12-01', 12.5, 1, 1],
    ['2026-12-05', 12.5, 0, 1], // out of stock
    ['2026-12-06', 11, 1, 1],
    ['2026-12-08', 11, 1, 0] // left the site
  ];
  const s = buildSeries(days, runs, log);
  assert.deepEqual(s.points.map(p => (p ? p.price : null)), [10, 10, 12.5, null, null, 12.5, null, 11, 11, null, null, null]);
  assert.equal(s.recorded, 6);
  assert.equal(s.first, '2026-11-29');
  assert.equal(s.last, '2026-12-07');
  // Never seen before the line and no row: nothing.
  assert.equal(buildSeries(days, runs, []).recorded, 0);
  // The rows in any order give the same line.
  assert.deepEqual(buildSeries(days, runs, [...log].reverse()), s);
});

test('the query: ONE statement, every part through a primary key of gear-world-prices (no scan of a table)', () => {
  const p = pricesDb();
  const days = historyDays(TEST_DAY);
  const plan = p.sql.prepare(`EXPLAIN QUERY PLAN ${historySql(days)}`).all('tgw', 'k', days[0]).map(r => r.detail);
  assert.ok(plan.some(l => /SEARCH price_runs USING PRIMARY KEY \(day=\? AND site=\?\)/.test(l)), plan.join(' | '));
  assert.equal(plan.filter(l => /SEARCH price_log USING PRIMARY KEY \(site=\? AND pkey=\? AND day[<>]\?\)/.test(l)).length, 2, plan.join(' | '));
  assert.ok(!plan.some(l => /SCAN price_(log|runs|last)/.test(l)), plan.join(' | '));
  assert.equal((historySql(days).match(/;/g) || []).length, 0);
});

test('the older layout: the product page key is the price log key (same SQL), only when asked for', async () => {
  const site = PRICE_SITES.find(s => s.code === 'mgw');
  assert.ok(siteSql(site).includes(`SELECT id, ${legacyPriceKeySql()} AS k,`), 'price-log.js and the product page use the same key');
  const d = memD1(schemaOf('mgw'));
  db.useLayout(config.mgw);
  const keys = new Map(d.sql.prepare(siteSql(site)).all(0, 1000000).map(r => [Number(r.id), String(r.k)]));
  let n = 0;
  for (const [id, k] of [...keys].slice(0, 20)) {
    const p = await db.getProduct(d, id, { priceKey: true });
    if (!p) continue;
    assert.equal(priceKeyOf(p, true), k);
    const plain = await db.getProduct(d, id);
    assert.ok(!('price_key' in plain), 'without the history: the read of before');
    n++;
  }
  assert.ok(n >= 5);
  // With the photos column too (the product page reads both).
  const withImages = memD1(schemaOf('mgw', true));
  const [id, k] = [...keys][0];
  const p = await db.getProduct(withImages, id, { photos: true, priceKey: true });
  assert.equal(priceKeyOf(p, true), k);
  assert.ok(Array.isArray(p.images));
  // The newer layout: its stable key.
  assert.equal(priceKeyOf({ stable_key: '11:A1' }, false), '11:A1');
  assert.equal(priceKeyOf({ stable_key: 'a\u0000b' }, false), '');
  assert.equal(priceKeyOf({ stable_key: 'x'.repeat(401) }, false), '');
});

// ---------- the price Worker ----------

test('price Worker GET /history: one SELECT, read-only, the rows of one product; anything else as before', async () => {
  const p = pricesDb();
  addRuns(p, 'tgw', { '2026-10-19': 'ok', '2026-10-20': 'capped', '2026-10-21': 'ok' });
  addRuns(p, 'agw', { '2026-10-21': 'ok' });
  addLog(p, 'tgw', '11:A1', [['2026-08-01', 9.99], ['2026-10-20', 12.5], ['2026-10-21', 12, 0, 1]]);
  addLog(p, 'tgw', '11:B2', [['2026-10-21', 99]]);
  const before = JSON.stringify(p.sql.prepare('SELECT * FROM price_log ORDER BY site, pkey, day').all());
  const res = await pricesWorker.fetch(new Request(`https://x/history?site=tgw&key=${encodeURIComponent('11:A1')}&end=2026-10-21`), { PRICES_DB: p });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  const body = await res.json();
  assert.deepEqual(body, {
    v: 1,
    runs: [['2026-10-19', 'ok'], ['2026-10-20', 'capped'], ['2026-10-21', 'ok']],
    log: [['2026-08-01', 9.99, 1, 1], ['2026-10-20', 12.5, 1, 1], ['2026-10-21', 12, 0, 1]]
  });
  assert.equal(p.log.length, 1, 'ONE statement');
  assert.match(p.log[0].text, /^SELECT /);
  assert.ok(!/INSERT|UPDATE|DELETE|DROP|ALTER/i.test(p.log[0].text));
  assert.equal(JSON.stringify(p.sql.prepare('SELECT * FROM price_log ORDER BY site, pkey, day').all()), before, 'nothing written');
  // Refused: another method, an unknown site, no key, a bad day, a control character. Every other address: 404.
  for (const u of ['https://x/history?site=xyz&key=a&end=2026-10-21', 'https://x/history?site=tgw&end=2026-10-21',
    'https://x/history?site=tgw&key=a&end=2026-02-30', 'https://x/history?site=tgw&key=a%00b&end=2026-10-21',
    `https://x/history?site=tgw&key=${'k'.repeat(401)}&end=2026-10-21`]) {
    assert.equal((await pricesWorker.fetch(new Request(u), { PRICES_DB: p })).status, 400, u);
  }
  assert.equal((await pricesWorker.fetch(new Request('https://x/history?site=tgw&key=a&end=2026-10-21', { method: 'POST' }), { PRICES_DB: p })).status, 404);
  assert.equal((await pricesWorker.fetch(new Request('https://gear-world-prices.example/'))).status, 404);
  assert.equal(p.log.length, 1, 'no statement for a refused question');
  // bol.com (lessons L204): never a history, whatever the database holds, and no statement at all.
  addLog(p, 'tgw', '-412345678901:9', [['2026-10-21', 5]]);
  addLog(p, 'mgw', 'bol.com:871', [['2026-10-21', 5]]);
  for (const [site, key] of [['tgw', '-412345678901:9'], ['mgw', 'bol.com:871']]) {
    const r = await (await pricesWorker.fetch(new Request(`https://x/history?site=${site}&key=${encodeURIComponent(key)}&end=2026-10-21`), { PRICES_DB: p })).json();
    assert.deepEqual(r, { v: 1, runs: [], log: [] });
  }
  assert.equal(p.log.length, 1);
  // A failing database: 503, never an exception.
  const broken = { prepare: () => { throw new Error('D1_ERROR: overloaded'); } };
  const logs = [];
  const orig = console.log;
  console.log = m => logs.push(m);
  try { assert.equal((await pricesWorker.fetch(new Request('https://x/history?site=tgw&key=a&end=2026-10-21'), { PRICES_DB: broken })).status, 503); } finally { console.log = orig; }
  assert.equal(splitRows([{ k: 'run', day: 'x' }, { k: 'zzz', day: '2026-10-21' }]).runs.length, 0);
});

// ---------- the product pages ----------

const series = (end, n, price = i => 40 + (i % 4)) => {
  const days = historyDays(end, n);
  return days.map((d, i) => [d, price(i)]);
};

for (const code of ['tgw', 'mgw', 'agw', 'cgw']) {
  test(`${code.toUpperCase()}: with 10 recorded days the product page shows «Price history»: the line, the dates, one question`, async () => {
    const d = memD1(schemaOf(code));
    const { path, key, product } = await eligible(code, d);
    const p = pricesDb();
    addRuns(p, code, okRuns(TEST_DAY));
    addLog(p, code, key, [[dayBefore(TEST_DAY, 9), 49.99], [dayBefore(TEST_DAY, 5), 54.99], [dayBefore(TEST_DAY, 2), 52.5]]);
    // Other products and sites in the same database change nothing.
    addLog(p, code, `${key}x`, [[dayBefore(TEST_DAY, 30), 1]]);
    addLog(p, code === 'tgw' ? 'agw' : 'tgw', key, [[dayBefore(TEST_DAY, 30), 2]]);
    const PRICES = binding(p);
    const before = memD1(schemaOf(code));
    const plain = await get(code, path, { DB: before });
    d.log.length = 0;
    const page = await get(code, path, { DB: d, PRICES });
    assert.equal(page.status, 200);
    assert.equal(PRICES.calls.length, 1, 'ONE question to the price Worker');
    assert.equal(p.log.length, 1, 'ONE statement in the price Worker');
    const u = new URL(PRICES.calls[0]);
    assert.deepEqual([u.pathname, u.searchParams.get('site'), u.searchParams.get('key'), u.searchParams.get('end')], ['/history', code, key, TEST_DAY]);
    assert.equal(d.log.length, before.log.length, 'the site database: the same number of reads as without the history');
    const block = page.text.slice(page.text.indexOf('<section class="section price-history"'), page.text.indexOf('</section>', page.text.indexOf('<section class="section price-history"')) + 10);
    assert.ok(block.startsWith('<section class="section price-history" id="price-history" aria-labelledby="ph-h" data-price-history="10">'), block.slice(0, 200));
    assert.match(block, /<h2 id="ph-h">Price history<\/h2>/);
    const first = dayBefore(TEST_DAY, 9);
    assert.ok(block.includes(`<span data-i18n="Prices we recorded on our site, {0} – {1}." data-i18n-0="12 Oct 2026" data-i18n-0-date="${first}" data-i18n-1="21 Oct 2026" data-i18n-1-date="${TEST_DAY}">Prices we recorded on our site, 12 Oct 2026 – 21 Oct 2026.</span>`), block);
    assert.ok(block.includes(`<p class="ph-x"><time datetime="${first}">12 Oct 2026</time><time datetime="${TEST_DAY}">21 Oct 2026</time></p>`));
    assert.ok(block.includes('<p class="ph-y" translate="no"><span class="ph-y-top">£54.99</span><span class="ph-y-bottom">£49.99</span></p>'));
    assert.match(block, /<svg class="ph-svg" viewBox="0 0 600 160" width="600" height="160" preserveAspectRatio="none" aria-hidden="true" focusable="false">/);
    // For screen readers: the first day and each change, with its price.
    assert.ok(block.includes(`<li><time datetime="${first}">12 Oct 2026</time>: <span translate="no">£49.99</span></li>`));
    assert.equal((block.match(/<li>/g) || []).length, 3);
    // Before "About this product" and after the price list; the rest of the page exactly as without the history.
    const without = page.text.replace(`\n\n  ${block}`, '');
    assert.equal(without, plain.text, 'only the block is new');
    assert.ok(product.price > 0);
    // Every text of the block is in every dictionary of the site, translated (lessons L24).
    const keys = [...translatableTexts(block)].sort();
    assert.deepEqual(keys, [...KEYS].sort());
    for (const f of readdirSync(`sites/${code}/public/assets/i18n`)) {
      const dict = JSON.parse(read(`sites/${code}/public/assets/i18n/${f}`));
      for (const k of keys) assert.ok(dict[k] && dict[k] !== k, `${code}/${f}: ${k}`);
    }
  });
}

test('fewer than 7 recorded days, or the newest more than 3 days old: no block (and the page as before)', async () => {
  const code = 'tgw';
  const d = memD1(schemaOf(code));
  const { path, key } = await eligible(code, d);
  const plain = (await get(code, path, { DB: memD1(schemaOf(code)) })).text;
  const cases = [
    { runs: okRuns(TEST_DAY), log: [[dayBefore(TEST_DAY, 5), 10]] }, // 6 days
    { runs: okRuns(dayBefore(TEST_DAY, 4), 30), log: [[dayBefore(TEST_DAY, 40), 10]] }, // 30 days, the newest 4 days old
    // 10 days in the log, but 4 of them "capped" or "error": 6 recorded
    { runs: { ...okRuns(TEST_DAY, 10), [dayBefore(TEST_DAY, 1)]: 'capped', [dayBefore(TEST_DAY, 2)]: 'error', [dayBefore(TEST_DAY, 3)]: 'running', [dayBefore(TEST_DAY, 4)]: 'capped' }, log: [[dayBefore(TEST_DAY, 9), 10]] },
    // listed 5 days, then off the site, then back today: 6 recorded days
    { runs: okRuns(TEST_DAY), log: [[dayBefore(TEST_DAY, 20), 10], [dayBefore(TEST_DAY, 15), 10, 1, 0], [TEST_DAY, 10]] }
  ];
  for (const [i, c] of cases.entries()) {
    const p = pricesDb();
    addRuns(p, code, c.runs);
    addLog(p, code, key, c.log);
    const PRICES = binding(p);
    const page = await get(code, path, { DB: d, PRICES });
    assert.equal(PRICES.calls.length, 1, `case ${i}`);
    assert.equal(page.text, plain, `case ${i}: no block`);
  }
  // Exactly 7: shown.
  const p = pricesDb();
  addRuns(p, code, okRuns(TEST_DAY));
  addLog(p, code, key, [[dayBefore(TEST_DAY, 6), 10]]);
  const page = await get(code, path, { DB: d, PRICES: binding(p) });
  assert.match(page.text, /data-price-history="7"/);
  assert.ok(HISTORY_MIN_DAYS === 7);
  // A flat line: one price on the axis, the line in the middle.
  assert.ok(page.text.includes('<div class="ph-plot ph-flat">') && page.text.includes('<span class="ph-y-top">£10.00</span></p>'));
});

test('never for a product in another currency, out of stock, checked 14+ days ago, of bol.com, or without a key: no question at all', () => {
  const site = config.tgw;
  const ok = { in_stock: 1, currency: 'GBP', retailer: 'Joybuy', affiliate_url: 'https://www.awin1.com/x', stable_key: '1:2' };
  assert.equal(historyAllowed(site, ok, false), true);
  assert.equal(historyAllowed(site, { ...ok, currency: null }, false), true, 'no currency: the site currency');
  assert.equal(historyAllowed(site, { ...ok, currency: 'EUR' }, false), false);
  assert.equal(historyAllowed(site, { ...ok, currency: 'usd' }, false), false);
  assert.equal(historyAllowed(site, { ...ok, in_stock: 0 }, false), false);
  assert.equal(historyAllowed(site, { ...ok, checkRetailer: true }, false), false);
  assert.equal(historyAllowed(site, { ...ok, retailer: 'bol.com' }, false), false);
  assert.equal(historyAllowed(site, { ...ok, affiliate_url: 'https://partner.bol.com/click/x' }, false), false);
  assert.equal(historyAllowed(site, { ...ok, stable_key: null }, false), false);
  assert.equal(historyAllowed(site, { ...ok, price_key: 'Shop:1' }, true), true);
  assert.equal(historyAllowed(site, ok, true), false, 'the older layout reads price_key');
});

test('product pages that must not ask: another currency, out of stock, hidden in the view, a 14+ day old check', async () => {
  const code = 'tgw';
  const d = memD1(schemaOf(code));
  const { id, path, key } = await eligible(code, d);
  const p = pricesDb();
  addRuns(p, code, okRuns(TEST_DAY));
  addLog(p, code, key, [[dayBefore(TEST_DAY, 30), 10]]);
  const variants = [
    ['currency EUR', "UPDATE products SET currency = 'EUR' WHERE id = ?"],
    ['out of stock', 'UPDATE products SET in_stock = 0 WHERE id = ?'],
    ['checked 20 days ago', `UPDATE products SET last_seen_at = '${dayBefore(TEST_DAY, 20)} 10:00:00' WHERE id = ?`],
    ['not checked for 40 days (hidden)', `UPDATE products SET last_seen_at = '${dayBefore(TEST_DAY, 40)} 10:00:00' WHERE id = ?`]
  ];
  for (const [name, sql] of variants) {
    const v = memD1(schemaOf(code));
    v.sql.prepare(sql).run(id);
    const PRICES = binding(p);
    const page = await get(code, path, { DB: v, PRICES });
    assert.equal(PRICES.calls.length, 0, `${name}: no question`);
    assert.ok(!page.text.includes('price-history'), name);
  }
});

test('without the binding, with PRICE_HISTORY=off, or with a failing price Worker: the page exactly as before', async () => {
  for (const code of ['tgw', 'mgw']) {
    const d = memD1(schemaOf(code));
    const { path, key } = await eligible(code, d);
    const plain = memD1(schemaOf(code));
    const before = await get(code, path, { DB: plain });
    const p = pricesDb();
    addRuns(p, code, okRuns(TEST_DAY));
    addLog(p, code, key, [[dayBefore(TEST_DAY, 30), 10]]);
    const off = binding(p);
    assert.equal((await get(code, path, { DB: memD1(schemaOf(code)), PRICES: off, PRICE_HISTORY: 'off' })).text, before.text);
    assert.equal(off.calls.length, 0);
    assert.ok(!plain.log.some(q => /price_key/.test(q.text)), 'no key read without the binding');
    const throwing = { fetch: async () => { throw new Error('no local dev session for gear-world-prices'); } };
    assert.equal((await get(code, path, { DB: memD1(schemaOf(code)), PRICES: throwing })).text, before.text);
    const notFound = { fetch: async () => new Response('Not found', { status: 404 }) }; // the price Worker before its update
    assert.equal((await get(code, path, { DB: memD1(schemaOf(code)), PRICES: notFound })).text, before.text);
    const odd = { fetch: async () => new Response('{"v":2}', { status: 200 }) };
    assert.equal((await get(code, path, { DB: memD1(schemaOf(code)), PRICES: odd })).text, before.text);
  }
  assert.equal(historyOn({}), false);
  assert.equal(historyOn({ PRICES: {} }), false);
  assert.equal(historyOn({ PRICES: { fetch() {} }, PRICE_HISTORY: 'OFF' }), false);
  assert.equal(historyOn({ PRICES: { fetch() {} } }), true);
});

test('a slow price Worker never holds the page: the block is left out after the time limit', async () => {
  const product = { in_stock: 1, currency: 'GBP', retailer: 'Joybuy', stable_key: '1:2' };
  const slow = { PRICES: { fetch: () => new Promise(() => {}) } };
  const t0 = Date.now();
  const r = await priceHistoryFor(slow, { site: config.tgw, product, legacy: false, at: Date.parse(`${TEST_DAY}T12:00:00Z`), timeoutMs: 30 });
  assert.equal(r, null);
  assert.ok(Date.now() - t0 < 1000);
});

test('the edge memo keeps a good answer for an hour, per product and day, and never keeps a failure', async () => {
  const p = pricesDb();
  addRuns(p, 'tgw', okRuns(TEST_DAY));
  addLog(p, 'tgw', '1:2', [[dayBefore(TEST_DAY, 20), 10]]);
  const PRICES = binding(p);
  const kept = new Map();
  const memo = async (name, args, seconds, compute) => {
    const k = `${name}:${JSON.stringify(args)}`;
    if (kept.has(k)) return kept.get(k);
    const v = await compute();
    kept.set(k, v);
    assert.equal(seconds, 3600);
    return v;
  };
  const product = { in_stock: 1, currency: 'GBP', retailer: 'Joybuy', stable_key: '1:2' };
  const at = Date.parse(`${TEST_DAY}T12:00:00Z`);
  const a = await priceHistoryFor({ PRICES }, { site: config.tgw, product, legacy: false, at, memo });
  const b = await priceHistoryFor({ PRICES }, { site: config.tgw, product, legacy: false, at, memo });
  assert.deepEqual(a, b);
  assert.equal(a.recorded, 21);
  assert.equal(PRICES.calls.length, 1);
  assert.deepEqual([...kept.keys()], ['price-history:{"code":"tgw","key":"1:2","end":"2026-10-21"}']);
  const failing = { fetch: async () => new Response('busy', { status: 503 }) };
  assert.equal(await priceHistoryFor({ PRICES: failing }, { site: config.tgw, product: { ...product, stable_key: '9:9' }, legacy: false, at, memo }), null);
  assert.equal(kept.size, 1, 'a failure is not kept');
});

// ---------- words and colours ----------

const FORBIDDEN = {
  en: /\bwas\b|price drop|\bsav(e|ing)|% ?off|lowest|cheap|below|\bdeals?\b|bargain|best price|good price|<s>|<del>|line-through/i,
  'de-DE': /angebot|spar|günstig|rabatt|niedrigst|tiefst|unter |\bwar\b|schnäppchen/i,
  'el-GR': /προσφορ|έκπτωσ|γλιτ|φθην|χαμηλότερ|ήταν|κάτω από|ευκαιρί/i,
  'es-ES': /oferta|ahorr|barat|descuento|más bajo|mínimo|\bera\b|chollo/i,
  'fr-FR': /offre|économ|bon plan|moins cher|réduction|plus bas|était|promo/i,
  'it-IT': /offert|rispar|sconto|più basso|economic|\bera\b|affare/i,
  'nl-NL': /aanbieding|bespaar|korting|laagste|goedkoop|\bwas\b|koopje/i,
  'pl-PL': /ofert|oszczęd|zniżk|rabat|najniższ|tani|była|okazj/i,
  'pt-PT': /oferta|poup|desconto|mais baixo|barat|\bera\b|pechincha/i,
  'ro-RO': /ofert|econom|reducer|cel mai mic|ieftin|\bera\b|chilipir/i,
  'ru-RU': /предложени|скидк|эконом|дешев|самая низкая|ниже|было|выгод/i,
  'sq-AL': /ofert|kurs|zbritj|më i ulët|lirë|ishte/i
};

test('only facts, in every language of every site: no "was", "save", "deal", "lowest", "below", crossed-out price', () => {
  const s = buildSeries(historyDays(TEST_DAY, 12), historyDays(TEST_DAY, 12).map(d => [d, 'ok']),
    [[dayBefore(TEST_DAY, 11), 59.99, 1, 1], [dayBefore(TEST_DAY, 5), 44.99, 1, 1]]);
  const block = String(priceHistorySection(config.tgw, s).value);
  const text = block.replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(text, FORBIDDEN.en, text);
  assert.doesNotMatch(block, /<s>|<del>|line-through|text-decoration/);
  for (const k of KEYS) assert.doesNotMatch(k, FORBIDDEN.en);
  let n = 0;
  for (const code of ALL) {
    for (const f of readdirSync(`sites/${code}/public/assets/i18n`)) {
      const lang = f.replace(/\.json$/, '');
      const dict = JSON.parse(read(`sites/${code}/public/assets/i18n/${f}`));
      for (const k of KEYS) {
        assert.ok(dict[k] && dict[k] !== k, `${code}/${f}: ${k}`);
        assert.ok(FORBIDDEN[lang], `a word list for ${lang}`);
        assert.doesNotMatch(dict[k], FORBIDDEN[lang], `${code}/${f}: ${dict[k]}`);
        if (k.includes('{0}')) assert.ok(dict[k].includes('{0}') && dict[k].includes('{1}'), `${code}/${f}: both dates`);
        n++;
      }
    }
  }
  assert.equal(n, 13 * 11 * KEYS.length);
  // The same translation on every site (one text, 13 copies).
  for (const f of readdirSync('sites/tgw/public/assets/i18n')) {
    const ref = JSON.parse(read(`sites/tgw/public/assets/i18n/${f}`));
    for (const code of ALL) {
      const dict = JSON.parse(read(`sites/${code}/public/assets/i18n/${f}`));
      for (const k of KEYS) assert.equal(dict[k], ref[k], `${code}/${f}`);
    }
  }
  const el = JSON.parse(read('sites/tgw/public/assets/i18n/el-GR.json'));
  assert.equal(el['Price history'], 'Ιστορικό τιμών');
  assert.equal(el['Prices we recorded on our site, {0} – {1}.'], 'Τιμές που καταγράψαμε στην ιστοσελίδα μας, {0} – {1}.'); // L336: «ιστοσελίδα», never «site» in Greek
});

const hsl = hex => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const dlt = max - min;
  if (!dlt) return { h: 0, s: 0, l };
  const s = dlt / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / dlt) % 6 : max === g ? (b - r) / dlt + 2 : (r - g) / dlt + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
};

test('the drawing: blue and orange only (never red or green), no script, no style attribute, no external file', () => {
  const days = historyDays(TEST_DAY, 20);
  const runs = days.map(d => [d, 'ok']);
  runs[8][1] = 'capped';
  runs[9][1] = 'error';
  const s = buildSeries(days, runs, [[days[0], 20, 1, 1], [days[5], 25, 1, 1], [days[10], 18, 1, 1], [days[11], 18, 1, 0], [days[13], 22, 1, 1]]);
  for (const site of ALL.map(c => config[c])) {
    const block = String(priceHistorySection(site, s).value);
    const svg = block.slice(block.indexOf('<svg'), block.indexOf('</svg>') + 6);
    assert.ok(svg.length > 100);
    const colours = [...svg.matchAll(/(?:stroke|fill|stop-color|color)="([^"]+)"/g)].map(m => m[1]).filter(c => c !== 'none');
    assert.deepEqual([...new Set(colours)].sort(), [LINE_BLUE, LAST_ORANGE, GUIDE_BLUE, '#ffffff'].sort());
    for (const c of colours) {
      const { h, s: sat } = hsl(c);
      const blue = h >= 195 && h <= 235;
      const orange = h >= 20 && h <= 45;
      assert.ok(sat < 0.12 || blue || orange, `${site.code} ${c}: hue ${Math.round(h)}`);
      assert.ok(!(h < 15 || h > 340) || sat < 0.12, `${c}: no red`);
      assert.ok(!(h > 75 && h < 165) || sat < 0.12, `${c}: no green`);
    }
    assert.doesNotMatch(svg, /\b(red|green|lime|crimson)\b/i);
    assert.doesNotMatch(block, /<script|style="|\son[a-z]+="|https?:\/\//);
    // A gap breaks the line: two runs joined by lines, and one day alone as a dot.
    assert.equal((svg.match(/stroke-width="2"/g) || []).length, 1);
    assert.match(svg, /stroke="#1f5fad" stroke-width="8" stroke-linecap="round"/);
  }
  const css = read('sites/tgw/public/assets/site.css');
  const rules = css.slice(css.indexOf('/* Price history'), css.indexOf('\n', css.indexOf('.ph-note'))).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(rules, /\.ph-box \{/);
  assert.doesNotMatch(rules, /#[0-9a-f]{3,6}\b|\b(red|green)\b/i, 'the CSS of the block uses the text colours of the site only');
  for (const c of ALL) assert.ok(read(`sites/${c}/public/assets/site.css`).includes('.ph-svg { grid-column: 2; grid-row: 1; display: block; width: 100%; height: 160px; overflow: visible; }'), c);
});

// ---------- configuration ----------

test('every site template binds PRICES to the price Worker (no database id); the price Worker stays private', () => {
  for (const c of ALL) {
    const cfg = parseJsonc(read(`sites/${c}/wrangler.jsonc.example`));
    assert.deepEqual(cfg.services.filter(s => s.binding === 'PRICES'), [{ binding: 'PRICES', service: 'gear-world-prices' }], c);
    assert.deepEqual(cfg.d1_databases.map(d => d.binding), ['DB'], `${c}: the price database is never bound by a site`);
  }
  const prices = parseJsonc(read('sites/prices/wrangler.jsonc.example'));
  assert.equal(prices.workers_dev, false);
  assert.equal(prices.preview_urls, false);
  assert.ok(!('routes' in prices) && !('services' in prices));
});

test('prices-binding.mjs adds PRICES once, keeps every other setting and comment, refuses a PRICES that points elsewhere', () => {
  const text = '// TGW\r\n{\r\n  "name": "technology-gear-world",\r\n  // the Hub\r\n  "services": [{ "binding": "HUB", "service": "gear-world-hub" }, { "binding": "POSTERS", "service": "gear-world-posters" }],\r\n  "observability": { "enabled": true },\r\n  "routes": [{ "pattern": "technologygearworld.com", "custom_domain": true }]\r\n}\r\n';
  const r = addPricesJsonc(text);
  assert.equal(r.changed, true);
  assert.ok(r.text.includes('"services": [{ "binding": "PRICES", "service": "gear-world-prices" }, { "binding": "HUB"'));
  assert.ok(r.text.includes('// the Hub\r\n') && r.text.includes('"routes"'));
  assert.equal(addPricesJsonc(r.text).changed, false);
  assert.equal(addPricesJsonc('{ "name": "x", "observability": { "enabled": true } }').text.includes('"services": [{ "binding": "PRICES"'), true);
  assert.throws(() => addPricesJsonc('{ "name": "x", "services": [{ "binding": "PRICES", "service": "elsewhere" }] }'), /somewhere else/);
  assert.throws(() => addPricesJsonc('{ "name": "gear-world-prices" }'), /itself/);
  assert.throws(() => addPricesJsonc('[1]'), /not a Worker config/);
});

test('the 7 newer site tools add PRICES to the config on the PC with their other bindings (lessons L106), with a plan line', () => {
  for (const s of NEW) {
    const t = read(`tools/${s}-cloudflare.ps1`);
    assert.ok(t.charCodeAt(0) === 0xfeff, `${s}: UTF-8 with BOM`);
    assert.ok(!/[^\r]\n/.test(t), `${s}: CRLF`);
    assert.ok(t.includes("    @{ name = 'PRICES'; service = 'gear-world-prices'; file = 'prices-binding.mjs'; check = 'check'; add = 'add' }\r\n)"), s);
    assert.ok(t.includes("elseif ($b.name -eq 'PRICES') { Say ('  - Η σύνδεση PRICES (gear-world-prices) λείπει από τη ρύθμιση του υπολογιστή"), s);
  }
});
