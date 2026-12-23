// Lessons L235 (Manager, 25 Nov 2026): Yadore (pay per click) on the 13 sites, first the Greek market in the categories
// that are empty in the Greek view. Live not before Wed 2 Dec 2026 18:00 (UK), only with the Worker secret YADORE_API_KEY,
// few stores, few and steady clicks a day, the same product of the same store once, never the 5 big Linkwise stores,
// Amazon, Aliexpress or Panora, rel="sponsored nofollow", a note that we are paid for each click, no L107 word.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { useClock } from '../../src/lib/visibility.js';
import {
  YADORE_FROM, YADORE_STORES, YADORE_DAILY, YADORE_SITE_COUNT, YADORE_SHOWN, YADORE_SHOWN_PRODUCT, YADORE_PER_STORE, YADORE_ASK,
  ALL_STORES, useYadoreStores, useYadoreOwn, storeKey, neverStore, storeAllowed, readOffers, seoBlocked, productKeyword, WORDS_OF_MARKET,
  dedupe, pickOffers, capsFor, yadoreMarket, categoryWords, placementId, linkKey, signLink, readLink, yadoreClick, L107_WORDS,
  CLICK_PREFIX, storeLabel, YADORE_MARKETS, marketOf, offerImage, onTopic, storeFitsSite, titleFitsSite, offerFitsSite
} from '../../src/lib/yadore.js';
import { YADORE_WORDS } from '../../src/lib/yadore-words.js';
import { yadoreSection } from '../../src/pages/listing.js';
import { translatableTexts } from './i18n-keys.mjs';
import { whereTo } from './offer-gone.mjs';
import { toString as htmlText } from '../../src/lib/html.js';

const read = f => readFileSync(f, 'utf8');
const SITES = readdirSync('sites').filter(n => existsSync(`sites/${n}/site.config.js`) && existsSync(`sites/${n}/public/assets/site.js`));
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const tgw = config.tgw;
const ggw = config.ggw;

const DAY = Date.parse('2026-12-03T10:00:00Z'); // the day after the start: every seed product is older than 30 days
const UK_DAY = Date.parse('2026-12-10T10:00:00Z'); // the day after the UK's start (owner, 2 Dec 2026, L265)
// The clock moves 30 seconds with every click of click() (at most one Yadore click per site in 10 seconds).
let NOW = DAY;
const clock = () => NOW;
useClock(clock);
const STORES = { gr: ['alpha.gr', 'beta.gr', 'gamma.gr', 'public.gr', 'shopflix.gr', 'amazon.de'] };
useYadoreStores(STORES);

const KEY = 'test-key-0123456789abcdef';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const QA = 'GearWorldQA-bot/1.0 (+read-only check)';
const L107 = /\bshop|\bcart\b|\bsale\b|\bdeals?\b|\bofficial\b|\bpartner|lowest price|% off|\bsave\b/i;

function memD1(schema, seed) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  if (seed) sql.exec(seed);
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { sql, prepare: t => stmt(t), batch: async list => Promise.all(list.map(s => s.all())) };
}
const tgwDb = () => memD1(readdirSync('sites/tgw/migrations').sort().map(f => read(`sites/tgw/migrations/${f}`)).join('\n'), read('tests/fixtures/tgw-seed.sql'));
const ggwDb = () => memD1(read('tests/fixtures/ggw-legacy-schema.sql'), read('tests/fixtures/ggw-seed.sql'));

let N = 0;
function offer(store, extra = {}) {
  N++;
  return {
    id: `o${N}`, title: `Laptop Vector ${N} 16GB 512GB`, description: 'x', promoText: 'Black Friday SALE -50%', brand: 'Vector',
    clickUrl: `https://api.yadore.com/v2/r/abc${N}?placementId=x`, availability: 'AVAILABLE',
    merchant: { id: 'f'.repeat(64), name: store, logo: { url: 'https://img.yadore.com/l.png', exists: true } },
    price: { amount: `${500 + N}.90`, currency: 'EUR' }, originalPrice: { amount: '999.00', currency: 'EUR' },
    estimatedCpc: { amount: '0.25', currency: 'EUR' }, thumbnail: { url: `https://img.example.gr/${N}.jpg` }, image: { url: `https://img.example.gr/${N}-big.jpg` },
    ...extra
  };
}
// Yadore's merchant list (L269): every store allows SEO traffic unless a test says otherwise (merchants).
function yadoreApi(answer, merchants = { merchants: [] }) {
  const calls = [];
  const merchantCalls = [];
  const fn = async (url, init) => {
    if (new URL(url).pathname === '/v2/merchant') {
      merchantCalls.push({ url: new URL(url), headers: init && init.headers });
      const m = typeof merchants === 'function' ? merchants(new URL(url)) : merchants;
      if (m instanceof Response) return m;
      return new Response(JSON.stringify(m), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    calls.push({ url: new URL(url), headers: init && init.headers });
    const a = typeof answer === 'function' ? answer(new URL(url)) : answer;
    if (a instanceof Response) return a;
    return new Response(JSON.stringify(a), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  fn.calls = calls;
  fn.merchantCalls = merchantCalls;
  return fn;
}
// The offers carry the word they were searched with (onTopic, 4 Dec 2026), like real ones.
const fullAnswer = u => {
  const k = (u && u.searchParams && u.searchParams.get('keyword')) || 'Laptop';
  const o = store => offer(store, { title: `${k} Vector ${N + 1} 16GB 512GB` });
  return { count: 9, total: 9, offers: [
    o('alpha.gr'), o('alpha.gr'), o('alpha.gr'), o('beta.gr'), o('www.Beta.gr'),
    o('gamma.gr'), o('public.gr'), o('amazon.de'), o('other.gr'), o('shopflix.gr')
  ] };
};

function request(site, path, { country = 'GR', ua = BROWSER, headers = {}, host = site.domain } = {}) {
  const req = new Request(`https://${host}${path}`, { headers: { 'User-Agent': ua, ...headers } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return req;
}
async function get(site, env, path, opts) {
  const res = await createWorker(site).fetch(request(site, path, opts), env, { waitUntil: p => p });
  return { res, text: await res.text() };
}
const tokens = text => [...text.matchAll(/href="\/out\/y\/([A-Za-z0-9_.-]+)"/g)].map(m => m[1]);
const box = text => {
  const i = text.indexOf('<section class="yd-box"');
  return i < 0 ? '' : text.slice(i, text.indexOf('</section>', i) + 10);
};

test('L269 (owner, 3 Dec 2026, «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ»): every store of each market (gr, uk, cy), and ONE ceiling a day for the network, raised step by step', () => {
  assert.deepEqual({ ...YADORE_STORES }, { gr: ALL_STORES, uk: ALL_STORES, cy: ALL_STORES, ie: ALL_STORES }); // ie: L326
  assert.equal(new Date(YADORE_FROM).toISOString(), '2026-12-02T18:00:00.000Z', 'Wed 2 Dec 2026 18:00 UK time');
  assert.equal(YADORE_SITE_COUNT, 13);
  const steps = YADORE_DAILY.map(c => ({ ...c }));
  assert.deepEqual(steps[0], { from: '2026-12-02', total: 195 }, 'until the change: 15 a site, as before (13 x 15)');
  for (let i = 1; i < steps.length; i++) {
    assert.ok(steps[i].from > steps[i - 1].from, `dates in order: ${steps[i].from}`);
    assert.ok(steps[i].total > steps[i - 1].total, `raised, never lowered by a new line: ${steps[i].from}`);
    assert.ok(steps[i].total <= steps[i - 1].total * 2, `no jump of more than double (Anna: no peak): ${steps[i].from}`);
  }
  assert.equal(capsFor(Date.parse('2026-12-01T23:00:00Z')), null, 'no clicks before the start day');
  for (const s of steps) {
    const c = capsFor(Date.parse(`${s.from}T12:00:00Z`));
    assert.equal(c.total, s.total);
    assert.equal(c.site, Math.ceil(s.total / 13), 'each site an equal part');
    assert.equal(c.store, c.site, 'no separate store limit (the 300-click rule pauses a store)');
    assert.ok(c.site * 13 <= s.total + 12, 'the 13 parts never pass the total by more than the rounding');
  }
  assert.equal(capsFor(DAY).site, 15);
});

test('L235: never the 5 big Linkwise stores, Amazon, Aliexpress or Panora, nor a store name with an L107 word', () => {
  for (const n of ['public.gr', 'www.public.gr', 'Public', 'Public GR', 'Public Greece', 'sephora.gr', 'Sephora Greece', 'Kotsovolos GR', 'e-shop.gr', 'ab.gr', 'AB Vasilopoulos', 'ΑΒ Βασιλόπουλος', 'kotsovolos.gr', 'Κωτσόβολος',
    'amazon.de', 'Amazon.co.uk', 'amazon', 'aliexpress.com', 'panora.gr', '',
    // Adult shops (the plan of 26 Nov 2026 offered lovesexshop.gr, even under the pets' toys).
    'lovesexshop.gr', 'www.LoveSexShop.gr', 'erotica-shop.gr', 'ερωτικά είδη', 'adult-store.example']) assert.equal(neverStore(n), true, n);
  for (const n of ['alpha.gr', 'plaisio.gr', 'publicis.gr', 'kotsovolos-fan.example'.replace('kotsovolos', 'kots')]) assert.equal(neverStore(n), false, n);
  const env = {};
  assert.equal(storeAllowed(env, 'gr', 'public.gr'), false, 'on the test list, still never');
  assert.equal(storeAllowed(env, 'gr', 'amazon.de'), false);
  assert.equal(storeAllowed(env, 'gr', 'shopflix.gr'), false, 'a name with "shop" (L107)');
  assert.equal(storeAllowed(env, 'gr', 'other.gr'), false, 'not on the list');
  assert.equal(storeAllowed(env, 'gr', 'WWW.Alpha.GR'), true);
  assert.equal(storeAllowed(env, 'uk', 'alpha.gr'), false, 'the list is per market');
  assert.equal(storeAllowed({ YADORE_PAUSE: 'beta.gr, alpha.gr' }, 'gr', 'alpha.gr'), false, 'paused at once (300-click rule)');
  assert.equal(storeKey(' https://www.Alpha.gr/x '), 'alpha.gr');
  assert.equal(storeLabel('Tsakiris Mallas GR'), storeLabel('tsakirismallas.gr'));
});

test('L235: only offers that may be shown: a Yadore https link, a price, a photo, in stock, a title without an L107 word', () => {
  N = 0;
  const env = {};
  const good = offer('alpha.gr');
  const list = [good,
    offer('alpha.gr', { clickUrl: 'https://evil.example/r' }), offer('alpha.gr', { clickUrl: 'http://api.yadore.com/r' }),
    offer('alpha.gr', { price: { amount: '0', currency: 'EUR' } }), offer('alpha.gr', { price: { amount: 'x', currency: 'EUR' } }),
    offer('alpha.gr', { availability: 'UNAVAILABLE' }), offer('alpha.gr', { availability: 'PREORDER' }),
    offer('alpha.gr', { title: 'Laptop Black Friday SALE' }), offer('alpha.gr', { title: 'Best deals laptop' }), offer('alpha.gr', { title: '' }),
    offer('alpha.gr', { thumbnail: null, image: { url: 'http://img.example.gr/x.jpg' } }),
    offer('other.gr'), offer('public.gr'), null, 'x'];
  const out = readOffers({ offers: list }, env, 'gr');
  assert.equal(out.length, 1);
  assert.deepEqual(Object.keys(out[0]).sort(), ['click', 'cpc', 'currency', 'image', 'price', 'store', 'title']);
  assert.equal(out[0].price, 501.9);
  assert.equal(out[0].image, 'https://img.example.gr/1.jpg', 'the thumbnail');
  assert.equal(readOffers({ offers: [offer('alpha.gr', { availability: 'UNKNOWN' })] }, env, 'gr').length, 1, 'unknown stock is shown (no stock claim on the card)');
  assert.deepEqual(readOffers(null, env, 'gr'), []);
  assert.ok(!JSON.stringify(out).includes('SALE'), 'no promoText');
  assert.ok(!JSON.stringify(out).includes('999'), 'no original price ("Was", L107)');
});

test('L235: the same product of the same store once, with the link that pays more; a product our own retailer lists keeps our card', () => {
  const a = { store: 'alpha.gr', title: 'Laptop X 16GB', cpc: 0.1 };
  const b = { store: 'www.alpha.gr', title: 'LAPTOP  x 16gb', cpc: 0.3 };
  const c = { store: 'beta.gr', title: 'Laptop X 16GB', cpc: 0.2 };
  const d = { store: 'tsakirismallas.gr', title: 'Φόρεμα Μάξι', cpc: 0.5 };
  const kept = dedupe([a, b, c, d], [{ retailer: 'Tsakiris Mallas GR', product_name: 'φορεμα μαξι' }]);
  assert.deepEqual(kept, [b, c]);
});

test('L269: the box takes the words in turn, at most YADORE_PER_STORE offers per store and YADORE_SHOWN in all (12 on a product page), and none once the site\'s part of the day is used', () => {
  assert.equal(YADORE_ASK, 100, 'the most the API gives');
  assert.equal(YADORE_SHOWN, 24);
  assert.equal(YADORE_SHOWN_PRODUCT, 12);
  assert.equal(YADORE_PER_STORE, 4);
  const mk = (s, n) => Array.from({ length: n }, (_, i) => ({ store: s, title: `${s} ${i}` }));
  const cap = { site: 20, store: 20 };
  const none = { total: 0, byStore: new Map() };
  const stores = 'abcdefghij'.split('').map(x => `${x}.gr`);
  const picked = pickOffers([stores.slice(0, 5).flatMap(s => mk(s, 6)), stores.slice(5).flatMap(s => mk(s, 6))], none, cap);
  assert.equal(picked.length, YADORE_SHOWN);
  for (const s of stores) assert.ok(picked.filter(o => o.store === s).length <= YADORE_PER_STORE, s);
  assert.deepEqual(picked.slice(0, 2).map(o => o.title), ['a.gr 0', 'f.gr 0'], 'the words in turn');
  assert.equal(pickOffers([stores.flatMap(s => mk(s, 6))], none, cap, YADORE_SHOWN_PRODUCT).length, YADORE_SHOWN_PRODUCT);
  const full = pickOffers([mk('a.gr', 2), mk('b.gr', 2)], { total: 5, byStore: new Map([['a.gr', 20]]) }, cap);
  assert.deepEqual(full.map(o => o.store), ['b.gr', 'b.gr']);
  assert.deepEqual(pickOffers([mk('a.gr', 2)], { total: 20, byStore: new Map() }, cap), [], 'the site\'s part of the day used up');
  assert.deepEqual(pickOffers([mk('a.gr', 2)], none, null), [], 'no cap = before the start');
});

test('L235/L269: the market: the key, the day, a Yadore market of ours (GR; the UK and Cyprus from 4 Dec 17:00), stores and words for the category', () => {
  const cat = tgw.categories[0];
  const env = { YADORE_API_KEY: KEY };
  const FRI = Date.parse('2026-12-05T10:00:00Z');
  assert.equal(yadoreMarket(tgw, env, cat, 'GR', DAY), 'gr');
  assert.equal(yadoreMarket(tgw, {}, cat, 'GR', DAY), '', 'no key');
  assert.equal(yadoreMarket(tgw, { YADORE_API_KEY: 'short' }, cat, 'GR', DAY), '', 'not a key');
  assert.equal(yadoreMarket(tgw, env, cat, 'GR', YADORE_FROM - 1), '', 'not before 2 Dec 18:00');
  for (const cc of ['GB', 'CY', 'US', 'DE', '', null]) assert.equal(yadoreMarket(tgw, env, cat, cc, DAY), '', `${cc}: not on 3 Dec`);
  useYadoreStores(YADORE_STORES);
  assert.equal(yadoreMarket(tgw, env, cat, 'GB', FRI), 'uk');
  assert.equal(yadoreMarket(tgw, env, cat, 'CY', FRI), 'cy', 'Cyprus has its own market, never gr');
  for (const cc of ['US', 'DE', 'FR', '']) assert.equal(yadoreMarket(tgw, env, cat, cc, FRI), '', cc);
  useYadoreStores(STORES);
  const agw = config.agw;
  assert.equal(yadoreMarket(agw, env, agw.categories.find(c => c.slug === 'tyres-wheels'), 'GR', DAY), 'gr', 'every category now (L269)');
  useYadoreStores({ gr: [] });
  assert.equal(yadoreMarket(tgw, env, cat, 'GR', DAY), '', 'no store on the list: nothing');
  useYadoreStores(STORES);
  assert.equal(placementId(tgw, 'gr', cat), `tgw-gr-${cat.slug}`);
  assert.equal(placementId(tgw, 'gr', cat, 'p'), `tgw-gr-p-${cat.slug}`);
});

test('L269: words for EVERY category of the 13 sites, in Greek (gr, and Cyprus), at most 2, none with an L107 word', () => {
  const sites = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
  assert.deepEqual(Object.keys(YADORE_WORDS.gr).sort(), sites);
  assert.deepEqual({ ...WORDS_OF_MARKET }, { cy: 'gr', ie: 'uk' }); // ie: L326, the English words
  for (const s of sites) {
    const site = config[s];
    assert.deepEqual(Object.keys(YADORE_WORDS.gr[s]).sort(), site.categories.map(c => c.slug).sort(), s);
    for (const c of site.categories) {
      const w = categoryWords(site, c, 'gr');
      assert.ok(w.length >= 1 && w.length <= 2, `${s}/${c.slug}`);
      for (const x of w) assert.ok(!L107_WORDS.test(x) && x.length <= 60, `${s}/${c.slug}: ${x}`);
      assert.deepEqual(categoryWords(site, c, 'cy'), w, `${s}/${c.slug}: Cyprus searches the Greek words`);
    }
  }
});

test('L269: the UK words are the same categories in English; the three markets and their start', () => {
  assert.deepEqual(Object.keys(YADORE_WORDS.uk).sort(), Object.keys(YADORE_WORDS.gr).sort());
  for (const s of Object.keys(YADORE_WORDS.gr)) {
    assert.deepEqual(Object.keys(YADORE_WORDS.uk[s]).sort(), Object.keys(YADORE_WORDS.gr[s]).sort(), s);
    for (const c of config[s].categories) {
      const w = categoryWords(config[s], c, 'uk');
      assert.ok(w.length >= 1 && w.length <= 2, `${s}/${c.slug}`);
      for (const x of w) assert.ok(/^[a-z0-9 ]+$/.test(x) && !L107_WORDS.test(x) && x.length <= 60, `${s}/${c.slug}: ${x}`);
    }
  }
  assert.deepEqual(Object.fromEntries(Object.entries(YADORE_MARKETS).map(([k, v]) => [k, { ...v }])), {
    GR: { market: 'gr', from: '2026-12-02T18:00:00Z' },
    GB: { market: 'uk', from: '2026-12-04T17:00:00Z' },
    CY: { market: 'cy', from: '2026-12-04T17:00:00Z' },
    IE: { market: 'ie', from: '2026-12-19T10:00:00Z' }
  }, 'the UK and Cyprus with the ALL UPDATES of Fri 4 Dec 17:30 (owner, 3 Dec 2026); Ireland from Sat 19 Dec 2026 (L326)');
});

test('L235: links are signed with a key made from the API key and the site, carry only a Yadore address, and fail when changed', async () => {
  const key = await linkKey({ YADORE_API_KEY: KEY }, tgw);
  const other = await linkKey({ YADORE_API_KEY: KEY + 'x' }, tgw);
  const pgwKey = await linkKey({ YADORE_API_KEY: KEY }, config.pgw);
  assert.equal(await linkKey({}, tgw), null);
  const payload = { u: 'https://api.yadore.com/v2/r/abc?x=1', m: 'Άλφα.gr', c: 'laptops-computing', k: 'gr', t: Math.floor(DAY / 1000) };
  const token = await signLink(key, payload);
  assert.match(token, /^[A-Za-z0-9_-]{40,}$/);
  assert.deepEqual(await readLink(key, token), { url: payload.u, store: 'Άλφα.gr', category: 'laptops-computing', market: 'gr', at: payload.t * 1000, where: '', net: 'y', page: '' });
  assert.equal((await readLink(key, await signLink(key, { ...payload, w: 'p' }))).where, 'p', 'a link of a product page box (L269)');
  assert.equal((await readLink(key, await signLink(key, { ...payload, w: 'x' }))).where, '', 'only p');
  assert.equal(await readLink(other, token), null, 'another key');
  assert.equal(await readLink(pgwKey, token), null, 'a TGW link does not work on PGW');
  const flip = (t, i) => t.slice(0, i) + (t[i] === 'A' ? 'B' : 'A') + t.slice(i + 1);
  assert.equal(await readLink(key, flip(token, 20)), null, 'changed in the middle');
  // Every letter of the token changed one by one (the last one has spare bits: only one spelling is accepted).
  for (let i = 0; i < token.length; i++) assert.equal(await readLink(key, flip(token, i)), null, `letter ${i} changed`);
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_') {
    const t2 = token.slice(0, -1) + c;
    if (t2 !== token) assert.equal(await readLink(key, t2), null, `last letter ${c}`);
  }
  // A link of the earlier signed form (body.signature) is refused, and its click goes to the home page.
  assert.equal(await readLink(key, `${'a'.repeat(40)}.${'b'.repeat(32)}`), null);
  assert.equal(await readLink(key, token.slice(0, -4)), null, 'cut short');
  // Encrypted: Yadore's address and the store cannot be read from the token (round 3 of the review).
  const bin = Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1');
  assert.ok(!/yadore|api\.|https|laptops/i.test(bin), 'nothing readable in the token');
  assert.notEqual(await signLink(key, payload), token, 'a new random IV every time');
  const evil = await signLink(key, { ...payload, u: 'https://evil.example/' });
  assert.equal(await readLink(key, evil), null, 'a signed address that is not Yadore');
  assert.equal(await readLink(key, 'not-a-token'), null);
});

test('L235/L269: a Greek visitor on an empty TGW category gets the box: up to 4 per store, sponsored links, the note and the date', async () => {
  N = 0;
  const api = yadoreApi(fullAnswer);
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, CLICK_LOG: '', FX_FETCH: async () => { throw new Error('offline'); } };
  const { res, text } = await get(tgw, env, '/category/laptops-computing/');
  assert.equal(res.status, 200);
  const b = box(text);
  assert.ok(b, 'the box');
  assert.match(b, /data-yadore="gr"/);
  assert.match(b, /<h2 id="yd-h"><span data-i18n="More from other stores">More from other stores<\/span> <span class="badge"><span data-i18n="Sponsored">Sponsored<\/span><\/span><\/h2>/);
  assert.match(b, /These offers come through <span translate="no">Yadore<\/span>, which pays us for each click, at no extra cost to you\. Prices checked 3 Dec 2026, may change\./);
  assert.match(b, /data-i18n-1-date="2026-12-03"/);
  const cards = b.split('<article class="label-card">').length - 1;
  assert.equal(cards, 10, 'two words x 10 offers: alpha 4 (of 6), beta 4 (www.Beta.gr is the same store), gamma 2; public, amazon, other and shopflix never');
  const names = [...b.matchAll(/<span class="retailer" translate="no">([^<]+)<\/span>/g)].map(m => storeKey(m[1]));
  assert.ok(names.every(n => ['alpha.gr', 'beta.gr', 'gamma.gr'].includes(n)), names.join());
  for (const n of new Set(names)) assert.ok(names.filter(x => x === n).length <= YADORE_PER_STORE, n);
  // Every link: our own /out/y/, sponsored nofollow, a new tab; no Yadore address, no iframe, no L107 word, no old price.
  assert.equal((b.match(/rel="sponsored nofollow noopener" target="_blank"/g) || []).length, cards * 2, 'button and photo');
  assert.ok(!/api\.yadore\.com|<iframe/i.test(b));
  assert.ok(!L107.test(b.replace(/<[^>]+>/g, ' ')), 'no L107 word');
  // The words and prices of the box, not its signed /out/y/ links: a token can hold "999" by chance (CI run 47384760156,
  // 4 Dec 2026).
  assert.ok(!/999|SALE|promo/i.test(b.replace(/\/out\/y\/[A-Za-z0-9_.-]+/g, '/out/y/T')));
  assert.equal(tokens(b).length, cards * 2);
  // The page itself: noindex (no own product), the "Coming soon" text after the box.
  assert.match(text, /<meta name="robots" content="noindex,follow">/);
  assert.ok(text.indexOf('yd-box') < text.indexOf('data-empty-category'));
  // What Yadore was asked: the two words of the category, market gr, our placement id, with the key in the header only.
  assert.equal(api.calls.length, 2);
  assert.deepEqual(api.calls.map(c => c.url.searchParams.get('keyword')), ['laptop', 'mini pc']);
  for (const c of api.calls) {
    assert.equal(c.url.origin + c.url.pathname, 'https://api.yadore.com/v2/offer');
    assert.equal(c.url.searchParams.get('market'), 'gr');
    assert.equal(c.url.searchParams.get('placementId'), 'tgw-gr-laptops-computing');
    assert.equal(c.url.searchParams.get('limit'), '100', 'the most the API gives (L269)');
    assert.equal(c.headers['API-Key'], KEY);
    assert.ok(!c.url.toString().includes(KEY), 'never in the address');
  }
  assert.ok(!text.includes(KEY), 'never on the page');
});

test('L235: no box for the UK without UK stores in the list, Cyprus, Google, the Group\'s ?for=GR browsing, before the start, without a key, on page 2 or with filters', async () => {
  const api = yadoreApi(fullAnswer);
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, FX_FETCH: async () => { throw new Error('offline'); } };
  const path = '/category/laptops-computing/';
  for (const cc of ['GB', 'CY', 'US', 'DE']) assert.equal(box((await get(tgw, env, path, { country: cc })).text), '', cc);
  assert.equal(box((await get(tgw, env, path, { country: 'GR', ua: GOOGLEBOT })).text), '', 'Google counts as the UK');
  assert.equal(box((await get(tgw, env, path, { country: 'GB', headers: { Cookie: 'gw_for=GR' } })).text), '', 'browsing as Greece from the UK');
  assert.equal(box((await get(tgw, env, path, { country: 'GR', headers: { Cookie: 'gw_for=GR' } })).text), '', 'browsing: never');
  for (const q of ['?sort=price_asc', '?brand=Lenovo', '?stock=1', '?page=2']) assert.equal(box((await get(tgw, env, path + q)).text), '', q);
  assert.equal(api.calls.length, 0, 'Yadore was not even asked');
  assert.equal(box((await get(tgw, { ...env, YADORE_API_KEY: '' }, path)).text), '', 'no key');
  useClock(() => YADORE_FROM - 60000);
  assert.equal(box((await get(tgw, env, path)).text), '', 'one minute before the start');
  useClock(clock);
  assert.equal(api.calls.length, 0);
  // The network's own read-only check sees the Greek page (L158), with the box.
  assert.ok(box((await get(tgw, env, path, { country: 'US', ua: QA, headers: { 'X-GW-QA-Country': 'GR' } })).text));
});

test('L235 (owner, 30 Nov 2026): a UK visitor gets the box of the UK market, with the English words and UK stores; Cyprus, a bot and Greece-only stores never', async () => {
  N = 0;
  NOW = UK_DAY;
  useYadoreStores({ ...STORES, uk: { tgw: ['zeta.co.uk'] } });
  try {
    const ukAnswer = () => ({ count: 4, total: 4, offers: [
      offer('zeta.co.uk', { price: { amount: '499.00', currency: 'GBP' } }), offer('zeta.co.uk', { price: { amount: '549.00', currency: 'GBP' } }),
      offer('alpha.gr'), offer('amazon.co.uk')
    ] });
    const api = yadoreApi(ukAnswer);
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, CLICK_LOG: '', FX_FETCH: async () => { throw new Error('offline'); } };
    const path = '/category/laptops-computing/';
    const b = box((await get(tgw, env, path, { country: 'GB' })).text);
    assert.ok(b, 'the UK box');
    assert.match(b, /data-yadore="uk"/);
    const names = [...b.matchAll(/<span class="retailer" translate="no">([^<]+)<\/span>/g)].map(m => storeKey(m[1]));
    assert.ok(names.length >= 2 && names.every(n => n === 'zeta.co.uk'), `only the UK stores: no Greek store, never Amazon (${names})`);
    assert.ok(names.length <= YADORE_PER_STORE);
    assert.match(b, /£/, 'the prices in pounds as Yadore gives them');
    assert.ok(api.calls.length >= 1);
    for (const c of api.calls) {
      assert.equal(c.url.searchParams.get('market'), 'uk');
      assert.equal(c.url.searchParams.get('placementId'), 'tgw-uk-laptops-computing');
      assert.ok(YADORE_WORDS.uk.tgw['laptops-computing'].includes(c.url.searchParams.get('keyword')), 'the English words');
    }
    const before = api.calls.length;
    for (const cc of ['CY', 'US', 'DE']) assert.equal(box((await get(tgw, env, path, { country: cc })).text), '', cc);
    assert.equal(box((await get(tgw, env, path, { country: 'GB', ua: GOOGLEBOT })).text), '', 'Google: never');
    assert.equal(api.calls.length, before, 'Yadore not asked for them');
    // The Greek page keeps its own Greek box and copy.
    const gr = box((await get(tgw, { ...env, YADORE_FETCH: yadoreApi(fullAnswer) }, path)).text);
    assert.match(gr, /data-yadore="gr"/);
  } finally {
    NOW = DAY;
    useYadoreStores(STORES);
  }
});

test('L235: with our own products on the page the box goes above our list, apart from it, and our list keeps its order', async () => {
  N = 0;
  const api = yadoreApi(fullAnswer);
  const DB = tgwDb();
  DB.sql.exec("UPDATE products SET last_seen_at = '2026-12-03 09:00:00'");
  // Greece is open since 14 Dec 2026 (L320): the Greek page lists only what delivers there (Ugreen EU: the EU).
  DB.sql.exec("UPDATE products SET retailer = 'Ugreen EU'");
  const env = { DB, YADORE_API_KEY: KEY, YADORE_FETCH: api, FX_FETCH: async () => { throw new Error('offline'); } };
  const path = '/category/laptops-computing/';
  const gr = (await get(tgw, env, path)).text;
  const uk = (await get(tgw, env, path, { country: 'GB' })).text;
  const b = box(gr);
  assert.ok(b, 'the box');
  const own = gr.indexOf('<h2 class="visually-hidden">');
  assert.ok(own > 0 && gr.indexOf('yd-box') < own, 'above our list');
  const ownIds = t => [...t.matchAll(/href="\/out\/(\d+)"/g)].map(m => m[1]);
  assert.ok(ownIds(gr).length > 0);
  // Our own list is exactly the list of the same Greek page without the box (no key): same products, same order.
  const plain = (await get(tgw, { ...env, YADORE_API_KEY: '' }, path)).text;
  assert.equal(box(plain), '');
  assert.deepEqual(ownIds(gr), ownIds(plain));
  // Above the results bar ("N products", sort), so it never reads as part of our list.
  assert.ok(gr.includes('<p class="result-count">') && gr.indexOf('yd-box') < gr.indexOf('<p class="result-count">'), 'above "N products"');
  assert.ok(!/href="\/out\/\d/.test(b), 'no card of ours inside the box');
  assert.equal(box(uk), '');
});

test('L269: every category of every site gets the box now (HGW furniture, MGW watches, WGW shoes, GGW BBQ, AGW tyres), with its own words', () => {
  const env = { YADORE_API_KEY: KEY };
  for (const [site, slug] of [[config.hgw, 'furniture'], [config.mgw, 'watches'], [config.wgw, 'shoes'], [config.ggw, 'bbq-outdoor-cooking'], [config.agw, 'tyres-wheels']]) {
    const cat = site.categories.find(c => c.slug === slug);
    assert.equal(yadoreMarket(site, env, cat, 'GR', DAY), 'gr', `${site.code} ${slug}`);
    assert.ok(categoryWords(site, cat, 'gr').length >= 1);
    assert.ok(categoryWords(site, cat, 'uk').length >= 1);
  }
});

test('L235: a slow, failing or strange Yadore never breaks the page', async () => {
  const path = '/category/audio/';
  const base = { DB: tgwDb(), YADORE_API_KEY: KEY, FX_FETCH: async () => { throw new Error('offline'); } };
  const answers = [
    new Response('nope', { status: 500 }), new Response('{"errors":{"auth":["bad"]}}', { status: 400 }),
    new Response('not json', { status: 200 }), { offers: 'x' }, { offers: [] }
  ];
  for (const a of answers) {
    const { res, text } = await get(tgw, { ...base, YADORE_FETCH: yadoreApi(() => (a instanceof Response ? a.clone() : a)) }, path);
    assert.equal(res.status, 200);
    assert.equal(box(text), '');
    assert.match(text, /data-empty-category/);
  }
  const thrown = await get(tgw, { ...base, YADORE_FETCH: async () => { throw new Error('network'); } }, path);
  assert.equal(thrown.res.status, 200);
  const slow = await get(tgw, { ...base, YADORE_FETCH: (url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))) }, path);
  assert.equal(slow.res.status, 200, 'the 2.5 s timeout');
});

test('L235: the Greek copy of the page is kept apart, and Yadore\'s answer is kept an hour, never under a public address', async () => {
  N = 0;
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  try {
    const api = yadoreApi(fullAnswer);
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, FX_FETCH: async () => { throw new Error('offline'); } };
    const path = '/category/cameras-drones/';
    assert.ok(box((await get(tgw, env, path)).text));
    const keys = [...store.keys()];
    assert.ok(keys.some(k => /\/category\/cameras-drones\/\?gw-view=[^&]+&gw-extra=yd-gr$/.test(k)), keys.join(' '));
    assert.ok(keys.some(k => k.startsWith('https://technologygearworld.com/api/yadore-cache?')));
    // Another country of the same view group gets its own copy, without the box.
    assert.equal(box((await get(tgw, env, path, { country: 'CY' })).text), '');
    assert.equal(box((await get(tgw, env, path, { country: 'GB' })).text), '');
    // A second Greek visitor: the page copy; and once the page copy is gone, Yadore's kept answer (no new question).
    const asked = api.calls.length;
    assert.ok(box((await get(tgw, env, path)).text));
    for (const k of keys) if (k.includes('/category/')) store.delete(k);
    assert.ok(box((await get(tgw, env, path)).text));
    assert.equal(api.calls.length, asked);
    // The kept answer is never a page: /api/yadore-cache answers 404 like any unknown /api/ address.
    const cachePath = new URL(keys.find(k => k.includes('/api/yadore-cache'))).pathname;
    assert.equal((await get(tgw, env, cachePath)).res.status, 404);
  } finally {
    globalThis.caches = before;
  }
});

async function pageTokens(site, env, path) {
  const { text } = await get(site, env, path);
  return tokens(box(text));
}
async function click(site, env, token, opts = {}) {
  NOW += 30000;
  return clickNow(site, env, token, opts);
}
async function clickNow(site, env, token, opts = {}) {
  const res = await createWorker(site).fetch(request(site, `/out/y/${token}`, { ...opts, headers: { Referer: `https://${site.domain}/category/x/`, ...(opts.headers || {}) } }), env, { waitUntil: p => p });
  return res;
}

test('L235: a click goes to the store through Yadore once recorded; a bot, the UK, a test address, a changed link go back to the page', async () => {
  N = 0;
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  const [t] = await pageTokens(tgw, env, '/category/laptops-computing/');
  const res = await click(tgw, env, t);
  assert.equal(res.status, 302);
  assert.match(res.headers.get('Location'), /^https:\/\/api\.yadore\.com\/v2\/r\/abc\d+\?placementId=x$/);
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin', 'Yadore sees our domain');
  const rows = env.DB.sql.prepare('SELECT * FROM affiliate_clicks').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].retailer, `${CLICK_PREFIX}alpha.gr`);
  assert.equal(rows[0].category_slug, 'laptops-computing');
  assert.equal(rows[0].country_code, 'GR');
  assert.equal(rows[0].click_ref, 'tgw-yd-gr-laptops-computing');
  assert.equal(rows[0].page_path, '/category/x/');
  assert.equal(rows[0].product_id, 0);
  // L358: a person gets the page "This offer is no longer available" with a button back to the page of the click
  // (click()'s Referer /category/x/; a test address has no page of its own there: the category page); a bot the redirect.
  const back = '/category/laptops-computing/';
  const page = 'page /category/x/';
  for (const [name, opts, want] of [['UK', { country: 'GB' }, page], ['Cyprus', { country: 'CY' }, page], ['no country', { country: '' }, page], ['Googlebot', { ua: GOOGLEBOT }, `redirect ${back}`],
    ['a bot', { ua: 'curl/8.0' }, `redirect ${back}`], ['no user agent', { ua: '' }, `redirect ${back}`], ['QA check', { ua: QA, headers: { 'X-GW-QA-Country': 'GR' } }, `redirect ${back}`],
    ['test address', { host: 'technology-gear-world-preview.example.workers.dev' }, `page ${back}`]]) {
    assert.equal(await whereTo(await click(tgw, env, t, opts)), want, name);
  }
  assert.equal(await whereTo(await click(tgw, { ...env, CLICK_LOG: 'off' }, t)), page, 'CLICK_LOG off');
  assert.equal(await whereTo(await click(tgw, env, t.slice(0, 30) + (t[30] === 'A' ? 'B' : 'A') + t.slice(31))), page, 'changed link');
  assert.equal(await whereTo(await click(tgw, env, t.slice(0, 30) + (t[30] === 'A' ? 'B' : 'A') + t.slice(31), { ua: 'curl/8.0' })), 'redirect /', 'changed link, a bot');
  assert.equal(await whereTo(await click(tgw, { ...env, YADORE_API_KEY: '' }, t)), page, 'no key');
  assert.equal(await whereTo(await click(tgw, { ...env, YADORE_PAUSE: 'alpha.gr' }, t)), page, 'paused store');
  useClock(() => DAY + 27 * 3600 * 1000);
  assert.equal(await whereTo(await click(tgw, env, t)), page, 'a link older than 26 hours');
  useClock(clock);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 1, 'nothing else recorded');
  // A HEAD request (a link checker) never goes to Yadore either.
  const head = await createWorker(tgw).fetch(Object.defineProperty(new Request(`https://${tgw.domain}/out/y/${t}`, { method: 'HEAD', headers: { 'User-Agent': BROWSER } }), 'cf', { value: { country: 'GR' } }), env, { waitUntil: p => p });
  assert.equal(new URL(head.headers.get('Location')).pathname, back);
});

test('L269: few and steady clicks: the site\'s part of the network\'s day (15 on 3 Dec), then no box and every link goes back', async () => {
  N = 0;
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  const ins = env.DB.sql.prepare("INSERT INTO affiliate_clicks (product_id, awin_advertiser_id, retailer, category_slug, page_path, country_code, click_ref, clicked_at) VALUES (0, 0, ?, 'x', '', 'GR', 'x', ?)");
  assert.equal(capsFor(DAY).site, 15);
  for (let i = 0; i < 13; i++) ins.run(`${CLICK_PREFIX}alpha.gr`, '2026-12-03 08:00:00');
  ins.run(`${CLICK_PREFIX}alpha.gr`, '2026-12-02 23:59:59');
  const toks = await pageTokens(tgw, env, '/category/laptops-computing/');
  const first = await click(tgw, env, toks[0]);
  assert.match(first.headers.get('Location'), /^https:\/\/api\.yadore\.com\//, 'the 14th click of today (yesterday\'s does not count)');
  const second = await click(tgw, env, toks[1]);
  assert.match(second.headers.get('Location'), /^https:\/\/api\.yadore\.com\//, 'the 15th');
  const third = await click(tgw, env, toks[2]);
  assert.equal(await whereTo(third), 'page /category/x/', 'the 16th goes back (L358: the page with its button back)');
  assert.equal(box((await get(tgw, env, '/category/gaming/')).text), '', 'no box once the part of the day is used');
  for (const tk of toks) assert.equal(await whereTo(await click(tgw, env, tk)), 'page /category/x/');
});

test('L235: an older site (GGW, older database layout) shows the box and records the click in its own click table', async () => {
  N = 0;
  const env = { DB: ggwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  const path = '/category/garden-furniture-outdoor-living/';
  const toks = await pageTokens(ggw, env, path);
  assert.ok(toks.length >= 2);
  const r = await click(ggw, env, toks[0]);
  assert.match(r.headers.get('Location'), /^https:\/\/api\.yadore\.com\//);
  const rows = env.DB.sql.prepare("SELECT retailer, site_category, product_name, country_code, source FROM affiliate_clicks WHERE retailer LIKE 'Yadore%'").all().map(x => ({ ...x }));
  assert.deepEqual(rows, [{ retailer: `${CLICK_PREFIX}alpha.gr`, site_category: 'Garden Furniture & Outdoor Living', product_name: 'Yadore gr', country_code: 'GR', source: 'yadore_click' }], 'its own source: the retailer click reports stay as they were');
});

test('L235: the box\'s texts and the new texts of the about, money, privacy and cookies pages are in all 143 dictionaries', async () => {
  const yd = { market: 'gr', checked: '2026-12-03', offers: [{ title: 'T', store: 'alpha.gr', price: 10, currency: 'EUR', image: 'https://i.example/x.jpg', href: '/out/y/x' }] };
  const keys = new Set(translatableTexts(`<body>${htmlText(yadoreSection(tgw, yd))}</body>`));
  assert.deepEqual([...keys].sort(), ['More from other stores', 'Sponsored', 'These offers come through {0}, which pays us for each click, at no extra cost to you. Prices checked {1}, may change.', 'View at {0}']);
  const { infoPage } = await import('../../src/pages/info.js');
  const NEW = [
    'In some categories, a box marked "Sponsored" shows offers from other stores through Yadore, with the date their prices were checked.',
    'In some categories, a box marked "Sponsored" shows offers from other stores through Yadore (Yadore GmbH, Germany). Those stores pay Yadore for each click, and Yadore pays us a share. You pay the same price as you would if you went to the store directly.',
    'On page 1 of some categories and on product pages, a box marked "Sponsored" is shown apart from our own list and does not change it. Its offers come in the order Yadore and Kelkoo give for the words of the page, the two in turn, at most four per store, and when a store\'s offer comes twice we keep the copy that pays more per click.',
    'We do not rank products by commission. The default order mixes products in stock first, and you can sort by price, newest or furthest below RRP at any time. A retailer cannot pay to change a price or a product\'s position in our own list.',
    'Sponsored offers.',
    'When you select a button in the box marked "Sponsored", we record the store, the page you were on, the date and your country in the same way, and you go to the store through Yadore (Yadore GmbH, Germany), which records the click so that the store pays for it. To keep these clicks real, a one-way scrambled (hashed) form of your IP address is kept in our hosting provider\'s cache until the end of that day, only to count your clicks in the box (legitimate interests).',
    'Links in the box marked "Sponsored" go through Yadore (Yadore GmbH, Germany). Yadore and the store may set their own cookies to record the click. Their privacy policies apply on their websites.',
    'Yadore privacy policy',
    'When you select a button in the box marked "Sponsored", Yadore and the store may set cookies on their own websites to record the click.'
  ];
  const texts = new Set();
  for (const p of ['/about/', '/how-we-make-money/', '/privacy/', '/cookies/']) for (const k of translatableTexts(String(infoPage(tgw, p)))) texts.add(k);
  for (const k of NEW) { assert.ok(texts.has(k), k); keys.add(k); }
  assert.match(String(infoPage(tgw, '/privacy/')), /<a href="https:\/\/www\.yadore\.com\/en\/privacy\/">Yadore privacy policy<\/a>/);
  let files = 0;
  for (const s of SITES.filter(x => x !== 'group' && x !== 'ogw')) {
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const d = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      for (const k of keys) {
        assert.ok(typeof d[k] === 'string' && d[k].trim() && d[k] !== k, `${s}/${f}: ${k}`);
        assert.equal((d[k].match(/\{\d\}/g) || []).sort().join(), (k.match(/\{\d\}/g) || []).sort().join(), `${s}/${f}: placeholders of ${k}`);
        if (/Yadore/.test(k)) assert.match(d[k], /Yadore/, `${s}/${f}: the name stays`);
      }
      // The "Sponsored" word of the badge is the one the sentences quote.
      if (f !== 'en-GB.json') for (const k of NEW.filter(x => x.includes('"Sponsored"'))) assert.ok(d[k].includes(d.Sponsored), `${s}/${f}: "${d.Sponsored}" in ${k}`);
      files++;
    }
  }
  assert.equal(files, 143);
});

test('L235: the Hub search answer never carries Yadore offers, and robots.txt keeps /out/ closed', async () => {
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  const api = await get(tgw, env, '/api/products?deliver_to=GR&category=laptops-computing');
  assert.ok(!/yadore|\/out\/y\//i.test(api.text));
  assert.match((await get(tgw, env, '/robots.txt')).text, /Disallow: \/out\//);
});

test('L235: the click endpoint alone (no page): a store taken off the list since, or a token of another market, goes back', async () => {
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY };
  const key = await linkKey(env, tgw);
  const cats = new Map(tgw.categories.map(c => [c.slug, c]));
  const base = { env, site: tgw, country: 'GR', bot: false, preview: false, at: DAY, categories: cats };
  const t = async p => signLink(key, { u: 'https://api.yadore.com/v2/r/1', m: 'alpha.gr', c: 'audio', k: 'gr', t: Math.floor(DAY / 1000), ...p });
  assert.equal((await yadoreClick({ ...base, token: await t({}) })).to, 'https://api.yadore.com/v2/r/1');
  assert.equal((await yadoreClick({ ...base, token: await t({ m: 'other.gr' }) })).to, '/category/audio/');
  assert.equal((await yadoreClick({ ...base, token: await t({ k: 'uk' }) })).to, '/category/audio/');
  assert.equal((await yadoreClick({ ...base, token: await t({ c: 'not-a-category' }) })).to, 'https://api.yadore.com/v2/r/1', 'an unknown category only changes where "back" is');
  assert.equal((await yadoreClick({ ...base, token: await t({ c: 'not-a-category', m: 'other.gr' }) })).to, '/');
  assert.equal((await yadoreClick({ ...base, token: await t({ t: Math.floor(DAY / 1000) + 3600 }) })).to, '/category/audio/', 'a link from the future');
  useYadoreStores({ gr: ['beta.gr'] });
  assert.equal((await yadoreClick({ ...base, token: await t({}) })).to, '/category/audio/', 'taken off the list since');
  useYadoreStores(STORES);
});

// ---- Independent review, round 1 (25 Nov 2026)

test('L235 review: on CGW and PGW Greece shares the "all" copy with Cyprus and France: the Greek copy stays apart, and no address can name it', async () => {
  const { cacheKeyUrl, viewFor } = await import('../../src/lib/visibility.js');
  const pgw = config.pgw;
  // Since 14 Dec 2026 (L320) Greece and Cyprus are open: on PGW one copy for both (the same retailers deliver there).
  assert.equal(viewFor(pgw, 'GR', DAY).group, viewFor(pgw, 'CY', DAY).group, 'the same view group');
  assert.equal(viewFor(pgw, 'GR', DAY).group, 'gr-cy');
  assert.equal(cacheKeyUrl('https://gaminggearworld.com/category/x/?gw-view=gb&gw-extra=yd-gr&gw-stale=1&page=1', viewFor(pgw, 'CY', DAY)),
    'https://gaminggearworld.com/category/x/?page=1&gw-view=gr-cy', 'the visitor\'s own gw-* values are dropped');
  N = 0;
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  try {
    const DB = memD1(readdirSync('sites/pgw/migrations').sort().map(f => read(`sites/pgw/migrations/${f}`)).join('\n'), read('tests/fixtures/pgw-seed.sql'));
    DB.sql.exec("UPDATE products SET retailer = 'MonsGeek'"); // Greece and Cyprus open (L320): a retailer that delivers to both
    const env = { DB, YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
    const path = '/category/controllers/';
    // Cyprus first, with a made-up address of the Greek copy: it gets its own page, without the box...
    assert.equal(box((await get(pgw, env, `${path}?gw-view=all&gw-extra=yd-gr`, { country: 'CY' })).text), '');
    // ...and the Greek visitor still gets the box (no copy without it was stored under the Greek key).
    assert.ok(box((await get(pgw, env, path)).text));
    // Greece first, then Cyprus and France with or without the made-up address: never the box.
    for (const [cc, q] of [['CY', ''], ['FR', ''], ['CY', '?gw-view=all&gw-extra=yd-gr'], ['FR', '?gw-extra=yd-gr']]) {
      assert.equal(box((await get(pgw, env, path + q, { country: cc })).text), '', `${cc} ${q}`);
    }
  } finally {
    globalThis.caches = before;
  }
});

test('L235 review: page 2 of a category with our own products never shows the box, and a HEAD or a bot from Greece never asks Yadore', async () => {
  const api = yadoreApi(fullAnswer);
  const DB = tgwDb();
  const cols = 'stable_key, awin_advertiser_id, awin_product_id, merchant_product_id, retailer, category_slug, subcategory, brand, product_name, product_slug, description, price, was_price, currency, in_stock, item_condition, image_url, affiliate_url, merchant_category, gtin, mpn, specs_json, first_seen_at, last_seen_at';
  for (let n = 1; n <= 3; n++) DB.sql.exec(`INSERT INTO products (${cols}) SELECT stable_key || '-c${n}', awin_advertiser_id, awin_product_id || 'c${n}', merchant_product_id, retailer, category_slug, subcategory, brand, product_name || ' ${n}', product_slug || '-${n}', description, price, was_price, currency, in_stock, item_condition, image_url, affiliate_url, merchant_category, '', mpn, specs_json, first_seen_at, last_seen_at FROM products WHERE category_slug = 'laptops-computing' AND stable_key NOT LIKE '%-c%'`);
  DB.sql.exec("UPDATE products SET last_seen_at = '2026-12-03 09:00:00'");
  DB.sql.exec("UPDATE products SET retailer = 'Ugreen EU'"); // Greece open (L320): what delivers there
  const env = { DB, YADORE_API_KEY: KEY, YADORE_FETCH: api, FX_FETCH: async () => { throw new Error('offline'); } };
  const p2 = await get(tgw, env, '/category/laptops-computing/?page=2');
  assert.equal(p2.res.status, 200, 'there is a page 2');
  assert.match(p2.text, /<article class="label-card">/);
  assert.equal(box(p2.text), '');
  assert.equal(api.calls.length, 0);
  for (const ua of ['Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)', 'curl/8.4.0', '']) {
    assert.equal(box((await get(tgw, env, '/category/audio/', { ua })).text), '', ua);
  }
  const head = await createWorker(tgw).fetch(request(tgw, '/category/audio/'), env, { waitUntil: p => p });
  await head.text();
  const h = await createWorker(tgw).fetch(Object.defineProperty(new Request(`https://${tgw.domain}/category/audio/`, { method: 'HEAD', headers: { 'User-Agent': BROWSER } }), 'cf', { value: { country: 'GR' } }), env, { waitUntil: p => p });
  assert.equal(h.status, 200);
  const asked = api.calls.length;
  assert.ok(asked >= 1, 'the person\'s GET asked Yadore');
  await createWorker(tgw).fetch(Object.defineProperty(new Request(`https://${tgw.domain}/category/gaming/`, { method: 'HEAD', headers: { 'User-Agent': BROWSER } }), 'cf', { value: { country: 'GR' } }), env, { waitUntil: p => p });
  await get(tgw, env, '/category/gaming/', { host: 'technology-gear-world-preview.example.workers.dev' });
  assert.equal(api.calls.length, asked, 'a HEAD and a test address never ask Yadore');
});

test('L235 review: prefetch, another site\'s page, a failing click log, the same link twice and more than 3 clicks of one person go back to the page', async () => {
  N = 0;
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  try {
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
    const toks = [...new Set(await pageTokens(tgw, env, '/category/laptops-computing/'))];
    const back = '/category/laptops-computing/';
    // L358: back to the page = a bot's redirect, a person's page with its button back to the page of the click.
    const where = async r => { const w = await whereTo(r); return w === 'page /category/x/' || w === `redirect ${back}` ? back : w; };
    const ip = a => ({ 'CF-Connecting-IP': a });
    for (const [name, h] of [['prefetch', { 'Sec-Purpose': 'prefetch' }], ['prerender', { 'Sec-Purpose': 'prefetch;prerender' }], ['old prefetch', { Purpose: 'prefetch' }]]) {
      const r = await click(tgw, env, toks[0], { headers: { ...ip('192.0.2.1'), ...h } });
      assert.equal(r.status, 503, `${name}: no answer a browser could keep for the real click`);
      assert.equal(r.headers.get('Cache-Control'), 'no-store');
      assert.equal(r.headers.get('Location'), null);
    }
    for (const [name, h] of [['another site', { 'Sec-Fetch-Site': 'cross-site' }], ['typed or bookmarked', { 'Sec-Fetch-Site': 'none' }]]) {
      assert.equal(await where(await click(tgw, env, toks[0], { headers: { ...ip('192.0.2.1'), ...h } })), back, name);
    }
    assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 0);
    // A click from our own page, then the same link again from the same person: once.
    assert.equal(await where(await click(tgw, env, toks[0], { headers: { ...ip('192.0.2.1'), 'Sec-Fetch-Site': 'same-origin' } })), 'yadore');
    assert.equal(await where(await click(tgw, env, toks[0], { headers: ip('192.0.2.1') })), back, 'the same link twice');
    assert.equal(toks.length, 10, '10 offers, one link each (button and photo)');
    assert.equal(await where(await click(tgw, env, toks[1], { headers: ip('192.0.2.1') })), 'yadore');
    assert.equal(await where(await click(tgw, env, toks[2], { headers: ip('192.0.2.1') })), 'yadore', 'the 3rd click of the day');
    assert.equal(await where(await click(tgw, env, toks[3], { headers: ip('192.0.2.1') })), back, 'the 4th of the same person');
    assert.equal(await where(await click(tgw, env, toks[3], { headers: ip('192.0.2.2') })), 'yadore', 'another person');
    assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 4);
    assert.ok(![...store.keys()].some(k => k.includes('192.0.2')), 'the address is only a one-way hash');
    // The click log fails: the click is not counted, so it does not go to Yadore either.
    const broken = { ...env, DB: { prepare: t => (/^INSERT/i.test(t.trim()) ? { bind: () => ({ run: async () => { throw new Error('D1_ERROR: overloaded'); } }) } : env.DB.prepare(t)) } };
    assert.equal(await where(await click(tgw, broken, toks[4], { headers: ip('192.0.2.3') })), back, 'no record, no click');
    assert.equal(await where(await click(tgw, env, toks[5], { headers: ip('192.0.2.3') })), 'yadore', 'the same person later, when the log works');
  } finally {
    globalThis.caches = before;
  }
});

// ---- Independent review, round 2 (25 Nov 2026)

test('L235 review 2: clicks at the same moment never pass the caps (one statement with the counts), on both database layouts', async () => {
  for (const [site, mk, path] of [[tgw, tgwDb, '/category/laptops-computing/'], [ggw, ggwDb, '/category/garden-furniture-outdoor-living/']]) {
    N = 0;
    const env = { DB: mk(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
    const toks = [...new Set(await pageTokens(site, env, path))];
    // 24 clicks at the same moment, from 24 people: one goes (no bursts), and it is the one recorded.
    NOW += 30000;
    const burst = await Promise.all(Array.from({ length: 24 }, (_, i) => clickNow(site, env, toks[i % toks.length], { headers: { 'CF-Connecting-IP': `198.51.100.${i + 1}` } })));
    const sent = burst.filter(r => /^https:\/\/api\.yadore\.com\//.test(r.headers.get('Location'))).length;
    const rows = () => env.DB.sql.prepare("SELECT retailer, COUNT(*) AS n FROM affiliate_clicks WHERE retailer LIKE 'Yadore%' GROUP BY retailer").all();
    assert.equal(sent, 1, `${site.code}: one click of the burst`);
    assert.equal(rows().reduce((a, r) => a + r.n, 0), 1);
    // Then steady clicks, 30 seconds apart: at most the site's part of the day (15 on 3 Dec: 195 / 13), every one sent
    // is recorded (L269: no separate store limit).
    let more = 0;
    for (let i = 0; i < 40; i++) {
      const r = await click(site, env, toks[i % toks.length], { headers: { 'CF-Connecting-IP': `203.0.113.${i + 1}` } });
      if (/^https:\/\/api\.yadore\.com\//.test(r.headers.get('Location'))) more++;
    }
    const all = rows();
    assert.ok(all.every(r => r.n <= capsFor(NOW).store), `${site.code}: at most the site's part per store (${JSON.stringify(all)})`);
    assert.equal(1 + more, all.reduce((a, r) => a + r.n, 0), `${site.code}: every click sent to Yadore is recorded, none more`);
    assert.equal(1 + more, capsFor(NOW).site, `${site.code}: the site's part of the day`);
    assert.equal(capsFor(NOW).site, 15);
  }
});

test('L235 review 2: an IPv6 visitor counts by its /64; the hash is keyed, so an address cannot be found from it', async () => {
  const { visitorAddress, visitorGate } = await import('../../src/lib/yadore.js');
  assert.equal(visitorAddress('2001:db8:1:2:aaaa::1'), '2001:db8:1:2::/64');
  assert.equal(visitorAddress('2001:0db8:0001:0002:ffff:1:2:3'), '2001:db8:1:2::/64');
  assert.equal(visitorAddress('2001:db8::5'), '2001:db8:0:0::/64');
  assert.equal(visitorAddress('192.0.2.7'), '192.0.2.7');
  const store = new Map();
  const cache = { match: async k => (store.has(k.url) ? store.get(k.url).clone() : undefined), put: async (k, r) => { store.set(k.url, r); } };
  const base = { origin: 'https://technologygearworld.com', site: tgw, at: DAY, cache, secret: KEY };
  for (let i = 1; i <= 3; i++) {
    const g = await visitorGate({ ...base, ip: `2001:db8:1:2::${i}`, token: `t${i}` });
    assert.equal(g.ok, true, `click ${i}`);
    await g.save();
  }
  assert.equal((await visitorGate({ ...base, ip: '2001:db8:1:2:ffff::9', token: 't9' })).reason, 'visitor', 'another address of the same /64');
  assert.equal((await visitorGate({ ...base, ip: '2001:db8:1:3::1', token: 't9' })).ok, true, 'another /64');
  const other = new Map();
  const c2 = { match: async k => (other.has(k.url) ? other.get(k.url).clone() : undefined), put: async (k, r) => { other.set(k.url, r); } };
  await (await visitorGate({ ...base, cache: c2, secret: 'another-key-0123456789', ip: '2001:db8:1:2::1', token: 't1' })).save();
  assert.notDeepEqual([...other.keys()], [...store.keys()].slice(0, 1), 'the key changes the hash');
});

test('L235 review 2: sale words of a Greek title, a final sigma and "Public-GR" are caught', async () => {
  const { promoTitle } = await import('../../src/lib/yadore.js');
  for (const t of ['ΠΡΟΣΦΟΡΑ Laptop', 'Laptop Προσφορά!', 'Έκπτωση -30% κράνος', 'κράνος -25%', 'κράνος (-15%)', 'Κράνος [-30%]', 'Κράνος /-30%', 'Κράνος *-30%*', 'Κράνος \u201130%', 'Κράνος —30%',
    'Κράνος -30％', 'Κράνος -20€', '30% discount helmet', 'Special offer helmet', 'Clearance helmet', 'Promo helmet', 'Μειωμένη τιμή κράνος', 'Τιμή σοκ!', 'ΕΚΠΤ. 30% κράνος',
    'ξεπούλημα', 'Black Friday laptop', 'BlackFriday laptop', 'black-friday κράνος', 'Black Week', 'Cyber Monday', 'Εκπτωτικό πακέτο', 'Ευκαιρία!', 'Εκκαθάριση αποθήκης', 'Χαμηλότερη τιμή κράνος']) assert.equal(promoTitle(t), true, t);
  for (const t of ['Μπλουζάκι 100% βαμβάκι', '95% βαμβάκι 5% ελαστάνη', 'Γιαούρτι 0% λιπαρά', 'Οινόπνευμα 70% αλκοόλ', '99,9% καθαρό', 'Σοκολάτα 85% κακάο', '100% original',
    'Li-ion 18V -20°C', 'SPF 50', '-10 dB', '−5 °C', 'Black Weekender Bag', 'Υγρασιόμετρο 10 - 99%', 'iPhone – 90% μπαταρία', 'Τροφή σκύλου - 26% πρωτεΐνη', 'Καθαριστής αέρα up to 99.97%',
    'Θερμοστάτης εξοικονόμηση έως 30%', 'Laptop 16GB 512GB', 'Κράνος μηχανής XL', 'Τροφή σκύλου 15kg', 'Φόρμα εργασίας 65/35']) assert.equal(promoTitle(t), false, t);
  N = 0;
  assert.equal(readOffers({ offers: [offer('alpha.gr', { title: 'Laptop ΠΡΟΣΦΟΡΑ' }), offer('alpha.gr', { title: 'Laptop -20%' }), offer('alpha.gr')] }, {}, 'gr').length, 1);
  assert.equal(storeKey('ΚΑΤΑΣΤΗΜΑ ΚΟΣΜΟΣ'), storeKey('κατάστημα κόσμος'.normalize('NFD').replace(/[\u0300-\u036f]/g, '')), 'a final sigma folds to σ');
  assert.equal(storeKey('Κόσμος'), 'κόσμοσ');
  for (const n of ['Public-GR', 'public-gr.example', 'AB-Vasilopoulos', 'e-shop', 'E-Shop Greece', 'e-shop.cy', 'e-shop.gr']) assert.equal(neverStore(n), true, n);
  const { visitorAddress } = await import('../../src/lib/yadore.js');
  assert.equal(visitorAddress('::ffff:192.0.2.9'), '192.0.2.9', 'an IPv4-mapped address counts as its IPv4');
});

test('L235 review 4: one offer link per visitor even across new page copies, and a click sent back costs the visitor nothing', async () => {
  const { visitorAddress } = await import('../../src/lib/yadore.js');
  for (const a of ['::ffff:192.0.2.9', '0:0:0:0:0:ffff:192.0.2.9', '::ffff:c000:209', '::FFFF:C000:0209']) assert.equal(visitorAddress(a), '192.0.2.9', a);
  assert.equal(visitorAddress('fe80::1%eth0'), 'fe80:0:0:0::/64');
  N = 0;
  const store = new Map();
  const before = globalThis.caches;
  const put = (key, res) => { if (!/\/category\//.test(key.url)) store.set(key.url, res); };
  globalThis.caches = { default: { match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined), put: async (k, r) => put(k, r) } };
  try {
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
    // L358: a person's page with its button back to the page of the click (click()'s Referer).
    const where = async r => { const w = await whereTo(r); return w === 'page /category/x/' ? '/category/laptops-computing/' : w; };
    const ip = { headers: { 'CF-Connecting-IP': '192.0.2.50' } };
    const first = [...new Set(await pageTokens(tgw, env, '/category/laptops-computing/'))];
    const again = [...new Set(await pageTokens(tgw, env, '/category/laptops-computing/'))];
    assert.notEqual(first[0], again[0], 'a new page copy writes new links for the same offers');
    assert.equal(await where(await click(tgw, env, first[0], ip)), 'yadore');
    assert.equal(await where(await click(tgw, env, again[0], ip)), '/category/laptops-computing/', 'the same offer through a new link: once');
    // A click sent back by the 10-second gap does not use up the visitor's click or that offer.
    await click(tgw, env, first[1], { headers: { 'CF-Connecting-IP': '192.0.2.51' } });
    const r = await clickNow(tgw, env, first[2], ip);
    assert.equal(await where(r), '/category/laptops-computing/', 'within 10 seconds of another click');
    NOW += 30000;
    assert.equal(await where(await clickNow(tgw, env, first[2], ip)), 'yadore', 'the same offer later: still allowed');
  } finally {
    globalThis.caches = before;
  }
});

test('L269: every store of the market, never a never store, a paused one, or our own retailer on that site (sources.json, kept in yadore-own.js)', async () => {
  useYadoreStores(null);
  try {
    const env = { YADORE_API_KEY: 'k'.repeat(32) };
    assert.equal(storeAllowed(env, 'gr', 'intersport.gr', 'sgw'), true);
    assert.equal(storeAllowed(env, 'gr', 'intersport.gr', 'bgw'), true, 'every site now');
    assert.equal(storeAllowed(env, 'gr', 'drele.com', 'sgw'), true);
    assert.equal(storeAllowed(env, 'gr', 'some-new-store.gr', 'wgw'), true, 'any store of the market');
    assert.equal(storeAllowed(env, 'gr', 'autodoc.gr', 'agw'), false, 'not on Car: Autodoc GR is ours there through Linkwise');
    assert.equal(storeAllowed(env, 'gr', 'autodoc.gr', 'bgw'), true);
    assert.equal(storeAllowed(env, 'gr', 'vour.gr', 'tgw'), false, 'Vour is our own retailer on Technology');
    assert.equal(storeAllowed(env, 'gr', 'lovesexshop.gr', 'sgw'), false, 'never');
    assert.equal(storeAllowed(env, 'gr', 'amazon.de', 'sgw'), false, 'never');
    assert.equal(storeAllowed({ ...env, YADORE_PAUSE: 'autodoc.gr' }, 'gr', 'autodoc.gr', 'cgw'), false, 'paused');
    assert.equal(storeAllowed(env, 'uk', 'OnBuy.com', 'zgw'), true);
    assert.equal(storeAllowed(env, 'uk', 'tooledup.com', 'cgw'), false, 'Tooled Up is ours on Construction');
    assert.equal(storeAllowed(env, 'uk', 'autodoc.co.uk', 'agw'), true, 'Car in the UK: Autodoc UK is not ours');
    assert.equal(storeAllowed(env, 'cy', 'stephanis.com.cy', 'tgw'), true, 'Cyprus: its own stores');
    assert.equal(storeAllowed(env, 'xx', 'onbuy.com', 'tgw'), false, 'not a market of ours');
    // The table of the live code is exactly what sources.json gives.
    const { moduleText, ownTable } = await import('../../tools/yadore-own.mjs');
    assert.equal(read('src/lib/yadore-own.js'), moduleText(ownTable()), 'run node tools/yadore-own.mjs write');
    useYadoreOwn({ gr: { sgw: ['alpha'] } });
    assert.equal(storeAllowed(env, 'gr', 'alpha.gr', 'sgw'), false);
    assert.equal(storeAllowed(env, 'gr', 'alpha.gr', 'tgw'), true);
  } finally {
    useYadoreOwn(null);
    useYadoreStores(STORES);
  }
});

test('L265/L269: every Yadore country opens at its own moment (GR 2 Dec 18:00; the UK and Cyprus with the ALL UPDATES of Fri 4 Dec), nothing before the first', () => {
  const starts = [];
  for (const [cc, m] of Object.entries(YADORE_MARKETS)) {
    assert.match(cc, /^[A-Z]{2}$/, cc);
    assert.ok(Object.isFrozen(m), `${cc}: frozen`);
    assert.ok(Object.keys(YADORE_STORES).includes(m.market), `${cc}: a market with its store list (${m.market})`);
    assert.match(m.from, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/, `${cc}: a UTC time`);
    starts.push(Date.parse(m.from));
  }
  assert.equal(YADORE_FROM, Math.min(...starts), 'YADORE_FROM is the first country\'s start');
  assert.notEqual(YADORE_MARKETS.CY.market, 'gr', 'a visitor in Cyprus never gets the Greek stores (Anna, 3 Dec 2026)');
});

test('L265/L269: the market of a country only from its own moment; Greece is not held back, the UK and Cyprus not opened early', () => {
  const ukFrom = Date.parse(YADORE_MARKETS.GB.from);
  const cyFrom = Date.parse(YADORE_MARKETS.CY.from);
  const grFrom = Date.parse(YADORE_MARKETS.GR.from);
  assert.equal(marketOf('GR', grFrom - 1), '');
  assert.equal(marketOf('GR', grFrom), 'gr');
  assert.equal(marketOf('gr', DAY), 'gr', 'lower case too');
  assert.equal(marketOf('GB', DAY), '', 'not yet on 3 Dec');
  assert.equal(marketOf('GB', ukFrom - 1), '');
  assert.equal(marketOf('GB', ukFrom), 'uk');
  assert.equal(marketOf('CY', cyFrom - 1), '');
  assert.equal(marketOf('CY', cyFrom), 'cy');
  for (const cc of ['US', 'DE', '', null, undefined, 'constructor', '__proto__', 'toString']) assert.equal(marketOf(cc, UK_DAY), '', String(cc));
  const env = { YADORE_API_KEY: KEY };
  const cat = { slug: Object.keys(YADORE_WORDS.uk.tgw)[0] };
  useYadoreStores({ ...STORES, uk: { tgw: ['zeta.co.uk'] } });
  try {
    assert.equal(yadoreMarket(tgw, env, cat, 'GB', ukFrom - 1), '', 'no UK box before its moment');
    assert.equal(yadoreMarket(tgw, env, cat, 'GB', ukFrom), 'uk', 'the UK box from its moment');
  } finally {
    useYadoreStores(STORES);
  }
});

test('L265: a UK box link clicked before the UK opens goes back to its page; from the UK\'s moment it goes to Yadore; a Greek link from the UK never', async () => {
  useYadoreStores({ ...STORES, uk: { tgw: ['zeta.co.uk'] } });
  try {
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY };
    const key = await linkKey(env, tgw);
    const cats = new Map(tgw.categories.map(c => [c.slug, c]));
    const ukFrom = Date.parse(YADORE_MARKETS.GB.from);
    const token = at => signLink(key, { u: 'https://api.yadore.com/v2/r/2', m: 'zeta.co.uk', c: 'audio', k: 'uk', t: Math.floor(at / 1000) });
    const base = { env, site: tgw, country: 'GB', bot: false, preview: false, categories: cats };
    const early = await yadoreClick({ ...base, at: ukFrom - 60000, token: await token(ukFrom - 120000) });
    assert.equal(early.to, '/category/audio/');
    assert.equal(early.reason, 'not yet');
    assert.equal(early.log, null, 'nothing recorded');
    const open = await yadoreClick({ ...base, at: ukFrom + 60000, token: await token(ukFrom) });
    assert.equal(open.to, 'https://api.yadore.com/v2/r/2');
    const greek = await yadoreClick({ ...base, at: ukFrom + 60000, token: await signLink(key, { u: 'https://api.yadore.com/v2/r/3', m: 'alpha.gr', c: 'audio', k: 'gr', t: Math.floor(ukFrom / 1000) }) });
    assert.equal(greek.reason, 'country', 'a Greek link from the UK');
  } finally {
    useYadoreStores(STORES);
  }
});

test('L265 (2 Dec 2026): a box photo is the store\'s own picture when Kelkoo\'s resizer wraps one on the store\'s own site (the resizer gave 404 for Intersport), otherwise Yadore\'s thumbnail', () => {
  const kelkoo = inner => `https://r.kelkoo.com/resize.php?country=gr&merchantId=1&width=100&height=100&image=${encodeURIComponent(inner)}&sign=abc-`;
  const own = 'https://www.intersport.gr/Uploads/resources/647599/kolan-affiliate.jpg?lm=25221532';
  assert.equal(String(offerImage({ thumbnail: { url: kelkoo(own) } }, 'intersport.gr')), own, 'the store\'s own picture, its address as it was');
  assert.equal(String(offerImage({ thumbnail: { url: kelkoo(own) } }, 'www.Intersport.gr')), own, 'the store name as storeKey writes it');
  assert.equal(String(offerImage({ thumbnail: { url: kelkoo('https://intersport.gr/x.jpg') } }, 'intersport.gr')), 'https://intersport.gr/x.jpg');
  // Another host (a CDN of the store, or anyone else), http, or a store without a domain: Yadore's picture, as before.
  for (const [inner, store] of [['https://cdn.autodoc.de/x.webp', 'autodoc.gr'], ['https://evil.example/intersport.gr.jpg', 'intersport.gr'], ['https://intersport.gr.evil.example/x.jpg', 'intersport.gr'], ['http://www.intersport.gr/x.jpg', 'intersport.gr'], [own, 'Intersport']]) {
    assert.equal(String(offerImage({ thumbnail: { url: kelkoo(inner) } }, store)), kelkoo(inner), `${inner} for ${store}`);
  }
  assert.equal(String(offerImage({ thumbnail: { url: 'https://img.example.gr/1.jpg' } }, 'alpha.gr')), 'https://img.example.gr/1.jpg', 'a thumbnail without an inner picture');
  assert.equal(String(offerImage({ thumbnail: null, image: { url: kelkoo(own) } }, 'intersport.gr')), own, 'from image too');
  assert.equal(offerImage({ thumbnail: { url: 'http://img.example.gr/1.jpg' } }, 'alpha.gr'), null, 'no https photo: no card');
  assert.equal(offerImage(null, 'alpha.gr'), null);
  // readOffers keeps it: the card carries the store's own picture.
  const env = { YADORE_PAUSE: '' };
  useYadoreStores({ gr: { tgw: ['intersport.gr'] } });
  try {
    const out = readOffers({ offers: [{ id: 'i1', title: 'Κολάν τρεξίματος', clickUrl: 'https://api.yadore.com/v2/r/1', merchant: { name: 'intersport.gr' }, price: { amount: '54.99', currency: 'EUR' }, availability: 'IN_STOCK', thumbnail: { url: kelkoo(own) } }] }, env, 'gr', { anyStore: true });
    assert.equal(out.length, 1);
    assert.equal(out[0].image, own);
  } finally {
    useYadoreStores(STORES);
  }
});

// ---- L269 (owner, 3 Dec 2026, «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ», plan blocks «Πέμ 3/12 ~13:45» and «~13:55»): the UK and Cyprus
// with Greece, every category and product page of the 13 sites, as many offers as the API gives, every store of the
// visitor's own market, one ceiling a day for the network.

test('L269: the word of a product page is its name without brackets, codes and punctuation, at most 6 words and 60 characters', () => {
  assert.equal(productKeyword({ product_name: 'Alder 14-inch Laptop 16GB RAM 512GB SSD' }), 'Alder 14-inch Laptop 16GB RAM 512GB');
  assert.equal(productKeyword({ product_name: 'Garmin Forerunner 265 (Black, 46mm) | GPS Running Watch' }), 'Garmin Forerunner 265 GPS Running Watch');
  assert.equal(productKeyword({ product_name: '[UK plug] Dyson V8 Absolute, cordless' }), 'Dyson V8 Absolute cordless');
  assert.ok(productKeyword({ product_name: 'A'.repeat(40) + ' ' + 'B'.repeat(40) }).length <= 60);
  assert.equal(productKeyword({ product_name: '()' }), '');
  assert.equal(productKeyword(null), '');
});

test('L269: a product page, and one whose product is not for this visitor, gets the box: the product\'s own words first, then the category\'s, at most 12, its own placement, and the click records "-p-"', async () => {
  N = 0;
  const api = yadoreApi(fullAnswer);
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, CLICK_LOG: '', FX_FETCH: async () => { throw new Error('offline'); } };
  const path = '/product/alder-14-inch-laptop-16gb-ram-512gb-ssd-1/';
  const { res, text } = await get(tgw, env, path);
  assert.equal(res.status, 200);
  const b = box(text);
  assert.ok(b, 'the box on the product page');
  assert.match(b, /data-yadore="gr"/);
  const cards = b.split('<article class="label-card">').length - 1;
  assert.ok(cards >= 1 && cards <= YADORE_SHOWN_PRODUCT, String(cards));
  assert.deepEqual(api.calls.map(c => c.url.searchParams.get('keyword')), ['Alder 14-inch Laptop 16GB RAM 512GB', 'laptop']);
  for (const c of api.calls) {
    assert.equal(c.url.searchParams.get('placementId'), 'tgw-gr-p-laptops-computing');
    assert.equal(c.url.searchParams.get('limit'), String(YADORE_ASK));
  }
  assert.ok(api.merchantCalls.length >= 1 && api.merchantCalls.every(c => c.url.searchParams.get('market') === 'gr' && c.headers['API-Key'] === KEY));
  // A click from the product page: to Yadore, recorded with "-p-".
  const tk = tokens(b)[0];
  const r = await click(tgw, env, tk);
  assert.match(r.headers.get('Location'), /^https:\/\/api\.yadore\.com\//);
  const row = env.DB.sql.prepare("SELECT click_ref FROM affiliate_clicks WHERE retailer LIKE 'Yadore%'").get();
  assert.equal(row.click_ref, 'tgw-yd-gr-p-laptops-computing');
  // Google, a UK visitor before 4 Dec 17:00, and a HEAD never ask Yadore for a product page.
  const before = api.calls.length;
  assert.equal(box((await get(tgw, env, path, { ua: GOOGLEBOT })).text), '');
  assert.equal(box((await get(tgw, env, path, { country: 'GB' })).text), '');
  const head = await createWorker(tgw).fetch(new Request(`https://${tgw.domain}${path}`, { method: 'HEAD', headers: { 'User-Agent': BROWSER } }), env, { waitUntil: p => p });
  assert.equal(head.status, 200);
  assert.equal(api.calls.length, before);
});

test('L269: a visitor in Cyprus gets the Cyprus market (cy) with the Greek words, only stores of cy, never a Greek store', async () => {
  N = 0;
  const FRI = Date.parse('2026-12-05T10:00:00Z');
  NOW = FRI;
  useYadoreStores({ ...STORES, cy: ['kappa.com.cy'] });
  try {
    const cyAnswer = () => ({ offers: [offer('kappa.com.cy'), offer('kappa.com.cy'), offer('alpha.gr'), offer('public.gr')] });
    const api = yadoreApi(cyAnswer);
    const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: api, CLICK_LOG: '', FX_FETCH: async () => { throw new Error('offline'); } };
    const b = box((await get(tgw, env, '/category/laptops-computing/', { country: 'CY' })).text);
    assert.match(b, /data-yadore="cy"/);
    const names = [...b.matchAll(/<span class="retailer" translate="no">([^<]+)<\/span>/g)].map(m => storeKey(m[1]));
    assert.ok(names.length && names.every(n => n === 'kappa.com.cy'), names.join());
    for (const c of api.calls) {
      assert.equal(c.url.searchParams.get('market'), 'cy');
      assert.ok(YADORE_WORDS.gr.tgw['laptops-computing'].includes(c.url.searchParams.get('keyword')), 'the Greek words');
      assert.equal(c.url.searchParams.get('placementId'), 'tgw-cy-laptops-computing');
    }
    // A Cyprus link clicked from Greece goes back (a click from another country is not valid, Anna, 3 Dec 2026).
    const tk = tokens(b)[0];
    const fromGr = await click(tgw, env, tk, { country: 'GR' });
    assert.equal(await whereTo(fromGr), 'page /category/x/');
    const fromCy = await click(tgw, env, tk, { country: 'CY', headers: { 'CF-Connecting-IP': '192.0.2.77' } });
    assert.match(fromCy.headers.get('Location'), /^https:\/\/api\.yadore\.com\//);
  } finally {
    NOW = DAY;
    useYadoreStores(STORES);
  }
});

test('L269: a store that does not allow SEO traffic (Yadore\'s merchant list) never shows; without the list there is no box at all', async () => {
  N = 0;
  const rules = { merchants: [
    { name: 'alpha.gr', trafficTypes: [{ type: 'seo', permission: 'not_allowed' }, { type: 'sem', permission: 'allowed' }] },
    { name: 'beta.gr', trafficTypes: [{ type: 'seo', permission: 'allowed' }] },
    { name: 'gamma.gr', trafficTypes: [] }
  ] };
  assert.deepEqual([...seoBlocked(rules)], ['alpha.gr']);
  assert.deepEqual([...seoBlocked({ merchants: [{ name: 'Delta.GR', trafficTypes: [{ type: 'SEO', permission: 'pending' }] }] })], ['delta.gr'], 'anything but allowed');
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer, rules), FX_FETCH: async () => { throw new Error('offline'); } };
  const b = box((await get(tgw, env, '/category/laptops-computing/')).text);
  const names = [...b.matchAll(/<span class="retailer" translate="no">([^<]+)<\/span>/g)].map(m => storeKey(m[1]));
  assert.ok(names.length && !names.includes('alpha.gr'), names.join());
  for (const broken of [new Response('no', { status: 500 }), { nothing: true }]) {
    const env2 = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer, broken), FX_FETCH: async () => { throw new Error('offline'); } };
    const r = await get(tgw, env2, '/category/laptops-computing/');
    assert.equal(r.res.status, 200, 'the page still works');
    assert.equal(box(r.text), '', 'no box when the merchant list cannot be read');
  }
});

test('L269 (4 Dec 2026, Greece): an offer stays only with a word of its search; clutch kits for "αλτήρες" and tyre sets for "καναπές" go', async () => {
  const keep = [['energetics Σετ Αλτήρες 20kg BLACK NS', 'αλτήρες'], ['Καναπέδες γωνιακοί', 'καναπές'], ['Sony PlayStation 5 Slim', 'playstation 5'],
    ['Samsung 55" Crystal UHD TV', '55 inch tv'], ['HXGN Pro Hex Dumbbells 2 x 17.5kg', 'dumbbells'], ['LEGO City Fire Station', 'lego'],
    ['energetics Διάδρομος Γυμναστικής Power Run 80.1', 'διάδρομος γυμναστικής']];
  const drop = [['LuK - 625 3056 09 - Σετ Συμπλέκτη - Κινητήρες Με Σφόνδυλο', 'αλτήρες'], ['KS TOOLS 150.1070 Σετ βουλκανισμού ελαστικών', 'καναπές'],
    ['NISSENS - Ψυγείο Κινητήρα - Fiat Stilo Station', 'playstation 5'], ['Quiksilver Wave Station Wallet', 'κονσόλα'], ['Leggings black', 'lego']];
  for (const [t, k] of keep) assert.ok(onTopic(t, k), `${k}: ${t}`);
  for (const [t, k] of drop) assert.ok(!onTopic(t, k), `${k}: ${t}`);
  // In the box: an answer of car parts for a Sporty word gives no box (and no Yadore link) at all.
  N = 0;
  const parts = u => ({ count: 3, total: 3, offers: [1, 2, 3].map(() => offer('autodoc.gr', { title: `RMS 10 068 ${N + 1} Πλήρες σετ στεγανοποίησης κινητήρας` })) });
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(parts), CLICK_LOG: '', FX_FETCH: async () => { throw new Error('offline'); } };
  const { text } = await get(tgw, env, '/category/laptops-computing/');
  assert.equal(box(text), '', 'no box when no offer carries the word');
});

test('L269 (4 Dec 2026, second round): V-belts are not dining tables, a women\'s T-shirt is not a necklace, PlaySteam is not PlayStation; parts stores only on Car, Biker, Construction', () => {
  const keep = [['Τραπεζαρία ξύλινη 6 θέσεων', 'τραπεζαρία'], ['Κολιέ με πέρλες', 'γυναικείο κολιέ'], ['Ασημένια σκουλαρίκια κρίκοι', 'σκουλαρίκια'],
    ['Κράνη μηχανής', 'κράνος μηχανής'], ['Sony WH headphone', 'bluetooth headphones'], ['Silver necklaces', 'womens necklace'], ['Τηλεοράσεις 55', 'τηλεόραση 55']];
  const drop = [['Bosch 1 987 947 754 Τραπεζοειδής ιμάντας', 'τραπεζαρία'], ['Adidas Run It Γυναικείο T-shirt', 'γυναικείο κολιέ'],
    ['FMS Παιδική Πυτζάμα Αγόρι PlaySteam', 'playstation 5'], ['Salmon Arms Κλαστικά Μανίκια - Καναδάς', 'καναπές'], ['Funky Buddha Σκούφος beanie', 'σκουλαρίκια'],
    ['Mens Jacket', 'womens dress']];
  for (const [t, k] of keep) assert.ok(onTopic(t, k), `${k}: ${t}`);
  for (const [t, k] of drop) assert.ok(!onTopic(t, k), `${k}: ${t}`);
  assert.ok(onTopic('Γυναικείο άρωμα 50ml', 'δώρο για γυναίκα'), 'a search of soft words only keeps its words');
  assert.ok(!onTopic('Anything at all', 'δώρο για γυναίκα'));
  for (const [t, k] of [['Baya Κολάν Σκούρο Μπλε', 'σκούπα'], ['DIM POWERFUL BOXER x3', 'power bank'], ['Men\'s Crater Shirt XXL', 'dog crate'],
    ['Survival Hike in Tyresta National Park', 'car tyres'], ['Ambassador Επιτραπέζιο Air Hockey', 'επιτραπέζιο φωτιστικό']])
    assert.ok(!onTopic(t, k), `${k}: ${t}`);
  for (const [t, k] of [['Σκούπες ρομπότ', 'ρομποτική σκούπα'], ['Xoopar Power Bank 5000', 'power bank'], ['Dumbbell 10kg', 'dumbbells'], ['Ρολόι / Μετρητής Polar', 'ανδρικό ρολόι'],
    ['Large dog crates', 'dog crate'], ['Winter car tyre 205/55', 'car tyres']])
    assert.ok(onTopic(t, k), `${k}: ${t}`);
  for (const c of ['agw', 'bgw', 'cgw']) assert.ok(storeFitsSite('autodoc.gr', c), c);
  for (const c of ['hgw', 'pgw', 'wgw', 'zgw', 'sgw']) { assert.ok(!storeFitsSite('autodoc.gr', c), c); assert.ok(!storeFitsSite('www.autodoc.co.uk', c), c); }
  assert.ok(storeFitsSite('intersport.gr', 'hgw'));
  assert.ok(!onTopic('Fujifilm Instax Mini 13 Frost Blue', 'mini pc') && onTopic('Apple Mac mini Mini PC 16GB', 'mini pc') && onTopic('Mini 13 instant camera', 'mini'));
  assert.ok(!storeFitsSite('Autodoc UK', 'pgw') && !storeFitsSite('AUTODOC', 'hgw') && storeFitsSite('Autodoc', 'agw') && storeFitsSite('autodocs-shop.com', 'hgw'));
});

// L314 (14 Dec 2026, chat 2's check of 13 Dec): adult board games of bondara.co.uk in the box of Kids' toys and Gaming's
// games, "designer" belts of uk.voghion.com under Men's, a car shampoo under Pets › Grooming and a face cream under
// Pets › Food. Never those stores; never a title for adults only; on Kids and Pets nothing for adults, drink or smoking;
// on Pets only what names an animal.
test('L314: the box never shows adult stores or titles, and on Kids and Pets only what fits them', () => {
  for (const n of ['bondara.co.uk', 'Bondara', 'www.bondara.co.uk', 'uk.voghion.com', 'Voghion', 'lovehoney.co.uk', 'Ann Summers', 'annsummers.com', 'uberkinky.co.uk'])
    assert.equal(neverStore(n), true, n);
  for (const n of ['onbuy.com', 'debenhams.com', 'awd-it.co.uk', 'intersport.gr']) assert.equal(neverStore(n), false, n);
  for (const c of ['kgw', 'pgw', 'wgw', 'hgw', 'mgw', 'zgw'])
    for (const t of ['Naughty Dice adult board game', 'Drinking Games for adults', 'Strip Poker cards', 'Sexy Santa costume', 'Erotic massage oil', 'Ερωτικό παιχνίδι'])
      assert.equal(titleFitsSite(t, c), false, `${c}: ${t}`);
  for (const t of ['Lace lingerie set', 'Prosecco glasses, set of 4', 'Wine rack 12 bottles', 'Kids & Adults bike helmet', 'Naughty or nice Christmas jumper', 'Vape pen starter kit', 'Σετ ποτήρια κρασιού'])
    assert.equal(titleFitsSite(t, 'kgw'), false, `kgw: ${t}`);
  for (const t of ['Lace lingerie set', 'Prosecco glasses, set of 4', 'Wine rack 12 bottles', 'Adult 3 wheel scooter', 'Naughty or nice Christmas jumper'])
    assert.equal(titleFitsSite(t, t.startsWith('Adult') ? 'sgw' : 'hgw'), true, t);
  for (const t of ['LEGO City Fire Station', 'Wooden train set', 'Επιτραπέζιο παιχνίδι για παιδιά']) assert.equal(titleFitsSite(t, 'kgw'), true, t);
  for (const t of ['Turtle Wax Car Shampoo 1L', 'Weleda Skin Food cream 75ml', 'Wireless gaming mice', 'Lead acid battery 12V', 'Ladies leather belt'])
    assert.equal(titleFitsSite(t, 'zgw'), false, `zgw: ${t}`);
  for (const t of ['Dog shampoo for sensitive skin', 'Cat litter tray', 'Pet turtle food', 'Τροφή για γάτες 2kg', 'Σαμπουάν σκύλου', 'Κλουβί για παπαγάλο', 'Dog lead 2m'])
    assert.equal(titleFitsSite(t, 'zgw'), true, `zgw: ${t}`);
  assert.equal(offerFitsSite({ store: 'onbuy.com', title: 'Dog bed large' }, 'zgw'), true);
  assert.equal(offerFitsSite({ store: 'autodoc.co.uk', title: 'Dog car seat cover' }, 'zgw'), false, 'parts stores only on parts sites, as before');
  assert.equal(offerFitsSite({ store: 'onbuy.com', title: 'Adult board game' }, 'kgw'), false);
  // Both networks of the box go through it.
  const src = readFileSync('src/lib/yadore.js', 'utf8');
  assert.equal((src.match(/offerFitsSite\(o, siteCode\(site\)\)/g) || []).length, 2);
});

test('L324 (chat 1, 16 Dec 2026): the Greek stores with the most Yadore clicks come first in the Greek box, with their usual limits; other markets as before', async () => {
  const { pickOffers: pick, YADORE_FIRST, YADORE_PER_STORE: per } = await import('../../src/lib/yadore.js');
  assert.deepEqual([...YADORE_FIRST.gr], ['intersport.gr', 'notino.gr', 'drele.com', 'autodoc.gr', 'gemimarket.gr']);
  assert.ok(!YADORE_FIRST.gr.includes('nextdigitalkey.com'), 'digital game keys: never');
  assert.ok(neverStore('nextdigitalkey.com') && neverStore('www.NextDigitalKey.com') && !neverStore('intersport.gr'), 'never in the box (the plan of 16 Dec 2026: the 6th Greek store)');
  assert.equal(YADORE_FIRST.uk, undefined);
  const mk = (s, n) => Array.from({ length: n }, (_, i) => ({ store: s, title: `${s} ${i}` }));
  const cap = { site: 20, store: 20 };
  const none = { total: 0, byStore: new Map() };
  const lists = [[...mk('a.gr', 3), ...mk('www.Intersport.gr', 6)], [...mk('b.gr', 3), ...mk('drele.com', 2)]];
  const picked = pick(lists, none, cap, 24, YADORE_FIRST.gr);
  // The words in turn, then the two stores first: Intersport (4 at most) and Drele (its 2), then the others.
  assert.deepEqual(picked.slice(0, 6).map(o => storeKeyOf(o.store)), ['intersport.gr', 'drele.com', 'intersport.gr', 'drele.com', 'intersport.gr', 'intersport.gr']);
  assert.equal(picked.filter(o => /intersport/i.test(o.store)).length, per, 'its usual limit');
  assert.ok(picked.findIndex(o => o.store === 'a.gr') > picked.findLastIndex(o => /intersport|drele/i.test(o.store)), 'the others after them');
  assert.deepEqual(picked.filter(o => o.store === 'a.gr').map(o => o.title), ['a.gr 0', 'a.gr 1', 'a.gr 2'], 'in their own order');
  // Without the list (the UK, Cyprus, Kelkoo): Yadore's order, the words in turn, as before.
  assert.deepEqual(pick(lists, none, cap).slice(0, 2).map(o => o.title), ['a.gr 0', 'b.gr 0']);
});
const storeKeyOf = s => String(s).toLowerCase().replace(/^www\./, '');

test('L326 («ΕΓΚΡΙΝΩ YADORE ΙΡΛΑΝΔΙΑ», owner, 16 Dec 2026): Ireland is its own market with the English words, not before Sat 19 Dec 2026 10:00 UTC; our Irish retailers stay out of its box', async () => {
  const y = await import('../../src/lib/yadore.js');
  // The live lists (other tests set their own).
  y.useYadoreStores(null);
  y.useYadoreOwn(null);
  assert.equal(y.marketOf('IE', Date.parse('2026-12-19T09:59:00Z')), '', 'not before the weekend update');
  assert.equal(y.marketOf('IE', Date.parse('2026-12-19T10:00:00Z')), 'ie');
  assert.equal(y.marketOf('GB', Date.parse('2026-12-20T10:00:00Z')), 'uk', 'the UK as before');
  assert.equal(y.marketOf('NL', Date.parse('2026-12-20T10:00:00Z')), '', 'no other new market');
  const sgw = (await import('../../sites/sgw/site.config.js')).default;
  const cat = sgw.categories[0];
  assert.deepEqual(y.categoryWords(sgw, cat, 'ie'), y.categoryWords(sgw, cat, 'uk'));
  assert.ok(y.categoryWords(sgw, cat, 'ie').length >= 1);
  // Our own retailers of Ireland (sources.json, names ending in IE): never in the Irish box of their site.
  const tgw = (await import('../../sites/tgw/site.config.js')).default;
  assert.equal(y.storeAllowed({}, 'ie', 'backtotheoffice.ie', 'tgw'), false);
  assert.equal(y.storeAllowed({}, 'ie', 'harveynorman.ie', 'tgw'), true);
  assert.equal(y.storeAllowed({}, 'ie', 'nextdigitalkey.com', 'tgw'), false, 'the never stores in Ireland too');
  assert.equal(y.placementId(tgw, 'ie', tgw.categories[0]).startsWith('tgw-ie-'), true);
  // The Greek order (YADORE_FIRST) is for Greece only.
  assert.equal(y.YADORE_FIRST.ie, undefined);
});

// ---- Lessons L358 (owner and chat 1, 23 Dec 2026: "the buttons do not lead to the stores, everything goes nowhere or
// back to our website")

test('L358: a person whose box click may not go on gets the page "This offer is no longer available", its button back to the page of the click', async () => {
  N = 0;
  NOW = DAY;
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  const [t] = await pageTokens(tgw, env, '/category/laptops-computing/');
  const uk = { country: 'GB' };
  // The page of the click: a product page of this site, its own address; another site, an /out/ address or none: the
  // category page of the link (a changed link: the home page).
  const ref = r => ({ ...uk, headers: { Referer: r } });
  assert.equal(await whereTo(await clickNow(tgw, env, t, ref('https://technologygearworld.com/product/alder-14-1/?x=1'))), 'page /product/alder-14-1/');
  assert.equal(await whereTo(await clickNow(tgw, env, t, ref('https://www.example.com/category/x/'))), 'page /category/laptops-computing/');
  assert.equal(await whereTo(await clickNow(tgw, env, t, ref('https://technologygearworld.com/out/y/abc'))), 'page /category/laptops-computing/');
  const none = request(tgw, `/out/y/${t}`, uk);
  assert.equal(await whereTo(await createWorker(tgw).fetch(none, env, { waitUntil: p => p })), 'page /category/laptops-computing/');
  assert.equal(await whereTo(await createWorker(tgw).fetch(request(tgw, `/out/y/${t.slice(0, 30)}${t[30] === 'A' ? 'B' : 'A'}${t.slice(31)}`, uk), env, { waitUntil: p => p })), 'page /');
  // In the visitor's language: the 5 texts are data-i18n keys, and the reason picks the second line.
  const { offerGoneText, OFFER_GONE_TITLE } = await import('../../src/pages/continue.js');
  const text = await (await clickNow(tgw, env, t, uk)).text();
  assert.ok(text.includes(`<p><span data-i18n="${offerGoneText('country')}">`));
  assert.equal(offerGoneText('again'), 'You have already opened this offer today.');
  for (const r of ['visitor', 'cap', 'busy', 'database']) assert.equal(offerGoneText(r), 'Offers from other stores open a few times a day. Try again later.', r);
  for (const r of ['country', 'old link', 'store', 'off', 'link', 'not yet', 'test address']) assert.equal(offerGoneText(r), 'Offers from other stores change often. The page has the current ones.', r);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 0, 'nothing recorded');
  // The page itself is in all 143 dictionaries, without a sale or offer word in any language (L107: the box's own texts
  // say "products" in the 11 languages), the same placeholders, and new asset versions so phones load them (L31).
  const KEYS = [OFFER_GONE_TITLE, offerGoneText('again'), offerGoneText('cap'), offerGoneText('old link'), 'Back to the page'];
  const SALES = /\bdeals?\b|angebot|aktion|προσφορ|ofert|offert|\boffre\b|aanbied|okazj|promoç|предложени|акци|скидк|\bacties?\b/i;
  let files = 0;
  for (const s of SITES.filter(x => x !== 'group' && x !== 'ogw')) {
    assert.match(config[s].assetVersion, new RegExp(`^(2026-12-23-${s}-outy|2026-12-24-${s}-thu)-\\d+$`), `${s}: a new asset version`);
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const d = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      for (const k of KEYS) {
        assert.ok(typeof d[k] === 'string' && d[k].trim() && d[k] !== k, `${s}/${f}: ${k}`);
        assert.ok(!SALES.test(d[k]), `${s}/${f}: "${d[k]}"`);
      }
      files++;
    }
  }
  assert.equal(files, 143);
  // A bot, a HEAD and a click that is no click (another site's page) still get the redirect, never the page.
  for (const [name, opts] of [['Googlebot', { ua: GOOGLEBOT }], ['curl', { ua: 'curl/8.0' }], ['another site', { headers: { 'Sec-Fetch-Site': 'cross-site' } }]]) {
    assert.equal(await whereTo(await clickNow(tgw, env, t, { ...uk, ...opts })), 'redirect /category/laptops-computing/', name);
  }
  const head = Object.defineProperty(new Request(`https://${tgw.domain}/out/y/${t}`, { method: 'HEAD', headers: { 'User-Agent': BROWSER } }), 'cf', { value: { country: 'GB' } });
  assert.equal(await whereTo(await createWorker(tgw).fetch(head, env, { waitUntil: p => p })), 'redirect /category/laptops-computing/');
  // The person in Greece still goes to the store.
  assert.equal(await whereTo(await click(tgw, env, t)), 'yadore');
});

test('L358: /api/qa/buttons tells where the buttons lead without a click: the same steps as /out/<id> and /out/y/, nothing recorded, no address given', async () => {
  N = 0;
  NOW = DAY;
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  // Fresh prices for some products (the seed's are older than 30 days on DAY): those may go to the retailer.
  const ids = env.DB.sql.prepare('SELECT id FROM products ORDER BY id LIMIT 12').all().map(r => r.id);
  env.DB.sql.prepare(`UPDATE products SET last_seen_at = '2026-12-02 06:00:00' WHERE id IN (${ids.slice(0, 8).join(',')})`).run();
  const [t1, t2] = [...new Set(await pageTokens(tgw, env, '/category/laptops-computing/'))];
  const qa = (country, q) => createWorker(tgw).fetch(request(tgw, `/api/qa/buttons?${q}`, { country: 'US', ua: QA, headers: { 'X-GW-QA-Country': country } }), env, { waitUntil: p => p });
  // Only the network's own check: a browser gets the 404 of any unknown /api/ address.
  const browser = await createWorker(tgw).fetch(request(tgw, `/api/qa/buttons?ids=${ids[0]}`, { country: 'GB' }), env, { waitUntil: p => p });
  assert.equal(browser.status, 404);
  for (const country of ['GB', 'GR']) {
    const res = await qa(country, `ids=${[...ids, 999999].join(',')}&y=${t1}&y=${t2}&y=not-a-token`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    const raw = await res.text();
    const j = JSON.parse(raw);
    assert.equal(j.country, country);
    assert.equal(j.products.length, ids.length + 1);
    assert.deepEqual(j.products.at(-1), { id: 999999, goes: 'home', reason: 'no product' });
    // Each verdict is what /out/<id> does for a person of that country pressing the button on our page.
    for (const p of j.products.slice(0, -1)) {
      const out = await createWorker(tgw).fetch(request(tgw, `/out/${p.id}`, { country, headers: { 'Sec-Fetch-Site': 'same-origin' } }), { ...env, CLICK_LOG: 'off' }, { waitUntil: p2 => p2 });
      assert.equal(out.status, 302, `${p.id}`);
      const to = new URL(out.headers.get('Location'));
      if (p.goes === 'retailer') {
        assert.equal(to.hostname, p.via, `${country} ${p.id}`);
        assert.ok(['awin', 'linkwise', 'cj', 'rakuten', 'adtraction', 'daisycon', 'bol', 'direct'].includes(p.network), p.network);
        assert.ok(!('url' in p) && !raw.includes('clickref'), 'no link address in the answer');
      } else {
        assert.equal(p.goes, 'product page', `${country} ${p.id}`);
        assert.match(to.pathname, /^\/product\//, `${country} ${p.id}`);
        assert.ok(['country', 'language', 'stale'].includes(p.reason), p.reason);
      }
    }
    assert.ok(j.products.slice(8, -1).every(p => p.goes === 'product page' && ['stale', 'country', 'language'].includes(p.reason)), 'an old price never goes to the retailer');
    if (country === 'GB') assert.ok(j.products.slice(0, 8).some(p => p.goes === 'retailer'), 'the UK view has retailers to go to');
    // The box links: Greece's links go on to the store through Yadore (only its host), the UK view goes back (another market).
    assert.equal(j.box.length, 2, 'a bad token is left out');
    if (country === 'GR') {
      for (const b of j.box) assert.deepEqual({ goes: b.goes, network: b.network, via: b.via }, { goes: 'store', network: 'Yadore', via: 'api.yadore.com' });
      assert.ok(!raw.includes('placementId') && !raw.includes('/v2/r/'), 'never the address of Yadore');
    } else {
      assert.deepEqual(j.box, [{ goes: 'page', reason: 'country' }, { goes: 'page', reason: 'country' }]);
    }
  }
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 0, 'nothing recorded (the /out/ of the comparison runs with CLICK_LOG off)');
  // At most 30 of each, and the clicks of the day are read once per network for all the box links.
  const many = await (await qa('GR', `ids=${Array.from({ length: 40 }, (_, i) => i + 1).join(',')}`)).json();
  assert.equal(many.products.length, 30);
});

test('L358: tools/buttons-check.mjs reads the buttons from the pages, asks /api/qa/buttons, never opens /out/ or /go/', async () => {
  const { checkSite, reportOf, linksOf, judge, guardUrl, sample, seeded } = await import('../../tools/buttons-check.mjs');
  for (const p of ['/out/1', '/out/y/abc', '/go/x/', '/OUT/2', '/out']) assert.throws(() => guardUrl(`https://technologygearworld.com${p}`), new RegExp('refused'), p);
  assert.equal(guardUrl('https://technologygearworld.com/api/qa/buttons?ids=1'), 'https://technologygearworld.com/api/qa/buttons?ids=1');
  assert.deepEqual(linksOf('<a href="/out/12">x</a><a href="/out/12?via=app">x</a><a href="/out/y/' + 'A'.repeat(50) + '">y</a><a href="/category/a-b/">c</a><a href="/out/go">z</a>'),
    { ids: [12], tokens: ['A'.repeat(50)], categories: ['/category/a-b/'] });
  assert.deepEqual(sample([1, 2, 3, 4, 5], 3, seeded('x')), sample([1, 2, 3, 4, 5], 3, seeded('x')), 'the same day picks the same');
  // The verdicts.
  assert.equal(judge({ products: [{ id: 1, goes: 'retailer', network: 'awin', to: 'a.com' }] }).red.length, 0);
  assert.match(judge({ products: [{ id: 1, goes: 'product page', reason: 'country' }] }).red[0], /ΔΕΝ πάνε στο κατάστημα: #1 → product page \(country\)/);
  assert.match(judge({ products: [{ id: 1, goes: 'retailer', network: 'direct', retailer: 'X' }] }).yellow[0], /χωρίς δίκτυο/);
  assert.match(judge({ box: [{ goes: 'page', reason: 'cap' }], boxShown: 3 }).red[0], /όλα τα 1 links/);
  assert.match(judge({ box: [{ goes: 'page', reason: 'cap' }, { goes: 'store', network: 'Yadore' }], boxShown: 3 }).yellow[0], /1 από 2 links του κουτιού/);
  // Against the site itself (the test database): every request is a page or /api/qa/buttons, nothing is recorded.
  N = 0;
  NOW = DAY;
  const env = { DB: tgwDb(), YADORE_API_KEY: KEY, YADORE_FETCH: yadoreApi(fullAnswer), FX_FETCH: async () => { throw new Error('offline'); } };
  env.DB.sql.prepare("UPDATE products SET last_seen_at = '2026-12-02 06:00:00'").run();
  const asked = [];
  const fetchFn = async (url, init) => {
    asked.push(new URL(url).pathname);
    const req = new Request(url, init);
    Object.defineProperty(req, 'cf', { value: { country: 'US' } });
    return createWorker(tgw).fetch(req, env, { waitUntil: p => p });
  };
  const results = [];
  for (const country of ['GB', 'GR']) results.push(await checkSite({ base: 'https://technologygearworld.com', code: 'tgw', country, categories: 8, day: '2026-12-03', fetchFn }));
  assert.ok(asked.length > 4 && asked.every(p => p === '/' || p.startsWith('/category/') || p === '/api/qa/buttons'), asked.join(' '));
  const [gb, gr] = results;
  assert.ok(!gb.error && gb.products.length > 0 && gb.products.every(p => p.goes === 'retailer'), JSON.stringify(gb).slice(0, 400));
  assert.equal(gb.boxShown, 0, 'no box in the UK before its start');
  assert.ok(!gr.error && gr.boxShown > 0 && gr.box.length > 0 && gr.box.every(b => b.goes === 'store' && b.network === 'Yadore'), JSON.stringify(gr).slice(0, 400));
  assert.ok(gr.products.every(p => p.goes === 'retailer'), 'every product a Greek page shows goes to its retailer');
  const rep = reportOf(results, { at: '2026-12-03T10:00:00Z' });
  assert.equal(rep.code, 0, rep.text);
  assert.match(rep.text, /TGW · όψη GB: 🟢 ΕΝΤΑΞΕΙ/);
  assert.match(rep.text, /TGW · όψη GR: 🟢 ΕΝΤΑΞΕΙ/);
  assert.match(rep.text, /κανένα \/out\/ ή \/go\/ δεν ανοίχτηκε/);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks').get().n, 0);
  // Before the new version is live: /api/qa/buttons is a 404, said in words, exit 2.
  const old = await checkSite({ base: 'https://technologygearworld.com', code: 'tgw', country: 'GB', day: '2026-12-03', fetchFn: async (url, init) => (new URL(url).pathname === '/api/qa/buttons' ? new Response('Not found', { status: 404 }) : fetchFn(url, init)) });
  assert.match(old.error, /δεν υπάρχει ακόμα/);
  assert.equal(reportOf([old]).code, 2);
  // 23 Dec 2026 (first live run): Women's Gear World's Greek pages answered 503 (database busy) and the check said
  // ΕΝΤΑΞΕΙ with 0 products. Now no page at all = not checked (exit 2), some pages = ΠΡΟΣΟΧΗ with the pages named.
  const busy = c => async (url, init) => (new URL(url).pathname.startsWith('/category/') && (c === 'all' || new URL(url).pathname !== '/category/laptops-computing/') ? new Response('busy', { status: 503 }) : fetchFn(url, init));
  const none = await checkSite({ base: 'https://technologygearworld.com', code: 'tgw', country: 'GR', categories: 8, day: '2026-12-03', fetchFn: busy('all') });
  assert.match(none.error, /καμία από τις \d+ σελίδες δεν άνοιξε \(\/category\/[a-z-]+\/ 503/);
  assert.equal(reportOf([none]).code, 2);
  const some = await checkSite({ base: 'https://technologygearworld.com', code: 'tgw', country: 'GR', categories: 8, day: '2026-12-03', fetchFn: busy('some') });
  assert.ok(!some.error && some.pages.length === 1 && some.failedPages.length > 0, JSON.stringify(some).slice(0, 300));
  assert.match(some.verdict.yellow[0], /σελίδες δεν άνοιξαν σε αυτή την όψη: \/category\/[a-z-]+\/ 503/);
  assert.match(reportOf([some]).text, /TGW · όψη GR: 🟡 ΠΡΟΣΟΧΗ/);
  assert.ok(!/π\.χ\. \)/.test(reportOf(results).text), 'no empty "π.χ." when the links name no store page');
});
