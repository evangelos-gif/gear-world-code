// L406 (31 Dec 2026): offers #231, #232, #241, #242, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 31/12: 231, 232, 241, 242»): ESR DE
// HPNY15 and HPNY20 on Technology Gear World in its 5 EU countries, Petlibro UK PLAFF15 and PLAFF20 on Pets Gear World in the UK.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PROMOS } from '../../promos/promos.js';
import tgw from '../../sites/tgw/site.config.js';
import zgw from '../../sites/zgw/site.config.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { retailerOffersPage } from '../../src/pages/offers.js';

const by = id => PROMOS.find(p => p.id === id);
const ids = (site, cc, iso) => activePromos(site, Date.parse(iso), viewFor(site, cc)).map(p => p.id);
const ESR = ['esr-hpny15', 'esr-hpny20'], PET = ['petlibro-plaff15', 'petlibro-plaff20-ny'];

test('L406: the four codes are what the emails say', () => {
  const want = {
    'esr-hpny15': { code: 'HPNY15', pct: 15, on: undefined, start: '2026-12-30', end: '2027-02-01', sites: ['TGW'], retailer: 'ESR DE', awinMid: 128639, currency: 'EUR' },
    'esr-hpny20': { code: 'HPNY20', pct: 20, on: 'when you buy 2 items', start: '2026-12-30', end: '2027-02-01', sites: ['TGW'], retailer: 'ESR DE' },
    'petlibro-plaff15': { code: 'PLAFF15', pct: 15, start: '2026-12-31', end: '2027-01-07', sites: ['ZGW'], retailer: 'Petlibro UK', awinMid: 77952 },
    'petlibro-plaff20-ny': { code: 'PLAFF20', pct: 20, on: 'bundles', start: '2026-12-31', end: '2027-01-07', sites: ['ZGW'], retailer: 'Petlibro UK' }
  };
  for (const [id, w] of Object.entries(want)) {
    const p = by(id);
    assert.ok(p, id);
    for (const [k, v] of Object.entries(w)) assert.deepEqual(p[k], v, `${id} ${k}`);
    assert.deepEqual([p.minSpend, p.bar, p.campaign], [0, undefined, ''], id);
    assert.match(p.source, /31 Dec 2026 \(owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 31\/12: 231, 232, 241, 242»/, id);
  }
  assert.ok(!PROMOS.some(p => p.code === 'HPNY25'), 'only for members of ESR: not here');
  assert.ok(!PROMOS.some(p => p.code === 'Pet20'), 'for three named products only: not approved');
});

test('L406: each only where its retailer delivers, on its days', () => {
  const day = '2027-01-03T12:00:00Z';
  for (const cc of ['DE', 'AT', 'BE', 'ES', 'NL']) for (const id of ESR) assert.ok(ids(tgw, cc, day).includes(id), `${cc} ${id}`);
  for (const cc of ['GB', 'IE', 'GR', 'US', 'FR']) assert.ok(!ids(tgw, cc, day).some(x => ESR.includes(x)), cc);
  for (const id of PET) assert.ok(ids(zgw, 'GB', day).includes(id), id);
  for (const cc of ['US', 'DE', 'GR']) assert.ok(!ids(zgw, cc, day).some(x => PET.includes(x)), cc);
  assert.ok(ids(tgw, 'DE', '2027-02-01T12:00:00Z').includes('esr-hpny15') && !ids(tgw, 'DE', '2027-02-02T12:00:00Z').includes('esr-hpny15'));
  assert.ok(ids(zgw, 'GB', '2027-01-07T12:00:00Z').includes('petlibro-plaff15') && !ids(zgw, 'GB', '2027-01-08T12:00:00Z').includes('petlibro-plaff15'));
});

test('L406: the terms on the retailer page, and "when you buy 2 items" in every language of every site', () => {
  const at = Date.parse('2027-01-03T12:00:00Z');
  const html = (site, cc, slug) => String(retailerOffersPage({ ...site, promoView: viewFor(site, cc) }, slug, at)).replace(/<[^>]+>/g, '');
  const e = html(tgw, 'DE', 'esr');
  assert.match(e, /HPNY15/);
  assert.match(e, /15% off your order/);
  assert.match(e, /20% off when you buy 2 items/);
  const p = html(zgw, 'GB', 'petlibro');
  assert.match(p, /15% off eligible products, not accessories or refurbished products, and not with other discounts/);
  assert.match(p, /20% off bundles/);
  for (const code of readdirSync('sites')) {
    let files = [];
    try { files = readdirSync(`sites/${code}/public/assets/i18n`); } catch { continue; }
    for (const f of files.filter(x => x.endsWith('.json'))) {
      const t = JSON.parse(readFileSync(`sites/${code}/public/assets/i18n/${f}`, 'utf8'))['{0} off when you buy 2 items'];
      assert.ok(typeof t === 'string' && t.includes('{0}') && t.includes('2'), `${code} ${f}: ${t}`);
    }
  }
});
