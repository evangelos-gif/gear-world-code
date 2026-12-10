// Car Gear World (AGW): new site with its own database (sites/agw/migrations), 10 categories, worldwide wording,
// euro prices with "≈ £" and a flag, the same product at two retailers on one card, and clickref agw-<id>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { themedFiles } from '../../tools/theme-site.mjs';
import site from '../../sites/agw/site.config.js';

function fakeD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('sites/agw/migrations/0001_init.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/agw-seed.sql', 'utf8'));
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
  const req = new Request(`https://cargearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return worker.fetch(req, env, { waitUntil: p => p });
};
const envOf = () => ({ DB: fakeD1(), FX_FETCH, CLICK_LOG: 'off' });

test('code AGW, 10 categories with their photos, and no other site\'s name in the config', () => {
  assert.equal(site.code, 'AGW');
  assert.equal(site.domain, 'cargearworld.com');
  assert.equal(site.categories.length, 10);
  for (const c of site.categories) assert.ok(readFileSync(`sites/agw/public/assets/img/cat-${c.slug}.webp`).length > 1000, c.slug);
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
  // A UK visitor (or one from an unknown country, or Germany) gets the notice. VEVOR's feed on AGW is in Dutch (lessons
  // L165): the notice says so and names the Netherlands and Belgium, never "does not deliver" (it delivers to Germany).
  for (const cc of ['GB', 'DE']) {
    const uk = await get(`/product/${row.product_slug}-${row.id}/`, env, cc);
    assert.equal(uk.status, 200);
    const ukHtml = await uk.text();
    assert.match(ukHtml, /<meta name="robots" content="noindex,follow">/);
    assert.match(ukHtml, /data-i18n="\{0\} describes this product in a language other than English, so we show it only to visitors from these countries:" data-i18n-0="VEVOR" data-i18n-keep="0"/, cc);
    assert.ok(!/does not deliver to your country/.test(ukHtml), cc);
    assert.match(ukHtml, /<p class="notice-ship" data-ship="NL BE">.*<span data-country="NL">Netherlands<\/span>, <span data-country="BE">Belgium<\/span>/s, cc);
    assert.ok(!/United Kingdom/.test(ukHtml.split('notice-box')[1].split('chip-list')[0]), 'no other country named in the notice');
    assert.ok(!/href="\/out\/\d+"/.test(ukHtml) && !/€\d/.test(ukHtml), 'no button and no price');
  }
});

test('the same jack (same EAN) at two retailers: one card, two prices on its page', async () => {
  const env = envOf();
  const list = await (await get('/category/garage-tools-equipment/', env)).text();
  assert.equal((list.match(/Low Profile Trolley Jack 2\.5T<\/a>/g) || []).length <= 1, true);
  assert.match(list, /2 retailers/);
  const row = env.DB.sql.prepare("SELECT id, product_slug FROM products WHERE product_name LIKE '%Low Profile Trolley Jack%' AND in_stock = 1").get();
  const page = await (await get(`/product/${row.product_slug}-${row.id}/`, env)).text();
  assert.match(page, /Prices at 2 retailers/);
});

test('buy buttons go through /out/<id> to Awin with clickref agw-<id>', async () => {
  const env = envOf();
  // A click from one of our pages (L291: the Referer is this site).
  const r = await worker.fetch(new Request('https://cargearworld.com/out/1', { headers: { 'User-Agent': 'Mozilla/5.0 test', Referer: 'https://cargearworld.com/' } }), env, { waitUntil: p => p });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /^https:\/\/www\.awin1\.com\/.*clickref=agw-1$/);
  // L291: the same address opened with no page of ours is the "You are going to" page, never the retailer.
  const direct = await get('/out/1', env);
  assert.equal(direct.status, 200);
  assert.equal(direct.headers.get('location'), null);
  assert.match(await direct.text(), /href="\/out\/1" rel="sponsored nofollow noopener"/);
});

test('front-end files are the TGW ones recoloured (run: node tools/theme-site.mjs agw)', async () => {
  const files = await themedFiles('agw');
  for (const [name, content] of Object.entries(files)) {
    assert.ok(Buffer.compare(readFileSync(`sites/agw/public/assets/${name}`), Buffer.from(content)) === 0, `${name} is out of date`);
  }
  const css = String(files['site.css']);
  assert.match(css, /--gold: #ff5a4e/);
  assert.ok(!/#f2b84b|#0a1222/i.test(css), 'no TGW colour left');
});
