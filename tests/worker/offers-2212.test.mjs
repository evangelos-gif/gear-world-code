// 22 Dec 2026: offer #167, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 22/12: 167»): AsVIVA DE's code NEUSTART (5% on
// the order) on Sporty Gear World, German view only, from 28 Dec 2026 until 3 Jan 2027 23:59 German time (22:59 UTC).
// Chat 3's offer from start to finish (L346). The shop's own "bis zu 40 %" is never written (L107).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { PROMOS } from '../../promos/promos.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';

const site = async code => (await import(pathToFileURL(`sites/${code}/site.config.js`).href)).default;
const at = iso => Date.parse(iso);
const codesIn = (s, cc, now) => activePromos(s, now, viewFor(s, cc)).map(p => p.id);

test('offer #167: AsVIVA DE NEUSTART is in promos.js as the Awin email gives it, with the owner\'s phrase as its source', () => {
  const p = PROMOS.find(x => x.id === 'asviva-neustart');
  assert.ok(p);
  const want = { retailer: 'AsVIVA DE', slug: 'asviva', awinMid: 11908, currency: 'EUR', sites: ['SGW'], countries: ['DE'],
    kind: 'code', campaign: '', code: 'NEUSTART', pct: 5, minSpend: 0, start: '2026-12-28', end: '2027-01-03', until: '2027-01-03T22:59:00Z' };
  for (const [k, v] of Object.entries(want)) assert.deepEqual(p[k], v, k);
  assert.ok(!p.bar, 'no bar');
  assert.match(p.source, /ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 22\/12: 167/);
  assert.match(p.url, /^https:\/\/www\.asviva\.de\//);
  assert.ok(!/40 ?%|bis zu/i.test(JSON.stringify({ ...p, source: '' })), 'the shop\'s "bis zu 40 %" is not on the card');
  assert.equal(new Set(PROMOS.map(x => x.id)).size, PROMOS.length, 'ids are unique');
});

test('offer #167: only in the German view of SGW, from 28 Dec 2026 until 3 Jan 2027 23:59 German time', async () => {
  const sgw = await site('sgw');
  const dec28 = at('2026-12-28T10:00:00Z');
  assert.ok(codesIn(sgw, 'DE', dec28).includes('asviva-neustart'));
  for (const cc of ['GB', 'IE', 'US', 'GR', 'AT', 'NL']) assert.ok(!codesIn(sgw, cc, dec28).includes('asviva-neustart'), `SGW ${cc}: not there`);
  assert.ok(!codesIn(sgw, 'DE', at('2026-12-27T12:00:00Z')).includes('asviva-neustart'), 'not before 28 Dec');
  assert.ok(codesIn(sgw, 'DE', at('2027-01-03T22:58:00Z')).includes('asviva-neustart'), 'still there at 23:58 German time');
  assert.ok(!codesIn(sgw, 'DE', at('2027-01-03T22:59:00Z')).includes('asviva-neustart'), 'gone at 23:59 German time');
});
