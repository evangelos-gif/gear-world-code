// L372 (24 Dec 2026): offers #127, #168, #169, #171, #172, #194, #195, #200, #201, #202, approved by the owner. Each code only
// on its retailer's sites, only in the view of its country, only between the retailer's own moments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PROMOS } from '../../promos/promos.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';

const ALL = ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw', 'tgw', 'agw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw'];
const site = async code => (await import(pathToFileURL(`sites/${code}/site.config.js`).href)).default;
const ids = (s, cc, iso) => activePromos(s, Date.parse(iso), viewFor(s, cc)).map(p => p.id);
const NEW = PROMOS.filter(p => /24\/12: 127,168,169,171,172,194,195,200,201,202/.test(p.source));

// id, site, country, first moment, last moment (UTC)
const WINDOWS = [
  ['bensons-orders5-xmas', 'hgw', 'GB', '2026-12-24T17:00:00Z', '2026-12-25T08:59:00Z'],
  ['bensons-orders5-new-year', 'hgw', 'GB', '2026-12-31T17:00:00Z', '2027-01-01T08:59:00Z'],
  ['bensons-matts10-jan', 'hgw', 'GB', '2027-01-03T17:00:00Z', '2027-01-04T08:59:00Z'],
  ['kaiia-xmas15', 'wgw', 'GB', '2026-12-25T00:00:00Z', '2026-12-25T23:59:00Z'],
  ['kaiia-nysale15', 'wgw', 'GB', '2027-01-01T00:00:00Z', '2027-01-01T23:59:00Z'],
  ['emp-save15', 'mgw', 'GB', '2026-12-27T00:00:00Z', '2027-01-05T23:59:00Z'],
  ['emp-midweek', 'mgw', 'GB', '2027-01-06T00:00:00Z', '2027-01-06T23:59:00Z'],
  ['spartoo-5jm26gr', 'mgw', 'GR', '2026-12-24T18:00:00Z', '2027-01-10T19:59:00Z'],
  ['spartoo-5jm26gr', 'wgw', 'GR', '2026-12-24T18:00:00Z', '2027-01-10T19:59:00Z'],
  ['spartoo-5jm26gr', 'kgw', 'GR', '2026-12-24T18:00:00Z', '2027-01-10T19:59:00Z'],
  ['365rider-xmasgift7', 'sgw', 'DE', '2026-12-24T18:00:00Z', '2026-12-31T22:58:00Z'],
  ['jowissa-winter', 'mgw', 'GB', '2027-01-01T00:00:00Z', '2027-01-31T23:59:00Z'],
  ...ALL.map(c => ['aliexpress-uk-pdgb02', c, 'GB', '2026-12-25T17:00:00Z', '2026-12-28T16:58:00Z'])
];

test('L372: every code shows at its first and last moment, in its country only, and not a minute outside', async () => {
  for (const [id, code, cc, first, last] of WINDOWS) {
    const s = await site(code);
    assert.ok(ids(s, cc, first).includes(id), `${code} ${cc} ${id}: at ${first}`);
    assert.ok(ids(s, cc, last).includes(id), `${code} ${cc} ${id}: at ${last}`);
    assert.ok(!ids(s, cc, new Date(Date.parse(last) + 60000).toISOString()).includes(id), `${code} ${id}: gone after ${last}`);
    if (id !== 'spartoo-5jm26gr' && id !== '365rider-xmasgift7') assert.ok(!ids(s, cc, new Date(Date.parse(first) - 60000).toISOString()).includes(id), `${code} ${id}: not before ${first}`);
    for (const other of ['GB', 'IE', 'US', 'GR', 'CY', 'DE', 'AT'].filter(x => x !== cc)) assert.ok(!ids(s, other, first).includes(id), `${code} ${other} ${id}`);
  }
});

test('L372: what the emails say, the owner\'s phrase as the source, no words of L107, no bar', () => {
  assert.equal(NEW.length, 16, 'ten offers: six AliExpress codes and three Bensons nights are one entry each');
  assert.equal(new Set(PROMOS.map(p => p.id)).size, PROMOS.length, 'ids are unique');
  assert.deepEqual(NEW.filter(p => p.retailer === 'AliExpress UK').map(p => [p.code, p.off, p.minSpend]),
    [['PDGB02', 2, 15], ['PDGB05', 4, 32], ['PDGB12', 9, 80], ['PDGB20', 15, 140], ['PDGB30', 25, 215], ['PDGB45', 35, 320]]);
  for (const p of NEW) {
    assert.ok(!p.bar, p.id);
    assert.equal(p.countries.length, 1, p.id);
    assert.ok(!/\b(sale|shop|official|partner)\b|% off|up to/i.test([p.campaign, p.on].join(' ')), p.id);
    assert.ok(!/go\.linkwi\.se|CD\d{3,}|s\.click/.test(p.url), p.id);
  }
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L372 |'));
});
