// «Will it arrive before Christmas?» strip on the 13 sites (owner, 7 Dec 2026, lessons L284) and /deals/ in the
// sitemap only while it lists something (Search Console «Excluded by noindex tag», 7 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, withXmasStrip } from '../../src/engine.js';
import { useClock } from '../../src/lib/visibility.js';
import { sitemapStatic } from '../../src/seo.js';
import { XMAS_DATES, XMAS_COUNTRIES, XMAS_TEXTS, XMAS_FROM, XMAS_UNTIL, xmasStripHtml, xmasDates, xmasLink, xmasShown } from '../../src/lib/xmas-strip.js';
import { TEST_DAY } from './test-clock.mjs';
import config from '../../sites/agw/site.config.js';

const read = rel => readFileSync(rel, 'utf8');
const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const at = (iso) => Date.parse(iso);
const site = { code: 'AGW', domain: 'cargearworld.com' };

// The Hub page lives on the Hub's branch until the branches are joined for ALL UPDATES; from then on this test runs.
const HUB_PAGE = 'sites/gwh/public/christmas-delivery/index.html';
test('the dates are the ones of the Hub page, country by country', { skip: existsSync(HUB_PAGE) ? false : 'the Hub page is not on this branch yet' }, () => {
  const page = read(HUB_PAGE);
  const sections = [...page.matchAll(/<section class="gd-group xd-country" id="xd-[a-z]{2}" data-country="([A-Z]{2})"([\s\S]*?)<\/section>/g)];
  assert.ok(sections.length >= 10);
  assert.deepEqual(sections.map(s => s[1]), XMAS_COUNTRIES, 'the same countries, in the same order');
  for (const [, cc, body] of sections) {
    const dates = [...body.matchAll(/data-end="(\d{4}-\d\d-\d\d)"/g)].map(m => m[1]);
    assert.deepEqual(XMAS_DATES[cc] || [], dates, cc);
  }
});

test('shown from 9 Dec to the end of 24 Dec, London time', () => {
  assert.equal(xmasShown(at('2026-12-08T23:59:00Z')), false);
  assert.equal(xmasShown(XMAS_FROM), true);
  assert.equal(xmasShown(at('2026-12-24T23:59:00Z')), true);
  assert.equal(xmasShown(XMAS_UNTIL), false);
  assert.equal(xmasStripHtml(site, 'GB', at(`${TEST_DAY}T12:00:00Z`)), '', 'the test day of the other tests: nothing');
  assert.equal(xmasStripHtml(site, 'GB', XMAS_UNTIL), '');
});

test('only while the visitor\'s country has a date still to come; never in Greece or Cyprus; no plain line (chat 1, 7 Dec)', () => {
  const uk = xmasStripHtml(site, 'GB', at('2026-12-10T10:00:00Z'));
  assert.match(uk, /data-i18n="Christmas delivery in the UK: Royal Mail&#39;s last posting dates are \{0\} to \{1\}\. Check the retailer&#39;s own dates\."/);
  assert.match(uk, /data-i18n-0-date="2026-12-18"/);
  assert.match(uk, /data-i18n-1-date="2026-12-23"/);
  assert.deepEqual(xmasDates('GB', at('2026-12-21T23:59:00Z')), ['2026-12-21', '2026-12-23'], 'a date counts to the end of its day');
  assert.deepEqual(xmasDates('GB', at('2026-12-22T00:00:00Z')), ['2026-12-23']);
  assert.match(xmasStripHtml(site, 'GB', at('2026-12-22T09:00:00Z')), /data-i18n="Christmas delivery in the UK: Royal Mail&#39;s last posting date is \{0\}\./);
  assert.equal(xmasStripHtml(site, 'GB', at('2026-12-24T09:00:00Z')), '', 'after the last UK date (23 Dec): no strip');
  const ie = xmasStripHtml(site, 'IE', at('2026-12-10T10:00:00Z'));
  assert.match(ie, /data-i18n="Christmas delivery to \{0\}: Royal Mail&#39;s last posting date is \{1\}\./);
  assert.match(ie, /data-i18n-0-country="IE"/);
  assert.match(ie, /data-i18n-1-date="2026-12-15"/);
  assert.equal(xmasStripHtml(site, 'IE', at('2026-12-16T00:00:00Z')), '', 'Ireland after 15 Dec: no strip');
  // Greece and Cyprus: never the Royal Mail date from the UK (their visitors see mostly Greek retailers).
  for (const day of ['2026-12-09T08:00:00Z', '2026-12-09T20:00:00Z', '2026-12-12T10:00:00Z']) {
    assert.equal(xmasStripHtml(site, 'GR', at(day)), '', `GR ${day}`);
    assert.equal(xmasStripHtml(site, 'CY', at(day)), '', `CY ${day}`);
  }
  assert.deepEqual(xmasDates('GR', at('2026-12-09T08:00:00Z')), []);
  // A country of the page without dates (Italy), one the page does not have (Norway), none: no strip.
  for (const cc of ['IT', 'AT', 'PL', 'NO', '']) assert.equal(xmasStripHtml(site, cc, at('2026-12-10T10:00:00Z')), '', cc);
  assert.ok(!XMAS_TEXTS.some(k => /by country/.test(k)), 'no plain line text any more');
});

test('the link: always the Hub page, counted with utm_campaign=xmas-delivery, opened on the visitor\'s country', () => {
  const html = xmasStripHtml(site, 'IE', at('2026-12-10T10:00:00Z'));
  assert.match(html, /href="https:\/\/gearworldhub\.com\/christmas-delivery\/\?utm_source=agw&amp;utm_medium=strip&amp;utm_campaign=xmas-delivery#c-ie"/);
  assert.equal(xmasLink(site, 'NO'), 'https://gearworldhub.com/christmas-delivery/?utm_source=agw&utm_medium=strip&utm_campaign=xmas-delivery');
  assert.ok(!/\/(out|go)\//.test(html));
  // Still, thin, closable: no animation, a × that the site script shows, a note for screen readers.
  assert.match(html, /^<div class="xmas-strip" data-xmas-strip role="note">/);
  assert.match(html, /<button type="button" class="xmas-close" data-xmas-close aria-label="Close" hidden>/);
});

test('L107: none of the words the network never uses, in English and in every language of every site', () => {
  const banned = /\b(shop|shopping|cart|buy now|free delivery|we deliver|deals?|sale|official|partner|lowest price|% off)\b/i;
  for (const k of XMAS_TEXTS) assert.ok(!banned.test(k), k);
  for (const s of SITES) {
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`).filter(f => f.endsWith('.json'))) {
      const d = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      for (const k of XMAS_TEXTS) {
        assert.ok(typeof d[k] === 'string' && d[k].trim(), `${s} ${f}: ${k}`);
        assert.deepEqual((d[k].match(/\{\d\}/g) || []).sort(), (k.match(/\{\d\}/g) || []).sort(), `${s} ${f}: placeholders`);
        assert.ok(d[k].includes('Royal Mail'), `${s} ${f}: Royal Mail kept`);
      }
      for (const gone of ["Christmas delivery: last posting dates by country. Check the retailer's own dates."]) {
        assert.ok(!(gone in d), `${s} ${f}: no plain line`);
      }
    }
  }
});

test('the 13 sites: the same script with the close button, the strip\'s styles in each one', () => {
  const js = read('sites/tgw/public/assets/site.js');
  for (const s of SITES) {
    assert.equal(read(`sites/${s}/public/assets/site.js`), js, s);
    const css = read(`sites/${s}/public/assets/site.css`);
    assert.match(css, /\.xmas-strip \{/, s);
    assert.match(css, /\.xmas-close\[hidden\] \{ display: none; \}/, s);
    assert.ok(!/xmas[^{]*\{[^}]*(animation|transition)/.test(css), `${s}: no movement`);
  }
  assert.match(js, /read\('xmas-2026', ''\) === 'closed'/);
  assert.match(js, /write\('xmas-2026', 'closed'\)/);
  assert.match(js, /setupXmasStrip\(\);/);
});

test('withXmasStrip: the first thing in <body>, private, only on HTML', async () => {
  const page = new Response('<!doctype html><html><body class="home"><header class="masthead"></header></body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  const out = await withXmasStrip(page, '<div data-xmas-strip>X</div>');
  assert.equal(await out.text(), '<!doctype html><html><body class="home"><div data-xmas-strip>X</div><header class="masthead"></header></body></html>');
  assert.equal(out.headers.get('Cache-Control'), 'private, max-age=60');
  const json = new Response('{}', { headers: { 'Content-Type': 'application/json' } });
  assert.equal(await withXmasStrip(json, '<div>X</div>'), json);
});

function memD1(sql) {
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  const stmt = (q, binds = []) => ({
    bind: (...b) => stmt(q, b),
    all: async () => ({ results: db.prepare(q).all(...binds) }),
    first: async () => db.prepare(q).get(...binds) || null,
    run: async () => { const r = db.prepare(q).run(...binds); return { meta: { changes: r.changes } }; },
    raw: async () => db.prepare(q).all(...binds).map(r => Object.values(r))
  });
  return { prepare: q => stmt(q), batch: async list => Promise.all(list.map(s => s.run())), exec: async q => db.exec(q) };
}

test('a site page between 9 and 24 Dec: the strip after the page cache, never in a cached copy; /deals/ in the sitemap only with products', async () => {
  const schema = readdirSync('sites/agw/migrations').sort().map(f => read(`sites/agw/migrations/${f}`)).join('\n');
  const DB = memD1(schema + '\n' + read('tests/fixtures/agw-seed.sql'));
  const env = { DB, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } };
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: { match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined), put: async (key, res) => { store.set(key.url, res); } } };
  const worker = createWorker(config);
  const get = async (path, country, ua = 'Mozilla/5.0 test') => {
    const req = new Request(`https://cargearworld.com${path}`, { headers: { 'User-Agent': ua } });
    if (country) Object.defineProperty(req, 'cf', { value: { country } });
    const res = await worker.fetch(req, env, { waitUntil: p => p });
    return { res, text: await res.text() };
  };
  try {
    useClock(() => at('2026-12-10T10:00:00Z'));
    const ie = await get('/', 'IE');
    assert.equal(ie.res.status, 200);
    assert.match(ie.text, /<body[^>]*><div class="xmas-strip" data-xmas-strip role="note">/);
    assert.match(ie.text, /#c-ie"/);
    assert.ok(!(await get('/', 'GR')).text.includes('data-xmas-strip'), 'Greece: no strip');
    assert.ok(!(await get('/', 'NO')).text.includes('data-xmas-strip'), 'a country without dates: no strip');
    const uk = await get('/', 'GB');
    assert.match(uk.text, /data-i18n-0-date="2026-12-18"/);
    const bot = await get('/', 'US', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    assert.match(bot.text, /#c-gb"/, 'Google\'s crawlers count as the UK');
    for (const res of store.values()) assert.ok(!(await res.clone().text()).includes('data-xmas-strip'), 'never in a cached copy');
    const sm = await get('/sitemap-static.xml', 'GB');
    assert.equal(sm.res.status, 200);
    assert.ok(!sm.text.includes('data-xmas-strip'), 'not on XML');
    const deals = await get('/deals/', 'GB');
    const dealsIndexed = /<meta name="robots" content="index,follow"/.test(deals.text);
    assert.equal(sm.text.includes('<loc>https://cargearworld.com/deals/</loc>'), dealsIndexed, 'listed exactly when /deals/ is index');
    useClock(() => at('2026-12-25T00:00:00Z'));
    assert.ok(!(await get('/', 'GB')).text.includes('data-xmas-strip'), 'from 25 Dec: gone');
  } finally {
    useClock(() => Date.parse(`${TEST_DAY}T12:00:00Z`));
    globalThis.caches = before;
  }
});

test('sitemapStatic: /deals/ left out with { deals: false }, listed otherwise (as before)', () => {
  const s = { ...config, categories: [] };
  assert.ok(sitemapStatic(s).includes('/deals/</loc>'));
  assert.ok(sitemapStatic(s, null, [], { deals: true }).includes('/deals/</loc>'));
  assert.ok(!sitemapStatic(s, null, [], { deals: false }).includes('/deals/</loc>'));
});
