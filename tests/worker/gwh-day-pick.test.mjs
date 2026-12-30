// Lessons L367 (owner 23 Dec 2026, chat 1's block 14:20, idea 6): the card of the day on the home page of gearworldhub.com
// and gearworld.gr. One Gear World site a day, in turn, chooses the product for the visitor's country (its /api/day-pick);
// the card links only to the product page through the Hub's own /pick/<site>-<id>/, never to /out/ or /go/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  dayPickFor, dayCardHtml, dayHomeHtml, dayInsertAt, dayPickRedirect, goodDayProduct, londonDay,
  DAY_SITES, DAY_TRIES, DAY_COUNTRIES, DAY_CSS, DAY_STYLE, DAY_SITE_NAMES, DAY_CACHE_VERSION
} from '../../sites/gwh/day-pick.js';
import { GR_PAGE_SITES } from '../../sites/gwh/gr-pages.js';
import { withoutBlogHome } from '../../sites/gwh/blog.js';
import { withDayPick } from '../../sites/gwh/worker.js';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const TODAY = '2026-12-24';
const prod = (code, id, o = {}) => ({
  id, product_name: `Product ${id}`, brand: 'Alder', retailer: 'Sample Tech Store', price: 40, was_price: 60, currency: 'GBP',
  stock_status: 'in_stock', image_url: `https://img.example/${id}.jpg`, product_url: `https://${GR_PAGE_SITES[code]}/product/product-${id}/`,
  affiliate_url: `https://${GR_PAGE_SITES[code]}/out/${id}`, checked_at: TODAY, delivers_to: ['GB'], ...o
});
const SALES = /\bdeals?\b|\bbest\b|lowest|προσφορ|καλύτερ|χαμηλότερ|\bsale\b|\bsave\b|% off|\bwas\b|ήταν|έκπτωσ/i;
function memCache() {
  const m = new Map();
  return { m, match: async k => (m.has(k.url) ? new Response(m.get(k.url)) : undefined), put: async (k, r) => { m.set(k.url, await r.text()); } };
}
function fakeSites(answers) {
  const asked = [];
  const fetcher = async url => {
    const u = new URL(url);
    asked.push(`${u.hostname}${u.pathname}?${u.searchParams.toString()}`);
    const code = Object.keys(GR_PAGE_SITES).find(c => GR_PAGE_SITES[c] === u.hostname);
    const a = answers[code];
    if (a === undefined) return new Response('{"ok":true,"pick":null}', { headers: { 'Content-Type': 'application/json' } });
    if (a === 404) return new Response('not found', { status: 404 });
    return new Response(JSON.stringify({ ok: true, pick: a }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { asked, fetcher };
}

test('L367: a product the card may show: on its own site (never /out/ or /go/), in stock, a photo, checked today or yesterday, and a pick below its RRP', () => {
  assert.equal(londonDay(NOW), TODAY);
  assert.ok(goodDayProduct('tgw', 'pick', prod('tgw', 5), NOW));
  assert.ok(goodDayProduct('tgw', 'pick', prod('tgw', 5, { checked_at: '2026-12-23' }), NOW), 'yesterday');
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { checked_at: '2026-12-22' }), NOW), 'two days ago');
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { was_price: null }), NOW), 'a pick needs its RRP');
  assert.ok(goodDayProduct('tgw', 'idea', prod('tgw', 5, { was_price: null }), NOW), 'an idea does not');
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { stock_status: 'check_retailer' }), NOW));
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { image_url: 'data:image/svg+xml;base64,AA' }), NOW));
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { product_url: 'https://technologygearworld.com/out/5' }), NOW), 'never /out/');
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 5, { product_url: 'https://evil.example/product/x/' }), NOW), 'only the site itself');
  assert.ok(!goodDayProduct('tgw', 'pick', prod('agw', 5), NOW), 'the site that was asked');
  assert.ok(!goodDayProduct('xyz', 'pick', prod('tgw', 5), NOW));
  assert.ok(!goodDayProduct('tgw', 'pick', prod('tgw', 'x'), NOW));
});

test('L367: one site a day in turn; the next ones (at most 4) when it has no pick; an idea only when none has a pick; one copy per country and day', async () => {
  assert.equal(DAY_SITES.length, 13);
  assert.deepEqual([...DAY_SITES].sort(), Object.keys(GR_PAGE_SITES).sort());
  assert.equal(DAY_TRIES, 4);
  const start = Math.floor(Date.parse(`${TODAY}T00:00:00Z`) / 86400000) % 13;
  const first = DAY_SITES[start];
  const second = DAY_SITES[(start + 1) % 13];
  const third = DAY_SITES[(start + 2) % 13];
  // The site of the day has a pick: only that site is asked.
  let s = fakeSites({ [first]: { kind: 'pick', product: prod(first, 11) } });
  let got = await dayPickFor({}, null, 'gb', { now: NOW, cache: null, fetcher: s.fetcher });
  assert.deepEqual([got.code, got.kind, got.product.id], [first, 'pick', 11]);
  assert.equal(s.asked.length, 1);
  assert.equal(s.asked[0], `${GR_PAGE_SITES[first]}/api/day-pick?deliver_to=GB&badges=1`);
  // Its answer is an idea, the next one's a 404, the third's a pick: the pick.
  s = fakeSites({ [first]: { kind: 'idea', product: prod(first, 12, { was_price: null }) }, [second]: 404, [third]: { kind: 'pick', product: prod(third, 13) } });
  got = await dayPickFor({}, null, 'GB', { now: NOW, cache: null, fetcher: s.fetcher });
  assert.deepEqual([got.code, got.kind, got.product.id], [third, 'pick', 13]);
  // No pick in 4 sites: the first idea. Nothing at all: null, and never more than 4 sites asked.
  s = fakeSites({ [first]: { kind: 'idea', product: prod(first, 12, { was_price: null }) } });
  got = await dayPickFor({}, null, 'GB', { now: NOW, cache: null, fetcher: s.fetcher });
  assert.deepEqual([got.code, got.kind], [first, 'idea']);
  assert.equal(s.asked.length, 4);
  s = fakeSites({});
  assert.equal(await dayPickFor({}, null, 'GB', { now: NOW, cache: null, fetcher: s.fetcher }), null);
  // A product the card may not show is skipped (here: two days old).
  s = fakeSites({ [first]: { kind: 'pick', product: prod(first, 11, { checked_at: '2026-12-22' }) }, [second]: { kind: 'pick', product: prod(second, 14) } });
  assert.equal((await dayPickFor({}, null, 'GB', { now: NOW, cache: null, fetcher: s.fetcher })).product.id, 14);
  // The next day the next site.
  s = fakeSites({ [second]: { kind: 'pick', product: prod(second, 15, { checked_at: '2026-12-25' }) } });
  got = await dayPickFor({}, null, 'GB', { now: NOW + 86400000, cache: null, fetcher: s.fetcher });
  assert.equal(got.code, second);
  // Only the 11 countries of the network; anything else: no card, no question.
  assert.deepEqual(DAY_COUNTRIES, ['GB', 'IE', 'GR', 'CY', 'PL', 'NL', 'BE', 'DE', 'AT', 'ES', 'US']);
  s = fakeSites({ [first]: { kind: 'pick', product: prod(first, 11) } });
  for (const cc of ['', 'JP', 'FR', 'XX', null]) assert.equal(await dayPickFor({}, null, cc, { now: NOW, cache: null, fetcher: s.fetcher }), null);
  assert.equal(s.asked.length, 0);
  // One copy per country and day: the second home page asks no site.
  const cache = memCache();
  s = fakeSites({ [first]: { kind: 'pick', product: prod(first, 11) } });
  await dayPickFor({}, null, 'GR', { now: NOW, cache, fetcher: s.fetcher });
  await dayPickFor({}, null, 'GR', { now: NOW + 3600000, cache, fetcher: s.fetcher });
  assert.equal(s.asked.length, 1);
  assert.ok([...cache.m.keys()][0].endsWith(`/__day-pick-${DAY_CACHE_VERSION}-GR-${TODAY}`));
});

test('L367: the card in English and Greek: its words, the price and RRP, the check date, links only to /pick/<site>-<id>/, escaped', () => {
  const pick = { code: 'tgw', kind: 'pick', product: prod('tgw', 7, { product_name: 'Alder <b>14"</b> Laptop', retailer: 'Back to the Office' }) };
  const en = dayCardHtml('en', pick);
  assert.ok(en.includes('data-gw-day="pick"'));
  assert.ok(en.includes('<h2 class="gwd-title">Pick of the day</h2>') && en.includes('<p class="gwd-badge">Below RRP</p>'));
  assert.ok(en.includes('<strong>£40.00</strong> <span class="gwd-rrp">RRP £60.00</span>'));
  assert.ok(en.includes('Sold by <span translate="no">Back to the Office</span> · Price checked 24 Dec 2026'));
  assert.ok(en.includes('Alder &lt;b&gt;14&quot;&lt;/b&gt; Laptop'), 'escaped');
  assert.ok(en.includes(`<a class="gwd-btn" href="/pick/tgw-7/">See it on <span translate="no">${DAY_SITE_NAMES.tgw}</span></a>`));
  const hrefs = [...en.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  assert.ok(hrefs.length === 3 && hrefs.every(h => h === '/pick/tgw-7/'), hrefs.join(' '));
  assert.ok(!/\/out\/|\/go\/|awin/i.test(en));
  const el = dayCardHtml('el', { ...pick, product: { ...pick.product, currency: 'EUR', price: 39.9, was_price: 59 } });
  assert.ok(el.includes('<h2 class="gwd-title">Επιλογή της ημέρας</h2>') && el.includes('Κάτω από την προτεινόμενη τιμή'));
  assert.match(el, /<strong>39,90\s€<\/strong> <span class="gwd-rrp">Προτεινόμενη τιμή 59,00\s€<\/span>/);
  assert.ok(el.includes('Δείτε το στο <span translate="no">Technology Gear World</span>'));
  const idea = dayCardHtml('el', { code: 'agw', kind: 'idea', product: prod('agw', 8, { was_price: null }) });
  assert.ok(idea.includes('Ιδέα της ημέρας') && !idea.includes('gwd-badge') && !idea.includes('gwd-rrp'));
  // The card's own words (not the product's) say no sale or claim word, in either language.
  for (const html of [en, el, idea, dayCardHtml('en', { code: 'agw', kind: 'idea', product: prod('agw', 8, { was_price: null }) })]) {
    const words = html.replace(/<span translate="no">[^<]*<\/span>|<a href="[^"]*" translate="no">[^<]*<\/a>/g, ' ').replace(/<[^>]+>/g, ' ');
    assert.ok(!SALES.test(words), words);
  }
  assert.equal(dayCardHtml('de', pick), '');
  assert.equal(dayCardHtml('en', null), '');
  assert.equal(dayCardHtml('en', { code: 'zzz', kind: 'pick', product: prod('tgw', 7) }), '');
  assert.ok(!/position:\s*fixed|<script/i.test(DAY_STYLE));
});

const HUB_PAGE = '<!doctype html><html><head><title>Hub</title></head><body><form id="s"></form><div class="search-message" id="searchMessage" aria-live="polite"></div><main>rest</main></body></html>';
const GR_PAGE = '<!doctype html><html><head><title>GR</title></head><body><form id="s"></form><div class="search-message" id="searchMessage" aria-live="polite"></div><!--GWH-BLOG--><div class="gwh2-strip-box gwb-home-box gwb-home-first" data-gw-blog-home="el">blog</div><!--/GWH-BLOG--><section class="gr-nd">names</section></body></html>';

test('L367: where the card goes (Hub: under the search; gearworld.gr: after the articles), wrapped in the marks the tools leave out', () => {
  const pick = { code: 'tgw', kind: 'pick', product: prod('tgw', 7) };
  const hub = dayHomeHtml(HUB_PAGE, 'en', pick);
  assert.ok(hub.indexOf('gwd-card') > hub.indexOf('id="searchMessage"') && hub.indexOf('gwd-card') < hub.indexOf('<main>'));
  assert.ok(hub.includes(`<!--GWH-BLOG--><link rel="stylesheet" href="${DAY_CSS}?v=${DAY_CACHE_VERSION}"><!--/GWH-BLOG--></head>`));
  assert.equal(withoutBlogHome(hub), HUB_PAGE, 'the tools see the file');
  const gr = dayHomeHtml(GR_PAGE, 'el', pick);
  assert.ok(gr.indexOf('gwd-card') > gr.indexOf('data-gw-blog-home="el"') && gr.indexOf('gwd-card') < gr.indexOf('gr-nd'), 'after the articles, before the name days');
  assert.ok(gr.includes('Επιλογή της ημέρας'));
  assert.equal(withoutBlogHome(gr), withoutBlogHome(GR_PAGE), 'the tools see the file (the articles too are left out)');
  // gearworld.gr without the articles: under the search.
  const grNoBlog = HUB_PAGE.replace('Hub', 'GR');
  assert.equal(dayInsertAt(grNoBlog, 'el'), grNoBlog.indexOf('</div>', grNoBlog.indexOf('searchMessage')) + 6);
  // No pick, or a page we do not know: as it came.
  assert.equal(dayHomeHtml(HUB_PAGE, 'en', null), HUB_PAGE);
  assert.equal(dayHomeHtml('<html><head></head><body>other</body></html>', 'en', pick), '<html><head></head><body>other</body></html>');
});

test('L367: /pick/<site>-<id>/ sends to the site\'s product page through ?highlight= (and Greek on gearworld.gr); anything else to the home page; never kept, never indexed', async () => {
  const go = (path, isGr = false, method = 'GET') => dayPickRedirect(new Request(`https://${isGr ? 'gearworld.gr' : 'gearworldhub.com'}${path}`, { method }), isGr);
  let r = go('/pick/tgw-123/');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), 'https://technologygearworld.com/?highlight=123&via=hub'); // L375: the site records the click as the Hub's
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  r = go('/pick/agw-9', true);
  assert.equal(r.headers.get('location'), 'https://cargearworld.com/?highlight=9&via=hub&lang=el-GR'); // L375
  for (const bad of ['/pick/xyz-1/', '/pick/tgw-0/', '/pick/tgw-abc/', '/pick/tgw-1/extra', '/pick/', '/pick/tgw-12345678901/']) {
    const x = go(bad);
    assert.equal(x.status, 302, bad);
    assert.equal(x.headers.get('location'), '/', bad);
  }
  assert.equal(go('/pickle/'), null);
  assert.equal(go('/'), null);
  assert.equal(go('/pick/tgw-1/', false, 'POST'), null);
  const css = go(DAY_CSS);
  assert.equal(css.headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal(await css.text(), DAY_STYLE);
});

test('L367: withDayPick changes only the home page: other addresses and a page without the search line come back as they were', async () => {
  const html = (body, etag = '"x"') => new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: etag } });
  const req = (path, host = 'gearworldhub.com') => { const r = new Request(`https://${host}${path}`); Object.defineProperty(r, 'cf', { value: { country: 'GB' } }); return r; };
  const other = html(HUB_PAGE);
  assert.equal(await withDayPick(req('/about/'), {}, null, other), other);
  const unknown = await withDayPick(req('/'), {}, null, html('<html><head></head><body>x</body></html>'), { cache: null, fetcher: async () => { throw new Error('no question to the sites'); } });
  assert.equal(unknown.headers.get('etag'), '"x"');
  // With a pick: the card, and no ETag or length of the file any more.
  const start = Math.floor(Date.parse(`${londonDay()}T00:00:00Z`) / 86400000) % 13;
  const code = DAY_SITES[start];
  const today = londonDay();
  const s = fakeSites({ [code]: { kind: 'pick', product: prod(code, 21, { checked_at: today }) } });
  const out = await withDayPick(req('/'), {}, null, html(HUB_PAGE), { cache: null, fetcher: s.fetcher });
  const text = await out.text();
  assert.ok(text.includes(`href="/pick/${code}-21/"`));
  assert.equal(out.headers.get('etag'), null);
  // gearworld.gr asks for Greece, whatever the visitor's country.
  const s2 = fakeSites({});
  await withDayPick(req('/', 'gearworld.gr'), {}, null, html(GR_PAGE), { cache: null, fetcher: s2.fetcher });
  assert.ok(s2.asked.length && s2.asked.every(a => a.includes('deliver_to=GR')));
  const worker = readFileSync('sites/gwh/worker.js', 'utf8');
  assert.ok(worker.includes('const dayAnswer = dayPickRedirect(request, isGrEdition(request), isGrEdition(request) ? browseForCountry(request, "GR") : "");'));
});

test('L367: the tools carry the new file, and the lessons say it', () => {
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.equal((tool.match(/'gr-lists\.js', 'blog\.js', 'day-pick\.js', 'push\.js'\)/g) || []).length, 2); // L373: push.js after it
  assert.match(tool, /'day-pick\.js' {11}= 'νέο αρχείο \(L367\)/);
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\| L367 \|/);
});
