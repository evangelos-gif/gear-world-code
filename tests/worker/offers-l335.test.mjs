// L335 (18 Dec 2026): the offers the owner approved on 18 Dec 2026 («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/12: 127,128», chat 3):
// Bensons for Beds MATTS10 on Home Gear World, an Adtraction programme, from Sunday 20 Dec 17:00 to Monday 21 Dec 09:00 UK
// time (the new `from`), and EMP UK BOXINGDAY20 on Men's Gear World on 26 Dec 2026 only; both for the UK view only.
// Also: /go/ reads one product link through the retailer index on the older sites (`+is_active`), never all active rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PROMOS, promosFor } from '../../promos/promos.js';
import { activePromos, ukToday } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { adtractionDeepLink, networkOfLink } from '../../src/lib/network-subids.js';
import { createWorker } from '../../src/engine.js';

const site = async code => (await import(pathToFileURL(`sites/${code}/site.config.js`).href)).default;
const at = iso => Date.parse(iso);
const codesIn = (s, cc, now) => activePromos(s, now, viewFor(s, cc)).map(p => p.id);
const BENSONS = PROMOS.find(p => p.id === 'bensons-matts10');
const EMP = PROMOS.find(p => p.id === 'emp-boxingday20');
// A made-up Adtraction channel, too short to look like a real one: ours is never in the repository.
const PRODUCT_LINK = 'https://ion.bensonsforbeds.co.uk/t/t?a=1500&as=123&t=2&tk=1&cupa_sku=X1&fid=3302&url=https://www.bensonsforbeds.co.uk/products/x/B1/';

test('L335: MATTS10 and BOXINGDAY20 are what the emails of 17 Dec 2026 say, with the owner\'s phrase as their source', () => {
  const want = {
    'bensons-matts10': { retailer: 'Bensons for Beds', slug: 'bensons-for-beds', network: 'adtraction', adtractionHost: 'ion.bensonsforbeds.co.uk',
      awinMid: undefined, sites: ['HGW'], countries: ['GB'], kind: 'code', code: 'MATTS10', pct: 10, minSpend: 0, off: undefined, campaign: '',
      on: 'mattresses, with your old mattress recycled at no charge', currency: 'GBP', url: 'https://www.bensonsforbeds.co.uk/mattresses/',
      start: '2026-12-20', end: '2026-12-21', from: '2026-12-20T17:00:00Z', until: '2026-12-21T09:00:00Z', bar: undefined },
    'emp-boxingday20': { retailer: 'EMP UK', slug: 'emp', awinMid: 11298, network: undefined, sites: ['MGW'], countries: ['GB'], kind: 'code',
      code: 'BOXINGDAY20', pct: 20, minSpend: 49.99, campaign: 'Boxing Day', currency: 'GBP', url: 'https://www.emp.co.uk/clothing-accessories/',
      on: 'almost everything when you spend £49.99 or more (not books, media, tickets, vouchers, items with a donation or some bands)',
      start: '2026-12-26', end: '2026-12-26', from: undefined, until: undefined, bar: undefined }
  };
  for (const [id, w] of Object.entries(want)) {
    const p = PROMOS.find(x => x.id === id);
    assert.ok(p, id);
    for (const [k, v] of Object.entries(w)) assert.deepEqual(p[k], v, `${id} ${k}`);
    assert.match(p.source, /received 17 Dec 2026 \(offers #12[78]; owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18\/12: 127,128», 18 Dec 2026\)$/, id);
  }
  assert.match(BENSONS.source, /^Adtraction email "Bensons for Beds - New FLASH SALE this week - please update site"/);
  assert.match(EMP.source, /^Awin email "EMP UK \(11298\): EMP Deals: Vouchers, Discounts & Great Offers!"/);
  // Sunday 17:00 and Monday 09:00 UK time are those UTC moments in December, on the first and the last day.
  assert.equal(ukToday(at(BENSONS.from)), BENSONS.start);
  assert.equal(ukToday(at(BENSONS.until) - 1), BENSONS.end);
  // Only on the site of each retailer; the Hub's deals skip codes for some countries (tools/gwh-deals.mjs).
  for (const code of ['AGW', 'BGW', 'CGW', 'GGW', 'KGW', 'MGW', 'PGW', 'SGW', 'TGW', 'VGW', 'WGW', 'ZGW']) assert.ok(!promosFor(code).includes(BENSONS), code);
  for (const code of ['AGW', 'BGW', 'CGW', 'GGW', 'HGW', 'KGW', 'PGW', 'SGW', 'TGW', 'VGW', 'WGW', 'ZGW']) assert.ok(!promosFor(code).includes(EMP), code);
  // Our Adtraction channel is never written in promos.js: /go/ takes it from the products' own links.
  const src = readFileSync('promos/promos.js', 'utf8');
  assert.ok(!/[?&]as=\d|\/t\/t\?/.test(src));
  // Neutral words (lessons L103, L107): no sale, shop, free delivery or saving words of ours in the card texts.
  for (const p of [BENSONS, EMP]) assert.ok(!/\b(sale|shop|shopping|cart|official|partner|lowest|free|deal|was)\b|% off/i.test(`${p.on} ${p.campaign}`), p.id);
});

test('L335: MATTS10 shows in the UK view of HGW from Sunday 20 Dec 17:00 until Monday 21 Dec 09:00 UK time, and nowhere else', async () => {
  const hgw = await site('hgw');
  assert.ok(!codesIn(hgw, 'GB', at('2026-12-20T16:59:00Z')).includes(BENSONS.id), 'not before 17:00 on Sunday');
  assert.ok(!codesIn(hgw, 'GB', at('2026-12-19T18:00:00Z')).includes(BENSONS.id), 'not on Saturday');
  assert.ok(codesIn(hgw, 'GB', at('2026-12-20T17:00:00Z')).includes(BENSONS.id), 'Sunday 17:00');
  assert.ok(codesIn(hgw, 'GB', at('2026-12-21T08:59:00Z')).includes(BENSONS.id), 'Monday 08:59');
  assert.ok(!codesIn(hgw, 'GB', at('2026-12-21T09:00:00Z')).includes(BENSONS.id), 'gone at 09:00 on Monday');
  for (const cc of ['IE', 'DE', 'GR', 'US', 'NL', 'CY', 'CA']) assert.ok(!codesIn(hgw, cc, at('2026-12-20T20:00:00Z')).includes(BENSONS.id), cc);
  // An unknown country is not the UK: it shares the all view's cached copy with Canada and the rest (until 18 Dec 2026 a
  // code for some countries showed to it, and from that copy to them).
  assert.ok(!codesIn(hgw, '', at('2026-12-20T20:00:00Z')).includes(BENSONS.id), 'unknown country');
  assert.equal(viewFor(hgw, '').group, viewFor(hgw, 'CA').group);
  // A start moment that is not a time never shows (a typing mistake stays off the site).
  const bad = { ...hgw, promos: [{ ...BENSONS, from: 'Sunday' }] };
  assert.deepEqual(activePromos(bad, at('2026-12-20T20:00:00Z'), viewFor(bad, 'GB')), []);
});

test('L335: BOXINGDAY20 shows in the UK view of MGW on 26 Dec 2026 only', async () => {
  const mgw = await site('mgw');
  assert.ok(codesIn(mgw, 'GB', at('2026-12-26T00:00:00Z')).includes(EMP.id), '26 Dec, 00:00');
  assert.ok(codesIn(mgw, 'GB', at('2026-12-26T23:59:00Z')).includes(EMP.id), '26 Dec, 23:59');
  assert.ok(!codesIn(mgw, 'GB', at('2026-12-25T23:59:00Z')).includes(EMP.id), 'not on Christmas Day');
  assert.ok(!codesIn(mgw, 'GB', at('2026-12-27T00:00:00Z')).includes(EMP.id), 'gone on 27 Dec');
  for (const cc of ['IE', 'DE', 'GR', 'US', 'NL', 'CA', '']) assert.ok(!codesIn(mgw, cc, at('2026-12-26T12:00:00Z')).includes(EMP.id), cc || 'unknown');
});

test('L335: the Adtraction deep link keeps the ad, our channel and t/tk of the product link, with the landing page last', () => {
  const u = adtractionDeepLink(PRODUCT_LINK, 'ion.bensonsforbeds.co.uk', 'https://www.bensonsforbeds.co.uk/mattresses/');
  assert.equal(u.toString(), 'https://ion.bensonsforbeds.co.uk/t/t?a=1500&as=123&t=2&tk=1&url=https%3A%2F%2Fwww.bensonsforbeds.co.uk%2Fmattresses%2F');
  assert.equal(networkOfLink(u), 'adtraction');
  const land = 'https://www.bensonsforbeds.co.uk/mattresses/';
  assert.equal(adtractionDeepLink(PRODUCT_LINK, 'id.gardenchic.co.uk', land), null, 'another host');
  assert.equal(adtractionDeepLink(PRODUCT_LINK, 'ion.bensonsforbeds.co.uk', 'https://www.example.com/'), null, 'a landing page of another site');
  assert.equal(adtractionDeepLink(PRODUCT_LINK, 'ion.bensonsforbeds.co.uk', 'http://www.bensonsforbeds.co.uk/'), null, 'the landing page must be https');
  assert.equal(adtractionDeepLink(PRODUCT_LINK, 'ion.bensonsforbeds.co.uk', 'javascript:alert(1)'), null);
  assert.equal(adtractionDeepLink('', 'ion.bensonsforbeds.co.uk', land), null, 'no product link');
  assert.equal(adtractionDeepLink('https://ion.bensonsforbeds.co.uk/products/x/', 'ion.bensonsforbeds.co.uk', land), null, 'not a tracking link');
  assert.equal(adtractionDeepLink('https://ion.bensonsforbeds.co.uk.evil.com/t/t?a=1500&as=123', 'ion.bensonsforbeds.co.uk', land), null, 'not the host');
  assert.equal(adtractionDeepLink('https://www.awin1.com/cread.php?awinmid=1', 'ion.bensonsforbeds.co.uk', land), null, 'an Awin link');
});

// HGW with MATTS10 running around the real day (the engine reads the real clock), and a database whose only product
// link is the Bensons one (when asked for it).
const DAY = ukToday();
const dayFrom = n => { const d = new Date(`${DAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function db(link = PRODUCT_LINK) {
  const rows = [];
  const asked = [];
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { rows.push({ sql, args }); return { meta: {} }; },
    first: async () => {
      if (!/affiliate_url LIKE/.test(sql)) return null;
      asked.push({ sql, args });
      return link && args[0] === 'Bensons for Beds' && args[1] === 'https://ion.bensonsforbeds.co.uk/t/t?%' ? { affiliate_url: link } : null;
    },
    all: async () => ({ results: [] })
  });
  return { rows, asked, prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.all())) };
}
async function get(hgw, path, country, env) {
  const running = { ...hgw, promos: [{ ...BENSONS, start: dayFrom(-1), end: dayFrom(5), from: undefined, until: undefined }] };
  const req = new Request(`https://${hgw.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test', referer: `https://${hgw.domain}/discount-codes/bensons-for-beds/` } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return createWorker(running).fetch(req, env, { waitUntil: p => p });
}

test('L335: /go/ in the UK view is the Bensons tracking link with our epi, never Awin; one row read through the retailer index', async () => {
  const hgw = await site('hgw');
  const env = { DB: db(), FX_FETCH: async () => new Response('[]') };
  const r = await get(hgw, '/go/bensons-matts10', 'GB', env);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'),
    'https://ion.bensonsforbeds.co.uk/t/t?a=1500&as=123&t=2&tk=1&epi=hgw-promo-bensons-matts10&url=https%3A%2F%2Fwww.bensonsforbeds.co.uk%2Fmattresses%2F');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.equal(env.DB.asked.length, 1);
  assert.deepEqual(env.DB.asked[0].args, ['Bensons for Beds', 'https://ion.bensonsforbeds.co.uk/t/t?%']);
  // HGW is an older site: is_active and retailer are separate indexes there, and `+is_active` leaves the retailer one.
  assert.match(env.DB.asked[0].sql, /WHERE \+is_active = 1 AND retailer = \? AND affiliate_url LIKE \? LIMIT 1/);
  assert.equal(env.DB.rows.filter(x => /INSERT INTO affiliate_clicks/.test(x.sql)).length, 1, 'the click is recorded');
  assert.ok(!env.DB.rows.some(x => x.args.some(a => a === undefined)), 'no empty value sent to D1');
});

test('L335: /go/ outside the UK view, or with no Bensons product link left, goes to the codes page, never to the retailer', async () => {
  const hgw = await site('hgw');
  for (const cc of ['IE', 'DE', 'US', 'GR']) {
    const env = { DB: db() };
    const r = await get(hgw, '/go/bensons-matts10', cc, env);
    assert.equal(r.status, 302, cc);
    assert.match(r.headers.get('location'), /\/discount-codes\/bensons-for-beds\/$|\/discount-codes\/$/, cc);
    assert.ok(!/bensonsforbeds/.test(r.headers.get('location')), `${cc}: never the retailer`);
    assert.equal(env.DB.rows.length, 0, `${cc}: no click`);
  }
  for (const other of ['', 'https://id.gardenchic.co.uk/t/t?a=1500&as=123&t=2&tk=1', 'https://www.bensonsforbeds.co.uk/products/x/']) {
    const env = { DB: db(other) };
    const r = await get(hgw, '/go/bensons-matts10', 'GB', env);
    assert.equal(r.headers.get('location'), `https://${hgw.domain}/discount-codes/bensons-for-beds/`, other || 'no link');
    assert.equal(env.DB.rows.length, 0, 'no click');
  }
});

test('L335: the codes page in the UK view: the terms as Bensons gave them, the code, the /go/ button; no Adtraction link in the page', async () => {
  const hgw = await site('hgw');
  const html = await (await get(hgw, '/discount-codes/bensons-for-beds/', 'GB', { DB: db(), FX_FETCH: async () => new Response('[]') })).text();
  assert.match(html, /<strong translate="no">MATTS10<\/strong>/);
  assert.match(html, /10% off <span translate="no">mattresses, with your old mattress recycled at no charge<\/span>/);
  assert.match(html, /href="\/go\/bensons-matts10" rel="sponsored nofollow noopener"/);
  assert.ok(!/\/t\/t\?|ion\.bensonsforbeds/.test(html), 'no tracking link in the page: /go/ only');
});

test('L335: the Linkwise /go/ of the older sites reads through the retailer index too (MGW, Notino GR: 158,924 rows, 1.7 s before)', () => {
  const src = readFileSync('src/db.js', 'utf8');
  assert.match(src, /const active = LAYOUT\.legacy \? '\+is_active = 1' : 'is_active = 1';/);
  assert.match(src, /export async function linkwiseProductLink\(db, retailer, programme\) \{[^}]*return productLinkLike\(db, retailer, `https:\/\/go\.linkwi\.se\/z\/\$\{id\}-%`\);/);
  const lessons = readFileSync('docs/LESSONS.md', 'utf8');
  assert.match(lessons, /\| L335 \|/);
});
