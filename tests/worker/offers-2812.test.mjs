// 28 Dec 2026: offer #215, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 28/12: 215»): AutoPartsToys US NEWYEAR5 on Car Gear
// World, in the US view only, from 30 Dec 2026 to 31 Jan 2027, 00:13 Eastern (05:13 UTC) on both days (from/until, L335).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROMOS } from '../../promos/promos.js';
import agw from '../../sites/agw/site.config.js';
import hgw from '../../sites/hgw/site.config.js';
import { activePromos } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';

const APT = PROMOS.find(p => p.id === 'autopartstoys-newyear5');
const ids = (site, cc, iso) => activePromos(site, Date.parse(iso), viewFor(site, cc)).map(p => p.id);

test('offer 215: NEWYEAR5 of AutoPartsToys is what the email says', () => {
  for (const [k, v] of Object.entries({ retailer: 'AutoPartsToys US', awinMid: 90763, currency: 'USD', code: 'NEWYEAR5', pct: 5, minSpend: 0,
    start: '2026-12-30', end: '2027-01-31', campaign: '', bar: undefined, network: undefined })) assert.deepEqual(APT[k], v, k);
  assert.deepEqual([APT.sites, APT.countries], [['AGW'], ['US']]);
  assert.match(APT.source, /offers #215; owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 28\/12: 215»/);
});

test('offer 215: shown in the US view of AGW only, from its first minute to its last', () => {
  assert.ok(!ids(agw, 'US', '2026-12-30T05:12:00Z').includes(APT.id));
  assert.ok(ids(agw, 'US', '2026-12-30T05:13:00Z').includes(APT.id));
  assert.ok(ids(agw, 'US', '2027-01-31T05:12:00Z').includes(APT.id));
  assert.ok(!ids(agw, 'US', '2027-01-31T05:13:00Z').includes(APT.id));
  for (const cc of ['GB', 'IE', 'DE', 'GR', 'CA', '']) assert.ok(!ids(agw, cc, '2027-01-05T12:00:00Z').includes(APT.id), cc || 'unknown');
  // ARIEL's code of the same name stays on HGW, and this one is not there.
  assert.ok(!ids(hgw, 'US', '2027-01-05T12:00:00Z').includes(APT.id));
  assert.ok(ids(hgw, 'US', '2027-01-05T12:00:00Z').includes('ariel-newyear5'));
});
