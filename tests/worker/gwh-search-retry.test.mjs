// GWH-SEARCH-RETRY (L325; the checker, 15-16 Dec 2026): «χειμερινά ελαστικά» on gearworld.gr gave 4 products in 5 s
// instead of 8, with partial: false, while an import kept Car Gear World busy. The category ask of L317 timed out and its
// products were dropped without a word. Now a failed category ask is asked once more, and an answer that still misses a
// site's products says partial: true with the site in failed_sites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import hub from '../../sites/gwh/worker.js';

const ROOT = new URL('../../sites/gwh/', import.meta.url);
const SITES = [
  ['CGW', 'Construction Gear World', 'constructiongearworld.com'], ['MGW', "Men's Gear World", 'mensgearworld.com'],
  ['WGW', "Women's Gear World", 'womensgearworld.com'], ['KGW', "Kids' Gear World", 'kidsgearworld.com'],
  ['HGW', 'Home Gear World', 'homegearworld.com'], ['TGW', 'Technology Gear World', 'technologygearworld.com'],
  ['AGW', 'Car Gear World', 'cargearworld.com'], ['VGW', 'Travel Gear World', 'travelgearworld.com']
];
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function makeEnv(ai) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('migrations/0002_mailerlite_sync.sql', ROOT), 'utf8').match(/CREATE TABLE IF NOT EXISTS subscribe_usage \([^;]+\);/)[0]);
  sql.exec('CREATE TABLE sites (id INTEGER PRIMARY KEY, site_key TEXT, site_name TEXT, domain TEXT, priority INTEGER, is_active INTEGER)');
  const add = sql.prepare('INSERT INTO sites (site_key, site_name, domain, priority, is_active) VALUES (?, ?, ?, ?, 1)');
  SITES.forEach(([k, n, d], i) => add.run(k, n, d, (i + 1) * 10));
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => { sql.prepare(text).run(...args); return { success: true }; }
  });
  return { gear_world_registry: { prepare: text => wrap(text) }, ...(ai ? { AI: ai } : {}) };
}

// Car Gear World: its category asks give 4 Greek winter tyres each, its usual search one product; the other sites one
// product per search. `categoryFails`: how many category asks answer 503 before they answer; `englishDown`: the hosts
// that answer 503 to the English words only (the second pass of a Greek search).
function fakeSites({ categoryFails = 0, englishDown = [] } = {}) {
  const asked = [];
  let failed = 0;
  const fetch = async url => {
    const u = new URL(url);
    asked.push(u);
    const host = u.hostname;
    const p = u.searchParams;
    const words = p.get('search') || '';
    let products = [];
    if (host === 'cargearworld.com' && p.has('category')) {
      if (failed < categoryFails) { failed++; return new Response('busy', { status: 503 }); }
      products = Array.from({ length: Number(p.get('limit') || 4) }, (_, i) => ({
        id: 1000 + i + (words === 'alpin' ? 100 : 0), product_name: `Winter ${words} #${i}`, brand: 'B', retailer: 'Elastika-Online GR',
        site_category: 'tyres-wheels', price: 80 + i, currency: 'EUR', delivers_to: ['GR']
      }));
    } else if (words) {
      if (/^[a-z ]+$/.test(words) && englishDown.includes(host)) return new Response('busy', { status: 503 });
      products = [{ id: 7, product_name: `${words} from ${host}`, brand: 'Test', retailer: /^[a-z ]+$/.test(words) ? 'Shop' : 'Shop GR', price: 20, currency: 'EUR', delivers_to: ['GR'] }];
    }
    return new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}

const englishAi = english => ({
  run: async (model, input) => /Translate the following product search query/.test(String(input.messages[0].content)) ? { response: english } : { response: '' }
});

async function search(q, { sites = fakeSites(), ai = null } = {}) {
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request(`https://gearworld.gr/api/search?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': BROWSER } });
    Object.defineProperty(req, 'cf', { value: { country: 'GR' } });
    const response = await hub.fetch(req, makeEnv(ai), { waitUntil: () => {} });
    return { status: response.status, data: await response.json(), asked: sites.asked };
  } finally {
    globalThis.fetch = saved;
  }
}
const categoryAsks = asked => asked.filter(u => u.hostname === 'cargearworld.com' && u.searchParams.has('category'));

test('L325: a category ask that fails once is asked again: the winter tyres come first and the answer is whole', async () => {
  const ok = await search('χειμερινά ελαστικά');
  assert.equal(ok.data.category_intent.id, 'car-winter-tyres');
  const asks = categoryAsks(ok.asked).length;
  const once = await search('χειμερινά ελαστικά', { sites: fakeSites({ categoryFails: 1 }) });
  assert.equal(once.status, 200);
  assert.equal(categoryAsks(once.asked).length, asks + 1, 'one ask more');
  assert.equal(once.data.category_intent.count, ok.data.category_intent.count, 'the same products as without the fault');
  assert.deepEqual(once.data.results.map(r => `${r.site}:${r.id}`), ok.data.results.map(r => `${r.site}:${r.id}`));
  assert.equal(once.data.partial, false);
  assert.deepEqual(once.data.failed_sites, []);
});

test('L325: a category ask that fails twice: the usual search still answers, and the answer says partial with Car Gear World', async () => {
  const down = await search('χειμερινά ελαστικά', { sites: fakeSites({ categoryFails: 99 }) });
  assert.equal(down.status, 200);
  assert.ok(down.data.results.length > 0, 'the usual search answers');
  assert.equal(down.data.category_intent, undefined);
  assert.equal(down.data.partial, true);
  assert.deepEqual(down.data.failed_sites, ['agw']);
  // Each ask twice, never more.
  const ok = await search('χειμερινά ελαστικά');
  assert.equal(categoryAsks(down.asked).length, 2 * categoryAsks(ok.asked).length);
});

test('L325: a Greek search whose English pass misses a site with fewer than 8 products says partial; a whole answer does not', async () => {
  const ai = englishAi('rugs');
  const whole = await search('χαλιά', { ai });
  assert.equal(whole.data.partial, false);
  assert.deepEqual(whole.data.failed_sites, []);
  const missed = await search('χαλιά', { ai, sites: fakeSites({ englishDown: ['homegearworld.com'] }) });
  assert.equal(missed.status, 200);
  assert.ok(missed.data.results.some(r => r.site === 'hgw'), 'its Greek products are still there');
  assert.equal(missed.data.partial, true);
  assert.deepEqual(missed.data.failed_sites, ['hgw']);
});
