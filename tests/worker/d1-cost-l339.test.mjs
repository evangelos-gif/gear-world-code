// Lessons L339 (19 Dec 2026): the Cloudflare bill of 21 Nov - 19 Dec 2026 was $139.73, nearly all D1 (rows written $80,
// rows read $56.80). Three changes of the code, each without changing what a visitor sees:
//   1. an import writes a product already on the site again only when something it shows changed (or it was hidden, or
//      its date is older than 7 days), not every product of the plan on every import;
//   2. an old product address (the variant lookup of the older sites) reads one shop's rows through the retailer index;
//   3. the numbers that change only with an import (census, counts, filters) are kept for six hours instead of one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { insertSql } from '../../tools/legacy-import-plan.mjs';
import { STATS_SECONDS } from '../../src/db.js';

const TABLE = `CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, awin_product_id TEXT NOT NULL UNIQUE, merchant_product_id TEXT, retailer TEXT NOT NULL,
  site_category TEXT NOT NULL, subcategory TEXT, brand TEXT, product_name TEXT NOT NULL, feed_product_name TEXT, price REAL NOT NULL,
  currency TEXT DEFAULT 'GBP', stock_status TEXT, merchant_category TEXT, image_url TEXT, affiliate_url TEXT NOT NULL, ean TEXT,
  is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX ux_products_refresh_stable_key ON products(retailer, merchant_product_id)
  WHERE merchant_product_id IS NOT NULL AND TRIM(merchant_product_id) <> '';
CREATE TABLE writes (n INTEGER);
INSERT INTO writes VALUES (0);
CREATE TRIGGER count_updates AFTER UPDATE ON products BEGIN UPDATE writes SET n = n + 1; END;`;

const item = (mid, over = {}) => ({
  awin_product_id: `123932:${mid}`, merchant_product_id: String(mid), retailer: 'Joybuy UK', site_category: 'Lighting', subcategory: 'Lamps',
  brand: 'B', product_name: `Lamp ${mid}`, feed_product_name: `Lamp ${mid}`, price: 10, currency: 'GBP', stock_status: 'in stock',
  merchant_category: 'x', image_url: 'https://i/x.jpg', affiliate_url: `https://www.awin1.com/x${mid}`, ean: null, ...over
});
const writes = db => db.prepare('SELECT n FROM writes').get().n;
const row = (db, mid) => db.prepare('SELECT price, is_active, updated_at, subcategory FROM products WHERE merchant_product_id = ?').get(String(mid));

for (const site of ['hgw', 'mgw', 'cgw']) {
  test(`L339 (${site}): an import writes again only the products that changed, were hidden, or are older than 7 days`, () => {
    const db = new DatabaseSync(':memory:');
    db.exec(TABLE);
    db.exec(insertSql([item(1), item(2), item(3), item(4)], '2026-12-10 10:00:00', { site }));
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM products').get().n, 4);
    db.exec("UPDATE products SET is_active = 0 WHERE merchant_product_id = '3'");
    db.exec("UPDATE products SET updated_at = '2026-12-01 09:00:00' WHERE merchant_product_id = '4'");
    db.exec('UPDATE writes SET n = 0');
    // The next import, two days later: 1 the same, 2 a new price, 3 hidden before, 4 checked 11 days ago, 5 new.
    db.exec(insertSql([item(1), item(2, { price: 12 }), item(3), item(4), item(5)], '2026-12-12 10:00:00', { site }));
    assert.equal(writes(db), 3, 'only 2, 3 and 4 are written again (5 is a new row)');
    assert.equal(row(db, 1).updated_at, '2026-12-10 10:00:00', 'the same product keeps its row and its date');
    assert.deepEqual([row(db, 2).price, row(db, 2).updated_at], [12, '2026-12-12 10:00:00'], 'a new price is written with today');
    assert.deepEqual([row(db, 3).is_active, row(db, 3).updated_at], [1, '2026-12-12 10:00:00'], 'a hidden product comes back');
    assert.equal(row(db, 4).updated_at, '2026-12-12 10:00:00', 'a date older than 7 days is renewed (L107 never hides it)');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM products').get().n, 5, 'no duplicates');
    // The same import again: nothing to write.
    db.exec('UPDATE writes SET n = 0');
    db.exec(insertSql([item(1), item(2, { price: 12 }), item(3), item(4), item(5)], '2026-12-12 11:00:00', { site }));
    assert.equal(writes(db), 0, 'a second run of the same plan writes nothing');
  });
}

test('L339: replaced subcategory names and kept names still update as before (L56, L79)', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(TABLE);
  db.exec(insertSql([item(1, { subcategory: 'Old Name' })], '2026-12-10 10:00:00', { site: 'hgw' }));
  db.exec('UPDATE writes SET n = 0');
  db.exec(insertSql([item(1, { subcategory: 'Old Name' })], '2026-12-11 10:00:00', { site: 'hgw', keepCategory: true, replace: ['Old Name'] }));
  assert.equal(writes(db), 1, 'a product with a replaced name is written');
  const sql = insertSql([item(1)], '2026-12-11 10:00:00', { site: 'hgw', keepNames: true });
  assert.ok(!/products\.product_name IS NOT/.test(sql), 'a kept name is not compared (it is not written either)');
  assert.match(sql, /products\.feed_product_name IS NOT excluded\.feed_product_name/, 'the feed name is compared');
  const cgw = insertSql([item(1)], 'x', { site: 'cgw' });
  assert.equal((cgw.match(/ WHERE products\./g) || []).length, 2, 'CGW: both upsert clauses only on a change');
});

test('L339: the variant lookup reads one shop through the retailer index; the numbers of an import are kept 6 hours', () => {
  const src = readFileSync('src/db.js', 'utf8');
  assert.ok(src.includes('SELECT id, product_name FROM products WHERE +is_active = 1 AND retailer = ? AND instr(affiliate_url, ?) > 0'));
  assert.ok(!src.includes('FROM products WHERE is_active = 1 AND retailer = ? AND instr(affiliate_url'));
  assert.equal(STATS_SECONDS, 6 * 3600);
});
