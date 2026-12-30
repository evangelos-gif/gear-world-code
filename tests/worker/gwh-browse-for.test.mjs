// L399 (owner, 30 Dec 2026, «nai alla amesa»): a visitor of gearworld.gr from abroad (a Greek in England sending a gift
// home) found the product, but the site's page said "we show it only to visitors from these countries: Greece", with no
// price and no shop button. When the delivery country of the search differs from the visitor's own, the links to the
// product pages carry ?for=<country>, the site's "browse as one country" (L160). Same country, unknown, crawlers: no change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browseForCountry, withBrowseFor, browseForResults } from '../../sites/gwh/worker.js';
import { dayPickRedirect } from '../../sites/gwh/day-pick.js';

const req = (country, ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36', host = 'gearworld.gr') => {
  const r = new Request(`https://${host}/api/search?q=test`, { headers: { 'User-Agent': ua } });
  Object.defineProperty(r, 'cf', { value: country === null ? undefined : { country } });
  return r;
};
const PAGE = 'https://homegearworld.com/product/prezioza-209-0003130-1000ml-inox-bialetti-316099/?via=hub';

test('L399: the browse country is the delivery country only when it differs from the visitor\'s own', () => {
  assert.equal(browseForCountry(req('GB'), 'GR'), 'gr');
  assert.equal(browseForCountry(req('DE'), 'GR'), 'gr');
  assert.equal(browseForCountry(req('CY'), 'GR'), 'gr');
  assert.equal(browseForCountry(req('GR'), 'GR'), '');
  assert.equal(browseForCountry(req('GB'), 'GB'), '');
  assert.equal(browseForCountry(req('XX'), 'GR'), '');
  assert.equal(browseForCountry(req('T1'), 'GR'), '');
  assert.equal(browseForCountry(req(null), 'GR'), '');
  assert.equal(browseForCountry(req('GB'), ''), '');
  assert.equal(browseForCountry(req('GB'), 'GRE'), '');
  assert.equal(browseForCountry(req('US', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 'GR'), '');
});

test('L399: ?for= goes only on product pages of the 13 sites, never on /out/ or /go/, never twice', () => {
  assert.equal(withBrowseFor(PAGE, 'gr'), `${PAGE}&for=gr`);
  assert.equal(withBrowseFor('https://homegearworld.com/?search=lamp&highlight=12&via=hub#p12', 'gr'), 'https://homegearworld.com/?search=lamp&highlight=12&via=hub&for=gr#p12');
  assert.equal(withBrowseFor(`${PAGE}&for=gr`, 'gr'), `${PAGE}&for=gr`);
  assert.equal(withBrowseFor('https://homegearworld.com/out/316099/', 'gr'), 'https://homegearworld.com/out/316099/');
  assert.equal(withBrowseFor('https://homegearworld.com/go/316099', 'gr'), 'https://homegearworld.com/go/316099');
  assert.equal(withBrowseFor('https://www.public.gr/product/1', 'gr'), 'https://www.public.gr/product/1');
  assert.equal(withBrowseFor('http://homegearworld.com/product/x/', 'gr'), 'http://homegearworld.com/product/x/');
  assert.equal(withBrowseFor(PAGE, ''), PAGE);
  assert.equal(withBrowseFor('', 'gr'), '');
});

test('L399: the results keep everything else, and without a browse country they are the same array', () => {
  const rows = [{ id: 1, product_url: PAGE, page_url: PAGE, price: 39.95 }, { id: 2, product_url: 'https://homegearworld.com/?search=x&highlight=2&via=hub', page_url: '' }];
  assert.equal(browseForResults(rows, ''), rows);
  const out = browseForResults(rows, 'gr');
  assert.equal(out[0].product_url, `${PAGE}&for=gr`);
  assert.equal(out[0].page_url, `${PAGE}&for=gr`);
  assert.equal(out[0].price, 39.95);
  assert.equal(out[1].page_url, '');
  assert.ok(out[1].product_url.endsWith('&for=gr'));
  assert.equal(rows[0].product_url, PAGE, 'the kept copy is not changed');
});

test('L399: the /pick/ redirect of gearworld.gr carries ?for=gr for a visitor from abroad only', () => {
  const go = (browseFor) => dayPickRedirect(new Request('https://gearworld.gr/pick/hgw-316099/'), true, browseFor).headers.get('Location');
  assert.ok(go('gr').includes('for=gr'));
  assert.ok(!go('').includes('for='));
  assert.ok(!dayPickRedirect(new Request('https://gearworld.gr/pick/hgw-316099/'), true).headers.get('Location').includes('for='));
});

test('L399: the search, the picks and the day pick are wired, and the lesson is written', () => {
  const worker = readFileSync('sites/gwh/worker.js', 'utf8');
  assert.ok(worker.includes('const shown = browseForResults(listed, browseForCountry(request, deliverTo));'));
  assert.ok(worker.includes('const browseFor = browseForCountry(request, deliverTo);'));
  assert.ok(worker.includes('return answer({ ...body, results: browseForResults(results, browseFor) }, 200, "private, max-age=600");'));
  assert.ok(/\| L399 \|/.test(readFileSync('docs/LESSONS.md', 'utf8')));
});
