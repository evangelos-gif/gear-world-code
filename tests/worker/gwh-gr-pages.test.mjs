// The Greek pages of gearworld.gr for Google (lessons L302, Manager → 4, 11 Dec 2026): «Είδες στο βίντεο;» (one page a
// week) and «Δώρο για τη γιορτή του …», built from the products GR chose, read live from their sites (?ids=), only those
// that deliver to Greece, in euros, in stock, with the day of the price check; each card opens the product's page on its
// site in Greek, never /out/ or /go/; the commission once, in the footer (L300); in the map of gearworld.gr.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { grSitemapXml } from '../../sites/gwh/worker.js';
import {
  euro, greekDay, deliversToGreece, videoWeeks, giftPages, grPagePaths, grPageFor, listedProducts, renderGrPage,
  grPageResponse, productPageLink, GR_VIDEO_WEEKS, GR_GIFT_PAGES, GR_PAGE_SITES, GR_GIFT_MIN
} from '../../sites/gwh/gr-pages.js';

// A site that knows a few products: ids -> products; search -> the products whose name has the words.
function product(site, id, extra = {}) {
  return {
    id, product_name: `Προϊόν ${id}`, brand: 'Μάρκα', retailer: 'Κατάστημα GR', price: 19.9, currency: 'EUR',
    stock_status: 'in_stock', image_url: `https://img.test/${id}.jpg`, delivers_to: ['GR'], checked_at: '2026-12-11',
    product_url: `https://${GR_PAGE_SITES[site]}/product/proion-${id}/`, affiliate_url: `https://${GR_PAGE_SITES[site]}/out/${id}`, ...extra
  };
}
function fakeSites(catalogue) {
  const calls = [];
  const fetcher = async (url) => {
    const u = new URL(url);
    calls.push(u);
    const site = Object.keys(GR_PAGE_SITES).find(k => GR_PAGE_SITES[k] === u.hostname);
    const all = catalogue[site] || [];
    let products;
    if (u.searchParams.has('ids')) {
      const ids = u.searchParams.get('ids').split(',').map(Number);
      products = ids.map(id => all.find(p => p.id === id)).filter(Boolean);
    } else {
      const q = String(u.searchParams.get('search') || '');
      products = all.filter(p => p.product_name.includes(q));
    }
    return new Response(JSON.stringify({ ok: true, products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetcher, calls };
}
const items = (site, ids) => ids.map(id => ({ site, id }));
const GIFT = {
  slug: 'vasilis', name: 'Βασίλη', day: '1 Ιανουαρίου', title: 'Δώρο για τη γιορτή του Βασίλη',
  description: 'Ιδέες για δώρο για τη γιορτή του Βασίλη, από καταστήματα που στέλνουν στην Ελλάδα.',
  intro: 'Πρώτη παράγραφος της GR.\n\nΔεύτερη παράγραφος.', items: items('mgw', [1, 2, 3, 4, 5, 6, 7, 8, 9])
};
const WEEKS = [
  { week: '2026-12-07', intro: 'Η προηγούμενη εβδομάδα.', items: items('wgw', [21]) },
  { week: '2026-12-14', intro: 'Τα προϊόντα της εβδομάδας.', items: items('wgw', [11, 12]) },
  { week: '2026-12-15', items: items('wgw', [13]) } // not a Monday: never published
];

test('Greek money and dates; delivery to Greece', () => {
  assert.equal(euro(12.9), '12,90 €');
  assert.equal(euro(1234.5), '1.234,50 €');
  assert.equal(euro(0), '');
  assert.equal(greekDay('2026-12-11'), '11/12/2026');
  assert.equal(greekDay('2026-12-11T08:00:00Z'), '11/12/2026');
  assert.equal(greekDay('yesterday'), '');
  assert.equal(deliversToGreece(['GR']), true);
  assert.equal(deliversToGreece(['EU']), true);
  assert.equal(deliversToGreece(['WORLD']), true);
  assert.equal(deliversToGreece(['GB']), false);
  assert.equal(deliversToGreece([]), false);
});

test('which pages exist: newest week at /video/, older weeks by their Monday, gift pages only with GR\'s text and 8+ products', () => {
  assert.deepEqual(videoWeeks(WEEKS).map(w => w.week), ['2026-12-14', '2026-12-07']);
  assert.deepEqual(grPagePaths(WEEKS, [GIFT]), ['/video/', '/video/2026-12-07/', '/dora/vasilis/']);
  assert.equal(grPageFor('/video/', WEEKS, []).week.week, '2026-12-14');
  assert.deepEqual(grPageFor('/video/2026-12-14/', WEEKS, []), { kind: 'redirect', to: '/video/' });
  assert.equal(grPageFor('/video/2026-12-07/', WEEKS, []).canonical, '/video/2026-12-07/');
  assert.equal(grPageFor('/video/2026-12-15/', WEEKS, []), null);
  assert.equal(grPageFor('/dora/vasilis/', [], [GIFT]).kind, 'gift');
  // Not published: no intro, too few products, a bad address.
  assert.deepEqual(giftPages([{ ...GIFT, intro: '' }]), []);
  assert.deepEqual(giftPages([{ ...GIFT, items: GIFT.items.slice(0, GR_GIFT_MIN - 1) }]), []);
  assert.deepEqual(giftPages([{ ...GIFT, slug: 'Βασίλης' }]), []);
  assert.equal(grPageFor('/dora/giannis/', [], [GIFT]), null);
  // Nothing published yet: no address, nothing new in the map.
  assert.deepEqual(grPagePaths([], []), []);
});

test('the shipped lists are well formed (sites, ids, Mondays, Latin addresses)', () => {
  for (const w of GR_VIDEO_WEEKS) {
    assert.match(String(w.week), /^20\d\d-\d\d-\d\d$/);
    for (const it of w.items) { assert.ok(GR_PAGE_SITES[it.site], it.site); assert.ok(Number(it.id) > 0); }
  }
  for (const p of GR_GIFT_PAGES) {
    assert.match(String(p.slug), /^[a-z][a-z0-9-]{1,40}$/);
    for (const it of p.items) { assert.ok(GR_PAGE_SITES[it.site], it.site); assert.ok(Number(it.id) > 0); }
  }
  assert.equal(new Set(GR_GIFT_PAGES.map(p => p.slug)).size, GR_GIFT_PAGES.length);
});

test('products: only those that deliver to Greece, in euros, in stock, with a checked day; a gone one replaced by GR\'s search', async () => {
  const { fetcher, calls } = fakeSites({
    mgw: [
      product('mgw', 1), product('mgw', 2, { delivers_to: ['GB'] }), product('mgw', 3, { currency: 'GBP' }),
      product('mgw', 4, { stock_status: 'out_of_stock' }), product('mgw', 5, { checked_at: null }),
      product('mgw', 6, { product_url: 'https://mensgearworld.com/out/6' }),
      product('mgw', 50, { product_name: 'Δερμάτινα γάντια μαύρα', price: 45 }), product('mgw', 51, { product_name: 'Δερμάτινα γάντια καφέ', price: 90 })
    ]
  });
  const out = await listedProducts([
    { site: 'mgw', id: 1 }, { site: 'mgw', id: 2 }, { site: 'mgw', id: 3 }, { site: 'mgw', id: 4 }, { site: 'mgw', id: 5 },
    { site: 'mgw', id: 6 }, { site: 'mgw', id: 999, q: 'Δερμάτινα γάντια', max: 60 }, { site: 'mgw', id: 1 }, { site: 'xyz', id: 7 }
  ], fetcher);
  assert.deepEqual(out.map(x => x.product.id), [1, 50], 'only the good one, then the replacement within the price range, no repeats');
  const idsCall = calls.find(u => u.searchParams.has('ids'));
  assert.equal(idsCall.hostname, 'mensgearworld.com');
  assert.equal(idsCall.searchParams.get('ids'), '1,2,3,4,5,6,999', 'one call per site, each id once')
  assert.equal(idsCall.searchParams.get('deliver_to'), 'GR');
  assert.equal(idsCall.searchParams.get('badges'), '1');
  assert.equal(idsCall.searchParams.get('translate'), '0');
  // An older site that ignores ?ids= answers its usual list: nothing it did not ask for is taken.
  const old = await listedProducts([{ site: 'hgw', id: 7 }], async () => new Response(JSON.stringify({ products: [product('hgw', 8)] })));
  assert.deepEqual(old, []);
  // A site that does not answer: the product is left out, the page still renders.
  const down = await listedProducts([{ site: 'hgw', id: 7 }], async () => { throw new Error('timeout'); });
  assert.deepEqual(down, []);
});

const L107 = /\b(shop|shopping|cart|buy now|uk retailers|save \d+%|was £|official|partner|sale|lowest price|% off)\b|-\d+%|Ήταν\s*€|SALE|η χαμηλότερη τιμή|έκπτωση/i;
const linksOf = html => [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));

test('the gift page: Greek, its own address, GR\'s text, the products with € and «τιμή ελέγχου», links to the product pages in Greek', async () => {
  const { fetcher } = fakeSites({ mgw: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(id => product('mgw', id, { price: 10 + id, was_price: 77.7 })) });
  const html = await renderGrPage(grPageFor('/dora/vasilis/', [], [GIFT]), fetcher);
  // Manager, 11 Dec 2026: the link is product_url only (never affiliate_url or /out/), and was_price never on the page.
  assert.ok(!html.includes('/out/') && !html.includes('mensgearworld.com/out'), 'never affiliate_url');
  assert.ok(!/77[,.]7/.test(html), 'never was_price');
  assert.match(html, /<html lang="el-GR"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/gearworld\.gr\/dora\/vasilis\/">/);
  assert.match(html, /<meta name="robots" content="index,follow">/);
  assert.match(html, /<h1>Δώρο για τη γιορτή του Βασίλη<\/h1>/);
  assert.match(html, /Γιορτάζει: 1 Ιανουαρίου/);
  assert.match(html, /<p class="grp-lead">Πρώτη παράγραφος της GR\.<\/p>\s*<p class="grp-lead">Δεύτερη παράγραφος\.<\/p>/);
  assert.equal((html.match(/class="grp-card"/g) || []).length, 9);
  assert.match(html, /11,00 € <small>τιμή ελέγχου 11\/12\/2026<\/small>/);
  assert.match(html, /στέλνει στην Ελλάδα/);
  const links = linksOf(html);
  assert.ok(links.every(h => !/\/(out|go)\//i.test(h)), 'never /out/ or /go/');
  assert.ok(links.includes('https://mensgearworld.com/product/proion-1/?lang=el&via=hub'));
  assert.equal((html.match(/προμήθεια/g) || []).length, 1, 'the commission once, in the footer (L300)');
  assert.ok(/<footer[\s\S]*προμήθεια[\s\S]*<\/footer>/.test(html));
  assert.ok(!L107.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '').replace(/https?:\/\/[^"\s]+/g, '')), 'no L107 words');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld.inLanguage, 'el-GR');
  assert.equal(ld.mainEntity.itemListElement.length, 9);
  assert.equal(ld.mainEntity.itemListElement[0].url, 'https://mensgearworld.com/product/proion-1/?lang=el&via=hub');
  assert.ok(!/"offers"|"price"/.test(JSON.stringify(ld)), 'no prices in the structured data');
});

test('the video page: the newest week, its dates, the other weeks linked; empty → noindex with a short note', async () => {
  const { fetcher } = fakeSites({ wgw: [product('wgw', 11), product('wgw', 12), product('wgw', 21)] });
  const html = await renderGrPage(grPageFor('/video/', WEEKS, []), fetcher, WEEKS);
  assert.match(html, /<h1>Είδες στο βίντεο;<\/h1>/);
  assert.match(html, /εβδομάδας 14\/12 – 20\/12\/2026/);
  assert.match(html, /<link rel="canonical" href="https:\/\/gearworld\.gr\/video\/">/);
  assert.equal((html.match(/class="grp-card"/g) || []).length, 2);
  assert.match(html, /<a href="\/video\/2026-12-07\/">07\/12 – 13\/12\/2026<\/a>/);
  const none = await renderGrPage(grPageFor('/video/', WEEKS, []), async () => new Response('{}', { status: 500 }), WEEKS);
  assert.match(none, /<meta name="robots" content="noindex,follow">/);
  assert.match(none, /ανανεώνονται/);
});

test('the answer: only on gearworld.gr, GET and HEAD, one copy an hour, the newest week has one address', async () => {
  const { fetcher, calls } = fakeSites({ mgw: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(id => product('mgw', id)), wgw: [product('wgw', 11)] });
  const store = new Map();
  const cache = { match: async k => (store.has(k.url) ? new Response(store.get(k.url)) : undefined), put: async (k, r) => { store.set(k.url, await r.text()); } };
  const opts = { weeks: WEEKS, gifts: [GIFT], fetcher, cache };
  const get = (url, method = 'GET') => new Request(url, { method });
  assert.equal(await grPageResponse(get('https://gearworldhub.com/dora/vasilis/'), {}, null, false, opts), null);
  assert.equal(await grPageResponse(get('https://gearworld.gr/dora/vasilis/', 'POST'), {}, null, true, opts), null);
  assert.equal(await grPageResponse(get('https://gearworld.gr/about/'), {}, null, true, opts), null);
  const pending = [];
  const a = await grPageResponse(get('https://gearworld.gr/dora/vasilis/'), {}, { waitUntil: p => pending.push(p) }, true, opts);
  await Promise.all(pending);
  assert.equal(a.status, 200);
  assert.match(a.headers.get('Content-Type'), /text\/html/);
  assert.equal(a.headers.get('Content-Language'), 'el-GR');
  const n = calls.length;
  const b = await grPageResponse(get('https://gearworld.gr/dora/vasilis/'), {}, { waitUntil: p => p }, true, opts);
  assert.equal(await b.text(), await a.text());
  assert.equal(calls.length, n, 'the second answer comes from the copy');
  const h = await grPageResponse(get('https://gearworld.gr/dora/vasilis/', 'HEAD'), {}, null, true, opts);
  assert.equal(h.status, 200);
  assert.equal(await h.text(), '');
  const r = await grPageResponse(get('https://gearworld.gr/video/2026-12-14/'), {}, null, true, opts);
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('Location'), 'https://gearworld.gr/video/');
});

test('product page links keep the site and add ?lang=el', () => {
  assert.equal(productPageLink({ product_url: 'https://homegearworld.com/product/lampa-5/' }), 'https://homegearworld.com/product/lampa-5/?lang=el&via=hub'); // L375
});

test('the Hub Worker: no page yet → gearworld.gr/video/ is not one of these pages, and the map has the 7 Greek pages', async () => {
  const PUB = 'sites/gwh/public';
  const ASSETS = { fetch: async req => {
    let f = `${PUB}${new URL(req.url).pathname}`;
    if (f.endsWith('/')) f += 'index.html';
    return existsSync(f) ? new Response(readFileSync(f), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : new Response('Not found', { status: 404 });
  } };
  if (!GR_VIDEO_WEEKS.length && !GR_GIFT_PAGES.length) {
    const req = new Request('https://gearworld.gr/dora/vasilis/', { headers: { 'User-Agent': 'Mozilla/5.0' } });
    Object.defineProperty(req, 'cf', { value: { country: 'GR' } });
    const r = await hub.fetch(req, { ASSETS }, { waitUntil: p => p });
    assert.notEqual(r.headers.get('Content-Language'), 'el-GR');
    assert.equal((grSitemapXml().match(/<loc>/g) || []).length, 7);
  } else {
    for (const p of grPagePaths()) assert.ok(grSitemapXml().includes(`<loc>https://gearworld.gr${p}</loc>`), p);
  }
});

test('the Hub release tool takes gr-pages.js with the other server files (worker.js imports it)', () => {
  const ps = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.match(ps, /\$newFiles = @\([^)]*'gr-pages\.js'[^)]*\)/);
  assert.match(ps, /'gr-pages\.js'\s+= 'νέο αρχείο \(L302\)/);
  assert.match(readFileSync('sites/gwh/worker.js', 'utf8'), /from "\.\/gr-pages\.js"/);
});
