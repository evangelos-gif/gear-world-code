// L344 (21 Dec 2026): offer #155, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 21/12: 155»): Parabita GR's code FREE (no
// delivery charge within Greece) on Women's Gear World, Greek view only, until 23 Dec 2026 22:00 Greek time (20:00 UK).
// Linkwise programme 164, like iQueens (L290): no Linkwise code of ours in the repo. A delivery code with no minimum
// spend has its own words in every language, never "free delivery" in our words (L103, L330).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PROMOS } from '../../promos/promos.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { linkwiseDeepLink } from '../../src/lib/network-subids.js';

const site = async code => (await import(pathToFileURL(`sites/${code}/site.config.js`).href)).default;
const at = iso => Date.parse(iso);
const codesIn = (s, cc, now) => activePromos(s, now, viewFor(s, cc)).map(p => p.id);

test('L344: Parabita GR FREE is in promos.js as the Linkwise email gives it, with the owner\'s phrase as its source', () => {
  const p = PROMOS.find(x => x.id === 'parabita-free');
  assert.ok(p);
  const want = { retailer: 'Parabita GR', network: 'linkwise', linkwiseProgramme: 164, currency: 'EUR', sites: ['WGW'], countries: ['GR'],
    kind: 'code', code: 'FREE', freeDelivery: true, minSpend: 0, start: '2026-12-21', end: '2026-12-23', until: '2026-12-23T20:00:00Z' };
  for (const [k, v] of Object.entries(want)) assert.deepEqual(p[k], v, k);
  assert.ok(!p.bar, 'no bar');
  assert.equal(p.campaign, '');
  assert.match(p.source, /ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 21\/12: 155/);
  assert.match(p.url, /^https:\/\/parabita\.com\//);
  assert.ok(!/go\.linkwi\.se|CD\d{3,}/.test(JSON.stringify(p)), 'no Linkwise code of ours in the repo (L226)');
  // The deep link is made from the products' own Linkwise link of programme 164 (the code lives only there).
  const deep = linkwiseDeepLink('https://go.linkwi.se/z/164-0/CD12345/?lnkurl=https%3A%2F%2Fparabita.com%2Fproducts%2Fx', 164, p.url);
  assert.equal(deep.toString(), 'https://go.linkwi.se/z/164-0/CD12345/?lnkurl=https%3A%2F%2Fparabita.com%2F');
  assert.equal(linkwiseDeepLink('https://go.linkwi.se/z/14111-0/CD12345/?lnkurl=x', 164, p.url), null, 'another programme: no link');
  assert.equal(new Set(PROMOS.map(x => x.id)).size, PROMOS.length, 'ids are unique');
});

test('L344: only in the Greek view of WGW, from 21 Dec until 23 Dec 2026 20:00 UK', async () => {
  const wgw = await site('wgw');
  const dec21 = at('2026-12-21T15:00:00Z');
  assert.ok(codesIn(wgw, 'GR', dec21).includes('parabita-free'));
  for (const cc of ['GB', 'IE', 'US', 'CY', 'DE']) assert.ok(!codesIn(wgw, cc, dec21).includes('parabita-free'), `WGW ${cc}: not there`);
  assert.ok(codesIn(wgw, 'GR', at('2026-12-23T19:59:00Z')).includes('parabita-free'), 'still there at 21:59 Greek time');
  assert.ok(!codesIn(wgw, 'GR', at('2026-12-23T20:00:00Z')).includes('parabita-free'), 'gone at 22:00 Greek time');
  assert.ok(!codesIn(wgw, 'GR', at('2026-12-20T12:00:00Z')).includes('parabita-free'), 'not before 21 Dec');
});

test('L344: a delivery code with no minimum spend has its own words, in every language of every site', () => {
  const offersSrc = readFileSync('src/pages/offers.js', 'utf8');
  assert.match(offersSrc, /tr\('No delivery charge from the retailer'\)/);
  for (const code of ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw']) {
    const dir = `sites/${code}/public/assets/i18n`;
    for (const f of readdirSync(dir)) {
      const words = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
      const t = words['No delivery charge from the retailer'];
      assert.ok(typeof t === 'string' && t.length > 10 && !t.includes('{0}'), `${code} ${f}: ${t}`);
      assert.ok(!/\b(sale|shop|official|free|% off)\b/i.test(t), `${code} ${f}: words of L107/L103: ${t}`);
    }
  }
  assert.equal(JSON.parse(readFileSync('sites/wgw/public/assets/i18n/el-GR.json', 'utf8'))['No delivery charge from the retailer'], 'Χωρίς κόστος αποστολής από το κατάστημα');
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L344 |'));
});
