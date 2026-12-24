// GWH-SEARCH-EVERY-SITE (L369; the 07:20 report of 24 Dec 2026): Home, Sporty and Women's Gear World were missing from
// Hub searches (partial: true) and the same searches were complete later. A big site may need more than 4.5 s; the Hub now
// waits up to 7 s for each site, asks a site that still missed once more (3 s), and keeps all of it within one budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import hub, { HUB_SITE_WAIT_MS, HUB_SITE_RETRY_MS, HUB_SEARCH_BUDGET_MS } from '../../sites/gwh/worker.js';

const ROOT = new URL('../../sites/gwh/', import.meta.url);
const SITES = [
  ['CGW', 'Construction Gear World', 'constructiongearworld.com'], ['MGW', "Men's Gear World", 'mensgearworld.com'],
  ['WGW', "Women's Gear World", 'womensgearworld.com'], ['KGW', "Kids' Gear World", 'kidsgearworld.com'],
  ['HGW', 'Home Gear World', 'homegearworld.com'], ['TGW', 'Technology Gear World', 'technologygearworld.com'],
  ['SGW', 'Sporty Gear World', 'sportygearworld.com'], ['AGW', 'Car Gear World', 'cargearworld.com']
];
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function makeEnv() {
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
  return { gear_world_registry: { prepare: text => wrap(text) } };
}

// Each site answers 2 products. `plan[host]`: what its asks do, one entry per ask, in order: 'ok', 'busy' (503 at once),
// or a number of milliseconds to wait before answering (aborted by the Hub's timer like a real fetch).
function fakeSites(plan = {}) {
  const asked = [];
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    asked.push(u.hostname);
    const steps = plan[u.hostname] || [];
    const step = steps.length ? steps.shift() : 'ok';
    if (step === 'busy') return new Response('busy', { status: 503 });
    if (typeof step === 'number') {
      await new Promise((resolve, reject) => {
        const t = setTimeout(resolve, step);
        if (init.signal) init.signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('aborted', 'AbortError')); });
      });
    }
    const products = [1, 2].map(i => ({ id: i, product_name: `Lamp ${i} from ${u.hostname}`, brand: 'B', retailer: 'Shop', price: 20 + i, currency: 'GBP', delivers_to: ['GB'] }));
    return new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}

async function search(sites) {
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  const t0 = Date.now();
  try {
    const req = new Request('https://gearworldhub.com/api/search?q=lamp', { headers: { 'User-Agent': BROWSER } });
    Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
    const response = await hub.fetch(req, makeEnv(), { waitUntil: () => {} });
    return { status: response.status, data: await response.json(), ms: Date.now() - t0 };
  } finally {
    globalThis.fetch = saved;
  }
}

test('L369: the limits: 7 s for a site, 3 s for a second ask, 12 s for the whole search', () => {
  assert.equal(HUB_SITE_WAIT_MS, 7000);
  assert.equal(HUB_SITE_RETRY_MS, 3000);
  assert.equal(HUB_SEARCH_BUDGET_MS, 12000);
});

test('L369: a site that answers in 5 s (more than the old 4.5 s) is in the answer, asked once, partial false', async () => {
  const sites = fakeSites({ 'homegearworld.com': [5000] });
  const { status, data } = await search(sites);
  assert.equal(status, 200);
  assert.equal(data.partial, false);
  assert.deepEqual(data.failed_sites, []);
  assert.equal(data.sites.hgw, 2);
  assert.equal(sites.asked.filter(h => h === 'homegearworld.com').length, 1);
  assert.equal(data.retried_sites, undefined);
});

test('L369: a site that fails at once (503) is asked again and its products come in', async () => {
  const sites = fakeSites({ 'womensgearworld.com': ['busy'], 'sportygearworld.com': ['busy'] });
  const { data } = await search(sites);
  assert.equal(data.partial, false);
  assert.equal(data.sites.wgw, 2);
  assert.equal(data.sites.sgw, 2);
  assert.deepEqual([...data.retried_sites].sort(), ['sgw', 'wgw']);
  assert.equal(sites.asked.filter(h => h === 'womensgearworld.com').length, 2);
  assert.equal(data.count, SITES.length * 2);
});

test('L369: a site that fails twice is the only one missing: partial true, failed_sites names it', async () => {
  const sites = fakeSites({ 'homegearworld.com': ['busy', 'busy'] });
  const { data } = await search(sites);
  assert.equal(data.partial, true);
  assert.deepEqual(data.failed_sites, ['hgw']);
  assert.deepEqual(data.retried_sites, ['hgw']);
  assert.equal(data.sites.hgw, 0);
  assert.equal(data.count, (SITES.length - 1) * 2);
});

test('L369: a site past 7 s is cut off and asked once more; the search still ends inside its budget', { timeout: 20000 }, async () => {
  const sites = fakeSites({ 'sportygearworld.com': [9000, 'ok'] });
  const { data, ms } = await search(sites);
  assert.equal(data.partial, false);
  assert.equal(data.sites.sgw, 2);
  assert.deepEqual(data.retried_sites, ['sgw']);
  assert.ok(ms >= HUB_SITE_WAIT_MS - 100 && ms < HUB_SEARCH_BUDGET_MS, `took ${ms} ms`);
});

test('L369: the Hub has no list of open countries of its own: it passes the visitor\'s country, the sites decide', () => {
  for (const name of readdirSync(ROOT).filter(n => n.endsWith('.js'))) {
    const text = readFileSync(new URL(name, ROOT), 'utf8');
    assert.ok(!/open-countries|OPEN_COUNTRIES/.test(text), `${name} must not hold or import a list of open countries`);
  }
  const worker = readFileSync(new URL('worker.js', ROOT), 'utf8');
  assert.match(worker, /endpoint\.searchParams\.set\("deliver_to", deliverTo\)/);
});

test('L369: the lesson is written', () => {
  const lessons = readFileSync(new URL('../../docs/LESSONS.md', import.meta.url), 'utf8');
  assert.match(lessons, /\| L369 \|/);
});
