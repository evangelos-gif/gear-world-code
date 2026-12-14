// L303 (11 Dec 2026, Manager → 4): 15 Greek retailers answer every photo with a Cloudflare check, so their photos never
// load. Their products are not hidden and the database does not change: on every listing of the sites they go after
// the products whose photos load. The Hub keeps the same list (sites/gwh/photos-blocked.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { PHOTOS_BLOCKED, photosBlocked, photosLast } from '../../src/lib/photos-blocked.js';
import hgw from '../../sites/hgw/site.config.js';

test('the list: the 15 shops of 11 Dec 2026, by their names in the databases', () => {
  assert.equal(PHOTOS_BLOCKED.length, 15);
  for (const r of ['Bla Bla Toys GR', 'Toys.gr GR', 'EasyU GR', 'Projectshops GR', 'AmorAmor GR', 'Issue Fashion GR', 'Migato GR',
    'PieDini GR', 'Finetsato GR', 'Pink Woman GR', 'Living Cruelty Free GR', 'Sou GR', 'e-kellys GR', 'Bettinastores GR', 'Gounas GR']) {
    assert.ok(photosBlocked(r), r);
  }
  assert.ok(photosBlocked('  easyu gr '), 'case and spaces do not matter');
  // Partly broken, or fine: not on the list (Manager: «ΕΝΤΑΞΕΙ: MagicStore, designdrops», Me and Joe only some photos).
  for (const r of ['Me and Joe GR', 'MagicStore GR', 'designdrops GR', 'Amore Mall', 'Sou', '']) assert.equal(photosBlocked(r), false, r);
});

test('photosLast: those shops after the others, each group in its order; nothing removed', () => {
  const list = [{ id: 1, retailer: 'EasyU GR' }, { id: 2, retailer: 'Joybuy' }, { id: 3, retailer: 'Sou GR' }, { id: 4, retailer: 'Lights.co.uk' }, { id: 5, best_retailer: 'Migato GR' }];
  assert.deepEqual(photosLast(list).map(p => p.id), [2, 4, 1, 3, 5]);
  const clean = [{ id: 1, retailer: 'A' }, { id: 2, retailer: 'B' }];
  assert.equal(photosLast(clean), clean, 'no blocked shop: the same list');
  assert.deepEqual(photosLast(null), []);
});

test('the Hub keeps the same list', () => {
  const hubFile = 'sites/gwh/photos-blocked.js';
  if (!existsSync(hubFile)) return; // the Hub lives on its own line of the code until the two lines are joined (Manager, 11 Dec 2026)
  const names = [...readFileSync(hubFile, 'utf8').matchAll(/'([^']+ GR)'/g)].map(m => m[1]).sort();
  assert.deepEqual(names, [...PHOTOS_BLOCKED].sort());
});

function fakeD1(files) {
  const sql = new DatabaseSync(':memory:');
  for (const f of files) sql.exec(readFileSync(f, 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, prepare: text => stmt(text), batch: async l => Promise.all(l.map(s => s.all())) };
}
const FX_FETCH = async () => new Response(JSON.stringify([{ base: 'GBP', quote: 'EUR', rate: 1.15, date: '2026-10-20' }]), { headers: { 'Content-Type': 'application/json' } });
const call = (path, env) => createWorker(hgw).fetch(new Request(`https://homegearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } }), env, { waitUntil: p => p });

test('a listing of a site: the products of such a shop go to the end of the page, the count stays the same', async () => {
  const env = { DB: fakeD1(['tests/fixtures/ggw-legacy-schema.sql', 'tests/fixtures/hgw-seed.sql']), FX_FETCH, CLICK_LOG: 'off' };
  // The view the Hub asks for (?deliver_to=GR&badges=1) lists every product, whatever it delivers (a Greek shop is hidden
  // in the UK view, so it is not a test of the order there).
  const ask = '/api/products?limit=6&deliver_to=GR&badges=1';
  // Greece is open since 14 Dec 2026 (L320): its view has only what delivers there, so the seed's products are given a
  // retailer that delivers to Greece and whose photos load first.
  const greek = Object.keys(hgw.deliversTo.retailers).find(r => (hgw.deliversTo.retailers[r] || []).includes('GR') && !PHOTOS_BLOCKED.includes(r));
  env.DB.sql.prepare('UPDATE products SET retailer = ?').run(greek);
  const before = (await (await call(ask, env)).json());
  const ids = before.products.map(p => Number(p.id));
  assert.equal(ids.length, 6);
  env.DB.sql.prepare("UPDATE products SET retailer = 'EasyU GR' WHERE id IN (?, ?)").run(ids[0], ids[2]);
  const after = (await (await call(ask, env)).json());
  assert.deepEqual(after.products.map(p => Number(p.id)), [ids[1], ids[3], ids[4], ids[5], ids[0], ids[2]]);
  assert.equal(after.pagination.total, before.pagination.total, 'nothing hidden');
  assert.deepEqual(after.products.slice(-2).map(p => p.retailer), ['EasyU GR', 'EasyU GR']);
});
