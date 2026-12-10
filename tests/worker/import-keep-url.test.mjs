// An import keeps the page address of a product that is already on the site (chat 4, 10 Dec 2026: Search Console
// «Page with redirect» on bikergearworld.com, «…48-size-22611» had become «…48-black-size-22611» after an import
// renamed the product, so the address Google knew now answered with a 301). The owner approved: a product already on
// the site keeps its address; only a new product gets a new one. The new engine sites (AGW, BGW, PGW, SGW, TGW, VGW,
// ZGW) keep product_slug and still take the feed's new name; the older sites (CGW, GGW, HGW, KGW, MGW, WGW) build the
// address from the saved name (src/db.js legacySlug), so there the saved name stays (capitals only may change) and the
// feed's new name goes to feed_product_name. On both, the sitemap lists only the kept address, which answers 200, and the
// new name's address answers with a 301 to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { legacySlug } from '../../src/db.js';
import { slugify } from '../../src/lib/text.js';
import { planBgwImport } from '../../tools/bgw-import-plan.mjs';
import { insertSql } from '../../tools/legacy-import-plan.mjs';
import bgwSite from '../../sites/bgw/site.config.js';
import wgwSite from '../../sites/wgw/site.config.js';

function d1(sql) {
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const FX_FETCH = async () => new Response(JSON.stringify([{ base: 'GBP', quote: 'EUR', rate: 1.15, date: '2026-10-20' }]),
  { headers: { 'Content-Type': 'application/json' } });
const fetchOn = (site, host) => {
  const worker = createWorker(site);
  return (path, env) => worker.fetch(new Request(`https://${host}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' }, redirect: 'manual' }), env, { waitUntil: p => p });
};

// ---------- new engine (BGW, the site of the finding) ----------

const HEAD = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,brand_name,in_stock,ean\n';
const link = p => `https://www.awin1.com/pclick.php?p=${p}&a=1&m=27920`;

// One BGW import, as the site tool runs it: the plan of these feed lines, then its SQL files in order.
async function importBgw(db, lines, when) {
  const dir = mkdtempSync(join(tmpdir(), 'bgw-keep-url-'));
  const arc = join(dir, 'GW_AWIN_BULK_ARCHIVE');
  mkdirSync(arc);
  writeFileSync(join(arc, 'AWIN_27920_66977.csv.gz'), gzipSync(HEAD + lines.join('\n') + '\n'));
  const sources = join(dir, 'sources.json');
  writeFileSync(sources, JSON.stringify({ sources: [{ advertiserId: 27920, feedIds: [66977], retailer: 'Webbs Motorcycles', currency: 'GBP', approved: true }] }));
  const out = join(dir, 'out');
  const { report } = await planBgwImport({ archive: arc, sourcesFile: sources, outDir: out, now: new Date(when) });
  const files = readdirSync(join(out, 'sql')).sort();
  for (const f of files) db.exec(readFileSync(join(out, 'sql', f), 'utf8'));
  return { report, sql: files.filter(f => f !== '9999-finish.sql').map(f => readFileSync(join(out, 'sql', f), 'utf8')).join('\n') };
}

function bgwDb() {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync('sites/bgw/migrations').filter(f => f.endsWith('.sql')).sort()) sql.exec(readFileSync(`sites/bgw/migrations/${f}`, 'utf8'));
  return sql;
}

const LOCK_OLD = 'Oxford Monster XL Disc Lock 48 Size';
const LOCK_NEW = 'Oxford Monster XL Disc Lock 48 Black Size';
const COVER = 'Lexmoto 125cc Scooter Cover';
const line = (p, mid, name, price) => `${link(p)},${name},${p},${mid},https://img.example/${p}.jpg,,${price},GBP,Oxford,1,`;

test('new engine (BGW): a renamed product keeps its address through a second import; its name and price follow the feed', async () => {
  const sql = bgwDb();
  await importBgw(sql, [line(1, 'W-1', LOCK_OLD, '49.99')], '2026-10-19T09:00:00Z');
  const first = sql.prepare("SELECT id, product_name, product_slug FROM products WHERE stable_key = '27920:W-1'").get();
  assert.ok(first, 'the first import adds the product');
  assert.equal(first.product_slug, slugify(first.product_name), 'a new product gets the address of its name');
  const oldName = first.product_name;

  const second = await importBgw(sql, [line(1, 'W-1', LOCK_NEW, '44.99'), line(2, 'W-2', COVER, '19.99')], '2026-10-20T09:00:00Z');
  assert.doesNotMatch(second.sql, /product_slug = excluded/, 'no import line rewrites the address of a product already there');
  assert.match(second.report, /Page addresses: a product already on the site keeps its address/);
  const after = sql.prepare("SELECT id, product_name, product_slug, price FROM products WHERE stable_key = '27920:W-1'").get();
  assert.equal(after.id, first.id, 'the same row');
  assert.notEqual(after.product_name, oldName, 'the name follows the feed');
  assert.match(after.product_name, /Black/);
  assert.equal(after.price, 44.99, 'the price follows the feed');
  assert.equal(after.product_slug, first.product_slug, 'the address stays the one Google knows');
  assert.notEqual(slugify(after.product_name), first.product_slug, 'the new name would have given another address');

  // A new product of the same import: the address of its own name.
  const cover = sql.prepare("SELECT id, product_name, product_slug FROM products WHERE stable_key = '27920:W-2'").get();
  assert.ok(cover, 'the new product is added');
  assert.equal(cover.product_slug, slugify(cover.product_name));

  // A third run of the same feed changes nothing in the address either (repeating an import is safe).
  await importBgw(sql, [line(1, 'W-1', LOCK_NEW, '44.99'), line(2, 'W-2', COVER, '19.99')], '2026-10-20T10:00:00Z');
  assert.equal(sql.prepare("SELECT product_slug FROM products WHERE stable_key = '27920:W-1'").get().product_slug, first.product_slug);
});

test('new engine (BGW): the sitemap lists only the kept address, which answers 200; the new name\'s address 301s to it', async () => {
  const sql = bgwDb();
  await importBgw(sql, [line(1, 'W-1', LOCK_OLD, '49.99')], '2026-10-19T09:00:00Z');
  await importBgw(sql, [line(1, 'W-1', LOCK_NEW, '44.99'), line(2, 'W-2', COVER, '19.99')], '2026-10-20T09:00:00Z');
  const p = sql.prepare("SELECT id, product_name, product_slug FROM products WHERE stable_key = '27920:W-1'").get();
  const c = sql.prepare("SELECT id, product_name, product_slug FROM products WHERE stable_key = '27920:W-2'").get();
  const kept = `/product/${p.product_slug}-${p.id}/`;
  const byName = `/product/${slugify(p.product_name)}-${p.id}/`;
  assert.notEqual(kept, byName);
  const get = fetchOn(bgwSite, 'bikergearworld.com');
  const env = { DB: d1(sql), FX_FETCH, CLICK_LOG: 'off' };

  const map = await (await get('/sitemap-products-1.xml', env)).text();
  assert.ok(map.includes(`https://bikergearworld.com${kept}`), 'the kept address is in the sitemap');
  assert.ok(!map.includes(byName), 'the new name\'s address is not');
  assert.ok(map.includes(`https://bikergearworld.com/product/${slugify(c.product_name)}-${c.id}/`), 'a new product: the address of its name');

  const page = await get(kept, env);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Black/, 'the page shows the new name');
  const moved = await get(byName, env);
  assert.equal(moved.status, 301);
  assert.equal(new URL(moved.headers.get('location')).pathname, kept, 'one step to the kept address');
  assert.equal((await get(`/product/${c.product_slug}-${c.id}/`, env)).status, 200);
});

test('new engine: keepSiteNames (L79) still keeps name, address and description; other shops keep only the address', async () => {
  const sql = bgwDb();
  await importBgw(sql, [line(1, 'W-1', LOCK_OLD, '49.99')], '2026-10-19T09:00:00Z');
  const before = sql.prepare("SELECT product_name, product_slug FROM products WHERE stable_key = '27920:W-1'").get();
  const dir = mkdtempSync(join(tmpdir(), 'bgw-keep-names-'));
  writeFileSync(join(dir, 'AWIN_27920_66977.csv.gz'), gzipSync(HEAD + line(1, 'W-1', LOCK_NEW, '39.99') + '\n'));
  const sources = join(dir, 'sources.json');
  writeFileSync(sources, JSON.stringify({ sources: [{ advertiserId: 27920, feedIds: [66977], retailer: 'Webbs Motorcycles', currency: 'GBP', approved: true, keepSiteNames: true }] }));
  const out = join(dir, 'out');
  await planBgwImport({ archive: dir, sourcesFile: sources, outDir: out, now: new Date('2026-10-20T09:00:00Z') });
  for (const f of readdirSync(join(out, 'sql')).sort()) sql.exec(readFileSync(join(out, 'sql', f), 'utf8'));
  const after = sql.prepare("SELECT product_name, product_slug, price FROM products WHERE stable_key = '27920:W-1'").get();
  assert.deepEqual([after.product_name, after.product_slug, after.price], [before.product_name, before.product_slug, 39.99]);
});

// ---------- older layout (WGW: most of the Linkwise GR pairs; CGW, GGW, HGW, KGW, MGW the same SQL) ----------

const LEGACY_UNIQUE_AWIN = 'CREATE UNIQUE INDEX ux_test_awin ON products(awin_product_id);';
const row = (aid, mid, name, price, extra = {}) => ({
  awin_product_id: aid, merchant_product_id: mid, retailer: 'Philip Jones Jewellery', site_category: 'Clothing', subcategory: 'T-Shirt', brand: 'B',
  product_name: name, feed_product_name: name, price, currency: 'GBP', stock_status: 'in stock', merchant_category: 'Women > Clothing',
  image_url: 'https://img.example/x.jpg', affiliate_url: 'https://www.awin1.com/cread.php?awinmid=1&awinaffid=3057233', ean: null, updated_at: '2026-10-20 06:00:00', ...extra
});

function legacyDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('tests/fixtures/ggw-legacy-schema.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/wgw-seed.sql', 'utf8'));
  sql.exec(LEGACY_UNIQUE_AWIN);
  return sql;
}

test('older layout: an existing product keeps its saved name and so its address; the feed name and the price follow the feed', () => {
  for (const site of ['wgw', 'mgw', 'hgw', 'kgw', 'ggw', 'cgw']) {
    const sql = legacyDb();
    sql.exec(insertSql([row('990001', 'PJ-1', 'Cotton Tee 48 Size', 20)], '2026-10-19 06:00:00', { site }));
    const before = sql.prepare("SELECT id, product_name FROM products WHERE awin_product_id = '990001'").get();
    sql.exec(insertSql([row('990001', 'PJ-1', 'Cotton Tee 48 Black Size', 18), row('990002', 'PJ-2', 'Linen Shirt Blue', 30)], '2026-10-20 06:00:00', { site }));
    const after = sql.prepare("SELECT id, product_name, feed_product_name, price FROM products WHERE awin_product_id = '990001'").get();
    assert.equal(after.id, before.id, site);
    assert.equal(after.product_name, 'Cotton Tee 48 Size', `${site}: the saved name, so the address, stays`);
    assert.equal(legacySlug(after.product_name), legacySlug(before.product_name));
    assert.equal(after.feed_product_name, 'Cotton Tee 48 Black Size', `${site}: the feed's new name is kept next to it`);
    assert.equal(after.price, 18, `${site}: the price follows the feed`);
    assert.equal(sql.prepare("SELECT product_name FROM products WHERE awin_product_id = '990002'").get().product_name, 'Linen Shirt Blue', `${site}: a new product comes in with the feed name`);
  }
});

test('older layout: a change of capitals only (same address) still updates the name; Greek names keep theirs', () => {
  const sql = legacyDb();
  sql.exec(insertSql([row('990003', 'PJ-3', 'COTTON TEE 48', 20), row('990004', 'LW-4', 'Φόρεμα Midi Μαύρο 42', 25)], '2026-10-19 06:00:00', { site: 'wgw' }));
  sql.exec(insertSql([row('990003', 'PJ-3', 'Cotton Tee 48', 20), row('990004', 'LW-4', 'Φόρεμα Midi Μαύρο Βαμβακερό 42 XL', 24)], '2026-10-20 06:00:00', { site: 'wgw' }));
  const tee = sql.prepare("SELECT product_name FROM products WHERE awin_product_id = '990003'").get();
  assert.equal(tee.product_name, 'Cotton Tee 48', 'capitals only: the address is the same, so the name follows the feed');
  const dress = sql.prepare("SELECT product_name, feed_product_name, price FROM products WHERE awin_product_id = '990004'").get();
  assert.equal(dress.product_name, 'Φόρεμα Midi Μαύρο 42', 'midi-42 stays midi-42 (the new name would give midi-42-xl)');
  assert.equal(dress.feed_product_name, 'Φόρεμα Midi Μαύρο Βαμβακερό 42 XL');
  assert.equal(dress.price, 24);
});

test('older layout (WGW): the sitemap lists only the kept address, which answers 200; the new name\'s address 301s to it', async () => {
  const sql = legacyDb();
  sql.exec(insertSql([row('990001', 'PJ-1', 'Cotton Tee 48 Size', 20)], '2026-10-19 06:00:00', { site: 'wgw' }));
  sql.exec(insertSql([row('990001', 'PJ-1', 'Cotton Tee 48 Black Size', 18), row('990002', 'PJ-2', 'Linen Shirt Blue', 30)], '2026-10-20 06:00:00', { site: 'wgw' }));
  const p = sql.prepare("SELECT id FROM products WHERE awin_product_id = '990001'").get();
  const n = sql.prepare("SELECT id FROM products WHERE awin_product_id = '990002'").get();
  const kept = `/product/cotton-tee-48-size-${p.id}/`;
  const byName = `/product/cotton-tee-48-black-size-${p.id}/`;
  const get = fetchOn(wgwSite, 'womensgearworld.com');
  const env = { DB: d1(sql) };
  const map = await (await get('/sitemap-products-1.xml', env)).text();
  assert.ok(map.includes(`https://womensgearworld.com${kept}`), 'the kept address is in the sitemap');
  assert.ok(!map.includes(byName));
  assert.ok(map.includes(`https://womensgearworld.com/product/linen-shirt-blue-${n.id}/`), 'a new product: the address of its name');
  assert.equal((await get(kept, env)).status, 200);
  const moved = await get(byName, env);
  assert.equal(moved.status, 301);
  assert.equal(new URL(moved.headers.get('location')).pathname, kept);
});
