// Lessons L375 (owner, 25 Dec 2026, block of chat 1 «κλικ Hub, Group και Mega Stores σε D1»): every link of the Hub to a
// page of the 13 sites carries ?via=hub; that page passes the mark on to its buttons to the retailer (/out/<id>?…&via=hub)
// and their click is recorded with page_path "(hub)", like "(app)" for the app, so the Hub's clicks are not counted twice.
// The page keeps one cached copy (via is added after the cache). Fake database, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, withViaHub } from '../../src/engine.js';
import { cacheKeyUrl } from '../../src/lib/visibility.js';
import { productPath } from '../../src/lib/text.js';
import tgw from '../../sites/tgw/site.config.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.3 Mobile/15E148 Safari/604.1';
function tgwDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('sites/tgw/migrations/0001_init.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/tgw-seed.sql', 'utf8'));
  sql.prepare('UPDATE products SET last_seen_at = ?').run(new Date().toISOString().slice(0, 19).replace('T', ' '));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { sql, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const FX_FETCH = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } });
const worker = createWorker(tgw);
const open = (path, env, headers = {}) => {
  const r = new Request(`https://${tgw.domain}${path}`, { headers: { 'User-Agent': IPHONE, ...headers } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  return worker.fetch(r, env, { waitUntil: p => p });
};

test('L375: withViaHub adds via=hub to every /out/ button once, keeps ?b=, leaves other links and other types alone', async () => {
  const html = '<a href="/out/12">A</a><a class="bar" href="/out/13?b=bar">B</a><a href="/out/14?via=hub">C</a><a href="/category/x/">D</a>';
  const out = await (await withViaHub(new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': '1' } }))).text();
  assert.equal(out, '<a href="/out/12?via=hub">A</a><a class="bar" href="/out/13?b=bar&via=hub">B</a><a href="/out/14?via=hub">C</a><a href="/category/x/">D</a>');
  const json = await withViaHub(new Response('{"href":"/out/1"}', { headers: { 'Content-Type': 'application/json' } }));
  assert.equal(await json.text(), '{"href":"/out/1"}');
});

test('L375: a product page opened from the Hub has via=hub on its buttons, the same page without it has none; one cache copy', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const p = DB.sql.prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get();
  const path = productPath(p);
  const hub = await (await open(`${path}?via=hub`, env)).text();
  const plain = await (await open(path, env)).text();
  const outs = s => [...s.matchAll(/href="(\/out\/\d+[^"]*)"/g)].map(m => m[1]);
  assert.ok(outs(hub).length > 0, 'the page has buttons to the retailer');
  for (const h of outs(hub)) assert.match(h, /[?&]via=hub$/, h);
  for (const h of outs(plain)) assert.ok(!h.includes('via='), h);
  assert.equal(cacheKeyUrl(`https://${tgw.domain}${path}?via=hub`), cacheKeyUrl(`https://${tgw.domain}${path}`));
});

test('L375: the click of such a button is recorded with page_path "(hub)"; a click of the site itself keeps its page', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const p = DB.sql.prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get();
  const ref = `https://${tgw.domain}${productPath(p)}`;
  const a = await open(`/out/${p.id}?via=hub`, env, { 'Sec-Fetch-Site': 'same-origin', Referer: `${ref}?via=hub` });
  assert.equal(a.status, 302);
  assert.equal(new URL(a.headers.get('location')).searchParams.get('clickref'), `tgw-${p.id}`, 'the clickref sent to Awin does not change');
  await open(`/out/${p.id}`, env, { 'Sec-Fetch-Site': 'same-origin', Referer: ref });
  const rows = DB.sql.prepare('SELECT page_path FROM affiliate_clicks ORDER BY id').all().map(r => r.page_path);
  assert.deepEqual(rows, ['(hub)', productPath(p)]);
});

test('L375: the lesson', () => {
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\| L375 \|/);
});
