// The search of Mega Stores (Idea 19 of 28 Nov 2026; the owner, 4 Dec 2026: "we have not put the search in Mega Stores
// yet", lessons L278): a form on every page, without a script; /search/ finds the stores and gift ideas of the visitor's
// country and language, never a price or a product list, noindex; under them the search of Gear World Hub (all 13 sites).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import liveSite from '../../sites/ogw/site.config.js';
import { createGuidesWorker, searchQuery, searchWords, SEARCH_MAX, shownStores } from '../../src/marketplace-guides.js';

const site = { ...liveSite, hiddenNetworks: [] };
const LIVE = 'https://megastoresgearworld.com';
const ON = { AMAZON_LINKS: 'on' };
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const worker = () => createGuidesWorker(site, { fetch: async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } }), cache: null, now: () => Date.parse('2026-12-05T10:00:00Z') });
async function get(path, { country = 'GB', env = ON } = {}) {
  const req = new Request(LIVE + path, { headers: { 'User-Agent': BROWSER } });
  Object.defineProperty(req, 'cf', { value: { country } });
  const res = await worker().fetch(req, env);
  return { res, text: await res.text() };
}
const main = t => t.slice(t.indexOf('<main'), t.indexOf('</main>'));
const visible = t => t.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
const storesOf = t => [...main(t).matchAll(/<li class="card"><h3><a href="([^"]+)" translate="no">([^<]+)<\/a>/g)].map(m => ({ href: m[1], name: m[2] }));

test('L278: every page has the search form: GET, no script, one word box of at most 60 characters', async () => {
  for (const p of ['/', '/guides/for-her/', '/privacy/', '/stores/tooled-up/', '/nope/']) {
    const { text } = await get(p);
    const form = (text.match(/<form class="site-search"[\s\S]*?<\/form>/) || [''])[0];
    assert.ok(form, `${p}: the form`);
    assert.match(form, /action="\/search\/" method="get" role="search"/, p);
    assert.match(form, new RegExp(`<input id="site-q" name="q" type="search" maxlength="${SEARCH_MAX}"`), p);
    assert.ok(!/<script/i.test(text), `${p}: still no script on this site`);
  }
  // The Greek edition searches in its own country; a chosen language goes with the form.
  const gr = await get('/gr/', { country: 'GR' });
  assert.match(gr.text, /<form class="site-search" action="\/gr\/search\/"/);
  const el = await get('/?lang=el-GR');
  assert.match(el.text, /<input type="hidden" name="lang" value="el-GR">/);
});

test('L278: the results: the stores and gift ideas of the visitor\'s country, links to their pages, the Hub search, noindex and private', async () => {
  const { res, text } = await get('/search/?q=tools');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Cache-Control') || '', /private/);
  assert.match(text, /<meta name="robots" content="noindex, follow">/);
  assert.match(text, /<h1>Results for “<span translate="no">tools<\/span>”<\/h1>/);
  const stores = storesOf(text);
  assert.ok(stores.some(s => s.name === 'Tooled Up' && s.href === '/stores/tooled-up/'), JSON.stringify(stores));
  assert.ok(stores.some(s => s.name === 'My Tool Shed'), JSON.stringify(stores));
  for (const s of stores) assert.ok(shownStores(site, 'on', 'GB').some(x => x.name === s.name), `${s.name}: a store of the UK page`);
  assert.match(text, /<a class="btn btn-gw" href="https:\/\/gearworldhub\.com\/\?q=tools"><span>Search all 13 Gear World sites on <span translate="no">Gear World Hub<\/span><\/span><\/a>/);
  // No price, no product list, no /out/ or /go/ link of our own, no word of L107.
  const m = main(text);
  assert.ok(!/[£€$]\s?\d/.test(visible(m)), 'no price');
  assert.ok(!/href="[^"]*\/(out|go)\//.test(m), 'no /out/ or /go/');
  assert.ok(!/\bshop\b|\bsale\b|\bdeals?\b|lowest price|\bofficial\b|\bpartner/i.test(visible(m)), 'no L107 word');
  // A word of a gift idea: the idea with its buttons and its guide.
  const gift = await get('/search/?q=trimmer');
  assert.match(main(gift.text), /<li class="idea">[\s\S]*Beard trimmer[\s\S]*class="from-guide"><a href="\/guides\/[a-z0-9-]+\/">/);
});

test('L278: accents and case do not count; the Greek visitor finds the Greek words of the ideas; nothing found says so', async () => {
  assert.deepEqual(searchWords('  Άρωμα  ΓΙΑ εκείνη '), ['αρωμα', 'για', 'εκεινη']);
  const gr = await get(`/search/?q=${encodeURIComponent('ΆΡΩΜΑ')}&lang=el-GR`, { country: 'GR' });
  assert.ok((main(gr.text).match(/<li class="idea">/g) || []).length >= 1, 'Greek words of the ideas');
  const none = await get('/search/?q=zzqqxx');
  assert.match(none.text, /<p class="search-none">Nothing in the stores or gift guides matches “<span translate="no">zzqqxx<\/span>”\.<\/p>/);
  assert.match(none.text, /gearworldhub\.com\/\?q=zzqqxx/, 'still the Hub, which searches the 13 sites');
  const empty = await get('/search/');
  assert.match(empty.text, /<h1>Search the stores and gift guides<\/h1>/);
  assert.ok(!/gearworldhub\.com\/\?q=/.test(empty.text), 'no Hub button without a word');
});

test('L278: the word typed is cleaned, cut to 60 characters and never makes markup; /search goes to /search/', async () => {
  assert.equal(searchQuery('  <b>drill</b>\u0000  '), 'b drill /b');
  assert.equal(searchQuery('x'.repeat(200)).length, SEARCH_MAX);
  const { text } = await get(`/search/?q=${encodeURIComponent('"><img src=x onerror=alert(1)>')}`);
  assert.ok(!/<img src=x/.test(text) && !/onerror=alert\(1\)>/.test(text), 'escaped');
  const r = await get('/search?q=drill');
  assert.equal(r.res.status, 301);
  assert.equal(r.res.headers.get('Location'), `${LIVE}/search/?q=drill`);
  const ed = await get('/gr/search?q=laptop', { country: 'GR' });
  assert.equal(ed.res.headers.get('Location'), `${LIVE}/gr/search/?q=laptop`);
});

test('L278: a country no store is listed for gets no store in the results; the search page is not in the sitemap', async () => {
  const jp = await get('/search/?q=tools', { country: 'JP' });
  assert.deepEqual(storesOf(jp.text).filter(s => !/amazon/i.test(s.href)), [], 'no UK store for Japan');
  const sm = await get('/sitemap.xml');
  assert.ok(!sm.text.includes('/search/'));
  // The style of the form is in the CSS of this asset version.
  assert.match(readFileSync('sites/ogw/public/assets/ogw.css', 'utf8'), /\.site-search \{/);
});

test('L278: the Hub runs a search sent to /?q= once, as if typed (hub-v2.js, a new script version)', () => {
  const js = readFileSync('sites/gwh/public/hub-v2.js', 'utf8');
  assert.match(js, /new URLSearchParams\(location\.search\)\.get\("q"\)/);
  assert.match(js, /if \(asked\.length >= 2\) \{ runSearch\(asked\); scrollToSearch\(\); \}/);
  assert.match(readFileSync('sites/gwh/public/index.html', 'utf8'), /<script src="\/hub-v2\.js\?v=(20261205-q1|20261207-look1|20261206-light1|20261209-pc1|20261211-ph1|20261213-eur1|20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)" defer><\/script>/);
});
