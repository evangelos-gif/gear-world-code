// L357 (23 Dec 2026): the Hub's codes by the visitor's country, and a price that needs a check below a fresh one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dealsForCountry, withDealsCountry, rankHubResults, QA_COUNTRY_HEADER } from '../../sites/gwh/worker.js';
import { buildDeals } from '../../tools/gwh-deals.mjs';

const WORKER = readFileSync(new URL('../../sites/gwh/worker.js', import.meta.url), 'utf8');
const FILE = JSON.parse(readFileSync(new URL('../../sites/gwh/public/hub-deals.json', import.meta.url), 'utf8'));
const QA = 'GearWorldQA-bot/1.0';

function req(path, { cc, host = 'gearworldhub.com', ua = 'Mozilla/5.0', headers = {}, method = 'GET' } = {}) {
  const r = new Request(`https://${host}${path}`, { method, headers: { 'User-Agent': ua, ...headers } });
  if (cc) Object.defineProperty(r, 'cf', { value: { country: cc } });
  return r;
}
const file = () => new Response(JSON.stringify(FILE), { headers: { 'Content-Type': 'application/json', ETag: '"x"' } });

test('L357: a deal that names its countries shows only there, one that names none is a UK deal', () => {
  const deals = [{ id: 'uk' }, { id: 'de', countries: ['de'] }, { id: 'grcy', countries: ['GR', 'CY'] }, { id: 'bad', countries: ['GRC', ''] }];
  assert.deepEqual(dealsForCountry(deals, 'GB').map(d => d.id), ['uk', 'bad']);
  assert.deepEqual(dealsForCountry(deals, 'GR').map(d => d.id), ['grcy']);
  assert.deepEqual(dealsForCountry(deals, 'CY').map(d => d.id), ['grcy']);
  assert.deepEqual(dealsForCountry(deals, 'DE').map(d => d.id), ['de']);
  assert.deepEqual(dealsForCountry(deals, 'US'), []);
  assert.deepEqual(dealsForCountry(null, 'GR'), []);
});

test('L357: /hub-deals.json is the file for the UK, and only the visitor\'s own codes elsewhere (gearworld.gr counts as Greece)', async () => {
  // L410: the file has the codes of every country; the UK gets its own, and the file itself when it has only UK deals.
  const ukOnly = { ...FILE, deals: FILE.deals.filter(d => !d.countries || d.countries.includes('GB')) };
  const ukFile = () => new Response(JSON.stringify(ukOnly));
  const uk = ukFile();
  assert.equal(await withDealsCountry(req('/hub-deals.json', { cc: 'GB' }), uk), uk, 'GB: the file itself');
  const none = ukFile();
  assert.equal(await withDealsCountry(req('/hub-deals.json'), none), none, 'no country: the UK file');
  for (const r of [req('/hub-deals.json', { cc: 'GB' }), req('/hub-deals.json')]) assert.deepEqual((await (await withDealsCountry(r, file())).json()).deals, ukOnly.deals, 'the UK: no code of another country');
  assert.ok(ukOnly.deals.length > 0 && ukOnly.deals.length < FILE.deals.length && ukOnly.deals.every(d => d.currency === 'GBP'), 'UK deals in pounds');
  for (const [name, r] of [['gearworld.gr', req('/hub-deals.json', { host: 'gearworld.gr', cc: 'GB' })], ['Greece', req('/hub-deals.json', { cc: 'GR' })],
    ['Cyprus', req('/hub-deals.json', { cc: 'CY' })], ['US', req('/hub-deals.json', { cc: 'US' })],
    ['QA as Greece', req('/hub-deals.json', { cc: 'GB', ua: QA, headers: { [QA_COUNTRY_HEADER]: 'GR' } })]]) {
    const res = await withDealsCountry(r, file());
    const body = await res.json();
    assert.ok(body.deals.every(d => d.currency !== 'GBP' && d.countries.includes(name === 'US' ? 'US' : name === 'Cyprus' ? 'CY' : 'GR')), `${name}: no UK codes in pounds`);
    assert.equal(body.deals.some(d => d.id === 'spartoo-5jm26gr'), !['US', 'Cyprus'].includes(name), `${name}: the Spartoo code for Greece`);
    assert.equal(body.about, FILE.about, name);
    assert.equal(res.headers.get('Cache-Control'), 'private, max-age=60', name);
    assert.equal(res.headers.get('ETag'), null, name);
  }
  const mixed = new Response(JSON.stringify({ about: 'x', deals: [...FILE.deals, { id: 'gr-code', countries: ['GR', 'CY'] }] }));
  assert.deepEqual((await (await withDealsCountry(req('/hub-deals.json', { host: 'gearworld.gr' }), mixed)).json()).deals.map(d => d.id).slice(-1), ['gr-code']);
  const other = file();
  assert.equal(await withDealsCountry(req('/', { cc: 'GR' }), other), other, 'only /hub-deals.json');
  const post = file();
  assert.equal(await withDealsCountry(req('/hub-deals.json', { cc: 'GR', method: 'POST' }), post), post);
  const broken = new Response('not json');
  assert.equal(await withDealsCountry(req('/hub-deals.json', { cc: 'GR' }), broken), broken, 'an answer that is not the list: as it came');
  assert.ok(WORKER.includes('return withHubHeaders(await withDayPick(request, env, ctx, await withBlogHome(request, env, ctx, await withDealsCountry(request, await withSiteVerification(request, env, await withGrEdition('), 'on every answer (L361: inside the blog\'s home card; L367: inside the card of the day)');
});

test('L410: a promo for some countries goes to the Hub file with its countries; a percentage code without its percentage', () => {
  const base = { retailer: 'R', slug: 'r', kind: 'code', off: 10, start: '2026-12-01', end: '2026-12-31', sites: ['HGW'] };
  const deals = buildDeals([{ ...base, id: 'a', countries: ['de', 'AT', 'de', 'xx1'] }, { ...base, id: 'b' }], { HGW: 'homegearworld.com' });
  assert.deepEqual(deals.map(d => [d.id, d.countries]), [['a', ['DE', 'AT']], ['b', undefined]]);
  const [pct] = buildDeals([{ ...base, off: undefined, pct: 15, code: 'X15', id: 'c' }], { HGW: 'homegearworld.com' });
  assert.ok(!('off' in pct) && !('pct' in pct) && !('code' in pct), 'no percentage and no code on the Hub (L107)');
  assert.ok(!FILE.deals.some(d => 'pct' in d || 'code' in d));
});

test('L357: a product whose price needs a check goes below a fresh one of the same match, and still shows when it is the only one', () => {
  const p = (id, stock) => ({ id, site: 'sgw', product_name: 'Under Armour winter gloves', subcategory: 'Gloves', category: 'Accessories', stock_status: stock, price: 20 });
  const ranked = rankHubResults([p(1, 'check_retailer'), p(2, 'in_stock'), p(3, 'out_of_stock')], 'winter gloves');
  assert.deepEqual(ranked.map(x => x.id), [2, 3, 1]);
  assert.deepEqual(rankHubResults([p(1, 'check_retailer')], 'winter gloves').map(x => x.id), [1]);
});

test('L357: the intro of a gift page counts the cards that show today, the page cache takes a new version', async () => {
  const { grIdeasCount, GR_PAGE_CACHE_VERSION } = await import('../../sites/gwh/gr-pages.js');
  assert.equal(grIdeasCount('Μαζέψαμε 10 ιδέες από καταστήματα', 10, 8), 'Μαζέψαμε 8 ιδέες από καταστήματα');
  assert.equal(grIdeasCount('ξεκίνα από αυτές τις 11 ιδέες.', 11, 9), 'ξεκίνα από αυτές τις 9 ιδέες.');
  assert.equal(grIdeasCount('Μαζέψαμε 10 ιδέες', 10, 10), 'Μαζέψαμε 10 ιδέες', 'all shown: as GR wrote it');
  assert.equal(grIdeasCount('Μαζέψαμε 10 ιδέες', 10, 0), 'Μαζέψαμε 10 ιδέες', 'none shown: the page says it is being updated');
  assert.equal(grIdeasCount('Μαζέψαμε 110 ιδέες', 10, 8), 'Μαζέψαμε 110 ιδέες', 'only the page\'s own count');
  assert.equal(grIdeasCount('οι πέντε ιδέες', 10, 8), 'οι πέντε ιδέες');
  assert.equal(GR_PAGE_CACHE_VERSION, '20270102-l410');
});
