// Lessons L287 (chat 3, 8 Dec 2026): a shop is hidden by an import's finish file only where the import keeps at least
// half of what the site shows of it now (tools/tgw-import-plan.mjs hideGuardSql). PCHUB.UK's feed came with its columns
// shifted, no row passed, and 19,330 cards on TGW (2,805 on PGW) were hidden; with the guard they stay as they are and
// one import_runs row names the shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { hideGuardSql, planImport } from '../../tools/tgw-import-plan.mjs';

const LINE = '2026-12-08 11:45:18';
const OLD = '2026-11-29 22:32:50';

function db() {
  const d = new DatabaseSync(':memory:');
  d.exec(`CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, awin_advertiser_id INTEGER, retailer TEXT, is_active INTEGER NOT NULL DEFAULT 1,
    last_seen_at TEXT, updated_at TEXT);
    CREATE TABLE import_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL DEFAULT (datetime('now')), source TEXT NOT NULL,
    inserted INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0, deactivated INTEGER NOT NULL DEFAULT 0, notes TEXT);`);
  return d;
}
function shop(d, id, seen, old, hiddenBefore = 0) {
  const ins = d.prepare('INSERT INTO products (awin_advertiser_id, is_active, last_seen_at, updated_at) VALUES (?, ?, ?, ?)');
  for (let i = 0; i < seen; i++) ins.run(id, 1, LINE, LINE);
  for (let i = 0; i < old; i++) ins.run(id, 1, OLD, OLD);
  for (let i = 0; i < hiddenBefore; i++) ins.run(id, 0, OLD, OLD);
}
const shown = (d, id) => d.prepare('SELECT COUNT(*) AS n FROM products WHERE awin_advertiser_id = ? AND is_active = 1').get(id).n;

test('L287: a shop that keeps nothing or under half of what it shows keeps every card; at half or more the rest is hidden', () => {
  const d = db();
  shop(d, 126641, 0, 10);       // PCHUB.UK: the feed broken at the source, nothing kept
  shop(d, 8, 4, 6);             // 4 of 10: under half
  shop(d, 7, 5, 5);             // 5 of 10: half
  shop(d, 61655, 8, 2, 30);     // 8 of 10 (the 30 hidden earlier do not count)
  shop(d, 9, 0, 10);            // not read by this import
  for (const s of hideGuardSql([126641, 8, 7, 61655], LINE)) d.exec(s);
  assert.equal(shown(d, 126641), 10, 'PCHUB.UK: nothing hidden');
  assert.equal(shown(d, 8), 10, 'under half: nothing hidden');
  assert.equal(shown(d, 7), 5, 'half: the 5 not seen are hidden');
  assert.equal(shown(d, 61655), 8, 'the 2 not seen are hidden');
  assert.equal(shown(d, 9), 10, 'a shop this import did not read is never touched');
  const runs = d.prepare('SELECT source, deactivated, notes FROM import_runs').all();
  assert.equal(runs.length, 1);
  assert.match(runs[0].source, /^L287 held: /);
  assert.deepEqual(runs[0].source.slice('L287 held: '.length).split(', ').sort(), ['126641=0/10', '8=4/10']);
  assert.match(runs[0].notes, /nothing of these shops hidden/);
});

test('L287: no shop held, no note; no shop read, no statement', () => {
  const d = db();
  shop(d, 7, 9, 1);
  for (const s of hideGuardSql([7], LINE)) d.exec(s);
  assert.equal(shown(d, 7), 9);
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM import_runs').get().n, 0);
  assert.deepEqual(hideGuardSql([], LINE), []);
  assert.deepEqual(hideGuardSql(null, LINE), []);
});

test('L287: the finish file of a plan carries the guard, and a first import of a new shop still loads in full', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'l287-'));
  const a = join(dir, 'GW_AWIN_BULK_ARCHIVE');
  mkdirSync(a);
  const head = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,in_stock,brand_name\n';
  const row = i => `https://www.awin1.com/pclick.php?p=${i}&a=1&m=126641,Samsung Galaxy Tab S9 128GB Graphite ${i},${i},M${i},https://img.example/${i}.jpg,Tablets,${300 + i}.00,GBP,1,Samsung\n`;
  writeFileSync(join(a, 'AWIN_126641_1.csv.gz'), gzipSync(head + row(1) + row(2)));
  const sf = join(dir, 'sources.json');
  writeFileSync(sf, JSON.stringify({ sources: [{ advertiserId: 126641, retailer: 'PCHUB.UK', currency: 'GBP', condition: 'new', approved: true }] }));
  const out = join(dir, 'out');
  mkdirSync(out);
  await planImport({ archive: a, sourcesFile: sf, outDir: out, now: new Date('2026-12-08T11:45:18Z') });
  const finish = readFileSync(join(out, 'sql', '9999-finish.sql'), 'utf8');
  assert.match(finish, /INSERT INTO import_runs \(source, inserted, updated, deactivated, notes\) SELECT 'L287 held: '/);
  // L342: the shop's name rides along, so the passes go through the retailer index.
  assert.match(finish, /WHERE awin_advertiser_id IN \(126641\) AND is_active = 1 AND retailer IN \('PCHUB.UK'\) AND last_seen_at < '2026-12-08 11:45:18' AND awin_advertiser_id IN \(SELECT awin_advertiser_id FROM products WHERE awin_advertiser_id IN \(126641\) AND is_active = 1 AND retailer IN \('PCHUB.UK'\) GROUP BY awin_advertiser_id HAVING SUM\(last_seen_at >= '2026-12-08 11:45:18'\) \* 2 >= COUNT\(\*\)\);/);
  const d = db();
  for (const s of finish.split('\n').filter(l => /^(UPDATE|INSERT INTO import_runs \(source, inserted, updated, deactivated, notes\) SELECT)/.test(l))) d.exec(s);
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM import_runs').get().n, 0, 'an empty table: nothing to hold');
});

// Lessons L342 (chat 3, 20 Dec 2026): with the shops' names the finish passes use the index (is_active, retailer) instead of
// reading every product (SGW: 664,112 rows per pass, D1 "Upstream service unavailable [code: 7009]" three times).
test('L342: with names, the same result through the retailer index; a product under another name is never hidden', () => {
  const d = new DatabaseSync(':memory:');
  d.exec(`CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, awin_advertiser_id INTEGER, retailer TEXT, is_active INTEGER NOT NULL DEFAULT 1,
    last_seen_at TEXT, updated_at TEXT);
    CREATE INDEX idx_products_retailer ON products (is_active, retailer);
    CREATE TABLE import_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL DEFAULT (datetime('now')), source TEXT NOT NULL,
    inserted INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0, deactivated INTEGER NOT NULL DEFAULT 0, notes TEXT);`);
  const ins = d.prepare('INSERT INTO products (awin_advertiser_id, retailer, is_active, last_seen_at, updated_at) VALUES (?, ?, 1, ?, ?)');
  for (let i = 0; i < 906; i++) ins.run(123932, 'Joybuy', LINE, LINE);
  for (let i = 0; i < 156; i++) ins.run(123932, 'Joybuy', OLD, OLD);
  for (let i = 0; i < 3; i++) ins.run(123932, 'Joybuy (old name)', OLD, OLD);
  for (let i = 0; i < 40; i++) ins.run(95937, 'Addmotor US', OLD, OLD);
  const sql = hideGuardSql([123932], LINE, ['Joybuy', 'Joybuy', '', null]);
  assert.equal(sql.length, 2);
  for (const s of sql) assert.match(s, /AND retailer IN \('Joybuy'\)/, 'each pass names the shop once');
  const plan = d.prepare(`EXPLAIN QUERY PLAN ${sql[1].replace(/^UPDATE products SET .*? WHERE /, 'SELECT id FROM products WHERE ').replace(/;$/, '')}`).all().map(r => r.detail).join(' | ');
  assert.match(plan, /USING (COVERING )?INDEX idx_products_retailer/, plan);
  assert.doesNotMatch(plan, /SCAN products(?! USING)/, plan);
  for (const s of sql) d.exec(s);
  const n = (id, name) => d.prepare('SELECT COUNT(*) AS n FROM products WHERE awin_advertiser_id = ? AND retailer = ? AND is_active = 1').get(id, name).n;
  assert.equal(n(123932, 'Joybuy'), 906, 'the 156 not seen are hidden');
  assert.equal(n(123932, 'Joybuy (old name)'), 3, 'another name: left as it is');
  assert.equal(n(95937, 'Addmotor US'), 40, 'a shop this import did not read is never touched');
  assert.deepEqual(hideGuardSql([7], LINE, []), hideGuardSql([7], LINE), 'no names: the SQL is exactly as before');
});
