// L353 (22 Dec 2026): the download lists of a night run come from the rules of its pairs, never typed by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { feedIdsForPairs, feedIdsForSites, readPairs, readSites } from '../../tools/pairs-feed-ids.mjs';

function archive(names) {
  const dir = mkdtempSync(join(tmpdir(), 'gw-ids-test-'));
  for (const n of names) writeFileSync(join(dir, n), 'x');
  return dir;
}

test('L353: pairs from a list or a file:, comments and repeats left out', () => {
  assert.deepEqual(readPairs('bazta-ie:wgw, BAZTA-IE:wgw bad westwing-de:hgw x:tgw'), ['bazta-ie:wgw', 'westwing-de:hgw']);
  const dir = mkdtempSync(join(tmpdir(), 'gw-pairs-'));
  try {
    writeFileSync(join(dir, 'p.txt'), '# head\nbazta-ie:wgw  # Awin 116033\n\nkarcher:hgw\n');
    assert.deepEqual(readPairs('file:p.txt', dir), ['bazta-ie:wgw', 'karcher:hgw']);
    assert.throws(() => readPairs('file:none.txt', dir), /no pairs file/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const tue = readPairs('file:tools/massive/refresh-weekly-1222.txt', process.cwd());
  assert.ok(tue.length > 20 && tue.includes('bazta-ie:wgw') && tue.includes('westwing-de:hgw'), 'the retry list of 22 Dec 2026');
});

test('L353: each network from the files the rule reads; files no downloader writes are listed apart', async () => {
  const dir = archive(['AWIN_116033_102157.csv.gz', 'AWIN_116033_111945.csv.gz', 'DAISYCON_20705.csv.gz', 'DAISYCON_15138_DE.csv.gz',
    'DAISYCON_15138.csv.gz', '19475-retail-en_GB.csv.gz', 'CJ_5030015.csv.gz']);
  try {
    const ids = await feedIdsForPairs(['bazta-ie:wgw', 'bazta-ie:mgw', 'westwing-de:hgw', 'wb-drmartens-de:mgw', 'fila:wgw', 'karcher:hgw', 'natkina:wgw', 'no-such-rule-xyz:wgw'], { archive: dir });
    assert.deepEqual(ids.awin, ['81625', '116033'], 'Bazta IE from its files (once), Natkina from its rule (no file yet)');
    assert.deepEqual([ids.daisycon, ids.daisyconGroups], [[], [{ country: '', currency: 'EUR', ids: ['20705'] }]], 'Westwing DE sells in euros (L401)');
    assert.deepEqual(ids.cj, ['5030015']);
    assert.deepEqual(ids.other.map(o => o.key).sort(), ['fila', 'no-such-rule-xyz', 'wb-drmartens-de']);
    assert.match(ids.other.find(o => o.key === 'wb-drmartens-de').why, /DAISYCON_15138_DE/);
    assert.match(ids.other.find(o => o.key === 'fila').why, /19475-retail-en_GB/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('L353: the command line prints ASCII-only JSON (Windows PowerShell 5.1 reads it in the console code page)', () => {
  const dir = archive(['19475-retail-en_GB.csv.gz']);
  try {
    const out = execFileSync(process.execPath, ['tools/pairs-feed-ids.mjs', '--pairs', 'fila:wgw,bazta-ie:wgw', '--archive', dir], { encoding: 'utf8' });
    assert.ok(/^[\x20-\x7e]*$/.test(out), 'ASCII only');
    const j = JSON.parse(out);
    assert.equal(j.pairs, 2);
    assert.deepEqual(j.awin, ['116033']);
    assert.match(j.other[0].why, /διαβάζει/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L353 |'));
});

// L369 (24 Dec 2026): the shops of the seven newer sites too, each Daisycon programme in its shop's own currency or country.
test('L369: the downloads of new-engine shops come from sources.json', () => {
  assert.deepEqual(readSites('sgw:20372+86257, TGW:62773 sgw:20372'), ['sgw:20372', 'sgw:86257', 'tgw:62773']);
  assert.deepEqual(readSites('none'), []);
  assert.throws(() => readSites('hgw:123'), /wrong shop/);
  const ids = feedIdsForSites(['sgw:23314', 'sgw:17002', 'sgw:18704', 'bgw:20164', 'tgw:7918281', 'tgw:101', 'sgw:43953', 'sgw:99999999']);
  assert.deepEqual(ids.daisyconGroups, [{ country: '', currency: 'GBP', ids: ['23314'] }, { country: '', currency: 'EUR', ids: ['17002'] },
    { country: 'NL', currency: '', ids: ['18704'] }, { country: 'GB', currency: '', ids: ['20164'] }]);
  assert.deepEqual([ids.cj, ids.linkwise, ids.rakuten], [['7918281'], ['101'], ['43953']], 'the five Ugreen lines are one download');
  assert.deepEqual(ids.other.map(o => o.key), ['sgw:99999999']);
});

test('L369: the lists of 24 Dec 2026: every shop has a download', async () => {
  const sites = readSites('file:tools/massive/refresh-newsites-1224.txt');
  const pairs = readPairs('file:tools/massive/refresh-legacy-1224.txt');
  assert.equal(sites.length, 107);
  assert.equal(pairs.length, 35);
  assert.equal(pairs[34], 'lw-14113:hgw', 'VidaXL.gr, the biggest, last');
  assert.deepEqual(feedIdsForSites(sites).other, []);
  const p = await feedIdsForPairs(pairs);
  assert.deepEqual(p.other, []);
  assert.ok(p.linkwise.length >= 30);
});

// L401 (30 Dec 2026): each Daisycon programme of the pairs is asked in its rule's currency, never all of them in pounds.
test('L401: the Daisycon programmes of the night of 30 Dec 2026, per currency', async () => {
  const pairs = readPairs('file:tools/massive/night-1230.txt');
  const p = await feedIdsForPairs(pairs);
  assert.deepEqual(p.daisycon, ['19887', '20604', '20605'], 'Made in Design UK, BricoInn and KidInn in pounds');
  assert.deepEqual(p.daisyconGroups.map(g => [g.currency, g.ids.length]).sort(), [['EUR', 42], ['PLN', 1]]);
  const j = JSON.parse(execFileSync(process.execPath, ['tools/pairs-feed-ids.mjs', '--pairs', 'file:tools/massive/night-1230.txt', '--sites', 'zgw:20604,sgw:17002,pgw:12604'], { encoding: 'utf8' }));
  const all = [...j.daisycon, ...j.daisyconGroups.flatMap(g => g.ids)];
  assert.equal(new Set(all).size, all.length, 'each programme once, also BricoInn that is on an older and a newer site');
  assert.ok(j.daisyconGroups.find(g => g.currency === 'EUR').ids.includes('17002'));
  assert.deepEqual(j.daisyconGroups.find(g => g.currency === 'GBP').ids, ['12604']);
});
