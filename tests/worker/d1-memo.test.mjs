// 10 Dec 2026 (chat 4, D1 query insights of 12 hours): the heavy statistics of the sites ran again whenever a page was not
// in the cache: on Women's Gear World the collection and list counts ~95 times x ~1.47 million rows, the census ("freshness
// per category and retailer") 98 times, on TGW the census 4 times in 3 minutes and the subcategory word count 2.3-2.7 s, and
// D1 answered "overloaded ... 10 second window" now and then on WGW, HGW, TGW and SGW. Now every one of these numbers is
// kept for an hour in the cache that all copies of the Worker share (src/lib/memo.js, src/db.js memo()), with and without
// fast mode, with a short stale-while-revalidate (one request reads D1 again, the others get the copy) and the copy kept a
// day for a busy D1. These tests prove: the second call within the hour reads nothing from D1; the numbers are exactly the
// ones read straight from D1; a key never mixes sites, views or layouts; the stale and busy rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as db from '../../src/db.js';
import { viewFor, homeView, visibleSql } from '../../src/lib/visibility.js';
import { edgeMemo, memoKeyUrl, memoPath, sharedQuestion, MEMO_VERSION, SWR_SECONDS, LEASE_SECONDS, KEEP_SECONDS, SHARED_MAX_CHARS } from '../../src/lib/memo.js';
import { TEST_DAY } from './test-clock.mjs';

const read = f => readFileSync(f, 'utf8');
const NOW = Date.parse(`${TEST_DAY}T12:00:00Z`);
const HOUR = 3600 * 1000;
const plain = x => JSON.parse(JSON.stringify(x));
const config = {
  agw: (await import('../../sites/agw/site.config.js')).default,
  wgw: (await import('../../sites/wgw/site.config.js')).default,
  tgw: (await import('../../sites/tgw/site.config.js')).default
};

function memD1(schema) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  const log = [];
  let fail = null;
  const run = (text, args, how) => {
    if (fail && !/sqlite_master/.test(text)) throw fail;
    log.push({ text, args });
    if (how === 'first') { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; }
    return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) };
  };
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => run(text, args, 'all'),
    first: async () => run(text, args, 'first')
  });
  return { sql, log, failWith: err => { fail = err; }, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}

// A cache like caches.default: a copy per URL, with its headers (what was put is what comes back).
function memCache() {
  const store = new Map();
  return {
    store,
    match: async key => (store.has(key.url) ? new Response(store.get(key.url).body, { headers: store.get(key.url).headers }) : undefined),
    put: async (key, res) => { store.set(key.url, { body: await res.text(), headers: Object.fromEntries(res.headers) }); }
  };
}

function random(seed) {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}

// Car Gear World (new layout): its migrations, with the indexes of fast mode (fast) and without them (slow).
function agwShop(seed, n = 400) {
  const all = readdirSync('sites/agw/migrations').sort().map(f => read(`sites/agw/migrations/${f}`));
  const fast = memD1(all.join('\n'));
  const slow = memD1(all.filter(t => !/idx_products_cat_featured/.test(t)).join('\n'));
  const retailers = ['Pneus.be', 'Neumaticos.es', 'VEVOR', 'Example Motor Parts', 'Sample Garage Supplies', 'Tooled Up'];
  const cats = ['tyres-wheels', 'garage-tools-equipment', 'ev-charging'];
  for (const d of [fast, slow]) {
    const ins = d.sql.prepare(`INSERT INTO products (stable_key, awin_advertiser_id, merchant_product_id, retailer, category_slug, subcategory, brand,
      product_name, product_slug, price, was_price, currency, in_stock, image_url, affiliate_url, gtin, is_active, first_seen_at, last_seen_at)
      VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'GBP', ?, 'https://img.example/x.jpg', 'https://example.com/x', ?, ?, ?, ?)`);
    const rr = random(seed);
    const p = a => a[Math.floor(rr() * a.length)];
    for (let i = 1; i <= n; i++) {
      const price = p([9.99, 19.5, 25, 49, 60, 99, 120]);
      ins.run(`k${i}`, `m${i}`, p(retailers), p(cats), p(['Summer', 'Winter', 'Drills', null]), p(['Michelin', 'Bosch', 'Ring', null]),
        `Product ${p(['summer', 'winter', 'drill', 'cable'])} ${i}`, `product-${i}`, price, rr() < 0.3 ? price * 1.5 : null, rr() < 0.8 ? 1 : 0,
        rr() < 0.7 ? String(4000000000000 + Math.floor(rr() * 80)) : null, rr() < 0.95 ? 1 : 0, `2026-10-${String(1 + Math.floor(rr() * 18)).padStart(2, '0')} 06:00:00`,
        p(['2026-09-01 06:00:00', '2026-10-02 06:00:00', '2026-10-19 06:00:00']));
    }
  }
  return { fast, slow };
}

// Women's Gear World (older layout): the table it has in production, the L51 indexes, and the indexes of L193 (fast).
const LEGACY = read('tests/fixtures/ggw-legacy-schema.sql');
const L51 = [
  'CREATE INDEX IF NOT EXISTS idx_products_active_category_price_id ON products(is_active, site_category, price, id);',
  `CREATE INDEX IF NOT EXISTS idx_products_group_key ON products(${db.LEGACY_GROUP_KEY});`,
  'CREATE INDEX IF NOT EXISTS idx_products_active_created ON products(is_active, created_at);'
];
function wgwShop(seed, n = 400) {
  const site = config.wgw;
  const fast = memD1(LEGACY + '\n' + L51.join('\n') + '\n' + db.LEGACY_FAST_INDEX_SQL.join('\n'));
  const slow = memD1(LEGACY + '\n' + L51.join('\n'));
  const names = Object.values(site.database.categories).flat();
  const away = Object.keys(site.deliversTo.retailers || {}).slice(0, 3);
  const retailers = ['Example Fashion UK', 'Sample Jewellery UK', ...Object.keys(site.database.retailerNames || {}).slice(0, 2), ...away];
  for (const d of [fast, slow]) {
    const r = random(seed);
    const p = a => a[Math.floor(r() * a.length)];
    const ins = d.sql.prepare(`INSERT INTO products (awin_product_id, merchant_product_id, retailer, site_category, subcategory, brand, product_name, price,
      currency, stock_status, image_url, affiliate_url, ean, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'GBP', ?, 'https://img.example/x.jpg', 'https://www.awin1.com/cread.php?x=1', ?, ?, ?, ?)`);
    for (let i = 1; i <= n; i++) {
      ins.run(`a${i}`, `m${i}`, p(retailers), p(names), p(['Sub A', 'Sub B', null]), p(['Acme', 'Zeta', null]), `Item ${p(['gift set', 'watch', 'bag'])} ${i}`,
        p([9.99, 15, 25, 49.5, 100, 149.99]), p(['In Stock', 'Out of Stock', '1', '']), r() < 0.6 ? String(5000000000000 + Math.floor(r() * 90)) : null,
        r() < 0.92 ? 1 : 0, `2026-10-${String(1 + Math.floor(r() * 18)).padStart(2, '0')} 06:00:00`, p(['2026-09-01 06:00:00', '2026-10-02 06:00:00', '2026-10-19 06:00:00']));
    }
  }
  return { fast, slow };
}

// Every number the sites keep (the ones that read every row of a category or of the site), for one view. The home page's
// cards and a list's cards are lists, read as before; with fast mode the count of a list is kept too (without it, the
// count of a list stays in one batch with its cards, as before).
const SUBS = [{ slug: 'a', name: 'Summer' }, { slug: 'b', name: 'Sub A' }, { slug: 'm', name: 'Drills', match: ['drill'] }];
async function numbers(site, d, view) {
  const slugs = site.categories.map(c => c.slug);
  const cat = slugs[0];
  const home = await db.homeData(d, slugs, { view });
  return {
    categoryCounts: await db.categoryCounts(d, view),
    stats: await db.stats(d, view, site),
    facets: await db.facets(d, cat, null, view),
    collection: await db.facets(d, slugs[slugs.length - 1], null, view),
    subcats: await db.subcategoryCounts(d, cat, SUBS, view),
    home: { categoryCounts: home.categoryCounts, totalProducts: home.totalProducts, retailers: home.retailers, lastUpdated: home.lastUpdated },
    homeCards: { deals: home.deals.map(x => x.id), newest: home.newest.map(x => x.id) }
  };
}
const list = (site, d, view) => db.listProducts(d, { category: site.categories[0].slug, view }, { sort: 'featured', page: 1, perPage: 24 });
// The statements that read a whole category or the whole site to count (what the memo keeps).
const counting = text => !/sqlite_master/.test(text) && /GROUP BY|MAX\((last_seen_at|updated_at)\)|^\s*SELECT (COUNT|MIN\(price\))/.test(text);

test('memo: fresh for its hour, then stale-while-revalidate (one request reads D1 again, the others get the copy), stale-if-busy for a day', async () => {
  let t = NOW;
  const cache = memCache();
  const memo = edgeMemo('womensgearworld.com', cache, { now: () => t });
  let reads = 0;
  let value = 'v1';
  const compute = async () => { reads++; return { n: value }; };
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v1' });
  assert.equal(reads, 1);
  const [url] = [...cache.store.keys()];
  assert.match(url, new RegExp(`^https://womensgearworld\\.com/__gw-memo/census/[0-9a-f]{32}\\?v=${MEMO_VERSION}$`));
  assert.equal(cache.store.get(url).headers['cache-control'], `public, max-age=${3600 + KEEP_SECONDS}`, 'kept an hour plus a day for a busy D1');
  // Within the hour: never D1.
  value = 'v2';
  t = NOW + HOUR - 1000;
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v1' });
  assert.equal(reads, 1, 'the second call within the hour does not read D1');
  // After the hour, within the short stale-while-revalidate: the first request takes the lease and reads D1 again; a
  // request at the same moment gets the copy at once.
  t = NOW + HOUR + 60 * 1000;
  let release;
  const slow = async () => { reads++; await new Promise(res => { release = res; }); return { n: value }; };
  const first = memo('census', { cutoff: '2026-09-21' }, 3600, slow);
  await new Promise(res => setTimeout(res, 20));
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v1' }, 'another request gets the copy');
  assert.equal(reads, 2, 'only one request reads D1 again');
  release();
  assert.deepEqual(await first, { n: 'v2' });
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v2' });
  assert.equal(reads, 2, 'the new copy is fresh again');
  // A lease ends by itself: a request that took it and failed does not block the others for longer than LEASE_SECONDS.
  t += HOUR + 30 * 1000;
  await assert.rejects(memo('census', { cutoff: '2026-09-21' }, 3600, async () => { reads++; throw new Error('D1_ERROR: no such table'); }), /no such table/);
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v2' }, 'within the lease: the copy');
  t += (LEASE_SECONDS + 1) * 1000;
  value = 'v3';
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, compute), { n: 'v3' }, 'after the lease: read again');
  // Past the stale-while-revalidate: read D1 at once; a busy D1 gets the copy (up to a day), any other error fails.
  t += HOUR + (SWR_SECONDS + 1) * 1000;
  const busy = async () => { reads++; throw new Error('D1 DB is overloaded. Too many resources consumed within a 10 second window.'); };
  assert.deepEqual(await memo('census', { cutoff: '2026-09-21' }, 3600, busy), { n: 'v3' }, 'D1 overloaded: the kept copy');
  await assert.rejects(memo('census', { cutoff: '2026-09-21' }, 3600, async () => { throw new Error('D1_ERROR: no such index: idx_products_old_cover'); }), /no such index/,
    'an error that is not "busy" still reaches the caller (noIndexRetry)');
  t += KEEP_SECONDS * 1000;
  await assert.rejects(memo('census', { cutoff: '2026-09-21' }, 3600, busy), /overloaded/, 'older than a day: no copy');
  // Nothing kept: a busy D1 fails as before.
  await assert.rejects(memo('census', { cutoff: 'other' }, 3600, busy), /overloaded/);
  // A cache that fails never fails the page.
  const broken = edgeMemo('womensgearworld.com', { match: async () => { throw new Error('cache down'); }, put: async () => { throw new Error('cache down'); } });
  assert.deepEqual(await broken('census', {}, 3600, async () => 7), 7);
  // A copy of another shape (the version before) is not used.
  const odd = memCache();
  const oddMemo = edgeMemo('womensgearworld.com', odd, { now: () => t });
  odd.store.set(await memoKeyUrl('womensgearworld.com', 'census', { x: 1 }), { body: '{"n":1}', headers: {} });
  assert.equal(await oddMemo('census', { x: 1 }, 3600, async () => 'read'), 'read');
});

test('memo keys: the site\'s own domain, the question and its view; a deploy that changes the categories or retailer names reads again', async () => {
  const a = await memoKeyUrl('womensgearworld.com', 'facets', { category: 'watches', view: null });
  assert.notEqual(a, await memoKeyUrl('mensgearworld.com', 'facets', { category: 'watches', view: null }), 'another site');
  assert.notEqual(a, await memoKeyUrl('womensgearworld.com', 'facets', { category: 'shoes', view: null }), 'another category');
  assert.notEqual(a, await memoKeyUrl('womensgearworld.com', 'count', { category: 'watches', view: null }), 'another question');
  assert.equal(a, await memoKeyUrl('womensgearworld.com', 'facets', { category: 'watches', view: null }), 'the same question, the same key');
  // The keys db.js asks for carry the layout of the config: a renamed category name gives other keys.
  const seen = [];
  db.useMemo(async (name, args, seconds, compute) => { seen.push(args.layout); return compute(); });
  try {
    const { fast } = wgwShop(5, 40);
    db.useLayout(config.wgw);
    await db.categoryCounts(fast, homeView(config.wgw, NOW));
    const renamed = { ...config.wgw, database: { ...config.wgw.database, categories: { ...config.wgw.database.categories, watches: ['Watches (renamed)'] } } };
    db.useLayout(renamed);
    await db.categoryCounts(fast, homeView(renamed, NOW));
  } finally {
    db.useMemo(null);
  }
  assert.ok(seen.length >= 2 && seen.every(s => /^[0-9a-f]{14}$/.test(s)), seen.join(' '));
  assert.notEqual(seen[0], seen[seen.length - 1], 'another config, another key');
  // A view changes the SQL only through its hidden and only retailers and its date (the args of every kept question).
  for (const code of ['agw', 'wgw', 'tgw']) {
    for (const cc of ['GB', 'BE', 'DE', 'GR', 'PL', 'US', 'FR', 'ZZ']) {
      const v = viewFor(config[code], cc, NOW);
      assert.deepEqual(visibleSql(v), visibleSql({ hidden: v.hidden || null, only: v.only || null, cutoff: v.cutoff || '' }), `${code} ${cc}`);
    }
  }
  // Prices are kept as the database has them (the page converts them for the visitor's currency afterwards), so no key
  // needs the currency: src/db.js never reads the exchange rates.
  assert.ok(!/from '\.\/lib\/fx\.js'|useRates|exchangeRates/.test(read('src/db.js')));
});

for (const [code, make] of [['agw', agwShop], ['wgw', wgwShop]]) {
  test(`${code.toUpperCase()}: every kept number is the one read from D1, per view; the second call within the hour reads nothing from D1 (with and without fast mode)`, async () => {
    const site = config[code];
    db.useLayout(site);
    const shop = make(code === 'agw' ? 3 : 4);
    const views = { none: null, GB: viewFor(site, 'GB', NOW), BE: viewFor(site, 'BE', NOW), PL: viewFor(site, 'PL', NOW), US: viewFor(site, 'US', NOW) };
    for (const kind of ['fast', 'slow']) {
      const d = shop[kind];
      assert.equal(await db.fastMode(d), kind === 'fast', `${code} ${kind}`);
      // Read straight from D1 (no memo), for each view.
      const expected = {};
      const lists = {};
      for (const [k, v] of Object.entries(views)) { expected[k] = plain(await numbers(site, d, v)); lists[k] = plain(await list(site, d, v)); }
      assert.notDeepEqual(expected.GB.categoryCounts, expected.none.categoryCounts, `${code}: the views really differ (the test means something)`);
      // The same through the memo, the views in turn: each view gets its own numbers, never another view's.
      let t = NOW;
      const cache = memCache();
      db.useMemo(edgeMemo(site.domain, cache, { now: () => t }));
      try {
        for (const k of ['GB', 'BE', 'none', 'PL', 'US']) {
          assert.deepEqual(plain(await numbers(site, d, views[k])), expected[k], `${code} ${kind} ${k}: first time`);
          assert.deepEqual(plain(await list(site, d, views[k])), lists[k], `${code} ${kind} ${k}: the list, first time`);
        }
        assert.ok([...cache.store.keys()].every(u => u.startsWith(`https://${site.domain}/__gw-memo/`)), 'the site\'s own keys');
        t = NOW + HOUR - 60 * 1000;
        for (const k of ['US', 'none', 'GB', 'PL', 'BE']) {
          const before = d.log.length;
          assert.deepEqual(plain(await numbers(site, d, views[k])), expected[k], `${code} ${kind} ${k}: second time`);
          const again = d.log.slice(before).filter(q => counting(q.text));
          assert.deepEqual(again.map(q => q.text.slice(0, 80)), [], `${code} ${kind} ${k}: no counting statement read again within the hour`);
          const atList = d.log.length;
          assert.deepEqual(plain(await list(site, d, views[k])), lists[k], `${code} ${kind} ${k}: the list, second time`);
          if (kind === 'fast') assert.deepEqual(d.log.slice(atList).filter(q => counting(q.text)).map(q => q.text.slice(0, 80)), [], `${code} ${k}: the list's count kept`);
        }
      } finally {
        db.useMemo(null);
      }
    }
  });
}

test('two sites in one cache, and a busy D1: each site keeps its own numbers; an overloaded D1 gets the kept numbers, not a 503', async () => {
  const cache = memCache();
  let t = NOW;
  const out = {};
  for (const [code, make] of [['agw', agwShop], ['wgw', wgwShop]]) {
    const site = config[code];
    db.useLayout(site);
    const { fast } = make(9);
    const view = homeView(site, NOW);
    const direct = plain(await db.stats(fast, view, site));
    db.useMemo(edgeMemo(site.domain, cache, { now: () => t }));
    try {
      assert.deepEqual(plain(await db.stats(fast, view, site)), direct, code);
      out[code] = { fast, direct, view };
    } finally {
      db.useMemo(null);
    }
  }
  assert.notDeepEqual(out.agw.direct, out.wgw.direct);
  // Two hours later D1 is overloaded: each site gets its own kept numbers.
  t = NOW + 2 * HOUR;
  for (const code of ['agw', 'wgw']) {
    const site = config[code];
    db.useLayout(site);
    out[code].fast.failWith(new Error('D1 DB is overloaded. Too many resources consumed within a 10 second window.'));
    db.useMemo(edgeMemo(site.domain, cache, { now: () => t }));
    try {
      assert.deepEqual(plain(await db.stats(out[code].fast, out[code].view, site)), out[code].direct, `${code}: the kept numbers`);
      await assert.rejects(db.facets(out[code].fast, site.categories[1].slug, null, out[code].view), /overloaded/, `${code}: nothing kept for that question: busy as before`);
    } finally {
      db.useMemo(null);
    }
  }
});

// ---- L315 (P1, owner's approval of 14 Dec 2026): the copy shared by every data centre, in the site's own D1 ----
// The table of the migration (the same statement on the 13 sites), and a D1 with first() and run() like the Worker's.
function sharedD1(withTable = true) {
  const sql = new DatabaseSync(':memory:');
  if (withTable) sql.exec(read('sites/agw/migrations/0006_gw_memo.sql'));
  const log = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    first: async () => { log.push(text); const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { log.push(text); const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { sql, log, prepare: text => stmt(text) };
}

test('L315: a data centre without a copy reads ONE row of gw_memo (another data centre\'s), and only one request in the world reads the products again', async () => {
  let t = NOW;
  const d1 = sharedD1();
  const london = memCache();
  const athens = memCache();
  const a = edgeMemo('cargearworld.com', london, { now: () => t, db: d1 });
  const b = edgeMemo('cargearworld.com', athens, { now: () => t, db: d1 });
  let reads = 0;
  let value = 'v1';
  const compute = async () => { reads++; return { rows: [{ c: 'tyres', n: 3 }], v: value }; };
  const args = { cutoff: '2026-11-14', layout: 'agw' };
  assert.deepEqual(await a('census', args, 3600, compute), { rows: [{ c: 'tyres', n: 3 }], v: 'v1' });
  assert.equal(reads, 1);
  const row = d1.sql.prepare('SELECT key, value, at, lease FROM gw_memo').all();
  assert.equal(row.length, 1);
  assert.equal(row[0].key, await memoPath('census', args), 'the key: the question without the domain (one database per site)');
  assert.equal(row[0].at, NOW);
  // Another data centre: the row, not the products.
  t = NOW + 10 * 60 * 1000;
  value = 'v2';
  assert.deepEqual(await b('census', args, 3600, compute), { rows: [{ c: 'tyres', n: 3 }], v: 'v1' });
  assert.equal(reads, 1, 'the second data centre read one row, not the products');
  assert.equal(athens.store.size, 1, 'and keeps it in its own cache');
  d1.log.length = 0;
  assert.deepEqual(await b('census', args, 3600, compute), { rows: [{ c: 'tyres', n: 3 }], v: 'v1' });
  assert.equal(d1.log.length, 0, 'then its own cache: not even the row');
  // After the hour: the first data centre to ask takes the lease of the row and reads the products; another data centre
  // at the same moment keeps the row's copy.
  t = NOW + HOUR + 60 * 1000;
  let release;
  const slow = async () => { reads++; await new Promise(res => { release = res; }); return { rows: [], v: value }; };
  const first = a('census', args, 3600, slow);
  await new Promise(res => setTimeout(res, 20));
  const third = edgeMemo('cargearworld.com', memCache(), { now: () => t, db: d1 });
  assert.deepEqual(await third('census', args, 3600, compute), { rows: [{ c: 'tyres', n: 3 }], v: 'v1' }, 'the lease is taken: the copy');
  assert.equal(reads, 2, 'one request in the world reads the products again');
  release();
  assert.deepEqual(await first, { rows: [], v: 'v2' });
  assert.equal(d1.sql.prepare('SELECT lease FROM gw_memo').get().lease, 0, 'the lease ends with the new copy');
  t += 60 * 1000;
  assert.deepEqual(await edgeMemo('cargearworld.com', memCache(), { now: () => t, db: d1 })('census', args, 3600, compute), { rows: [], v: 'v2' });
  assert.equal(reads, 2, 'everyone gets the new copy from the row');
  // A busy D1 while the row is old: the row's copy (up to a day), like the data centre's copy.
  t += 2 * HOUR;
  const busy = async () => { reads++; throw new Error('D1 DB is overloaded. Too many resources consumed within a 10 second window.'); };
  assert.deepEqual(await edgeMemo('cargearworld.com', memCache(), { now: () => t, db: d1 })('census', args, 3600, busy), { rows: [], v: 'v2' });
});

test('L315: only the heavy questions share (never a search, never the price history); too big stays per data centre; no table = as before', async () => {
  assert.equal(sharedQuestion('census', { cutoff: '' }), true);
  for (const n of ['catcounts', 'stats', 'collections', 'home', 'subcats', 'facets']) assert.equal(sharedQuestion(n, { view: null }), true, n);
  assert.equal(sharedQuestion('count', { sql: 'p.is_active = 1 AND p.category_slug = ?', binds: ['tyres'] }), true);
  assert.equal(sharedQuestion('count', { sql: '+p.is_active = 1 AND p.id IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ?)', binds: ['wiper'] }), false, 'a search');
  assert.equal(sharedQuestion('price-history', { code: 'agw' }), false);
  let t = NOW;
  const d1 = sharedD1();
  const big = 'x'.repeat(SHARED_MAX_CHARS + 10);
  assert.equal(await edgeMemo('technologygearworld.com', memCache(), { now: () => t, db: d1 })('stats', { a: 1 }, 3600, async () => big), big);
  assert.equal(d1.sql.prepare('SELECT COUNT(*) AS n FROM gw_memo').get().n, 0, 'too big: not in the table');
  const searchArgs = { sql: '+p.is_active = 1 AND p.id IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ?)', binds: ['x'] };
  await edgeMemo('technologygearworld.com', memCache(), { now: () => t, db: d1 })('count', searchArgs, 3600, async () => ({ n: 1 }));
  assert.equal(d1.sql.prepare('SELECT COUNT(*) AS n FROM gw_memo').get().n, 0, 'a search: not in the table');
  // A database without the table (before tools/memo-table.ps1): the numbers as before; after the first "no such table"
  // this copy of the Worker does not ask again.
  const none = sharedD1(false);
  const memo = edgeMemo('petsgearworld.com', memCache(), { now: () => t, db: none });
  let reads = 0;
  assert.deepEqual(await memo('census', { c: 1 }, 3600, async () => { reads++; return 5; }), 5);
  assert.deepEqual(await memo('catcounts', { c: 2 }, 3600, async () => { reads++; return 6; }), 6);
  assert.equal(reads, 2);
  assert.equal(none.log.filter(x => /gw_memo/.test(x)).length, 1, 'one try, then never again in this copy of the Worker');
  // Without a database (the price history, the tests): as before.
  assert.equal(await edgeMemo('petsgearworld.com', memCache(), { now: () => t })('census', { c: 3 }, 3600, async () => 7), 7);
});

test('L315: the 13 sites have the same gw_memo migration, ASCII, one statement; the Worker passes its D1 to the memo', () => {
  const stmt = 'CREATE TABLE IF NOT EXISTS gw_memo (key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL, lease INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;';
  const files = [];
  for (const code of ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw', 'tgw', 'agw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw']) {
    const f = readdirSync(`sites/${code}/migrations`).filter(x => /_gw_memo\.sql$/.test(x));
    assert.equal(f.length, 1, code);
    const text = read(`sites/${code}/migrations/${f[0]}`);
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(text), `${code}: ASCII`);
    assert.deepEqual(text.split('\n').filter(l => l.trim() && !l.startsWith('--')), [stmt], code);
    files.push(f[0]);
  }
  assert.match(read('src/engine.js'), /edgeMemo\(site\.domain, caches\.default, \{ db: env\.DB \}\)/);
  assert.match(read('tools/memo-table.ps1'), new RegExp(stmt.replace(/[()]/g, '\\$&')));
});
