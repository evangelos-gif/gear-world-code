// 30 Dec 2026: offers #135, #216 and #218, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 30/12: 135, 216, 218»): Klaiyi SAVE22 and
// Sunber HAPPY on Women's Gear World in the US view, Easylife AAWG49W (no end date) on Home Gear World in the UK view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROMOS } from '../../promos/promos.js';
import hgw from '../../sites/hgw/site.config.js';
import wgw from '../../sites/wgw/site.config.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { retailerOffersPage } from '../../src/pages/offers.js';
import * as easylife from '../../tools/import-rules/wl-easylife-uk.mjs';
import * as sunber from '../../tools/import-rules/wl-sunber-us.mjs';
import * as klaiyi from '../../tools/import-rules/wl-klaiyi-us.mjs';

const by = id => PROMOS.find(p => p.id === id);
const ids = (site, cc, iso) => activePromos(site, Date.parse(iso), viewFor(site, cc)).map(p => p.id);

test('offers 135, 216, 218: what the emails say, with the retailer name and Awin number of the import rules', () => {
  const want = {
    'easylife-aawg49w': [easylife, { code: 'AAWG49W', pct: 5, minSpend: 0, sites: ['HGW'], countries: ['GB'], noEnd: true }],
    'sunber-happy': [sunber, { code: 'HAPPY', off: 20, minSpend: 99, start: '2026-12-29', end: '2027-01-05', sites: ['WGW'], countries: ['US'] }],
    'klaiyi-save22': [klaiyi, { code: 'SAVE22', pct: 22, minSpend: 0, start: '2026-12-11', end: '2027-01-07', sites: ['WGW'], countries: ['US'] }]
  };
  for (const [id, [rules, fields]] of Object.entries(want)) {
    const p = by(id);
    for (const [k, v] of Object.entries(fields)) assert.deepEqual(p[k], v, `${id} ${k}`);
    assert.equal(p.retailer, rules.RULES.retailer, id);
    assert.equal(p.awinMid, rules.RULES.advertiserId, id);
    assert.equal(p.currency, rules.RULES.currency, id);
    assert.equal(p.bar, undefined, id);
    assert.match(p.source, /«ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 30\/12: 135, 216, 218»/, id);
  }
  assert.ok(!PROMOS.some(p => p.code === 'NY18'), 'Klaiyi: only SAVE22');
});

test('offers 135, 216, 218: each only in its own country, on its days', () => {
  const day = '2027-01-03T12:00:00Z';
  assert.ok(ids(hgw, 'GB', day).includes('easylife-aawg49w'));
  for (const id of ['sunber-happy', 'klaiyi-save22']) assert.ok(ids(wgw, 'US', day).includes(id), id);
  for (const cc of ['US', 'IE', 'DE', 'GR', '']) assert.ok(!ids(hgw, cc, day).includes('easylife-aawg49w'), cc);
  for (const cc of ['GB', 'IE', 'DE', 'GR', 'CA', '']) assert.ok(!ids(wgw, cc, day).some(x => /^(sunber|klaiyi)/.test(x)), cc);
  assert.ok(!ids(wgw, 'US', '2027-01-06T12:00:00Z').includes('sunber-happy'));
  assert.ok(!ids(wgw, 'US', '2027-01-08T12:00:00Z').includes('klaiyi-save22'));
});

test('offer 218: a code without an end shows no end date; Sunber shows its four levels on one card', () => {
  const at = Date.parse('2027-01-03T12:00:00Z');
  const html = (site, cc, slug) => String(retailerOffersPage({ ...site, promoView: viewFor(site, cc) }, slug, at));
  const e = html(hgw, 'GB', 'easylife');
  assert.match(e, /AAWG49W/);
  assert.match(e, /5% off your order/);
  assert.ok(!/Valid until|with end dates|2027-12-31|31 Dec 2027/.test(e));
  const s = html(wgw, 'US', 'sunber-hair');
  assert.match(s, /\$20 off [\s\S]{0,120}orders over \$99, \$35 off orders over \$169, \$50 off orders over \$239, \$90 off orders over \$399/);
  assert.match(s, /Valid until/);
  assert.match(html(wgw, 'US', 'klaiyi-hair'), /22% off your order/);
});
