// Discount codes and the offer bar (lessons L32).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../../src/engine.js';
import { activePromos, barPromo, ukToday } from '../../src/lib/promos.js';
import { PROMOS, promosFor, AWIN_PUBLISHER_ID } from '../../promos/promos.js';
import tgw from '../../sites/tgw/site.config.js';

// Days counted on the UK calendar, not as 24-hour steps: on the day the clocks go back (25 Oct 2026, 23:00-24:00 UTC)
// "now minus 24 hours" is still the same UK date, and an offer that ended yesterday looked like it ends today.
const TODAY = ukToday(Date.now());
const day = offset => { const d = new Date(`${TODAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };

// A copy of TGW with offers dated around today, so the tests do not depend on the calendar.
function siteWith(promos) {
  return { ...tgw, promos };
}
const base = { retailer: 'Joybuy', slug: 'joybuy', awinMid: 123932, currency: 'GBP', url: 'https://www.joybuy.co.uk/campaign/x', sites: ['TGW'] };
const live = { ...base, id: 'joybuy-live', kind: 'code', campaign: 'Halloween', code: 'halloween', off: 4, minSpend: 20, bar: '🎃', start: day(-1), end: day(5) };
const later = { ...base, id: 'joybuy-later', kind: 'code', campaign: 'Halloween', code: 'later', off: 5, minSpend: 30, start: day(3), end: day(9) };
const ended = { ...base, id: 'joybuy-ended', kind: 'code', campaign: 'Halloween', code: 'ended', off: 5, minSpend: 30, start: day(-9), end: day(-1) };
const sale = { ...base, id: 'joybuy-sale', kind: 'sale', campaign: 'Baby', start: day(0), end: day(0) };

function fakeDb() {
  const rows = [];
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => { rows.push({ sql, args }); return { meta: {} }; }, first: async () => null, all: async () => ({ results: [] }) });
  return { rows, prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.all())) };
}
const ctx = { waitUntil: p => p };
const get = (worker, path, env, headers = {}) =>
  worker.fetch(new Request(`https://technologygearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test', ...headers } }), env, ctx);

test('only offers that run today are shown; codes first; the last day still counts', () => {
  const site = siteWith([sale, ended, later, live]);
  assert.deepEqual(activePromos(site).map(p => p.id), ['joybuy-live', 'joybuy-sale']);
  assert.equal(barPromo(site).id, 'joybuy-live');
  assert.equal(barPromo(siteWith([ended, later])), null);
  assert.deepEqual(activePromos(siteWith([{ ...live, end: '' }])), [], 'an offer without an end date is never shown');
});

test('the promos data: every entry has an end date, an Awin advertiser id and a known landing page', () => {
  // Each retailer's own site, the landing page its email gave (lessons L32; Tooled Up and My Tool Shed since L114; Angel
  // Barocco since L186; iHoverboard's UK shop since L196).
  const HOMES = { Joybuy: /^https:\/\/www\.joybuy\.co\.uk\//, 'Tooled Up': /^https:\/\/www\.tooled-up\.com\//, 'My Tool Shed': /^https:\/\/www\.mytoolshed\.co\.uk\//,
    'Angel Barocco': /^https:\/\/www\.angelbarocco\.com\//, iHoverboard: /^https:\/\/www\.ihoverboard\.co\.uk\//,
    'PlayPress Toys UK': /^https:\/\/www\.playpresstoys\.com\//, 'Weird Fish UK': /^https:\/\/www\.weirdfish\.co\.uk\//,
    // 8 Dec 2026: the landing pages of their Awin emails (Olight's email had none: its UK store).
    'Ecovacs UK': /^https:\/\/www\.ecovacs\.com\/uk\//, 'Olight UK': /^https:\/\/uk\.olight\.com\//, 'Jowissa UK': /^https:\/\/www\.jowissa\.com\//,
    Omlet: /^https:\/\/www\.omlet\.co\.uk\//, 'Petlibro UK': /^https:\/\/uk\.petlibro\.com\//,
    // 9 Dec 2026 (L290): a Linkwise programme, its Greek home page.
    'iQueens GR': /^https:\/\/www\.iqueens\.gr\//,
    // 16 Dec 2026 (L324): the shops' own home pages (the emails gave none), as the products' retailer names say.
    'AutoPartsToys US': /^https:\/\/www\.autopartstoys\.com\//, VO: /^https:\/\/vo\.clothing\//, 'Notino GR': /^https:\/\/www\.notino\.gr\//,
    'NORMA24 DE': /^https:\/\/www\.norma24\.de\//, MojoFun: /^https:\/\/mojofun\.co\.uk\//, 'TOBROS GR': /^https:\/\/tobros\.gr\//,
    // 17 Dec 2026 (L330).
    'ESR DE': /^https:\/\/eu\.esrtech\.com\//, 'Bonne et Filou': /^https:\/\/bonneetfilou\.com\//, 'Dream Pairs': /^https:\/\/www\.dreampairs\.com\//,
    // 18 Dec 2026 (L335): Bensons' mattresses page, EMP's page of its Awin email.
    'Bensons for Beds': /^https:\/\/www\.bensonsforbeds\.co\.uk\//, 'EMP UK': /^https:\/\/www\.emp\.co\.uk\//,
    // 21 Dec 2026 (L346): a Linkwise programme, the shop's home page (the email gave none), as its products' links say.
    'Parabita GR': /^https:\/\/parabita\.com\//,
    // 22 Dec 2026 (offer #167): the shop's home page (its email gave asviva.de/sale, a page of the L107 words).
    'AsVIVA DE': /^https:\/\/www\.asviva\.de\//,
    // 24 Dec 2026 (L372): the pages of the emails; AliExpress and Spartoo gave a link of their own or none: the front page.
    // 30 Dec 2026 (offers #135, #216, #218): the pages of their emails.
    Easylife: /^https:\/\/www\.easylife\.co\.uk\/$/, 'Sunber Hair US': /^https:\/\/www\.sunberhair\.com\/$/, 'Klaiyi Hair US': /^https:\/\/www\.klaiyihair\.com\/$/,
    'ARIEL Bath US': /^https:\/\/www\.arielbath\.com\/$/,
    'Kaiia the Label': /^https:\/\/www\.kaiiathelabel\.com\//, 'AliExpress UK': /^https:\/\/www\.aliexpress\.com\/$/,
    'Spartoo GR': /^https:\/\/www\.spartoo\.gr\/$/, '365Rider DE': /^https:\/\/www\.365rider\.com\// };
  for (const p of PROMOS) {
    assert.match(p.end, /^\d{4}-\d{2}-\d{2}$/, p.id);
    assert.ok(HOMES[p.retailer], `${p.id}: a retailer with a known landing page`);
    // An Awin advertiser id, a Linkwise programme (L290) or an Adtraction tracking host (L335) with no Awin id at all.
    const network = p.network === 'linkwise' ? p.linkwiseProgramme > 0 && p.awinMid === undefined
      : p.network === 'adtraction' ? /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(p.adtractionHost || '') && p.awinMid === undefined
        : p.network === 'rakuten' ? p.rakutenMid > 0 && p.awinMid === undefined // L383
          : p.network === undefined && p.awinMid > 0;
    assert.ok(network && HOMES[p.retailer].test(p.url), p.id);
    assert.ok(p.source, `${p.id}: source of the offer`);
  }
  assert.equal(new Set(PROMOS.map(p => p.id)).size, PROMOS.length, 'ids are unique');
  // The four Joybuy Halloween codes were removed on 9/11/2026 (lessons L107): no Halloween code in November.
  // The only TGW code since then: ESR DE's MRCH20 of 17 Dec 2026 (L330, Christmas, approved), and AliExpress UK's six of 25-28 Dec (L372).
  assert.deepEqual(promosFor('TGW').filter(p => p.kind === 'code' && p.retailer !== 'AliExpress UK').map(p => p.code), ['MRCH20', 'HPNY15', 'HPNY20']);
  assert.ok(!PROMOS.some(p => /halloween/i.test(`${p.id} ${p.code || ''} ${p.campaign}`) || p.bar === '🎃'));
  const joy = PROMOS.find(p => p.id === 'joybuy-joy-day');
  assert.deepEqual([joy.kind, joy.off, joy.minSpend, joy.start, joy.end, joy.sites.join(), joy.code, joy.bar], ['coupon', 15, 99, '2026-10-26', '2026-10-31', 'TGW', undefined, undefined],
    'Joy Day (Awin email of 26 Oct, approved 28 Oct): TGW only, no code, no bar, until 31 Oct');
  assert.ok(promosFor('KGW').some(p => p.campaign === 'Baby') && !promosFor('TGW').some(p => p.campaign === 'Baby'));
  assert.equal(AWIN_PUBLISHER_ID, 3057233);
});

test('bar on every page, codes page, retailer page, and the sitemap lists them', async () => {
  const worker = createWorker(siteWith([live, sale, ended]));
  const env = { DB: fakeDb() };
  const info = await (await get(worker, '/about/', env)).text();
  assert.match(info, /class="promo-bar"/);
  // The retailer name and the code stay untranslated, each in its own translate="no" span (lessons L103). The terms are
  // the retailer's, after "Terms set by <retailer>:" as in the code cards (11 Dec 2026, L107 list: until then
  // "Joybuy: £4 off £20+ with code halloween").
  assert.match(info, /<span data-i18n="Terms set by \{0\}:" data-i18n-0="Joybuy" data-i18n-keep="0">Terms set by <span translate="no">Joybuy<\/span>:<\/span> <span data-i18n="\{0\} off when you spend \{1\}" data-i18n-0="£4" data-i18n-1="£20">£4 off when you spend £20<\/span>\s*<span class="promo-bar-code">· <span data-i18n="Code">Code<\/span> <strong translate="no">halloween<\/strong><\/span>/);
  assert.ok(!/with code|\+ with/.test(info), 'no "with code" line in the bar');
  assert.match(info, /href="\/discount-codes\/joybuy\/"/);
  const page = await (await get(worker, '/discount-codes/joybuy/', env)).text();
  assert.match(page, /<meta name="robots" content="index,follow">/);
  assert.match(page, /<strong translate="no">halloween<\/strong>/);
  assert.match(page, /Valid until/);
  // A retailer's campaign says "Campaign by Joybuy" and its name: no percentage, saving or "sale" (lessons L107; 10 Dec
  // 2026, L107 words, chat 2: until then "Joybuy sale" under "Sales and campaigns").
  assert.match(page, /<span data-i18n="Campaign by \{0\}" data-i18n-0="Joybuy" data-i18n-keep="0">Campaign by <span translate="no">Joybuy<\/span><\/span>/);
  assert.match(page, /<h2><span data-i18n="Retailer campaigns">Retailer campaigns<\/span><\/h2>/);
  // A code's terms are the retailer's, in the card's normal text: never a big "£4 off" headline.
  assert.match(page, /<p class="promo-offer"><span class="promo-terms-label"><span data-i18n="Terms set by \{0\}:" data-i18n-0="Joybuy" data-i18n-keep="0">Terms set by <span translate="no">Joybuy<\/span>:<\/span><\/span> <span data-i18n="\{0\} off \{1\}"|<p class="promo-offer"><span class="promo-terms-label"><span data-i18n="Terms set by \{0\}:" data-i18n-0="Joybuy" data-i18n-keep="0">Terms set by <span translate="no">Joybuy<\/span>:<\/span><\/span> <span data-i18n="\{0\} off (when you spend \{1\}|your order)"/);
  assert.ok(!/\b(sales?|deals?|best)\b/i.test(page.replace(/<[^>]+>/g, ' ').replace(/rel="sponsored[^"]*"/g, '')), 'no "sale", "deal" or "best" in the page text');
  assert.ok(!/% off|up to \d|Save \d/i.test(page), 'no percentage or saving');
  assert.ok(!page.includes('ended'), 'expired code not shown');
  assert.match(page, /href="\/go\/joybuy-live" rel="sponsored nofollow/);
  assert.match(page, /data-copy="halloween"/);
  assert.ok(!/awin1\.com/.test(page), 'no direct affiliate links in the page');
  const index = await (await get(worker, '/discount-codes/', env)).text();
  assert.match(index, /Discount codes and offers/);
  const map = await (await get(worker, '/sitemap-static.xml', env)).text();
  assert.ok(map.includes('/discount-codes/joybuy/'));
  const robots = await (await get(worker, '/robots.txt', env)).text();
  assert.match(robots, /Disallow: \/go\//);
  assert.equal((await get(worker, '/discount-codes/unknown-shop/', env)).status, 404);
  assert.equal((await get(worker, '/discount-codes', env)).status, 301);
});

test('/go/<id> is an Awin deep link with our publisher id and clickref, and is recorded', async () => {
  const worker = createWorker(siteWith([live]));
  const env = { DB: fakeDb() };
  const r = await get(worker, '/go/joybuy-live', env, { referer: 'https://technologygearworld.com/discount-codes/joybuy/' });
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get('location'));
  assert.equal(loc.origin + loc.pathname, 'https://www.awin1.com/cread.php');
  assert.equal(loc.searchParams.get('awinmid'), '123932');
  assert.equal(loc.searchParams.get('awinaffid'), '3057233');
  assert.equal(loc.searchParams.get('clickref'), 'tgw-promo-joybuy-live');
  assert.equal(loc.searchParams.get('ued'), 'https://www.joybuy.co.uk/campaign/x');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.equal(env.DB.rows.length, 1);
  assert.ok(env.DB.rows[0].args.includes('tgw-promo-joybuy-live'));
  assert.equal((await get(worker, '/go/nope', env)).status, 404);
});

test('when all offers have ended: no bar, and the codes page says so and is noindex', async () => {
  const worker = createWorker(siteWith([ended]));
  const env = { DB: fakeDb() };
  const info = await (await get(worker, '/about/', env)).text();
  assert.ok(!/promo-bar/.test(info));
  assert.ok(!/href="\/discount-codes\/"/.test(info), 'no footer link');
  const page = await (await get(worker, '/discount-codes/joybuy/', env)).text();
  assert.match(page, /No codes right now/);
  assert.match(page, /noindex/);
  const map = await (await get(worker, '/sitemap-static.xml', env)).text();
  assert.ok(!map.includes('/discount-codes/'));
});

test('a retailer campaign (kind sale) shows only "Campaign by <retailer>" and its name; one with a percentage or an extra saving is not shown (L107)', async () => {
  const household = { ...base, id: 'joybuy-household', kind: 'sale', campaign: 'Household & Cleaning', start: day(-1), end: day(3) };
  const worker = createWorker(siteWith([household]));
  const page = await (await get(worker, '/discount-codes/joybuy/', { DB: fakeDb() })).text();
  assert.match(page, /data-i18n="Household &amp; Cleaning"/);
  assert.match(page, /data-i18n="Campaign by \{0\}"/);
  assert.ok(!/data-i18n="\{0\} sale"|Sales and campaigns|promo-terms-label/.test(page), 'no "sale" and no terms line on a campaign');
  assert.ok(!/% off|when you spend|every Thursday/.test(page), 'no figure we cannot check');
  assert.ok(!/&lt;span/.test(page), 'no escaped HTML');
  // The old shape (upTo, extraOff): not complete any more, so it never shows.
  assert.equal(activePromos(siteWith([{ ...household, upTo: 60 }, { ...household, id: 'x', extraOff: 5, extraMin: 20 }])).length, 0);
  // And the real promos.js has no percentage or saving on a sale.
  for (const p of PROMOS.filter(x => x.kind === 'sale')) assert.ok(!('upTo' in p) && !('extraOff' in p), p.id);
});

test('a coupon (money off, no code to type): after the codes, before the sales, with no code box and its own /go/ link', async () => {
  const coupon = { ...base, id: 'joybuy-joy-day', kind: 'coupon', campaign: 'Joy Day', off: 15, minSpend: 99, start: day(-1), end: day(2) };
  const site = siteWith([sale, coupon, live]);
  assert.deepEqual(activePromos(site).map(p => p.id), ['joybuy-live', 'joybuy-joy-day', 'joybuy-sale']);
  assert.deepEqual(activePromos(siteWith([{ ...coupon, off: 0 }])), [], 'a coupon without an amount is never shown');
  const worker = createWorker(siteWith([coupon]));
  const page = await (await get(worker, '/discount-codes/joybuy/', { DB: fakeDb() })).text();
  assert.match(page, /data-i18n="Joy Day"/);
  assert.match(page, /£15 off when you spend £99/);
  assert.match(page, /href="\/go\/joybuy-joy-day"/);
  assert.ok(!/promo-code-card|btn-copy/.test(page), 'no code to copy');
  const bar = await (await get(createWorker(siteWith([{ ...coupon, bar: '🎮' }])), '/about/', { DB: fakeDb() })).text();
  assert.match(bar, /Terms set by <span translate="no">Joybuy<\/span>:<\/span> <span data-i18n="\{0\} off when you spend \{1\}" data-i18n-0="£15" data-i18n-1="£99">£15 off when you spend £99<\/span>/);
  assert.ok(!/promo-bar-code/.test(bar), 'a coupon has no code to show');
  assert.ok(!/undefined/.test(bar));
});

test('L186: a code with the retailer\'s own percentage: "10% off your order" with no minimum, "15% off when you spend £50" with one', async () => {
  const pct = { ...base, id: 'joybuy-pct', kind: 'code', campaign: 'Black Friday', code: 'EARLYBF10', pct: 10, minSpend: 0, start: day(-1), end: day(2) };
  const min = { ...pct, id: 'joybuy-pct-min', code: 'EIN15', pct: 15, minSpend: 50 };
  const worker = createWorker(siteWith([pct, min]));
  const page = await (await get(worker, '/discount-codes/joybuy/', { DB: fakeDb() })).text();
  assert.match(page, /data-i18n="\{0\} off your order" data-i18n-0="10%">10% off your order</);
  assert.match(page, /data-i18n="\{0\} off when you spend \{1\}" data-i18n-0="15%" data-i18n-1="£50">15% off when you spend £50</);
  // The description (the search result) names the codes and their end dates, never "n% off" (10 Dec 2026, L107 words).
  const desc = page.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.match(desc, /EARLYBF10 \(until \d{1,2} [A-Z][a-z]{2} 20\d\d\)/, desc);
  assert.match(desc, /EIN15 \(until \d{1,2} [A-Z][a-z]{2} 20\d\d\)/, desc);
  assert.match(desc, /Joybuy sets the terms of each code\./, desc);
  assert.ok(!/% off|off £/.test(desc), desc);
  assert.match(page, /<span class="promo-terms-label"><span data-i18n="Terms set by \{0\}:"[^>]*>Terms set by <span translate="no">Joybuy<\/span>:<\/span><\/span> <span data-i18n="\{0\} off your order"/, 'the terms, labelled as the retailer\'s');
  assert.ok(!/undefined|NaN|£0/.test(page), 'no empty amount and no "£0" minimum');
  const bar = await (await get(createWorker(siteWith([{ ...pct, bar: '🎁' }])), '/about/', { DB: fakeDb() })).text();
  assert.match(bar, /Terms set by <span translate="no">Joybuy<\/span>:<\/span> <span data-i18n="\{0\} off your order" data-i18n-0="10%">10% off your order<\/span>\s*<span class="promo-bar-code">· <span data-i18n="Code">Code<\/span> <strong translate="no">EARLYBF10<\/strong><\/span>/);
  assert.ok(!/undefined|NaN/.test(bar));
});

test('L186: Angel Barocco EARLYBF10 is what the email of 11 Nov 2026 says, on WGW only, until 21 Nov 2026, with no bar', () => {
  const ab = PROMOS.filter(p => p.retailer === 'Angel Barocco');
  assert.deepEqual(ab.map(p => [p.id, p.slug, p.awinMid, p.kind, p.code, p.pct, p.minSpend, p.off, p.currency, p.start, p.end, p.sites.join(), p.url, p.bar]),
    [['angel-barocco-earlybf10', 'angel-barocco', 70252, 'code', 'EARLYBF10', 10, 0, undefined, 'GBP', '2026-11-11', '2026-11-21', 'WGW', 'https://www.angelbarocco.com/', undefined]]);
  assert.match(ab[0].source, /^Awin email "Angel Barocco \(70252\): Early Access Black Friday is live: EARLYBF10", received 11 Nov 2026/);
  assert.ok(!PROMOS.some(p => p.code === 'BFCM20'), 'BFCM20 not before 22 Nov 2026 (the retailer asked)');
});

test('L187: EIN15PCDD (Tooled Up, My Tool Shed) and the Joybuy Black Friday coupons are what the emails of 16 and 17 Nov 2026 say (EIN15PCDD ended early on 23 Dec 2026: last day 22 Dec)', () => {
  const rows = PROMOS.filter(p => p.code === 'EIN15PCDD' || /^joybuy-bf-/.test(p.id))
    .map(p => [p.id, p.kind, p.code, p.pct, p.off, p.minSpend, p.start, p.end, p.sites.join(), p.url, p.campaign, p.bar]);
  const JOY = 'https://www.joybuy.co.uk/campaign/active/2NtPpZpkV1c8jJk4UL6tXcxWfsvM';
  assert.deepEqual(rows, [
    ['tooled-up-ein15pcdd', 'code', 'EIN15PCDD', 15, undefined, 50, '2026-11-16', '2026-12-22', 'CGW,AGW',
      'https://www.tooled-up.com/save-15-percent-on-einhell-products/landing/320/', 'Einhell', undefined],
    ['my-tool-shed-ein15pcdd', 'code', 'EIN15PCDD', 15, undefined, 50, '2026-11-16', '2026-12-22', 'CGW,GGW',
      'https://www.mytoolshed.co.uk/save-15-percent-on-einhell-products/landing/320/', 'Einhell', undefined],
    ['joybuy-bf-10-off-59', 'coupon', undefined, undefined, 10, 59, '2026-11-16', '2026-11-30', 'HGW,KGW,PGW,TGW,WGW', JOY, 'Black Friday', undefined],
    ['joybuy-bf-40-off-199', 'coupon', undefined, undefined, 40, 199, '2026-11-16', '2026-11-30', 'HGW,KGW,PGW,TGW,WGW', JOY, 'Black Friday', undefined]
  ]);
  for (const p of PROMOS.filter(x => x.code === 'EIN15PCDD' || /^joybuy-bf-/.test(x.id))) {
    assert.match(p.source, /received 1[67] Nov 2026 \(owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18\/11: 11,12,13», 18 Nov 2026\)$/, p.id);
  }
});

test('L196: a code for one product line says the line, never "your order" (iHoverboard on BGW)', async () => {
  const ih = PROMOS.filter(p => p.retailer === 'iHoverboard');
  assert.deepEqual(ih.map(p => [p.code, p.pct, p.on || '', p.start, p.end, p.sites.join()]), [
    ['BF8%', 8, '', '2026-11-18', '2026-11-30', 'BGW'],
    ['12%H1Q4', 12, 'H1, H2', '2024-10-17', '2029-12-31', 'BGW'],
    ['15%iK1S', 15, 'iK1S', '2026-11-17', '2027-01-31', 'BGW'],
    ['F7Ultra100', 15, 'F7Ultra', '2026-10-16', '2027-03-31', 'BGW']], 'the Awin email of 18 Nov 2026; not 10%iK3Pro (German shop)');
  assert.ok(ih.every(p => p.awinMid === 35810 && p.url.startsWith('https://www.ihoverboard.co.uk/')));
  const { offersIndexPage } = await import('../../src/pages/offers.js');
  const site = { ...(await import('../../sites/bgw/site.config.js')).default };
  site.promos = ih;
  const html = String(offersIndexPage(site, Date.parse('2026-11-19T12:00:00Z')).body || offersIndexPage(site, Date.parse('2026-11-19T12:00:00Z')));
  assert.match(html, /8% off your order/);
  assert.match(html, /15% off <span translate="no">iK1S<\/span>/);
  assert.match(html, /12% off <span translate="no">H1, H2<\/span>/);
  assert.ok(!/15% off your order|12% off your order/.test(html), 'a code for one line never says "your order"');
});

test('1 Dec 2026: PLAY10 (PlayPress, KGW) and XMAS20 (Weird Fish, MGW) are what the Awin emails of 30 Nov and 1 Dec 2026 say', async () => {
  const play = PROMOS.find(p => p.id === 'playpress-play10');
  assert.deepEqual([play.retailer, play.awinMid, play.code, play.pct, play.minSpend, play.currency, play.start, play.end, play.sites.join(), play.on, play.bar],
    ['PlayPress Toys UK', 101445, 'PLAY10', 10, 30, 'GBP', '2026-11-30', '2026-12-31', 'KGW', undefined, undefined]);
  const fish = PROMOS.find(p => p.id === 'weird-fish-xmas20');
  assert.deepEqual([fish.retailer, fish.awinMid, fish.code, fish.pct, fish.minSpend, fish.currency, fish.start, fish.end, fish.sites.join(), fish.on, fish.bar],
    ['Weird Fish UK', 6069, 'XMAS20', 20, 0, 'GBP', '2026-12-01', '2026-12-25', 'MGW', 'reduced items', undefined]);
  // The phrase of 1 Dec 2026 never came; the owner approved both with the others on 8 Dec 2026 (offers tracker #40, #45).
  for (const p of [play, fish]) assert.ok(/ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 8\/12: 38,40,41,45,48,58/.test(p.source), `${p.id}: the owner's approval in its source`);
  // The cards as a visitor sees them on 2 Dec 2026: the minimum in pounds, the reduced items, never "your order" or "sale".
  const at = Date.parse('2026-12-02T12:00:00Z');
  const playSite = { ...tgw, code: 'KGW', promos: promosFor('KGW') };
  const fishSite = { ...tgw, code: 'MGW', promos: promosFor('MGW') };
  assert.ok(activePromos(playSite, at).some(p => p.id === 'playpress-play10'));
  assert.ok(activePromos(fishSite, at).some(p => p.id === 'weird-fish-xmas20'));
  assert.ok(!activePromos(fishSite, Date.parse('2026-12-26T12:00:00Z')).some(p => p.id === 'weird-fish-xmas20'), 'XMAS20 ends on 25 Dec');
  assert.ok(!/\bsale\b/i.test(`${fish.campaign} ${fish.on}`), 'no "sale" on the card (L107)');
});

test('8 Dec 2026: ROBOT5, 10TORCH, 1212 and JOLLY10 are what the Awin emails say, each on the site of its retailer, with no bar', async () => {
  const rows = ['ecovacs-robot5', 'olight-10torch', 'jowissa-1212', 'omlet-jolly10'].map(id => PROMOS.find(p => p.id === id))
    .map(p => [p.retailer, p.awinMid, p.code, p.pct, p.minSpend, p.on, p.start, p.end, p.sites.join(), p.campaign, p.bar]);
  assert.deepEqual(rows, [
    ['Ecovacs UK', 30761, 'ROBOT5', 5, 0, undefined, '2026-12-07', '2026-12-31', 'HGW', 'Christmas', undefined],
    ['Olight UK', 19285, '10TORCH', 10, 0, 'full-price items', '2026-11-27', '2026-12-20', 'SGW', '', undefined],
    ['Jowissa UK', 59933, '1212', 12, 0, 'eligible products', '2026-12-09', '2026-12-21', 'MGW', 'Christmas', undefined],
    ['Omlet', 76702, 'JOLLY10', 10, 0, 'all but chicken feeders and drinkers', '2026-12-07', '2026-12-17', 'ZGW', 'Christmas', undefined]]);
  for (const id of ['ecovacs-robot5', 'olight-10torch', 'jowissa-1212', 'omlet-jolly10']) {
    assert.match(PROMOS.find(p => p.id === id).source, /\(offers tracker #\d+; owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 8\/12: 38,40,41,45,48,58», 8 Dec 2026\)$/, id);
  }
  const at = s => Date.parse(`${s}T12:00:00Z`);
  const mgw = { ...tgw, code: 'MGW', promos: promosFor('MGW') };
  assert.ok(!activePromos(mgw, at('2026-12-08')).some(p => p.code === '1212'), 'Jowissa: not before 9 Dec (the email: not active before then)');
  assert.ok(activePromos(mgw, at('2026-12-09')).some(p => p.code === '1212'));
  assert.ok(!activePromos(mgw, at('2026-12-22')).some(p => p.code === '1212'));
  const zgw = { ...tgw, code: 'ZGW', promos: promosFor('ZGW') };
  assert.ok(activePromos(zgw, at('2026-12-17')).some(p => p.code === 'JOLLY10') && !activePromos(zgw, at('2026-12-18')).some(p => p.code === 'JOLLY10'));
  // The cards: the products a code is for, never "your order" for those; no campaign line for Olight (a Black Friday
  // email: "Black Friday" in December would look stale, L107); no "sale" or "deals" anywhere.
  const { offersIndexPage } = await import('../../src/pages/offers.js');
  const page = async (dir, code) => {
    const site = { ...(await import(`../../sites/${dir}/site.config.js`)).default };
    site.promos = promosFor(code);
    const r = offersIndexPage(site, at('2026-12-10'));
    return String(r.body || r);
  };
  const sgw = await page('sgw', 'SGW');
  assert.match(sgw, /10% off <span translate="no">full-price items<\/span>/);
  assert.ok(!/promo-campaign/.test(sgw.slice(sgw.indexOf('10TORCH') - 600, sgw.indexOf('10TORCH'))), 'Olight: no campaign line');
  const pets = await page('zgw', 'ZGW');
  assert.match(pets, /10% off <span translate="no">all but chicken feeders and drinkers<\/span>/);
  const home = await page('hgw', 'HGW');
  assert.match(home, /5% off your order/);
  // (HGW's page has Joybuy's campaigns: "Campaign by Joybuy" under "Retailer campaigns" since 10 Dec 2026.)
  for (const html of [sgw, pets, home]) assert.ok(!/\b(sales?|deals?|best)\b/i.test(html.replace(/<[^>]+>/g, ' ')), 'no "sale", "deals" or "best" (L107)');
});
