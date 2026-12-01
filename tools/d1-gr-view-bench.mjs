#!/usr/bin/env node
// Lessons L263 (chat 1 for chat 5, 1 Dec 2026): /api/products of the Hub's Greek view (deliver_to=GR: a list of the shops
// that deliver to Greece, ~78% of the rows on WGW and HGW) on an older site at 1,000,000 products, measured the way lessons
// L105 and L159 ask: the real engine on the local D1 of wrangler (Miniflare), D1's own rows read (meta.rows_read) and the
// time of each call, for the live version (--old, default 0b860d18) and this one, on the same database. Synthetic
// products only (no feed data): the site's own category names in the live proportions of 1 Dec 2026 (read-only GROUP BY
// on WGW), the shop names of the Hub's Greek view (as stored, before retailerNames), shops of other countries, product
// groups by EAN, prices with ties, a few stale rows. Every answer of the two versions is compared (the same products in
// the same order, the same pagination).
//
//   node tools/d1-gr-view-bench.mjs --site wgw [--rows 1000000] [--old <commit>] [--out <file>]
//
// Nothing leaves this computer; wrangler keeps the local database in a temporary folder that is removed at the end, and
// the live version is taken with `git archive` into another temporary folder.
import { mkdtempSync, writeFileSync, rmSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SITE = opt('site', 'wgw');
const ROWS = Number(opt('rows', '1000000'));
const OLD = opt('old', '0b860d18');
// Rows per category name on the live WGW (1 Dec 2026, read-only): Clothing 201,313, Shoes 139,131, Beauty & Fragrances
// 182,834, Women's Jewellery 131,220, Bags & Accessories 74,891, Watches 7,007, EDC 210, Jewellery & Watches 152, Bags 9.
// Other sites: the same shape on their own names (the first name of each category, the first one the biggest).
const WGW_SHARE = { Clothing: 0.273, 'Beauty & Fragrances': 0.248, Shoes: 0.189, "Women's Jewellery": 0.178, 'Bags & Accessories': 0.102, Watches: 0.0095, 'Everyday Carry / EDC': 0.0003, 'Jewellery & Watches': 0.0002, Bags: 0.0001 };
const GREEK_SHARE = 0.78;

function random(seed) {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}
const q = v => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const day = (now, n) => new Date(now - n * 86400000).toISOString().slice(0, 19).replace('T', ' ');

function* inserts(site, greek, now) {
  const r = random(263);
  const names = [...new Set(Object.values(site.database.categories).flat())];
  const share = SITE === 'wgw' ? names.map(n => WGW_SHARE[n] || 0.0001) : names.map((_, i) => (i === 0 ? 0.3 : 0.7 / (names.length - 1)));
  const sum = share.reduce((t, x) => t + x, 0);
  const cumulative = [];
  share.reduce((t, x, i) => (cumulative[i] = t + x / sum), 0);
  const stored = Object.fromEntries(Object.entries(site.database.retailerNames || {}).map(([from, to]) => [to, from]));
  const greekStored = greek.map(n => stored[n] || n);
  const others = ['Example Tools UK', 'Sample Store UK', 'Demo Supplies UK', 'Test Outlet US'];
  const words = ['gift', 'set', 'pro', 'mini', 'classic', 'deluxe'];
  const prices = [4.99, 9.99, 10.95, 14.99, 19.99, 24.99, 29.99, 49.5, 89.9, 129, 199];
  const pool = Math.max(10, Math.floor(ROWS / 4));
  let batch = [];
  for (let i = 1; i <= ROWS; i++) {
    const a = r();
    const cat = names[Math.max(0, cumulative.findIndex(c => a <= c))];
    const retailer = r() < GREEK_SHARE ? greekStored[Math.floor(r() * greekStored.length)] : others[Math.floor(r() * others.length)];
    const s = r();
    const stock = s < 0.5 ? 'In Stock' : s < 0.7 ? 'in stock' : s < 0.85 ? 'Out of Stock' : s < 0.9 ? '1' : s < 0.95 ? '0' : '';
    const e = r();
    const ean = e < 0.45 ? String(5000000000000 + Math.floor(r() * pool)) : e < 0.7 ? '' : null;
    const u = r();
    const seen = day(now, u < 0.9 ? r() * 10 : 31 + r() * 30);
    const created = day(now, 1 + Math.floor(r() * 90));
    const brand = r() < 0.05 ? null : `Brand ${Math.floor(r() * 400)}`;
    const price = prices[Math.floor(r() * prices.length)] + (r() < 0.5 ? 0 : Math.floor(r() * 20) * 5);
    batch.push(`(${i}, ${q(`a${i}`)}, ${q(`m${i}`)}, ${q(retailer)}, ${q(cat)}, ${q(`Product ${i} ${words[Math.floor(r() * words.length)]}`)}, ${q(brand)}, ${price}, 'EUR', ${q(stock)}, 'https://img.example/x.jpg', 'https://www.awin1.com/cread.php?x=1', ${q(ean)}, ${r() < 0.97 ? 1 : 0}, ${q(created)}, ${q(seen)})`);
    if (batch.length === 250 || i === ROWS) {
      yield `INSERT INTO products (id, awin_product_id, merchant_product_id, retailer, site_category, product_name, brand, price, currency, stock_status, image_url, affiliate_url, ean, is_active, created_at, updated_at) VALUES ${batch.join(', ')};`;
      batch = [];
    }
  }
}

async function main() {
  const { getPlatformProxy } = await import(pathToFileURL(join(repo, 'node_modules', 'wrangler', 'wrangler-dist', 'cli.js')).href);
  const site = (await import(pathToFileURL(join(repo, 'sites', SITE, 'site.config.js')).href)).default;
  if (!site.database || site.database.layout !== 'legacy') throw new Error(`--site ${SITE}: an older site (cgw, mgw, wgw, kgw, hgw, ggw)`);
  // The live version's engine, from git (src/, sites/, promos/ only).
  const oldDir = mkdtempSync(join(tmpdir(), 'gw-l263-old-'));
  const tar = execFileSync('git', ['-C', repo, 'archive', '--format=tar', OLD, 'src', 'sites', 'promos', 'package.json'], { maxBuffer: 1 << 30 });
  writeFileSync(join(oldDir, 'v.tar'), tar);
  execFileSync('tar', ['-xf', join(oldDir, 'v.tar'), '-C', oldDir]);
  const engines = {
    old: await import(pathToFileURL(join(oldDir, 'src', 'engine.js')).href),
    new: await import(pathToFileURL(join(repo, 'src', 'engine.js')).href)
  };
  const oldSite = (await import(pathToFileURL(join(oldDir, 'sites', SITE, 'site.config.js')).href)).default;
  const { hubViewFor } = await import(pathToFileURL(join(repo, 'src', 'lib', 'visibility.js')).href);
  const db = await import(pathToFileURL(join(repo, 'src', 'db.js')).href);
  const now = Date.now();
  const greek = hubViewFor(site, 'GR', now).only || [];
  const dir = mkdtempSync(join(tmpdir(), 'gw-l263-'));
  mkdirSync(join(dir, 'state'), { recursive: true });
  writeFileSync(join(dir, 'w.js'), 'export default { fetch() { return new Response("") } }');
  writeFileSync(join(dir, 'wrangler.jsonc'), JSON.stringify({ name: 'bench', main: 'w.js', compatibility_date: '2025-09-01', d1_databases: [{ binding: 'DB', database_name: 'bench', database_id: 'local-bench' }] }));
  const proxy = await getPlatformProxy({ configPath: join(dir, 'wrangler.jsonc'), persist: { path: join(dir, 'state') } });
  const out = [];
  const say = line => { out.push(line); console.log(line); };
  try {
    const raw = proxy.env.DB;
    const t0 = Date.now();
    const schema = readFileSync(join(repo, 'tests', 'fixtures', 'ggw-legacy-schema.sql'), 'utf8').split('\n').map(l => l.replace(/--.*$/, '')).join(' ');
    await raw.exec(schema);
    for (const s of inserts(site, greek, now)) await raw.exec(s);
    // The live indexes: the L51 ones and LEGACY_FAST_INDEX_SQL (fast mode on, as on the live WGW and HGW).
    await raw.exec(`CREATE INDEX IF NOT EXISTS idx_products_active_category_price_id ON products(is_active, site_category, price, id);`);
    for (const sql of db.LEGACY_FAST_INDEX_SQL) await raw.prepare(sql).run();
    const n = await raw.prepare('SELECT COUNT(*) AS n, SUM(is_active) AS a FROM products').first();
    say(`${SITE.toUpperCase()} ${site.name}: ${n.n} products (${n.a} active), the Hub's Greek view lists ${greek.length} shops (~${Math.round(GREEK_SHARE * 100)}% of the rows); loaded with its indexes in ${Math.round((Date.now() - t0) / 1000)} s`);

    // --detail: every statement of the kept phase with its rows read and time (the view's long SELECT shortened).
    let read = 0;
    let log = null;
    const binding = () => {
      const count = (r, text, s) => {
        const n = Number(r && r.meta && r.meta.rows_read) || 0;
        read += n;
        if (log) log.push(`${String(n).padStart(9)} ${String(Date.now() - s).padStart(6)} ms  ${String(text).replace(/\s+/g, ' ').replace(/\(SELECT id, product_name, NULL AS product_slug.*?FROM products( INDEXED BY \w+)?\)/g, '(view$1)').slice(0, 300)}`);
      };
      const wrap = (st, text) => ({
        bind: (...a) => wrap(st.bind(...a), text),
        all: async () => { const s = Date.now(); const r = await st.all(); count(r, text, s); return r; },
        first: async () => { const s = Date.now(); const r = await st.all(); count(r, text, s); return (r.results || [])[0] || null; },
        run: async () => { const s = Date.now(); const r = await st.run(); count(r, text, s); return r; },
        raw: st,
        text
      });
      return { prepare: t => wrap(raw.prepare(t), t), batch: async list => { const s = Date.now(); const res = await raw.batch(list.map(x => x.raw)); res.forEach((r, i) => count(r, list[i].text, s)); return res; } };
    };
    const big = Object.keys(site.database.categories)[0];
    const calls = [
      ['all, page 1', '/api/products?deliver_to=GR&limit=24'],
      ['all, page 1, cache-buster', '/api/products?deliver_to=GR&limit=24&z=1&r=0.5'],
      ['all, page 5', '/api/products?deliver_to=GR&limit=24&page=5'],
      ['all, price low-high', '/api/products?deliver_to=GR&limit=24&sort=price-asc'],
      ['all, newest p2', '/api/products?deliver_to=GR&limit=24&sort=newest&page=2'],
      ['all, in stock under 20', '/api/products?deliver_to=GR&limit=24&stock=1&max=20'],
      [`${big}, page 1`, `/api/products?deliver_to=GR&limit=24&category=${big}`],
      ['all, UK visitor (no deliver_to)', '/api/products?limit=24']
    ];
    const results = {};
    for (const [label, engine, cfg] of [['live ' + OLD, engines.old, oldSite], ['this version', engines.new, site]]) {
      const worker = engine.createWorker(cfg);
      const DB = binding();
      results[label] = {};
      for (const [name, path] of calls) {
        const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 bench' } });
        Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
        read = 0;
        const s = Date.now();
        let status = 0, body = null;
        try {
          const res = await worker.fetch(req, { DB, CLICK_LOG: 'off', EDGE_CACHE: 'off', FX_FETCH: async () => { throw new Error('offline'); } }, { waitUntil: x => x });
          status = res.status;
          const text = await res.text();
          try { body = JSON.parse(text); } catch { body = text.slice(0, 80); }
        } catch (err) { status = `failed: ${String((err && err.message) || err).slice(0, 60)}`; }
        results[label][name] = { status, ms: Date.now() - s, rows: read, body };
        console.log(`  ${label.padEnd(16)} ${name.padEnd(34)} ${String(Date.now() - s).padStart(7)} ms ${String(read).padStart(11)} rows read  ${status}`);
      }
    }
    // The same lists with the counts and the census kept (the Worker keeps them 15 minutes and 1 hour per data centre; the
    // first call of a data centre pays them, the next ones read only the cards): listProducts() of each version, twice.
    const oldDb = await import(pathToFileURL(join(oldDir, 'src', 'db.js')).href);
    const hub = hubViewFor(site, 'GR', now);
    const lists = [['all, page 1', {}, 'featured', 1], ['all, page 5', {}, 'featured', 5], ['all, price low-high', {}, 'price-asc', 1], ['all, newest p2', {}, 'newest', 2],
      ['all, in stock under 20', { inStock: true, maxPrice: 20 }, 'featured', 1], [`${big}, page 1`, { category: big }, 'featured', 1]];
    const kept = {};
    for (const [label, mod, cfg] of [['old', oldDb, oldSite], ['new', db, site]]) {
      const store = new Map();
      mod.useMemo(async (name, a, seconds, compute) => { const k = `${name}:${JSON.stringify(a)}`; if (!store.has(k)) store.set(k, await compute()); return JSON.parse(JSON.stringify(store.get(k))); });
      for (const [name, f, sort, page] of lists) {
        mod.useLayout(cfg);
        const DB = binding();
        await mod.listProducts(DB, { ...f, view: hub }, { sort, page, perPage: 24 });
        read = 0;
        log = opt('detail', '') === name ? [] : null;
        const s = Date.now();
        await mod.listProducts(DB, { ...f, view: hub }, { sort, page, perPage: 24 });
        kept[`${label} ${name}`] = { ms: Date.now() - s, rows: read };
        if (log) { console.log(`--- ${label} ${name}\n${log.join('\n')}`); log = null; }
      }
      mod.useMemo(null);
    }
    say('');
    say(`with the counts kept (each next call of a data centre)  live ${OLD}: ms / rows read     this version: ms / rows read`);
    for (const [name] of lists) {
      const x = kept[`old ${name}`], y = kept[`new ${name}`];
      say(`${name.padEnd(42)} ${String(x.ms).padStart(8)} / ${String(x.rows).padStart(11)}   ${String(y.ms).padStart(8)} / ${String(y.rows).padStart(11)}`);
    }
    say('');
    say(`call (/api/products, Hub's Greek view)      live ${OLD}: ms / rows read     this version: ms / rows read    same answer`);
    let same = true;
    const [a, b] = Object.keys(results);
    for (const [name] of calls) {
      const x = results[a][name], y = results[b][name];
      const eq = x.status === y.status && isDeepStrictEqual(x.body && x.body.products, y.body && y.body.products) && isDeepStrictEqual(x.body && x.body.pagination, y.body && y.body.pagination);
      if (!eq) same = false;
      say(`${name.padEnd(42)} ${String(x.ms).padStart(8)} / ${String(x.rows).padStart(11)}   ${String(y.ms).padStart(8)} / ${String(y.rows).padStart(11)}    ${eq ? 'yes' : 'NO'}`);
    }
    say('');
    say(`the same products, order and pagination in every call: ${same ? 'yes' : 'NO'}`);
    say('(first call of a data centre: the count and the census read too; the Worker also keeps each answer 5 minutes and a copy of a day)');
    if (!same) process.exitCode = 1;
    if (opt('out', '')) writeFileSync(opt('out', ''), out.join('\n') + '\n');
  } finally {
    await proxy.dispose();
    rmSync(dir, { recursive: true, force: true });
    rmSync(oldDir, { recursive: true, force: true });
  }
}

await main();
