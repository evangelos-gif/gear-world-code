// Travel Gear World (VGW): new site with its own database (sites/vgw/migrations), 8 categories, worldwide wording,
// euro prices with "≈ £" and a flag, the same product at two retailers on one card, and clickref vgw-<id>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { themedFiles } from '../../tools/theme-site.mjs';
import site from '../../sites/vgw/site.config.js';

function fakeD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('sites/vgw/migrations/0001_init.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/vgw-seed.sql', 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const FX_FETCH = async () => new Response(JSON.stringify([
  { base: 'GBP', quote: 'EUR', rate: 1.15, date: '2026-10-20' }
]), { headers: { 'Content-Type': 'application/json' } });
const worker = createWorker(site);
// country: the visitor's country, as Cloudflare gives it in request.cf (lessons L107); none = unknown (the UK view).
const get = (path, env, country = '') => {
  const req = new Request(`https://travelgearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return worker.fetch(req, env, { waitUntil: p => p });
};
const envOf = () => ({ DB: fakeD1(), FX_FETCH, CLICK_LOG: 'off' });

test('code VGW, 8 categories with their photos, and no other site\'s name in the config', () => {
  assert.equal(site.code, 'VGW');
  assert.equal(site.domain, 'travelgearworld.com');
  assert.equal(site.categories.length, 8);
  for (const c of site.categories) assert.ok(readFileSync(`sites/vgw/public/assets/img/cat-${c.slug}.webp`).length > 1000, c.slug);
  assert.ok(site.foreignMarkers.includes('CGW') && site.foreignMarkers.includes('Construction Gear'));
});

test('every category page works and lists products', async () => {
  const env = envOf();
  for (const c of site.categories) {
    const r = await get(`/category/${c.slug}/`, env);
    assert.equal(r.status, 200, c.slug);
    assert.match(await r.text(), /\/product\/[a-z0-9-]+-\d+\//, `${c.slug} lists products`);
  }
});

test('wording: no "UK retailers", no "around the world" and no "UK and Europe" on the home or about page (L107)', async () => {
  const env = envOf();
  const home = await (await get('/', env)).text();
  assert.ok(!/UK retailers|around the world|UK and Europe/i.test(home));
  assert.match(home, /from many retailers\. Find the product, then buy direct from the retailer\./);
  const about = await (await get('/about/', env)).text();
  assert.ok(!/UK and Europe/.test(about));
  assert.match(about, /It lists products from many retailers/);
  assert.equal(site.retailersFromEurope, false);
});

test('a euro price stays in euros with "≈ £" for a visitor from the Netherlands; VEVOR says where it delivers (L107)', async () => {
  const env = envOf();
  const row = env.DB.sql.prepare("SELECT id, product_slug FROM products WHERE retailer = 'VEVOR' AND in_stock = 1 LIMIT 1").get();
  const html = await (await get(`/product/${row.product_slug}-${row.id}/`, env, 'NL')).text();
  assert.match(html, /€\d/);
  assert.match(html, /≈ £\d/);
  // The site says where its retailers deliver now (deliversTo): no flag next to the name, the countries instead.
  assert.ok(!/VEVOR <img class="flag"/.test(html));
  assert.match(html, /<span translate="no">VEVOR<\/span> delivers to<\/span><\/dt><dd class="ship-dd">.*<span data-country="EU">European Union<\/span>/s);
  assert.match(html, /"priceCurrency":"EUR"/);
  assert.match(html, /href="\/out\/\d+"/);
  // A UK visitor (or one from an unknown country) gets the notice: VEVOR does not deliver to the UK.
  const uk = await get(`/product/${row.product_slug}-${row.id}/`, env, 'GB');
  assert.equal(uk.status, 200);
  const ukHtml = await uk.text();
  assert.match(ukHtml, /<meta name="robots" content="noindex,follow">/);
  // The page is cached per country group, so it names no country; the line under it says where VEVOR delivers.
  assert.match(ukHtml, /data-i18n="\{0\} does not deliver to your country\." data-i18n-0="VEVOR" data-i18n-keep="0"/);
  assert.match(ukHtml, /<span translate="no">VEVOR<\/span> delivers to<\/span><\/span>: <span class="ship-names">.*<span data-country="EU">European Union<\/span>/s);
  assert.ok(!/United Kingdom/.test(ukHtml.split('notice-box')[1].split('chip-list')[0]), 'no country named in the notice');
  assert.ok(!/href="\/out\/\d+"/.test(ukHtml) && !/€\d/.test(ukHtml), 'no button and no price');
});

test('the same cabin case (same EAN) at two retailers: one card, two prices on its page', async () => {
  const env = envOf();
  const list = await (await get('/category/luggage-suitcases/', env)).text();
  assert.equal((list.match(/Lightweight Cabin Trolley 55cm<\/a>/g) || []).length <= 1, true);
  assert.match(list, /2 retailers/);
  const row = env.DB.sql.prepare("SELECT id, product_slug FROM products WHERE product_name LIKE '%Lightweight Cabin Trolley%' AND in_stock = 1").get();
  const page = await (await get(`/product/${row.product_slug}-${row.id}/`, env)).text();
  assert.match(page, /Prices at 2 retailers/);
});

test('buy buttons go through /out/<id> to Awin with clickref vgw-<id>', async () => {
  const env = envOf();
  // A click from one of our pages (L291: the Referer is this site).
  const r = await worker.fetch(new Request('https://travelgearworld.com/out/1', { headers: { 'User-Agent': 'Mozilla/5.0 test', Referer: 'https://travelgearworld.com/' } }), env, { waitUntil: p => p });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /^https:\/\/www\.awin1\.com\/.*clickref=vgw-1$/);
  // L291: the same address opened with no page of ours is the "You are going to" page, never the retailer.
  const direct = await get('/out/1', env);
  assert.equal(direct.status, 200);
  assert.equal(direct.headers.get('location'), null);
  assert.match(await direct.text(), /href="\/out\/1" rel="sponsored nofollow noopener"/);
});

test('front-end files are the TGW ones recoloured (run: node tools/theme-site.mjs vgw)', async () => {
  const files = await themedFiles('vgw');
  for (const [name, content] of Object.entries(files)) {
    assert.ok(Buffer.compare(readFileSync(`sites/vgw/public/assets/${name}`), Buffer.from(content)) === 0, `${name} is out of date`);
  }
  const css = String(files['site.css']);
  assert.match(css, /--gold: #ff9f2e/);
  assert.ok(!/#f2b84b|#0a1222/i.test(css), 'no TGW colour left');
});

test('colour-blind safe colours (lessons L35): no red or green signal colours left, strong contrast', async () => {
  const css = String((await themedFiles('vgw'))['site.css']);
  for (const c of ['#d7263d', '#1d7a43', '#5ee08f', '#ff8a98', '#ff5a4e']) assert.ok(!css.toLowerCase().includes(c), `${c} left in the stylesheet`);
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const v = name => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`, 'i'))[1];
  assert.ok(ratio(v('text'), v('page')) >= 7, 'text on the page');
  assert.ok(ratio(v('gold'), v('page')) >= 4.5, 'orange on the page');
  assert.ok(ratio(v('link'), v('page')) >= 4.5, 'links on the page');
  assert.ok(ratio(v('ink'), v('surface')) >= 7, 'text on cards');
  assert.ok(ratio(v('ink-link'), v('surface')) >= 4.5, 'links on cards');
  assert.ok(ratio('#ffffff', v('tag')) >= 4.5, 'white text on the price-drop tag');
  assert.ok(ratio(v('ok'), v('surface')) >= 4.5, '"in stock" on cards');
});
