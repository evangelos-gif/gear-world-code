// Lessons L193 (18 Nov 2026): the lists of L159 on the older database layout (CGW, MGW, WGW, KGW, HGW, GGW). With the
// indexes of LEGACY_FAST_INDEX_SQL (sites/<site>/migrations/0001_fast_lists.sql) each category is walked in the page's own
// order through its view (the index named inside it), each card's other offers found through the group key (the view's
// group_key column; CGW: its import's match table), and the counts, the filters and the census come from the covering
// index. These tests prove, on random shops in each site's own layout (its category names, renamed retailers, product
// groups, stale and hidden rows, collections), that every list, count, filter, home page and stats is exactly the one of
// the old queries, without the indexes, with them, and after they are dropped; that every statement stays inside D1's
// limits (100 values, 5 SELECTs in a UNION ALL); that the walks read in index order; and that a busy database answers with
// the page's copy or 503 on these sites too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import * as db from '../../src/db.js';
import { viewFor, homeView, cacheKeyUrl } from '../../src/lib/visibility.js';
import { isDbBusy, staleKeyUrl } from '../../src/lib/http.js';
import { writeCosts } from '../../tools/legacy-refresh-plan.mjs';
import { TEST_DAY } from './test-clock.mjs';

const read = f => readFileSync(f, 'utf8');
const NOW = Date.parse(`${TEST_DAY}T12:00:00Z`);
const OLD = ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw'];
const config = {};
for (const s of [...OLD, 'agw']) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const SCHEMA = read('tests/fixtures/ggw-legacy-schema.sql');
const PGO = 'CREATE TABLE product_group_offers (group_id INTEGER NOT NULL, product_id INTEGER NOT NULL UNIQUE, PRIMARY KEY (group_id, product_id));';
// The L51 indexes every older database has (CGW's own set is larger, lessons L51).
const L51 = [
  'CREATE INDEX IF NOT EXISTS idx_products_active_category_price_id ON products(is_active, site_category, price, id);',
  `CREATE INDEX IF NOT EXISTS idx_products_group_key ON products(${db.LEGACY_GROUP_KEY});`,
  'CREATE INDEX IF NOT EXISTS idx_products_active_created ON products(is_active, created_at);'
];

// D1's limits on one statement (the local D1 of wrangler refuses the same): at most 100 values ("too many SQL variables";
// with ?N the highest N), at most 5 SELECTs in one UNION ALL ("too many terms in compound SELECT"), 100,000 characters.
function d1Limits(text, args) {
  const numbered = [...text.matchAll(/\?(\d+)/g)].map(m => Number(m[1]));
  const values = numbered.length ? Math.max(...numbered) : args.length;
  assert.ok(values <= 100 && args.length <= 100, `too many SQL variables (${values}, ${args.length})`);
  assert.ok(text.length <= 100000, `statement of ${text.length} characters`);
  const terms = [1];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") quoted = !quoted;
    if (quoted) continue;
    if (ch === '(') terms.push(1);
    else if (ch === ')') assert.ok(terms.pop() <= 5, 'too many terms in compound SELECT');
    else if (/^UNION\b/.test(text.slice(i, i + 6)) && !/[A-Za-z_]/.test(text[i - 1] || '')) terms[terms.length - 1]++;
  }
  assert.ok(terms.pop() <= 5, 'too many terms in compound SELECT');
}
function memD1(schema) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  const log = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { d1Limits(text, args); log.push({ text, args }); return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { d1Limits(text, args); log.push({ text, args }); const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  return { sql, log, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const plain = x => JSON.parse(JSON.stringify(x));
const planOf = (d, q) => d.sql.prepare(`EXPLAIN QUERY PLAN ${q.text}`).all(...q.args).map(r => r.detail);

function random(seed) {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}
// The same random shop in the site's own layout, in two databases: with the indexes of L193 (fast) and without (slow).
// Its category names (WGW: two names for Watches and for Bags), its renamed retailers ("Joybuy UK" -> "Joybuy"), shops that
// some views hide (its own deliversTo), shared EANs and GTINs in specs_json, CGW's match groups, every stock text, prices
// with many ties, inactive rows, dates missing, stale prices, empty brands.
function shop(code, seed, n = 1000, extra = '') {
  const site = config[code];
  const schema = SCHEMA + '\n' + L51.join('\n') + (site.database.groupTable ? '\n' + PGO : '');
  const fast = memD1(schema + '\n' + db.LEGACY_FAST_INDEX_SQL.join('\n') + extra);
  const slow = memD1(schema);
  const r = random(seed);
  const pick = a => a[Math.floor(r() * a.length)];
  const names = Object.values(site.database.categories).flat();
  const away = Object.keys(site.deliversTo.retailers || {}).slice(0, 3);
  const renamed = Object.keys(site.database.retailerNames || {});
  const retailers = ['Example Tools UK', 'Sample Store UK', 'Demo Supplies UK', ...renamed, ...away];
  const stock = ['In Stock', 'in stock', ' IN STOCK ', 'Out of Stock', '1', '0', 'true', 'yes', 'Available to Order', '', null];
  const rows = [];
  for (let i = 1; i <= n; i++) {
    const ean = r() < 0.55 ? String(5000000000000 + Math.floor(r() * (n / 4))) : r() < 0.5 ? '' : null;
    const specs = ean ? null : r() < 0.3 ? JSON.stringify({ gtin: String(5000000000000 + Math.floor(r() * (n / 4))) }) : null;
    rows.push([`a${i}`, `m${i}`, pick(retailers), pick(names), pick(['Sub A', 'Sub B', 'Winter Boots', null]), pick(['Acme', 'Zeta', 'Brand 3', null, '']),
      `Item ${pick(['gift set', 'watch', 'bag', 'tool', 'boot'])} ${i}`, pick([4.99, 9.99, 10, 10.95, 19.99, 25, 49.5, 100, 149.99]), pick(['GBP', 'EUR', '', null]), pick(stock),
      ean, specs, r() < 0.9 ? 1 : 0, r() < 0.04 ? null : `2026-10-${String(1 + Math.floor(r() * 18)).padStart(2, '0')} 0${Math.floor(r() * 3)}:00:00`,
      pick(['2026-09-01 06:00:00', '2026-10-02 06:00:00', '2026-10-15 06:00:00', '2026-10-19 06:00:00', '2026-10-19 06:00:00'])]);
  }
  const groups = [];
  if (site.database.groupTable) for (let g = 1; g <= n / 8; g++) for (let k = 0; k < 2 + Math.floor(r() * 3); k++) groups.push([g, 1 + Math.floor(r() * n)]);
  for (const d of [fast, slow]) {
    const ins = d.sql.prepare(`INSERT INTO products (awin_product_id, merchant_product_id, retailer, site_category, subcategory, brand, product_name, price,
      currency, stock_status, image_url, affiliate_url, ean, specs_json, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'https://img.example/x.jpg', 'https://www.awin1.com/cread.php?x=1', ?, ?, ?, ?, ?)`);
    for (const row of rows) ins.run(...row);
    const g = groups.length ? d.sql.prepare('INSERT INTO product_group_offers (group_id, product_id) VALUES (?, ?) ON CONFLICT DO NOTHING') : null;
    for (const x of groups) g.run(...x);
  }
  return { fast, slow };
}
const views = site => ({ none: null, GB: viewFor(site, 'GB', NOW), all: viewFor(site, 'BE', NOW), US: viewFor(site, 'US', NOW), PL: viewFor(site, 'PL', NOW) });

test('L193: the older layout reads fast only with every index of LEGACY_FAST_INDEX_SQL (per layout); one missing, none, or a failing database: the old reads', async () => {
  for (const code of OLD) {
    const site = config[code];
    db.useLayout(site);
    const { fast, slow } = shop(code, 1, 30);
    assert.equal(await db.fastMode(fast), true, code);
    assert.equal(await db.fastMode(slow), false, code);
    for (const name of db.LEGACY_FAST_INDEXES) {
      const partial = memD1(SCHEMA + '\n' + (site.database.groupTable ? PGO : '') + '\n' + db.LEGACY_FAST_INDEX_SQL.join('\n') + `\nDROP INDEX ${name};`);
      assert.equal(await db.fastMode(partial), false, `${code} without ${name}`);
    }
  }
  assert.equal(await db.fastMode({ prepare: () => { throw new Error('D1_ERROR: boom'); } }), false);
  // The new layout's indexes are not the older layout's, and the answer is kept per layout for the same database.
  const both = shop('mgw', 2, 30);
  db.useLayout(config.agw);
  assert.equal(await db.fastMode(both.fast), false, 'a database with the older indexes under the new layout');
  db.useLayout(config.mgw);
  assert.equal(await db.fastMode(both.fast), true, 'and under its own layout');
  const agwFast = memD1(readdirSync('sites/agw/migrations').sort().map(f => read(`sites/agw/migrations/${f}`)).join('\n'));
  assert.equal(await db.fastMode(agwFast), false, 'a new-layout database under the older layout');
});

test('L193: every older site\'s migration is exactly LEGACY_FAST_INDEX_SQL (only indexes, ASCII); the view and the indexes share the stock and group-key text', () => {
  for (const code of OLD) {
    const text = read(`sites/${code}/migrations/0001_fast_lists.sql`);
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(text), `${code}: ASCII only`);
    const statements = text.split('\n').filter(l => l.trim() && !l.startsWith('--'));
    assert.deepEqual(statements, db.LEGACY_FAST_INDEX_SQL, code);
    assert.ok(statements.every(l => /^CREATE INDEX IF NOT EXISTS idx_products_\w+ ON products \(/.test(l)), code);
    // Lessons L206: and the one nullable column of the extra photos (tests/worker/product-photos.test.mjs).
    // And the table of the index allowlist (src/lib/seo-index.js, tests/worker/seo-index.test.mjs): a table of its own,
    // the products table unchanged.
    // And the table of the shared counts (L315, src/lib/memo.js): a table of its own too.
    assert.deepEqual(readdirSync(`sites/${code}/migrations`), ['0001_fast_lists.sql', '0002_product_images.sql', '0003_seo_index.sql', '0004_gw_memo.sql'], `${code}: only the indexes, the photo column (L206), the allowlist table and the shared counts (L315)`);
    assert.ok(!existsSync(`sites/${code}/migrations/0001_init.sql`), `${code}: no table of its own (L28)`);
  }
  assert.deepEqual(db.LEGACY_FAST_INDEXES, ['idx_products_active_category', 'idx_products_active_category_price_id', 'idx_products_active_created',
    'idx_products_group_key', 'idx_products_old_featured', 'idx_products_old_newest', 'idx_products_old_cover']);
  // The first four are those the live databases have (L51 and CGW's plain category index): the same text, so the tool
  // finds them and writes nothing for them.
  const norm = s => s.toLowerCase().replace(/\s+/g, '').replace('ifnotexists', '').replace(/;$/, '');
  assert.deepEqual(db.LEGACY_FAST_INDEX_SQL.slice(1, 4).map(norm).sort(), L51.map(norm).sort());
  assert.equal(norm(db.LEGACY_FAST_INDEX_SQL[0]), norm('CREATE INDEX idx_products_active_category ON products(is_active, site_category)'));
  // The view's in_stock and the featured and cover indexes: one text, so SQLite reads the featured order from the index.
  db.useLayout(config.cgw);
  const d = memD1(SCHEMA + '\n' + PGO);
  return db.listProducts(d, { category: 'ppe' }, {}).then(() => {
    assert.ok(d.log.some(q => q.text.includes(`${db.LEGACY_IN_STOCK} AS in_stock`)));
    assert.ok(db.LEGACY_FAST_INDEX_SQL[4].includes(`(${db.LEGACY_IN_STOCK}) DESC`) && db.LEGACY_FAST_INDEX_SQL[6].includes(`(${db.LEGACY_IN_STOCK})`));
    assert.ok(db.LEGACY_FAST_INDEX_SQL[6].includes(`(${db.LEGACY_GROUP_KEY})`));
  });
});

test('L193: byNumber() names every value by its number, never a ? inside quotes', () => {
  assert.deepEqual(db.byNumber("p.a = ? AND p.b IN (?, ?) AND replace(x, '?', ' ') = ?"), { sql: "p.a = ?1 AND p.b IN (?2, ?3) AND replace(x, '?', ' ') = ?4", next: 5 });
  assert.deepEqual(db.byNumber('LIMIT ? OFFSET ?', 7), { sql: 'LIMIT ?7 OFFSET ?8', next: 9 });
  assert.deepEqual(db.byNumber('p.x = 1'), { sql: 'p.x = 1', next: 1 });
});

for (const code of OLD) {
  test(`L193 ${code.toUpperCase()}: every list, count, filter, home page and stats of fast mode is exactly the old one (random shops, 5 views, 5 sorts, filters, every page)`, async () => {
    const site = config[code];
    db.useLayout(site);
    const slugs = site.categories.map(c => c.slug);
    const sorts = ['featured', 'price-asc', 'price-desc', 'newest', 'saving'];
    const filters = [{}, { brand: 'Acme' }, { retailer: 'Sample Store UK' }, { maxPrice: 15 }, { minPrice: 40, inStock: true }];
    let lists = 0;
    const { fast, slow } = shop(code, 7 + OLD.indexOf(code));
    for (const [vn, view] of Object.entries(views(site))) {
      for (const cat of slugs) {
        for (const sort of sorts) {
          for (const extra of vn === 'GB' || vn === 'none' ? filters : filters.slice(0, 2)) {
            const f = { category: cat, view, ...extra };
            const first = plain(await db.listProducts(slow, f, { sort, page: 1, perPage: 24 }));
            for (let page = 1; page <= Math.max(1, first.pages) + 1; page++) {
              const a = page === 1 ? first : plain(await db.listProducts(slow, f, { sort, page, perPage: 24 }));
              assert.deepEqual(plain(await db.listProducts(fast, f, { sort, page, perPage: 24 })), a, `${vn} ${cat} ${sort} ${JSON.stringify(extra)} page ${page}`);
              lists++;
            }
          }
        }
        assert.deepEqual(plain(await db.facets(fast, cat, null, view)), plain(await db.facets(slow, cat, null, view)), `facets ${vn} ${cat}`);
        const subs = (site.categories.find(c => c.slug === cat) || {}).subcategories;
        if (subs) {
          assert.deepEqual(plain(await db.subcategoryCounts(fast, cat, subs, view)), plain(await db.subcategoryCounts(slow, cat, subs, view)), `subcategories ${vn} ${cat}`);
          for (const s of subs) assert.deepEqual(plain(await db.listProducts(fast, { category: cat, subcategory: s.name, view }, { sort: 'featured' })), plain(await db.listProducts(slow, { category: cat, subcategory: s.name, view }, { sort: 'featured' })));
        }
      }
      for (const q of ['gift', 'watch bag']) assert.deepEqual(plain(await db.listProducts(fast, { search: q, view }, { sort: 'featured' })), plain(await db.listProducts(slow, { search: q, view }, { sort: 'featured' })), `search ${q} ${vn}`);
      assert.deepEqual(plain(await db.listProducts(fast, { retailer: 'Sample Store UK', view }, { sort: 'price-asc' })), plain(await db.listProducts(slow, { retailer: 'Sample Store UK', view }, { sort: 'price-asc' })), `one shop ${vn}`);
      assert.deepEqual(plain(await db.homeData(fast, slugs, { view })), plain(await db.homeData(slow, slugs, { view })), `home ${vn}`);
      assert.deepEqual(plain(await db.categoryCounts(fast, view)), plain(await db.categoryCounts(slow, view)), `categoryCounts ${vn}`);
      assert.deepEqual(plain(await db.stats(fast, view, site)), plain(await db.stats(slow, view, site)), `stats ${vn}`);
    }
    assert.deepEqual(plain(await db.stats(fast, homeView(site, NOW), site)), plain(await db.stats(slow, homeView(site, NOW), site)), 'stats of the home view');
    assert.ok(lists > 900, `${lists} lists compared`);
    // Fast mode really answered them: the walks, the census and the covering index were read.
    assert.ok(fast.log.some(q => /NOT EXISTS/.test(q.text)) && fast.log.some(q => /INDEXED BY idx_products_old_cover/.test(q.text)), 'fast mode was used');
    assert.ok(!slow.log.some(q => /INDEXED BY|\?\d/.test(q.text)), 'the old reads have no index named and no numbered value');
  });
}

test('L193: a big category is walked in its sort\'s own index (no sort of the category), the other offers through the group key or CGW\'s match table; counts, filters and census from the covering index', async () => {
  const ORDER = { featured: 'idx_products_old_featured', 'price-asc': 'idx_products_active_category_price_id', 'price-desc': 'idx_products_active_category_price_id',
    newest: 'idx_products_old_newest', saving: 'idx_products_active_category' };
  for (const code of ['cgw', 'hgw']) {
    const site = config[code];
    db.useLayout(site);
    const { fast } = shop(code, 21, 3000);
    const big = Object.keys(site.database.categories)[0];
    for (const [sort, index] of Object.entries(ORDER)) {
      fast.log.length = 0;
      await db.listProducts(fast, { category: big, view: viewFor(site, 'GB', NOW) }, { sort, page: 2 });
      const walk = fast.log.find(q => /NOT EXISTS/.test(q.text));
      assert.ok(walk, `${code} ${sort}: walked`);
      const plan = planOf(fast, walk);
      assert.ok(plan.some(d => d.startsWith(`SEARCH products USING INDEX ${index} (is_active=? AND site_category=?)`)), `${code} ${sort}: ${plan.join(' | ')}`);
      // The only scans: the one list of the other offers (L262), a few constant rows read once (MATERIALIZE).
      assert.ok(!plan.some(d => /TEMP B-TREE FOR ORDER BY/.test(d) || (/^SCAN/.test(d) && !/^SCAN (gw_l\d+|\d+ CONSTANT ROWS)$/.test(d))), `${code} ${sort}: no sort, no scan: ${plan.join(' | ')}`);
      if (code === 'cgw') assert.ok(plan.some(d => /SEARCH g USING (COVERING )?INDEX \S+ \(group_id=\?\)/.test(d)), `${code} ${sort}: the import's match by group_id`);
      else assert.ok(plan.filter(d => /idx_products_group_key/.test(d)).every(d => /SEARCH products USING INDEX idx_products_group_key \(<expr>=\?\)/.test(d)) && plan.some(d => /idx_products_group_key/.test(d)), `${code} ${sort}: the group key`);
      assert.ok(!/ROW_NUMBER\(\) OVER/.test(walk.text), `${code} ${sort}: no numbering`);
    }
    fast.log.length = 0;
    await db.listProducts(fast, { category: big, view: viewFor(site, 'GB', NOW) }, { sort: 'featured' });
    await db.facets(fast, big, null, viewFor(site, 'GB', NOW));
    await db.homeData(fast, site.categories.map(c => c.slug), { view: viewFor(site, 'GB', NOW) });
    for (const q of fast.log.filter(x => /INDEXED BY idx_products_old_cover/.test(x.text))) {
      const plan = planOf(fast, q).join(' | ');
      assert.match(plan, /USING COVERING INDEX idx_products_old_cover/, `${code}: ${q.text.slice(0, 80)} ${plan}`);
    }
    assert.ok(fast.log.filter(x => /INDEXED BY idx_products_old_cover/.test(x.text)).length >= 5, 'count, 3 filters, census');
    const newest = fast.log.find(x => /INDEXED BY idx_products_active_created/.test(x.text));
    const plan = planOf(fast, newest);
    assert.ok(plan.some(d => d.startsWith('SEARCH products USING INDEX idx_products_active_created (is_active=?)')) && !plan.some(d => /TEMP B-TREE FOR ORDER BY/.test(d)), `home newest: ${plan.join(' | ')}`);
    assert.ok(!fast.log.some(q => /ROW_NUMBER\(\) OVER/.test(q.text)), 'no numbering on the category page and the home page');
  }
});

test('L193: two names of one category (WGW Watches) are merged walks; a collection of 6 names (WGW Gifts for Her) in groups of 5 (D1 takes 5 SELECTs in one UNION ALL)', async () => {
  // The real WGW, Priority A included (L234, 28 Nov 2026: 13 more names hidden in the UK view): the walk of the 6 names was
  // 89,419 characters, just inside D1_SQL_CHARS; with the list of the other offers written once (L262) about 60,300, and
  // the test of L262 below measures the room that leaves.
  const site = config.wgw;
  db.useLayout(site);
  const { fast, slow } = shop('wgw', 31, 3000);
  const gifts = site.categories.find(c => c.collection).slug;
  const giftNames = site.categories.find(c => c.collection).collection.from.flatMap(c => site.database.categories[c]);
  assert.ok(giftNames.length > 5, `${giftNames.length} names`);
  for (const [cat, terms] of [['watches', 2], ['bags-accessories', 2], [gifts, giftNames.length]]) {
    for (const sort of ['featured', 'newest', 'price-desc']) {
      for (const page of [1, 3]) {
        fast.log.length = 0;
        const view = viewFor(site, 'GB', NOW);
        const b = plain(await db.listProducts(fast, { category: cat, view }, { sort, page }));
        assert.deepEqual(b, plain(await db.listProducts(slow, { category: cat, view }, { sort, page })), `${cat} ${sort} ${page}`);
        const walk = fast.log.find(q => /NOT EXISTS/.test(q.text));
        assert.ok(walk, `${cat} ${sort}: walked`);
        assert.equal((walk.text.match(/UNION ALL/g) || []).length, terms - 1, `${cat}: one walk per name`);
        if (terms > 5) assert.equal((walk.text.match(/SELECT \* FROM \(/g) || []).length, Math.ceil(terms / 5), `${cat}: groups of 5`);
        const plan = planOf(fast, walk);
        assert.ok(plan.some(d => d === 'MERGE (UNION ALL)'), `${cat} ${sort}: merged`);
        assert.equal(plan.filter(d => /^SEARCH products USING INDEX idx_products_(old_featured|old_newest|active_category_price_id) \(is_active=\? AND site_category=\?\)$/.test(d)).length, terms, `${cat} ${sort}: each name in the index`);
        assert.ok(b.products.every(p => !('fh' in p)), 'the shuffle column is not on the cards');
      }
    }
  }
});

test('L193: D1\'s 100 values: HGW\'s UK view (41 hidden retailers) with every filter is walked with each value bound once', async () => {
  const site = config.hgw;
  db.useLayout(site);
  const view = viewFor(site, 'GB', NOW);
  assert.ok(view.hidden.length >= 35, `${view.hidden.length} hidden`);
  const { fast, slow } = shop('hgw', 41, 3000);
  const f = { category: 'home-decor', view, brand: 'Acme', retailer: 'Sample Store UK', minPrice: 5, maxPrice: 200, inStock: true };
  // With every filter few rows are left (numbered, as before); with the price range only, the category is walked.
  for (const extra of [{}, { brand: '', retailer: '', inStock: false }]) {
    fast.log.length = 0;
    const b = plain(await db.listProducts(fast, { ...f, ...extra }, { sort: 'featured' }));
    assert.deepEqual(b, plain(await db.listProducts(slow, { ...f, ...extra }, { sort: 'featured' })));
  }
  const walk = fast.log.find(q => /NOT EXISTS/.test(q.text));
  // Since L199 the UK view also hides the 20 Linkwise shops (Greece only): 60 names. Since L202 they are quoted text in
  // the SQL, not values, so the walk's values are only those of the other filters, and every name is in the text.
  assert.ok(walk && walk.args.length <= 20, `${walk && walk.args.length} values`);
  for (const n of view.hidden) assert.ok(walk.text.includes(`'${n.replace(/'/g, "''")}'`), `${n} is in the SQL`);
});

test('L202: "p." and "?" inside quoted names are text, never a column or a value', () => {
  const where = "p.is_active = 1 AND likelihood(+p.retailer NOT IN ('Shop p.co', 'O''Neill p.x', 'What?') AND +p.last_seen_at >= ?, 1.0) AND p.price <= ?";
  assert.equal(db.asOther(where), "o.is_active = 1 AND likelihood(+o.retailer NOT IN ('Shop p.co', 'O''Neill p.x', 'What?') AND +o.last_seen_at >= ?, 1.0) AND o.price <= ?");
  assert.deepEqual(db.byNumber(where), { sql: "p.is_active = 1 AND likelihood(+p.retailer NOT IN ('Shop p.co', 'O''Neill p.x', 'What?') AND +p.last_seen_at >= ?1, 1.0) AND p.price <= ?2", next: 3 });
});

test('L202: 600 shops that do not deliver to the UK (names with a quote, a ? and "p."): every statement stays inside D1\'s limits, the same pages as the old queries, none of them in the UK view', async () => {
  // The new country filter (lessons L202): the hidden names are quoted text in the SQL, so the UK view of a site can hide
  // any number of shops. Before, every name was one of D1's 100 values and ~62 names was the limit (L193, L199).
  const tricky = ["O'Neill GR", 'Shop p.co GR', 'What? GR', "Bob''s GR"];
  const many = Array.from({ length: 600 }, (_, i) => `Shop ${String(i + 1).padStart(3, '0')} GR`);
  const extra = {};
  for (const n of [...tricky, ...many]) extra[n] = ['GR'];
  const base = config.hgw;
  config.hgw600 = { ...base, deliversTo: { ...base.deliversTo, retailers: { ...extra, ...base.deliversTo.retailers } } };
  try {
    const site = config.hgw600;
    db.useLayout(site);
    const view = viewFor(site, 'GB', NOW);
    assert.ok(view.hidden.length >= 604, `${view.hidden.length} hidden`);
    for (const n of tricky) assert.ok(view.hidden.includes(n), n);
    const { fast, slow } = shop('hgw600', 7, 1500);
    for (const f of [{ category: 'home-decor', view }, { category: 'home-decor', view, brand: 'Acme', minPrice: 5, maxPrice: 200, inStock: true }, { view, search: 'gift' }]) {
      for (const sort of ['featured', 'price-asc', 'newest']) {
        fast.log.length = 0;
        const a = plain(await db.listProducts(fast, f, { sort }));
        const b = plain(await db.listProducts(slow, f, { sort }));
        assert.deepEqual(a, b, `${JSON.stringify({ ...f, view: 'GB' })} ${sort}`);
        const shown = JSON.stringify(a);
        for (const n of tricky) assert.ok(!shown.includes(JSON.stringify(n).slice(1, -1)), `${n} is not in the UK view`);
        assert.ok(fast.log.length > 0);
      }
    }
    // The other views read the same way (the all view hides the Greek feeds too: their language is Greek, L165, L199).
    for (const v of [viewFor(site, 'BE', NOW), viewFor(site, 'US', NOW), viewFor(site, 'GR', NOW)]) {
      assert.deepEqual(plain(await db.listProducts(fast, { category: 'home-decor', view: v }, { sort: 'featured' })),
        plain(await db.listProducts(slow, { category: 'home-decor', view: v }, { sort: 'featured' })));
    }
  } finally {
    delete config.hgw600;
    db.useLayout(config.hgw);
  }
});

test('L193: indexes dropped, or one of another text, while fast mode thinks they are there: the same pages the old way, never an error', async () => {
  const site = config.mgw;
  db.useLayout(site);
  const view = viewFor(site, 'GB', NOW);
  const slugs = site.categories.map(c => c.slug);
  const asks = [
    d => db.listProducts(d, { category: 'clothing', view }, { sort: 'featured' }),
    d => db.listProducts(d, { category: 'clothing', view }, { sort: 'newest', page: 2 }),
    d => db.facets(d, 'clothing', null, view),
    d => db.homeData(d, slugs, { view }),
    d => db.stats(d, homeView(site, NOW), site),
    d => db.categoryCounts(d, view)
  ];
  for (const ask of asks) {
    const s = shop('mgw', 51, 400);
    assert.equal(await db.fastMode(s.fast), true);
    for (const name of db.LEGACY_FAST_INDEXES) s.fast.sql.exec(`DROP INDEX ${name}`);
    assert.deepEqual(plain(await ask(s.fast)), plain(await ask(s.slow)));
    assert.equal(await db.fastMode(s.fast), false, 'fast mode off at once');
  }
  // An index of that name that cannot walk the page (another text): "no query solution", the old way.
  const s = shop('mgw', 52, 2000);
  assert.equal(await db.fastMode(s.fast), true);
  s.fast.sql.exec('DROP INDEX idx_products_old_featured; CREATE INDEX idx_products_old_featured ON products (brand) WHERE brand IS NULL;');
  s.fast.log.length = 0;
  assert.deepEqual(plain(await db.listProducts(s.fast, { category: 'clothing', view }, { sort: 'featured' })), plain(await db.listProducts(s.slow, { category: 'clothing', view }, { sort: 'featured' })));
  assert.ok(s.fast.log.some(q => /INDEXED BY idx_products_old_featured/.test(q.text)), 'the walk was asked for');
  assert.equal(await db.fastMode(s.fast), false);
});

test('L193: the pages of the 6 older sites (their test data) are the same with and without the indexes', async () => {
  const before = globalThis.caches;
  delete globalThis.caches;
  try {
    for (const code of OLD) {
      const site = config[code];
      const seed = read(`tests/fixtures/${code}-seed.sql`).replace(/CREATE TABLE product_group_offers[^;]*;/, '');
      const schema = SCHEMA + '\n' + L51.join('\n') + '\n' + PGO;
      const slow = memD1(schema + '\n' + seed);
      const fast = memD1(schema + '\n' + db.LEGACY_FAST_INDEX_SQL.join('\n') + '\n' + seed);
      const worker = createWorker(site);
      const get = async (path, DB, cc) => {
        const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
        Object.defineProperty(req, 'cf', { value: { country: cc } });
        const res = await worker.fetch(req, { DB, CLICK_LOG: 'off', EDGE_CACHE: 'off', FX_FETCH: async () => { throw new Error('offline'); } }, { waitUntil: p => p });
        return `${res.status} ${await res.text()}`;
      };
      const paths = ['/', '/api/stats', '/sitemap-static.xml', '/search?q=black', '/api/products?limit=24'];
      for (const c of site.categories) paths.push(`/category/${c.slug}/`, `/category/${c.slug}/?page=2`, `/category/${c.slug}/?sort=price-desc&stock=1`, `/category/${c.slug}/?sort=newest&max=30`,
        `/api/products?category=${encodeURIComponent(c.name)}&limit=60`, `/api/products?category=${c.slug}&limit=7&page=2&sort=saving`);
      // Greece: the view of the Linkwise shops (L199).
      for (const cc of ['GB', 'DE', 'US', 'GR']) {
        for (const path of paths) assert.equal(await get(path, fast, cc), await get(path, slow, cc), `${code} ${cc} ${path}`);
      }
      assert.ok(fast.log.some(q => /NOT EXISTS/.test(q.text)), `${code}: fast mode was used`);
    }
  } finally {
    if (before !== undefined) globalThis.caches = before;
  }
});

test('L193: a busy database on an older site gives the page\'s day-long copy, else 503 with Retry-After; too many SQL variables or any other error stays 500', async () => {
  assert.equal(isDbBusy(new Error('D1_ERROR: too many SQL variables at offset 6671: SQLITE_ERROR')), false);
  assert.equal(isDbBusy(new Error('D1 DB is overloaded. Too many resources consumed within a 10 second window.')), true);
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  const site = config.cgw;
  const worker = createWorker(site);
  const good = memD1(SCHEMA + '\n' + PGO + '\n' + db.LEGACY_FAST_INDEX_SQL.join('\n') + '\n' + read('tests/fixtures/cgw-seed.sql').replace(/CREATE TABLE product_group_offers[^;]*;/, ''));
  const failing = message => ({ prepare: () => { throw new Error(message); }, batch: async () => { throw new Error(message); } });
  const get = (path, DB) => {
    const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
    Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
    return worker.fetch(req, { DB, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } }, { waitUntil: p => p });
  };
  try {
    const ok = await get('/category/power-tools/', good);
    assert.equal(ok.status, 200);
    const okHtml = await ok.text();
    const key = cacheKeyUrl(`https://${site.domain}/category/power-tools/`, viewFor(site, 'GB', NOW));
    assert.ok(store.has(key) && store.has(staleKeyUrl(key)));
    store.delete(key);
    const stale = await get('/category/power-tools/', failing('D1_ERROR: Currently processing a long-running import.'));
    assert.equal(stale.status, 200);
    assert.equal(stale.headers.get('X-GW-Stale'), '1');
    assert.equal(await stale.text(), okHtml);
    const none = await get('/category/ppe/', failing('D1 DB is overloaded. Too many resources consumed.'));
    assert.equal(none.status, 503);
    assert.equal(none.headers.get('Retry-After'), '60');
    for (const message of ['D1_ERROR: too many SQL variables at offset 10: SQLITE_ERROR', 'D1_ERROR: no such table: products']) {
      const err = await get('/category/workwear/', failing(message));
      assert.equal(err.status, 500, message);
      assert.equal(err.headers.get('Retry-After'), null);
    }
  } finally {
    if (before === undefined) delete globalThis.caches; else globalThis.caches = before;
  }
});

test('L193: rows written by a refresh change with the fast-list indexes (measured with the local D1 of wrangler, tools/d1-fast-lists-bench.mjs)', () => {
  // The MGW layout (the fixture's indexes, the L51 indexes and the search trigger that fires on every update, lessons L59),
  // measured on 20,000 and 1,000,000 products: before 4/3/3/6 (price, picture, stock, hide), with the indexes 5/4/5/10. The
  // picture costs one more too: every refresh UPDATE sets updated_at, which idx_products_old_cover holds.
  const asMaster = sql => ({ sql: sql.replace(/;$/, '').replace(' IF NOT EXISTS', '') });
  const base = [...SCHEMA.match(/CREATE (UNIQUE )?INDEX [^;]*/g), ...L51, SCHEMA.match(/CREATE TRIGGER products_fts_au[\s\S]*?END/)[0]].map(asMaster);
  assert.deepEqual(writeCosts(base), { price: 4, image_url: 3, stock_status: 3, is_active: 6 });
  const added = db.LEGACY_FAST_INDEX_SQL.filter(s => !/idx_products_(active_category_price_id|group_key|active_created) /.test(s));
  assert.equal(added.length, 4);
  assert.deepEqual(writeCosts([...base, ...added.map(asMaster)]), { price: 5, image_url: 4, stock_status: 5, is_active: 10 });
});

test('L262: one list of the other offers per statement: WGW "Gifts for Her" with its 17 new lines and 30 Polish stores, HGW with 25 more, are still walked, with the same cards', async () => {
  const more = n => Array.from({ length: n }, (_, i) => `Sklep Testowy ${i} PL`);
  const cases = [['wgw', 'collection', 17 + 30], ['wgw', 'collection', 120], ['hgw', 'first', 25], ['cgw', 'first', 47]];
  for (const [code, which, extra] of cases) {
    const site = config[code];
    db.useLayout(site);
    const { fast, slow } = shop(code, 31, 3000);
    const cat = which === 'collection' ? site.categories.find(c => c.collection).slug : Object.keys(site.database.categories)[0];
    const base = viewFor(site, 'GB', NOW);
    const view = { ...base, hidden: [...base.hidden, ...more(extra)] };
    for (const sort of ['featured', 'newest', 'price-desc']) {
      fast.log.length = 0;
      const b = plain(await db.listProducts(fast, { category: cat, view }, { sort, page: 2 }));
      assert.deepEqual(b, plain(await db.listProducts(slow, { category: cat, view }, { sort, page: 2 })), `${code} ${cat} +${extra} ${sort}: the same cards`);
      const walk = fast.log.find(q => /NOT EXISTS/.test(q.text));
      assert.ok(walk, `${code} ${cat} +${extra} ${sort}: walked, not numbered (L193)`);
      assert.ok(walk.text.length <= 90000, `${code} +${extra}: ${walk.text.length} characters`);
      // The other offers' list once, at the top; the walk's own WHERE keeps its list (no sort of the category).
      assert.match(walk.text, /^WITH gw_l1\(r\) AS \(VALUES \(/);
      assert.equal((walk.text.match(/'Sklep Testowy 0 PL'/g) || []).length, (walk.text.match(/NOT EXISTS/g) || []).length + 1, `${code}: the name in each walk's WHERE and once in the list`);
      assert.ok(!/o\.retailer NOT IN \(/.test(walk.text), 'no list of the other offers written out');
      const plan = planOf(fast, walk);
      // Each name read in its sort's index; no sort of a category (a collection's groups of 5 sort only their first
      // offset + perPage rows, as before, L193).
      assert.ok(plan.some(d => /^SEARCH products USING INDEX idx_products_(old_featured|old_newest|active_category_price_id) \(is_active=\? AND site_category=\?\)$/.test(d)), `${code} ${sort}: in the index`);
      if (!/SELECT \* FROM \(/.test(walk.text)) assert.ok(!plan.some(d => /TEMP B-TREE FOR ORDER BY/.test(d)), `${code} ${sort}: no sort: ${plan.join(' | ')}`);
    }
  }
});

test('L262: hoistLists writes a list of the other offers once, keeps the walk\'s own list, and never reads inside a quoted name', () => {
  const sql = "SELECT 1 FROM p WHERE +p.retailer NOT IN ('A', 'B''s') AND p.name <> 'o.retailer NOT IN (''A'')' AND NOT EXISTS (SELECT 1 FROM o WHERE +o.retailer NOT IN ('A', 'B''s')) AND (SELECT COUNT(*) FROM o WHERE +o.retailer NOT IN ('A', 'B''s'))";
  const out = db.hoistLists(sql);
  assert.equal(out, "WITH gw_l1(r) AS (VALUES ('A'), ('B''s'))\n    SELECT 1 FROM p WHERE +p.retailer NOT IN ('A', 'B''s') AND p.name <> 'o.retailer NOT IN (''A'')' AND NOT EXISTS (SELECT 1 FROM o WHERE +o.retailer NOT IN gw_l1) AND (SELECT COUNT(*) FROM o WHERE +o.retailer NOT IN gw_l1)");
  assert.equal(db.hoistLists('SELECT 1 FROM p WHERE +o.retailer NOT IN (\'A\')'), 'SELECT 1 FROM p WHERE +o.retailer NOT IN (\'A\')', 'once: as it is');
  assert.equal(db.hoistLists("WITH x(a) AS (SELECT 1) SELECT 1 FROM o WHERE +o.retailer IN ('A') OR +o.retailer IN ('A')"), "WITH gw_l1(r) AS (VALUES ('A')), x(a) AS (SELECT 1) SELECT 1 FROM o WHERE +o.retailer IN gw_l1 OR +o.retailer IN gw_l1");
});

// Lessons L263 (chat 1 for chat 5, 1 Dec 2026): /api/products with no category in the Hub's Greek view (a list of ~120
// allowed shops on WGW, ~40 on HGW, ~78% of the rows) numbered every row the view shows on the older sites (11-13 s and
// 8-10 million rows read a call, D1 "overloaded"). Now the walk of every category name of the site, merged like a
// collection, with the same cards, order and total as the numbering; the count from the covering index.
test('L263: a list with no category (the Hub\'s and the app\'s /api/products) is the walk of every category name on the older sites, the same cards as the numbering', async () => {
  for (const code of OLD) {
    const site = config[code];
    db.useLayout(site);
    const { fast, slow } = shop(code, 263, 2500);
    const gb = viewFor(site, 'GB', NOW);
    // A Hub-like view with a list of allowed shops (the "only" of the Hub's Greek view): most of the rows, as live.
    const shown = [...new Set(['Example Tools UK', 'Sample Store UK', ...Object.values(site.database.retailerNames || {})])];
    const hub = { ...gb, group: 'hub-gr', hidden: null, only: shown, everyRetailer: false };
    for (const view of [hub, gb, null]) {
      for (const [sort, page] of [['featured', 1], ['featured', 7], ['price-asc', 2], ['price-desc', 1], ['newest', 3], ['saving', 1]]) {
        fast.log.length = 0;
        const a = await db.listProducts(fast, { view }, { sort, page, perPage: 24 });
        const b = await db.listProducts(slow, { view }, { sort, page, perPage: 24 });
        assert.deepEqual(plain(a), plain(b), `${code} ${view ? view.group : 'none'} ${sort} ${page}: the same cards, order and total`);
        const cards = fast.log.filter(q => /NOT EXISTS|ROW_NUMBER\(\) OVER/.test(q.text));
        assert.ok(cards.length >= 1 && cards.every(q => /UNION ALL/.test(q.text) && !/ROW_NUMBER\(\) OVER/.test(q.text)), `${code} ${view ? view.group : 'none'} ${sort} ${page}: walked, never numbered`);
        // Each name read in its sort's own index and the walks merged (no sort, no scan of the table).
        const names = new Set(Object.values(site.database.categories).flat()).size;
        for (const q of cards) {
          const plan = planOf(fast, q);
          const idx = plan.filter(d => /^SEARCH products USING INDEX idx_products_(old_featured|old_newest|active_category_price_id|active_category) \(is_active=\? AND site_category=\?\)$/.test(d)).length;
          assert.ok(plan.includes('MERGE (UNION ALL)') && idx === names, `${code} ${sort}: ${idx} of ${names} names in the index, merged`);
          // More than 5 names (D1's 5 SELECTs in one UNION ALL): groups of 5, each cut at offset + perPage, then those few
          // rows merged with a small sort, as for WGW's "Gifts for Her" (L193). Never a scan or a sort of the table.
          assert.ok(!plan.some(d => /^SCAN products\b/.test(d) || (names <= 5 && /TEMP B-TREE FOR ORDER BY/.test(d))), `${code} ${sort}: no sort, no scan: ${plan.join(' | ')}`);
        }
        const count = fast.log.find(q => /COUNT\(DISTINCT/.test(q.text));
        if (count) assert.match(planOf(fast, count).join(' | '), /USING COVERING INDEX idx_products_old_cover/, `${code}: the count from the covering index`);
      }
    }
    // "In stock only" keeps the numbering (the older layout's walks sort the in-stock rows of each name), the same list.
    fast.log.length = 0;
    const stock = await db.listProducts(fast, { view: hub, inStock: true }, { sort: 'featured', page: 1 });
    assert.deepEqual(plain(stock), plain(await db.listProducts(slow, { view: hub, inStock: true }, { sort: 'featured', page: 1 })), `${code}: in stock only, the same`);
    assert.ok(fast.log.some(q => /ROW_NUMBER\(\) OVER/.test(q.text)) && !fast.log.some(q => /UNION ALL/.test(q.text)), `${code}: in stock only is numbered, as live`);
    // A filter that leaves few rows (one shop) still numbers its few rows, as before.
    fast.log.length = 0;
    const one = await db.listProducts(fast, { view: hub, retailer: 'Example Tools UK', brand: 'Zeta', inStock: true }, { sort: 'featured', page: 1 });
    assert.deepEqual(plain(one), plain(await db.listProducts(slow, { view: hub, retailer: 'Example Tools UK', brand: 'Zeta', inStock: true }, { sort: 'featured', page: 1 })), `${code}: one shop, the same`);
  }
});

test('L263: a row whose category name is not in the config keeps the old numbering (the walk would miss it)', async () => {
  const site = config.wgw;
  db.useLayout(site);
  const { fast, slow } = shop('wgw', 264, 800);
  for (const d of [fast, slow]) d.sql.exec("UPDATE products SET site_category = 'Unknown Shelf' WHERE id % 50 = 0");
  const gb = viewFor(site, 'GB', NOW);
  fast.log.length = 0;
  const a = await db.listProducts(fast, { view: gb }, { sort: 'featured', page: 1 });
  assert.deepEqual(plain(a), plain(await db.listProducts(slow, { view: gb }, { sort: 'featured', page: 1 })));
  assert.ok(fast.log.some(q => /ROW_NUMBER\(\) OVER/.test(q.text)) && !fast.log.some(q => /UNION ALL/.test(q.text)), 'numbered, not walked');
});

test('L263: /api/products is kept per parameters that matter and per view (a cache-buster such as z= or r= is the same copy); D1 busy: the day copy, else JSON {ok:false,error:"busy"} 503 with Retry-After', async () => {
  const { apiProductsKey } = await import('../../src/lib/visibility.js');
  const site = config.wgw;
  const gr = { group: 'hub-gr' };
  const k1 = apiProductsKey(`https://${site.domain}/api/products?deliver_to=GR&limit=24&z=1&r=0.123`, gr);
  const k2 = apiProductsKey(`https://${site.domain}/api/products?r=9&limit=24&deliver_to=GR&utm_source=x`, gr);
  assert.equal(k1, k2);
  assert.equal(k1, `https://${site.domain}/api/products?deliver_to=GR&limit=24&gw-view=hub-gr`);
  assert.notEqual(apiProductsKey(`https://${site.domain}/api/products?deliver_to=GR&page=2`, gr), apiProductsKey(`https://${site.domain}/api/products?deliver_to=GR&page=3`, gr));
  assert.notEqual(apiProductsKey(`https://${site.domain}/api/products?q=bag`, { group: 'gb' }), apiProductsKey(`https://${site.domain}/api/products?q=bag`, { group: 'lang-gr' }));
  assert.notEqual(apiProductsKey(`https://${site.domain}/api/products?q=bag`, gr, true), apiProductsKey(`https://${site.domain}/api/products?q=bag`, gr, false), 'a bot gets no translated search');
  assert.equal(apiProductsKey(`https://${site.domain}/api/products?gw-view=gb&gw-stale=1`, gr), `https://${site.domain}/api/products?gw-view=hub-gr`, 'no address names another copy');

  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  const worker = createWorker(site);
  const { fast } = shop('wgw', 265, 600);
  const failing = message => ({ prepare: () => { throw new Error(message); }, batch: async () => { throw new Error(message); } });
  const get = (path, DB) => {
    const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
    Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
    return worker.fetch(req, { DB, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } }, { waitUntil: p => p });
  };
  try {
    db.useLayout(site);
    const ok = await get('/api/products?deliver_to=GR&limit=12&z=1', fast);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get('Cache-Control'), /s-maxage=300/);
    const okJson = await ok.json();
    assert.equal(okJson.ok, true);
    const key = [...store.keys()].find(k => k.includes('/api/products') && !k.includes('gw-stale'));
    assert.ok(key && !/[?&]z=/.test(key) && /deliver_to=GR/.test(key) && /gw-view=/.test(key), key);
    // Another cache-buster value: the same copy, no read of D1.
    fast.log.length = 0;
    const again = await get('/api/products?deliver_to=GR&limit=12&z=2&r=5', fast);
    assert.deepEqual(await again.json(), okJson);
    assert.equal(fast.log.length, 0, 'served from the kept copy');
    // D1 busy: the copy of a day, then JSON 503 when there is none; any other error: JSON 500. Pages keep their HTML.
    store.delete(key);
    const stale = await get('/api/products?deliver_to=GR&limit=12&r=7', failing('D1 DB is overloaded. Too many resources consumed within a 1 second window.'));
    assert.equal(stale.status, 200);
    assert.equal(stale.headers.get('X-GW-Stale'), '1');
    assert.deepEqual(await stale.json(), okJson);
    const busy = await get('/api/products?deliver_to=GR&limit=13', failing('D1_ERROR: Currently processing a long-running import.'));
    assert.equal(busy.status, 503);
    assert.equal(busy.headers.get('Retry-After'), '60');
    assert.match(busy.headers.get('Content-Type'), /^application\/json/);
    assert.deepEqual(await busy.json(), { ok: false, error: 'busy' });
    const broken = await get('/api/products?limit=14', failing('D1_ERROR: no such table: products'));
    assert.equal(broken.status, 500);
    assert.equal(broken.headers.get('Retry-After'), null);
    assert.deepEqual(await broken.json(), { ok: false, error: 'error' });
    const page = await get('/category/clothing/', failing('D1 DB is overloaded. Too many resources consumed.'));
    assert.equal(page.status, 503);
    assert.match(page.headers.get('Content-Type'), /^text\/html/);
  } finally {
    if (before === undefined) delete globalThis.caches; else globalThis.caches = before;
  }
});

// Lessons L264 (2 Dec 2026, after the ALL UPDATES of 34ff11f5): a copy from Cloudflare's cache went out with the zone's
// browser cache time ("max-age=14400", 4 hours) instead of the page's own ("max-age=60, s-maxage=300"), so a browser or
// the app could keep a list or a page for 4 hours. The fresh answer's Cache-Control is kept beside the copy and put back.
test('L264: a kept page or /api/products copy goes out with the Cache-Control of a fresh answer, never the zone\'s 4 hours, and without the helper header', async () => {
  const store = new Map();
  const before = globalThis.caches;
  // Like Cloudflare: a copy read from the cache comes back with the zone's browser cache time.
  globalThis.caches = { default: {
    match: async key => {
      if (!store.has(key.url)) return undefined;
      const r = store.get(key.url).clone();
      const h = new Headers(r.headers);
      h.set('Cache-Control', 'public, max-age=14400');
      return new Response(r.body, { status: r.status, headers: h });
    },
    put: async (key, res) => { store.set(key.url, res); }
  } };
  const site = config.wgw;
  const worker = createWorker(site);
  const { fast } = shop('wgw', 266, 400);
  const get = path => {
    const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
    Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
    return worker.fetch(req, { DB: fast, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } }, { waitUntil: p => p });
  };
  try {
    db.useLayout(site);
    for (const path of ['/api/products?deliver_to=GR&limit=12', '/category/clothing/']) {
      const fresh = await get(path);
      assert.equal(fresh.status, 200, path);
      const want = fresh.headers.get('Cache-Control');
      assert.match(want, /max-age=60/, path);
      fast.log.length = 0;
      const kept = await get(path);
      assert.equal(kept.status, 200, path);
      assert.equal(fast.log.length, 0, `${path}: from the cache`);
      assert.equal(kept.headers.get('Cache-Control'), want, `${path}: the fresh Cache-Control`);
      assert.equal(kept.headers.get('X-GW-Client-Cache-Control'), null, `${path}: no helper header`);
    }
  } finally {
    if (before === undefined) delete globalThis.caches; else globalThis.caches = before;
  }
});

test('L408: a shop list too long for the walk of every category goes to D1 once, as one value: the same rows, a name with a quote too', async () => {
  const { listAsValue } = db;
  const sql = "SELECT 1 FROM t WHERE likelihood(+p.retailer NOT IN ('A', 'B''s', 'C'), 1.0) UNION ALL SELECT 1 FROM t WHERE likelihood(+p.retailer NOT IN ('A', 'B''s', 'C'), 1.0)";
  const r = listAsValue(sql, '?7');
  assert.equal(r.value, "\nA\nB's\nC\n");
  assert.equal(r.sql, 'SELECT 1 FROM t WHERE likelihood(instr(?7, char(10) || p.retailer || char(10)) = 0, 1.0) UNION ALL SELECT 1 FROM t WHERE likelihood(instr(?7, char(10) || p.retailer || char(10)) = 0, 1.0)');
  assert.match(listAsValue("+p.retailer IN ('A')", '?2').sql, /> 0$/);
  assert.equal(listAsValue("+p.retailer IN ('A') OR +p.retailer IN ('B')", '?2'), null, 'two lists: not this way');
  assert.equal(listAsValue('SELECT 1', '?2'), null);
  // The women's UK view hides so many shops that the walk needs it: the statement is short and the walk stays a walk.
  const site = config.wgw;
  db.useLayout(site);
  const { fast } = shop('wgw', 408, 600);
  const view = viewFor(site, 'GB', NOW);
  assert.ok(view.hidden.length > 200, String(view.hidden.length));
  fast.log.length = 0;
  const a = await db.listProducts(fast, { view }, { sort: 'featured', page: 1, perPage: 24 });
  assert.equal(a.products.length, 24);
  const q = fast.log.find(x => /UNION ALL/.test(x.text));
  assert.ok(q && /instr\(\?\d+, char\(10\)/.test(q.text) && q.text.length < 90000, 'the list is one value');
});

test('L411: a shop\'s own list (/stores/<shop>/) reads only the shop\'s rows, through the index of the table\'s retailer column: the same cards, order and total', async () => {
  for (const code of OLD) {
    const site = config[code];
    db.useLayout(site);
    const { fast, slow } = shop(code, 411, 2500);
    const renamed = Object.entries(site.database.retailerNames || {});
    const asked = ['Example Tools UK', 'No Such Shop', "O'Shop ? p.", ...(renamed.length ? [renamed[0][1], renamed[0][0]] : [])];
    for (const view of [viewFor(site, 'GB', NOW), viewFor(site, 'PL', NOW), null]) {
      for (const retailer of asked) {
        for (const [filters, sort, page] of [[{}, 'featured', 1], [{}, 'price-asc', 2], [{ inStock: true, maxPrice: 50 }, 'featured', 1], [{ brand: 'Zeta' }, 'newest', 1]]) {
          fast.log.length = 0;
          const a = await db.listProducts(fast, { view, retailer, ...filters }, { sort, page, perPage: 24 });
          const b = await db.listProducts(slow, { view, retailer, ...filters }, { sort, page, perPage: 24 });
          assert.deepEqual(plain(a), plain(b), `${code} ${view ? view.group : 'none'} ${retailer} ${sort} ${page}`);
          const own = fast.log.filter(q => /COUNT\(DISTINCT|COUNT\(\*\) AS n, COUNT|ROW_NUMBER\(\) OVER/.test(q.text) && !/site_category AS c|UNION ALL/.test(q.text)); // a big shop may still be walked (L263)
          assert.ok(own.length >= 1, `${code}: counted`);
          for (const q of own) {
            const plan = planOf(fast, q).filter(d => /\bproducts\b/.test(d));
            assert.ok(plan.length && plan.every(d => /(idx_products_retailer|ux_products_refresh_stable_key) \(retailer=\?\)|product_group_offers/.test(d)), `${code} ${retailer}: ${plan.join(' | ')}`);
          }
        }
      }
    }
    // A category or search words with the shop: as before.
    fast.log.length = 0;
    const slug = site.categories.find(c => !c.collection).slug;
    const c = { view: null, retailer: 'Example Tools UK', category: slug };
    assert.deepEqual(plain(await db.listProducts(fast, c, {})), plain(await db.listProducts(slow, c, {})), `${code}: in a category`);
    assert.ok(!fast.log.some(q => /WHERE retailer IN \(\?/.test(q.text)));
  }
});
