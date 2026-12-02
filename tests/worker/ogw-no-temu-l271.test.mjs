// TEMU is gone from Mega Stores and from the Hub (lessons L271, 2 Dec 2026): the TEMU programme (Daisycon 18371) disapproved
// Gear World and chat 3 hid its products on the 5 sites (tools/cleanup-rules/closed.mjs, L225). A store the sites no
// longer show must not stay as a card, a page, a sitemap line, a name on the Hub's bar or a name in the app.
// Fake fetch, a fixed day, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../../sites/ogw/site.config.js';
import { createGuidesWorker, pagePaths } from '../../src/marketplace-guides.js';
import { MEGA_BAR_STORES, megaStoresFor, megaBarHtml, appConfig } from '../../sites/gwh/worker.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-12-03T12:00:00Z');
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function fakeFetch() {
  return async input => {
    const u = new URL(String(input));
    const r = u.searchParams.get('retailer');
    const to = u.searchParams.get('deliver_to') || 'US';
    const rows = [1, 2, 3].map(n => ({ product_name: `Item ${r} ${n}`, brand: 'Acme', retailer: r, stock_status: 'in_stock',
      image_url: `https://img.example/${n}.jpg`, delivers_to: [to], product_url: `https://${u.hostname}/product/p-${n}/` }));
    return new Response(JSON.stringify({ ok: true, products: rows }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}

async function get(path, cc = 'US') {
  const w = createGuidesWorker(site, { fetch: fakeFetch(), cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { headers: { 'user-agent': BROWSER } });
  Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, { AMAZON_LINKS: 'on' });
  return { r, text: await r.text() };
}

test('L271: no TEMU store on Mega Stores or on the Hub\'s list', () => {
  assert.equal(site.stores.some(s => s.slug === 'temu' || /temu/i.test(s.name)), false, 'Mega Stores');
  assert.equal(MEGA_BAR_STORES.some(s => s.slug === 'temu' || /temu/i.test(s.name)), false, 'the Hub bar');
  // The US still has its own Mega Stores (at least 3 stores, L232), Amazon first (L258), then Tameson.
  assert.deepEqual(megaStoresFor('US').slice(0, 2).map(s => s.slug), ['amazon', 'tameson']);
  assert.ok(site.stores.filter(s => (s.deliversTo || []).includes('US')).length >= 3);
});

test('L271: /us/ has no TEMU card, /us/stores/temu/ is not a page, the sitemap does not list it', async () => {
  const home = await get('/us/');
  assert.equal(home.r.status, 200);
  assert.ok(!home.text.includes('/stores/temu/') && !/>TEMU</.test(home.text), 'no TEMU card on /us/');
  assert.ok(home.text.includes('href="/us/stores/garvee/"'), 'the other US stores stay');
  const gone = await get('/us/stores/temu/');
  assert.equal(gone.r.status, 404, 'the old TEMU page is a 404');
  assert.ok(!pagePaths(site, 'on').some(p => p.includes('/stores/temu/')), 'no TEMU page to list');
  const sm = await get('/sitemap.xml', 'GB');
  assert.ok(!sm.text.includes('/stores/temu/'));
});

test('L271: the Hub\'s US bar and the app\'s Mega Stores card name no TEMU', () => {
  const bar = megaBarHtml('<div class="gwh2-mega-wrap"></div>', 'US');
  assert.ok(!bar.includes('data-store="temu"') && !bar.includes('TEMU'));
  const cfg = appConfig();
  assert.ok(cfg.mega_stores.US.includes('Amazon') && !cfg.mega_stores.US.includes('TEMU'));
  assert.ok(!Object.values(cfg.mega_stores).flat().includes('TEMU'));
});
