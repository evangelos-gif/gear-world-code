// Clean-up rule "pure-natural-gr": the shop leaves Linkwise at the end of 28 Dec 2026. Only its own active cards are hidden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as rule from '../../tools/cleanup-rules/pure-natural-gr.mjs';

test('pure-natural-gr hides every active card of that shop only, and the rollback shows them again', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE products (id INTEGER PRIMARY KEY, retailer TEXT, site_category TEXT, product_name TEXT, affiliate_url TEXT, is_active INTEGER, updated_at TEXT)');
  const add = db.prepare("INSERT INTO products VALUES (?, ?, 'Beauty', 'x', 'https://go.linkwi.se/z/1/', ?, '')");
  add.run(1, 'Pure Natural GR', 1); add.run(2, 'Pure Natural GR', 0); add.run(3, 'Pharm24 GR', 1); add.run(4, 'Pure Natural GR', 1);
  for (const f of ['summarySql', 'samplesSql', 'idsSql', 'keptSql']) assert.doesNotMatch(rule[f](), /[%<>&|^]/, f);
  const ids = db.prepare(rule.idsSql()).all().map(r => r.id);
  assert.deepEqual(ids, [1, 4]);
  const active = () => db.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id').all().map(r => r.id);
  db.exec(rule.updateSql(ids, false));
  assert.deepEqual(active(), [3]);
  assert.deepEqual(db.prepare(rule.idsSql()).all(), []);
  db.exec(rule.updateSql(ids, true));
  assert.deepEqual(active(), [1, 3, 4]);
});
