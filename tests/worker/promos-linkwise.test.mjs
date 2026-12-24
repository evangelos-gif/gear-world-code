// Lessons L290: a discount code of a Linkwise programme, for the Greek view only (iQueens GR QNSFLASH10 on Women's Gear
// World, offers tracker #62, owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 9/12: 62», 9 Dec 2026). Source: the Linkwise email of
// 9 Dec 2026 "New coupon & New banners (iQueens, The Brands Store)": "Extra έκπτωση -10% σε επιλεγμένα προϊόντα! ·
// QNSFLASH10 · 16/12/2026 22:00" (Greek time = 20:00 UK).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PROMOS, promosFor } from '../../promos/promos.js';
import { activePromos, ukToday } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { linkwiseDeepLink } from '../../src/lib/network-subids.js';
import { createWorker } from '../../src/engine.js';
import { PROGRAMMES } from '../../tools/import-rules/lib/linkwise-programmes.mjs';
import { LINKWISE_GR } from '../../sites/wgw/linkwise-gr.js';
import wgw from '../../sites/wgw/site.config.js';

const at = iso => Date.parse(iso);
const IQ = PROMOS.find(p => p.id === 'iqueens-qnsflash10');
// A made-up Linkwise publisher code, too short to look like a real one (the L199 guard): ours is never in the repository (L226).
const FAKE_CD = 'CD123';
const PRODUCT_LINK = `https://go.linkwi.se/z/14111-0/${FAKE_CD}/?lnkurl=https%3A%2F%2Fwww.iqueens.gr%2Fel%2F-%2F1-bag.html`;

test('L290: QNSFLASH10 is what the Linkwise email of 9 Dec 2026 says, on WGW only, Linkwise, no Awin id, no bar', () => {
  assert.ok(IQ, 'the code is in promos.js');
  assert.deepEqual(
    [IQ.retailer, IQ.slug, IQ.network, IQ.linkwiseProgramme, IQ.awinMid, IQ.kind, IQ.code, IQ.pct, IQ.minSpend, IQ.off, IQ.currency,
      IQ.start, IQ.end, IQ.until, IQ.sites.join(), IQ.url, IQ.on, IQ.campaign, IQ.bar],
    ['iQueens GR', 'iqueens', 'linkwise', 14111, undefined, 'code', 'QNSFLASH10', 10, 0, undefined, 'EUR',
      '2026-12-09', '2026-12-16', '2026-12-16T20:00:00Z', 'WGW', 'https://www.iqueens.gr/', 'selected products', '', undefined]);
  assert.match(IQ.source, /^Linkwise email "New coupon & New banners \(iQueens, The Brands Store\)", received 9 Dec 2026 .*«ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 9\/12: 62»/);
  // The programme and the shop are the ones of the import (the retailer name is the products' one, the view finds it by it).
  assert.ok(PROGRAMMES.some(p => p.id === IQ.linkwiseProgramme && p.name === 'iQueens' && p.site === 'wgw'));
  assert.deepEqual(LINKWISE_GR.retailers[IQ.retailer], ['GR'], 'iQueens GR delivers to Greece only');
  // Since 16 Dec 2026 (L324) Notino GR's CHRISTMAS and iQueens GR's 10QNSOFF too.
  // L346 (21 Dec 2026): Parabita GR FREE, the fourth Linkwise code of WGW.
  assert.deepEqual(promosFor('WGW').filter(p => p.network === 'linkwise').map(p => p.id), ['iqueens-qnsflash10', 'notino-christmas', 'iqueens-10qnsoff', 'parabita-free', 'spartoo-5jm26gr']);
  for (const code of ['AGW', 'BGW', 'CGW', 'GGW', 'HGW', 'KGW', 'MGW', 'PGW', 'SGW', 'TGW', 'VGW', 'ZGW']) assert.ok(!promosFor(code).some(p => p.id === IQ.id), code);
  // Our Linkwise code is never written in promos.js (lessons L226): /go/ takes it from the products' own links.
  assert.ok(!/\bCD\d{3,}\b|go\.linkwi\.se/.test(readFileSync('promos/promos.js', 'utf8')));
  // The end moment is the last day, 22:00 in Greece = 20:00 in the UK (December: UTC).
  assert.equal(ukToday(at(IQ.until) - 1), IQ.end);
});

test('L290: the code shows only in the Greek view of WGW, from 9 Dec 2026 until 16 Dec 2026 20:00 UK', () => {
  const ids = (cc, when) => activePromos(wgw, at(when), viewFor(wgw, cc, at(when))).map(p => p.id);
  assert.ok(ids('GR', '2026-12-09T08:00:00Z').includes(IQ.id), 'Greece, the first day');
  assert.ok(ids('GR', '2026-12-16T19:59:00Z').includes(IQ.id), 'Greece, 21:59 Greek time on the last day');
  assert.ok(!ids('GR', '2026-12-16T20:00:00Z').includes(IQ.id), 'gone at 22:00 Greek time');
  assert.ok(!ids('GR', '2026-12-08T23:00:00Z').includes(IQ.id), 'not before 9 Dec (UK day)');
  for (const cc of ['GB', 'US', 'CY', 'DE', 'NL', 'JP', 'AL', '']) {
    assert.ok(!ids(cc, '2026-12-10T12:00:00Z').includes(IQ.id), `not in the view of ${cc || 'an unknown country'}`);
  }
  // A code with an end moment that is not a time never shows (a typing mistake stays off the site).
  const bad = { ...wgw, promos: [{ ...IQ, until: 'tomorrow' }] };
  assert.deepEqual(activePromos(bad, at('2026-12-10T12:00:00Z'), viewFor(bad, 'GR')), []);
});

test('L290: the Linkwise deep link keeps the programme and the publisher code of the product link, with the landing page', () => {
  const u = linkwiseDeepLink(PRODUCT_LINK, 14111, 'https://www.iqueens.gr/');
  assert.equal(u.toString(), `https://go.linkwi.se/z/14111-0/${FAKE_CD}/?lnkurl=https%3A%2F%2Fwww.iqueens.gr%2F`);
  assert.equal(linkwiseDeepLink(PRODUCT_LINK, 13292, 'https://www.iqueens.gr/'), null, 'another programme');
  assert.equal(linkwiseDeepLink('https://go.linkwi.se.evil.com/z/14111-0/CD1/', 14111, 'https://www.iqueens.gr/'), null, 'not Linkwise');
  assert.equal(linkwiseDeepLink('https://www.awin1.com/cread.php?awinmid=1', 14111, 'https://www.iqueens.gr/'), null, 'an Awin link');
  assert.equal(linkwiseDeepLink(PRODUCT_LINK, 14111, 'http://www.iqueens.gr/'), null, 'the landing page must be https');
  assert.equal(linkwiseDeepLink(PRODUCT_LINK, 14111, 'javascript:alert(1)'), null);
  assert.equal(linkwiseDeepLink('', 14111, 'https://www.iqueens.gr/'), null, 'no product link');
  assert.equal(linkwiseDeepLink('https://go.linkwi.se/z/14111-0/', 14111, 'https://www.iqueens.gr/'), null, 'no publisher code');
});

// WGW with the code running around the real day (the engine reads the real clock), and a database whose only product
// link is the iQueens one (when asked for it).
const DAY = ukToday();
const dayFrom = n => { const d = new Date(`${DAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const running = { ...wgw, promos: [{ ...IQ, start: dayFrom(-1), end: dayFrom(5), until: undefined }] };
function db(link = PRODUCT_LINK) {
  const rows = [];
  const asked = [];
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { rows.push({ sql, args }); return { meta: {} }; },
    first: async () => {
      if (!/affiliate_url LIKE/.test(sql)) return null;
      asked.push(args);
      return link && args[0] === 'iQueens GR' && args[1] === 'https://go.linkwi.se/z/14111-%' ? { affiliate_url: link } : null;
    },
    all: async () => ({ results: [] })
  });
  return { rows, asked, prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.all())) };
}
async function get(path, country, env) {
  const req = new Request(`https://${wgw.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test', referer: `https://${wgw.domain}/discount-codes/iqueens/` } });
  if (country) Object.defineProperty(req, 'cf', { value: { country } });
  return createWorker(running).fetch(req, env, { waitUntil: p => p });
}

test('L290: /go/ in the Greek view is the Linkwise deep link with our subid1, never Awin, and the click is recorded', async () => {
  const env = { DB: db(), FX_FETCH: async () => new Response('[]') };
  const r = await get('/go/iqueens-qnsflash10', 'GR', env);
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get('location'));
  assert.equal(loc.origin + loc.pathname, `https://go.linkwi.se/z/14111-0/${FAKE_CD}/`);
  assert.equal(loc.searchParams.get('lnkurl'), 'https://www.iqueens.gr/');
  assert.equal(loc.searchParams.get('subid1'), 'wgw-promo-iqueens-qnsflash10');
  assert.ok(!/awin1\.com|awinmid/i.test(loc.toString()), 'never an Awin link');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.deepEqual(env.DB.asked, [['iQueens GR', 'https://go.linkwi.se/z/14111-%']], 'one product link of the programme, by the retailer name');
  assert.equal(env.DB.rows.filter(x => /INSERT INTO affiliate_clicks/.test(x.sql)).length, 1, 'the click is recorded');
  assert.ok(!env.DB.rows.some(x => x.args.some(a => a === undefined)), 'no empty value sent to D1');
});

test('L290: /go/ outside the Greek view, or with no iQueens product left, goes to the codes page, never to the retailer', async () => {
  for (const cc of ['GB', 'US', 'CY', 'DE', '']) {
    const env = { DB: db() };
    const r = await get('/go/iqueens-qnsflash10', cc, env);
    assert.equal(r.status, 302, cc);
    assert.equal(r.headers.get('location'), `https://${wgw.domain}/discount-codes/iqueens/`, cc || 'unknown');
    assert.equal(env.DB.rows.length, 0, `${cc}: no click`);
  }
  const env = { DB: db('') };
  const r = await get('/go/iqueens-qnsflash10', 'GR', env);
  assert.equal(r.headers.get('location'), `https://${wgw.domain}/discount-codes/iqueens/`, 'no product link: the codes page');
  assert.equal(env.DB.rows.length, 0, 'no click');
  // A product link of another programme or another host is never used.
  for (const other of ['https://go.linkwi.se/z/13292-0/CD123/?lnkurl=x', 'https://www.iqueens.gr/el/']) {
    const e = { DB: db(other) };
    const o = await get('/go/iqueens-qnsflash10', 'GR', e);
    assert.equal(o.headers.get('location'), `https://${wgw.domain}/discount-codes/iqueens/`, other);
  }
});

test('L290: the codes page in the Greek view has the card, "10% off selected products" in the dictionaries, never "your order"', async () => {
  const env = { DB: db(), FX_FETCH: async () => new Response('[]') };
  const html = await (await get('/discount-codes/iqueens/', 'GR', env)).text();
  assert.match(html, /<strong translate="no">QNSFLASH10<\/strong>/);
  assert.match(html, /<span data-i18n="\{0\} off selected products" data-i18n-0="10%">10% off selected products<\/span>/);
  assert.ok(!/your order|when you spend/.test(html), 'a code for selected products never says "your order"');
  assert.match(html, /href="\/go\/iqueens-qnsflash10" rel="sponsored nofollow noopener"/);
  assert.ok(!/go\.linkwi\.se|CD\d{3,}/.test(html), 'no Linkwise link or code in the page: /go/ only');
  const uk = await (await get('/discount-codes/', 'GB', { DB: db() })).text();
  assert.ok(!uk.includes('QNSFLASH10') && !uk.includes('iQueens'), 'never in the UK view');
  // The text in every dictionary of the 13 sites, with its placeholder, with no shop or sale words (lessons L107).
  const BAD = /shop|cart|sale\b|deal|official|partner|κατάστημ|αγορ|καλάθι|προσφορ|επίσημ|συνεργ/i;
  let n = 0;
  for (const dir of readdirSync('sites')) {
    let files = [];
    try { files = readdirSync(`sites/${dir}/public/assets/i18n`); } catch { continue; }
    for (const f of files) {
      const d = JSON.parse(readFileSync(`sites/${dir}/public/assets/i18n/${f}`, 'utf8').replace(/^﻿/, ''));
      const t = d['{0} off selected products'];
      assert.ok(typeof t === 'string' && t.includes('{0}') && !/\{[1-9]\}/.test(t) && !BAD.test(t), `${dir}/${f}: "${t}"`);
      n++;
    }
  }
  assert.equal(n, 143);
  const el = JSON.parse(readFileSync('sites/wgw/public/assets/i18n/el-GR.json', 'utf8'));
  assert.equal(el['{0} off selected products'], '{0} έκπτωση σε επιλεγμένα προϊόντα');
});
