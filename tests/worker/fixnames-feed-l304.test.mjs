// L304 (13 Dec 2026): names with "�" from the Linkwise download are repaired from the new feed, only when every other
// character is the same; nothing else of the product changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { repairWith, linkwiseKey, rowsSql, plan, sqlFiles, readFeed } from '../../tools/cleanup-rules/fixnames-feed.mjs';

test('L304: a run of "�" is one or two characters of the feed, and every other character must be the same', () => {
  assert.equal(repairWith('AMIO Βούρτσα καθ��ρισμού', 'AMIO Βούρτσα καθαρισμού'), 'AMIO Βούρτσα καθαρισμού');
  assert.equal(repairWith('��ανάρι 3ο στοπ', 'Φανάρι 3ο στοπ'), 'Φανάρι 3ο στοπ', 'at the start');
  assert.equal(repairWith('Διακόπτης ζών��ς', 'Διακόπτης ζώνης'), 'Διακόπτης ζώνης', 'at the end');
  assert.equal(repairWith('Κηροπήγιο ���Vavy» 15€', 'Κηροπήγιο «Vavy» 15€'), 'Κηροπήγιο «Vavy» 15€', 'a 3-byte sign');
  assert.equal(repairWith('Γού��ινο Χαλί (Φ160) �� New Plan', 'Γούνινο Χαλί (Φ160) – New Plan'), 'Γούνινο Χαλί (Φ160) – New Plan', 'two runs');
  assert.equal(repairWith('AMIO Βούρτσα καθ��ρισμού', 'AMIO Βούρτσα καθαρισμού χιονιού'), '', 'the feed name is longer: no sure repair');
  assert.equal(repairWith('AMIO Βούρτσα καθ��ρισμού', 'AMIO Brush καθαρισμού'), '', 'other characters differ');
  assert.equal(repairWith('Βούρτσα καθ��ρισμού', 'Βούρτσα καθ��ρισμού'), '', 'the feed is still broken');
  assert.equal(repairWith('Βούρτσα καθαρισμού', 'Βούρτσα καθαρισμού'), '', 'nothing broken');
  assert.equal(repairWith('Καπά��ι (Φ17x30.5) [A+B]*', 'Καπάκι (Φ17x30.5) [A+B]*'), 'Καπάκι (Φ17x30.5) [A+B]*', 'regex signs are plain text');
});

test('L304: the Linkwise key of older ("lw10814:<id>") and newer ("lw302-13457") sites; only Linkwise rows are read', () => {
  assert.deepEqual(linkwiseKey('lw10814:gounino-xali', 'gounino-xali'), { prog: '10814', id: 'gounino-xali' });
  assert.deepEqual(linkwiseKey('lw302-13457', '13457'), { prog: '302', id: '13457' });
  assert.deepEqual(linkwiseKey('lw302-13457', ''), { prog: '302', id: '13457' });
  assert.equal(linkwiseKey('cj8041662:horow-x', 'x'), null);
  assert.equal(linkwiseKey('bol1559450:4895156645917', ''), null);
  for (const layout of ['old', 'new']) {
    const sql = rowsSql(layout);
    assert.ok(/^SELECT /.test(sql) && !/[%<>&|^]/.test(sql), `${layout}: a plain SELECT with no cmd-line signs`);
    assert.ok(sql.includes("substr(awin_product_id, 1, 2) = 'lw'"));
    assert.equal(sql.includes('feed_product_name'), layout === 'old');
  }
});

test('L304: the plan changes only the broken fields, by id, with an exact rollback; the rest stays', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fixnames-feed-'));
  const csv = 'merchant_id,aw_product_id,merchant_product_id,product_name,merchant_category,brand_name\n'
    + '302,lw302-13457,13457,"Φανάρι 3ο στοπ NTY",Φανάρια > Τρίτα Στοπ,NTY\n'
    + '302,lw302-11779,11779,"Αμορτισέρ χώρου αποσκευών",Αμορτισέρ,NTY\n'
    + '302,lw302-99,99,"Καθ��ρισμός",Χ,Y\n';
  writeFileSync(join(dir, 'LINKWISE_302.csv.gz'), gzipSync(Buffer.from(csv, 'utf8')));
  const feed = await readFeed(join(dir, 'LINKWISE_302.csv.gz'), new Set(['13457', '11779', '99']));
  assert.equal(feed.get('13457').product_name, 'Φανάρι 3ο στοπ NTY');
  const rows = [
    { id: 457381, retailer: 'SavelTrade GR', awin_product_id: 'lw302-13457', merchant_product_id: '13457', product_name: '��ανάρι 3ο στοπ NTY', merchant_category: 'Φανάρια > Τρίτα Στοπ', brand: 'NTY' },
    { id: 457607, retailer: 'SavelTrade GR', awin_product_id: 'lw302-11779', merchant_product_id: '11779', product_name: 'Αμορτισέρ χ��ρου αποσκευών (παλιό)', merchant_category: 'Αμορτισέρ', brand: 'NTY' },
    { id: 9, retailer: 'SavelTrade GR', awin_product_id: 'lw302-99', merchant_product_id: '99', product_name: 'Καθ��ρισμός', merchant_category: 'Χ', brand: 'Y' },
    { id: 10, retailer: 'Other GR', awin_product_id: 'lw555-1', merchant_product_id: '1', product_name: 'Α��Β', merchant_category: '', brand: '' }
  ];
  const p = plan(rows, 'new', new Map([['302', feed]]));
  assert.deepEqual(p.rename.map(r => r.id), [457381]);
  assert.deepEqual(p.rename[0].set, { product_name: 'Φανάρι 3ο στοπ NTY' }, 'only the broken field');
  assert.deepEqual(p.skip.map(s => [s.id, s.why.split(':')[0]]), [[457607, 'product_name'], [9, 'the feed still has "�"'], [10, 'no feed LINKWISE_555.csv.gz on this PC']]);
  const f = sqlFiles(p);
  assert.equal(f.change, "UPDATE products SET product_name = 'Φανάρι 3ο στοπ NTY' WHERE id = 457381;\n");
  assert.equal(f.rollback, "UPDATE products SET product_name = '��ανάρι 3ο στοπ NTY' WHERE id = 457381;\n");
  assert.ok(!/product_slug|updated_at|price/.test(f.change), 'never the slug, the date or the price');
  // Older sites: feed_product_name is repaired too, from the same feed name.
  const old = plan([{ id: 1, retailer: 'SavelTrade GR', awin_product_id: 'lw302:13457', merchant_product_id: '13457', product_name: '��ανάρι 3ο στοπ NTY', feed_product_name: '��ανάρι 3ο στοπ NTY', merchant_category: 'Φανάρια > Τρίτα Στοπ', brand: 'NTY' }], 'old', new Map([['302', feed]]));
  assert.deepEqual(old.rename[0].set, { product_name: 'Φανάρι 3ο στοπ NTY', feed_product_name: 'Φανάρι 3ο στοπ NTY' });
});

test('L304: the command line writes the plan files the PowerShell tool reads', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fixnames-feed-cli-'));
  const csv = 'merchant_id,aw_product_id,merchant_product_id,product_name,merchant_category,brand_name\n302,lw302-13457,13457,Φανάρι 3ο στοπ,Φ,NTY\n';
  writeFileSync(join(dir, 'LINKWISE_302.csv.gz'), gzipSync(Buffer.from(csv, 'utf8')));
  const wr = '[WARNING] something\n' + JSON.stringify([{ results: [{ id: 457381, retailer: 'SavelTrade GR', awin_product_id: 'lw302-13457', merchant_product_id: '13457', product_name: '��ανάρι 3ο στοπ', merchant_category: 'Φ', brand: 'NTY' }], success: true }]);
  writeFileSync(join(dir, 'rows.json.txt'), wr);
  const out = join(dir, 'plan');
  execFileSync(process.execPath, ['tools/cleanup-rules/fixnames-feed.mjs', 'plan', join(dir, 'rows.json.txt'), out, 'new', dir]);
  assert.equal(readFileSync(join(out, 'counts.txt'), 'utf8').trim(), '1 0');
  assert.ok(existsSync(join(out, 'change.sql')) && existsSync(join(out, 'rollback.sql')));
  assert.match(readFileSync(join(out, 'plan.txt'), 'utf8'), /Φανάρι 3ο στοπ/);
  const sql = execFileSync(process.execPath, ['tools/cleanup-rules/fixnames-feed.mjs', 'sql', 'old']).toString().trim();
  assert.equal(sql, rowsSql('old'));
  const ps = readFileSync('tools/legacy-fix-names.ps1', 'utf8');
  assert.ok(ps.includes('-FromLinkwiseFeed') || ps.includes('FromLinkwiseFeed'), 'the PowerShell tool has the Linkwise mode');
  assert.ok(/ValidateSet\([^)]*'hgw'[^)]*'agw'[^)]*'sgw'/.test(ps), 'HGW, AGW and SGW can be repaired');
});
