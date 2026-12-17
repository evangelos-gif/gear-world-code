// Lessons L235: the read-only helper of tools/yadore.ps1 (tools/yadore-api.mjs): the key test, the plan of stores and
// category words, the report (300-click rule, 1% conversion) and the live check of the pages. Fake answers, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testKey, plan, report, readBox, siteCheck, CHECK_WAIT_MS, imageCheck, RULE_CLICKS, SUGGEST, QA_UA, retailerKey, retailerMarket, ownRetailers } from '../../tools/yadore-api.mjs';
import { yadoreSection } from '../../src/pages/listing.js';
import { toString as htmlText } from '../../src/lib/html.js';
import { useYadoreStores } from '../../src/lib/yadore.js';
import { YADORE_WORDS } from '../../src/lib/yadore-words.js';
import tgw from '../../sites/tgw/site.config.js';

const KEY = 'api-key-for-tests-0123456789';
function fakeApi(routes) {
  const calls = [];
  const fn = async (url, init) => {
    const u = new URL(url);
    calls.push({ u, headers: init && init.headers });
    for (const [path, answer] of Object.entries(routes)) {
      if (u.pathname === path) {
        const a = typeof answer === 'function' ? answer(u) : answer;
        if (a instanceof Response) return a;
        return new Response(JSON.stringify(a), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return new Response('{"errors":{}}', { status: 404 });
  };
  fn.calls = calls;
  return fn;
}
const offer = (store, n) => ({ title: `Product ${store} ${n}`, clickUrl: `https://api.yadore.com/v2/r/${n}`, availability: 'AVAILABLE', merchant: { name: store }, price: { amount: '10.00', currency: 'EUR' }, thumbnail: { url: 'https://img.example/x.jpg' } });

test('L235 helper: the key test says whether Yadore took the key and which markets are open, never the key', async () => {
  const ok = await testKey(fakeApi({ '/v2/markets': { markets: [{ id: 'uk' }, { id: 'gr' }] } }), KEY);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.markets, ['gr', 'uk']);
  const bad = await testKey(fakeApi({ '/v2/markets': new Response('{"errors":{"auth":["Header \\"API-Key\\" is missing"]}}', { status: 400 }) }), KEY);
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'key');
  const api = fakeApi({ '/v2/markets': { markets: [] } });
  await testKey(api, KEY);
  assert.equal(api.calls[0].headers['API-Key'], KEY);
  assert.ok(!api.calls[0].u.toString().includes(KEY), 'the key in the header only');
});

test('L235 helper: the plan lists the stores of the market and proposes a few, never the forbidden ones or one without SEO traffic', async t => {
  // An empty list of the code here (the live one has the stores of 26 Nov 2026).
  useYadoreStores({ gr: [] });
  t.after(() => useYadoreStores(null));
  const merchants = [
    { name: 'alpha.gr', offerCount: 900, trafficTypes: [{ type: 'seo', permission: 'allowed' }] },
    { name: 'beta.gr', offerCount: 50, trafficTypes: [{ type: 'seo', permission: 'not_allowed' }] },
    { name: 'public.gr', offerCount: 9000 }, { name: 'shopflix.gr', offerCount: 9000 }, { name: 'gamma.gr', offerCount: 10 }
  ];
  const api = fakeApi({
    '/v2/markets': { markets: [{ id: 'gr' }] },
    '/v2/merchant': { total: merchants.length, merchants },
    '/v2/offer': u => ({ offers: [offer('alpha.gr', 1), offer('beta.gr', 2), offer('public.gr', 3), offer('shopflix.gr', 4), offer(u.searchParams.get('keyword').length % 2 ? 'gamma.gr' : 'alpha.gr', 5)] })
  });
  const r = await plan(api, KEY, { market: 'gr', sites: ['tgw'], wait: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.categories, Object.keys(YADORE_WORDS.gr.tgw).length);
  assert.ok(r.suggest.includes('alpha.gr'));
  for (const s of ['beta.gr', 'public.gr', 'shopflix.gr']) assert.ok(!r.suggest.includes(s), s);
  assert.ok(r.suggest.length <= SUGGEST);
  const text = r.lines.join('\n');
  assert.match(text, /Λίστα του κώδικα τώρα \(0\): \(άδεια/);
  assert.match(text, /tgw\/laptops-computing/);
  assert.match(text, /κανένα κλικ/);
  assert.ok(!text.includes(KEY));
  for (const c of api.calls.filter(c => c.u.pathname === '/v2/offer')) {
    assert.equal(c.u.searchParams.get('market'), 'gr');
    assert.ok(!c.u.searchParams.has('placementId'), 'the plan is not traffic of a page');
  }
  const closed = await plan(fakeApi({ '/v2/markets': { markets: [{ id: 'uk' }] } }), KEY, { market: 'gr', wait: 0 });
  assert.equal(closed.ok, false);
  assert.equal(closed.error, 'market');
});

test('L235 helper (30 Nov 2026, Greece, Cyprus and the UK at the start): the UK plan reads the uk market, marks our own retailers with * and proposes at most 2 stores per site, never ours', async t => {
  useYadoreStores({ uk: [] });
  t.after(() => useYadoreStores(null));
  // Our own retailers, by market: a name with a country word belongs to that market, without one to the UK.
  assert.equal(retailerKey('Tooled Up'), retailerKey('tooledup.com'));
  assert.equal(retailerKey('Autodoc GR'), retailerKey('autodoc.gr'));
  assert.equal(retailerKey('Joybuy UK'), retailerKey('joybuy.co.uk'));
  assert.equal(retailerMarket('Autodoc GR'), 'gr');
  assert.equal(retailerMarket('Tooled Up'), 'uk');
  assert.equal(retailerMarket('Joybuy UK'), 'uk');
  assert.ok(ownRetailers('agw', 'gr').has(retailerKey('autodoc.gr')), 'Autodoc GR is ours on Car in Greece (27 Nov 2026)');
  assert.ok(!ownRetailers('agw', 'uk').has(retailerKey('autodoc.co.uk')), 'not in the UK');
  assert.ok(ownRetailers('cgw', 'uk').has(retailerKey('tooledup.com')));
  const merchants = [
    { name: 'tooledup.com', offerCount: 900, trafficTypes: [{ type: 'seo', permission: 'allowed' }] },
    { name: 'delta.co.uk', offerCount: 500, trafficTypes: [{ type: 'seo', permission: 'allowed' }] },
    { name: 'epsilon.co.uk', offerCount: 400 }, { name: 'zeta.co.uk', offerCount: 300 }, { name: 'amazon.co.uk', offerCount: 9000 }
  ];
  const api = fakeApi({
    '/v2/markets': { markets: [{ id: 'gr' }, { id: 'uk' }] },
    '/v2/merchant': { total: merchants.length, merchants },
    '/v2/offer': () => ({ offers: [offer('tooledup.com', 1), offer('tooledup.com', 2), offer('delta.co.uk', 3), offer('epsilon.co.uk', 4), offer('zeta.co.uk', 5), offer('amazon.co.uk', 6)] })
  });
  const r = await plan(api, KEY, { market: 'uk', sites: ['cgw'], wait: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.categories, Object.keys(YADORE_WORDS.uk.cgw).length);
  for (const c of api.calls.filter(c => c.u.pathname === '/v2/offer')) {
    assert.equal(c.u.searchParams.get('market'), 'uk');
    assert.ok(Object.values(YADORE_WORDS.uk.cgw).flat().includes(c.u.searchParams.get('keyword')), 'the English words');
  }
  assert.ok(!r.suggest.includes('tooledup.com'), 'our own retailer on Construction is never proposed there');
  assert.ok(!r.suggest.includes('amazon.co.uk'));
  assert.ok(r.perSite.cgw.length <= 2 && r.perSite.cgw.length >= 1);
  assert.ok(!r.perSite.cgw.includes('tooledup.com'));
  assert.ok(!r.perSite.cgw.includes('amazon.co.uk'));
  const text = r.lines.join('\n');
  assert.match(text, /tooledup\.com\* \d/, 'marked * in the category lines');
  assert.match(text, /\* = δικό μας κατάστημα/);
  assert.match(text, /Πρόταση ανά site/);
  assert.ok(!text.includes(KEY));
});

test('L235 helper: the report applies the 300-click rule and the 1% target per store, and gives our 70% of the revenue', async () => {
  const api = fakeApi({
    '/v2/conversion/detail/merchant': { total: { sales: 3, clicks: 760 }, salesByMerchant: [
      { market: 'gr', merchant: { name: 'alpha.gr' }, clicks: RULE_CLICKS, sales: 0 },
      { market: 'gr', merchant: { name: 'beta.gr' }, clicks: 250, sales: 1 },
      { market: 'gr', merchant: { name: 'gamma.gr' }, clicks: 200, sales: 2 },
      { market: 'gr', merchant: { name: 'delta.gr' }, clicks: 10, sales: 0 }
    ] },
    '/v2/report/status': { status: 'complete' },
    '/v2/report/general': u => ({ market: { gr: { total: { clicks: 100, revenue: u.searchParams.get('date') === '2026-12-02' ? 10 : 20 } } } })
  });
  const r = await report(api, KEY, { market: 'gr', from: '2026-12-02', to: '2026-12-03', wait: 0 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.pause, ['alpha.gr']);
  assert.equal(r.clicks, 200);
  assert.equal(r.revenue, 30);
  const text = r.lines.join('\n');
  assert.match(text, /alpha\.gr.*ΠΑΥΣΗ \(κανόνας 300 κλικ χωρίς πώληση\)/);
  assert.match(text, /beta\.gr.*ΠΡΟΣΟΧΗ \(μετατροπή κάτω από 1%\)/);
  assert.match(text, /gamma\.gr.*ΕΝΤΑΞΕΙ/);
  assert.match(text, /delta\.gr.*290 κλικ μέχρι τον κανόνα/);
  assert.match(text, /δικά μας ~€21\.00 \(70%\)/);
  assert.match(text, /-Step pause -Stores 'alpha\.gr'/);
  assert.equal((await report(api, KEY, { from: '2026-12-05', to: '2026-12-01' })).ok, false, 'dates the wrong way round');
});

test('L235 helper: the live check reads the box as the site writes it, and every mark it must have', () => {
  const yd = { market: 'gr', checked: '2026-12-03', offers: [1, 2].map(n => ({ title: `T${n}`, store: 'alpha.gr', price: 10, currency: 'EUR', image: 'https://i.example/x.jpg', href: `/out/y/${'a'.repeat(40)}.${'b'.repeat(32)}` })) };
  const page = body => `<html><head><meta name="robots" content="noindex,follow"></head><body>${body}</body></html>`;
  const b = readBox(page(htmlText(yadoreSection(tgw, yd))));
  assert.deepEqual({ ...b, images: undefined }, { cards: 2, stores: ['alpha.gr', 'alpha.gr'], problems: [], images: undefined, market: 'gr', kelkoo: false });
  // Kelkoo in the same box (L276): the note of two networks is a note too, and the check says Kelkoo is there.
  const both = readBox(page(htmlText(yadoreSection(tgw, { ...yd, networks: ['Yadore', 'Kelkoo'] }))));
  assert.deepEqual(both.problems, []);
  assert.equal(both.kelkoo, true);
  assert.equal(b.images.length, 2, 'the photos of the two cards');
  assert.equal(readBox(page('<main>no box</main>')), null);
  const broken = readBox(htmlText(yadoreSection(tgw, { ...yd, offers: [{ ...yd.offers[0], store: 'amazon.de', title: 'Big SALE' }] })).replace('rel="sponsored nofollow noopener"', 'rel="noopener"'));
  assert.ok(broken.problems.includes('links χωρίς sponsored nofollow'));
  assert.ok(broken.problems.includes('λέξη L107'));
  assert.ok(broken.problems.includes('κατάστημα που απαγορεύεται: amazon.de'));
});

test('L269 helper: the live check asks 3 categories and one product page per site from Greece, the UK and Cyprus with the QA header, never /out/, and finds a box of the wrong market or our own store', async t => {
  useYadoreStores({ gr: { tgw: ['alpha.gr'] }, uk: { tgw: ['zeta.co.uk'] }, cy: { tgw: ['kappa.com.cy'] }, ie: { tgw: ['lambda.ie'] } });
  t.after(() => useYadoreStores(null));
  const seen = [];
  const card = store => ({ title: 'T', store, price: 10, currency: 'EUR', image: 'https://i.example/x.jpg', href: `/out/y/${'a'.repeat(40)}.${'b'.repeat(32)}` });
  const page = (market, store) => `<html><head><meta name="robots" content="noindex,follow"></head><body><a href="/product/some-thing-12/">x</a>${htmlText(yadoreSection(tgw, { market, checked: '2026-12-03', offers: [card(store)] }))}</body></html>`;
  const answer = cc => cc === 'GR' ? page('gr', 'alpha.gr') : cc === 'GB' ? page('uk', 'zeta.co.uk') : cc === 'CY' ? page('cy', 'kappa.com.cy') : cc === 'IE' ? page('ie', 'lambda.ie') : '<html></html>';
  const fetchFn = async (url, init) => {
    const cc = init.headers['X-GW-QA-Country'];
    seen.push({ url, cc, ua: init.headers['User-Agent'] });
    if (url.endsWith('/api/version')) return new Response('{"commit":"' + 'e'.repeat(40) + '"}');
    return new Response(answer(cc));
  };
  const r = await siteCheck(fetchFn, { sites: ['tgw'], wait: 0 });
  assert.equal(r.ok, true, r.lines.join('\n'));
  // L326 (16 Dec 2026): Ireland too.
  assert.equal(r.pages, 4 * (3 + 1), '4 markets x (3 categories + 1 product page)');
  assert.equal(r.shown, r.pages);
  assert.ok(seen.filter(s => !s.url.startsWith('https://i.example/')).every(s => s.ua === QA_UA && !/\/out\//.test(s.url)));
  for (const cc of ['GR', 'GB', 'CY', 'IE']) assert.equal(seen.filter(s => s.cc === cc && /\/product\/some-thing-12\/$/.test(s.url)).length, 1, `${cc}: one product page`);
  // A Greek box in Cyprus, or a Greek store in the UK box: problems.
  const greekInCyprus = await siteCheck(async (url, init) => new Response(url.endsWith('/api/version') ? '{}' : answer(init.headers['X-GW-QA-Country'] === 'CY' ? 'GR' : init.headers['X-GW-QA-Country'])), { sites: ['tgw'], wait: 0 });
  assert.equal(greekInCyprus.ok, false);
  assert.match(greekInCyprus.lines.join('\n'), /πλαίσιο άλλης αγοράς: gr αντί για cy/);
  const mixed = await siteCheck(async (url, init) => new Response(url.endsWith('/api/version') ? '{}' : init.headers['X-GW-QA-Country'] === 'GB' ? page('uk', 'alpha.gr') : answer(init.headers['X-GW-QA-Country'])), { sites: ['tgw'], wait: 0 });
  assert.equal(mixed.ok, false, 'a Greek store in the UK box is a problem');
  assert.match(mixed.lines.join('\n'), /κατάστημα εκτός λίστας: alpha\.gr/);
  // Every store of the market (L269): only our own retailer on that site is a problem.
  useYadoreStores(null);
  const own = await siteCheck(async (url, init) => new Response(url.endsWith('/api/version') ? '{}' : init.headers['X-GW-QA-Country'] === 'GR' ? page('gr', 'vour.gr') : answer(init.headers['X-GW-QA-Country'])), { sites: ['tgw'], wait: 0 });
  assert.equal(own.ok, false);
  assert.match(own.lines.join('\n'), /δικό μας κατάστημα σε αυτό το site: vour\.gr/);  // 5 Dec 2026: TGW's Greek pages came from the spare copy (X-GW-Stale, the database busy): said, not read as a good box.
  useYadoreStores({ gr: { tgw: ['alpha.gr'] }, uk: { tgw: ['zeta.co.uk'] }, cy: { tgw: ['kappa.com.cy'] }, ie: { tgw: ['lambda.ie'] } });
  const old = await siteCheck(async (url, init) => url.endsWith('/api/version') ? new Response('{}')
    : new Response(answer(init.headers['X-GW-QA-Country']), init.headers['X-GW-QA-Country'] === 'GR' ? { headers: { 'X-GW-Stale': '1' } } : {}), { sites: ['tgw'], wait: 0 });
  assert.match(old.lines.join('\n'), /🟡 ΠΡΟΣΟΧΗ παλιό αντίγραφο/);
  assert.match(old.lines.join('\n'), /από παλιό αντίγραφο \(απασχολημένη βάση\): 4/);
  assert.equal(old.shown, old.pages - 4, '3 categories and the product page of Greece');
});
test('L265: the site check asks one page every 3 seconds and stops a site at its first busy answer, so it never holds a D1 busy', async () => {
  assert.equal(CHECK_WAIT_MS, 3000);
  const asked = [];
  const r = await siteCheck(async (url, init) => {
    asked.push(`${init.headers['X-GW-QA-Country']} ${url}`);
    if (url.endsWith('/api/version')) return new Response('{"commit":"34ff11f5"}');
    return new Response('busy', { status: 503, headers: { 'Retry-After': '60' } });
  }, { sites: ['tgw'], wait: 0 });
  assert.equal(r.ok, false);
  assert.equal(asked.filter(a => a.includes('/category/')).length, 1, 'one category page, then stop');
  assert.ok(r.lines.some(l => l.includes('απάντηση 503 (απασχολημένη βάση')), r.lines.join('\n'));
  assert.ok(r.lines.some(l => l.includes('δεν ελέγχθηκε (η βάση ήταν απασχολημένη, 503')));
  assert.ok(r.lines.some(l => l.includes('Κύπρος') && l.includes('δεν ελέγχθηκε')));
});

test('L265: the site check tries one box photo per site, once, as the check, and says whether it loads (Kelkoo said "Access Denied" to the cloud check)', async t => {
  useYadoreStores({ gr: { tgw: ['alpha.gr'] } });
  t.after(() => useYadoreStores(null));
  const card = { title: 'T', store: 'alpha.gr', price: 10, currency: 'EUR', image: 'https://r.kelkoo.com/resize.php?a=1&b=2', href: `/out/y/${'a'.repeat(40)}.${'b'.repeat(32)}` };
  const page = `<html><body>${htmlText(yadoreSection(tgw, { market: 'gr', checked: '2026-12-03', offers: [card] }))}</body></html>`;
  const photos = [];
  const fetchFn = blocked => async (url, init) => {
    if (url.startsWith('https://r.kelkoo.com/')) {
      photos.push({ url, ua: init.headers['User-Agent'], referer: init.headers.Referer });
      if (blocked) return new Response('<h1>Access Denied</h1>', { status: 403, headers: { 'content-type': 'text/html' } });
      return new Response(new Uint8Array(2048), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    }
    if (url.endsWith('/api/version')) return new Response('{}');
    return new Response(init.headers['X-GW-QA-Country'] === 'GR' ? page : '<html></html>');
  };
  const ok = await siteCheck(fetchFn(false), { sites: ['tgw'], wait: 0 });
  assert.equal(photos.length, 1, 'one photo per site, one request');
  assert.equal(photos[0].url, 'https://r.kelkoo.com/resize.php?a=1&b=2', '&amp; read back as &');
  assert.equal(photos[0].ua, QA_UA, 'as the check, never as something else');
  assert.equal(photos[0].referer, undefined, 'no Referer, as the box\'s referrerpolicy');
  assert.equal(ok.images, 1);
  assert.equal(ok.imagesOk, 1);
  assert.match(ok.lines.join('\n'), /φωτογραφία κουτιού \(r\.kelkoo\.com\): 🟢 ΕΝΤΑΞΕΙ φορτώνει \(image\/jpeg, 2\.0 KB\)/);
  assert.equal(ok.ok, true);
  photos.length = 0;
  const no = await siteCheck(fetchFn(true), { sites: ['tgw'], wait: 0 });
  assert.equal(photos.length, 1, 'a refusal is not retried');
  assert.equal(no.ok, true, 'a photo note does not make the check fail');
  assert.equal(no.imagesOk, 0);
  assert.match(no.lines.join('\n'), /🟡 ΠΡΟΣΟΧΗ δεν φορτώνει από αυτή τη σύνδεση \(403, text\/html\)/);
  assert.match(no.lines.join('\n'), /Φωτογραφίες κουτιού \(μία ανά site\): 0 από 1 φορτώνουν/);
  assert.deepEqual(await imageCheck(async () => { throw new Error('never'); }, '/out/y/x'), { ok: false, text: '🟡 χωρίς διεύθυνση https' });
});

test('L269 helper (4 Dec 2026, no box from Cyprus): the Cyprus plan asks the Greek and the English word of each category and counts both', async t => {
  useYadoreStores({ cy: [] });
  t.after(() => useYadoreStores(null));
  const api = fakeApi({
    '/v2/markets': { markets: [{ id: 'gr' }, { id: 'uk' }, { id: 'cy' }] },
    '/v2/merchant': { total: 1, merchants: [{ name: 'stephanis.com.cy', offerCount: 500 }] },
    // Only words without Greek letters find something in this fake Cyprus market.
    '/v2/offer': u => ({ offers: /[\u0370-\u03ff\u1f00-\u1fff]/.test(u.searchParams.get('keyword')) ? [] : [offer('stephanis.com.cy', 1)] })
  });
  const r = await plan(api, KEY, { market: 'cy', sites: ['tgw'], wait: 0 });
  assert.equal(r.ok, true);
  const asked = api.calls.filter(c => c.u.pathname === '/v2/offer');
  assert.ok(asked.every(c => c.u.searchParams.get('market') === 'cy'));
  assert.ok(asked.some(c => /[α-ω]/i.test(c.u.searchParams.get('keyword'))), 'a Greek word');
  assert.ok(asked.some(c => /^[a-z0-9 &'-]+$/i.test(c.u.searchParams.get('keyword'))), 'an English word');
  const text = r.lines.join('\n');
  assert.match(text, /tgw\/audio\s+1\s+\(el 0 · en 1\) \[ακουστικά bluetooth \| bluetooth headphones\]/);
  assert.match(text, /Κύπρος: προϊόντα με ελληνικές λέξεις \d+, με αγγλικές \d+\./);
});

test('L324 helper (chat 1, 16 Dec 2026: may the Greek stores with the most Yadore clicks go on social?): -Stores with the plan prints their traffic types, social included', async t => {
  useYadoreStores({ gr: [] });
  t.after(() => useYadoreStores(null));
  const merchants = [
    { name: 'intersport.gr', offerCount: 900, trafficTypes: [{ type: 'seo', permission: 'allowed' }, { type: 'social', permission: 'not_allowed' }] },
    { name: 'drele.com', offerCount: 50, trafficTypes: [{ type: 'seo', permission: 'allowed' }, { type: 'social', permission: 'allowed' }] },
    { name: 'gemimarket.gr', offerCount: 10, trafficTypes: [{ type: 'seo', permission: 'allowed' }] }
  ];
  const api = fakeApi({
    '/v2/markets': { markets: [{ id: 'gr' }] },
    '/v2/merchant': { total: merchants.length, merchants },
    '/v2/offer': () => ({ offers: [offer('drele.com', 1)] })
  });
  const r = await plan(api, KEY, { market: 'gr', sites: ['tgw'], wait: 0, traffic: ['https://www.intersport.gr/', 'Drele.com', 'gemimarket.gr', 'nowhere.gr'] });
  assert.equal(r.ok, true);
  const text = r.lines.join('\n');
  assert.match(text, /intersport\.gr\s+seo:allowed social:not_allowed → social: not_allowed/);
  assert.match(text, /drele\.com\s+seo:allowed social:allowed → social: allowed/);
  assert.match(text, /gemimarket\.gr\s+seo:allowed → social: δεν αναφέρεται/);
  assert.match(text, /nowhere\.gr\s+δεν βρέθηκε σε αυτή την αγορά/);
  assert.ok(!text.includes(KEY));
  // Without -Stores the plan is as before.
  const before = await plan(api, KEY, { market: 'gr', sites: ['tgw'], wait: 0 });
  assert.ok(!before.lines.join('\n').includes('trafficTypes του /v2/merchant'));
});
