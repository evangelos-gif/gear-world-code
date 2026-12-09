// Lessons L276 (9 Dec 2026): `kelkoo -Step report`, the read-only Reporting API helper. Its own token, one request at a
// time, never a click, never the token in an answer, the ~500-clicks-without-a-sale pause rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { report, reportDates, reportRows, KELKOO_REPORT_API, PAUSE_CLICKS } from '../../tools/kelkoo-api.mjs';

const NOW = new Date('2026-12-09T18:40:00Z');
const KEY = 'kk-report-token-0123456789abcdef';

function fakeFetch(answers) {
  const calls = [];
  let busy = 0;
  let maxBusy = 0;
  const fn = async (url, opts) => {
    calls.push({ url: new URL(url), opts });
    busy++;
    maxBusy = Math.max(maxBusy, busy);
    await new Promise(r => setTimeout(r, 1));
    busy--;
    const u = new URL(url);
    const a = answers(u, calls.length);
    return { ok: a.status >= 200 && a.status < 300, status: a.status, json: async () => a.body };
  };
  fn.calls = calls;
  fn.maxBusy = () => maxBusy;
  return fn;
}

const SITE_ROWS = [
  { publisherSubId: 'gw-tgw', clickCount: 40, leadCount: 35, saleCount: 1, leadEstimatedRevenueInGbp: 4.5, leadEstimatedRevenueInEur: 5.2 },
  { publisherSubId: 'gw-hgw', clickCount: 20, leadCount: 18, saleCount: 0, leadEstimatedRevenueInGbp: 1.25, leadEstimatedRevenueInEur: 1.45 },
  { publisherSubId: 'xyz', clickCount: 2, leadCount: 2, saleCount: 0 }
];
const MERCHANT_ROWS = [
  { merchantId: 11, merchantName: 'Alpha GR', clickCount: 612, saleCount: 0 },
  { merchantId: 12, merchantName: 'Beta UK', clickCount: 700, saleCount: 3 },
  { merchantId: 13, clickCount: 5, saleCount: 0 }
];

test('report dates: up to yesterday (UTC), 7 days by default, 1-90', () => {
  assert.deepEqual(reportDates(7, NOW), { start: '2026-12-02', end: '2026-12-08', days: 7 });
  assert.deepEqual(reportDates('x', NOW), { start: '2026-12-02', end: '2026-12-08', days: 7 });
  assert.equal(reportDates(1, NOW).start, '2026-12-08');
  assert.equal(reportDates(500, NOW).days, 90);
});

test('report rows: a JSON list, or a list under a common key', () => {
  assert.deepEqual(reportRows([{ a: 1 }]), [{ a: 1 }]);
  assert.deepEqual(reportRows({ rows: [{ a: 1 }] }), [{ a: 1 }]);
  assert.equal(reportRows({ nothing: 1 }), null);
});

test('report: by site and by merchant, the Reporting API with the bearer token, one request at a time, never the token in the lines', async () => {
  const f = fakeFetch(u => ({ status: 200, body: u.searchParams.get('groupBy') === 'merchantId' ? MERCHANT_ROWS : SITE_ROWS }));
  const r = await report(f, KEY, { days: 7, now: NOW });
  assert.equal(r.ok, true);
  assert.equal(f.calls.length, 2);
  assert.equal(f.maxBusy(), 1, 'one request at a time (the API allows 2 per token)');
  for (const c of f.calls) {
    assert.equal(`${c.url.origin}${c.url.pathname}`, KELKOO_REPORT_API);
    assert.equal(c.url.searchParams.get('start'), '2026-12-02');
    assert.equal(c.url.searchParams.get('end'), '2026-12-08');
    assert.equal(c.opts.headers.Authorization, `Bearer ${KEY}`);
    assert.equal(c.opts.headers.Accept, 'application/json');
    assert.ok(!c.url.toString().includes(KEY), 'the token never in a URL');
  }
  assert.deepEqual(f.calls.map(c => c.url.searchParams.get('groupBy')), ['publisherSubId', 'merchantId']);
  const text = r.lines.join('\n');
  assert.ok(!text.includes(KEY));
  assert.match(text, /TGW Technology: κλικ 40, leads 35, πωλήσεις 1, εκτίμηση εσόδων £4\.50 \/ €5\.20/);
  assert.match(text, /HGW Home: κλικ 20/);
  assert.match(text, /Χωρίς site \(άλλο publisherSubId\): κλικ 2/);
  assert.match(text, /Σύνολο: κλικ 62, leads 55, πωλήσεις 1, εκτίμηση εσόδων £5\.75 \/ €6\.65/);
  assert.ok(text.indexOf('TGW') > text.indexOf('HGW'), 'sites in the network order');
  assert.deepEqual(r.flagged, ['Alpha GR'], `only ${PAUSE_CLICKS}+ clicks and no sale`);
  assert.match(text, /ΠΡΟΣΟΧΗ: 1 κατάστημα\(τα\) με 500\+ κλικ χωρίς πώληση/);
  assert.match(text, /ΕΓΚΡΙΝΩ KELKOO ΠΑΥΣΗ/);
  assert.match(text, /id 13: κλικ 5/);
  assert.ok(!/\/out\/|go url/i.test(text));
});

test('report: yesterday not ready (501) asks one day earlier, once', async () => {
  const f = fakeFetch((u, n) => (n === 1 ? { status: 501, body: null } : { status: 200, body: u.searchParams.get('groupBy') === 'merchantId' ? [] : SITE_ROWS }));
  const r = await report(f, KEY, { days: 7, now: NOW });
  assert.equal(r.ok, true);
  assert.equal(r.end, '2026-12-07');
  assert.equal(f.calls[1].url.searchParams.get('end'), '2026-12-07');
  assert.match(r.lines.join('\n'), /Κανένα κατάστημα δεν έφτασε τα 500 κλικ/);
});

test('report: a token without the Reporting scope or the quota is a clear problem, nothing else asked', async () => {
  for (const [status, words] of [[401, /401/], [403, /ReportingAPI/], [429, /429/]]) {
    const f = fakeFetch(() => ({ status, body: null }));
    const r = await report(f, KEY, { now: NOW });
    assert.equal(r.ok, false);
    assert.equal(f.calls.length, 1);
    assert.match(r.lines.join('\n'), words);
    assert.match(r.lines.join('\n'), /ΠΡΟΒΛΗΜΑ/);
  }
});

test('report: the merchant list unreadable keeps the site numbers', async () => {
  const f = fakeFetch(u => (u.searchParams.get('groupBy') === 'merchantId' ? { status: 429, body: null } : { status: 200, body: { rows: SITE_ROWS } }));
  const r = await report(f, KEY, { now: NOW });
  assert.equal(r.ok, true);
  assert.match(r.lines.join('\n'), /Ανά κατάστημα: 🟡 δεν διαβάστηκε/);
  assert.match(r.lines.join('\n'), /Σύνολο: κλικ 62/);
});
