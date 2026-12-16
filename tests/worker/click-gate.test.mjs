// Lessons L291 (9 Dec 2026): a click on /out/<id> or /go/<id> goes to the retailer at once only when it came from a
// page of the Gear World network; anything else gets the "You are going to <retailer>" page with the same button, and
// nothing is recorded until someone presses it. Data that started it: PCHUB.UK (Awin 126641) saw clicks and no orders;
// Gaming Gear World's 189 clicks of 1-9 Dec 2026 all came with no page of ours, the same browser from many countries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { fromOurPages, fromOurApp, BUYER_COUNTRIES, NETWORK_HOSTS } from '../../src/lib/click-gate.js';
import { continueHref } from '../../src/pages/continue.js';
import { GEAR_WORLD_DOMAINS } from '../../src/lib/ads.js';
import tgw from '../../sites/tgw/site.config.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.3 Mobile/15E148 Safari/604.1';
const req = (headers = {}) => new Request('https://technologygearworld.com/out/1', { headers: { 'User-Agent': IPHONE, ...headers } });
const URL_OUT = new URL('https://technologygearworld.com/out/1');

test('L291: from our pages = the browser says same-origin, or the Referer is this site or a Gear World address', () => {
  // Every site, the Hub, Mega Stores, the Group page and gearworld.gr.
  for (const d of GEAR_WORLD_DOMAINS) assert.ok(NETWORK_HOSTS.includes(d), d);
  for (const d of ['megastoresgearworld.com', 'gearworldgroup.com', 'gearworld.gr']) assert.ok(NETWORK_HOSTS.includes(d), d);
  const yes = [
    { 'Sec-Fetch-Site': 'same-origin' },
    { Referer: 'https://technologygearworld.com/category/laptops-computing/' },
    { Referer: 'https://www.technologygearworld.com/' },
    { Referer: 'https://gearworldhub.com/' },
    { Referer: 'https://www.gearworldhub.com/search?q=ssd' },
    { Referer: 'https://megastoresgearworld.com/gr/' },
    { Referer: 'https://gaminggearworld.com/product/x-1/', 'Sec-Fetch-Site': 'cross-site' }
  ];
  for (const h of yes) assert.equal(fromOurPages(req(h), URL_OUT), true, JSON.stringify(h));
  const no = [
    {},
    { 'Sec-Fetch-Site': 'none' },
    { 'Sec-Fetch-Site': 'cross-site' },
    { Referer: 'https://www.google.com/' },
    { Referer: 'https://technologygearworld.com.evil.example/' },
    { Referer: 'https://eviltechnologygearworld.com/' },
    { Referer: 'https://gearworldhub.com.attacker.net/' },
    { Referer: 'android-app://com.gearworldhub.app/' },
    { Referer: 'not a url' }
  ];
  for (const h of no) assert.equal(fromOurPages(req(h), URL_OUT), false, JSON.stringify(h));
  // A test address: its own pages count (the checks of a preview), never another workers.dev address.
  const preview = new URL('https://technology-gear-world.example.workers.dev/out/1');
  assert.equal(fromOurPages(req({ Referer: 'https://technology-gear-world.example.workers.dev/' }), preview), true);
  assert.equal(fromOurPages(req({ Referer: 'https://other.example.workers.dev/' }), preview), false);
});

test('L291: the button keeps only the campaign of the visit, cleaned, never anything else from the address', () => {
  assert.equal(continueHref(new URL('https://technologygearworld.com/out/7')), '/out/7');
  assert.equal(continueHref(new URL('https://technologygearworld.com/out/7?utm_source=google&utm_campaign=xmas-2026&x=<b>')), '/out/7?utm_source=google&utm_campaign=xmas-2026');
  assert.equal(continueHref(new URL('https://technologygearworld.com/go/joybuy-x/?utm_source=x%40y.com&utm_campaign=%3Cb%3E')), '/go/joybuy-x/');
});

function tgwDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('sites/tgw/migrations/0001_init.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/tgw-seed.sql', 'utf8'));
  // A price seen today (a price older than 30 days sends /out/ to the product page, lessons L107).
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
const open = (path, env, headers = {}, method = 'GET', country = 'GB') => {
  const r = new Request(`https://${tgw.domain}${path}`, { method, headers: { 'User-Agent': IPHONE, ...headers } });
  Object.defineProperty(r, 'cf', { value: { country } });
  return worker.fetch(r, env, { waitUntil: p => p });
};
const clicks = DB => DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n;

test('L291: /out/ opened with no page of ours: "You are going to <retailer>", the same button, noindex, no-store, no click', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const p = DB.sql.prepare('SELECT id, retailer, product_name FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get();
  for (const headers of [{}, { 'Sec-Fetch-Site': 'none' }, { Referer: 'https://www.google.com/' }]) {
    const r = await open(`/out/${p.id}?utm_source=google&utm_campaign=xmas`, env, headers);
    assert.equal(r.status, 200, JSON.stringify(headers));
    assert.equal(r.headers.get('location'), null);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.match(r.headers.get('x-robots-tag'), /noindex/);
    const html = await r.text();
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    assert.ok(html.includes(`<span data-i18n="You are going to {0}" data-i18n-0="${p.retailer}" data-i18n-keep="0">You are going to <span translate="no">${p.retailer}</span></span>`));
    assert.ok(html.includes(`href="/out/${p.id}?utm_source=google&amp;utm_campaign=xmas" rel="sponsored nofollow noopener"`), 'the same address, with the campaign');
    assert.match(html, /data-i18n="View at \{0\}"/);
    assert.match(html, /data-i18n="Back to the product page"/);
    assert.ok(!/awin1\.com|anrdoezrs|linkwi\.se/.test(html), 'no retailer or network address in the page');
  }
  assert.equal(clicks(DB), 0, 'nothing recorded');
  // HEAD: the same answer, no body, no address of the retailer.
  const head = await open(`/out/${p.id}`, env, {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('location'), null);
  // The press on the button (the browser says same-origin, the Referer is the page of the button): to Awin, recorded.
  const press = await open(`/out/${p.id}?utm_source=google&utm_campaign=xmas`, env, { 'Sec-Fetch-Site': 'same-origin', Referer: `https://${tgw.domain}/out/${p.id}?utm_source=google&utm_campaign=xmas` });
  assert.equal(press.status, 302);
  const loc = new URL(press.headers.get('location'));
  assert.equal(loc.hostname, 'www.awin1.com');
  assert.equal(loc.searchParams.get('clickref'), `tgw-${p.id}`);
  assert.equal(loc.searchParams.get('clickref2'), 'xmas');
  assert.equal(clicks(DB), 1, 'recorded once, at the press');
  // A press in a browser that sends no Referer (a privacy setting): the browser still says same-origin.
  assert.equal((await open(`/out/${p.id}`, env, { 'Sec-Fetch-Site': 'same-origin' })).status, 302);
});

test('L291: a click from our pages, the Hub or Mega Stores goes to the retailer at once, as before', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const id = DB.sql.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get().id;
  const from = [
    { Referer: `https://${tgw.domain}/category/laptops-computing/`, 'Sec-Fetch-Site': 'same-origin' },
    { Referer: 'https://gearworldhub.com/', 'Sec-Fetch-Site': 'cross-site' },
    { Referer: 'https://megastoresgearworld.com/', 'Sec-Fetch-Site': 'cross-site' }
  ];
  for (const headers of from) {
    const r = await open(`/out/${id}`, env, headers);
    assert.equal(r.status, 302, headers.Referer);
    assert.equal(new URL(r.headers.get('location')).hostname, 'www.awin1.com', headers.Referer);
  }
  assert.equal(clicks(DB), 3);
  const row = DB.sql.prepare('SELECT page_path FROM affiliate_clicks ORDER BY id LIMIT 1').get();
  assert.equal(row.page_path, '/category/laptops-computing/', 'the page of the click, as before');
});

test('L291: /go/ the same: the page first without our page, Awin at once from the codes page', async () => {
  const day = new Date().toISOString().slice(0, 10);
  const promo = { id: 'joybuy-gate', retailer: 'Joybuy', slug: 'joybuy', awinMid: 123932, currency: 'GBP', url: 'https://www.joybuy.co.uk/campaign/x',
    sites: ['TGW'], kind: 'code', campaign: 'Test', code: 'GATE10', pct: 10, minSpend: 0, start: day, end: day, source: 'test' };
  const w = createWorker({ ...tgw, promos: [promo] });
  const rows = [];
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => { rows.push({ sql, args }); return { meta: {} }; }, first: async () => null, all: async () => ({ results: [] }) });
  const env = { DB: { prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.all())) }, FX_FETCH };
  const go = headers => w.fetch(new Request(`https://${tgw.domain}/go/joybuy-gate`, { headers: { 'User-Agent': IPHONE, ...headers } }), env, { waitUntil: p => p });
  const page = await go({});
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('href="/go/joybuy-gate" rel="sponsored nofollow noopener"'));
  assert.ok(html.includes('href="/discount-codes/joybuy/"'), 'back to the codes page');
  assert.equal(rows.length, 0, 'no click');
  const r = await go({ Referer: `https://${tgw.domain}/discount-codes/joybuy/` });
  assert.equal(r.status, 302);
  assert.equal(new URL(r.headers.get('location')).hostname, 'www.awin1.com');
  assert.equal(rows.length, 1, 'recorded at the press');
});

test('L291: the two texts of the page are in the 143 dictionaries; the deploy checks open /out/ as a click from our pages', () => {
  let n = 0;
  for (const dir of readdirSync('sites')) {
    if (!existsSync(`sites/${dir}/public/assets/i18n`)) continue;
    for (const f of readdirSync(`sites/${dir}/public/assets/i18n`)) {
      const d = JSON.parse(readFileSync(`sites/${dir}/public/assets/i18n/${f}`, 'utf8').replace(/^﻿/, ''));
      assert.ok(typeof d['You are going to {0}'] === 'string' && d['You are going to {0}'].includes('{0}'), `${dir}/${f}`);
      assert.ok(typeof d['Back to the product page'] === 'string' && d['Back to the product page'].trim(), `${dir}/${f}`);
      n++;
    }
  }
  assert.equal(n, 143);
  const el = JSON.parse(readFileSync('sites/tgw/public/assets/i18n/el-GR.json', 'utf8'));
  assert.equal(el['You are going to {0}'], 'Μεταβαίνετε στο {0}');
  assert.match(readFileSync('tools/qa-gate.mjs', 'utf8'), /Referer: `\$\{base\}\/`, 'Sec-Fetch-Site': 'same-origin'/);
  for (const s of ['cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'wgw']) {
    assert.match(readFileSync(`tools/${s}-engine.ps1`, 'utf8'), /\$req\.Referer = \$base \+ '\/'/, s);
  }
});

// Lessons L327 (owner, 16 Dec 2026): the Gear World app opens /out/<id>?via=app in the phone's browser, with no page of
// ours. Such a click goes on at once only with the marker, a phone browser and a buyer country of the Cloudflare rule.
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';
const appReq = (ua, country) => {
  const r = new Request('https://technologygearworld.com/out/1?via=app', { headers: { 'User-Agent': ua } });
  if (country !== undefined) Object.defineProperty(r, 'cf', { value: { country } });
  return r;
};

test('L327: the app marker counts only with a phone browser in GB, IE, GR, CY or PL', () => {
  assert.deepEqual([...BUYER_COUNTRIES], ['GB', 'IE', 'GR', 'CY', 'PL'], 'the same list as the Cloudflare rule (L299)');
  const app = new URL('https://technologygearworld.com/out/1?via=app');
  for (const c of BUYER_COUNTRIES) {
    assert.equal(fromOurApp(appReq(IPHONE, c), app), true, `iPhone ${c}`);
    assert.equal(fromOurApp(appReq(ANDROID, c), app), true, `Android ${c}`);
  }
  assert.equal(fromOurApp(appReq(IPHONE, 'gr'), app), true, 'the country in any case');
  // Never the marker alone.
  for (const c of ['US', 'RU', 'BR', 'DE', 'NL', 'XX', 'T1', '']) assert.equal(fromOurApp(appReq(IPHONE, c), app), false, `country ${c}`);
  assert.equal(fromOurApp(appReq(IPHONE), app), false, 'no country');
  assert.equal(fromOurApp(appReq(WINDOWS, 'GB'), app), false, 'a computer');
  assert.equal(fromOurApp(appReq('', 'GB'), app), false, 'no user agent');
  // The marker exactly once, exactly "app".
  for (const q of ['', '?via=App', '?via=apps', '?via=', '?via=app&via=app', '?utm_source=app', '?xvia=app'])
    assert.equal(fromOurApp(appReq(IPHONE, 'GB'), new URL(`https://technologygearworld.com/out/1${q}`)), false, q || 'no marker');
  assert.equal(fromOurApp(appReq(IPHONE, 'GB'), new URL('https://technologygearworld.com/out/1?utm_source=gearworld&via=app')), true, 'with a campaign too');
  // fromOurPages is unchanged by the marker.
  assert.equal(fromOurPages(appReq(IPHONE, 'GB'), app), false);
});

test('L327: /out/?via=app from a phone in a buyer country goes to the retailer at once and is recorded as "(app)"', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const id = DB.sql.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get().id;
  // GB: the fixture's retailers deliver to the UK (GR and CY are checked above; there a retailer that does not deliver
  // sends the click to the product page first, lessons L107).
  for (const [ua, country] of [[IPHONE, 'GB'], [ANDROID, 'GB'], [IPHONE, 'gb']]) {
    const r = await open(`/out/${id}?via=app`, env, { 'User-Agent': ua }, 'GET', country);
    assert.equal(r.status, 302, country);
    const loc = new URL(r.headers.get('location'));
    assert.equal(loc.hostname, 'www.awin1.com', country);
    assert.equal(loc.searchParams.get('clickref'), `tgw-${id}`);
  }
  assert.equal(clicks(DB), 3);
  const rows = DB.sql.prepare('SELECT page_path, country_code FROM affiliate_clicks ORDER BY id').all();
  assert.deepEqual(rows.map(r => r.page_path), ['(app)', '(app)', '(app)']);
  assert.deepEqual(rows.map(r => r.country_code), ['GB', 'GB', 'GB']);
  // A press from our own page with the marker keeps the page, as before.
  await open(`/out/${id}?via=app`, env, { 'Sec-Fetch-Site': 'same-origin', Referer: `https://${tgw.domain}/category/laptops-computing/` });
  assert.equal(DB.sql.prepare('SELECT page_path FROM affiliate_clicks ORDER BY id DESC LIMIT 1').get().page_path, '/category/laptops-computing/');
});

test('L327: the marker without a phone or outside the buyer countries still gets the "You are going to" page, nothing recorded', async () => {
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const id = DB.sql.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get().id;
  // A computer in the UK: the page, with the button without the marker.
  const pc = await open(`/out/${id}?via=app`, env, { 'User-Agent': WINDOWS }, 'GET', 'GB');
  assert.equal(pc.status, 200);
  assert.equal(pc.headers.get('location'), null);
  const html = await pc.text();
  assert.match(html, /data-i18n="You are going to \{0\}"/);
  assert.ok(html.includes(`href="/out/${id}" rel="sponsored nofollow noopener"`), 'the button without the marker');
  // A phone outside the buyer countries: never the retailer (the page, or the product page when the retailer does not
  // deliver there, L107).
  for (const [ua, country] of [[IPHONE, 'US'], [IPHONE, 'RU'], [ANDROID, 'DE'], [ANDROID, 'BR']]) {
    const r = await open(`/out/${id}?via=app`, env, { 'User-Agent': ua }, 'GET', country);
    const loc = r.headers.get('location');
    assert.ok(r.status === 200 || (r.status === 302 && new URL(loc).hostname === tgw.domain), `${country}: ${r.status} ${loc}`);
  }
  // No marker: the page, as L291.
  assert.equal((await open(`/out/${id}`, env, { 'User-Agent': ANDROID }, 'GET', 'GB')).status, 200);
  assert.equal(clicks(DB), 0);
  // /go/ is not opened by the app: unchanged.
});
