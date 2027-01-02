// L324 (16 Dec 2026): the offers the owner approved on 15 and 16 Dec 2026 («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 15/12: 54,66,72,76,77,78,79»
// and «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 16/12: 22,88,89»), each only where its retailer is in the visitor's view; NORMA24 DE's codes for
// Germany only (`countries`); Optica Bassol to Ireland too; Bing's crawlers get the UK view as Google's do; the country
// check pauses between searches and tries again on 429.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PROMOS } from '../../promos/promos.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { deliveryCountries } from '../../src/lib/delivery.js';
import { GOOGLE_CRAWLER } from '../../src/engine.js';

const site = async code => (await import(pathToFileURL(`sites/${code}/site.config.js`).href)).default;
const at = iso => Date.parse(iso);
const codesIn = (s, cc, now) => activePromos(s, now, viewFor(s, cc)).map(p => p.id);

const WANT = {
  'autopartstoys-christmas5': { sites: ['AGW'], code: 'CHRISTMAS5', pct: 5, start: '2026-12-07', end: '2026-12-28', until: '2026-12-28T04:12:00Z' },
  'vo-sale15': { sites: ['WGW'], code: 'SALE15', pct: 15, start: '2026-12-26', end: '2027-01-03' },
  'notino-christmas': { sites: ['WGW', 'MGW'], code: 'CHRISTMAS', pct: 15, minSpend: 10, start: '2026-12-14', end: '2026-12-20', until: '2026-12-20T20:00:00Z' },
  'iqueens-10qnsoff': { sites: ['WGW'], code: '10QNSOFF', pct: 10, start: '2026-12-14', end: '2026-12-21', until: '2026-12-21T20:00:00Z' },
  'norma24-afm10': { sites: ['HGW'], code: 'AFM_10_Dez26', off: 10, minSpend: 150, end: '2026-12-31', countries: ['DE'] },
  'norma24-afm25': { sites: ['HGW'], code: 'AFM_25_Dez26', off: 25, minSpend: 320, end: '2026-12-31', countries: ['DE'] },
  'mojofun-mojo15': { sites: ['KGW'], code: 'MOJO15', pct: 15, on: 'your first order', start: '2026-12-15', end: '2027-03-31' },
  'tobros-xmas20': { sites: ['MGW'], code: 'XMAS20', pct: 20, on: 'selected products', start: '2026-12-15', end: '2026-12-22', until: '2026-12-22T20:00:00Z' }
};

test('L324: the approved codes are in promos.js exactly as the emails give them, with the owner\'s phrase as their source', () => {
  for (const [id, want] of Object.entries(WANT)) {
    const p = PROMOS.find(x => x.id === id);
    assert.ok(p, id);
    for (const [k, v] of Object.entries(want)) assert.deepEqual(p[k], v, `${id} ${k}`);
    assert.equal(p.kind, 'code');
    assert.ok(!p.bar, `${id}: no bar`);
    assert.match(p.source, /ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 1[56]\/12/, id);
    assert.match(p.url, /^https:\/\//);
  }
  // Not here: #22 TENWAYS (EU code, UK shop on SGW). #79 NORMA24's delivery code came on 17 Dec 2026 (L330, its own test).
  assert.ok(!PROMOS.some(p => p.code === 'TENAFF30'));
  // No Linkwise code of ours in the repo (L226): the Linkwise offers have a landing page and the programme id only.
  for (const id of ['notino-christmas', 'iqueens-10qnsoff', 'tobros-xmas20']) {
    const p = PROMOS.find(x => x.id === id);
    assert.equal(p.network, 'linkwise');
    assert.ok(!/go\.linkwi\.se|CD\d{3,}/.test(JSON.stringify(p)), id);
  }
  assert.equal(new Set(PROMOS.map(p => p.id)).size, PROMOS.length, 'ids are unique');
});

test('L324: each code only in its country: GR for Notino, iQueens and TOBROS, the US for AutoPartsToys, the UK for VO and MojoFun', async () => {
  const wgw = await site('wgw'), mgw = await site('mgw'), agw = await site('agw'), kgw = await site('kgw');
  const dec17 = at('2026-12-17T16:30:00Z');
  assert.ok(codesIn(wgw, 'GR', dec17).includes('notino-christmas'));
  assert.ok(codesIn(wgw, 'GR', dec17).includes('iqueens-10qnsoff'));
  assert.ok(codesIn(mgw, 'GR', dec17).includes('notino-christmas'));
  assert.ok(codesIn(mgw, 'GR', dec17).includes('tobros-xmas20'));
  for (const s of [wgw, mgw]) for (const id of ['notino-christmas', 'iqueens-10qnsoff', 'tobros-xmas20']) assert.ok(!codesIn(s, 'GB', dec17).includes(id), `${s.code} GB ${id}`);
  assert.ok(codesIn(agw, 'US', dec17).includes('autopartstoys-christmas5'));
  assert.ok(!codesIn(agw, 'GB', dec17).includes('autopartstoys-christmas5'));
  assert.ok(codesIn(kgw, 'GB', dec17).includes('mojofun-mojo15'));
  assert.ok(!codesIn(kgw, 'GR', dec17).includes('mojofun-mojo15'));
  // VO: from Boxing Day only.
  assert.ok(!codesIn(wgw, 'GB', dec17).includes('vo-sale15'));
  assert.ok(codesIn(wgw, 'GB', at('2026-12-26T09:00:00Z')).includes('vo-sale15'));
  assert.ok(!codesIn(wgw, 'GB', at('2027-01-04T09:00:00Z')).includes('vo-sale15'));
  // The Greek codes go at 22:00 Greek time (20:00 UTC) of their last day.
  assert.ok(codesIn(wgw, 'GR', at('2026-12-20T19:59:00Z')).includes('notino-christmas'));
  assert.ok(!codesIn(wgw, 'GR', at('2026-12-20T20:00:00Z')).includes('notino-christmas'));
  assert.ok(codesIn(mgw, 'GR', at('2026-12-22T19:59:00Z')).includes('tobros-xmas20'));
  assert.ok(!codesIn(mgw, 'GR', at('2026-12-22T20:01:00Z')).includes('tobros-xmas20'));
  // AutoPartsToys: until 11:12 PM Eastern on 27 Dec.
  assert.ok(codesIn(agw, 'US', at('2026-12-28T04:11:00Z')).includes('autopartstoys-christmas5'));
  assert.ok(!codesIn(agw, 'US', at('2026-12-28T04:13:00Z')).includes('autopartstoys-christmas5'));
});

test('L324: NORMA24 DE\'s codes in the German view only, not in the Austrian one, though the shop delivers there', async () => {
  const hgw = await site('hgw');
  assert.deepEqual(deliveryCountries(hgw, 'NORMA24 DE'), ['DE', 'AT']);
  const dec17 = at('2026-12-17T16:30:00Z');
  const de = codesIn(hgw, 'DE', dec17), atv = codesIn(hgw, 'AT', dec17), gb = codesIn(hgw, 'GB', dec17);
  assert.ok(de.includes('norma24-afm10') && de.includes('norma24-afm25'), de.join());
  assert.ok(!atv.includes('norma24-afm10') && !atv.includes('norma24-afm25'), atv.join());
  assert.ok(!gb.includes('norma24-afm10'));
  assert.notEqual(viewFor(hgw, 'DE').group, viewFor(hgw, 'AT').group, 'DE and AT are separate views, so their pages differ');
  assert.ok(!codesIn(hgw, 'DE', at('2026-12-31T23:00:00Z')).includes('norma24-afm10'), 'gone at 23:59 Paris time');
  // Without a view (tools, tests) every code shows, as before.
  assert.ok(activePromos(hgw, dec17).some(p => p.id === 'norma24-afm10'));
  // L410: on the Hub with its country, which the Worker keeps to visitors from Germany (gwh-deals-country.test.mjs).
  const hub = JSON.parse(readFileSync('sites/gwh/public/hub-deals.json', 'utf8'));
  assert.ok(hub.deals.filter(d => /^norma24-/.test(d.id)).every(d => d.countries.join() === 'DE'));
});

test('L324: Optica Bassol delivers to Ireland too (chat 3: Ireland on its Daisycon page), on MGW and WGW', async () => {
  for (const code of ['mgw', 'wgw']) {
    const s = await site(code);
    assert.deepEqual(deliveryCountries(s, 'Optica Bassol'), ['GB', 'IE'], code);
  }
});

test('L324: Bing\'s crawlers get the UK view as Google\'s do; other names do not', () => {
  for (const ua of ['Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (Windows Phone 8.1; ARM; Trident/7.0; Touch; rv:11.0; IEMobile/11.0; NOKIA; Lumia 530) like Gecko (compatible; adidxbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) BingPreview/1.0b',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)']) assert.ok(GOOGLE_CRAWLER.test(ua), ua);
  for (const ua of ['Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36 Edg/131.0', 'Bingo/1.0', 'GearWorldQA-bot/1.0']) assert.ok(!GOOGLE_CRAWLER.test(ua), ua);
});

test('L324: the country check pauses between searches and tries a 429 again, twice, 20 seconds apart', () => {
  const ps = readFileSync('tools/country-check.ps1', 'utf8');
  assert.match(ps, /\[int\]\$PauseMs = 1500/);
  assert.match(ps, /Start-Sleep -Milliseconds \$PauseMs/);
  assert.match(ps, /if \(\$err -match '429' -and \$try -lt 3\) \{ Start-Sleep -Seconds 20; continue \}/);
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L324 |'));
});

test('L330 («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 17/12: 105,106,107» and #79): ESR DE in its 5 countries, Bonne et Filou and Dream Pairs in the US, NORMA24 with its delivery charge waived in Germany, each with its wording', async () => {
  const want = {
    'esr-mrch20': { sites: ['TGW'], retailer: 'ESR DE', code: 'MRCH20', pct: 20, minSpend: 0, start: '2026-12-16', end: '2026-12-28', awinMid: 128639 },
    'bonne-et-filou-xmas26': { sites: ['ZGW'], retailer: 'Bonne et Filou', code: 'XMAS26', pct: 20, minSpend: 60, currency: 'USD', start: '2026-12-16', end: '2026-12-27', awinMid: 59397 },
    'dream-pairs-blc008': { sites: ['KGW'], retailer: 'Dream Pairs', code: 'BLC008', pct: 43, on: 'Kids Adjustable Drawstring Winter Snow Boots', start: '2026-12-16', end: '2026-12-30', awinMid: 76022 },
    'norma24-afm-vsk': { sites: ['HGW'], code: 'AFM_VSK_Dez26', freeDelivery: true, minSpend: 75, countries: ['DE'], until: '2026-12-31T22:59:00Z' }
  };
  for (const [id, w] of Object.entries(want)) {
    const p = PROMOS.find(x => x.id === id);
    assert.ok(p, id);
    for (const [k, v] of Object.entries(w)) assert.deepEqual(p[k], v, `${id} ${k}`);
    assert.ok(!p.bar, `${id}: no bar`);
    assert.match(p.source, /ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 1[57]\/12/, id);
  }
  assert.ok(!PROMOS.some(p => p.code === 'BLC177'), '#108 was not approved');
  const tgw = await site('tgw'), zgw = await site('zgw'), kgw = await site('kgw'), hgw = await site('hgw');
  const dec20 = at('2026-12-20T12:00:00Z');
  for (const cc of ['DE', 'AT', 'BE', 'ES', 'NL']) assert.ok(codesIn(tgw, cc, dec20).includes('esr-mrch20'), `TGW ${cc}`);
  for (const cc of ['GB', 'GR', 'US', 'FR']) assert.ok(!codesIn(tgw, cc, dec20).includes('esr-mrch20'), `TGW ${cc}: not there`);
  assert.ok(codesIn(zgw, 'US', dec20).includes('bonne-et-filou-xmas26') && !codesIn(zgw, 'GB', dec20).includes('bonne-et-filou-xmas26'));
  assert.ok(codesIn(kgw, 'US', dec20).includes('dream-pairs-blc008') && !codesIn(kgw, 'GB', dec20).includes('dream-pairs-blc008'));
  assert.ok(codesIn(hgw, 'DE', dec20).includes('norma24-afm-vsk') && !codesIn(hgw, 'AT', dec20).includes('norma24-afm-vsk'));
  assert.ok(!codesIn(tgw, 'DE', at('2026-12-29T09:00:00Z')).includes('esr-mrch20'), 'ESR: gone after 28 Dec');
  // The wording of the waived delivery charge (never "free delivery", L103), in English and in every language of every site.
  const offersSrc = readFileSync('src/pages/offers.js', 'utf8');
  assert.match(offersSrc, /return hasMinimum\(p\) \? tr\('No delivery charge from the retailer when you spend \{0\}', money\(p\.minSpend, p\.currency\)\) : tr\('No delivery charge from the retailer'\);/);
  for (const code of ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw']) {
    const dir = `sites/${code}/public/assets/i18n`;
    for (const f of readdirSync(dir)) {
      const words = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
      const t = words['No delivery charge from the retailer when you spend {0}'];
      assert.ok(typeof t === 'string' && t.includes('{0}') && !/\b(sale|shop|official|% off)\b/i.test(t), `${code} ${f}: ${t}`);
    }
  }
  assert.equal(JSON.parse(readFileSync('sites/hgw/public/assets/i18n/de-DE.json', 'utf8'))['No delivery charge from the retailer when you spend {0}'], 'Keine Versandkosten beim Händler ab {0} Einkaufswert');
});
