// Lessons L365 and L366 (owner, 23 Dec 2026, chat 1's blocks 14:10 and 14:20: more people pressing the button).
// L365: on a phone the price and the button to the retailer stay at the bottom of the screen on a product page, never on
// the page of a product the visitor may not see; its clicks are recorded as "<site>-<id>-bar", Awin's clickref unchanged.
// L366: one product at the top of the home page, chosen by itself every London day from the lists the page already reads:
// "Pick of the day" with "Below RRP" for a product under its RRP, else "Idea of the day"; checked in the last 48 hours, in
// stock, with a photo; never shown again in the lists below; its clicks are "<site>-<id>-day".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, OUT_MARKS } from '../../src/engine.js';
import { productPage, hiddenProductPage, BUY_BAR_MARK } from '../../src/pages/product.js';
import { homePage, dayPick, DAY_FRESH_HOURS, DAY_MARK } from '../../src/pages/home.js';
import { toString } from '../../src/lib/html.js';
import { now as clockNow, apiNoProductsFor } from '../../src/lib/visibility.js';
import { translatableTexts } from './i18n-keys.mjs';
import tgw from '../../sites/tgw/site.config.js';

const SITES = readdirSync('sites').filter(n => existsSync(`sites/${n}/site.config.js`) && existsSync(`sites/${n}/public/assets/site.css`));
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const body = x => String((x && x.body) || x);
const NOW = Date.parse('2026-12-24T12:00:00Z');
const at = hoursAgo => new Date(NOW - hoursAgo * 3600000).toISOString().slice(0, 19).replace('T', ' ');
const prod = (id, o = {}) => ({
  id, product_name: `Product ${id}`, product_slug: `product-${id}`, retailer: 'Sample Tech Store', brand: 'Alder', category_slug: 'laptops-computing',
  price: 40, was_price: null, currency: 'GBP', image_url: `https://img.example/${id}.jpg`, in_stock: 1, item_condition: 'new', gtin: '',
  last_seen_at: at(3), first_seen_at: at(100), ...o
});
// The sale and claim words of the 11 languages (tests/worker/l107-words.test.mjs SALES).
const SALES = /\bdeals?\b|\bbest\b|lowest|angebot|aktion|προσφορ|καλύτερ|χαμηλότερ|ofert|offert|\boffre\b|bonne affaire|aanbied|\bbeste\b|okazj|najlepsz|najniższ|melhor|mejor|meilleur|miglior|niedrigst|laagste|cel mai bun|cel mai mic|më e mirë|më i ulët|акци|предложени|лучш|низк|\bacties?\b|\bsale\b|\bsave\b|% off|\bwas\b/i;

test('L365: a product page has the bar with its price, the check date and the same button with ?b=bar; the notice page has none', () => {
  assert.equal(BUY_BAR_MARK, 'bar');
  assert.ok(OUT_MARKS.has('bar') && OUT_MARKS.has('day') && OUT_MARKS.size === 2);
  for (const s of SITES) {
    const site = config[s];
    const cat = site.categories[0];
    const p = prod(7, { category_slug: cat.slug, currency: site.currency || 'GBP' });
    const page = body(productPage(site, p, cat, [], [], null, null, {}));
    const bar = (page.match(/<div class="buy-bar" data-buy-bar>[\s\S]*?<\/div>/) || [''])[0];
    assert.ok(bar, `${s}: the bar`);
    assert.ok(bar.includes('href="/out/7?b=bar" rel="sponsored nofollow noopener" target="_blank"'), `${s}: the same link, marked`);
    assert.match(bar, /data-i18n="View at \{0\}"/, s);
    assert.match(bar, /class="price" data-price="40\.00"/, s);
    assert.match(bar, /Price checked <time datetime="2026-12-24">/, s);
    assert.match(page, /<body class="has-buy-bar"/, `${s}: room at the bottom`);
    // The big button stays as it was, without the mark.
    assert.ok(page.includes('<a class="btn btn-deal btn-big" href="/out/7" rel="sponsored nofollow noopener" target="_blank">'), s);
    assert.equal((page.match(/data-buy-bar/g) || []).length, 1, `${s}: one bar`);
    for (const notice of ['country', 'stale', 'language']) {
      const hidden = body(hiddenProductPage(site, p, cat, notice));
      assert.ok(!hidden.includes('buy-bar') && !hidden.includes('/out/7'), `${s}: no bar and no button on the ${notice} notice page`);
    }
  }
});

test('L365: the CSS of the 13 sites shows the bar only on a phone, never in print or with the compare bar; L366 the card styles', () => {
  for (const s of SITES) {
    const css = readFileSync(`sites/${s}/public/assets/site.css`, 'utf8');
    assert.ok(css.includes('.buy-bar { display: none; }'), `${s}: hidden by default`);
    const phone = (css.match(/@media \(max-width: 767px\) \{\n  body\.has-buy-bar[\s\S]*?\n\}/) || [''])[0];
    assert.ok(phone.includes('.buy-bar { display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 38;'), `${s}: fixed at the bottom of a phone`);
    assert.ok(phone.includes('body.has-compare-bar .buy-bar { display: none; }'), `${s}: never over the compare bar`);
    assert.ok(phone.includes('env(safe-area-inset-bottom)'), `${s}: above the iPhone's home bar`);
    assert.ok(css.includes('@media print { .buy-bar { display: none !important; } }'), s);
    // Under the cookie banner (z-index 50), the email window (45) and the compare bar (40).
    assert.match(css, /\.consent \{ position: fixed;[^}]*z-index: 50;/, s);
    assert.match(css, /\.compare-bar \{ position: fixed;[^}]*z-index: 40;/, s);
    for (const cls of ['.day-card', '.day-badge', '.day-actions', '.day-card .btn-outline']) assert.ok(css.includes(`${cls} {`), `${s}: ${cls}`);
    assert.equal(config[s].assetVersion, `2026-12-24-${s}-thu-1`, `${s}: new asset version`);
  }
});

test('L366: the pick is a product below its RRP checked in the last 48 hours, in stock, with a photo; else the idea of the day; else none', () => {
  assert.equal(DAY_FRESH_HOURS, 48);
  assert.equal(DAY_MARK, 'day');
  const deals = [prod(5, { was_price: 60 }), prod(3, { was_price: 50 }), prod(9, { was_price: 80, last_seen_at: at(49) }), prod(11, { was_price: 70, in_stock: 0 }),
    prod(12, { was_price: 70, image_url: 'data:image/svg+xml;base64,AAAA' }), prod(13, { was_price: 30 })];
  const newest = [prod(20), prod(21, { last_seen_at: at(60) })];
  const pick = dayPick({ deals, newest }, NOW);
  assert.equal(pick.kind, 'pick');
  assert.ok([3, 5].includes(pick.product.id), 'only the fresh, in-stock ones with a photo and under the RRP');
  // One London day: the same product all day; over several days both come in turn.
  // (Two products checked this morning; a product checked 49 hours before noon was still fresh at 00:30, so the
  // choice can change during a day only when a product becomes stale or fresh.)
  const two = [prod(5, { was_price: 60, last_seen_at: '2026-12-24 00:10:00' }), prod(3, { was_price: 50, last_seen_at: '2026-12-24 00:10:00' })];
  const seen = new Set();
  for (let h = 0; h < 24; h += 3) assert.equal(dayPick({ deals: two, newest }, Date.parse('2026-12-24T00:30:00Z') + h * 3600000).product.id, dayPick({ deals: two, newest }, Date.parse('2026-12-24T00:30:00Z')).product.id);
  const twoFresh = d => two.map(p => ({ ...p, last_seen_at: new Date(d - 3600000).toISOString() }));
  for (let d = 0; d < 4; d++) seen.add(dayPick({ deals: twoFresh(NOW + d * 86400000), newest }, NOW + d * 86400000).product.id);
  assert.deepEqual([...seen].sort((a, b) => a - b), [3, 5]);
  // London's midnight in summer (BST): 23:30 UTC on 30 June is already 1 July in London.
  const july = Date.parse('2027-06-30T23:30:00Z');
  const summer = d => dayPick({ deals: [prod(3, { was_price: 50, last_seen_at: new Date(d - 3600000).toISOString() }), prod(5, { was_price: 60, last_seen_at: new Date(d - 3600000).toISOString() })], newest: [] }, d).product.id;
  assert.notEqual(summer(july), summer(july - 3600000), 'the London day changes at its own midnight');
  // No product under its RRP that qualifies: the idea of the day, from the newest.
  const idea = dayPick({ deals: [prod(9, { was_price: 80, last_seen_at: at(49) })], newest }, NOW);
  assert.deepEqual([idea.kind, idea.product.id], ['idea', 20]);
  assert.equal(dayPick({ deals: [], newest: [prod(21, { last_seen_at: at(60) }), prod(22, { image_url: '' })] }, NOW), null);
  assert.equal(dayPick({ deals: [], newest: [] }, NOW), null);
  // A date in the future (a clock out of step) is not "fresh".
  assert.equal(dayPick({ deals: [], newest: [prod(23, { last_seen_at: at(-5) })] }, NOW), null);
});

test('L366: the card on the home page of the 13 sites: its words, the marked button, the product page link, and not again below', () => {
  for (const s of SITES) {
    const site = config[s];
    const cat = site.categories[0].slug;
    const deals = [prod(3, { was_price: 50, category_slug: cat }), prod(4, { was_price: 52, category_slug: cat, last_seen_at: at(80) })];
    const newest = [prod(3, { was_price: 50, category_slug: cat }), prod(30, { category_slug: cat })];
    const home = body(homePage(site, { deals, newest, retailers: [], categoryCounts: {}, totalProducts: 3, lastUpdated: null }, NOW));
    const card = (home.match(/<section class="wrap section day-pick"[\s\S]*?<\/section>/) || [''])[0];
    assert.ok(card, `${s}: the card`);
    assert.ok(home.indexOf('day-pick') < home.indexOf('class="stats"'), `${s}: at the top, under the hero`);
    assert.ok(card.includes('data-day="pick"') && card.includes('<h2 id="day-h" class="day-title">Pick of the day</h2>') && card.includes('<p class="day-badge">Below RRP</p>'), s);
    assert.ok(card.includes('href="/out/3?b=day" rel="sponsored nofollow noopener" target="_blank"'), `${s}: the marked button`);
    assert.ok(card.includes('href="/product/product-3-3/"') || /href="\/product\/[^"]*3\/"/.test(card), `${s}: the product page`);
    assert.match(card, /data-i18n="View at \{0\}"/, s);
    assert.match(card, /<span>Price checked<\/span> <time datetime="2026-12-24">/, s);
    assert.match(card, /class="rrp"/, `${s}: the RRP shown, never a percentage`);
    // Each product once on the page (L03).
    assert.equal((home.match(/\/out\/3\b/g) || []).length, 1, `${s}: product 3 only in the card`);
    assert.ok(!SALES.test(card.replace(/<[^>]+>/g, ' ').replace(/Product \d+|Alder|Sample Tech Store/g, '')), `${s}: no sale or claim words`);
    // No fresh product under its RRP: the idea of the day, from the newest; nothing at all: no card.
    const ideaHome = body(homePage(site, { deals: [prod(4, { was_price: 52, category_slug: cat, last_seen_at: at(80) })], newest: [prod(30, { category_slug: cat })], retailers: [], categoryCounts: {}, totalProducts: 2, lastUpdated: null }, NOW));
    assert.ok(ideaHome.includes('data-day="idea"') && ideaHome.includes('Idea of the day</h2>') && !/day-badge/.test(ideaHome), s);
    assert.ok(ideaHome.includes('<a class="btn btn-outline" href="/deals/">Below RRP</a>'), `${s}: the hero still links to the Below RRP list`);
    const none = body(homePage(site, { deals: [], newest: [], retailers: [], categoryCounts: {}, totalProducts: 0, lastUpdated: null }, NOW));
    assert.ok(!none.includes('day-pick'), s);
  }
});

test('L365, L366: every text of the bar and the card is in the 143 dictionaries, with no sale or claim word', () => {
  const site = config.tgw;
  const cat = site.categories[0];
  const page = body(productPage(site, prod(7, { category_slug: cat.slug }), cat, [], [], null, null, {}));
  const bar = (page.match(/<div class="buy-bar" data-buy-bar>[\s\S]*?<\/div>/) || [''])[0];
  const home = body(homePage(site, { deals: [prod(3, { was_price: 50, category_slug: cat.slug })], newest: [], retailers: [], categoryCounts: {}, totalProducts: 1, lastUpdated: null }, NOW));
  const card = (home.match(/<section class="wrap section day-pick"[\s\S]*?<\/section>/) || [''])[0];
  const keys = new Set([...translatableTexts(`<body>${bar}${card}</body>`), 'Idea of the day']);
  for (const k of ['Pick of the day', 'Below RRP', 'Sold by', 'Price checked', 'See the product', 'View at {0}']) assert.ok(keys.has(k), k);
  let files = 0;
  for (const s of SITES) {
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const d = JSON.parse(readFileSync(`sites/${s}/public/assets/i18n/${f}`, 'utf8'));
      for (const k of keys) {
        assert.ok(d[k] && d[k].trim() && d[k] !== k, `${s}/${f}: "${k}"`);
        if (['Pick of the day', 'Idea of the day', 'See the product'].includes(k)) assert.ok(!SALES.test(d[k]), `${s}/${f}: "${k}" => "${d[k]}"`);
      }
      files++;
    }
  }
  assert.equal(files, 143);
  const el = JSON.parse(readFileSync('sites/tgw/public/assets/i18n/el-GR.json', 'utf8'));
  assert.equal(el['Pick of the day'], 'Επιλογή της ημέρας');
  assert.equal(el['Idea of the day'], 'Ιδέα της ημέρας');
});

// ---- The click record ----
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
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.3 Mobile/15E148 Safari/604.1';

test('L365, L366: a click of the bar or the card is recorded "<site>-<id>-bar" / "-day"; Awin gets "<site>-<id>" as before; other values ignored', async () => {
  const worker = createWorker(tgw);
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  const id = DB.sql.prepare('SELECT id FROM products WHERE is_active = 1 ORDER BY id LIMIT 1').get().id;
  const refs = [];
  for (const q of ['?b=bar', '?b=day', '', '?b=other', '?b=bar%27--']) {
    const r = new Request(`https://${tgw.domain}/out/${id}${q}`, { headers: { 'User-Agent': IPHONE, 'Sec-Fetch-Site': 'same-origin', Referer: `https://${tgw.domain}/product/x-${id}/` } });
    Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
    const res = await worker.fetch(r, env, { waitUntil: p => p });
    assert.equal(res.status, 302, q);
    const loc = new URL(res.headers.get('location'));
    assert.equal(loc.searchParams.get('clickref'), `tgw-${id}`, `${q}: Awin's clickref as before`);
    assert.ok(!loc.toString().includes('b=bar') && !loc.toString().includes('b=day'), `${q}: the mark stays with us`);
    refs.push(DB.sql.prepare('SELECT click_ref FROM affiliate_clicks ORDER BY id DESC LIMIT 1').get().click_ref);
  }
  assert.deepEqual(refs, [`tgw-${id}-bar`, `tgw-${id}-day`, `tgw-${id}`, `tgw-${id}`, `tgw-${id}`]);
  // Without a page of ours (L291) the mark changes nothing: the "You are going to" page, nothing recorded.
  const before = DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n;
  const r = new Request(`https://${tgw.domain}/out/${id}?b=bar`, { headers: { 'User-Agent': IPHONE } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  assert.equal((await worker.fetch(r, env, { waitUntil: p => p })).status, 200);
  assert.equal(DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, before);
});

test('L365, L366: the lessons and the engine say it', () => {
  const lessons = readFileSync('docs/LESSONS.md', 'utf8');
  assert.match(lessons, /\| L365 \|/);
  assert.match(lessons, /\| L366 \|/);
  assert.match(lessons, /\| L367 \|/);
  assert.ok(toString);
});

test('L367: /api/day-pick?deliver_to=XX gives the card of the day of this site for that country, its own cached copy, the row as /api/products', async () => {
  const worker = createWorker(tgw);
  const DB = tgwDb();
  const env = { DB, FX_FETCH };
  // Two products of a retailer that delivers to the UK, below their RRP, with an https photo, checked now.
  const ids = DB.sql.prepare("SELECT id FROM products WHERE is_active = 1 AND retailer = 'Sample Tech Store' ORDER BY id LIMIT 2").all().map(r => r.id);
  // Checked an hour before the engine's clock (the fixed test day, tests/worker/test-clock.mjs).
  const checked = new Date(clockNow() - 3600000).toISOString().slice(0, 19).replace('T', ' ');
  DB.sql.prepare('UPDATE products SET last_seen_at = ?').run(checked);
  for (const id of ids) DB.sql.prepare("UPDATE products SET was_price = price * 2, in_stock = 1, image_url = 'https://img.example/p.jpg' WHERE id = ?").run(id);
  const ask = async q => {
    const r = new Request(`https://${tgw.domain}/api/day-pick${q}`, { headers: { 'User-Agent': 'GearWorldHub/1.0 (+https://gearworldhub.com)' } });
    Object.defineProperty(r, 'cf', { value: { country: 'US' } });
    const res = await worker.fetch(r, env, { waitUntil: p => p });
    return { status: res.status, body: await res.json() };
  };
  const gb = await ask('?deliver_to=GB&badges=1');
  assert.equal(gb.status, 200);
  assert.equal(gb.body.ok, true);
  assert.ok(gb.body.pick, 'a pick for the UK');
  assert.ok(['pick', 'idea'].includes(gb.body.pick.kind));
  const p = gb.body.pick.product;
  for (const k of ['id', 'product_name', 'retailer', 'price', 'was_price', 'currency', 'stock_status', 'image_url', 'product_url', 'checked_at', 'delivers_to']) assert.ok(k in p, k);
  assert.match(p.product_url, /^https:\/\/technologygearworld\.com\/product\//);
  assert.equal(gb.body.pick.kind, 'pick');
  assert.ok(ids.includes(p.id) && p.was_price > p.price, 'one of the two below their RRP');
  // A country of the Hub where no retailer of this site delivers (L322): no pick, no database read for it.
  const empty = ['US', 'PL', 'DE', 'NL', 'BE', 'AT', 'ES', 'IE', 'CY', 'GR'].find(cc => apiNoProductsFor(tgw, cc));
  if (empty) assert.deepEqual((await ask(`?deliver_to=${empty}&badges=1`)).body, { ok: true, pick: null }, empty);
  // Its own copy of the cache: never the copy of /api/products.
  const engine = readFileSync('src/engine.js', 'utf8');
  assert.match(engine, /\.replace\('\/api\/products', DAY_PICK_PATH\)/);
});
