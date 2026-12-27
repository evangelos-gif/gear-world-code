// L383 (27 Dec 2026): offer #214, approved by the owner («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 27/12: 214»): ARIEL Bath US NEWYEAR5 on Home
// Gear World, the first code of a Rakuten programme, from 28 Dec 2026 to 10 Jan 2027, in the US view only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROMOS } from '../../promos/promos.js';
import hgw from '../../sites/hgw/site.config.js';
import { activePromos, ukToday } from '../../src/lib/promos.js';
import { viewFor } from '../../src/lib/visibility.js';
import { rakutenDeepLink, networkOfLink } from '../../src/lib/network-subids.js';
import { createWorker } from '../../src/engine.js';

const ARIEL = PROMOS.find(p => p.id === 'ariel-newyear5');
// A made-up Rakuten id: ours is never in the repository.
const LINK = 'https://click.linksynergy.com/link?id=TESTID&offerid=1.2&type=15&murl=https%3A%2F%2Fwww.arielbath.com%2Fx';
const ids = (cc, iso) => activePromos(hgw, Date.parse(iso), viewFor(hgw, cc)).map(p => p.id);

test('L383: NEWYEAR5 is what the email says, and shows in the US view of HGW only, on its days only', () => {
  for (const [k, v] of Object.entries({ retailer: 'ARIEL Bath US', network: 'rakuten', rakutenMid: 54126, awinMid: undefined, code: 'NEWYEAR5', pct: 5,
    minSpend: 0, start: '2026-12-28', end: '2027-01-10', campaign: '', bar: undefined })) assert.deepEqual(ARIEL[k], v, k);
  assert.deepEqual([ARIEL.sites, ARIEL.countries], [['HGW'], ['US']]);
  assert.match(ARIEL.source, /offers #214; owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 27\/12: 214»/);
  assert.ok(!ids('US', '2026-12-27T23:59:00Z').includes(ARIEL.id));
  assert.ok(ids('US', '2026-12-28T00:00:00Z').includes(ARIEL.id));
  assert.ok(ids('US', '2027-01-10T23:59:00Z').includes(ARIEL.id));
  assert.ok(!ids('US', '2027-01-11T00:00:00Z').includes(ARIEL.id));
  for (const cc of ['GB', 'IE', 'DE', 'GR', 'CA', '']) assert.ok(!ids(cc, '2027-01-02T12:00:00Z').includes(ARIEL.id), cc || 'unknown');
  assert.ok(!/linksynergy\.com\/\S*id=/.test(readFileSync('promos/promos.js', 'utf8')), 'our Rakuten id is never written');
});

test('L383: the Rakuten deep link has id, mid and murl, and refuses anything else', () => {
  const u = rakutenDeepLink(LINK, 54126, ARIEL.url);
  assert.equal(u.toString(), 'https://click.linksynergy.com/deeplink?id=TESTID&mid=54126&murl=https%3A%2F%2Fwww.arielbath.com%2F');
  assert.equal(networkOfLink(u), 'rakuten');
  for (const [link, mid, land] of [['', 54126, ARIEL.url], [LINK, 0, ARIEL.url], [LINK, 54126, 'https://www.example.com/'], [LINK, 54126, 'http://www.arielbath.com/'],
    ['https://click.linksynergy.com/link?murl=https%3A%2F%2Fwww.arielbath.com%2Fx', 54126, ARIEL.url], ['https://www.awin1.com/cread.php?awinmid=1', 54126, ARIEL.url]]) {
    assert.equal(rakutenDeepLink(link, mid, land), null, `${link} ${mid} ${land}`);
  }
});

test('L383: /go/ in the US view is the Rakuten link with our u1; elsewhere or with no product, the codes page', async () => {
  const day = n => { const d = new Date(`${ukToday()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const go = async (cc, link) => {
    const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => ({ meta: {} }), all: async () => ({ results: [] }),
      first: async () => (/affiliate_url LIKE/.test(sql) && link && args[0] === 'ARIEL Bath US' && args[1] === 'https://click.linksynergy.com/%' ? { affiliate_url: link } : null) });
    const env = { DB: { prepare: s => stmt(s), batch: async l => Promise.all(l.map(s => s.all())) }, FX_FETCH: async () => new Response('[]') };
    const req = new Request('https://homegearworld.com/go/ariel-newyear5', { headers: { 'User-Agent': 'Mozilla/5.0 test', referer: 'https://homegearworld.com/discount-codes/ariel-bath/' } });
    Object.defineProperty(req, 'cf', { value: { country: cc } });
    const r = await createWorker({ ...hgw, promos: [{ ...ARIEL, start: day(-1), end: day(5) }] }).fetch(req, env, { waitUntil: p => p });
    assert.equal(r.status, 302);
    return r.headers.get('location');
  };
  assert.equal(await go('US', LINK), 'https://click.linksynergy.com/deeplink?id=TESTID&mid=54126&u1=hgw-promo-ariel-newyear5&murl=https%3A%2F%2Fwww.arielbath.com%2F');
  for (const [cc, link] of [['GB', LINK], ['GR', LINK], ['US', '']]) assert.match(await go(cc, link), /homegearworld\.com\/discount-codes\//, cc);
});
