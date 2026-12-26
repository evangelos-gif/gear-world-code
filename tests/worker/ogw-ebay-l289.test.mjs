// Lessons L289 (owner, 9 Dec 2026, «άμεσα»; eBay Partner Network account «Gear World», campaign «default»): every gift
// idea of a guide gets «See prices on eBay» next to Amazon's button, as an EPN tracking link to a search on
// ebay.co.uk, only for UK visitors and only under the AMAZON_LINKS switch (on: with the campaign; preview: a plain
// search; off: no eBay). EPN's rules (emails of 19 and 25 Nov 2026): the button names eBay, the page says we may earn a
// commission, text only (no eBay logo), never /out/ or /go/. Fake fetch, a fixed day, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../../sites/ogw/site.config.js';
import { createGuidesWorker, ebayUrl, ebayHere, ebayCustomId, EBAY_CAMPID } from '../../src/marketplace-guides.js';
import dictionaries from '../../sites/ogw/i18n.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-12-09T20:00:00Z');
const ON = { AMAZON_LINKS: 'on' };
const PRE = { AMAZON_LINKS: 'preview' };
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const guide = site.guides[0];

function fakeFetch() {
  return async () => new Response(JSON.stringify({ ok: true, products: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function get(path, { cc = 'GB', env = ON } = {}) {
  const w = createGuidesWorker(site, { fetch: fakeFetch(), cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { headers: { 'user-agent': BROWSER } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, env);
  return { r, text: await r.text() };
}
const ebayLinks = text => [...text.matchAll(/href="(https:\/\/www\.ebay\.co\.uk\/[^"]*)"/g)].map(m => m[1].replace(/&amp;/g, '&'));

test('L289: the config has eBay UK with its rotation ID and a 10-digit campaign, for the UK only', () => {
  assert.equal(site.ebay.host, 'www.ebay.co.uk');
  assert.equal(site.ebay.rotation, '710-53481-19255-0');
  assert.ok(EBAY_CAMPID.test(site.ebay.campid));
  assert.deepEqual(site.ebay.deliversTo, ['GB']);
  assert.ok(ebayHere(site, 'GB'));
  for (const cc of ['GR', 'CY', 'DE', 'US', 'NL', 'IE']) assert.ok(!ebayHere(site, cc), cc);
});

test('L289: ebayUrl is an EPN tracking link only with "on", a plain search with "preview", nothing with "off"', () => {
  const on = new URL(ebayUrl(site, 'cordless beard trimmer', 'on', ebayCustomId('/guides/x/')));
  assert.equal(on.origin + on.pathname, 'https://www.ebay.co.uk/sch/i.html');
  const p = Object.fromEntries(on.searchParams);
  assert.deepEqual(p, { _nkw: 'cordless beard trimmer', mkcid: '1', mkrid: '710-53481-19255-0', siteid: '3', campid: site.ebay.campid, customid: 'ogw-guides-x', toolid: '10001', mkevt: '1' });
  const pre = new URL(ebayUrl(site, 'cordless beard trimmer', 'preview'));
  assert.deepEqual(Object.fromEntries(pre.searchParams), { _nkw: 'cordless beard trimmer' }, 'the test Worker carries nothing of ours');
  assert.equal(ebayUrl(site, 'x', 'off'), '');
  assert.equal(ebayUrl({ ...site, ebay: { ...site.ebay, campid: '' } }, 'x', 'on'), '', 'never without a campaign');
  assert.equal(ebayUrl({ ...site, ebay: { ...site.ebay, campid: '12345' } }, 'x', 'on'), '');
  assert.equal(ebayUrl({ ...site, ebay: { ...site.ebay, host: 'www.ebay.example.com' } }, 'x', 'on'), '', 'only a known eBay host');
  assert.equal(ebayUrl({ ...site, ebay: { ...site.ebay, rotation: '707-53477-19255-0' } }, 'x', 'on'), '', 'rotation of eBay GB only');
  assert.equal(ebayUrl(site, '  ', 'on'), '');
  assert.equal(ebayCustomId('/'), 'ogw-home');
  assert.ok(ebayCustomId('/guides/' + 'a'.repeat(200) + '/').length <= 64);
});

test('L289: a UK guide has one eBay button per idea next to Amazon\'s, with the campaign, rel sponsored, text only', async () => {
  const { r, text } = await get(`/guides/${guide.slug}/`);
  assert.equal(r.status, 200);
  const links = ebayLinks(text);
  assert.equal(links.length, guide.ideas.length);
  for (const l of links) {
    const u = new URL(l);
    assert.equal(u.searchParams.get('campid'), site.ebay.campid);
    assert.equal(u.searchParams.get('customid'), `ogw-guides-${guide.slug}`);
    assert.equal(u.searchParams.get('mkevt'), '1');
  }
  assert.equal((text.match(/See prices on eBay/g) || []).length, guide.ideas.length, 'the button names eBay before the click');
  assert.ok(/class="btn btn-market btn-ebay" href="https:\/\/www\.ebay\.co\.uk\/[^"]*" rel="sponsored nofollow noopener"/.test(text));
  assert.ok(/#ad/.test(text) && /may earn a commission/.test(text), 'the page says we may earn a commission');
  assert.ok(!/<img[^>]*ebay/i.test(text), 'no eBay logo');
  assert.ok(!/href="[^"]*\/(out|go)\/[^"]*ebay/i.test(text), 'never through /out/ or /go/');
  assert.ok(/amazon\.co\.uk/.test(text), 'Amazon stays');
});

test('L289: no eBay for other countries, nor with AMAZON_LINKS off; preview has the plain search', async () => {
  for (const cc of ['GR', 'DE', 'US', 'CY']) {
    const { text } = await get(`/guides/${guide.slug}/`, { cc });
    assert.equal(ebayLinks(text).length, 0, cc);
  }
  const off = await get(`/guides/${guide.slug}/`, { env: {} });
  assert.equal(ebayLinks(off.text).length, 0);
  assert.ok(!/ebay/i.test(off.text), 'off: no eBay at all');
  const pre = await get(`/guides/${guide.slug}/`, { env: PRE });
  const links = ebayLinks(pre.text);
  assert.equal(links.length, guide.ideas.length);
  assert.ok(links.every(l => !new URL(l).searchParams.has('campid')));
});

test('L289: every dictionary has the eBay button, naming eBay', () => {
  for (const [lang, d] of Object.entries(dictionaries)) {
    assert.ok(typeof d['See prices on eBay'] === 'string' && d['See prices on eBay'].includes('eBay'), lang);
  }
});

// The eBay store (owner, 9 Dec 2026: «με δικό του κατάστημα όπως το Amazon σε όλες τις κατηγορίες»).
const ideasAll = site.guides.reduce((n, g) => n + g.ideas.length, 0);

test('L289: the UK home page has the eBay card after Amazon and AliExpress UK, linking to /stores/ebay/', async () => {
  const { r, text } = await get('/');
  assert.equal(r.status, 200);
  const cards = [...text.matchAll(/<li class="store-card">[\s\S]*?href="[^"]*\/stores\/([a-z0-9-]+)\/"/g)].map(m => m[1]);
  assert.deepEqual(cards.slice(0, 3), ['amazon', 'aliexpress-uk', 'ebay']);
  assert.ok(/Searches on ebay\.co\.uk for the ideas in our gift guides\./.test(text));
  assert.ok(!/<img[^>]*ebay/i.test(text), 'no eBay logo');
});

test('L289: /stores/ebay/ lists every idea of every guide with an eBay button and our campaign', async () => {
  const { r, text } = await get('/stores/ebay/');
  assert.equal(r.status, 200);
  const links = ebayLinks(text);
  assert.equal(links.length, ideasAll);
  for (const l of links) {
    const u = new URL(l);
    assert.equal(u.searchParams.get('campid'), site.ebay.campid);
    assert.equal(u.searchParams.get('customid'), 'ogw-stores-ebay');
  }
  for (const g of site.guides) assert.ok(text.includes(`/guides/${g.slug}/`), g.slug);
  assert.ok(/Gift ideas to search on eBay/.test(text));
  assert.ok(/#ad/.test(text) && /may earn a commission/.test(text));
  assert.ok(!/<img[^>]*ebay/i.test(text) && !/href="[^"]*\/(out|go)\//.test(text));
  const slash = await get('/stores/ebay');
  assert.equal(slash.r.status, 301);
});

test('L289: no eBay card for Greece, Germany or the US; their /stores/ebay/ is the noindex "not listed" page', async () => {
  for (const cc of ['GR', 'DE', 'US']) {
    const home = await get('/', { cc });
    assert.ok(!/\/stores\/ebay\//.test(home.text), cc);
    const p = await get('/stores/ebay/', { cc });
    assert.equal(ebayLinks(p.text).length, 0, cc);
    assert.ok(/noindex/.test(p.text), cc);
  }
});

test('L289: with AMAZON_LINKS off there is no eBay store at all; preview has it without our campaign; the sitemap has it only live', async () => {
  const off = await get('/', { env: {} });
  assert.ok(!/ebay/i.test(off.text));
  const offPage = await get('/stores/ebay/', { env: {} });
  assert.equal(offPage.r.status, 404);
  const pre = await get('/stores/ebay/', { env: PRE });
  assert.equal(ebayLinks(pre.text).length, ideasAll);
  assert.ok(ebayLinks(pre.text).every(l => !new URL(l).searchParams.has('campid')));
  const smOn = await get('/sitemap.xml');
  assert.ok(smOn.text.includes('https://megastoresgearworld.com/stores/ebay/'));
  const smPre = await get('/sitemap.xml', { env: PRE });
  assert.ok(!smPre.text.includes('/stores/ebay/'));
  const noCamp = { ...site, ebay: { ...site.ebay, campid: '' } };
  const w = createGuidesWorker(noCamp, { fetch: fakeFetch(), cache: null, now: () => NOW });
  const req = new Request(LIVE + '/stores/ebay/', { headers: { 'user-agent': BROWSER } });
  Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
  assert.equal((await w.fetch(req, ON)).status, 404, 'live without a campaign: no eBay page');
});

test('L289: every dictionary has the texts of the eBay store, naming eBay or ebay.co.uk', () => {
  const keys = ['Searches on ebay.co.uk for the ideas in our gift guides.', 'Gift ideas to search on eBay',
    'The ideas of our gift guides, each with a search on ebay.co.uk. Compare models, sellers and prices before you choose.',
    'Each button opens a search on ebay.co.uk, which shows the current models, sellers and prices.', '{0}: see prices on eBay'];
  for (const [lang, d] of Object.entries(dictionaries)) {
    for (const k of keys) assert.ok(typeof d[k] === 'string' && /ebay/i.test(d[k]) && !/amazon/i.test(d[k]), `${lang}: ${k}`);
  }
});
