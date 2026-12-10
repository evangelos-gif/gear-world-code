// Linkwise, 10 Dec 2026 (mega-prices on the owner's PC): 5 programmes, 4 at a time. After about 40 minutes Linkwise
// closed the connection of Public (469) and e-shop.gr (11754) in the middle of the answer (undici's TypeError
// «terminated»). The error was caught only around the start of the fetch, so it stopped the whole run («ERROR
// terminated»), left LINKWISE_469.csv.gz.part and LINKWISE_11754.csv.gz.part, and the report still said «ΕΤΟΙΜΟ» with
// exit 0. Now such an error fails ONLY that programme (after 2 more tries, 30 s and 90 s later, each into a fresh .part),
// its .part goes, the old copy stays, the others finish, and the tool ends with «ΠΡΟΣΟΧΗ» (exit 30).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { downloadAll, downloadProgramme, isNetworkError, errorText, RETRY_WAITS_MS, LINKWISE_COLUMNS } from '../../tools/linkwise-feed.mjs';

// A made-up affiliate code: the real one never goes into the repository.
const CODE = ['CD', '0005566'].join('');
const row = (p, i) => LINKWISE_COLUMNS.map(c => ({
  product_id: String(i), product_name: `Προϊόν ${p}-${i}`, price: '19,90', program_name: `Shop ${p}`,
  tracking_url: `https://go.linkwi.se/z/${p}-0/${CODE}/?lnkurl=${encodeURIComponent(`https://www.shop${p}.gr/p/${i}`)}`
})[c] || '').map(v => `"${v}"`).join(',');
const csv = (p, n) => [LINKWISE_COLUMNS.join(','), ...Array.from({ length: n }, (_, i) => row(p, i + 1))].join('\n') + '\n';
const terminated = () => new TypeError('terminated', { cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }) });
// An answer that sends part of the feed, then breaks off like undici does when the server closes the connection.
const broken = (p, err = terminated) => {
  let n = 0;
  const text = csv(p, 30);
  return new Response(new ReadableStream({
    pull(c) {
      n++;
      if (n === 1) c.enqueue(new TextEncoder().encode(text.slice(0, Math.floor(text.length / 2))));
      else c.error(err());
    }
  }), { status: 200, headers: { 'content-type': 'text/csv' } });
};
const prog = u => /\/proginc-(\d+)\//.exec(u)[1];
const parts = dir => readdirSync(dir).filter(f => f.endsWith('.part'));

test('10 Dec 2026: a connection cut in the middle of one feed fails only that programme; the others finish', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gw-lwmid-'));
  // The copy of Public we have: it must stay exactly as it was.
  const oldPublic = gzipSync(Buffer.from('data_feed_id,aw_product_id,product_name,aw_deep_link\n,lw469-1,old,https://go.linkwi.se/x\n'));
  writeFileSync(join(dir, 'LINKWISE_469.csv.gz'), oldPublic);
  const asked = {};
  const fetchImpl = async u => {
    const p = prog(u);
    asked[p] = (asked[p] || 0) + 1;
    if (p === '469') return broken(p); // every try breaks off
    if (p === '11754' && asked[p] === 1) return broken(p); // the first try breaks off, the second is whole
    await new Promise(r => setTimeout(r, 20)); // still running while 469 breaks off
    return new Response(csv(p, 40), { status: 200 });
  };
  const slept = [];
  const retries = [];
  const done = [];
  let waiting = '';
  const sleep = async ms => {
    slept.push(ms);
    // While it waits, its .part is there and EMPTY: another window still sees «a download is running» (L230).
    const f = join(dir, `LINKWISE_${waiting}.csv.gz.part`);
    assert.equal(existsSync(f) && statSync(f).size, 0, f);
  };
  const results = await downloadAll({ code: CODE, programs: ['138', '469', '13026', '11754', '12158'], archive: dir, stamp: 'S', fetchImpl,
    waits: [7, 11], sleep, onRetry: r => { waiting = String(r.programId); retries.push(`${r.programId}:${r.attempt}:${r.waitMs}`); }, onDone: r => done.push(String(r.programId)) });
  assert.deepEqual(results.map(r => [String(r.programId), r.ok]), [['138', true], ['469', false], ['11754', true], ['12158', true], ['13026', true]]);
  assert.deepEqual(done.sort(), ['11754', '12158', '13026', '138', '469'], 'every programme reports');
  const pub = results.find(r => String(r.programId) === '469');
  assert.match(pub.why, /^network error mid-download: terminated \(other side closed\), after \d+ bytes; tried 3 times, kept the old copy$/);
  assert.equal(pub.retries, 2);
  assert.equal(asked['469'], 3, 'the first try and 2 more');
  const eshop = results.find(r => String(r.programId) === '11754');
  assert.equal(eshop.rows, 40);
  assert.equal(eshop.retries, 1);
  assert.match(eshop.note, /^retried 1 time after: network error mid-download: terminated \(other side closed\)/);
  assert.deepEqual(retries.sort(), ['11754:1:7', '469:1:7', '469:2:11']);
  assert.deepEqual(slept.sort((a, b) => a - b), [7, 7, 11]);
  assert.deepEqual(parts(dir), [], 'no .part is left');
  assert.deepEqual(readFileSync(join(dir, 'LINKWISE_469.csv.gz')), oldPublic, 'the old copy of Public stays as it was');
  assert.equal(existsSync(join(dir, '_old', 'S', 'LINKWISE_469.csv.gz')), false);
  for (const p of ['138', '13026', '11754', '12158']) assert.equal(existsSync(join(dir, `LINKWISE_${p}.csv.gz`)), true, p);
  assert.ok(!JSON.stringify(results).includes(CODE), 'the code is in no result');
  // The real waits on the owner's PC: 30 s, then 90 s.
  assert.deepEqual(RETRY_WAITS_MS, [30000, 90000]);
});

test('10 Dec 2026: an error that is not the network stops that programme without new tries; no .part is left', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gw-lwmid2-'));
  let n = 0;
  const fetchImpl = async () => { n++; return broken('5', () => new Error('bad bytes in the answer')); };
  const r = await downloadProgramme({ code: CODE, programId: 5, archive: dir, stamp: 'S', fetchImpl, waits: [1, 1], sleep: async () => { throw new Error('no wait expected'); } });
  assert.equal(r.ok, false);
  assert.match(r.why, /^stopped mid-download: bad bytes in the answer, after \d+ bytes$/);
  assert.equal(n, 1);
  assert.deepEqual(readdirSync(dir), []);
  // A failure at the start of the fetch is reported as before (no new tries).
  const start = await downloadProgramme({ code: CODE, programId: 5, archive: dir, stamp: 'S', fetchImpl: async () => { throw new TypeError('fetch failed', { cause: new Error(`connect ECONNREFUSED ${CODE}`) }); } });
  assert.deepEqual(start, { programId: 5, ok: false, rows: 0, why: 'network: fetch failed (connect ECONNREFUSED ***)' });
  // A whole answer keeps the result exactly as before (no new keys).
  assert.deepEqual(await downloadProgramme({ code: CODE, programId: 5, archive: dir, stamp: 'S', fetchImpl: async () => new Response(csv('5', 3), { status: 200 }) }), { programId: 5, ok: true, rows: 3 });
});

test('10 Dec 2026: which errors are the network, and the words never hold the code', () => {
  for (const e of [terminated(), Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }), new DOMException('This operation was aborted', 'AbortError'),
    Object.assign(new Error('Premature close'), { code: 'ERR_STREAM_PREMATURE_CLOSE' }), new TypeError('fetch failed', { cause: Object.assign(new Error('x'), { code: 'UND_ERR_BODY_TIMEOUT' }) })]) {
    assert.equal(isNetworkError(e), true, e.message);
  }
  for (const e of [new Error('bad bytes in the answer'), new Error('ENOSPC: no space left on device'), null]) assert.equal(isNetworkError(e), false, String(e && e.message));
  assert.equal(errorText(terminated()), 'terminated (other side closed)');
  assert.equal(errorText(new Error(`GET /feeds/1.2/${CODE}/x failed`), CODE), 'GET /feeds/1.2/***/x failed');
  assert.equal(errorText(new Error(`for ${['CD', '987654'].join('')}`)), 'for CD***');
});

test('10 Dec 2026: the command line with a real connection cut by the server: RETRY lines, FAIL for that one, the others OK, exit 0', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gw-lwmid3-'));
  const server = createServer((q, s) => {
    const m = /\/proginc-(\d+)\//.exec(q.url || '');
    s.writeHead(200, { 'content-type': 'text/csv' });
    if (m && m[1] === '469') { s.write(csv('469', 30).slice(0, 900)); setTimeout(() => s.socket.destroy(), 30); return; }
    s.end(csv(m ? m[1] : '0', 25));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const run = () => new Promise(resolve => {
      execFile(process.execPath, ['tools/linkwise-feed.mjs', 'download', '--archive', dir, '--programs', '138,469', '--base', base],
        { env: { ...process.env, GW_LW_CODE: CODE, GW_LW_TEST_RETRY_WAIT_MS: '5' }, encoding: 'utf8' },
        (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    });
    const r = await run();
    assert.equal(r.stderr, '', 'nothing on stderr (Windows PowerShell 5.1 stops on it)');
    assert.equal(r.code, 0);
    const lines = r.stdout.trim().split('\n');
    assert.ok(lines.includes('OK 138 25'), r.stdout);
    assert.equal(lines.filter(l => /^RETRY 469 [12] 0 network error mid-download: terminated/.test(l)).length, 2, r.stdout);
    assert.ok(lines.some(l => /^FAIL 469 0 network error mid-download: terminated .*tried 3 times, kept the old copy$/.test(l)), r.stdout);
    assert.ok(lines.includes('SUMMARY 1 of 2 feeds, 25 rows'), r.stdout);
    assert.ok(!r.stdout.includes('ERROR'), r.stdout);
    assert.ok(!r.stdout.includes(CODE));
    assert.deepEqual(readdirSync(dir).sort(), ['LINKWISE_138.csv.gz']);
  } finally {
    server.close();
  }
});

test('10 Dec 2026: the download tool says «ΠΡΟΣΟΧΗ» with the programmes without a new feed and exits 30 (the chain goes on)', () => {
  const ps = readFileSync('tools/linkwise-feed-download.ps1', 'utf8');
  assert.ok(ps.includes("'ΠΡΟΣΟΧΗ: κατέβηκαν {0} από {1} feeds· χωρίς νέο feed: {2}'"), 'the last line');
  assert.ok(ps.includes('Finish 30'), 'exit 30 = done in part');
  assert.ok(ps.includes("'^RETRY (\\d+) (\\d+) (\\d+) ?(.*)$'"), 'the new tries are in the report');
  assert.ok(ps.includes('Finish 4'), 'no feed at all still stops (exit 4)');
  const b = readFileSync('tools/linkwise-feed-download.ps1');
  assert.deepEqual([...b.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 with BOM');
  assert.ok(!/[^\r]\n/.test(b.toString('utf8')), 'CRLF');
});
