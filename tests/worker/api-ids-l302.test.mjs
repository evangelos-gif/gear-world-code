// GET /api/products?ids= (lessons L302, 11 Dec 2026): the pages of gearworld.gr show the products the Greek posts chose,
// each by its site and id. Only those products, in the order asked, active ones only, at most 60; the same fields as a
// search answer; the edge-cache key keeps the whole list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { apiIds, apiProductsKey, API_IDS_MAX } from '../../src/lib/visibility.js';
import hgw from '../../sites/hgw/site.config.js';
import agw from '../../sites/agw/site.config.js';

function fakeD1(files) {
  const sql = new DatabaseSync(':memory:');
  for (const f of files) sql.exec(readFileSync(f, 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const FX_FETCH = async () => new Response(JSON.stringify([{ base: 'GBP', quote: 'EUR', rate: 1.15, date: '2026-10-20' }]), { headers: { 'Content-Type': 'application/json' } });
const call = (site, path, env) => createWorker(site).fetch(new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } }), env, { waitUntil: p => p });

test('apiIds: positive whole numbers, the first time each, in the order given, at most 60', () => {
  assert.deepEqual(apiIds('5, 3,abc,5,-2,0,7.5,12'), [5, 3, 12]);
  assert.deepEqual(apiIds(''), []);
  assert.deepEqual(apiIds(null), []);
  const many = Array.from({ length: 80 }, (_, i) => i + 1).join(',');
  assert.equal(apiIds(many).length, API_IDS_MAX);
  assert.equal(API_IDS_MAX, 60);
});

test('the edge-cache key keeps the whole cleaned list of ids (never cut, never shared with another list)', () => {
  const long = Array.from({ length: 40 }, (_, i) => 1000000 + i);
  const a = apiProductsKey(`https://x.test/api/products?ids=${long.join(',')}&deliver_to=GR&badges=1`, null);
  const b = apiProductsKey(`https://x.test/api/products?ids=${long.slice(0, 39).join(',')},9999999&deliver_to=GR&badges=1`, null);
  assert.notEqual(a, b);
  assert.ok(new URL(a).searchParams.get('ids').split(',').length === 40);
  assert.equal(new URL(apiProductsKey('https://x.test/api/products?ids=7, 7,x,8', null)).searchParams.get('ids'), '7,8');
});

for (const [name, site, files] of [
  ['an older site (HGW)', hgw, ['tests/fixtures/ggw-legacy-schema.sql', 'tests/fixtures/hgw-seed.sql']],
  ['a newer site (AGW)', agw, ['sites/agw/migrations/0001_init.sql', 'tests/fixtures/agw-seed.sql']]
]) {
  test(`${name}: ?ids= answers only those active products, in the order asked, with the search fields`, async () => {
    const env = { DB: fakeD1(files), FX_FETCH, CLICK_LOG: 'off' };
    // Four products this view lists (a product the view hides, e.g. an old price, is left out of ?ids= too).
    const seen = (await (await call(site, '/api/products?limit=4', env)).json()).products.map(p => Number(p.id));
    assert.equal(seen.length, 4);
    const rows = seen.slice(0, 3);
    const hidden = seen[3];
    env.DB.sql.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(hidden);
    const asked = [rows[2], 99999999, rows[0], hidden, rows[1], rows[0]];
    const res = await call(site, `/api/products?ids=${asked.join(',')}`, env);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.deepEqual(body.products.map(p => Number(p.id)), [rows[2], rows[0], rows[1]], 'order asked, unknown and hidden ids left out');
    for (const p of body.products) {
      for (const k of ['product_name', 'retailer', 'price', 'currency', 'image_url', 'delivers_to', 'product_url', 'stock_status']) assert.ok(k in p, k);
      assert.match(p.product_url, new RegExp(`^https://${site.domain.replace(/\./g, '\\.')}/product/[a-z0-9-]+-${p.id}/$`));
      assert.ok(Array.isArray(p.delivers_to));
    }
    assert.deepEqual(body.pagination, { page: 1, limit: 5, total: 3, has_more: false }, 'limit = the ids asked (5 different), total = the ones listed');
    const none = await (await call(site, '/api/products?ids=abc', env)).json();
    assert.deepEqual(none.products, []);
  });
}

test('without ?ids= the answer is the usual list (nothing else changes)', async () => {
  const env = { DB: fakeD1(['tests/fixtures/ggw-legacy-schema.sql', 'tests/fixtures/hgw-seed.sql']), FX_FETCH, CLICK_LOG: 'off' };
  const body = await (await call(hgw, '/api/products?limit=5', env)).json();
  assert.equal(body.ok, true);
  assert.equal(body.products.length, 5);
  assert.ok(body.pagination.total >= 5);
});
