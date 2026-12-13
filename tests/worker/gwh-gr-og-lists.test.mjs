// L305 (Manager, GR · Manager, 12 Dec 2026): the share tags (og:*) of gearworld.gr (Greek, GR's words) and of
// gearworldhub.com (English), from the server, with their pictures; the Greek Google Play badge on gearworld.gr; and the
// first lists of GR (tab «GR → 4»): 4 name-day pages and the week of 7 Dec of «Είδες στο βίντεο», with GR's rule for a
// replacement (same subcategory, not below half the price) and the wishes with a copy button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { GR_OG } from '../../sites/gwh/worker.js';
import { GR_GIFT_PAGES, GR_VIDEO_WEEKS, giftPages, videoWeeks, grPagePaths, listedProducts, renderGrPage, grPageFor, splitWish, GR_PAGE_SITES } from '../../sites/gwh/gr-pages.js';

const PUB = 'sites/gwh/public';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FACEBOOK = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const ASSETS = {
  fetch: async req => {
    let f = `${PUB}${new URL(req.url).pathname}`;
    if (f.endsWith('/')) f += 'index.html';
    if (!existsSync(f)) return new Response('Not found', { status: 404 });
    const type = f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': type } });
  }
};
async function home(url, ua = BROWSER, cc = 'GB') {
  const r = new Request(url, { headers: { 'User-Agent': ua } });
  Object.defineProperty(r, 'cf', { value: { country: cc } });
  const res = await hub.fetch(r, { ASSETS }, { waitUntil: p => p });
  return { res, text: await res.text() };
}
const og = (text, prop) => (text.match(new RegExp(`<meta (?:property|name)="${prop.replace(/[:]/g, '\\:')}" content="([^"]*)">`)) || [])[1];
const BANNED = /\b(shop|shopping|cart|buy now|uk retailers|save \d+%|was £|official|partner|sale|lowest price|% off)\b/i;

test('L305: gearworld.gr shares in Greek (GR\'s words), for the Facebook bot and for a browser alike', async () => {
  for (const ua of [FACEBOOK, BROWSER]) {
    const { res, text } = await home('https://gearworld.gr/', ua);
    assert.equal(res.status, 200);
    assert.equal(og(text, 'og:type'), 'website');
    assert.equal(og(text, 'og:site_name'), 'Gear World Ελλάδα');
    assert.equal(og(text, 'og:locale'), 'el_GR');
    assert.equal(og(text, 'og:url'), 'https://gearworld.gr/');
    assert.equal(og(text, 'og:title'), 'Gear World – Ιδέες για δώρα που στέλνουν στην Ελλάδα');
    assert.equal(og(text, 'og:description'), 'Ψάξε με λέξη, φωνή ή φωτογραφία. Τιμές σε € και πού θα τα βρεις.');
    assert.equal(og(text, 'og:image'), 'https://gearworld.gr/og-gr.jpg');
    assert.equal(og(text, 'og:image:width'), '1200');
    assert.equal(og(text, 'og:image:height'), '630');
    assert.equal(og(text, 'twitter:card'), 'summary_large_image');
    assert.equal((text.match(/property="og:title"/g) || []).length, 1, 'one og:title only');
    assert.ok(!text.includes('en_GB') && !text.includes('og-hub.jpg'), 'no English share tag left');
    assert.ok(text.includes('/play/google-play-el.png') && !text.includes('/play/google-play-en.png'), 'the Greek Google Play badge');
  }
  assert.ok(GR_OG.includes('og-gr.jpg'));
});

test('L305: gearworldhub.com shares in English and keeps its English badge', async () => {
  const { res, text } = await home('https://gearworldhub.com/', FACEBOOK, 'GB');
  assert.equal(res.status, 200);
  assert.equal(og(text, 'og:site_name'), 'Gear World Hub');
  assert.equal(og(text, 'og:locale'), 'en_GB');
  assert.equal(og(text, 'og:url'), 'https://gearworldhub.com/');
  assert.equal(og(text, 'og:title'), 'Gear World Hub – Gift ideas and useful finds');
  assert.equal(og(text, 'og:description'), 'Search every Gear World site by word, voice or photo. Prices and where to find them.');
  assert.equal(og(text, 'og:image'), 'https://gearworldhub.com/og-hub.jpg');
  assert.equal(og(text, 'og:image:width'), '1200');
  assert.equal(og(text, 'twitter:card'), 'summary_large_image');
  const block = (text.match(/<!-- GWH-OG-START[\s\S]*?<!-- GWH-OG-END -->/) || [''])[0];
  assert.ok(block && !/[Ͱ-Ͽ]/.test(block), 'no Greek in the English share tags');
  assert.ok(!BANNED.test(block));
  assert.ok(text.includes('/play/google-play-en.png'));
});

test('L305: the two share pictures are 1200×630 JPEGs, served (allowlist, L04), and so is the copy script', () => {
  const allow = readFileSync('sites/gwh/public-allowlist.txt', 'utf8').split(/\r?\n/);
  for (const name of ['og-gr.jpg', 'og-hub.jpg']) {
    const b = readFileSync(`${PUB}/${name}`);
    assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8);
    // The first SOF marker holds height and width.
    let i = 2, size = null;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xc3) { size = { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }; break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
    assert.deepEqual(size, { w: 1200, h: 630 }, name);
    assert.ok(allow.includes(name), `${name} in the allowlist`);
  }
  assert.ok(allow.includes('gr-copy.js'));
  assert.ok(existsSync(`${PUB}/gr-copy.js`));
});

test('L302: GR\'s first lists are published: 4 name-day pages and the week of 7 Dec 2026', () => {
  assert.deepEqual(giftPages().map(p => p.slug), ['vasilis', 'giannis', 'christos', 'stefanos']);
  for (const p of GR_GIFT_PAGES) {
    assert.ok(p.items.length >= 8 && p.items.length <= 12, p.slug);
    assert.ok(p.description.length <= 155, `${p.slug}: description for Google`);
    assert.match(p.title, /^Δώρο για τη γιορτή του .+ \(\d{1,2} [Α-Ωα-ωάέήίόύώ]+\)$/);
    assert.ok(p.wishes.length >= 3 && p.choose.length >= 3);
    for (const it of p.items) {
      assert.ok(GR_PAGE_SITES[it.site] && it.id > 0 && it.q && it.max > 0 && it.min > 0 && it.min < it.max && it.sub, `${p.slug} ${it.id}`);
    }
    assert.ok(!BANNED.test(JSON.stringify(p)), p.slug);
  }
  assert.deepEqual(videoWeeks().map(w => w.week), ['2026-12-07']);
  assert.equal(GR_VIDEO_WEEKS[0].items.length, 15);
  assert.deepEqual(grPagePaths(), ['/video/', '/dora/vasilis/', '/dora/giannis/', '/dora/christos/', '/dora/stefanos/']);
});

test('L302: a replacement comes from the same subcategory and never below half the price (GR, 11 Dec 2026)', async () => {
  const product = (id, sub, price, extra = {}) => ({ id, product_name: `Ρολόι ${id}`, retailer: 'Rundome GR', subcategory: sub, price, currency: 'EUR', stock_status: 'in_stock',
    image_url: 'https://img.test/a.jpg', delivers_to: ['GR'], checked_at: '2026-12-11', product_url: `https://sportygearworld.com/product/p-${id}/`, ...extra });
  const asked = [];
  const fetcher = async (url) => {
    const u = new URL(url);
    asked.push(u);
    if (u.searchParams.get('ids')) return new Response(JSON.stringify({ products: [] }));
    return new Response(JSON.stringify({ products: [product(2, 'Accessories', 9.9), product(3, 'Straps', 300), product(4, 'Accessories', 320)] }));
  };
  const out = await listedProducts([{ site: 'sgw', id: 1, q: 'Instinct Solar', max: 500, min: 200, sub: 'Accessories' }], fetcher);
  assert.deepEqual(out.map(x => x.product.id), [4], 'not the €9,90 strap, not another subcategory');
  const search = asked.find(u => u.searchParams.get('search'));
  assert.equal(search.searchParams.get('min'), '200');
  assert.equal(search.searchParams.get('max'), '500');
  const none = await listedProducts([{ site: 'sgw', id: 1, q: 'Instinct Solar', max: 500, min: 350, sub: 'Accessories' }], fetcher);
  assert.equal(none.length, 0, 'nothing fits: left out');
});

test('L302: a name-day page: title with the date, heading without it, GR\'s tips, wishes with a copy button', async () => {
  const route = grPageFor('/dora/vasilis/');
  const page = GR_GIFT_PAGES.find(p => p.slug === 'vasilis');
  const fetcher = async (url) => {
    const u = new URL(url);
    const ids = (u.searchParams.get('ids') || '').split(',').filter(Boolean).map(Number);
    const site = Object.keys(GR_PAGE_SITES).find(k => GR_PAGE_SITES[k] === u.hostname);
    const items = page.items.filter(it => it.site === site && ids.includes(it.id));
    return new Response(JSON.stringify({ products: items.map(it => ({ id: it.id, product_name: it.q, retailer: 'Spartoo GR', subcategory: it.sub, price: it.min * 2, currency: 'EUR',
      stock_status: 'in_stock', image_url: 'https://img.test/a.jpg', delivers_to: ['GR', 'CY'], checked_at: '2026-12-13', product_url: `https://${u.hostname}/product/x-${it.id}/` })) }));
  };
  const html = await renderGrPage(route, fetcher);
  assert.ok(html.includes('<title>Δώρο για τη γιορτή του Βασίλη (1 Ιανουαρίου) | Gear World</title>'));
  assert.ok(html.includes('<h1>Δώρο για τη γιορτή του Βασίλη</h1>'));
  assert.ok(html.includes('<h2>Πώς να διαλέξεις</h2>') && html.includes('<h2>Ευχές</h2>'));
  assert.equal((html.match(/class="grp-copy"/g) || []).length, page.wishes.length);
  assert.ok(html.includes('<span class="grp-wish-for">Για τη Βασιλική:</span>'));
  assert.ok(html.includes('data-copy="Χρόνια πολλά, Βάσω μου! Να λάμπεις όλη τη χρονιά, σαν τα λαμπάκια του δέντρου."'));
  assert.ok(html.includes('<script src="/gr-copy.js?v=20261213" defer></script>'));
  assert.match(html, /<meta name="robots" content="index,follow">/);
  assert.equal((html.match(/class="grp-card"/g) || []).length, page.items.length);
  assert.ok(!/\/(out|go)\//.test(html));
  assert.deepEqual(splitWish('«Χρόνια πολλά!»'), { label: '', wish: 'Χρόνια πολλά!' });
});
