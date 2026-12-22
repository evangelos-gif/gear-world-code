// L352 (22 Dec 2026): tools/import-why.mjs says, read-only, why a pair of the older sites stayed out of a dry run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { leftOutPairs, parsePairs, summaryLines, why } from '../../tools/import-why.mjs';

const NOW = new Date('2026-12-22T12:00:00Z');
function archive(files) {
  const dir = mkdtempSync(join(tmpdir(), 'gw-why-test-'));
  for (const [name, hoursOld] of files) {
    const f = join(dir, name);
    writeFileSync(f, 'x');
    const t = (NOW.getTime() - hoursOld * 3600e3) / 1000;
    utimesSync(f, t, t);
  }
  return dir;
}

test('L352: the pairs come from -Pairs or from the "έξω:" lines of an OVERNIGHT_IMPORT report', () => {
  assert.deepEqual(parsePairs('bazta-ie:wgw, fila:MGW bad westwing-de:xyz fila:mgw'), ['bazta-ie:wgw', 'fila:mgw']);
  const report = ['Πέρασαν τη δοκιμή: 240 από 327.', '  έξω: sleepzone-us:hgw: η δοκιμή τελείωσε με exit 10',
    '  έξω: bazta-ie:wgw: η δοκιμή τελείωσε με exit 10', '  baccus:mgw: exit 0'].join('\r\n');
  assert.deepEqual(leftOutPairs(report), ['sleepzone-us:hgw', 'bazta-ie:wgw']);
});

test('L352: no feed file, an old file next to a fresh one, all fresh', async () => {
  let dir = archive([]);
  try { assert.equal((await why('bazta-ie:wgw', { archive: dir, now: NOW })).reason, 'no-file'); } finally { rmSync(dir, { recursive: true, force: true }); }
  dir = archive([['AWIN_116033_1001.csv.gz', 50], ['AWIN_116033_1002.csv.gz', 2]]);
  try {
    const r = await why('bazta-ie:wgw', { archive: dir, now: NOW });
    assert.equal(r.reason, 'some-old');
    assert.deepEqual(r.stale, ['AWIN_116033_1001.csv.gz']);
    assert.ok(r.lines.some(l => l.includes('AWIN_116033_1001.csv.gz') && l.includes('ΠΑΛΙΟ')));
    assert.ok(!r.lines.some(l => l.includes('AWIN_116033_1002.csv.gz') && l.includes('ΠΑΛΙΟ')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  dir = archive([['AWIN_116033_1002.csv.gz', 2]]);
  try {
    const stub = n => async ({ outDir }) => { writeFileSync(join(outDir, 'plan.json'), JSON.stringify({ sites: { wgw: { products: n } } })); return { rows: 10, products: n, rejected: { 'not for this site': [1, 2] } }; };
    assert.equal((await why('bazta-ie:wgw', { archive: dir, now: NOW, plan: stub(0) })).reason, 'no-products');
    assert.equal((await why('bazta-ie:wgw', { archive: dir, now: NOW, plan: stub(5) })).reason, 'ok-now');
    const err = await why('bazta-ie:wgw', { archive: dir, now: NOW, plan: async () => { throw new Error('bad header'); } });
    assert.equal(err.reason, 'plan-error');
    assert.ok(err.lines.some(l => l.includes('bad header')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.equal((await why('no-such-rule-xyz:wgw', { archive: tmpdir(), now: NOW })).reason, 'no-rule');
  assert.match(summaryLines([{ pair: 'a:wgw', reason: 'no-file' }, { pair: 'b:wgw', reason: 'no-file' }]).join('\n'), /κανένα αρχείο feed: 2 \(a:wgw, b:wgw\)/);
});

test('L352: the tool is read-only (no wrangler, no D1, no -Apply)', () => {
  for (const f of ['tools/import-why.mjs', 'tools/import-why.ps1']) {
    const t = readFileSync(f, 'utf8');
    assert.ok(!/wrangler|d1 execute|-Apply|unlinkSync|renameSync/i.test(t), f);
  }
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L352 |'));
});
