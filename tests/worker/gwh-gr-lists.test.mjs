// L309 (GR → 4, 11-13 Dec 2026): the first lists of GR (tab «GR → 4» of the plan): 4 name-day pages and the week of
// 7 Dec of «Είδες στο βίντεο», with GR's rule for a replacement (same subcategory, not below half the price), GR's tips
// and the wishes with a copy button. The share tags and the Greek page from the server are chat 1's (L305).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GR_GIFT_PAGES, GR_VIDEO_WEEKS, giftPages, videoWeeks, grPagePaths, listedProducts, renderGrPage, grPageFor, splitWish, GR_PAGE_SITES, GR_VIDEO_MAX, GR_GIFT_MAX } from '../../sites/gwh/gr-pages.js';
import { readFileSync, existsSync } from 'node:fs';

const BANNED = /\b(shop|shopping|cart|buy now|uk retailers|save \d+%|was £|official|partner|sale|lowest price|% off)\b/i;

test('L309: the copy script is served (allowlist, L04)', () => {
  const allow = readFileSync('sites/gwh/public-allowlist.txt', 'utf8').split(/\r?\n/);
  assert.ok(allow.includes('gr-copy.js'));
  assert.ok(existsSync('sites/gwh/public/gr-copy.js'));
  assert.match(readFileSync('tools/gwh-hub-v2.ps1', 'utf8'), /\$newFiles = @\([^)]*'gr-lists\.js'[^)]*\)/);
});

test('L309: GR\'s first lists are published: 4 name-day pages and the week of 7 Dec 2026', () => {
  // L350 (21 Dec 2026): /dora/fotis/ of GR · Manager (tab «GR → 4», 17 and 19 Dec) before Γιάννης.
  assert.deepEqual(giftPages().map(p => p.slug), ['vasilis', 'fotis', 'giannis', 'antonis', 'thanasis', 'tasos', 'grigoris', 'christos', 'stefanos']); // L410: 4 of January
  for (const p of GR_GIFT_PAGES) {
    assert.ok(p.items.length >= 8 && p.items.length <= GR_GIFT_MAX, p.slug);
    assert.ok(p.description.length <= 155, `${p.slug}: description for Google`);
    assert.match(p.title, /^Δώρο για τη γιορτή του .+ \(\d{1,2} [Α-Ωα-ωάέήίόύώ]+\)$/);
    assert.ok(p.wishes.length >= 3 && p.choose.length >= 3);
    for (const it of p.items) {
      assert.ok(GR_PAGE_SITES[it.site] && it.id > 0 && it.q && it.max > 0 && it.min > 0 && it.min < it.max && it.sub, `${p.slug} ${it.id}`);
    }
    assert.ok(!BANNED.test(JSON.stringify(p)), p.slug);
  }
  // L351 (21 Dec 2026): GR · Social's week of 21-27 Dec, 91 products; the week of 14 Dec moves to /video/2026-12-14/.
  // L381 (26 Dec 2026): GR's week of 28 Dec (33) and the week of 21 Dec with GR's changes of 25 and 26 Dec (99).
  assert.deepEqual(videoWeeks().map(w => [w.week, w.items.length]), [['2027-01-04', 84], ['2026-12-28', 36], ['2026-12-21', 99], ['2026-12-14', 42], ['2026-12-07', 15]]);
  for (const w of GR_VIDEO_WEEKS) for (const it of w.items) assert.ok(GR_PAGE_SITES[it.site] && it.id > 0 && it.q && it.max > 0 && it.min > 0 && it.min < it.max && it.sub, `${w.week} ${it.id}`);
  assert.deepEqual(grPagePaths(), ['/video/', '/video/2026-12-28/', '/video/2026-12-21/', '/video/2026-12-14/', '/video/2026-12-07/', '/dora/vasilis/', '/dora/fotis/', '/dora/giannis/', '/dora/antonis/', '/dora/thanasis/', '/dora/tasos/', '/dora/grigoris/', '/dora/christos/', '/dora/stefanos/']);
  // L350: GR · Manager's changes of 19 Dec: christos without the trimmer and the car polish, vasilis without the trimmer.
  const ids = slug => GR_GIFT_PAGES.find(p => p.slug === slug).items.map(it => it.id);
  assert.ok(ids('christos').includes(888293) && ids('christos').includes(155796) && !ids('christos').includes(299482) && !ids('christos').includes(462963));
  assert.ok(ids('vasilis').includes(212381) && !ids('vasilis').includes(299496));
  assert.equal(ids('fotis').length, 14); // L390: 3 products of the posts of 6 Jan
  // L351: all 91 fit on the page (GR_VIDEO_MAX 96), GR's order kept, no product twice.
  const w21 = GR_VIDEO_WEEKS.find(w => w.week === '2026-12-21');
  assert.ok(GR_VIDEO_MAX >= w21.items.length);
  assert.equal(new Set(w21.items.map(it => `${it.site}:${it.id}`)).size, 99);
  assert.deepEqual(w21.items.slice(0, 2).map(it => it.id), [1897207, 1523924]);
});

test('L309: a replacement comes from the same subcategory and never below half the price (GR, 11 Dec 2026)', async () => {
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

test('L309: a name-day page: title with the date, heading without it, GR\'s tips, wishes with a copy button', async () => {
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

test('L381: GR\'s changes of 25 and 26 Dec, the week of 28 Dec, and each week on /video/ only from its Monday (Athens)', () => {
  const week = d => GR_VIDEO_WEEKS.find(w => w.week === d).items.map(it => it.id);
  const w21 = week('2026-12-21');
  assert.ok(!w21.includes(90312) && !w21.includes(823998) && w21.includes(89923) && w21.includes(309914) && w21.includes(258650));
  for (const id of [347512, 823936, 2187358, 136213, 148738, 771089, 465732, 507546]) assert.ok(w21.includes(id), `Τα κόλπα της Κατερίνας ${id}`);
  assert.equal(w21.indexOf(89923), 52, 'the new beanie in the old one\'s place');
  assert.deepEqual(w21.slice(w21.indexOf(258650) + 1, w21.indexOf(258650) + 9), [347512, 823936, 2187358, 136213, 148738, 771089, 465732, 507546]);
  const w28 = GR_VIDEO_WEEKS.find(w => w.week === '2026-12-28');
  const ids28 = w28.items.map(it => it.id);
  assert.ok(!ids28.includes(671429) && ids28.includes(664456) && !ids28.includes(1150547) && ids28.includes(2801662));
  assert.equal(w28.items.find(it => it.id === 684316).max, 105);
  assert.deepEqual(ids28.slice(0, 5), [824051, 375319, 410662, 228827, 2801662], 'L390: the vasilopita of 30 Dec first');
  assert.deepEqual(ids28.slice(-6), [152901, 1058095, 268102, 271128, 211599, 291252]);
  assert.equal(new Set(w28.items.map(it => `${it.site}:${it.id}`)).size, 36);
  assert.ok(GR_VIDEO_MAX >= 99 && !BANNED.test(JSON.stringify(w28)));
  // Sunday 27 Dec 23:59 in Athens (21:59 UTC): /video/ is still the week of 21 Dec, the week of 28 Dec is nowhere.
  const sun = Date.parse('2026-12-27T21:59:00Z');
  assert.equal(videoWeeks(GR_VIDEO_WEEKS, sun)[0].week, '2026-12-21');
  assert.ok(!videoWeeks(GR_VIDEO_WEEKS, sun).some(w => w.week === '2026-12-28'));
  // Monday 28 Dec 00:00 in Athens (22:00 UTC on Sunday): the new week is /video/, the week of 21 Dec moves to its address.
  const mon = Date.parse('2026-12-27T22:00:00Z');
  assert.deepEqual(videoWeeks(GR_VIDEO_WEEKS, mon).map(w => w.week).slice(0, 2), ['2026-12-28', '2026-12-21']);
});

test('L381: /dora/stefanos/ and /dora/christos/ no longer ask to order before Christmas (GR · Social, GR · Ελεγκτής, 26 Dec 2026)', () => {
  for (const slug of ['stefanos', 'christos']) assert.ok(!/πριν από τα Χριστούγεννα/.test(JSON.stringify(GR_GIFT_PAGES.find(x => x.slug === slug))), slug);
  assert.ok(GR_GIFT_PAGES.find(x => x.slug === 'stefanos').intro.includes('δες στο κατάστημα πότε φτάνει η παραγγελία'));
  assert.ok(GR_GIFT_PAGES.find(x => x.slug === 'christos').intro.includes('Τις μέρες των γιορτών οι αποστολές αργούν περισσότερο'));
});

test('L390: the week of 4 Jan only from its Monday, 84 products of its 28 videos (L410), and 3 more ideas for Φώτης and Γιάννης', () => {
  const w = GR_VIDEO_WEEKS.find(x => x.week === '2027-01-04');
  const ids = w.items.map(it => it.id);
  assert.equal(new Set(w.items.map(it => `${it.site}:${it.id}`)).size, 84);
  // L410: 21 (28 Dec) and 63 (30 Dec) of GR. Who saw a video finds on /video/ what it showed, so the two of L390 are back.
  for (const id of [681069, 2033675, 824671, 80949, 588584, 257366]) assert.ok(ids.includes(id), String(id));
  assert.ok(!BANNED.test(JSON.stringify(w)));
  assert.equal(videoWeeks(GR_VIDEO_WEEKS, Date.parse('2027-01-03T21:59:00Z'))[0].week, '2026-12-28');
  assert.equal(videoWeeks(GR_VIDEO_WEEKS, Date.parse('2027-01-03T22:00:00Z'))[0].week, '2027-01-04');
  for (const [slug, first] of [['fotis', [506017, 472111, 345996]], ['giannis', [211702, 109527, 201236]]]) {
    const p = GR_GIFT_PAGES.find(x => x.slug === slug);
    assert.equal(p.items.length, 14);
    assert.equal(new Set(p.items.map(it => `${it.site}:${it.id}`)).size, 14);
    assert.deepEqual(p.items.slice(0, 3).map(it => it.id), first);
    assert.ok(/14 ιδέες/.test(p.intro) && !/11 ιδέες/.test(p.intro + p.description), slug);
  }
});
