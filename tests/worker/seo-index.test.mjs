// The index allowlist and "never 404 for a page Google knew" (chat 1, 11 Dec 2026; src/lib/seo-index.js, tools/seo-index.*).
// Google dropped Men's Gear World (29 Nov) and Technology Gear World (24 Oct) the day after imports of thousands of thin,
// duplicated product pages, and ~40% of Googlebot's product fetches on MGW were 404 or 301. These tests check:
//   - without the table, or with it empty, every page is EXACTLY as before (so ALL UPDATES may come before the tool);
//   - with a filled table only the listed products are index and in the product sitemaps; the others still open (200)
//     with noindex,follow; a site with only the mark 0 indexes no product; category pages after page 5 are noindex;
//   - an inactive product's address answers 301 to its category (or home), an unknown id stays 404, a renamed slug 301;
//   - the tool's pieces: Search Console lists, the SELECTs (no characters a cmd line would break), the UK view, the home
//     rule, the SQL files (fill, swap, rollback, off) on a real SQLite, and the PowerShell tool's table statement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { SEO_INDEX_SQL, MAX_INDEXED_PAGE, seoIndexOn, noSeoTable } from '../../src/lib/seo-index.js';
import { legacySlug } from '../../src/db.js';
import * as tool from '../../tools/seo-index.mjs';

const read = f => readFileSync(f, 'utf8');
const CODES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const OLD = new Set(['cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'wgw']);
const config = {};
for (const c of CODES) config[c] = (await import(`../../sites/${c}/site.config.js`)).default;

function memD1(...sql) {
  const db = new DatabaseSync(':memory:');
  for (const t of sql) if (t) db.exec(t);
  const log = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { log.push({ text, args }); return { results: db.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { log.push({ text, args }); const r = db.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(db.prepare(text).run(...args).changes) } })
  });
  return { sql: db, log, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const legacyDb = () => {
  const d = memD1(read('tests/fixtures/ggw-legacy-schema.sql'), read('tests/fixtures/mgw-seed.sql'));
  // 150 more clothing rows (8 pages of 24), an inactive row whose category has no page, all checked on 18 Oct 2026.
  const ins = d.sql.prepare(`INSERT INTO products (awin_product_id, merchant_product_id, retailer, site_category, brand, product_name, price, currency,
    stock_status, image_url, affiliate_url, is_active, created_at, updated_at) VALUES (?, ?, 'Finediam', 'Clothing', 'Kestrel', ?, ?, 'GBP', 'in_stock',
    'https://img.example/x.jpg', 'https://example.com/x', 1, '2026-10-02 10:00:00', '2026-10-18 06:00:00')`);
  for (let i = 1; i <= 150; i++) ins.run(`99${i}`, `SEO-${i}`, `Kestrel Plain Shirt Number ${i}`, 10 + i);
  d.sql.prepare(`INSERT INTO products (awin_product_id, merchant_product_id, retailer, site_category, brand, product_name, price, currency, stock_status,
    image_url, affiliate_url, is_active, created_at, updated_at) VALUES ('77001', 'GONE-1', 'Finediam', 'Old Category Name', 'Kestrel', 'Kestrel Old Hat', 12, 'GBP',
    'in_stock', 'https://img.example/h.jpg', 'https://example.com/h', 0, '2026-10-02 10:00:00', '2026-10-18 06:00:00')`).run();
  return d;
};
const tgwSchema = () => readdirSync('sites/tgw/migrations').filter(f => f.endsWith('.sql')).sort().map(f => read(`sites/tgw/migrations/${f}`)).join('\n');
const nativeDb = (withTable = true) => memD1(withTable ? tgwSchema() : tgwSchema().replace(SEO_INDEX_SQL, ''), read('tests/fixtures/tgw-seed.sql'));
const env = d => ({ DB: d, CLICK_LOG: 'off', EDGE_CACHE: 'off', FX_FETCH: async () => { throw new Error('offline'); } });
const workers = new Map();
function workerOf(site) { if (!workers.has(site)) workers.set(site, createWorker(site)); return workers.get(site); }
async function get(site, path, e) {
  const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
  return workerOf(site).fetch(req, e, { waitUntil: p => p });
}
const robots = html => (/<meta name="robots" content="([^"]+)"/.exec(html) || [])[1];
const canonical = html => (/<link rel="canonical" href="([^"]+)"/.exec(html) || [])[1];
const locs = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const fill = (d, ids, reason = 'old') => { for (const id of ids) d.sql.prepare('INSERT INTO seo_index (product_id, reason, added_at) VALUES (?, ?, ?)').run(id, reason, '2026-12-11 12:00:00'); };
const off = site => ({ ...site, seoIndex: false });
const mgwPath = (d, id) => `/product/${legacySlug(d.sql.prepare('SELECT product_name FROM products WHERE id = ?').get(id).product_name)}-${id}/`;

test('the 13 sites: the switch is on, each migration is exactly SEO_INDEX_SQL (ASCII, one statement, its own table)', () => {
  assert.equal(SEO_INDEX_SQL, 'CREATE TABLE IF NOT EXISTS seo_index (product_id INTEGER PRIMARY KEY, reason TEXT NOT NULL, added_at TEXT NOT NULL);');
  for (const c of CODES) {
    assert.equal(config[c].seoIndex, true, `${c}: seoIndex`);
    assert.equal(seoIndexOn(config[c]), true, c);
    const file = `sites/${c}/migrations/${OLD.has(c) ? '0003' : '0005'}_seo_index.sql`;
    const text = read(file);
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(text), `${c}: ASCII`);
    assert.deepEqual(text.split('\n').filter(l => l.trim() && !l.startsWith('--')), [SEO_INDEX_SQL], c);
  }
  assert.equal(seoIndexOn({}), false);
  assert.equal(seoIndexOn({ seoIndex: 'yes' }), false);
  assert.equal(MAX_INDEXED_PAGE, 5);
  assert.ok(noSeoTable(new Error('D1_ERROR: no such table: seo_index: SQLITE_ERROR')));
  assert.ok(!noSeoTable(new Error('D1_ERROR: no such table: products')));
  // The PowerShell tool sends exactly the same statement's table and knows the 13 databases.
  const ps = read('tools/seo-index.ps1');
  assert.ok(ps.includes(`$Statement = '${SEO_INDEX_SQL}'`));
  for (const c of CODES) assert.match(ps, new RegExp(`code = '${c}'; db = '[a-z-]+'; mig = '${OLD.has(c) ? '0003' : '0005'}_seo_index.sql'`), c);
  assert.ok(ps.includes("$Phrase = 'ΕΓΚΡΙΝΩ SEO INDEX ALL'"));
});

test('without the table, or with it empty, every page is exactly as with the switch off (the order with ALL UPDATES is safe)', async () => {
  for (const make of [() => legacyDb(), () => { const d = legacyDb(); d.sql.exec(SEO_INDEX_SQL); return d; }]) {
    const d = make();
    const site = config.mgw;
    for (const path of [mgwPath(d, 1), '/category/clothing/', '/category/clothing/?page=6', '/sitemap.xml', '/sitemap-products-1.xml', '/deals/']) {
      const a = await get(site, path, env(d));
      const b = await get(off(site), path, env(d));
      assert.equal(a.status, b.status, path);
      assert.equal(await a.text(), await b.text(), path);
    }
    assert.equal(robots(await (await get(site, mgwPath(d, 1), env(d))).text()), 'index,follow');
    assert.equal(robots(await (await get(site, '/category/clothing/?page=6', env(d))).text()), 'index,follow');
  }
  const d = nativeDb(false);
  const id = d.sql.prepare('SELECT id, product_slug FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get();
  const path = `/product/${id.product_slug}-${id.id}/`;
  const a = await get(config.tgw, path, env(d));
  assert.equal(a.status, 200);
  assert.equal(await a.text(), await (await get(off(config.tgw), path, env(d))).text());
});

test('a filled list: only its products are index and in the sitemaps; the others still open (200) with noindex,follow', async () => {
  const d = legacyDb();
  d.sql.exec(SEO_INDEX_SQL);
  fill(d, [1, 3, 40]);
  const site = config.mgw;
  const listed = await get(site, mgwPath(d, 1), env(d));
  assert.equal(listed.status, 200);
  const lh = await listed.text();
  assert.equal(robots(lh), 'index,follow');
  assert.equal(canonical(lh), `https://mensgearworld.com${mgwPath(d, 1)}`);
  const other = await get(site, mgwPath(d, 2), env(d));
  assert.equal(other.status, 200, 'never a 404 or a redirect for a product that is not listed');
  const oh = await other.text();
  assert.equal(robots(oh), 'noindex,follow');
  assert.equal(canonical(oh), `https://mensgearworld.com${mgwPath(d, 2)}`, 'canonical still itself');
  // The same page for the visitor: only the robots line differs from the switch off.
  const plain = await (await get(off(site), mgwPath(d, 2), env(d))).text();
  assert.equal(oh.replace('noindex,follow', 'index,follow'), plain);
  assert.match(oh, /href="\/out\/2"/);
  // Sitemaps: the index lists the id ranges up to the highest listed id; the range lists only the listed products.
  const idx = await (await get(site, '/sitemap.xml', env(d))).text();
  assert.deepEqual(locs(idx), ['https://mensgearworld.com/sitemap-static.xml', 'https://mensgearworld.com/sitemap-products-1.xml']);
  const sm = await (await get(site, '/sitemap-products-1.xml', env(d))).text();
  assert.deepEqual(locs(sm), [1, 3, 40].map(id => `https://mensgearworld.com${mgwPath(d, id)}`));
  assert.equal((await get(site, '/sitemap-products-2.xml', env(d))).status, 404);
  // A listed product that is inactive is not in the sitemap.
  d.sql.prepare('UPDATE products SET is_active = 0 WHERE id = 3').run();
  assert.equal(locs(await (await get(site, '/sitemap-products-1.xml', env(d))).text()).length, 2);
  // The allowlist sitemap query reads seo_index by its key and each product by its own key: no scan of products.
  const q = d.log.filter(x => /FROM seo_index s WHERE s\.product_id BETWEEN/.test(x.text)).pop();
  assert.ok(q, 'the allowlist sitemap query ran');
  const plan = d.sql.prepare('EXPLAIN QUERY PLAN ' + q.text).all(...q.args).map(r => r.detail).join(' | ');
  assert.ok(!/SCAN products/.test(plan), plan);
  assert.match(plan, /SEARCH s USING INTEGER PRIMARY KEY/);
  assert.match(plan, /SEARCH products USING .*rowid=\?/);
  // L313: "+p.is_active", so an index that starts with is_active (idx_products_deals on the live AGW) is never walked
  // instead: 728,366 rows read for one sitemap page before, 2 after.
  assert.match(q.text, /AND \+p\.is_active = 1/);
});

test('the mark 0 (no product qualifies): no product page indexed, no product sitemap; category pages after page 5 noindex', async () => {
  const d = legacyDb();
  d.sql.exec(SEO_INDEX_SQL);
  fill(d, [0], 'none');
  const site = config.mgw;
  assert.equal(robots(await (await get(site, mgwPath(d, 1), env(d))).text()), 'noindex,follow');
  assert.deepEqual(locs(await (await get(site, '/sitemap.xml', env(d))).text()), ['https://mensgearworld.com/sitemap-static.xml']);
  assert.equal((await get(site, '/sitemap-products-1.xml', env(d))).status, 404);
  for (let page = 1; page <= 8; page++) {
    const path = page > 1 ? `/category/clothing/?page=${page}` : '/category/clothing/';
    const r = await get(site, path, env(d));
    assert.equal(r.status, 200, path);
    const h = await r.text();
    assert.equal(robots(h), page > MAX_INDEXED_PAGE ? 'noindex,follow' : 'index,follow', path);
    assert.equal(canonical(h), `https://mensgearworld.com${path}`, `${path}: canonical itself`);
  }
  assert.equal((await get(site, '/category/clothing/?page=9', env(d))).status, 404);
  // Pages 1-5 never ask for the list (one read less); page 6 asks once.
  d.log.length = 0;
  await get(site, '/category/clothing/?page=5', env(d));
  assert.ok(!d.log.some(x => /seo_index/.test(x.text)));
  await get(site, '/category/clothing/?page=6', env(d));
  assert.equal(d.log.filter(x => /seo_index/.test(x.text)).length, 1);
});

test('the newer layout (TGW): the same rule on its own table', async () => {
  const d = nativeDb();
  const rows = d.sql.prepare('SELECT id, product_slug FROM products WHERE is_active = 1 ORDER BY id LIMIT 3').all();
  fill(d, [rows[0].id]);
  const at = r => `/product/${r.product_slug}-${r.id}/`;
  assert.equal(robots(await (await get(config.tgw, at(rows[0]), env(d))).text()), 'index,follow');
  const r2 = await get(config.tgw, at(rows[1]), env(d));
  assert.equal(r2.status, 200);
  assert.equal(robots(await r2.text()), 'noindex,follow');
  const all = [];
  for (const m of locs(await (await get(config.tgw, '/sitemap.xml', env(d))).text()).filter(u => /products-/.test(u))) {
    all.push(...locs(await (await get(config.tgw, new URL(m).pathname, env(d))).text()));
  }
  assert.deepEqual(all, [`https://technologygearworld.com${at(rows[0])}`]);
});

test('an inactive product answers 301 to its category (or home); unknown ids 404; renamed slugs and merged variants 301 as before', async () => {
  const d = legacyDb();
  const site = config.mgw;
  // Seed row 66: inactive, Clothing.
  const gone = await get(site, mgwPath(d, 66), env(d));
  assert.equal(gone.status, 301);
  assert.equal(gone.headers.get('location'), 'https://mensgearworld.com/category/clothing/');
  assert.equal(gone.headers.get('cache-control'), 'public, max-age=3600');
  // Any slug with that id: the same.
  assert.equal((await get(site, '/product/whatever-66/', env(d))).headers.get('location'), 'https://mensgearworld.com/category/clothing/');
  // Its category has no page on this site: the home page.
  const hat = d.sql.prepare("SELECT id FROM products WHERE product_name = 'Kestrel Old Hat'").get().id;
  const h = await get(site, mgwPath(d, hat), env(d));
  assert.equal(h.status, 301);
  assert.equal(h.headers.get('location'), 'https://mensgearworld.com/');
  // Not in the table at all: 404.
  assert.equal((await get(site, '/product/nothing-999999/', env(d))).status, 404);
  // Active with a renamed slug: one 301 to its address, as before.
  const moved = await get(site, '/product/old-name-1/', env(d));
  assert.equal(moved.status, 301);
  assert.equal(new URL(moved.headers.get('location')).pathname, mgwPath(d, 1));
  // A merged size variant (older layout, the same shop page): 301 to the card that stays, before the category rule.
  d.sql.prepare(`UPDATE products SET affiliate_url = 'https://www.awin1.com/cread.php?ued=https%3A%2F%2Fshop.example%2Fproducts%2Fsame-shirt%3Fvariant%3D1', retailer = 'Finediam' WHERE id IN (2, 66)`).run();
  const v = await get(site, mgwPath(d, 66), env(d));
  assert.equal(v.status, 301);
  assert.equal(new URL(v.headers.get('location')).pathname, mgwPath(d, 2));
  // The newer layout: inactive -> its category.
  const n = nativeDb();
  const row = n.sql.prepare('SELECT id, product_slug, category_slug FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get();
  n.sql.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(row.id);
  const g = await get(config.tgw, `/product/${row.product_slug}-${row.id}/`, env(n));
  assert.equal(g.status, 301);
  assert.equal(g.headers.get('location'), `https://technologygearworld.com/category/${row.category_slug}/`);
  assert.equal((await get(config.tgw, '/product/nothing-999999/', env(n))).status, 404);
});

// ---------- the tool ----------
test('Search Console lists: our data files and the exports (English, Greek, quotes), one site per domain, highest number', () => {
  const domains = { 'mensgearworld.com': 'mgw', 'womensgearworld.com': 'wgw' };
  assert.equal(tool.productIdOf('https://mensgearworld.com/product/aoc-t7-smartwatch-black-31766/'), 31766);
  assert.equal(tool.productIdOf('https://technologygearworld.com/product/wekome-tp-u179-black-suitable-for-ap-51/'), 51);
  assert.equal(tool.productIdOf('31766'), 31766);
  assert.equal(tool.productIdOf('https://mensgearworld.com/category/watches/'), 0);
  const data = '# Search Console, product pages\nproduct_id,impressions\n31766,61\n32054,4\n0,5\n7,0\n';
  assert.deepEqual(tool.parseGscText(data, { domains, fileSite: 'mgw' }), [{ site: 'mgw', id: 31766, impressions: 61 }, { site: 'mgw', id: 32054, impressions: 4 }]);
  const en = '﻿Top pages,Clicks,Impressions,CTR,Position\r\n"https://mensgearworld.com/product/a-b-c-1/",3,61,4.9%,5.4\r\nhttps://womensgearworld.com/product/x-2/,0,2,0%,40\r\nhttps://mensgearworld.com/category/watches/,0,9,0%,9\r\nhttps://example.com/product/z-3/,1,1,1%,1\r\n';
  assert.deepEqual(tool.parseGscText(en, { domains }), [{ site: 'mgw', id: 1, impressions: 61 }, { site: 'wgw', id: 2, impressions: 2 }]);
  const el = 'Κορυφαίες σελίδες,Κλικ,Εμφανίσεις,CTR,Θέση\nhttps://www.mensgearworld.com/product/q-5/,0,12,0%,9\n';
  assert.deepEqual(tool.parseGscText(el, { domains }), [{ site: 'mgw', id: 5, impressions: 12 }]);
  assert.deepEqual(tool.parseGscText('URL,Last crawled\nhttps://mensgearworld.com/product/q-5/,2026-12-01\n', { domains }), [], 'no impressions column: nothing');
  assert.deepEqual(tool.csvLine('"a,b","c""d",e'), ['a,b', 'c"d', 'e']);
});

test('the committed Search Console files: one per site at most, product ids only, each with at least 1 impression', async () => {
  const dir = 'tools/seo-index-data';
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    assert.match(f, /^[a-z]{3}\.txt$/, f);
    assert.ok(CODES.includes(f.slice(0, 3)), f);
    const text = read(`${dir}/${f}`);
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(text), `${f}: ASCII`);
    const lines = text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
    assert.equal(lines[0], 'product_id,impressions', f);
    for (const l of lines.slice(1)) assert.match(l, /^[1-9]\d{0,11},[1-9]\d*$/, `${f}: ${l}`);
    const rows = tool.parseGscText(text, { fileSite: f.slice(0, 3) });
    assert.equal(rows.length, lines.length - 1, f);
    assert.equal(new Set(rows.map(r => r.id)).size, rows.length, `${f}: each product once`);
  }
  const all = await tool.readGsc();
  assert.deepEqual([...all.keys()].sort(), [...CODES].sort());
});

test('the SELECTs: the layout\'s columns, id ranges, BETWEEN only (nothing a cmd line breaks), 400 Search Console ids each', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const old = tool.oldSelects(config.mgw, 60000, { before: '2026-11-15', now });
  assert.equal(old.length, 3);
  assert.equal(old[0], "SELECT id, retailer, merchant_product_id AS mpid, awin_product_id AS apid, created_at AS first_seen, updated_at AS last_seen, 'old' AS q FROM products WHERE id BETWEEN 1 AND 25000 AND is_active = 1 AND created_at BETWEEN '0' AND '2026-11-14~' AND updated_at BETWEEN '2026-11-11' AND '9' ORDER BY id");
  assert.match(old[2], /id BETWEEN 50001 AND 75000/);
  const tg = tool.oldSelects(config.tgw, 10, { before: '2026-10-24', now });
  assert.match(tg[0], /first_seen_at AS first_seen, last_seen_at AS last_seen/);
  assert.match(tg[0], /first_seen_at BETWEEN '0' AND '2026-10-23~' AND last_seen_at BETWEEN '2026-11-11' AND '9'/);
  assert.deepEqual(tool.oldSelects(config.mgw, 0, { now }), []);
  const ids = Array.from({ length: 900 }, (_, i) => 900 - i);
  const g = tool.gscSelects(config.mgw, [...ids, 5, 'x', -1]);
  assert.equal(g.length, 3);
  assert.match(g[0], /WHERE id IN \(1, 2, 3, /);
  assert.match(g[0], /'gsc' AS q/);
  for (const s of [...old, ...tg, ...g]) {
    assert.ok(!/[&|<>^%"]/.test(s), s.slice(0, 80));
    assert.ok(s.length < 7000, 'fits a cmd line');
  }
  assert.equal(tool.beforeFor('2026-11-15,tgw:2026-10-24', 'tgw'), '2026-10-24');
  assert.equal(tool.beforeFor('2026-11-15,tgw:2026-10-24', 'mgw'), '2026-11-15');
  assert.equal(tool.beforeFor('', 'mgw'), '2026-11-15');
  assert.throws(() => tool.beforeFor('15/11/2026', 'mgw'));
  assert.deepEqual(tool.rowsOfOutput('warning: x\n[\n {"results": [{"id": 1}], "success": true}\n]\n'), [{ id: 1 }]);
  assert.throws(() => tool.rowsOfOutput('X [ERROR] no such table'));
});

test('the plan: the UK view, the price check for "old" only, and ONE home per product across the network', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const fresh = '2026-12-10 06:00:00';
  const row = (id, retailer, mpid, q, first = '2026-10-01 10:00:00', last = fresh) => ({ id, retailer, mpid, apid: `a${id}`, first_seen: first, last_seen: last, q });
  const sites = { mgw: config.mgw, wgw: config.wgw, tgw: config.tgw };
  const rows = new Map([
    ['mgw', [row(1, 'Joybuy UK', 'AOC-T7', 'old'), row(2, 'Finediam', 'F-2', 'old'), row(3, 'TEMU', 'T-3', 'old'), row(4, 'Finediam', 'F-4', 'gsc', '2026-12-01 10:00:00', '2026-10-01 06:00:00'),
      row(5, 'Finediam', '', 'old'), row(6, 'Finediam', 'F-6', 'old', '2026-09-01 00:00:00')]],
    ['wgw', [row(10, 'Joybuy', 'AOC-T7', 'old', '2026-09-20 10:00:00'), row(11, 'Finediam', 'F-6', 'old', '2026-08-01 00:00:00'), row(12, 'Finediam', 'F-2', 'old', '2026-09-01 00:00:00')]],
    ['tgw', [row(20, 'Joybuy UK', 'AOC-T7', 'gsc'), row(21, 'Other Shop', '', 'old')]]
  ]);
  const gsc = new Map([['mgw', new Map([[4, 3], [99, 1]])], ['wgw', new Map()], ['tgw', new Map([[20, 61]])]]);
  // The mgw row 2 also has impressions: impressions come first, even before an older import elsewhere.
  rows.get('mgw').push(row(2, 'Finediam', 'F-2', 'gsc'));
  gsc.get('mgw').set(2, 1);
  const plan = tool.planAll(rows, gsc, sites, { now });
  const ids = c => plan.sites[c].rows.map(r => r.id);
  // AOC T7 is on three sites: TGW has the impressions, so it is indexed there only.
  assert.deepEqual(ids('tgw'), [20, 21]);
  // TEMU does not deliver to the UK (hidden); the stale gsc row 4 stays (its page is noindex while stale); row 5 has no
  // retailer id (no home rule); F-6 is older on WGW; F-2 has impressions on MGW.
  assert.deepEqual(ids('mgw'), [2, 4, 5]);
  assert.deepEqual(ids('wgw'), [11]);
  assert.deepEqual(plan.sites.mgw.rows.map(r => r.reason), ['old,gsc:1', 'gsc:3', 'old']);
  assert.equal(plan.sites.mgw.stats.hidden, 1);
  assert.equal(plan.sites.mgw.stats.gscMissing, 1, 'id 99 is not active or not there');
  assert.deepEqual(plan.sites.mgw.stats.notHomeTo, { tgw: 1, wgw: 1 });
  assert.deepEqual(plan.sites.wgw.stats.notHomeTo, { tgw: 1, mgw: 1 });
  // An "old" row with an old price check is left out (the SELECT asks for the check too; the plan checks again).
  const stale = tool.planAll(new Map([['mgw', [row(7, 'Finediam', 'F-7', 'old', '2026-10-01 10:00:00', '2026-10-01 06:00:00')]]]), new Map(), sites, { now });
  assert.deepEqual(stale.sites.mgw.rows, []);
  // A stale gsc row (25 impressions, price check too old) never takes the home from a fresh row on another site: the
  // product stays indexable on WGW (review of 11 Dec 2026). Alone, the stale row stays on its own site's list.
  const staleGsc = tool.planAll(new Map([['mgw', [row(40, 'Finediam', 'S-40', 'gsc', '2026-10-01 10:00:00', '2026-10-01 06:00:00')]], ['wgw', [row(41, 'Finediam', 'S-40', 'old')]]]),
    new Map([['mgw', new Map([[40, 25]])], ['wgw', new Map()]]), sites, { now });
  assert.deepEqual([staleGsc.sites.mgw.rows.length, staleGsc.sites.wgw.rows.map(r => r.id)], [0, [41]]);
  assert.deepEqual(staleGsc.sites.mgw.stats.notHomeTo, { wgw: 1 });
  const staleAlone = tool.planAll(new Map([['mgw', [row(42, 'Finediam', 'S-42', 'gsc', '2026-10-01 10:00:00', '2026-10-01 06:00:00')]]]), new Map([['mgw', new Map([[42, 5]])]]), sites, { now });
  assert.deepEqual(staleAlone.sites.mgw.rows.map(r => r.id), [42]);
  // Same first day on two sites, no impressions: the network order (MGW before TGW).
  const tie = tool.planAll(new Map([['tgw', [row(30, 'Finediam', 'Z', 'old')]], ['mgw', [row(31, 'Finediam', 'Z', 'old')]]]), new Map(), sites, { now });
  assert.deepEqual([tie.sites.mgw.rows.length, tie.sites.tgw.rows.length], [1, 0]);
  // The key: the shown retailer name (MGW shows "Joybuy UK" as "Joybuy"), letters and digits, the shop's own id first.
  assert.equal(tool.productKey(config.mgw, { retailer: 'Joybuy UK', mpid: ' AOC-T7 ' }), 'joybuy|m:aoc-t7');
  assert.equal(tool.productKey(config.wgw, { retailer: 'Joybuy', mpid: '', apid: '123' }), 'joybuy|a:123');
  assert.equal(tool.productKey(config.wgw, { retailer: 'Joybuy', mpid: '', apid: '' }), '');
  assert.equal(tool.productKey(config.tgw, { retailer: 'Joybuy UK', mpid: 'AOC-T7' }), 'joybuy|m:aoc-t7', 'the same shop under its other name');
  assert.equal(tool.retailerKey('Watch Enclave Affiliate Programme'), tool.retailerKey('Watch Enclave'));
  assert.notEqual(tool.retailerKey('Bazta IE'), tool.retailerKey('Bazta UK'));
  assert.equal(tool.retailerKey('Ζαπ Μπαταρίες GR'), 'ζαπμπαταρίεςgr', 'Greek names keep their letters');
});

test('the home rule never drops a product everywhere: each listed product stays on exactly ONE site (random networks)', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const sites = { cgw: config.cgw, mgw: config.mgw, wgw: config.wgw, tgw: config.tgw, hgw: config.hgw };
  const codes = Object.keys(sites);
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let round = 0; round < 30; round++) {
    const rows = new Map(codes.map(c => [c, []]));
    const gsc = new Map(codes.map(c => [c, new Map()]));
    let id = 1;
    for (let k = 0; k < 40; k++) {
      // One product (one shop id) on 1-5 random sites, sometimes with impressions, sometimes the same first day.
      const on = codes.filter(() => rnd(2) === 0);
      for (const c of on.length ? on : [codes[rnd(codes.length)]]) {
        const r = { id: id++, retailer: ['Finediam', 'Joybuy UK', 'Joybuy'][rnd(3)].replace('Joybuy UK', 'Joybuy'), mpid: `K${k}`, apid: '', first_seen: `2026-10-0${1 + rnd(3)} 10:00:00`, last_seen: '2026-12-10 06:00:00', q: 'old' };
        rows.get(c).push(r);
        if (rnd(3) === 0) { rows.get(c).push({ ...r, q: 'gsc' }); gsc.get(c).set(r.id, 1 + rnd(4)); }
      }
    }
    const plan = tool.planAll(rows, gsc, sites, { now });
    const listedBy = new Map();
    const keptBy = new Map();
    for (const c of codes) {
      const ids = new Set(plan.sites[c].rows.map(r => r.id));
      for (const r of rows.get(c)) {
        const key = tool.productKey(sites[c], r);
        if (!listedBy.has(key)) listedBy.set(key, new Set());
        listedBy.get(key).add(c);
        if (ids.has(r.id)) { if (!keptBy.has(key)) keptBy.set(key, new Set()); keptBy.get(key).add(c); }
      }
    }
    for (const [key, on] of listedBy) {
      const kept = keptBy.get(key) || new Set();
      assert.equal(kept.size, 1, `round ${round}, ${key}: indexed on exactly one site (on ${[...on].join(',')}, kept ${[...kept].join(',')})`);
      assert.ok(on.has([...kept][0]), `${key}: its home is one of the sites that list it`);
    }
  }
});

test('the SQL files on a real SQLite: fill a copy, swap it in (the previous list kept), roll back, switch off', () => {
  const rows = Array.from({ length: 1203 }, (_, i) => ({ id: i + 1, reason: i % 2 ? 'old' : "gsc:4" }));
  const sql = tool.fillSql(rows, '2026-12-11 12:00:00');
  assert.equal((sql.match(/^INSERT INTO seo_index_next /gm) || []).length, 3);
  assert.ok(sql.split('\n').every(l => l.length < 90000));
  assert.throws(() => tool.fillSql(rows, '2026-12-11'));
  const db = new DatabaseSync(':memory:');
  db.exec(read('sites/mgw/migrations/0003_seo_index.sql'));
  db.exec("INSERT INTO seo_index VALUES (7, 'old', '2026-12-01 00:00:00')");
  db.exec(sql);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index_next').get().n, 1203);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index').get().n, 1, 'the live list unchanged until the swap');
  db.exec(tool.SWAP_SQL);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index').get().n, 1203);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index_prev').get().n, 1);
  assert.equal(db.prepare("SELECT sql FROM sqlite_master WHERE name = 'seo_index'").get().sql, SEO_INDEX_SQL.replace('CREATE TABLE IF NOT EXISTS seo_index ', 'CREATE TABLE "seo_index" ').replace(/;$/, ''));
  // Again (a second run): the previous list is replaced by the one before.
  db.exec(tool.fillSql(rows.slice(0, 10), '2026-12-12 12:00:00'));
  db.exec(tool.SWAP_SQL);
  assert.deepEqual([db.prepare('SELECT COUNT(*) AS n FROM seo_index').get().n, db.prepare('SELECT COUNT(*) AS n FROM seo_index_prev').get().n], [10, 1203]);
  db.exec(tool.ROLLBACK_SQL);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index').get().n, 1203);
  db.exec(tool.OFF_SQL);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM seo_index').get().n, 0, 'off: an empty list, every page as before');
  // A first run (no list yet): fill, then the first swap.
  const fresh = new DatabaseSync(':memory:');
  fresh.exec(tool.fillSql([], '2026-12-11 12:00:00'));
  fresh.exec(tool.SWAP_FIRST_SQL);
  assert.deepEqual(fresh.prepare('SELECT product_id, reason FROM seo_index').all().map(r => ({ ...r })), [{ product_id: 0, reason: 'none' }], 'no product: the mark 0');
  assert.equal(tool.tableRows([]).length, 1);
});
