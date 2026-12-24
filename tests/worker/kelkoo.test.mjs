// Lessons L276 (owner, 4 Dec 2026, «ΕΓΚΡΙΝΩ KELKOO ΚΟΥΤΙ: Α»): Kelkoo in the same box as Yadore, Greece and the UK at the
// start (Kelkoo has no Cyprus), the same product of the same store once, each network with its own clicks of the day
// (Kelkoo: fewer than 100 a day per campaign), and on every Kelkoo click the publisher parameters Maria asked for:
// originReferer (the full address of the page of the click), publisherSubId (the same for every click of a site) and
// publisherTrafficType.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { useClock } from '../../src/lib/visibility.js';
import { useYadoreStores, storeKey, CLICK_PREFIX, YADORE_PER_STORE, linkKey, readLink } from '../../src/lib/yadore.js';
import {
  KELKOO_DAILY, KELKOO_TRAFFIC_TYPE, KELKOO_CLICK_PREFIX, kelkooCaps, kelkooKey, kelkooCountry, kelkooBlocked, readKelkooOffers,
  kelkooGoUrl, kelkooHost, kelkooStoreAllowed, slimOffer, kelkooMerchantRules
} from '../../src/lib/kelkoo.js';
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

const DAY = Date.parse('2026-12-05T10:00:00Z'); // Kelkoo's first day
let NOW = DAY;
useClock(() => NOW);
useYadoreStores({ gr: ['alpha.gr', 'beta.gr'], uk: ['alpha.co.uk'], cy: ['alpha.gr'] });

const YKEY = 'test-key-0123456789abcdef';
const KKEY = 'kk-test-token-0123456789abcdef';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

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
const json = (a, status = 200) => new Response(JSON.stringify(a), { status, headers: { 'Content-Type': 'application/json' } });
// Yadore: two stores, the word of the search in every title.
function yadoreApi() {
  const fn = async url => {
    const u = new URL(url);
    if (u.pathname === '/v2/merchant') return json({ merchants: [] });
    const k = u.searchParams.get('keyword');
    const o = store => { N++; return { id: `y${N}`, title: `${k} Vector ${N}`, clickUrl: `https://api.yadore.com/v2/r/y${N}`, availability: 'AVAILABLE',
      merchant: { name: store }, price: { amount: `${400 + N}.00`, currency: 'EUR' }, estimatedCpc: { amount: '0.20', currency: 'EUR' }, thumbnail: { url: `https://img.example.gr/y${N}.jpg` } }; };
    return json({ offers: [o('alpha.gr'), o('alpha.gr'), o('beta.gr')] });
  };
  return fn;
}
// Kelkoo: offers of three merchants (103 forbids our traffic type), the word of the search in every title.
function kelkooApi({ merchants = null, offers = null } = {}) {
  const calls = [];
  const merchantCalls = [];
  const fn = async (url, init) => {
    const u = new URL(url);
    if (u.pathname.endsWith('/feeds/merchants')) {
      merchantCalls.push({ url: u, headers: init && init.headers });
      if (merchants instanceof Response) return merchants;
      return json(merchants || [
        { id: 101, name: 'Delta GR', visible: true, forbiddenTrafficTypes: [] },
        { id: 102, name: 'Epsilon GR', visible: true, forbiddenTrafficTypes: ['cashback'] },
        { id: 103, name: 'Zeta GR', visible: true, forbiddenTrafficTypes: ['pcw'] }
      ]);
    }
    calls.push({ url: u, headers: init && init.headers });
    const q = u.searchParams.get('query');
    const o = (id, name, extra = {}) => { N++; return { offerId: `k${N}`, title: `${q} Kelkoo ${N}`, price: 300 + N, currency: 'EUR', availabilityStatus: 'in_stock',
      images: [{ url: `https://r.kelkoo.com/k${N}.jpg`, zoomUrl: `https://r.kelkoo.com/k${N}-zoom.jpg` }], goUrl: `https://gr-go.kelkoogroup.net/permanentLinkGo?id=k${N}&sign=s${N}`,
      estimatedCpc: 0.3, merchant: { id, name }, description: 'long text that is not kept', ...extra }; };
    return json({ meta: { totalOffers: 4 }, offers: offers ? offers(q) : [o(101, 'Delta GR'), o(102, 'Epsilon GR'), o(103, 'Zeta GR'), o(101, 'Delta GR')] });
  };
  fn.calls = calls;
  fn.merchantCalls = merchantCalls;
  return fn;
}
function request(site, path, { country = 'GR', ua = BROWSER, headers = {}, host = site.domain } = {}) {
  const req = new Request(`https://${host}${path}`, { headers: { 'User-Agent': ua, ...headers } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return req;
}
async function get(site, env, path, opts) {
  const res = await createWorker(site).fetch(request(site, path, opts), env, { waitUntil: p => p });
  return { res, text: await res.text() };
}
const box = text => {
  const i = text.indexOf('<section class="yd-box"');
  return i < 0 ? '' : text.slice(i, text.indexOf('</section>', i) + 10);
};
// The cards of the box: store and token.
const cards = b => b.split('<article class="label-card">').slice(1).map(a => ({
  store: (a.match(/<span class="retailer" translate="no">([^<]+)<\/span>/) || [])[1],
  title: (a.match(/<h3 class="label-name" translate="no">([^<]+)<\/h3>/) || [])[1],
  token: (a.match(/href="\/out\/y\/([A-Za-z0-9_.-]+)"/) || [])[1]
}));
async function click(site, env, token, opts = {}) {
  NOW += 30000;
  return createWorker(site).fetch(request(site, `/out/y/${token}`, { ...opts, headers: { Referer: `https://${site.domain}/category/x/`, ...(opts.headers || {}) } }), env, { waitUntil: p => p });
}
const envOf = (extra = {}) => ({ DB: tgwDb(), YADORE_API_KEY: YKEY, YADORE_FETCH: yadoreApi(), KELKOO_API_KEY: KKEY, KELKOO_FETCH: kelkooApi(), FX_FETCH: async () => { throw new Error('offline'); }, ...extra });

test('L276: the day ceiling (fewer than 100 a day per campaign), the key, the countries (no Cyprus) and the publisher parameters', () => {
  assert.equal(kelkooCaps(Date.parse('2026-12-04T23:00:00Z')), null, 'nothing before Sat 5 Dec 2026');
  const c = kelkooCaps(DAY);
  assert.deepEqual(c, { total: 91, site: 7, store: 7 });
  for (const s of KELKOO_DAILY) {
    const x = kelkooCaps(Date.parse(`${s.from}T12:00:00Z`));
    assert.ok(x.store * 13 < 100, `${s.from}: one store (campaign) never reaches 100 a day across the 13 sites`);
  }
  assert.equal(kelkooKey({ KELKOO_API_KEY: KKEY }), KKEY);
  assert.equal(kelkooKey({ KELKOO_API_KEY: 'short' }), '');
  assert.equal(kelkooKey({ KELKOO_API_KEY: 'has a space in it 0123456789' }), '');
  assert.equal(kelkooKey({}), '');
  assert.equal(kelkooCountry('gr'), 'gr');
  assert.equal(kelkooCountry('uk'), 'uk');
  assert.equal(kelkooCountry('cy'), '', 'Kelkoo has no Cyprus');
  assert.equal(kelkooCountry('constructor'), '');
  assert.equal(KELKOO_TRAFFIC_TYPE, 'pcw');
  assert.ok(kelkooHost(new URL('https://gr-go.kelkoogroup.net/x')));
  assert.ok(kelkooHost(new URL('https://uk-go.kelkoogroup.net/x')));
  assert.ok(!kelkooHost(new URL('https://kelkoogroup.net.evil.example/x')));
  assert.ok(!kelkooHost(new URL('https://evil-kelkoogroup.net/x')));
  const to = new URL(kelkooGoUrl('https://gr-go.kelkoogroup.net/permanentLinkGo?id=1&sign=abc&publisherSubId=old', { origin: 'https://technologygearworld.com', page: '/category/laptops-computing/', code: 'TGW' }));
  assert.equal(to.searchParams.get('id'), '1');
  assert.equal(to.searchParams.get('sign'), 'abc', 'the signature is kept');
  assert.deepEqual(to.searchParams.getAll('publisherSubId'), ['gw-tgw'], 'replaced, never doubled; the same for every click of the site');
  assert.equal(to.searchParams.get('publisherTrafficType'), 'pcw');
  assert.equal(to.searchParams.get('originReferer'), 'https://technologygearworld.com/category/laptops-computing/', 'the full address of the page');
  assert.match(to.toString(), /originReferer=https%3A%2F%2Ftechnologygearworld\.com%2Fcategory%2Flaptops-computing%2F/, 'percent-encoded');
});

test('L276: only offers that may be shown, and never a merchant that forbids our traffic type', () => {
  const blocked = kelkooBlocked([
    { id: 1, visible: true, forbiddenTrafficTypes: [] },
    { id: 2, visible: false, forbiddenTrafficTypes: [] },
    { id: 3, visible: true, forbiddenTrafficTypes: ['PCW'] },
    { id: 4, visible: true, forbiddenTrafficTypes: ['Price Comparison Website'] },
    { id: 5, visible: true, forbiddenTrafficTypes: ['cashback', 'coupons'] }
  ]);
  assert.deepEqual([...blocked].sort(), ['2', '3', '4']);
  assert.equal(kelkooBlocked({ error: 'x' }), null, 'an answer that is not a list: no Kelkoo');
  const ok = { title: 'laptop Vector', price: 499, currency: 'EUR', availabilityStatus: 'in_stock', images: [{ url: 'https://r.kelkoo.com/a.jpg' }], goUrl: 'https://gr-go.kelkoogroup.net/g?a=1', estimatedCpc: 0.4, merchant: { id: 1, name: 'Delta GR' } };
  const list = [
    ok,
    { ...ok, merchant: { id: 3, name: 'Zeta GR' } },
    { ...ok, goUrl: 'https://evil.example/g' },
    { ...ok, goUrl: 'http://gr-go.kelkoogroup.net/g' },
    { ...ok, goUrl: `https://gr-go.kelkoogroup.net/g?${'a'.repeat(1600)}` },
    { ...ok, flag: { offensiveContent: true } },
    { ...ok, title: 'laptop SALE' },
    { ...ok, title: 'laptop -30% προσφορά' },
    { ...ok, merchant: { id: 9, name: 'Public GR' } },
    { ...ok, merchant: { id: 9, name: 'Amazon.de' } },
    { ...ok, merchant: { id: 9, name: 'Laptop Shop GR' } },
    { ...ok, availabilityStatus: 'out_of_stock' },
    { ...ok, images: [] },
    { ...ok, price: 0 },
    { ...ok, currency: 'euro' }
  ];
  const out = readKelkooOffers({ offers: list }, {}, 'gr', { site: tgw, blocked });
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], { title: 'laptop Vector', store: 'Delta GR', price: 499, currency: 'EUR', image: 'https://r.kelkoo.com/a.jpg', click: 'https://gr-go.kelkoogroup.net/g?a=1', cpc: 0.4, net: 'k', mid: '1' });
  assert.equal(readKelkooOffers({ offers: [ok] }, { KELKOO_PAUSE: 'Delta GR' }, 'gr', { site: tgw, blocked }).length, 0, 'paused at once (the ~500-click rule)');
  assert.equal(kelkooStoreAllowed({}, 'gr', 'Delta GR', 'tgw'), true);
  // The copy kept in the cache: only what the box reads.
  const slim = slimOffer({ ...ok, description: 'long', features: { a: 1 }, offerUrl: { landingUrl: 'https://store.example/' } });
  assert.deepEqual(Object.keys(slim).sort(), ['availabilityStatus', 'currency', 'estimatedCpc', 'flag', 'goUrl', 'images', 'merchant', 'price', 'title']);
});

test('L276: a slow merchant list never holds the page: the page goes on without Kelkoo, the list is still read in the background', async () => {
  const later = [];
  const slow = async () => { await new Promise(r => setTimeout(r, 300)); return json([{ id: 9, visible: false, forbiddenTrafficTypes: [] }]); };
  const t0 = Date.now();
  const r = await kelkooMerchantRules({ KELKOO_API_KEY: KKEY, KELKOO_FETCH: slow }, { waitUntil: p => later.push(p) }, { country: 'gr', origin: 'https://x.example', wait: 50 });
  assert.equal(r, null, 'not in time: no Kelkoo on this page');
  assert.ok(Date.now() - t0 < 250, 'the page did not wait for it');
  assert.equal(later.length, 1);
  assert.deepEqual([...(await later[0])], ['9'], 'read in the background (kept in the cache on the live site)');
});

test('L276: a Greek visitor gets ONE box with Yadore and Kelkoo in turn, the note names both, Kelkoo asked with the token in the header only', async () => {
  N = 0;
  const env = envOf();
  const { res, text } = await get(tgw, env, '/category/laptops-computing/');
  assert.equal(res.status, 200);
  const b = box(text);
  assert.ok(b, 'the box');
  assert.equal((text.match(/<section class="yd-box"/g) || []).length, 1, 'one box');
  assert.match(b, /These offers come through <span translate="no">Yadore<\/span> and <span translate="no">Kelkoo<\/span>, which pay us for each click, at no extra cost to you\. Prices checked 5 Dec 2026, may change\./);
  const list = cards(b);
  const stores = list.map(c => storeKey(c.store));
  assert.ok(stores.includes('delta gr') && stores.includes('epsilon gr'), stores.join());
  assert.ok(!stores.includes('zeta gr'), 'Zeta GR forbids price comparison traffic');
  assert.ok(stores.includes('alpha.gr') && stores.includes('beta.gr'), stores.join());
  // In turn: a Yadore card, then a Kelkoo card.
  assert.ok(['alpha.gr', 'beta.gr'].includes(stores[0]) && ['delta gr', 'epsilon gr'].includes(stores[1]), stores.slice(0, 2).join());
  for (const n of new Set(stores)) assert.ok(stores.filter(x => x === n).length <= YADORE_PER_STORE, n);
  assert.ok(!/kelkoogroup|r\.kelkoo\.com\/k\d+\.jpg|<iframe/.test(b.replace(/r\.kelkoo\.com\/k\d+-zoom\.jpg/g, '')), 'no Kelkoo address in the page but the photo');
  assert.equal((b.match(/rel="sponsored nofollow noopener" target="_blank"/g) || []).length, list.length * 2);
  // What Kelkoo was asked: the two words of the category, country gr, the token in the header only.
  const api = env.KELKOO_FETCH;
  assert.deepEqual(api.calls.map(c => c.url.searchParams.get('query')), ['laptop', 'mini pc']);
  for (const c of api.calls) {
    assert.equal(c.url.origin + c.url.pathname, 'https://api.kelkoogroup.net/publisher/shopping/v2/search/offers');
    assert.equal(c.url.searchParams.get('country'), 'gr');
    assert.equal(c.headers.Authorization, `Bearer ${KKEY}`);
    assert.ok(!c.url.toString().includes(KKEY), 'never in the address');
    assert.ok(!c.url.searchParams.has('originReferer'), 'the page address goes on the click, never on the cached search');
  }
  assert.equal(api.merchantCalls.length, 1);
  assert.equal(api.merchantCalls[0].url.searchParams.get('country'), 'gr');
  assert.equal(api.merchantCalls[0].headers['Accept-Encoding'], 'gzip', 'the feed needs it');
  // The token of a Kelkoo card carries the page path (originReferer) and Kelkoo's address, encrypted.
  const k = list.find(c => storeKey(c.store) === 'delta gr');
  const link = await readLink(await linkKey(env, tgw), k.token);
  assert.equal(link.net, 'k');
  assert.equal(link.page, '/category/laptops-computing/');
  assert.match(link.url, /^https:\/\/gr-go\.kelkoogroup\.net\//);
});

test('L276: the same product of the same store once across both networks; Cyprus and no Kelkoo token: Yadore alone', async () => {
  N = 0;
  // Kelkoo lists alpha.gr's own products with the same titles as Yadore's.
  const same = kelkooApi({ merchants: [{ id: 7, name: 'alpha.gr', visible: true, forbiddenTrafficTypes: [] }],
    offers: q => [1, 2, 3].map(i => ({ offerId: `s${i}`, title: `${q} Vector ${i}`, price: 400 + i, currency: 'EUR', availabilityStatus: 'in_stock', images: [{ url: `https://r.kelkoo.com/s${i}.jpg` }],
      goUrl: `https://gr-go.kelkoogroup.net/g?s=${i}`, estimatedCpc: 0.01, merchant: { id: 7, name: 'alpha.gr' } })) });
  const env = envOf({ KELKOO_FETCH: same });
  const b = box((await get(tgw, env, '/category/laptops-computing/')).text);
  const pairs = b.split('<article class="label-card">').slice(1).map(a => `${storeKey((a.match(/<span class="retailer" translate="no">([^<]+)<\/span>/) || [])[1])}|${(a.match(/<h3 class="label-name" translate="no">([^<]+)<\/h3>/) || [])[1]}`);
  assert.equal(new Set(pairs).size, pairs.length, `no product of a store twice: ${pairs.join(' | ')}`);
  // "laptop Vector 1" and "2" of alpha.gr come from both networks: Kelkoo's copy pays less (0.01 against Yadore's 0.20),
  // so a card of them is Yadore's (and at most four alpha.gr cards in the whole box, both networks together).
  const alpha = cards(b).filter(c => storeKey(c.store) === 'alpha.gr');
  assert.ok(alpha.length <= YADORE_PER_STORE, alpha.map(c => c.title).join());
  const twice = alpha.filter(c => ['laptop Vector 1', 'laptop Vector 2'].includes(c.title));
  assert.ok(twice.length >= 1, alpha.map(c => c.title).join());
  for (const c of twice) assert.equal((await readLink(await linkKey(env, tgw), c.token)).net, 'y', c.title);
  // Cyprus: Yadore's cy market only (Kelkoo has no Cyprus), Kelkoo not asked.
  N = 0;
  const cy = envOf();
  const bc = box((await get(tgw, cy, '/category/laptops-computing/', { country: 'CY' })).text);
  assert.ok(bc, 'the Yadore box in Cyprus');
  assert.match(bc, /These offers come through <span translate="no">Yadore<\/span>, which pays us/);
  assert.equal(cy.KELKOO_FETCH.calls.length + cy.KELKOO_FETCH.merchantCalls.length, 0);
  // No Kelkoo token: as before.
  N = 0;
  const off = envOf({ KELKOO_API_KEY: '' });
  const bo = box((await get(tgw, off, '/category/laptops-computing/')).text);
  assert.match(bo, /These offers come through <span translate="no">Yadore<\/span>, which pays us/);
  assert.equal(off.KELKOO_FETCH.calls.length, 0);
});

test('L276: Kelkoo\'s merchant list unreadable: no Kelkoo offer (a click it would not pay is never sent), Yadore still shows', async () => {
  N = 0;
  const env = envOf({ KELKOO_FETCH: kelkooApi({ merchants: json({ message: 'no profile' }, 403) }) });
  const b = box((await get(tgw, env, '/category/laptops-computing/')).text);
  assert.ok(b);
  assert.ok(cards(b).every(c => ['alpha.gr', 'beta.gr'].includes(storeKey(c.store))));
  assert.match(b, /which pays us for each click/);
  // Only Kelkoo's token (no Yadore key): Kelkoo alone, its own name in the note.
  N = 0;
  const only = envOf({ YADORE_API_KEY: '' });
  const bk = box((await get(tgw, only, '/category/laptops-computing/')).text);
  assert.ok(bk, 'the box with Kelkoo alone');
  assert.match(bk, /These offers come through <span translate="no">Kelkoo<\/span>, which pays us for each click/);
  assert.ok(cards(bk).every(c => ['delta gr', 'epsilon gr'].includes(storeKey(c.store))));
});

test('L276: a Kelkoo click goes to its Go URL with the 3 publisher parameters once recorded; its own ceiling; Cyprus, a bot or no token go back', async () => {
  N = 0;
  const env = envOf();
  const list = cards(box((await get(tgw, env, '/category/laptops-computing/')).text));
  const kk = list.filter(c => ['delta gr', 'epsilon gr'].includes(storeKey(c.store)));
  const yd = list.filter(c => ['alpha.gr', 'beta.gr'].includes(storeKey(c.store)));
  assert.ok(kk.length >= 4 && yd.length >= 2);
  const res = await click(tgw, env, kk[0].token);
  assert.equal(res.status, 302);
  const to = new URL(res.headers.get('Location'));
  assert.equal(to.hostname, 'gr-go.kelkoogroup.net');
  assert.ok(to.searchParams.get('sign'), 'Kelkoo\'s own signature kept');
  assert.equal(to.searchParams.get('publisherSubId'), 'gw-tgw');
  assert.equal(to.searchParams.get('publisherTrafficType'), 'pcw');
  assert.equal(to.searchParams.get('originReferer'), 'https://technologygearworld.com/category/laptops-computing/', 'the page of the click, not a redirect');
  const rows = env.DB.sql.prepare('SELECT retailer, category_slug, click_ref, country_code FROM affiliate_clicks').all().map(r => ({ ...r }));
  assert.deepEqual(rows, [{ retailer: `${KELKOO_CLICK_PREFIX}${storeKey(kk[0].store)}`, category_slug: 'laptops-computing', click_ref: 'tgw-kk-gr-laptops-computing', country_code: 'GR' }]);
  // A Yadore click right after: its own network, its own count.
  const y = await click(tgw, env, yd[0].token);
  assert.match(y.headers.get('Location'), /^https:\/\/api\.yadore\.com\//);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS n FROM affiliate_clicks WHERE retailer LIKE ?').get(`${CLICK_PREFIX}%`).n, 1);
  const back = '/category/laptops-computing/';
  // L358: a person gets the page "This offer is no longer available" with its button back to the page of the click
  // (click()'s Referer), a bot the redirect to the category page.
  const page = 'page /category/x/';
  for (const [name, opts, want] of [['Cyprus', { country: 'CY' }, page], ['UK', { country: 'GB' }, page], ['a bot', { ua: 'curl/8.0' }, `redirect ${back}`], ['test address', { host: 'technology-gear-world-preview.example.workers.dev' }, `page ${back}`]]) {
    assert.equal(await whereTo(await click(tgw, env, kk[1].token, opts)), want, name);
  }
  assert.equal(await whereTo(await click(tgw, { ...env, KELKOO_API_KEY: '' }, kk[1].token)), page, 'no Kelkoo token: back');
  assert.equal(await whereTo(await click(tgw, { ...env, KELKOO_PAUSE: kk[1].store }, kk[1].token)), page, 'paused');
  // Kelkoo's part of the day on this site: 7 (91 / 13). Six more go, the 8th goes back.
  const ins = env.DB.sql.prepare("INSERT INTO affiliate_clicks (product_id, awin_advertiser_id, retailer, category_slug, page_path, country_code, click_ref, clicked_at) VALUES (0, 0, ?, 'x', '', 'GR', 'x', ?)");
  for (let i = 0; i < 6; i++) ins.run(`${KELKOO_CLICK_PREFIX}other gr`, '2026-12-05 08:00:00');
  const full = await click(tgw, env, kk[1].token);
  assert.equal(await whereTo(full), page, 'the 8th Kelkoo click of the day goes back');
  const y2 = await click(tgw, env, yd[1].token);
  assert.match(y2.headers.get('Location'), /^https:\/\/api\.yadore\.com\//, 'Yadore\'s day is its own');
  assert.ok(!cards(box((await get(tgw, env, '/category/gaming/')).text)).some(c => /gr$/.test(storeKey(c.store)) && / /.test(storeKey(c.store))), 'no Kelkoo card once its day is used');
});

test('L276: an older site (GGW, older database layout) records a Kelkoo click with its own source', async () => {
  N = 0;
  const env = envOf({ DB: ggwDb() });
  const path = '/category/garden-furniture-outdoor-living/';
  const list = cards(box((await get(ggw, env, path)).text));
  const k = list.find(c => / gr$/.test(storeKey(c.store)));
  assert.ok(k, list.map(c => c.store).join());
  const r = await click(ggw, env, k.token);
  assert.equal(new URL(r.headers.get('Location')).hostname, 'gr-go.kelkoogroup.net');
  const rows = env.DB.sql.prepare("SELECT retailer, product_name, source FROM affiliate_clicks WHERE retailer LIKE 'Kelkoo%'").all().map(x => ({ ...x }));
  assert.deepEqual(rows, [{ retailer: `${KELKOO_CLICK_PREFIX}${storeKey(k.store)}`, product_name: 'Kelkoo gr', source: 'kelkoo_click' }]);
});

test('L276: the box note for both networks and the new texts of the about, money, privacy and cookies pages are in all 143 dictionaries', async () => {
  const yd = { market: 'gr', checked: '2026-12-05', networks: ['Yadore', 'Kelkoo'], offers: [{ title: 'T', store: 'Delta GR', price: 10, currency: 'EUR', image: 'https://i.example/x.jpg', href: '/out/y/x' }] };
  const keys = new Set(translatableTexts(`<body>${htmlText(yadoreSection(tgw, yd))}</body>`));
  assert.ok(keys.has('These offers come through {0} and {1}, which pay us for each click, at no extra cost to you. Prices checked {2}, may change.'));
  const { infoPage } = await import('../../src/pages/info.js');
  const NEW = [
    'Some of those offers come through Kelkoo in the same way.',
    'Some offers in that box come through Kelkoo (Kelkoo Group, France) in the same way: those stores pay Kelkoo for each click, and Kelkoo pays us a share.',
    'On page 1 of some categories and on product pages, a box marked "Sponsored" is shown apart from our own list and does not change it. Its offers come in the order Yadore and Kelkoo give for the words of the page, the two in turn, at most four per store, and when a store\'s offer comes twice we keep the copy that pays more per click.',
    'Sponsored offers through Kelkoo.',
    'For an offer in that box that comes through Kelkoo (Kelkoo Group, France), we record the click in the same way. The link also tells Kelkoo the address of the page you were on and which of our sites it comes from, so that Kelkoo can check and pay the click. It carries nothing that identifies you.',
    'Some links in that box go through Kelkoo (Kelkoo Group, France) instead. Kelkoo and the store may set their own cookies to record the click. Their privacy policies apply on their websites.',
    'Kelkoo privacy policy',
    'For the offers that come through Kelkoo, Kelkoo and the store may do the same.'
  ];
  const texts = new Set();
  for (const p of ['/about/', '/how-we-make-money/', '/privacy/', '/cookies/']) for (const k of translatableTexts(String(infoPage(tgw, p)))) texts.add(k);
  for (const k of NEW) { assert.ok(texts.has(k), k); keys.add(k); }
  assert.match(String(infoPage(tgw, '/privacy/')), /<a href="https:\/\/www\.kelkoo\.co\.uk\/company-pages\/privacy-policy\/">Kelkoo privacy policy<\/a>/);
  assert.match(read('src/pages/info.js'), /const UPDATED = '(5 December 2026';\nconst UPDATED_ISO = '2026-12-05|11 December 2026';\nconst UPDATED_ISO = '2026-12-11|19 December 2026';\nconst UPDATED_ISO = '2026-12-19|17 December 2026';\nconst UPDATED_ISO = '2026-12-17)';/, 'the legal pages carry the day Kelkoo goes live (or a later change: the weekly email form, live 11 Dec 2026)');
  let files = 0;
  for (const s of SITES.filter(x => x !== 'group' && x !== 'ogw')) {
    assert.match(config[s].assetVersion, new RegExp(`^(2026-12-05-${s}-kelkoo|2026-12-11-${s}-allupd|2026-12-12-${s}-disc|2026-12-17-${s}-appstore|2026-12-18-${s}-sites|2026-12-19-${s}-app|2026-12-22-${s}-kits|2026-12-23-${s}-outy|2026-12-24-${s}-thu)-\\d+$`), `${s}: browsers load the new dictionaries (L31; -allupd- 11 Dec 2026: words + price history)`);
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const d = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      for (const k of keys) {
        assert.ok(typeof d[k] === 'string' && d[k].trim() && d[k] !== k, `${s}/${f}: ${k}`);
        assert.equal((d[k].match(/\{\d\}/g) || []).sort().join(), (k.match(/\{\d\}/g) || []).sort().join(), `${s}/${f}: placeholders of ${k}`);
        for (const name of ['Kelkoo', 'Yadore']) if (k.includes(name)) assert.ok(d[k].includes(name), `${s}/${f}: the name ${name} stays`);
        if (k.includes('"Sponsored"')) assert.ok(d[k].includes(d.Sponsored), `${s}/${f}: "${d.Sponsored}" in ${k}`);
      }
      files++;
    }
  }
  assert.equal(files, 143);
});
