// L404 (part A of the D1 costs, 31 Dec 2026): the older sites' search index is written only when a searchable text changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = readFileSync('tests/fixtures/ggw-legacy-schema.sql', 'utf8');
const NARROW = readFileSync('tools/fts-trigger-narrow.sql', 'utf8');
const WIDE = readFileSync('tools/fts-trigger-wide.sql', 'utf8');

function db() {
  const d = new DatabaseSync(':memory:');
  d.exec(SCHEMA);
  const cols = d.prepare('PRAGMA table_info(products)').all().filter(c => c.notnull && c.dflt_value === null && !c.pk).map(c => c.name);
  const all = [...new Set(['product_name', 'brand', 'subcategory', 'retailer', 'merchant_category', ...cols])];
  d.prepare(`INSERT INTO products (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')})`).run(...all.map(c => (c === 'product_name' ? 'Blue lantern' : c)));
  return d;
}
const found = (d, w) => d.prepare('SELECT COUNT(*) AS n FROM products_fts WHERE products_fts MATCH ?').get(w).n;
const writes = (d, sql) => { const t = () => d.prepare('SELECT total_changes() AS n').get().n; const a = t(); d.exec(sql); return t() - a; };

test('L404: a price or a date writes no search index any more, a new name still does; the way back is the old trigger', () => {
  const d = db();
  const price = "UPDATE products SET price = 12.5, updated_at = '2027-01-02 01:00:00' WHERE id = 1";
  const before = writes(d, price);
  d.exec(NARROW);
  assert.equal(writes(d, price), 1, 'only the product itself');
  assert.ok(before > 1, 'the old trigger wrote the index at every change');
  d.exec("UPDATE products SET product_name = 'Red kettle' WHERE id = 1");
  assert.deepEqual([found(d, 'kettle'), found(d, 'lantern')], [1, 0]);
  d.exec("UPDATE products SET retailer = 'Coes' WHERE id = 1");
  assert.equal(found(d, 'coes'), 1);
  d.exec("INSERT INTO products_fts(products_fts) VALUES('integrity-check')");
  d.exec(WIDE);
  assert.equal(writes(d, price), before);
  assert.equal(found(d, 'kettle'), 1);
});
