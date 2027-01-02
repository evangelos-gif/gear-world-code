// L303 (11 Dec 2026, Manager → 4): 15 Greek shops answer every photo with a Cloudflare check. On the Hub and gearworld.gr
// their products go after the others in the search, and never into the picks, the gift finder (photos=1) or the
// «Είδες στο βίντεο» / name-day pages. Nothing is hidden on the sites and no database changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PHOTOS_BLOCKED, photosBlocked, photosLast } from '../../sites/gwh/photos-blocked.js';
import hub, { pickProducts } from '../../sites/gwh/worker.js';
import { listedProducts, GR_PAGE_SITES } from '../../sites/gwh/gr-pages.js';

test('the list: the 15 shops of 11 Dec 2026, the same as the sites\' list when both are here', () => {
  assert.equal(PHOTOS_BLOCKED.length, 15);
  for (const r of ['Bla Bla Toys GR', 'Toys.gr GR', 'EasyU GR', 'Projectshops GR', 'AmorAmor GR', 'Issue Fashion GR', 'Migato GR',
    'PieDini GR', 'Finetsato GR', 'Pink Woman GR', 'Living Cruelty Free GR', 'Sou GR', 'e-kellys GR', 'Bettinastores GR', 'Gounas GR']) {
    assert.ok(photosBlocked(r), r);
  }
  assert.equal(photosBlocked('Me and Joe GR'), false);
  const sitesFile = 'src/lib/photos-blocked.js';
  if (existsSync(sitesFile)) {
    const names = [...readFileSync(sitesFile, 'utf8').matchAll(/'([^']+ GR)'/g)].map(m => m[1]).sort();
    assert.deepEqual(names, [...PHOTOS_BLOCKED].sort());
  }
  assert.deepEqual(photosLast([{ retailer: 'Sou GR', id: 1 }, { retailer: 'X', id: 2 }]).map(p => p.id), [2, 1]);
});

test('picks: never a product of those shops', () => {
  const pick = { site: 'wgw', name: "Women's Gear World", domain: 'womensgearworld.com', q: 'bag' };
  const p = (id, retailer) => ({ id, product_name: `Handbag number ${id}`, price: 20, currency: 'EUR', image_url: `https://img.test/${id}.jpg`, stock_status: 'in_stock', retailer, delivers_to: ['GR'] });
  const out = pickProducts(pick, [p(1, 'Issue Fashion GR'), p(2, 'Answear GR'), p(3, 'Migato GR'), p(4, 'Modivo GR')], 4, 'GR');
  assert.deepEqual(out.map(x => x.id), [2, 4]);
});

test('«Είδες στο βίντεο» and the name-day pages: never a product of those shops', async () => {
  const product = (id, retailer) => ({ id, product_name: `Προϊόν ${id}`, retailer, price: 10, currency: 'EUR', stock_status: 'in_stock', image_url: 'https://img.test/a.jpg',
    delivers_to: ['GR'], checked_at: '2026-12-11', product_url: `https://womensgearworld.com/product/p-${id}/` });
  const fetcher = async () => new Response(JSON.stringify({ products: [product(1, 'Finetsato GR'), product(2, 'Answear GR')] }));
  const out = await listedProducts([{ site: 'wgw', id: 1 }, { site: 'wgw', id: 2 }], fetcher);
  assert.deepEqual(out.map(x => x.product.id), [2]);
  assert.ok(GR_PAGE_SITES.wgw);
});

test('the gift finder asks with photos=1; the search keeps those shops, after the others', async () => {
  const js = readFileSync('sites/gwh/public/hub-v2.js', 'utf8');
  assert.match(js, /new URLSearchParams\(\{ q: idea\[1\], worlds: idea\[2\]\.join\(","\), photos: "1" \}\)/);
  assert.match(readFileSync('sites/gwh/public/index.html', 'utf8'), /<script src="\/hub-v2\.js\?v=(20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)" defer><\/script>/);
  const src = readFileSync('sites/gwh/worker.js', 'utf8');
  assert.match(src, /url\.searchParams\.get\("photos"\) === "1" \? results\.filter\(r => !photosBlocked\(r\.retailer\)\) : photosLast\(results\)/);
  assert.match(src, /const PICKS_VERSION = "3";/);
  // The release tool takes the new file with the other server files.
  assert.match(readFileSync('tools/gwh-hub-v2.ps1', 'utf8'), /\$newFiles = @\([^)]*'photos-blocked\.js'[^)]*\)/);
  assert.equal(typeof hub.fetch, 'function');
});

// The real search, with a fake registry and fake sites (as in gwh-search.test.mjs).
import { DatabaseSync } from 'node:sqlite';
function registryEnv() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE sites (id INTEGER PRIMARY KEY, site_key TEXT, site_name TEXT, domain TEXT, priority INTEGER, is_active INTEGER)');
  sql.prepare('INSERT INTO sites (site_key, site_name, domain, priority, is_active) VALUES (?, ?, ?, ?, 1)').run('WGW', "Women's Gear World", 'womensgearworld.com', 10);
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => { sql.prepare(text).run(...args); return { success: true }; }
  });
  return { gear_world_registry: { prepare: (text) => wrap(text) } };
}
async function hubSearch(query) {
  const products = [
    { id: 1, product_name: 'Red dress one', price: 30, retailer: 'Issue Fashion GR' },
    { id: 2, product_name: 'Red dress two', price: 31, retailer: 'Answear GR' },
    { id: 3, product_name: 'Red dress three', price: 32, retailer: 'Pink Woman GR' },
    { id: 4, product_name: 'Red dress four', price: 33, retailer: 'Modivo GR' }
  ];
  const saved = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  try {
    const response = await hub.fetch(new Request(`https://gearworldhub.com/api/search?${query}`), registryEnv(), {});
    return { status: response.status, data: await response.json() };
  } finally { globalThis.fetch = saved; }
}

test('the Hub search: those shops after the others, nothing hidden; photos=1 (gift finder) leaves them out', async () => {
  const all = await hubSearch('q=red%20dress&worlds=wgw');
  assert.equal(all.status, 200);
  assert.equal(all.data.count, 4);
  const shops = all.data.results.map(r => r.retailer);
  assert.deepEqual(shops.slice(2).sort(), ['Issue Fashion GR', 'Pink Woman GR']);
  assert.ok(shops.slice(0, 2).every(r => !photosBlocked(r)));
  const gift = await hubSearch('q=red%20dress&worlds=wgw&photos=1&max_price=50');
  assert.equal(gift.status, 200);
  assert.deepEqual(gift.data.results.map(r => r.retailer).sort(), ['Answear GR', 'Modivo GR']);
  assert.equal(gift.data.count, 2);
});
