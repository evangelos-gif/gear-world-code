// Garden Gear World on the shared engine, reading the older database layout as it is (lessons L28, L29).
// Uses Node's built-in SQLite as a stand-in for D1, with the real legacy schema and synthetic products.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, affiliateTarget } from '../../src/engine.js';
import { legacySlug, sharperImage } from '../../src/db.js';
import { themedFiles } from '../../tools/theme-site.mjs';
import site from '../../sites/ggw/site.config.js';
import tgw from '../../sites/tgw/site.config.js';

function fakeD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('tests/fixtures/ggw-legacy-schema.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/ggw-seed.sql', 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { sql, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}

const worker = createWorker(site);
const ctx = { waitUntil: p => p };
async function get(path, env, headers = {}) {
  return worker.fetch(new Request(`https://gardengearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test', ...headers } }), env, ctx);
}

test('legacy slug and sharper image follow the old site rules', () => {
  assert.equal(legacySlug('Thornbury Pro: 4-Prong Fork & Spade Set (Ash Handle) — 2 pcs'), 'thornbury-pro-4-prong-fork-spade-set-ash-handle-2-pcs');
  assert.equal(legacySlug(''), 'product');
  assert.equal(sharperImage('https://images2.productserve.com/?w=200&h=200&bg=white&url=x'), 'https://images2.productserve.com/?w=600&h=600&bg=white&url=x');
  assert.equal(sharperImage('https://example.com/a.jpg?w=200'), 'https://example.com/a.jpg?w=200');
});

test('home page counts every active product and marks empty categories "coming soon"', async () => {
  const env = { DB: fakeD1() };
  const r = await get('/', env);
  const body = await r.text();
  assert.equal(r.status, 200);
  assert.match(body, />61</);
  assert.match(body, /Coming soon/);
  assert.match(body, /30 products/);
});

test('product pages keep the old addresses; wrong slugs redirect to them', async () => {
  const env = { DB: fakeD1() };
  const row = env.DB.sql.prepare("SELECT id, product_name FROM products WHERE product_name LIKE 'Thornbury Pro%'").get();
  const path = `/product/${legacySlug(row.product_name)}-${row.id}/`;
  const ok = await get(path, env);
  assert.equal(ok.status, 200);
  const html = await ok.text();
  assert.match(html, /Test product used for automated checks/);
  assert.match(html, /href="\/out\/\d+" rel="sponsored nofollow/);
  const moved = await get(`/product/old-name-${row.id}/`, env);
  assert.equal(moved.status, 301);
  assert.equal(new URL(moved.headers.get('location')).pathname, path);
  // A product that is no longer active (it left the feed) but is still in the table: 301 to its category page (or the
  // home page when its category has no page here), never 404 (chat 1, 11 Dec 2026, tests/worker/seo-index.test.mjs).
  const inactive = env.DB.sql.prepare('SELECT id, product_name FROM products WHERE is_active = 0').get();
  const gone = await get(`/product/${legacySlug(inactive.product_name)}-${inactive.id}/`, env);
  assert.equal(gone.status, 301);
  assert.match(new URL(gone.headers.get('location')).pathname, /^\/(category\/[a-z0-9-]+\/)?$/);
  // An id that is not in the table at all: still 404.
  assert.equal((await get(`/product/no-such-product-99999999/`, env)).status, 404);
});

test('a product whose old category has no page still opens', async () => {
  const env = { DB: fakeD1() };
  const row = env.DB.sql.prepare("SELECT id, product_name FROM products WHERE site_category = 'Old Category Name'").get();
  const r = await get(`/product/${legacySlug(row.product_name)}-${row.id}/`, env);
  assert.equal(r.status, 200);
});

test('category filter, stock text and pagination work on the old columns', async () => {
  const env = { DB: fakeD1() };
  const r = await get('/category/power-garden-tools/?page=2', env);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.equal((html.match(/data-compare="\d+"/g) || []).length, 6);
  const api = await (await get('/api/products?category=power-garden-tools&limit=60&stock=1', env)).json();
  assert.ok(api.products.length > 0 && api.products.every(p => p.stock_status === 'in_stock'));
  assert.ok(api.products.length < 30, 'out of stock rows are filtered out');
});

test('/api/products keeps the fields Gear World Hub reads, with the old category name', async () => {
  const env = { DB: fakeD1() };
  const api = await (await get('/api/products?search=hose&page=1&limit=8', env)).json();
  assert.equal(api.ok, true);
  assert.ok(api.products.length > 0);
  for (const k of ['id', 'product_name', 'brand', 'retailer', 'site_category', 'subcategory', 'merchant_category', 'price', 'currency', 'stock_status', 'image_url']) {
    assert.ok(k in api.products[0], k);
  }
  assert.equal(api.products[0].site_category, 'Watering & Irrigation');
  // The Hub's own category name works as a filter too.
  const byName = await (await get(`/api/products?category=${encodeURIComponent('Garden Tools')}&limit=60`, env)).json();
  assert.ok(byName.products.length > 0 && byName.products.every(p => p.site_category === 'Garden Tools'));
});

test('/out/ turns plain retailer addresses into Awin links and logs the click in the old table', async () => {
  const env = { DB: fakeD1() };
  const row = env.DB.sql.prepare("SELECT id, affiliate_url, site_category FROM products WHERE retailer = 'Tooled Up' AND is_active = 1 ORDER BY id LIMIT 1").get();
  const r = await get(`/out/${row.id}`, env, { referer: 'https://gardengearworld.com/category/garden-tools/' });
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get('location'));
  assert.equal(loc.origin + loc.pathname, 'https://www.awin1.com/cread.php');
  assert.equal(loc.searchParams.get('awinmid'), '496');
  assert.equal(loc.searchParams.get('awinaffid'), '3057233');
  assert.equal(loc.searchParams.get('clickref'), `ggw-${row.id}`);
  assert.equal(loc.searchParams.get('ued'), row.affiliate_url);
  const click = env.DB.sql.prepare('SELECT * FROM affiliate_clicks ORDER BY id DESC LIMIT 1').get();
  assert.equal(click.product_id, row.id);
  assert.equal(click.retailer, 'Tooled Up');
  assert.equal(click.site_category, row.site_category);
  assert.equal(click.page_path, '/category/garden-tools/');
  assert.equal(click.source, 'retailer_click');
  // A retailer without an Awin programme in the config keeps its address (and the QA gate lists it).
  const other = env.DB.sql.prepare("SELECT id FROM products WHERE retailer = 'Example Garden Shop'").get();
  assert.equal((await get(`/out/${other.id}`, env, { referer: 'https://gardengearworld.com/category/garden-tools/' })).headers.get('location'), 'https://shop.example/garden-shop/kneeler');
  // An address that is already an Awin link only gets the clickref.
  const awin = env.DB.sql.prepare("SELECT id FROM products WHERE affiliate_url LIKE 'https://www.awin1.com/%'").get();
  assert.match((await get(`/out/${awin.id}`, env, { referer: 'https://gardengearworld.com/category/garden-tools/' })).headers.get('location'), /^https:\/\/www\.awin1\.com\/pclick\.php\?p=890999&a=3057233&m=49385&clickref=ggw-\d+$/);
});

test('the same product at two retailers is one card, and its page compares both prices', async () => {
  const env = { DB: fakeD1() };
  const pair = env.DB.sql.prepare("SELECT id, product_name, retailer, price FROM products WHERE product_name LIKE '%Garden Hose 30m' ORDER BY price").all();
  assert.equal(pair.length, 2);
  const list = await (await get('/category/watering-irrigation/', env)).text();
  assert.equal((list.match(/Garden Hose 30m</g) || []).length, 1, 'one card for both offers');
  assert.match(list, /2 retailers/);
  assert.ok(list.includes(`href="/out/${pair[0].id}"`), 'the card button is the cheaper offer');
  const api = await (await get('/api/products?search=hose&limit=20', env)).json();
  assert.equal(api.products.filter(p => p.product_name.endsWith('Garden Hose 30m')).length, 1);
  const page = await (await get(`/product/${legacySlug(pair[1].product_name)}-${pair[1].id}/`, env)).text();
  assert.match(page, /Prices at 2 retailers/);
  assert.doesNotMatch(page, /Lowest price/i, 'no "lowest price" claim on the price list (L107): the list is in price order');
  for (const o of pair) assert.ok(page.includes(`href="/out/${o.id}" rel="sponsored nofollow`), `button for ${o.retailer}`);
  const other = await (await get('/category/garden-tools/', env)).text();
  assert.ok(!/retailers<\/a>/.test(other), 'no "retailers" link when only one retailer sells it');
});

test('a preview Worker with CLICK_LOG=off redirects but records nothing', async () => {
  const env = { DB: fakeD1(), CLICK_LOG: 'off' };
  const r = await get('/out/1', env, { referer: 'https://gardengearworld.com/category/garden-tools/' });
  assert.equal(r.status, 302);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 0);
});

test('affiliateTarget refuses bad addresses and leaves TGW Awin links as before', () => {
  assert.equal(affiliateTarget('javascript:alert(1)', 'Tooled Up', site.awin, 'x'), null);
  assert.equal(affiliateTarget('not a url', 'Tooled Up', site.awin, 'x'), null);
  const t = affiliateTarget('https://www.awin1.com/pclick.php?p=1&a=2&m=3', 'Joybuy', tgw.awin, 'tgw-1');
  assert.equal(t.toString(), 'https://www.awin1.com/pclick.php?p=1&a=2&m=3&clickref=tgw-1');
});

test('empty and thin categories are noindex and left out of the sitemap; full ones are listed', async () => {
  const env = { DB: fakeD1() };
  const empty = await (await get('/category/bbq-outdoor-cooking/', env)).text();
  assert.match(empty, /<meta name="robots" content="noindex/);
  assert.match(empty, /data-empty-category/);
  const map = await (await get('/sitemap-static.xml', env)).text();
  assert.ok(!map.includes('/category/bbq-outdoor-cooking/'));
  // Fewer than 20 visible products: a thin page, noindex and out of the sitemap (lessons L107); 20 or more: listed.
  const tools = env.DB.sql.prepare("SELECT COUNT(*) AS n FROM products WHERE is_active = 1 AND site_category IN (SELECT value FROM json_each(?))").get(JSON.stringify(site.database.categories['garden-tools'])).n;
  assert.equal(map.includes('/category/garden-tools/'), tools >= 20, `garden-tools: ${tools} products`);
  assert.match(await (await get('/category/garden-tools/', env)).text(), new RegExp(`<meta name="robots" content="${tools >= 20 ? 'index' : 'noindex'},follow">`));
  const products = await (await get('/sitemap-products-1.xml', env)).text();
  assert.equal((products.match(/<loc>/g) || []).length, 61);
});

test('a search with no results is translated by Workers AI, once, on page 1; the Hub only counts the daily limit', async () => {
  const calls = [];
  const ai = [];
  const env = {
    DB: fakeD1(),
    // The old secret is ignored now: the Hub has no translate address any more (F16, lessons L106).
    GW_INTERNAL_TOKEN: 'test-only',
    GW_HUB: { fetch: async (url, init) => { calls.push([String(url), JSON.parse(init.body)]); return Response.json({ ok: true }); } },
    AI: { run: async (model) => { ai.push(model); return { response: 'hose' }; } }
  };
  const r = await get('/search?q=' + encodeURIComponent('λάστιχο'), env);
  const html = await r.text();
  assert.deepEqual(calls, [['https://hub.internal/internal/ai-slot', { site: 'ggw' }]], 'one place of the daily limit, nothing else');
  assert.equal(ai.length, 1);
  assert.match(html, /Showing results for “hose”/);
  assert.match(html, /Garden Hose 30m/);
  const api = await (await get('/api/products?search=' + encodeURIComponent('λάστιχο'), env)).json();
  assert.ok(api.products.length > 0);
  // Not on page 2, not for short words, not for a bot, not when the Hub says translate=0, not without the AI binding.
  calls.length = 0;
  ai.length = 0;
  await get('/search?q=' + encodeURIComponent('λάστιχο') + '&page=2', env);
  await get('/search?q=xy', env);
  await get('/search?q=' + encodeURIComponent('λάστιχο'), env, { 'User-Agent': 'Googlebot/2.1' });
  await get('/api/products?translate=0&search=' + encodeURIComponent('λάστιχο'), env);
  assert.equal(calls.length + ai.length, 0);
  const plain = await (await get('/search?q=' + encodeURIComponent('λάστιχο'), { DB: fakeD1(), GW_INTERNAL_TOKEN: 'test-only', GW_HUB: env.GW_HUB })).text();
  assert.match(plain, /No products found/);
  assert.equal(calls.length, 0, 'without AI the Hub is never asked to translate (the old address is gone)');
});

test('the model answer must look like plain search words; a full day of the limit means no model call', async () => {
  const env = {
    DB: fakeD1(),
    GW_HUB: { fetch: async () => Response.json({ ok: true }) },
    AI: { run: async () => ({ response: '<script>' }) }
  };
  const html = await (await get('/search?q=' + encodeURIComponent('κάτι άλλο'), env)).text();
  assert.match(html, /No products found/);
  let asked = 0;
  const full = { DB: fakeD1(), GW_HUB: { fetch: async () => Response.json({ ok: false, error: 'limit_day' }, { status: 429 }) }, AI: { run: async () => { asked++; return { response: 'hose' }; } } };
  const none = await (await get('/search?q=' + encodeURIComponent('λάστιχο'), full)).text();
  assert.match(none, /No products found/, 'the search goes on without translation');
  assert.equal(asked, 0);
});

test('no newsletter route and no clean-up on the older database', async () => {
  const env = { DB: fakeD1() };
  const before = env.DB.sql.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  await worker.scheduled({}, env);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM products').get().n, before);
  const post = await worker.fetch(new Request('https://gardengearworld.com/api/newsletter', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }), env, ctx);
  assert.equal(post.status, 404);
});

test('GGW front-end files are the TGW ones (recoloured): run tools/theme-site.mjs ggw after changing TGW', async () => {
  const files = await themedFiles('ggw');
  for (const [name, content] of Object.entries(files)) {
    const actual = readFileSync(`sites/ggw/public/assets/${name}`);
    assert.ok(Buffer.compare(actual, Buffer.from(content)) === 0, `${name} is out of date`);
  }
  assert.ok(!/#0a1222|#1747d1/i.test(files['site.css']), 'no TGW navy left in the GGW stylesheet');
});

test('GGW config: every page category maps to an old category name, and the Awin retailers are named', () => {
  for (const c of site.categories) assert.ok((site.database.categories[c.slug] || []).length > 0, c.slug);
  assert.deepEqual(Object.keys(site.awin.advertisers).sort(), ['My Tool Shed', 'Tooled Up']);
});
