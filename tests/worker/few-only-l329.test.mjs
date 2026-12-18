// Lessons L329 (17 Dec 2026): Sporty Gear World after the Tradeinn import had 660,881 active rows, the 15 Greek shops
// 34,096. The Greek view shows only those shops, so its newest cards walked the newest-first index through 459,667 rows
// (nearly all Tradeinn) to find 11 (50 s of D1), and the whole site answered "busy" (503) or waited 20-40 s, the UK too.
// A view of a few retailers (an "only" list) on a site where they are a small part of the rows now reads only their rows,
// through idx_products_retailer, with exactly the same cards. These tests build such a shop: few Greek rows, many newer
// rows of one big retailer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as db from '../../src/db.js';
import { viewFor } from '../../src/lib/visibility.js';
import { TEST_DAY } from './test-clock.mjs';

const NOW = Date.parse(`${TEST_DAY}T12:00:00Z`);
const agw = (await import('../../sites/agw/site.config.js')).default;
const cgw = (await import('../../sites/cgw/site.config.js')).default;
const read = f => readFileSync(f, 'utf8');
const migrations = site => readdirSync(`sites/${site}/migrations`).sort().map(f => read(`sites/${site}/migrations/${f}`));
const withoutFast = list => list.filter(t => !/idx_products_cat_featured/.test(t)).join('\n');
const plain = x => JSON.parse(JSON.stringify(x));

function memD1(schema) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  const log = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { log.push({ text, args }); return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { log.push({ text, args }); const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, log, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
function random(seed) {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}
const GREEK = ['Autodoc GR', 'Battery Park GR', 'Elastika-Online GR'];
const CATS = ['tyres-wheels', 'garage-tools-equipment', 'ev-charging'];
// A shop like Sporty on 17 Dec 2026: `few` rows of the Greek shops (older), then `big` newer rows of VEVOR, which the
// Greek view does not show.
function shop(seed, few = 300, big = 3000) {
  const all = migrations('agw');
  const fast = memD1(all.join('\n'));
  const slow = memD1(withoutFast(all));
  const r = random(seed);
  const pick = a => a[Math.floor(r() * a.length)];
  const rows = [];
  for (let i = 1; i <= few + big; i++) {
    const greek = i <= few;
    const price = [9.99, 19.5, 25, 49, 60, 75, 99, 120][Math.floor(r() * 8)];
    const was = r() < 0.35 ? price * [1.04, 1.2, 1.5, 3][Math.floor(r() * 4)] : null;
    const gtin = r() < 0.6 ? String(4000000000000 + Math.floor(r() * 200)) : null;
    const seen = r() < 0.1 ? '2026-09-01 06:00:00' : '2026-10-19 06:00:00';
    const first = greek ? `2026-08-${String(1 + Math.floor(r() * 28)).padStart(2, '0')} 06:00:00` : `2026-10-${String(1 + Math.floor(r() * 18)).padStart(2, '0')} 06:00:00`;
    rows.push([`${i % 7}:${i}`, i % 7, `m${i}`, greek ? pick(GREEK) : 'VEVOR', pick(CATS), pick(['Michelin', 'Bosch', null]), `Product ${pick(['summer', 'winter', 'drill'])} ${i}`,
      `product-${i}`, price, was, r() < 0.85 ? 1 : 0, gtin, r() < 0.95 ? 1 : 0, first, seen]);
  }
  for (const d of [fast, slow]) {
    const ins = d.sql.prepare(`INSERT INTO products (stable_key, awin_advertiser_id, merchant_product_id, retailer, category_slug, brand, product_name, product_slug,
      price, was_price, currency, in_stock, image_url, affiliate_url, gtin, is_active, first_seen_at, last_seen_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', ?, 'https://img.example/x.jpg', 'https://example.com/x', ?, ?, ?, ?)`);
    for (const row of rows) ins.run(...row);
  }
  return { fast, slow };
}
const planOf = (d, q) => d.sql.prepare(`EXPLAIN QUERY PLAN ${q.text}`).all(...q.args).map(x => x.detail);

test('L329: fewOnly() names the retailers of an "only" view when they are a small part of the rows, never otherwise', () => {
  db.useLayout(agw);
  const gr = viewFor(agw, 'GR', NOW);
  const gb = viewFor(agw, 'GB', NOW);
  const census = (mine, other) => [{ c: 'tyres-wheels', r: gr.only[0], n: mine }, { c: 'tyres-wheels', r: 'VEVOR', n: other }];
  const term = db.fewOnly(gr, census(34096, 626785));
  assert.ok(term.startsWith(' AND p.retailer IN (') && term.includes(`'${gr.only[0]}'`), term);
  assert.ok(!term.includes('+p.'), 'a plain term, so idx_products_retailer can use it');
  assert.equal(db.fewOnly(gr, census(30, 70)), '', 'more than a quarter of the rows: the walk as before');
  assert.equal(db.fewOnly(gr, census(db.FEW_ROWS + 1, 10 * db.FEW_ROWS)), '', 'too many rows of its own');
  assert.equal(db.fewOnly(gr, []), '', 'no census');
  assert.equal(db.fewOnly(gb, census(10, 1000)), '', 'a view that hides retailers (the UK) keeps its walk');
  assert.equal(db.fewOnly(null, census(10, 1000)), '', 'no view');
  db.useLayout(cgw);
  assert.equal(db.fewOnly(viewFor(cgw, 'GR', NOW), census(10, 1000)), '', 'the older layout reads through its own view');
  db.useLayout(agw);
  assert.equal(db.FEW_SHARE, 0.25);
  assert.equal(db.FEW_INDEX, ' INDEXED BY idx_products_retailer');
});

test('L329: the Greek view of a shop with few Greek rows and many newer others: the same home page, lists and counts, read through idx_products_retailer', async () => {
  db.useLayout(agw);
  const gr = viewFor(agw, 'GR', NOW);
  for (const seed of [3, 4]) {
    const { fast, slow } = shop(seed);
    fast.log.length = 0;
    const home = plain(await db.homeData(fast, agw.categories.map(c => c.slug), { view: gr }));
    assert.deepEqual(home, plain(await db.homeData(slow, agw.categories.map(c => c.slug), { view: gr })), `home ${seed}`);
    assert.ok(home.newest.length > 0 && home.newest.every(p => GREEK.includes(p.retailer)), 'only Greek cards');
    for (const name of ['newest', 'deals']) {
      const q = fast.log.find(x => x.text.includes('INDEXED BY idx_products_retailer') && (name === 'newest' ? /first_seen_at DESC/.test(x.text) : /was_price DESC/.test(x.text)));
      assert.ok(q, `${name}: through the retailer index`);
      const plan = planOf(fast, q);
      assert.ok(plan.some(d => d.startsWith('SEARCH p USING INDEX idx_products_retailer (is_active=? AND retailer=?)')), `${name}: ${plan.join(' | ')}`);
    }
    assert.ok(!fast.log.some(x => /INDEXED BY idx_products_active_seen/.test(x.text)), 'never the newest-first walk');
    for (const cat of CATS) {
      for (const sort of ['featured', 'price-asc', 'price-desc', 'newest', 'saving']) {
        for (const extra of [{}, { inStock: true }, { brand: 'Bosch' }, { maxPrice: 50 }]) {
          const f = { category: cat, view: gr, ...extra };
          for (const page of [1, 2]) {
            fast.log.length = 0;
            const b = plain(await db.listProducts(fast, f, { sort, page, perPage: 12 }));
            assert.deepEqual(b, plain(await db.listProducts(slow, f, { sort, page, perPage: 12 })), `${seed} ${cat} ${sort} ${JSON.stringify(extra)} ${page}`);
            const cards = fast.log.find(x => /NOT EXISTS/.test(x.text));
            if (cards) assert.ok(cards.text.includes('INDEXED BY idx_products_retailer'), `${cat} ${sort}: through the retailer index`);
          }
        }
      }
    }
    // Every product (/api/products of the Hub and the app) and the counts: the same.
    assert.deepEqual(plain(await db.listProducts(fast, { view: gr }, { sort: 'newest' })), plain(await db.listProducts(slow, { view: gr }, { sort: 'newest' })), 'every product');
    assert.deepEqual(plain(await db.categoryCounts(fast, gr)), plain(await db.categoryCounts(slow, gr)), 'counts');
    // A search keeps the search index first (L313).
    fast.log.length = 0;
    assert.deepEqual(plain(await db.listProducts(fast, { search: 'winter', view: gr }, { sort: 'featured' })), plain(await db.listProducts(slow, { search: 'winter', view: gr }, { sort: 'featured' })), 'search');
    assert.ok(!fast.log.some(x => /INDEXED BY idx_products_retailer/.test(x.text)), 'not for a search');
  }
});

test('L329: the UK view (it hides retailers) and a view with most of the rows keep the walks of L159', async () => {
  db.useLayout(agw);
  const { fast, slow } = shop(5, 2000, 1000);
  const gr = viewFor(agw, 'GR', NOW);
  fast.log.length = 0;
  assert.deepEqual(plain(await db.homeData(fast, agw.categories.map(c => c.slug), { view: gr })), plain(await db.homeData(slow, agw.categories.map(c => c.slug), { view: gr })));
  assert.ok(fast.log.some(x => /INDEXED BY idx_products_active_seen/.test(x.text)), 'Greek rows are most of the shop: the newest-first walk');
  assert.ok(!fast.log.some(x => /INDEXED BY idx_products_retailer/.test(x.text)));
  const gb = viewFor(agw, 'GB', NOW);
  fast.log.length = 0;
  assert.deepEqual(plain(await db.listProducts(fast, { category: 'tyres-wheels', view: gb }, { sort: 'newest' })), plain(await db.listProducts(slow, { category: 'tyres-wheels', view: gb }, { sort: 'newest' })));
  assert.ok(!fast.log.some(x => /INDEXED BY idx_products_retailer/.test(x.text)), 'the UK: as before');
});

// Lessons L331 (17 Dec 2026): the subcategory counts of a category page (TGW laptops-computing in the Greek and German
// views: 2.2 s + 4.8 s of D1, the page answered 503) read a few-retailer view's own rows through idx_products_retailer too.
test('L331: subcategory counts of a few-retailer view: the same numbers, through idx_products_retailer; the UK view as before', async () => {
  db.useLayout(agw);
  const gr = viewFor(agw, 'GR', NOW);
  const gb = viewFor(agw, 'GB', NOW);
  const subs = [{ name: 'Car tyres' }, { name: 'Tools' }, { name: 'Winter', match: ['winter'], exclude: ['drill'] }];
  for (const seed of [5, 6]) {
    const { fast, slow } = shop(seed);
    for (const d of [fast, slow]) d.sql.exec("UPDATE products SET subcategory = CASE id % 3 WHEN 0 THEN 'Car tyres' WHEN 1 THEN 'Tools' ELSE NULL END");
    for (const cat of CATS) {
      fast.log.length = 0;
      const a = plain(await db.subcategoryCounts(fast, cat, subs, gr));
      assert.deepEqual(a, plain(await db.subcategoryCounts(slow, cat, subs, gr)), `${seed} ${cat}`);
      assert.ok(Object.values(a).some(n => n > 0), `${cat}: some Greek rows`);
      const reads = fast.log.filter(x => /COUNT\(\*\) AS n FROM products p/.test(x.text));
      assert.equal(reads.length, 2, 'the subcategories and the one by name');
      for (const q of reads) {
        assert.ok(q.text.includes('INDEXED BY idx_products_retailer') && q.text.includes(' AND p.retailer IN ('), `${cat}: through the retailer index`);
        const plan = planOf(fast, q);
        assert.ok(plan.some(d => d.startsWith('SEARCH p USING INDEX idx_products_retailer (is_active=? AND retailer=?)')), plan.join(' | '));
      }
      fast.log.length = 0;
      assert.deepEqual(plain(await db.subcategoryCounts(fast, cat, subs, gb)), plain(await db.subcategoryCounts(slow, cat, subs, gb)), `${seed} ${cat} UK`);
      assert.ok(!fast.log.some(x => /idx_products_retailer/.test(x.text)), 'the UK view hides retailers: as before');
    }
  }
  assert.match(read('src/db.js'), /Lessons L331/);
});

// Lessons L333 (18 Dec 2026): the cards of a few-retailer view on a site that groups offers are put in their order first
// (only id, in_stock, price, gtin, MATERIALIZED), then tested for a better offer of their group only until the page is
// full: Car's Greek tyres from 13.4 s (1,153,403 rows read) to 0.31 s, the same 24 cards.
test('L333: few-retailer cards are sorted first and tested for a better offer only until the page is full; the same cards', async () => {
  db.useLayout(agw);
  const gr = viewFor(agw, 'GR', NOW);
  const { fast, slow } = shop(7, 400, 3000);
  for (const cat of CATS) {
    for (const sort of ['featured', 'price-asc', 'newest']) {
      for (const page of [1, 2, 3]) {
        fast.log.length = 0;
        const f = { category: cat, view: gr };
        assert.deepEqual(plain(await db.listProducts(fast, f, { sort, page, perPage: 10 })), plain(await db.listProducts(slow, f, { sort, page, perPage: 10 })), `${cat} ${sort} ${page}`);
        const q = fast.log.find(x => /NOT EXISTS/.test(x.text));
        assert.ok(q && /WITH (gw_l\d+\(r\) AS \(VALUES [^)]*\)(, )?)*c AS MATERIALIZED \(SELECT p\.id AS id, p\.in_stock AS in_stock, p\.price AS price, p\.gtin AS gtin\s+FROM products p INDEXED BY idx_products_retailer WHERE /.test(q.text.replace(/\s+/g, ' ').replace(/WITH gw_l1\(r\) AS \(VALUES (\('[^']*'\)(, )?)+\), /, 'WITH ')), `${cat} ${sort}: sorted first`);
        assert.ok(/FROM c CROSS JOIN products p ON p\.id = c\.id WHERE NOT EXISTS/.test(q.text.replace(/\s+/g, ' ')), 'then walked in that order');
        const plan = planOf(fast, q).join(' | ');
        assert.match(plan, /MATERIALIZE c/, plan);
        assert.match(plan, /SCAN c/, plan);
      }
    }
  }
  const home = plain(await db.homeData(fast, agw.categories.map(c => c.slug), { view: gr }));
  assert.deepEqual(home, plain(await db.homeData(slow, agw.categories.map(c => c.slug), { view: gr })), 'the home page too');
  assert.match(read('src/db.js'), /Lessons L333/);
});
