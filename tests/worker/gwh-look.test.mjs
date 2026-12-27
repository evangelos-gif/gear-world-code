// Gear World Hub: the new look of 7 Dec 2026 (owner, 4-5 Dec 2026: proposals 3 "home", 3b "search" and 4 "My list";
// lessons L282). The one product card (the product's own page on its Gear World site, never a retailer or /out/), "+ Save"
// to My list (this browser only), the page colours Dark / Light in Settings (theme.js before the styles), «Picked from
// N Gear Worlds» (/api/picks, the sites for the visitor's country) and the smaller Mega Stores bar. The browser checks
// (sizes, clicks, reload, /my-list/) are in tools/gwh-hub-page-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import hub, { hubCardLinks, pickProducts, hubPicks, HUB_PICKS, COUNTRY_LANGUAGE_PAGES, deliversHere } from '../../sites/gwh/worker.js';

const PUB = 'sites/gwh/public';
const read = rel => readFileSync(`${PUB}/${rel}`, 'utf8');
const HOME = read('index.html');
const LIST = read('my-list/index.html');
const L107 = /\bshop(ping)?\b|\bcart\b|buy now|\bsale\b|% off|lowest price|\bofficial\b|\bpartners?\b|save \d+%|was £|UK retailers|View at/i;
const HOSTS = ['constructiongearworld.com', 'mensgearworld.com', 'womensgearworld.com', 'kidsgearworld.com', 'homegearworld.com', 'gardengearworld.com', 'technologygearworld.com', 'cargearworld.com', 'travelgearworld.com', 'sportygearworld.com', 'bikergearworld.com', 'gaminggearworld.com', 'petsgearworld.com'];

// hub-look.js in a small fake browser.
function look({ store = {}, country = '', worlds = {} } = {}) {
  const data = new Map(Object.entries(store));
  const window = { addEventListener() {}, dispatchEvent() {} };
  const document = {
    readyState: 'loading', addEventListener() {},
    documentElement: { getAttribute: n => (n === 'data-country-lang' ? country : null), setAttribute() {}, removeAttribute() {} },
    querySelector: sel => { const m = sel.match(/data-world="([A-Z]{3})"/); return m && worlds[m[1]] ? { textContent: worlds[m[1]] } : null; },
    querySelectorAll: () => []
  };
  const localStorage = { getItem: k => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) };
  vm.runInNewContext(read('hub-look.js'), { window, document, localStorage, URL, Intl, Date, CustomEvent: class {}, console, setTimeout });
  return { api: window.GearWorldHubLook, card: window.GWH_card, data };
}

const product = (over = {}) => ({
  id: 374595, site: 'tgw', product_name: 'LIGE Smartwatch 700mAh', brand: 'LIGE', retailer: 'AliExpress UK', price: 41.03, currency: 'GBP',
  image_url: 'https://ae01.example-cdn.com/w.jpg', delivers_to: ['GB'], checked_at: '2026-12-05',
  product_url: 'https://technologygearworld.com/?search=smartwatch&highlight=374595',
  page_url: 'https://technologygearworld.com/product/lige-smartwatch-374595', ...over
});

test('L282: every text of hub-look.js in the 12 languages, translated, the same {placeholders}, no shop or "View at" words', () => {
  const { api } = look();
  assert.deepEqual([...api.locales], ['en-GB', 'el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'sq-AL', 'ro-RO', 'ru-RU', 'pl-PL']);
  for (const [key, list] of Object.entries(api.strings)) {
    assert.equal(list.length, 12, key);
    const holes = s => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
    for (const [i, t] of list.entries()) {
      assert.ok(typeof t === 'string' && t.trim().length > 0, `${key} ${api.locales[i]}`);
      assert.equal(holes(t), holes(list[0]), `${key} ${api.locales[i]}: placeholders`);
      if (i > 0 && !api.sameAsEnglish.includes(key)) assert.notEqual(t, list[0], `${key} ${api.locales[i]}: translated`);
    }
    assert.ok(!L107.test(list[0]), `${key}: ${list[0]}`);
  }
  assert.equal(api.strings.view[0], 'View product', 'the button opens the Gear World page, so it never says "View at <retailer>" (L101)');
  assert.equal(api.strings.save[0], '+ Save');
  assert.equal(api.strings.saved[0], '✓ Saved');
  assert.match(api.strings.listNote[0], /We may earn a commission/);
});

test('L282: a card links only to a page of the product\'s own Gear World site, never /out/, /go/ or a retailer', () => {
  const { api, card } = look({ worlds: { TGW: 'Technology' } });
  assert.equal(api.siteLink('https://technologygearworld.com/product/x-1', 'tgw'), 'https://technologygearworld.com/product/x-1');
  for (const bad of ['https://technologygearworld.com/out/374595', 'https://technologygearworld.com/go/joybuy-live', 'https://www.aliexpress.com/item/1.html', 'http://technologygearworld.com/product/x', 'https://cargearworld.com/product/x', 'javascript:alert(1)']) {
    assert.equal(api.siteLink(bad, 'tgw'), '', bad);
  }
  const html = card(product());
  assert.match(html, /<a class="gwh3-view" href="https:\/\/technologygearworld\.com\/product\/lige-smartwatch-374595">View product <span aria-hidden="true">→<\/span><\/a>/);
  assert.ok(!/\/(out|go)\/|aliexpress\.com|rel="sponsored"|target="_blank"/.test(html), 'no affiliate link: the Hub has none (L22, L222)');
  assert.match(html, /<span class="gwh3-checked">Price checked 5 Dec 2026<\/span>/);
  assert.match(html, /<span translate="no">AliExpress UK<\/span>/, 'the retailer is never translated');
  assert.match(html, /<span class="gwh3-badge"><span translate="no">TGW<\/span> · Technology<\/span>/);
  assert.match(html, /<button type="button" class="gwh3-save" data-gwh3-save="tgw:374595" aria-pressed="false">\+ Save<\/button>/);
  // Without page_url the card keeps the site's /?search=&highlight= (L22); without a date there is no "Price checked".
  const old = card(product({ page_url: '', checked_at: '' }));
  assert.match(old, /href="https:\/\/technologygearworld\.com\/\?search=smartwatch&amp;highlight=374595"/);
  assert.ok(!old.includes('Price checked'));
  // A product that points anywhere else gets no card at all.
  assert.equal(card(product({ page_url: 'https://www.aliexpress.com/item/1.html', product_url: 'https://technologygearworld.com/out/374595' })), '');
  assert.equal(card(product({ site: 'xyz' })), '');
  // Every text is escaped.
  assert.ok(!card(product({ product_name: '<img src=x onerror=alert(1)>' })).includes('<img src=x'));
});

test('L282: My list keeps at most 100 clean products in this browser; anything odd in the storage is dropped', () => {
  const good = { site: 'tgw', id: '374595', url: 'https://technologygearworld.com/product/x-374595', name: 'Watch', price: 41.03, currency: 'GBP', saved: '2026-12-07' };
  const { api } = look({ store: { 'gwh-my-list': JSON.stringify([good, { ...good, id: '1', url: 'https://technologygearworld.com/out/1' }, { ...good, site: 'evil' }, 'x', null]) } });
  const list = api.readList();
  assert.equal(list.length, 1);
  assert.equal(list[0].url, good.url);
  assert.equal(api.listKey, 'gwh-my-list');
  assert.equal(api.themeKey, 'gwh-theme');
  assert.equal(api.maxItems, 100);
  const many = Array.from({ length: 130 }, (_, i) => ({ ...good, id: String(i + 1) }));
  const big = look({ store: { 'gwh-my-list': JSON.stringify(many) } });
  assert.equal(big.api.readList().length, 100);
  const item = api.itemFrom(product());
  assert.deepEqual([item.site, item.id, item.url, item.retailer, item.checked], ['tgw', '374595', 'https://technologygearworld.com/product/lige-smartwatch-374595', 'AliExpress UK', '2026-12-05']);
  const js = read('hub-look.js');
  assert.ok(!/document\.cookie/.test(js), 'never a cookie');
  assert.ok(!/fetch\((?!"\/api\/picks")/.test(js), 'the list is never sent anywhere: the only request is /api/picks');
});

test('L282: the language follows the Hub: the visitor\'s choice, else the language of their country', () => {
  const greek = look({ store: { 'gwh-language': 'el-GR', 'gwh-language-chosen': '1' } });
  assert.match(greek.card(product()), />Δείτε το προϊόν </);
  const byCountry = look({ country: 'de-DE' });
  assert.match(byCountry.card(product()), /\+ Merken/);
  const plain = look();
  assert.match(plain.card(product()), /\+ Save/);
});

test('L282: theme.js in <head> before the styles, light for everyone (owner 6/12), dark only when chosen, never a cookie', () => {
  const head = HOME.slice(0, HOME.indexOf('</head>'));
  assert.ok(head.indexOf('<script src="/theme.js?v=20261206-light1"></script>') > 0);
  // L293 (10/12/2026): hub-look.js changed again (the title of My list on gearworld.gr).
  assert.ok(HOME.includes('/hub-look.js?v=20261228-push1') && LIST.includes('/hub-look.js?v=20261228-push1'), 'new ?v= for the changed hub-look.js (L31)');
  assert.ok(head.indexOf('/theme.js?v=') < head.indexOf('/hub-v2.css?v='), 'before the styles: a light page never flashes dark');
  assert.ok(head.indexOf('/hub-v2.css?v=20261217-app2') < head.indexOf('/hub-look.css?v=20261228-push1'), 'hub-look.css after hub-v2.css');
  const run = (stored) => {
    const attrs = {};
    const meta = { content: '#08111f', setAttribute(k, v) { this[k] = v; } };
    const document = { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } }, querySelector: () => meta };
    const localStorage = { getItem: () => stored };
    vm.runInNewContext(read('theme.js'), { document, localStorage });
    return { attrs, meta: meta.content };
  };
  assert.deepEqual(run('light'), { attrs: { 'data-theme': 'light' }, meta: '#f4f6fa' });
  assert.deepEqual(run(null), { attrs: { 'data-theme': 'light' }, meta: '#f4f6fa' }, 'nothing chosen: light (white) first');
  assert.deepEqual(run(''), { attrs: { 'data-theme': 'light' }, meta: '#f4f6fa' });
  assert.deepEqual(run('dark'), { attrs: {}, meta: '#08111f' }, 'dark only for a visitor who chose it');
  assert.ok(!/cookie/.test(read('theme.js').replace(/\/\*[\s\S]*?\*\//, '')));
});

test('L282: the header has My list and Settings (Dark / Light); the menu and the language keep their ids', () => {
  const header = HOME.slice(HOME.indexOf('<header class="site-header">'), HOME.indexOf('</header>'));
  assert.match(header, /<a class="gwh3-mylist" href="\/my-list\/" data-gwh3-list-link>/);
  assert.match(header, /<button type="button" class="gwh3-settings-btn" id="gwh3SettingsBtn" aria-expanded="false" aria-controls="gwh3SettingsPanel"/);
  assert.match(header, /<div class="gwh3-settings-panel" id="gwh3SettingsPanel" hidden>/);
  assert.match(header, /role="radio" aria-checked="false" data-gwh3-theme="dark">[\s\S]*?<span data-gwh3="dark">Dark<\/span>/);
  assert.match(header, /role="radio" aria-checked="true" data-gwh3-theme="light">[\s\S]*?<span data-gwh3="light">Light<\/span>/);
  assert.ok(header.indexOf('<nav class="main-nav"') > header.indexOf('<div class="gwh3-navrow">') && header.indexOf('id="gwhLanguage"') > header.indexOf('<div class="gwh3-navrow">'));
  assert.match(header, /<a href="#deals" data-gwh2="navDeals" hidden>Codes &amp; campaigns<\/a>/, 'L107: shown only while a retailer code runs, and named for what it is');
  assert.ok(!/style=|\son[a-z]+="/i.test(header), 'CSP: no inline style or handler');
});

test('L282, L107: the title and the deals section say what is there; «Picked from N Gear Worlds» waits hidden for /api/picks', () => {
  assert.match(HOME, /<title>Gear World Hub – Compare Prices Across All Our Sites<\/title>/);
  assert.ok(!/Gifts &amp; Deals|This week's deals/.test(HOME));
  assert.match(HOME, /<h2 data-gwh2="dealsTitle">Retailer codes and campaigns<\/h2>/);
  // Owner, 6/12/2026 (idea A): the picks stand next to the search, in place of the seasonal card, and only there.
  const picks = HOME.slice(HOME.indexOf('<aside class="gwh3-picks gwh3-hero-picks"'), HOME.indexOf('</aside>', HOME.indexOf('<aside class="gwh3-picks gwh3-hero-picks"')));
  assert.match(picks, /id="gwh3Picks" aria-labelledby="gwh3PicksTitle" hidden>/);
  assert.ok(picks.includes('id="gwh3PickTabs"') && picks.includes('id="gwh3PickGrid"') && picks.includes('id="gwh3PickPager" hidden'));
  assert.ok(HOME.indexOf('id="gwh3Picks"') > HOME.indexOf('id="hubSearch"') && HOME.indexOf('id="gwh2Campaigns"') > HOME.indexOf('id="hubSearch"'), 'beside the search (under it on the phone), the season card in the left column (7/12/2026)');
  assert.equal(HOME.split('id="gwh3Picks"').length, 2, 'once, not a second time further down');
  assert.ok(!HOME.includes('<section class="gwh2-section gwh3-picks"'), 'the old section further down is gone');
  const lookJs = read('hub-look.js');
  assert.match(lookJs, /const PICKS_PER_PAGE = 4;/);
  assert.ok(!/setInterval|setTimeout\([^)]*picks\.page/.test(lookJs), 'the products turn only with the arrows (L35)');
  assert.ok(HOME.indexOf('/hub-look.js?v=20261228-push1') < HOME.indexOf('/hub-v2.js?v=20261218-sites1'), 'the card is ready before the gift finder and ?q= run');
  assert.ok(!/href="[^"]*\/(go|out)\//.test(HOME), 'no /go/ or /out/ link');
  const js = read('hub-v2.js');
  const nav = JSON.parse(js.match(/\n\s+navDeals: (\[[^\n]+\]),/)[1]);
  const title = JSON.parse(js.match(/\n\s+dealsTitle: (\[[^\n]+\]),/)[1]);
  assert.equal(nav[0], 'Codes & campaigns');
  assert.equal(title[0], 'Retailer codes and campaigns');
  for (const t of [...nav, ...title]) assert.ok(!/\bdeals?\b|προσφορ|Angebote|Offres|Offerte|Ofertas|Aanbieding|Скидк|Okazj/i.test(t), t);
  // The description of the home page (12 languages) promises price comparison, not deals or offers that come and go;
  // gift ideas are one topic at most, never the identity (owner, 13/12/2026, L312).
  assert.match(HOME, /<meta name="description" content="Search and compare prices across all our sites: [^"]*">/);
  assert.ok(!/Find gift ideas for everyone/.test(HOME));
  const metaDesc = vm.runInNewContext(`[${read('translations.js').match(/metaDesc: \[([\s\S]*?)\n    \]/)[1]}]`);
  for (const d of metaDesc) assert.ok(!/\bdeals?\b|προσφορ|Angebote|promos|offerte|ofertas|aanbieding|oferta\b|предложени|okazj/i.test(d), d);
});

test('L282: /my-list/ is not for Google, opens in the chosen colours and language, and is an allowed file', () => {
  assert.match(LIST, /<meta name="robots" content="noindex, follow">/);
  assert.match(LIST, /<link rel="canonical" href="https:\/\/gearworldhub\.com\/my-list\/">/);
  assert.ok(LIST.indexOf('/theme.js?v=20261206-light1') < LIST.indexOf('/hub-v2.css?v=20261207-look1'));
  assert.match(LIST, /<body class="gwh2 gwh3-list-body">/);
  assert.match(LIST, /<script src="\/hub-look\.js\?v=20261228-push1" defer><\/script>/);
  assert.match(LIST, /We don't sell products: we link to retailers and may earn a commission\./, 'the footer line (L101)');
  assert.match(LIST, /<a href="\/affiliate-disclosure\/" data-gwh3="howItWorks">How this works<\/a>/);
  assert.ok(!/style=|\son[a-z]+="|\/(out|go)\//.test(LIST));
  assert.ok(COUNTRY_LANGUAGE_PAGES.includes('/my-list/'), 'the language of the visitor\'s country (L175)');
  const allow = read('../public-allowlist.txt').split(/\r?\n/).map(s => s.trim());
  for (const f of ['theme.js', 'hub-look.js', 'hub-look.css', 'my-list/index.html']) assert.ok(allow.includes(f), `allowlist: ${f} (L04)`);
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  for (const f of ['theme.js', 'hub-look.js', 'hub-look.css', 'my-list/index.html']) assert.ok(tool.includes(`'public/${f}'`), `the Hub tool describes public/${f}`);
});

test('L282: the cookies page names gwh-theme and gwh-my-list (11 languages), with the names the scripts use', () => {
  const c = read('cookies/index.html');
  assert.match(c, /<p class="lg-updated">Last updated: 17 December 2026<\/p>/); // L332: the cookies page changed again
  for (const name of ['gwh-theme', 'gwh-my-list']) assert.ok(c.includes(`<tr><td data-label="Name"><span><code>${name}</code></span></td><td data-label="Type"><span>Browser storage, necessary</span></td>`), name);
  const theme = 'Remembers whether you chose the dark or the light page colours in Settings';
  const list = 'Keeps the products you saved to “My list” (name, price, retailer, picture and the link to the Gear World page). It stays in your browser and is never sent to us';
  assert.ok(c.includes(theme) && c.includes(list));
  for (const f of readdirSync(`${PUB}/legal/i18n`)) {
    const d = JSON.parse(read(`legal/i18n/${f}`));
    assert.ok(d[theme] && d[theme] !== theme, `${f}: page colours`);
    assert.ok(d[list] && /Gear.World/.test(d[list]), `${f}: My list`);
    assert.ok(d['Last updated: 17 December 2026'] && d['Last updated: 17 December 2026'].includes('2026'), f);
  }
  assert.match(read('legal/legal.js'), /var VERSION = "(20261207-look1|20261217-app2|20261217-app3|20261218-sites1|20261226-push1|20261228-push2)";/);
  assert.ok(read('theme.js').includes('localStorage.getItem("gwh-theme")'));
  assert.ok(read('hub-look.js').includes('const LIST_KEY = "gwh-my-list";'));
});

test('L282: hub-look.css: no red or green, nothing that moves, buttons at least 44 px, light colours readable', () => {
  const css = read('hub-look.css');
  for (const c of css.match(/#[0-9a-f]{6}\b/gi) || []) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    assert.ok(!(r > 150 && g < 90 && b < 90), `${c} is not red`);
    assert.ok(!(g > 150 && r < 110 && b < 110), `${c} is not green`);
  }
  assert.ok(!/@keyframes|animation|transition/.test(css), 'nothing moves');
  for (const sel of ['.gwh3-mylist', '.gwh3-view', '.gwh3-save,.gwh3-remove']) assert.match(css, new RegExp(`\\n${sel.replace(/[.]/g, '\\.')}\\{[^}]*min-height:44px;`), sel);
  assert.match(css, /\.gwh3-settings-btn\{[^}]*width:44px;height:44px;/);
  assert.match(css, /html\[data-theme="light"\]\{[\s\S]*?--bg:#f4f6fa;[\s\S]*?--text:#0b1626;/);
  assert.match(css, /\.gwh2 \.hub-search-results\{position:static;/, 'the results sit in the page (proposal 3b)');
  assert.ok(!/sponsored/i.test(css));
});

test('L282: the Worker passes the product page and the check date of the site, and nothing else', () => {
  const base = 'https://technologygearworld.com';
  assert.deepEqual(hubCardLinks(base, { product_url: `${base}/product/x-1`, checked_at: '2026-12-05T08:00:00Z' }), { page_url: `${base}/product/x-1?via=hub`, checked_at: '2026-12-05' }); // L375
  assert.deepEqual(hubCardLinks(base, { product_url: `${base}/out/1`, checked_at: 'yesterday' }), { page_url: '', checked_at: '' });
  assert.deepEqual(hubCardLinks(base, { product_url: 'https://www.aliexpress.com/item/1.html' }), { page_url: '', checked_at: '' });
  assert.deepEqual(hubCardLinks(base, { product_url: 'https://cargearworld.com/product/x-1' }), { page_url: '', checked_at: '' });
  assert.deepEqual(hubCardLinks(base, { product_url: `${base}/`, affiliate_url: `${base}/out/1` }), { page_url: '', checked_at: '' }, 'the home page is not a product page; affiliate_url is never passed on');
});

function registryEnv() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE sites (id INTEGER PRIMARY KEY, site_key TEXT, site_name TEXT, domain TEXT, priority INTEGER, is_active INTEGER)');
  sql.prepare('INSERT INTO sites (site_key, site_name, domain, priority, is_active) VALUES (?, ?, ?, ?, 1)').run('TGW', 'Technology Gear World', 'technologygearworld.com', 10);
  const wrap = (text, args = []) => ({ bind: (...a) => wrap(text, a), first: async () => sql.prepare(text).get(...args) ?? null, all: async () => ({ results: sql.prepare(text).all(...args) }), run: async () => ({ success: true }) });
  return { gear_world_registry: { prepare: text => wrap(text) } };
}

test('L282: /api/search answers with page_url and checked_at from the site, never its affiliate_url', async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    if (u.pathname !== '/api/products') return new Response('{}', { status: 404 });
    return Response.json({ ok: true, products: [{ id: 374595, product_name: 'LIGE Smartwatch', brand: 'LIGE', retailer: 'AliExpress UK', price: 41.03, currency: 'GBP', stock_status: 'in_stock', image_url: 'https://x.example/w.jpg', delivers_to: ['GB'], product_url: 'https://technologygearworld.com/product/lige-smartwatch-374595', affiliate_url: 'https://technologygearworld.com/out/374595', checked_at: '2026-12-05' }] });
  };
  try {
    const r = await hub.fetch(new Request('https://gearworldhub.com/api/search?q=smartwatch&exact=1'), registryEnv(), {});
    const d = await r.json();
    assert.equal(d.results.length, 1);
    assert.equal(d.results[0].page_url, 'https://technologygearworld.com/product/lige-smartwatch-374595?via=hub'); // L375
    assert.equal(d.results[0].checked_at, '2026-12-05');
    assert.match(d.results[0].product_url, /^https:\/\/technologygearworld\.com\/\?search=smartwatch&highlight=374595&via=hub$/, 'L22 stays (L375: with the Hub mark)');
    assert.ok(!JSON.stringify(d).includes('/out/'), 'no affiliate link in the answer');
  } finally {
    globalThis.fetch = saved;
  }
});

test('L282: «Picked from 8 Gear Worlds»: 8 different Gear Worlds, English words, a price range, the visitor\'s country', async () => {
  assert.equal(HUB_PICKS.length, 8);
  assert.equal(new Set(HUB_PICKS.map(p => p.site)).size, 8, 'one search per Gear World');
  for (const p of HUB_PICKS) {
    assert.ok(HOSTS.includes(p.domain), p.domain);
    assert.match(p.q, /^[a-z ]{3,30}$/, `${p.site}: English search words`);
    assert.ok(p.max > 0 && p.max <= 200, `${p.site}: a price range`);
    assert.ok(!L107.test(p.q));
  }
  const asked = [];
  const fetcher = async (url, init) => {
    const u = new URL(url);
    asked.push(u);
    assert.equal(init.headers['User-Agent'].startsWith('GearWorldHub/'), true, 'the Hub says who it is');
    if (u.hostname === 'cargearworld.com') return new Response('busy', { status: 503 });
    const id = n => 1000 + n;
    return Response.json({ products: [
      { id: id(1), product_name: 'No picture here', price: 10, image_url: '', stock_status: 'in_stock' },
      { id: id(2), product_name: 'Only at the retailer', price: 10, image_url: 'https://i.example/a.jpg', stock_status: 'check_retailer' },
      { id: id(3), product_name: `${u.hostname} first pick`, retailer: 'Joybuy', price: 19.99, currency: 'GBP', image_url: 'https://i.example/b.jpg', stock_status: 'in_stock', delivers_to: ['GB'], product_url: `https://${u.hostname}/product/first-${id(3)}`, affiliate_url: `https://${u.hostname}/out/${id(3)}` },
      { id: id(4), product_name: `${u.hostname} first pick`, price: 19.99, image_url: 'https://i.example/b.jpg', stock_status: 'in_stock' },
      { id: id(5), product_name: `${u.hostname} second pick`, price: 25, image_url: 'https://i.example/c.jpg', stock_status: 'in_stock' },
      { id: id(6), product_name: `${u.hostname} third pick`, price: 25, image_url: 'https://i.example/d.jpg', stock_status: 'in_stock' }
    ] });
  };
  const request = new Request('https://gearworldhub.com/api/picks');
  Object.defineProperty(request, 'cf', { value: { country: 'IE' } });
  const r = await hubPicks(request, null, fetcher);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Cache-Control'), /^private/);
  const d = await r.json();
  assert.equal(asked.length, 8);
  for (const u of asked) {
    assert.equal(u.pathname, '/api/products');
    assert.equal(u.searchParams.get('deliver_to'), 'IE', 'the visitor\'s country (L107)');
    assert.equal(u.searchParams.get('translate'), '0', 'no model call at the sites (L106)');
    assert.equal(u.searchParams.get('badges'), '1');
    assert.ok(Number(u.searchParams.get('max')) > 0);
  }
  assert.equal(d.results.length, 14, '7 sites answered, 2 products each; the busy one is left out');
  assert.ok(!d.results.some(p => p.site === 'agw'));
  const first = d.results[0];
  assert.equal(first.product_name, 'technologygearworld.com first pick');
  assert.equal(first.page_url, 'https://technologygearworld.com/product/first-1003?via=hub'); // L375
  assert.equal(d.results[1].product_name, 'technologygearworld.com second pick', 'no picture, "check at the retailer" and the same name twice are skipped');
  assert.ok(!JSON.stringify(d).includes('/out/'), 'no affiliate link');
  const none = await hubPicks(new Request('https://gearworldhub.com/api/picks'), null, async () => new Response('down', { status: 500 }));
  assert.equal(none.status, 503);
  assert.equal(none.headers.get('Cache-Control'), 'no-store');
  assert.equal(pickProducts(HUB_PICKS[0], [{ id: 'x', product_name: 'Bad id here', price: 5, image_url: 'https://i.example/a.jpg', stock_status: 'in_stock' }]).length, 0);
  // ?country= (the app's delivery country, 6/12/2026): it wins over the visitor's country; a bad one is refused.
  asked.length = 0;
  const chosen = new Request('https://gearworldhub.com/api/picks?country=gr');
  Object.defineProperty(chosen, 'cf', { value: { country: 'IE' } });
  const rc = await hubPicks(chosen, null, fetcher);
  assert.equal(rc.status, 200);
  assert.equal((await rc.json()).country_code, 'GR');
  assert.ok(asked.length > 0 && asked.every(u => u.searchParams.get('deliver_to') === 'GR'), 'the sites are asked for Greece');
  assert.ok(asked.every(u => u.searchParams.get('limit') === '24'), 'outside the UK a longer list (country first, 7/12/2026)');
  asked.length = 0;
  const bad = await hubPicks(new Request('https://gearworldhub.com/api/picks?country=GRC'), null, fetcher);
  assert.equal(bad.status, 400);
  assert.equal(bad.headers.get('Cache-Control'), 'no-store');
  assert.equal(asked.length, 0, 'nothing asked for a bad country');
});

test('L282: the Worker routes /api/picks (GET only) and the camera, the search and the gift finder use the new card', () => {
  const worker = readFileSync('sites/gwh/worker.js', 'utf8');
  assert.match(worker, /if \(url\.pathname === "\/api\/picks" && \(request\.method === "GET" \|\| request\.method === "HEAD"\)\) \{\s*return addPreviewHeaders\(await hubPicks\(request, ctx\), env\);/);
  assert.ok(read('app.js').includes('if (typeof window.GWH_card === "function") return window.GWH_card(product);'));
  assert.ok(read('hub-v2.js').includes('if (typeof window.GWH_card === "function") return window.GWH_card(p);'));
  assert.ok(read('gear-world-camera.js').includes('if (typeof window.GWH_card === "function") { const card = window.GWH_card(product); if (card) return card; }'));
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\n\| L282 \|/);
});

test('Hub picks: the products that deliver to the visitor\'s country come first (owner, 7 Dec 2026)', () => {
  assert.equal(deliversHere(['GB'], 'GB'), true);
  assert.equal(deliversHere([], ''), true);
  assert.equal(deliversHere(['GB'], 'GR'), false);
  assert.equal(deliversHere(['GR', 'CY'], 'GR'), true);
  assert.equal(deliversHere(['EU'], 'GR'), true);
  assert.equal(deliversHere(['EU'], 'NO'), false);
  assert.equal(deliversHere(['WORLD'], 'US'), true);
  assert.equal(deliversHere([], 'GR'), false);
  const mk = (id, name, to) => ({ id, product_name: name, price: 10 + id, image_url: `https://i.example/${id}.jpg`, stock_status: 'in_stock', retailer: 'R' + id, delivers_to: to });
  const list = [mk(1, 'Only UK one here', ['GB']), mk(2, 'Greece too here', ['GB', 'GR']), mk(3, 'Europe wide here', ['EU']), mk(4, 'Only UK two here', ['GB'])];
  const gr = pickProducts(HUB_PICKS[0], list, 2, 'GR');
  assert.deepEqual(gr.map(p => p.id), [2, 3]);
  assert.ok(gr.every(p => p.delivers_here === true));
  const uk = pickProducts(HUB_PICKS[0], list, 2, 'GB');
  assert.deepEqual(uk.map(p => p.id), [1, 2], 'the UK keeps the site\'s own order');
  const none = pickProducts(HUB_PICKS[0], [mk(1, 'Only UK one here', ['GB']), mk(4, 'Only UK two here', ['GB'])], 2, 'GR');
  assert.deepEqual(none.map(p => [p.id, p.delivers_here]), [[1, false], [4, false]], 'nothing delivers there: the UK ones, marked');
  assert.deepEqual(pickProducts(HUB_PICKS[0], list).map(p => p.id), [1, 2], 'no country: as before');
});

test('Hub page: «All» puts the products that deliver here first, one of each Gear World in turn; phone Option B', () => {
  const js = readFileSync(new URL('../../sites/gwh/public/hub-look.js', import.meta.url), 'utf8');
  assert.match(js, /inTurn\(bySite\.map\(l => l\.filter\(p => p\.delivers_here === true\)\)\)/);
  const css = readFileSync(new URL('../../sites/gwh/public/hub-look.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width:979px\)\{\s*\.gwh2-top-grid \.hero-copy\{display:contents;\}/);
  assert.match(css, /\.gwh2-top-grid \.gwh3-hero-picks\{order:1;/);
});
