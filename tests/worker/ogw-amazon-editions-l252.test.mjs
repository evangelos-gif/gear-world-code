// Lessons L252 (owner, 29 Nov 2026: «Amazon.com για ΗΠΑ με gearworldus-20, Amazon.nl για Ολλανδία με gearworldnl-21»; the
// Manager's block of 28 Nov 2026: bol.com on /nl/ and /be/ like the other stores of the editions; chat 5: the Hub's
// app-config.json): the editions of the US and the Netherlands have their own Amazon card and page, with that country's
// Amazon and Associates ID, under the same AMAZON_LINKS switch as Amazon UK; everything of Amazon UK stays as it was;
// bol.com is a store of /nl/ and /be/ (products from the Gear World sites, no bol.com link of ours); the Hub serves the
// app's lists. Fake fetch, a fixed day, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../../sites/ogw/site.config.js';
import {
  createGuidesWorker, editionAmazon, withEditionAmazon, amazonUrl, marketQuery, AMAZON_TAG, EDITIONS, editionStores, pagePaths, AMAZON_STATEMENT
} from '../../src/marketplace-guides.js';
import gwh, { appConfig, APP_HIDDEN_RETAILERS, MEGA_BAR_STORES, megaStoresFor } from '../../sites/gwh/worker.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-11-30T12:00:00Z');
const ON = { AMAZON_LINKS: 'on' };
const PRE = { AMAZON_LINKS: 'preview' };
const OFF = {};
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const GOOGLE = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const ed = cc => EDITIONS.find(e => e.country === cc);
const ideas = site.guides.reduce((n, g) => n + g.ideas.length, 0);

function makeFetch() {
  const calls = [];
  const f = async input => {
    const u = new URL(String(input));
    calls.push(u);
    const r = u.searchParams.get('retailer');
    const to = u.searchParams.get('deliver_to');
    const rows = [1, 2, 3].map(n => ({ product_name: `Item ${r} ${to} ${n}`, brand: 'Acme', retailer: r, stock_status: 'in_stock',
      image_url: `https://media.s-bol.com/${n}.jpg`, delivers_to: [to], product_url: `https://${u.hostname}/product/p-${n}/`, price: 9.99,
      affiliate_url: `https://${u.hostname}/out/${n}` }));
    return new Response(JSON.stringify({ ok: true, products: rows }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  f.calls = calls;
  return f;
}
async function get(path, { cc = null, ua = BROWSER, env = ON } = {}) {
  const fetch = makeFetch();
  const w = createGuidesWorker(site, { fetch, cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { headers: { 'user-agent': ua } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, env);
  return { r, text: await r.text(), calls: fetch.calls };
}
const links = (text, host) => [...text.matchAll(new RegExp(`href="(https://${host.replace(/\./g, '\\.')}/[^"]*)"`, 'g'))].map(m => m[1].replace(/&amp;/g, '&'));

test('L252: the US has amazon.com with gearworldus-20 and the Netherlands amazon.nl with gearworldnl-21; no other edition', () => {
  assert.deepEqual(editionAmazon(site, ed('US')), { host: 'www.amazon.com', tag: 'gearworldus-20', label: 'amazon.com', deliversTo: ['US'] });
  assert.deepEqual(editionAmazon(site, ed('NL')), { host: 'www.amazon.nl', tag: 'gearworldnl-21', label: 'amazon.nl', deliversTo: ['NL'] });
  for (const cc of ['GR', 'DE', 'AT', 'BE', 'PL', 'IE']) assert.equal(editionAmazon(site, ed(cc)), null, `${cc}: no Amazon of its own yet`);
  assert.equal(editionAmazon(site, null), null);
  // Only Amazon's own addresses and Associates IDs as Amazon gives them (-20 in the US, -21 in the UK and the EU).
  assert.ok(AMAZON_TAG.test('gearworld04-21') && AMAZON_TAG.test('gearworldus-20') && !AMAZON_TAG.test('gearworld') && !AMAZON_TAG.test('x-22'));
  const bad = { ...site, amazonEditions: { US: { host: 'www.amazon.com.evil.example', tag: 'gearworldus-20' }, NL: { host: 'www.amazon.nl', tag: 'nope' } } };
  assert.equal(editionAmazon(bad, ed('US')), null, 'not an Amazon address');
  assert.equal(editionAmazon(bad, ed('NL')), null, 'not an Associates ID');
  assert.equal(withEditionAmazon(site, ed('DE')), site, 'an edition without its own Amazon: the site as it is');
  assert.equal(withEditionAmazon(site, ed('US')).amazon.host, 'www.amazon.com');
  assert.equal(site.amazon.host, 'www.amazon.co.uk', 'Amazon UK unchanged');
  assert.equal(amazonUrl(withEditionAmazon(site, ed('US')), 'wireless earbuds', 'on'), 'https://www.amazon.com/s?k=wireless+earbuds&tag=gearworldus-20');
  assert.equal(amazonUrl(withEditionAmazon(site, ed('NL')), 'wireless earbuds', 'preview'), 'https://www.amazon.nl/s?k=wireless+earbuds');
  assert.equal(amazonUrl(site, 'wireless earbuds', 'on'), 'https://www.amazon.co.uk/s?k=wireless+earbuds&tag=gearworld04-21');
  assert.equal(marketQuery('hair styler uk plug'), 'hair styler');
  assert.equal(marketQuery('smart plug uk'), 'smart plug');
  assert.equal(amazonUrl(site, 'smart plug uk', 'on'), 'https://www.amazon.co.uk/s?k=smart+plug+uk&tag=gearworld04-21', 'Amazon UK keeps its words');
});

for (const [cc, host, tag, lang] of [['US', 'www.amazon.com', 'gearworldus-20', 'en-US'], ['NL', 'www.amazon.nl', 'gearworldnl-21', 'nl-NL']]) {
  const pre = ed(cc).prefix;
  test(`L252: ${pre}/stores/amazon/: every idea a search on ${host} with ${tag}, the statement in English, nothing of Amazon UK`, async () => {
    for (const [ua, who] of [[BROWSER, 'GB'], [BROWSER, cc], [GOOGLE, null]]) {
      const { r, text } = await get(`${pre}/stores/amazon/`, { ua, cc: who });
      assert.equal(r.status, 200);
      assert.ok(text.startsWith(`<!doctype html>\n<html lang="${lang}">`), lang);
      assert.equal(r.headers.get('Content-Language'), lang);
      assert.ok(text.includes(`<link rel="canonical" href="${LIVE}${pre}/stores/amazon/">`));
      assert.ok(!text.includes('name="robots"'), 'indexed');
      const out = links(text, host);
      assert.equal(out.filter(u => u.includes('/s?k=')).length, ideas, 'one search per idea');
      assert.ok(out.every(u => new URL(u).searchParams.get('tag') === tag), `every link with ${tag}`);
      assert.ok(out.every(u => !/\buk\b/i.test(new URL(u).searchParams.get('k') || '')), 'no UK words in the searches ("hair styler uk plug")');
      assert.ok(!/amazon\.co\.uk|gearworld04-21/.test(text), 'nothing of Amazon UK');
      assert.ok(text.includes(`<span lang="en-GB" translate="no">${AMAZON_STATEMENT}</span>`), 'the statement in English');
      assert.ok(/rel="sponsored nofollow noopener"/.test(text));
      assert.ok(!/[£€$]\s?\d/.test(text), 'no price');
      assert.ok(!/href="[^"]*\/(out|go)\//.test(text), 'no /out/ or /go/');
      assert.ok(text.includes(`<span translate="no">${host.replace('www.', '')}</span>`), 'the page names its Amazon');
    }
    // The test Worker: the same page without the ID; with Amazon links off: no page, and no word Amazon.
    const p = await get(`${pre}/stores/amazon/`, { env: PRE, cc });
    assert.equal(p.r.status, 200);
    assert.ok(links(p.text, host).length >= ideas && links(p.text, host).every(u => !u.includes('tag=')), 'preview: no Associates ID');
    const o = await get(`${pre}/stores/amazon/`, { env: OFF, cc });
    assert.equal(o.r.status, 404);
    assert.ok(!/amazon/i.test(o.text), 'off: no Amazon');
    const slash = await get(`${pre}/stores/amazon`, { cc });
    assert.equal(slash.r.status, 301);
    assert.equal(slash.r.headers.get('Location'), `${LIVE}${pre}/stores/amazon/`);
  });

  test(`L252: ${pre}/ shows its Amazon card first, and the statement at the foot while the links are live`, async () => {
    const { text } = await get(`${pre}/`, { cc });
    const cards = [...text.matchAll(new RegExp(`class="store-link" href="${pre}/stores/([a-z0-9-]+)/"`, 'g'))].map(m => m[1]);
    assert.equal(cards[0], 'amazon', 'the Amazon card first');
    assert.ok(text.includes(`<span translate="no">${host.replace('www.', '')}</span>`), 'its line names its Amazon');
    assert.ok(text.includes(AMAZON_STATEMENT), 'the statement');
    assert.ok(!/amazon\.co\.uk/.test(text) && !links(text, host).length, 'no Amazon link on the home page itself');
    for (const env of [OFF]) {
      const t = (await get(`${pre}/`, { cc, env })).text;
      assert.ok(!/amazon/i.test(t), 'off: no Amazon at all');
    }
  });
}

test('L252: the other editions keep no Amazon; their /stores/amazon/ is a 404', async () => {
  for (const cc of ['GR', 'DE', 'AT', 'BE', 'PL', 'IE']) {
    const pre = ed(cc).prefix;
    const home = await get(`${pre}/`, { cc });
    assert.ok(!/amazon/i.test(home.text), `${pre}/: no Amazon`);
    const a = await get(`${pre}/stores/amazon/`, { cc });
    assert.equal(a.r.status, 404, `${pre}/stores/amazon/`);
  }
});

test('L252: Amazon UK stays as it was; from the US or the Netherlands its page links to their own Amazon page', async () => {
  const uk = await get('/stores/amazon/', { cc: 'GB' });
  assert.equal(uk.r.status, 200);
  assert.ok(!uk.text.includes('amz-local') && !/amazon\.(com|nl)\//.test(uk.text), 'the UK page: Amazon UK only');
  assert.ok(links(uk.text, 'www.amazon.co.uk').every(u => new URL(u).searchParams.get('tag') === 'gearworld04-21'));
  const us = await get('/stores/amazon/', { cc: 'US' });
  assert.ok(us.text.includes('amz-abroad'), 'L246: the line that amazon.co.uk delivers to the UK');
  assert.ok(us.text.includes(`<a href="${LIVE}/us/stores/amazon/">United States: the same ideas, each with a search on <span translate="no">amazon.com</span>.</a>`));
  const nl = await get('/stores/amazon/', { cc: 'NL' });
  assert.ok(nl.text.includes(`<a href="${LIVE}/nl/stores/amazon/">Nederland: dezelfde ideeën, elk met een zoekopdracht op <span translate="no">amazon.nl</span>.</a>`));
  for (const cc of ['DE', 'GR', 'JP']) assert.ok(!(await get('/stores/amazon/', { cc })).text.includes('amz-local'), `${cc}: no link`);
  // The guides and the home page of the main address: Amazon UK for the UK only, as before (L210).
  const guide = await get(`/guides/${site.guides[0].slug}/`, { cc: 'US' });
  assert.ok(!/amazon\.(com|nl|co\.uk)\/s\?/.test(guide.text), 'a guide from the US: no Amazon search');
  const gb = await get(`/guides/${site.guides[0].slug}/`, { cc: 'GB' });
  assert.ok(links(gb.text, 'www.amazon.co.uk').length >= site.guides[0].ideas.length, 'a guide from the UK: Amazon UK as before');
});

test('L252: the legal pages give a visitor from the US or the Netherlands the Amazon statement while the links are on', async () => {
  for (const cc of ['US', 'NL']) {
    const t = (await get('/how-we-make-money/', { cc })).text;
    assert.ok(t.includes(AMAZON_STATEMENT) && t.includes('<h2 translate="no">Amazon</h2>'), `${cc}: the Amazon part`);
    assert.ok((await get('/about/', { cc })).text.includes(AMAZON_STATEMENT), `${cc}: about`);
    assert.ok(!/amazon/i.test((await get('/how-we-make-money/', { cc, env: OFF })).text), `${cc}: nothing with Amazon links off`);
  }
  for (const cc of ['DE', 'JP']) assert.ok(!(await get('/how-we-make-money/', { cc })).text.includes(AMAZON_STATEMENT), `${cc}: as before`);
  assert.ok((await get('/how-we-make-money/', { cc: 'GB' })).text.includes(AMAZON_STATEMENT), 'the UK as before');
});

test('L252: the sitemap lists /us/stores/amazon/ and /nl/stores/amazon/ only while the Amazon links are live', () => {
  const on = pagePaths(site, 'on');
  for (const p of ['/us/stores/amazon/', '/nl/stores/amazon/']) assert.ok(on.includes(p), p);
  for (const p of ['/de/stores/amazon/', '/be/stores/amazon/', '/gr/stores/amazon/']) assert.ok(!on.includes(p), p);
  for (const m of ['off', 'preview']) assert.ok(!pagePaths(site, m).some(p => /amazon/.test(p)), m);
});

test('L252: bol.com on /nl/ and /be/ (first after Amazon), its products read from the sites for the page\'s country, no bol.com link', async () => {
  const bol = site.stores.find(s => s.slug === 'bol-com');
  assert.equal(bol.name, 'bol.com', 'the retailer value of the sites');
  assert.deepEqual(bol.deliversTo, ['NL', 'BE']);
  for (const cc of ['NL', 'BE']) {
    const e = ed(cc);
    assert.equal(editionStores(site, e)[0].slug, 'bol-com', `${cc}: the first store`);
    const { r, text, calls } = await get(`${e.prefix}/stores/bol-com/`, { cc });
    assert.equal(r.status, 200);
    assert.ok(calls.length > 0 && calls.every(u => u.searchParams.get('retailer') === 'bol.com' && u.searchParams.get('deliver_to') === cc), `${cc}: read for ${cc}`);
    assert.equal(calls.length, 6, 'the first 6 of its sites');
    assert.ok((text.match(/<li class="pcard">/g) || []).length > 0, 'its products');
    assert.ok(!/bol\.com\/(nl|be)\/|partner\.bol\.com/.test(text), 'never a bol.com link of ours');
    assert.ok(!/href="[^"]*\/(out|go)\//.test(text) && !/€\s?\d|\d,\d\d\s?€/.test(text), 'no /out/, /go/ or price');
  }
  for (const cc of ['GB', 'US', 'DE']) {
    const { text } = await get('/', { cc });
    assert.ok(!text.includes('/stores/bol-com/'), `${cc}: not listed`);
  }
});

test('L252, L258: the Hub bar lists Amazon then bol.com for NL, bol.com first for BE, and /app-config.json gives the app the same lists', async () => {
  assert.deepEqual(megaStoresFor('NL').slice(0, 2).map(s => s.slug), ['amazon', 'bol-com'], 'L258: Amazon first, as on /nl/');
  assert.equal(megaStoresFor('BE')[0].slug, 'bol-com');
  assert.ok(!megaStoresFor('GB').some(s => s.slug === 'bol-com'));
  const cfg = appConfig();
  assert.deepEqual(cfg.hidden_retailers, APP_HIDDEN_RETAILERS);
  assert.ok(cfg.hidden_retailers.includes('bol.com'), 'bol.com: no alerts or reminders of any kind (L204), the app has price alerts');
  for (const [cc, names] of Object.entries(cfg.mega_stores)) {
    assert.ok(/^[A-Z]{2}$/.test(cc));
    assert.ok(names.length > 0 && names.length <= 60 && names.every(n => typeof n === 'string' && n.length <= 60), cc);
    // L258 (owner, 30 Nov 2026): the name Amazon only where its Mega Stores page has the Amazon card, never a link or a price.
    assert.equal(names.includes('Amazon'), ['GB', 'US', 'NL'].includes(cc), `${cc}: Amazon only for GB, US and NL`);
    assert.ok(!names.some(n => /amazon\./i.test(n)), `${cc}: a name, never an Amazon address`);
    if (names.includes('Amazon')) assert.equal(names[0], 'Amazon', `${cc}: Amazon first`);
    assert.deepEqual(names, megaStoresFor(cc).map(s => s.name), `${cc}: the bar's list`);
  }
  assert.deepEqual(Object.keys(cfg.mega_stores), [...new Set(MEGA_BAR_STORES.flatMap(s => s.deliversTo))].sort());
  assert.ok(cfg.mega_stores.GB.includes('AliExpress UK') && cfg.mega_stores.NL.includes('bol.com') && cfg.mega_stores.US.includes('Tameson') && !cfg.mega_stores.US.includes('TEMU'));
  // The route: JSON, the same for everyone, kept an hour by caches; HEAD without a body.
  const env = {};
  for (const method of ['GET', 'HEAD']) {
    const res = await gwh.fetch(new Request('https://gearworldhub.com/app-config.json', { method, headers: { 'user-agent': BROWSER } }), env, { waitUntil() {} });
    assert.equal(res.status, 200, method);
    assert.match(res.headers.get('Content-Type') || '', /^application\/json/);
    assert.equal(res.headers.get('Cache-Control'), 'public, max-age=3600');
    const body = await res.text();
    if (method === 'GET') assert.deepEqual(JSON.parse(body), cfg); else assert.equal(body, '');
  }
});
