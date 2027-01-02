// All D1 queries. Every value goes through bind() (lessons L08). Sort orders come from a fixed list.
//
// Two database layouts are supported:
//   - native: the TGW schema (sites/tgw/migrations).
//   - legacy: the database the older Gear World sites already have, written by the Hub import router
//     (site_category name, stock_status text, ean, specs_json ...). It is read AS IT IS: no table is
//     changed, the router keeps writing the same way, and product ids and addresses stay the same.
//     A read-only "view" in each query maps it to the native column names (lessons L28).

// last_seen_at: the day the price was last checked (lessons L107: hidden after 30 days, "check at the retailer" after 14).
const NATIVE_CARD_COLUMNS = `id, product_name, product_slug, brand, retailer, category_slug, price, was_price,
  currency, in_stock, item_condition, image_url, subcategory, merchant_category, last_seen_at`;
import { photosLast } from './lib/photos-blocked.js';
import { visibleSql, hiddenReason } from './lib/visibility.js';
import { shownCountries } from './lib/delivery.js';
import { searchMatch, searchPlan, SEARCH_WINDOW } from './lib/search-rank.js';
import { isDbBusy } from './lib/http.js';
import { parseImages } from './lib/photos.js';
import { legacyPriceKeySql } from './lib/price-history.js';
import { noSeoTable } from './lib/seo-index.js';

// The legacy layout also returns the old category name: Gear World Hub search shows it (lessons L22).
let CARD_COLUMNS = NATIVE_CARD_COLUMNS;

let LAYOUT = { legacy: false, from: 'products', catSql: 'p.category_slug = ?', catBinds: slug => [slug] };

const sqlText = v => `'${String(v).replace(/'/g, "''")}'`;

// Old sites build product addresses from the name only, with no length limit. Kept exactly, so every
// address that Google already knows keeps working.
export function legacySlug(name) {
  return String(name || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Awin product images come in at 200 px; ask the same image server for a sharper one.
export function sharperImage(url) {
  const u = String(url || '');
  if (!/^https:\/\/images\d*\.productserve\.com\//.test(u)) return u;
  return u.replace(/([?&])w=200\b/, '$1w=600').replace(/([?&])h=200\b/, '$1h=600');
}

export const IN_STOCK_WORDS = ['in_stock', 'in stock', '1', 'true', 'yes', 'available to order'];
// In stock on an older-layout row (stock_status is text there): the view's in_stock column, and the same text in the
// index of its featured order (LEGACY_FAST_INDEX_SQL), so SQLite reads that order from the index.
export const LEGACY_IN_STOCK = `CASE WHEN LOWER(TRIM(COALESCE(stock_status, ''))) IN (${IN_STOCK_WORDS.map(sqlText).join(', ')}) THEN 1 ELSE 0 END`;

// GTIN of an older-layout row: the ean column, or the gtin in specs_json when ean is empty.
const LEGACY_GTIN = "COALESCE(NULLIF(TRIM(ean), ''), json_extract(specs_json, '$.gtin'))";
// Its product-group key on the table's own columns: the same value as gk() through the view. The L51 index
// idx_products_group_key is built on exactly this text, so SQLite finds a group's rows through it.
export const LEGACY_GROUP_KEY = `COALESCE(NULLIF(TRIM(${LEGACY_GTIN}), ''), 'id:' || id)`;

// Called by the engine for each request. site.database = { layout: 'legacy', categories: { slug: [old names] } }
const layoutCache = new WeakMap();
export function useLayout(site) {
  if (site && layoutCache.has(site)) { [LAYOUT, CARD_COLUMNS] = layoutCache.get(site); return; }
  buildLayout(site);
  if (site) layoutCache.set(site, [LAYOUT, CARD_COLUMNS]);
}

function buildLayout(site) {
  buildSource(site);
  LAYOUT.group = Boolean(site && site.groupOffers);
  // The site's code and category names, for the words and the order of a search (src/lib/search-rank.js, lessons L181).
  LAYOUT.site = { code: String((site && site.code) || '').toLowerCase(), categories: ((site && site.categories) || []).map(c => ({ slug: c.slug, name: c.name })) };
  // Collections: pages made from other categories (e.g. "Gifts for Him": watches, jewellery... in a price
  // range, plus anything named "gift"). A product keeps its own category; it is also listed here.
  LAYOUT.collections = Object.fromEntries(((site && site.categories) || []).filter(c => c.collection).map(c => [c.slug, c.collection]));
  // What the kept numbers depend on in the config (memo() puts it in every key): the view of the older layout (its category
  // and retailer names), grouping and the collections.
  LAYOUT.sig = shortHash(JSON.stringify([LAYOUT.legacy, LAYOUT.from, LAYOUT.group, LAYOUT.collections]));
}

// A short fixed hash of a text (cyrb53), for the memo keys: the same text always gives the same 14 hex digits.
function shortHash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

function buildSource(site) {
  const cfg = site && site.database;
  if (!cfg || cfg.layout !== 'legacy') {
    LAYOUT = { legacy: false, from: 'products', catSql: 'p.category_slug = ?', catBinds: slug => [slug] };
    CARD_COLUMNS = NATIVE_CARD_COLUMNS;
    return;
  }
  CARD_COLUMNS = NATIVE_CARD_COLUMNS + ', site_category';
  const map = cfg.categories || {};
  // Category names are fixed text from the site config (never visitor input), quoted for SQL.
  const whens = Object.entries(map).flatMap(([slug, names]) => names.map(n => `WHEN ${sqlText(n)} THEN ${sqlText(slug)}`));
  const catExpr = whens.length ? `CASE site_category ${whens.join(' ')} ELSE NULL END` : 'NULL';
  // Shown retailer names: one feed can come under two names (e.g. "X" and "X Affiliate Programme").
  const names = Object.entries(cfg.retailerNames || {});
  const retailerExpr = names.length
    ? `CASE retailer ${names.map(([from, to]) => `WHEN ${sqlText(from)} THEN ${sqlText(to)}`).join(' ')} ELSE retailer END`
    : 'retailer';
  // Sites whose import already matched the same product across retailers (CGW: product_group_offers)
  // group by that match first, then by GTIN. A product is in at most one group (product_id is unique there).
  const groupCol = cfg.groupTable === 'product_group_offers'
    ? ',\n    (SELECT g.group_id FROM product_group_offers g WHERE g.product_id = products.id) AS group_id'
    : '';
  // extra: more columns at the end; hint: ' INDEXED BY <index>' on the table. Without them, the view as it always was.
  // rows: ' WHERE ...' on the table's own columns (shopFrom).
  const viewOf = (extra = '', hint = '', rows = '') => `(SELECT id, product_name, NULL AS product_slug, brand, ${retailerExpr} AS retailer, site_category,
    ${catExpr} AS category_slug, subcategory, merchant_category, price, NULL AS was_price,
    COALESCE(NULLIF(TRIM(currency), ''), 'GBP') AS currency,
    ${LEGACY_IN_STOCK} AS in_stock,
    'new' AS item_condition, image_url, affiliate_url,
    ${LEGACY_GTIN} AS gtin,
    json_extract(specs_json, '$.mpn') AS mpn,
    COALESCE(json_extract(specs_json, '$.description'), json_extract(specs_json, '$.product_short_description')) AS description,
    NULL AS specs_json, is_active, awin_product_id, NULL AS awin_advertiser_id,
    created_at AS first_seen_at, updated_at AS last_seen_at, updated_at${groupCol}${extra}
    FROM products${hint}${rows})`;
  // Fast mode (lessons L193): the view read through one index, with the group key as ONE column (group_key). SQLite finds
  // an index on an expression only when the query names it as a whole column of the view: the key built around the view's
  // gtin column (GTIN_KEY) is never found in idx_products_group_key, and "the other offers of this card" would read that
  // whole index for every card.
  const keyCol = groupCol ? '' : `,\n    ${LEGACY_GROUP_KEY} AS group_key`;
  LAYOUT = {
    legacy: true,
    from: viewOf(),
    fastFrom: hint => viewOf(keyCol, hint),
    // One shop's rows only (lessons L411): the view's retailer is a CASE over the names of the config, which no index knows, so
    // a shop's page read the whole table. Here the table's own names of that shop (one value each) come first.
    shopFrom: list => viewOf(keyCol, '', ` WHERE retailer IN (${list.map(() => '?').join(', ')})`),
    shopNames: shown => [...new Set([shown, ...names.filter(([, to]) => to === shown).map(([from]) => from)])],
    // The product page's view when the table has the extra photos column (lessons L206): the same view with `images` at
    // the end. Used only after hasImagesColumn() said the column is there, so it never names a column that is not.
    photoFrom: viewOf(',\n    images'),
    // The product page with the price history on (src/lib/price-history.js): the same view with the product's key in the
    // price log at the end (price_key, the SQL of sites/prices/price-log.js on the table's own columns). Used only while the
    // site has the PRICES binding, so without it the page reads exactly as before.
    keyFrom: viewOf(`,\n    ${legacyPriceKeySql('products')} AS price_key`),
    photoKeyFrom: viewOf(`,\n    images,\n    ${legacyPriceKeySql('products')} AS price_key`),
    // Category filters use the old column, so its index is used.
    catSql: slug => `p.site_category IN (${(map[slug] || ['']).map(() => '?').join(', ')})`,
    catBinds: slug => (map[slug] || ['']),
    map,
    // The view's category_slug and retailer, in JavaScript (the census reads the table's own columns): the first name
    // that matches, as CASE ... WHEN does.
    slugOf: (() => { const m = new Map(); for (const [slug, list] of Object.entries(map)) for (const n of list) if (!m.has(n)) m.set(n, slug); return n => (m.has(n) ? m.get(n) : null); })(),
    shownRetailer: (() => { const m = new Map(names); return r => (m.has(r) ? m.get(r) : r); })(),
    // The import already used the EAN when it built the groups, so the GTIN is not read again (faster on 70,000 rows).
    groupKey: groupCol ? "COALESCE('g:' || p.group_id, 'id:' || p.id)" : GTIN_KEY,
    groupById: Boolean(groupCol)
  };
}

export function isLegacy() { return LAYOUT.legacy; }

// The rows a visitor may see (src/lib/visibility.js, lessons L107): one more WHERE term, or nothing without a view.
// Every function below that takes a view adds it; without one it reads exactly as before.
function vis(view) {
  return visibleSql(view) || { sql: '', binds: [] };
}
const andVis = v => (v.sql ? ` AND ${v.sql}` : '');
// The older layout has no feed RRP (was_price is NULL in its view): a list of products below their RRP is always empty
// there, so it is not asked for (it used to read every active row for nothing on every home page).
export function hasRrp() { return !LAYOUT.legacy; }

// One product sold by several retailers (same GTIN/EAN) is shown once, at its best offer: in stock first,
// then the lowest price. offer_count tells the card how many retailers sell it (site.groupOffers).
// GTIN_KEY is the group key on the rows named p (the new layout's table, or the older layout's view).
export const GTIN_KEY = "COALESCE(NULLIF(TRIM(p.gtin), ''), 'id:' || p.id)";
// The same key on the new layout's own columns (no alias). The index idx_products_group_key of the new-layout databases
// (sites/<site>/migrations/0002_group_key_index.sql, lessons L105) is built on exactly this text, so SQLite finds the
// rows of a group through it (without the index, "the same product at other retailers" read the whole table: AGW 36,212
// rows on every product page, 8 Nov 2026).
export const NATIVE_GROUP_KEY = "COALESCE(NULLIF(TRIM(gtin), ''), 'id:' || id)";
const gk = () => LAYOUT.groupKey || GTIN_KEY;

export function offerKey(product) {
  if (product && product.group_id !== null && product.group_id !== undefined && product.group_id !== '') return `g:${product.group_id}`;
  if (LAYOUT.groupById) return `id:${product && product.id}`;
  const g = String((product && product.gtin) || '').trim();
  return g || `id:${product && product.id}`;
}

// offer_count = how many different retailers sell it (a retailer with two rows for one product counts once).
// from: the rows, always named p (a list of product ids can be joined in front of them, see groupFilter).
function cardSql(where, order, tail = '', from = `${LAYOUT.from} p`) {
  if (!LAYOUT.group) return `SELECT ${CARD_COLUMNS} FROM ${from} WHERE ${where} ORDER BY ${order} ${tail}`;
  return `SELECT * FROM (SELECT q.*,
      ROW_NUMBER() OVER (PARTITION BY q.gk ORDER BY q.in_stock DESC, q.price ASC, q.id ASC) AS rn,
      SUM(CASE WHEN q.rr = 1 THEN 1 ELSE 0 END) OVER (PARTITION BY q.gk) AS offer_count
    FROM (SELECT ${CARD_COLUMNS}, first_seen_at, gtin, ${gk()} AS gk,
      ROW_NUMBER() OVER (PARTITION BY ${gk()}, p.retailer ORDER BY p.in_stock DESC, p.price ASC, p.id ASC) AS rr
      FROM ${from} WHERE ${where}) q) p WHERE p.rn = 1 ORDER BY ${order} ${tail}`;
}

// ---- Big categories: lists that read only the cards they show (lessons L159) ----
// On 14 Nov 2026 Car Gear World got 92,535 tyres (one category of 123,142 rows) and its D1 answered "overloaded": cardSql()
// numbers every row of the whole filtered set (window functions) before it keeps 24 cards, and the counts, the filters and
// the home page read every row of the category or the table (local test, 1,000,000 rows: home page 10-13 s, a tyre page
// 1-3 s). With the indexes of migration 0003 (FAST_INDEX_SQL, every new-layout database) the same cards come from rows
// read in the page's own order: a row is a card when no other row of its group (same GTIN, the same filters) is a better
// offer (in stock first, then the lower price, then the lower id), and offer_count counts the group's retailers, both
// through the group-key index (a few rows each). Exactly the cards and the order of cardSql(); a page of a 300,000-row
// category reads tens of rows instead of all of them. Without those indexes (an older database, or before the migration)
// every query stays as it was: fastMode() looks once in a while.
export const FAST_INDEX_SQL = [
  'CREATE INDEX IF NOT EXISTS idx_products_cat_featured ON products (is_active, category_slug, in_stock DESC, ((id * 1103515245 + 12345) % 2147483647));',
  'CREATE INDEX IF NOT EXISTS idx_products_cat_newest ON products (is_active, category_slug, first_seen_at);',
  'CREATE INDEX IF NOT EXISTS idx_products_cat_saving ON products (is_active, category_slug, (CASE WHEN was_price > price THEN (was_price - price) / was_price ELSE 0 END) DESC);',
  'CREATE INDEX IF NOT EXISTS idx_products_deals ON products (is_active, ((was_price - price) / was_price) DESC);',
  'CREATE INDEX IF NOT EXISTS idx_products_cat_cover ON products (is_active, category_slug, retailer, last_seen_at, in_stock, brand, price, gtin);'
];
export const FAST_INDEXES = FAST_INDEX_SQL.map(s => s.match(/EXISTS (\w+)/)[1]);
// The index that walks a category in each sort's own order (SORTS): its rows come out in exactly that order.
const SORT_INDEX = {
  featured: 'idx_products_cat_featured',
  'price-asc': 'idx_products_category',
  'price-desc': 'idx_products_category',
  newest: 'idx_products_cat_newest',
  saving: 'idx_products_cat_saving'
};
// ---- The same on the older layout (CGW, MGW, WGW, KGW, HGW, GGW; lessons L193) ----
// Their tables stay as they are (L28): only indexes, on their own columns (site_category, the stock text, created_at,
// updated_at, the L51 group key). sites/<site>/migrations/0001_fast_lists.sql = LEGACY_FAST_INDEX_SQL, put in the live
// databases by tools/d1-fast-lists.ps1. The first four are the L51 indexes and the plain category index that CGW already
// has (IF NOT EXISTS: a database that has them writes nothing for them); the last three are new:
//   idx_products_old_featured  the featured order of each category (in stock first, then the fixed shuffle)
//   idx_products_old_newest    the newest order of each category
//   idx_products_old_cover     the counts, the filters, the census and the group key without reading the table
// Price order: the L51 index (is_active, site_category, price, id). "Furthest below RRP": the older layout has no RRP
// (was_price is NULL in its view), so that order is the id order of the plain category index.
export const LEGACY_FAST_INDEX_SQL = [
  'CREATE INDEX IF NOT EXISTS idx_products_active_category ON products (is_active, site_category);',
  'CREATE INDEX IF NOT EXISTS idx_products_active_category_price_id ON products (is_active, site_category, price, id);',
  'CREATE INDEX IF NOT EXISTS idx_products_active_created ON products (is_active, created_at);',
  `CREATE INDEX IF NOT EXISTS idx_products_group_key ON products (${LEGACY_GROUP_KEY});`,
  `CREATE INDEX IF NOT EXISTS idx_products_old_featured ON products (is_active, site_category, (${LEGACY_IN_STOCK}) DESC, ((id * 1103515245 + 12345) % 2147483647));`,
  'CREATE INDEX IF NOT EXISTS idx_products_old_newest ON products (is_active, site_category, created_at);',
  `CREATE INDEX IF NOT EXISTS idx_products_old_cover ON products (is_active, site_category, retailer, updated_at, (${LEGACY_IN_STOCK}), brand, price, (${LEGACY_GROUP_KEY}));`
];
export const LEGACY_FAST_INDEXES = LEGACY_FAST_INDEX_SQL.map(s => s.match(/EXISTS (\w+)/)[1]);
const LEGACY_SORT_INDEX = {
  featured: 'idx_products_old_featured',
  'price-asc': 'idx_products_active_category_price_id',
  'price-desc': 'idx_products_active_category_price_id',
  newest: 'idx_products_old_newest',
  saving: 'idx_products_active_category'
};
// The older layout's orders as the walk reads them: the same rows in the same order as SORTS. "saving" is
// (CASE WHEN was_price > price ...) DESC, id ASC there, and was_price is always NULL in its view, so the first term is 0
// for every row: the id order, which SQLite reads from the index instead of sorting the whole category for a constant.
// compound: the same order on the columns of a walk of several category names (UNION ALL, below), whose ORDER BY may
// name only its result columns (fh: the featured shuffle of the row's id, added as a column and dropped afterwards).
const FEATURED_SHUFFLE = '((id * 1103515245 + 12345) % 2147483647)';
function legacyWalkOrder(sortName) {
  const order = sortName === 'saving' ? 'id ASC' : SORTS[sortName];
  if (sortName === 'featured') return { order, compound: 'in_stock DESC, fh ASC', extra: `, ${FEATURED_SHUFFLE} AS fh` };
  return { order, compound: order, extra: '' };
}

const FAST_RECHECK_MS = 10 * 60 * 1000;
const fastSeen = new WeakMap();
const layoutKind = () => (LAYOUT.legacy ? 'legacy' : 'native');
function rememberFast(db, ok) {
  const all = fastSeen.get(db) || {};
  all[layoutKind()] = { ok, until: Date.now() + FAST_RECHECK_MS };
  fastSeen.set(db, all);
}
// True when this database has every index of migration 0003 (and, on a site that groups offers, the group-key index of
// L105), or on the older layout every index of LEGACY_FAST_INDEX_SQL (lessons L193). Asked again every 10 minutes per
// database binding and layout, so the indexes take effect without a deploy.
export async function fastMode(db) {
  if (!db || typeof db !== 'object') return false;
  const seen = (fastSeen.get(db) || {})[layoutKind()];
  if (seen && seen.until > Date.now()) return seen.ok;
  const need = LAYOUT.legacy ? LEGACY_FAST_INDEXES : LAYOUT.group ? [...FAST_INDEXES, 'idx_products_group_key'] : FAST_INDEXES;
  let ok = false;
  try {
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'index' AND name IN (${need.map(() => '?').join(', ')})`)
      .bind(...need).first();
    ok = Number(r && r.n) === need.length;
  } catch { ok = false; }
  rememberFast(db, ok);
  return ok;
}
// A fast-mode query that fails because an index of migration 0003 has gone (dropped to go back, lessons L159), or cannot
// serve the query (an index of that name with another text: "no query solution", L193): fast mode off for this database
// until the next look, and the same question again the old way. Dropping the indexes never breaks a page, even in the
// minutes before fastMode() looks again.
async function noIndexRetry(db, err, again) {
  if (!/no such index|no query solution/i.test(String((err && err.message) || err))) throw err;
  rememberFast(db, false);
  return again();
}

// The group key of the rows named a (the new layout's own columns: NATIVE_GROUP_KEY, so idx_products_group_key finds it).
const gkOf = a => `COALESCE(NULLIF(TRIM(${a}.gtin), ''), 'id:' || ${a}.id)`;
// The same WHERE on the rows named o (the other offers of a row's group): every "p." of the SQL this file builds becomes
// "o." (column names only), never inside quoted text: the view's retailer names are written in the SQL as text since
// lessons L202, and a name such as 'Shop p.co' stays as it is. A doubled quote ('') inside a name is an empty piece
// between two quotes, so the pieces outside quotes are still every second one.
export const asOther = sql => String(sql).split("'").map((piece, i) => (i % 2 ? piece : piece.replace(/(^|[^A-Za-z0-9_.])p\./g, '$1o.'))).join("'");
// D1 binds at most 100 values to one statement ("too many SQL variables"). A walk writes its WHERE three times (the card,
// its offer count, the better-offer test), and the UK view alone hid 41 retailers on HGW (lessons L193): 3 x 42 values.
// So the walk names each value by its number (?1, ?2 ...: D1 and SQLite take the same value for every ?N) and binds it
// once. Only a ? outside quotes is a value: since lessons L202 the view's retailer names are quoted text in the SQL (no
// value at all), and a name may hold a ?.
// One list of hidden (or only) retailers per statement (lessons L193, L202, L262). A walk writes the WHERE of the view
// three times for every category name (the card, its offer count, its better offer), so the list of hidden retailers of
// a view was written 3 × names times: WGW "Gifts for Her" (6 names) with Priority A was 89,419 characters, at D1's limit,
// and with the 17 lines of WGW (7 A + 10 B) and the Polish stores of webePartners (L262) it would pass it (the page then
// numbers the whole category again, 7 s on a big one, L193). Here the lists of the OTHER offers of a group (`o.retailer
// NOT IN (...)`, asOther(), two per name) are written ONCE, as a common table expression at the top (`WITH gw_l1(r) AS
// (VALUES ('A'), ('B'))`), and each of them says `NOT IN gw_l1`: from 3 lists per name to 1 per name and 1 in all. The
// walk's own WHERE (`p.retailer`) keeps its literal list: with `NOT IN gw_l1` there SQLite sorted the whole category
// (TEMP B-TREE FOR ORDER BY, measured on CGW and HGW), which is what the walk is for. The same rows; SQLite builds the list
// once (MATERIALIZE). A statement that starts with WITH keeps its own list after ours.
const LIST_RE = /\b(o\.retailer) (NOT IN|IN) \(('(?:[^']|'')*'(?:, '(?:[^']|'')*')*)\)/g;
const quotesBefore = (sql, i) => { let n = 0; for (let k = 0; k < i; k++) if (sql.charCodeAt(k) === 39) n++; return n; };
export function hoistLists(sql) {
  const text = String(sql);
  const seen = new Map();
  for (const m of text.matchAll(LIST_RE)) {
    if (quotesBefore(text, m.index) % 2) continue; // inside a quoted name: not SQL
    seen.set(m[3], (seen.get(m[3]) || 0) + 1);
  }
  const names = new Map();
  for (const [list, n] of seen) if (n > 1) names.set(list, `gw_l${names.size + 1}`);
  if (!names.size) return text;
  const out = text.replace(LIST_RE, (all, col, op, list, offset) => {
    if (!names.has(list) || quotesBefore(text, offset) % 2) return all;
    return `${col} ${op} ${names.get(list)}`;
  });
  const ctes = [...names].map(([list, name]) => `${name}(r) AS (VALUES ${list.match(/'(?:[^']|'')*'/g).map(v => `(${v})`).join(', ')})`).join(', ');
  return /^\s*WITH\s/i.test(out) ? out.replace(/^\s*WITH\s/i, `WITH ${ctes}, `) : `WITH ${ctes}\n    ${out}`;
}

export function byNumber(sql, first = 1) {
  let n = first - 1;
  let quoted = false;
  let out = '';
  for (const ch of String(sql)) {
    if (ch === "'") quoted = !quoted;
    out += ch === '?' && !quoted ? `?${++n}` : ch;
  }
  return { sql: out, next: n + 1 };
}
// cardSql() without numbering the whole set (new layout, fast mode). where, order and tail with numbered values (byNumber):
// the WHERE's once, then those of the ORDER BY and the tail. hint: ' INDEXED BY <index>' or ''.
function streamCardSql(where, order, tail = '', hint = '') {
  const same = `FROM products o INDEXED BY idx_products_group_key WHERE ${gkOf('o')} = ${gkOf('p')} AND ${asOther(where)}`;
  const better = '(o.in_stock > p.in_stock OR (o.in_stock = p.in_stock AND (o.price < p.price OR (o.price = p.price AND o.id < p.id))))';
  return `SELECT ${CARD_COLUMNS}, first_seen_at, gtin, ${gkOf('p')} AS gk, 1 AS rr, 1 AS rn,
      (SELECT COUNT(DISTINCT o.retailer) ${same}) AS offer_count
    FROM products p${hint} WHERE ${where} AND NOT EXISTS (SELECT 1 ${same} AND ${better})
    ORDER BY ${order} ${tail}`;
}
// streamCardSql() on the older layout (lessons L193), without its ORDER BY: the rows of its view read through `hint`, each
// a card when no other row of its group is a better offer, with offer_count = the group's retailers. The group, exactly as
// gk() makes it in cardSql(): on MGW, WGW, KGW, HGW and GGW the rows with the same group key (the view's group_key column,
// so idx_products_group_key finds them); on CGW the rows of the import's match (product_group_offers, by group_id), and a
// row without a match is a group of its own (offer_count 1, no better offer). where: with numbered values (byNumber).
// arm: the numbered value of one category name of a walk over several (legacyWalk), '?7': `p.site_category = ?7` in
// front of the WHERE. extra: more columns.
function legacyStreamSql(where, hint = '', arm = '', extra = '') {
  const own = arm ? `p.site_category = ${arm} AND ${where}` : where;
  const rows = `${LAYOUT.fastFrom(hint)} p`;
  if (!LAYOUT.group) return `SELECT ${CARD_COLUMNS}${extra} FROM ${rows} WHERE ${own}`;
  const better = '(o.in_stock > p.in_stock OR (o.in_stock = p.in_stock AND (o.price < p.price OR (o.price = p.price AND o.id < p.id))))';
  if (LAYOUT.groupById) {
    const same = `FROM product_group_offers g CROSS JOIN ${LAYOUT.from} o WHERE g.group_id = p.group_id AND o.id = g.product_id AND ${asOther(where)}`;
    return `SELECT ${CARD_COLUMNS}, first_seen_at, gtin, ${gk()} AS gk, 1 AS rr, 1 AS rn,
        CASE WHEN p.group_id IS NULL THEN 1 ELSE (SELECT COUNT(DISTINCT o.retailer) ${same}) END AS offer_count${extra}
      FROM ${rows} WHERE ${own} AND (p.group_id IS NULL OR NOT EXISTS (SELECT 1 ${same} AND ${better}))`;
  }
  const same = `FROM ${LAYOUT.fastFrom(' INDEXED BY idx_products_group_key')} o WHERE o.group_key = p.group_key AND ${asOther(where)}`;
  return `SELECT ${CARD_COLUMNS}, first_seen_at, gtin, p.group_key AS gk, 1 AS rr, 1 AS rn,
      (SELECT COUNT(DISTINCT o.retailer) ${same}) AS offer_count${extra}
    FROM ${rows} WHERE ${own} AND NOT EXISTS (SELECT 1 ${same} AND ${better})`;
}
// The cards of a WHERE, as a statement: cardSql() (window functions), or streamCardSql() when `stream` (fast mode on a site
// that groups offers; on the older layout legacyStreamSql(), grouped or not). tailBinds: the binds after the WHERE's
// (ORDER BY and LIMIT/OFFSET).
// Lessons L333 (18 Dec 2026, Car Gear World after the measure of 17 Dec: "tyres-wheels from Greece 11 s, then 503 in
// Greece and Germany"): the few-retailer views of L329 read their own rows through idx_products_retailer, but the cards
// still tested every row for a better offer of its group (NOT EXISTS) BEFORE the sort: Car's Greek tyres, 100,145 rows,
// 1,153,403 rows read and 13.4 s of D1 for one page of 24. Here the rows are first put in their order (only id, in_stock,
// price and gtin, MATERIALIZED, ~100,000 rows from the index walk), then walked in that order, each row joined back to
// its product and tested only until the page is full (LIMIT): the same cards in the same order, a few hundred tests.
function fewStreamCardSql(where, order, tail = '') {
  const same = side => `FROM products o INDEXED BY idx_products_group_key WHERE ${gkOf('o')} = ${gkOf(side)} AND ${asOther(where)}`;
  const better = '(o.in_stock > c.in_stock OR (o.in_stock = c.in_stock AND (o.price < c.price OR (o.price = c.price AND o.id < c.id))))';
  const cols = CARD_COLUMNS.split(',').map(x => `p.${x.trim()}`).join(', ');
  return `WITH c AS MATERIALIZED (SELECT p.id AS id, p.in_stock AS in_stock, p.price AS price, p.gtin AS gtin
      FROM products p${FEW_INDEX} WHERE ${where} ORDER BY ${order})
    SELECT ${cols}, p.first_seen_at, p.gtin, ${gkOf('p')} AS gk, 1 AS rr, 1 AS rn,
      (SELECT COUNT(DISTINCT o.retailer) ${same('p')}) AS offer_count
    FROM c CROSS JOIN products p ON p.id = c.id WHERE NOT EXISTS (SELECT 1 ${same('c')} AND ${better}) ${tail}`;
}
function cardStatement(db, stream, where, binds, order, tail, tailBinds = [], hint = '') {
  if (!stream) return db.prepare(cardSql(where, order, tail)).bind(...binds, ...tailBinds);
  const w = byNumber(where);
  const o = byNumber(order, w.next);
  const t = byNumber(tail, o.next);
  const sql = LAYOUT.legacy ? `${legacyStreamSql(w.sql, hint)}\n    ORDER BY ${o.sql} ${t.sql}`
    : hint === FEW_INDEX ? fewStreamCardSql(w.sql, o.sql, t.sql) : streamCardSql(w.sql, o.sql, t.sql, hint);
  return db.prepare(hoistLists(sql)).bind(...binds, ...tailBinds);
}
// The rows named p, read through `hint` (' INDEXED BY <index>' or ''): the new layout's table, or the older layout's view
// with the hint inside it (fast mode). Without a hint, exactly the FROM of the old queries.
const rowsFrom = (hint = '') => (LAYOUT.legacy && hint ? `${LAYOUT.fastFrom(hint)} p` : `${LAYOUT.from} p${hint}`);

// Numbers that change only when an import runs (counts, filters, the site's census) are kept for a while by the engine
// (src/engine.js, in the Worker's cache, src/lib/memo.js): memo(name, args, seconds, compute). Without one (tests, local
// checks) every call reads D1, as before. Every one of them is kept an hour (10 Dec 2026, chat 4: with 15 minutes the
// collection and list counts of WGW still ran ~95 times in 12 hours, ~1.47 million rows each, and D1 said "overloaded"),
// in fast mode and without it (an older database, or indexes dropped to go back: there they read every row). The key of
// each question is its name, everything its answer depends on (args: the SQL and its values, or the view's hidden and
// only retailers and its date, the only parts of a view that change the SQL, src/lib/visibility.js visibleSql) and the
// site's layout (LAYOUT.sig: the category names and retailer names of its config), so a deploy that changes them never
// reads the numbers of the old config. The site's own domain is in the key's address (src/lib/memo.js).
let MEMO = null;
export function useMemo(fn) { MEMO = typeof fn === 'function' ? fn : null; }
const memo = (name, args, seconds, compute) => (MEMO ? MEMO(name, { ...args, layout: LAYOUT.sig || '' }, seconds, compute) : compute());
// Lessons L339 (19 Dec 2026, Cloudflare bill $139.73 for 21/11-19/12, reads $56.80): these numbers change only when an
// import or the nightly refresh runs, yet with one hour they were read again ~67 times a day per site (the census) and
// every hour for each category and filter (counts, facets). Six hours, with the shared copy (L315) and the
// stale-while-revalidate of src/lib/memo.js as before: a count may lag an import by up to six hours.
export const STATS_SECONDS = 6 * 60 * 60;
const COUNT_SECONDS = STATS_SECONDS;
const CENSUS_SECONDS = STATS_SECONDS;
// The parts of a view that change what the SQL reads (visibleSql: the hidden or only retailers and the oldest date shown).
const viewArgs = view => (view ? { hidden: view.hidden || null, only: view.only || null, cutoff: view.cutoff || '' } : null);

// One read of the covering index for the whole site (fast mode): the active rows per category and retailer, how many of
// them were checked on or after `cutoff`, and the newest check. The home page's counts, its retailers and its date, the
// category counts and /api/stats come from it for any view (a view hides retailers and rows older than its cutoff, and
// nothing else), so the home page no longer reads every active row three times per view and per data centre.
// The older layout (L193): the same read on its own columns (site_category, the stored retailer name, updated_at), then the
// view's category slug and shown retailer name in JavaScript (LAYOUT.slugOf, LAYOUT.shownRetailer: the CASEs of the view).
// Two stored names of one retailer give two rows with the same r; every user of the census adds them up.
async function census(db, cutoff) {
  return memo('census', { cutoff: cutoff || '' }, CENSUS_SECONDS, async () => {
    if (LAYOUT.legacy) {
      const r = await db.prepare(`SELECT site_category AS c, retailer AS r, COUNT(*) AS n,
          SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END) AS fresh, MAX(updated_at) AS t
        FROM products INDEXED BY idx_products_old_cover WHERE is_active = 1 GROUP BY site_category, retailer`).bind(cutoff || '').all();
      return (r.results || []).map(x => ({ c: LAYOUT.slugOf(x.c), r: LAYOUT.shownRetailer(x.r), n: Number(x.n) || 0, fresh: Number(x.fresh) || 0, t: x.t ?? null }));
    }
    const r = await db.prepare(`SELECT category_slug AS c, retailer AS r, COUNT(*) AS n,
        SUM(CASE WHEN last_seen_at >= ? THEN 1 ELSE 0 END) AS fresh, MAX(last_seen_at) AS t
      FROM products INDEXED BY idx_products_cat_cover WHERE is_active = 1 GROUP BY category_slug, retailer`).bind(cutoff || '').all();
    return (r.results || []).map(x => ({ c: x.c, r: x.r, n: Number(x.n) || 0, fresh: Number(x.fresh) || 0, t: x.t ?? null }));
  });
}
// The census rows a view shows, each with its count for that view (no view: every active row).
function censusFor(rows, view) {
  const out = [];
  for (const x of rows) {
    const n = view ? (view.cutoff ? x.fresh : x.n) : x.n;
    if (n > 0 && (!view || hiddenReason({ ...view, cutoff: '' }, { retailer: x.r }) === '')) out.push({ ...x, count: n });
  }
  return out;
}
// Lessons L329 (17 Dec 2026): a view that shows only a few retailers (an "only" list: the Greek, US, German... views) on
// a site where they are a small part of the active rows. Sporty after the Tradeinn import: 660,881 active rows, the 15
// Greek shops 34,096. The newest cards of the Greek home page walked idx_products_active_seen (newest first) through
// 459,667 rows, nearly all Tradeinn, to find 11 Greek ones: 50 s of D1, which answers one question at a time, so every
// visitor (the UK too) got "busy" (503) or waited 20-40 s. Such a view reads its rows through idx_products_retailer
// (is_active, retailer), with a plain `p.retailer IN (...)` term that the index can use (the view's own term has a `+`
// in front, which keeps indexes off it): 371 ms and 139,000 rows for the same 11 cards. The same for "Below RRP", the
// category and search lists and /api/products. Only when the view's rows are at most FEW_SHARE of the site's active rows
// and at most FEW_ROWS (the census says so), so a view with most of the rows keeps its walk; the new layout only (the
// older one reads through its own view, LAYOUT.fastFrom). '' when it does not apply.
export const FEW_SHARE = 0.25;
export const FEW_ROWS = 120000;
export const FEW_INDEX = ' INDEXED BY idx_products_retailer';
export function fewOnly(view, rows) {
  if (LAYOUT.legacy || !view || !Array.isArray(view.only) || !view.only.length) return '';
  const shown = new Set(view.only);
  let total = 0;
  let mine = 0;
  for (const x of rows || []) {
    const n = Number(x.n) || 0;
    total += n;
    if (shown.has(x.r)) mine += n;
  }
  if (!total || mine > FEW_SHARE * total || mine > FEW_ROWS) return '';
  return ` AND p.retailer IN (${view.only.map(sqlText).join(', ')})`;
}
// Text in SQLite's own order (BINARY: by bytes, which for these names is the order of their characters).
const binary = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// ---- Lists that read only the rows they show (lessons L51, L105) ----
// D1 bills every row a query reads (Workers Paid: 25 billion a month included, then $1 per billion). On the older
// sites "the same product at other retailers" and "similar products" used to read the whole table or the whole
// category for every product page (CGW: about 370,000 rows per page; the network paid about $24 on 23 Oct 2026).
// The new-layout sites did the same until 8 Nov 2026 (AGW: about 62,000 rows per product page, L105).
// They now find the rows next to the product through an index and return exactly the same cards. When that cannot
// be proved for a product (rare), the old full query runs, so the page never changes.

// Rows read on each side of a product's price (or from the newest end) before the cards are chosen.
const NEAR = 40;

// The rows of the given product groups (keys made by gk()), and nothing else.
// The ids of those rows are found through an index and joined IN FRONT of the rows with CROSS JOIN. SQLite always
// keeps the left side of a CROSS JOIN as the outer loop, so it reads each row by its id and never the whole category
// or table, whatever its statistics say.
//   CGW (groupById): the import's match table product_group_offers (index on group_id), and single product ids.
//   Other older sites: the group key on the table's own columns (L51 index idx_products_group_key).
//   New layout: the same on its own columns (NATIVE_GROUP_KEY, L105 index idx_products_group_key). Until 8 Nov 2026
//   the key was only a filter after the category: "similar products" read the whole category (AGW about 26,000 rows).
// Binds: fromBinds go before the binds of the caller's WHERE, whereBinds after them.
function groupFilter(keys) {
  const list = JSON.stringify(keys.map(String));
  const key = LAYOUT.legacy ? LEGACY_GROUP_KEY : NATIVE_GROUP_KEY;
  let ids = { sql: `SELECT id AS pid FROM products WHERE ${key} IN (SELECT value FROM json_each(?))`, binds: [list] };
  if (LAYOUT.groupById) {
    const singles = [], groups = [];
    for (const k of keys.map(String)) {
      if (k.startsWith('g:')) groups.push(Number(k.slice(2)));
      else if (k.startsWith('id:')) singles.push(Number(k.slice(3)));
    }
    ids = {
      sql: `SELECT value AS pid FROM json_each(?)
        UNION ALL SELECT product_id AS pid FROM product_group_offers WHERE group_id IN (SELECT value FROM json_each(?))`,
      binds: [JSON.stringify(singles), JSON.stringify(groups)]
    };
  }
  return { from: `(${ids.sql}) pick CROSS JOIN ${LAYOUT.from} p`, where: 'p.id = pick.pid', fromBinds: ids.binds, whereBinds: [] };
}

// Every active offer of the same product (same GTIN), best first. Empty unless the site groups offers.
// Only the rows of the product's group are read, in both layouts (the same rows as the old query: the same key).
// opts.full: the old query that reads every row (tests compare the two).
// opts.view: only the offers the visitor may see (the same group rows are read: the filter adds no read).
export async function offersFor(db, product, limit = 12, opts = {}) {
  if (!LAYOUT.group || !product || offerKey(product).startsWith('id:')) return [];
  const key = offerKey(product);
  const f = opts.full
    ? { from: `${LAYOUT.from} p`, where: '1', fromBinds: [], whereBinds: [] }
    : groupFilter([key]);
  const v = vis(opts.view);
  const r = await db
    .prepare(`SELECT id, retailer, price, was_price, currency, in_stock, last_seen_at FROM ${f.from}
      WHERE p.is_active = 1 AND ${f.where} AND ${gk()} = ?${andVis(v)} ORDER BY p.in_stock DESC, p.price ASC, p.id ASC LIMIT ?`)
    .bind(...f.fromBinds, ...f.whereBinds, key, ...v.binds, limit)
    .all();
  // One line per retailer: its best offer.
  const seen = new Set();
  const rows = (r.results || []).filter(o => (seen.has(o.retailer) ? false : seen.add(o.retailer)));
  return rows.length > 1 ? rows : [];
}

function plainCatWhere(slug) {
  return { sql: typeof LAYOUT.catSql === 'function' ? LAYOUT.catSql(slug) : LAYOUT.catSql, binds: LAYOUT.catBinds(slug) };
}

function catWhere(slug) {
  const col = LAYOUT.collections && LAYOUT.collections[slug];
  if (!col) return plainCatWhere(slug);
  const parts = (col.from || []).map(plainCatWhere);
  if (!parts.length) return { sql: '0', binds: [] };
  const inFrom = `(${parts.map(x => x.sql).join(' OR ')})`;
  const fromBinds = parts.flatMap(x => x.binds);
  const min = Number(col.minPrice) || 0;
  const max = Number(col.maxPrice) || 1e9;
  const words = (col.words || []).map(w => `%${String(w).toLowerCase()}%`);
  const wordSql = words.length ? ` OR (${inFrom} AND (${words.map(() => 'LOWER(p.product_name) LIKE ?').join(' OR ')}))` : '';
  return {
    sql: `((${inFrom} AND p.price BETWEEN ? AND ?)${wordSql})`,
    binds: [...fromBinds, min, max, ...(words.length ? [...fromBinds, ...words] : [])]
  };
}

// Product counts of the collection pages (their products are counted in their own categories too).
async function collectionCounts(db, view = null) {
  const slugs = Object.keys(LAYOUT.collections || {});
  const out = {};
  const v = vis(view);
  await Promise.all(slugs.map(async slug => {
    const c = catWhere(slug);
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${LAYOUT.from} p WHERE p.is_active = 1 AND ${c.sql}${andVis(v)}`).bind(...c.binds, ...v.binds).first();
    out[slug] = Number((r && r.n) || 0);
  }));
  return out;
}
// The same, kept for a while like the other counts (lessons L193; without fast mode too since 10 Dec 2026): a collection's
// count reads every row of its categories (the words of its names: "gift"), MGW's "Gifts for Him" 5 of its 7 categories,
// WGW's "Gifts for Her" about 1.47 million rows (D1 query insights, 10 Dec 2026), on every home page.
function collectionCountsKept(db, view = null) {
  if (!Object.keys(LAYOUT.collections || {}).length) return collectionCounts(db, view);
  const args = { view: viewArgs(view) };
  return memo('collections', args, COUNT_SECONDS, () => collectionCounts(db, view));
}

// Rows from the legacy layout get their address slug and a sharper image here.
// Text that was saved twice as UTF-8 ("Menâ€™s Watch â€“ 44mm"), shown as meant ("Men’s Watch – 44mm").
const MOJIBAKE = [['â€™', '’'], ['â€˜', '‘'], ['â€œ', '“'], ['â€\u009d', '”'], ['â€“', '–'], ['â€”', '—'], ['â€¦', '…'], ['Â£', '£'], ['Â®', '®'], ['Â©', '©'], ['â„¢', '™'], ['Ã©', 'é'], ['Ã¨', 'è'], ['Ã¶', 'ö'], ['Ã¼', 'ü'], ['Ã¤', 'ä'],
  ['Ã±', 'ñ'], ['Ã¡', 'á'], ['Ã­', 'í'], ['Ã³', 'ó'], ['Ãº', 'ú'], ['Ã§', 'ç'], ['Ã¢', 'â'], ['Ãª', 'ê'], ['Ã´', 'ô'], ['Ã®', 'î'],
  ['Ã¸', 'ø'], ['Ã¥', 'å'], ['Ã‰', 'É'], ['ÃŸ', 'ß'], ['Ã„', 'Ä'], ['Ã–', 'Ö'], ['Ãœ', 'Ü'], ['â€¢', '•'], ['Â°', '°'], ['Â½', '½'], ['Â\u00a0', ' '], ['Â ', ' ']];
export function fixMojibake(text) {
  let t = String(text ?? '');
  if (!/[âÃÂ]/.test(t)) return text;
  for (const [bad, good] of MOJIBAKE) t = t.split(bad).join(good);
  return t;
}

function fix(row) {
  if (!row || !LAYOUT.legacy) return row;
  // The address keeps the old rule on the saved name, so links that already exist keep working.
  row.product_slug = legacySlug(row.product_name);
  for (const k of ['product_name', 'brand', 'description', 'subcategory']) if (row[k]) row[k] = fixMojibake(row[k]);
  row.image_url = sharperImage(row.image_url);
  return row;
}
const fixAll = rows => (LAYOUT.legacy ? (rows || []).map(fix) : rows || []);

const SORTS = {
  featured: 'in_stock DESC, ((id * 1103515245 + 12345) % 2147483647) ASC',
  'price-asc': 'price ASC, id ASC',
  'price-desc': 'price DESC, id ASC',
  newest: 'first_seen_at DESC, id DESC',
  // "saving" (the address keeps its old name): the furthest below the feed's RRP first. The RRP is not a previous price.
  saving: '(CASE WHEN was_price > price THEN (was_price - price) / was_price ELSE 0 END) DESC, id ASC'
};

export const SORT_OPTIONS = [
  ['featured', 'Featured'],
  ['price-asc', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['newest', 'Newest'],
  ['saving', 'Furthest below RRP']
];

export function normalizeSort(value) {
  return Object.hasOwn(SORTS, value) ? value : 'featured';
}

// Builds a safe search expression for FTS5 from user text.
export function ftsQuery(text) {
  const terms = String(text ?? '').normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
  return terms.slice(0, 8).map(t => `"${t.replace(/"/g, '""')}"*`).join(' AND ');
}

// A subcategory found by words in the product name (TGW "Mini PCs", 6 Nov 2026, lessons L97): the feeds file mini PCs
// under "Computers" or "PC's & Workstations", so the feed's own subcategory cannot find them. `words`: a name matches
// when it has one of them as whole words ("nuc" finds "Cubi NUC 1M", not "D-Link Nuclias"); `not`: it has none of these
// (a "power adapter for mini PC" is not a mini PC). Brackets, commas, dots, slashes, hyphens and the like count as spaces.
const PUNCT = ['(', ')', ',', '.', '/', '-', ':', ';', '|', '+'];
const NAME_WORDS = `(' ' || ${PUNCT.reduce((e, ch) => `replace(${e}, '${ch}', ' ')`, 'lower(p.product_name)')} || ' ')`;
const wordOf = w => ' ' + String(w).toLowerCase().replace(/[(),./:;|+-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
export function nameMatch(m) {
  const words = (m && Array.isArray(m.words) ? m.words : []).map(wordOf).filter(w => w.trim().length > 1).slice(0, 30);
  const not = (m && Array.isArray(m.not) ? m.not : []).map(wordOf).filter(w => w.trim().length > 1).slice(0, 30);
  if (!words.length) return null;
  const any = list => '(' + list.map(() => `instr(${NAME_WORDS}, ?) > 0`).join(' OR ') + ')';
  return { sql: not.length ? `${any(words)} AND NOT ${any(not)}` : any(words), binds: [...words, ...not] };
}

// view: the rows the visitor may see (lessons L107). fresh: only prices checked in the last CHECK_AFTER_DAYS days (the
// list of products below their RRP "today" never shows an older price).
function buildFilter({ category, subcategory, subMatch, brand, retailer, maxPrice, minPrice, inStock, condition, search, onSale, view, fresh }) {
  // L313 (D1 reads, owner's decision «Β» of 13 Dec 2026): with search words, "+p.is_active" lets SQLite start from the
  // products the words found (the search index), as searchFacets() and the older layout's count already did. Without it
  // the newer layout walked idx_products_cat_cover for every active product and looked each one up in the search index:
  // AGW "wiper", the same 1,010 products, 729,516 rows read -> 3,456 (EXPLAIN on the live database, 14 Dec 2026). The
  // count and the list of a search read about 0.47 billion rows a day across the sites before this. With a brand or a
  // retailer the search keeps "p.is_active = 1": countIndex() names idx_products_brand / idx_products_retailer, whose
  // first column is is_active (L107 item 14).
  const where = [search && !brand && !retailer ? '+p.is_active = 1' : 'p.is_active = 1'];
  const binds = [];
  if (category) { const c = catWhere(category); where.push(c.sql); binds.push(...c.binds); }
  // Only a site whose config lists subcategories for the category passes one (ZGW birds).
  if (subcategory) { where.push('p.subcategory = ?'); binds.push(subcategory); }
  const nm = subMatch ? nameMatch(subMatch) : null;
  if (nm) { where.push(nm.sql); binds.push(...nm.binds); }
  if (brand) { where.push('p.brand = ?'); binds.push(brand); }
  if (retailer) { where.push('p.retailer = ?'); binds.push(retailer); }
  if (Number.isFinite(maxPrice) && maxPrice > 0) { where.push('p.price <= ?'); binds.push(maxPrice); }
  if (Number.isFinite(minPrice) && minPrice > 0) { where.push('p.price >= ?'); binds.push(minPrice); }
  if (inStock) where.push('p.in_stock = 1');
  if (condition) { where.push('p.item_condition = ?'); binds.push(condition); }
  if (onSale) where.push('p.was_price > p.price AND (p.was_price - p.price) / p.was_price BETWEEN 0.05 AND 0.9');
  if (search) {
    // The words as typed (as before), a few true synonyms, no possessive 's; a word the site says by itself is left out
    // when others remain ("womens boots" on Women's Gear World), lessons L181.
    const q = searchMatch(search, LAYOUT.site && LAYOUT.site.code);
    if (!q) return null;
    where.push('p.id IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ?)');
    binds.push(q);
  }
  const v = vis(view);
  if (v.sql) { where.push(v.sql); binds.push(...v.binds); }
  if (fresh && view && view.checkFrom) { where.push('likelihood(+p.last_seen_at >= ?, 1.0)'); binds.push(view.checkFrom); }
  return { sql: where.join(' AND '), binds };
}

// Lessons L107 (checker of 9 Nov 2026, item 14): a search narrowed to one brand (or one retailer) was counted from the
// brand (retailer) index alone, probed with each id the search matched: the index holds the id, so no row was read.
// The view's date term needs the row too, and SQLite then probes the table by id instead, which D1 counts as more rows
// (TGW, a search with a brand: 90,261 rows instead of 60,376). INDEXED BY keeps the index probe; the row read after it
// is not counted (TGW 271,086 rows for the page, as before the view; AGW, a retailer: 356,416 instead of 388,231). Only
// on the newer layout, whose indexes come from its own migration (sites/<site>/migrations/0001_init.sql:
// idx_products_brand and idx_products_retailer on every new site), and only with a view and a search.
function countIndex(filters) {
  if (LAYOUT.legacy || !filters || !filters.search || !filters.view) return '';
  if (filters.brand) return ' INDEXED BY idx_products_brand';
  if (filters.retailer) return ' INDEXED BY idx_products_retailer';
  return '';
}

// L303: on each page of every listing (categories, search, deals, /api/products), the products of retailers whose photos
// do not load go after the others; nothing is hidden and the count stays the same.
export async function listProducts(db, filters, opts = {}) {
  const result = await listProductsInOrder(db, filters, opts);
  return result && Array.isArray(result.products) ? { ...result, products: photosLast(result.products) } : result;
}

async function listProductsInOrder(db, filters, { sort = 'featured', page = 1, perPage = 24 } = {}) {
  const f = buildFilter(filters);
  if (!f || (filters && filters.onSale && !hasRrp())) return { products: [], total: 0, page: 1, pages: 0 };
  const order = SORTS[normalizeSort(sort)];
  const offset = (page - 1) * perPage;
  // A search in the default order: by what the product is (lessons L181). A fault there leaves the old order, never an
  // empty or broken page.
  const plan = filters && filters.search && normalizeSort(sort) === 'featured' ? searchPlan(filters.search, LAYOUT.site) : null;
  if (plan) {
    try { return await listRanked(db, filters, f, plan, order, page, perPage, offset); }
    catch (err) {
      // A busy database is not a fault of the order: no second, heavier query now (the page's stale copy or 503, L159).
      if (isDbBusy(err)) throw err;
      console.error('search order failed, featured order instead', err);
    }
  }
  if (await fastMode(db)) {
    try { return await listFast(db, filters, f, normalizeSort(sort), order, page, perPage, offset); }
    catch (err) { return noIndexRetry(db, err, () => listProducts(db, filters, { sort, page, perPage })); }
  }
  const from = `${LAYOUT.from} p${countIndex(filters)}`;
  const countSql = LAYOUT.group
    ? `SELECT COUNT(DISTINCT ${gk()}) AS n FROM ${from} WHERE ${f.sql}`
    : `SELECT COUNT(*) AS n FROM ${from} WHERE ${f.sql}`;
  const [count, rows] = await db.batch([
    db.prepare(countSql).bind(...f.binds),
    db.prepare(cardSql(f.sql, order, 'LIMIT ? OFFSET ?')).bind(...f.binds, perPage, offset)
  ]);
  const total = Number(count.results?.[0]?.n || 0);
  return { products: fixAll(rows.results), total, page, pages: Math.ceil(total / perPage) };
}

// listProducts() in fast mode (lessons L159). The count (cards and rows) is kept for a while (memo). Then the cheaper of two
// ways to the same cards: walking the category in the sort's own index (SORT_INDEX), which reads about
// (offset + perPage) x (rows of the category / rows that match) rows, or numbering the matching rows (cardSql), which
// reads every matching row. A page of a big category takes the walk; a filter that leaves few rows (a rare brand, a narrow
// price range, a deep page of them) or a search or a collection takes the numbering, now on a small set.
// The older layout (L193): a category is counted from idx_products_old_cover, the group key too (the view's group_key
// column; CGW reads its import's match, product_group_offers, by product id). A search starts from the products its
// words found ("+p.is_active", as searchFacets): with the cover index there, SQLite would otherwise walk every active
// row of it and look each one up in the search index (CGW, 1,000,000 products: 1.9 s -> 2.5 s for a search page).
// L411 (D1 cost, owner's «Β» of 31 Dec 2026): a shop's list on the older layout (/stores/<shop>/, ?retailer=, no category and no
// search) was counted and numbered from every active row of the site (Home Gear World: 1,090,000 rows for a shop of 335). Its own
// rows are found in the index of the table's retailer column, which all 6 older databases have. null: any other list.
function shopRows(filters, f) {
  if (!LAYOUT.legacy || !filters || !filters.retailer || filters.search || filters.category) return null;
  const list = LAYOUT.shopNames(filters.retailer);
  if (f.binds.length + list.length + 2 > 100) return null;
  return { from: `${LAYOUT.shopFrom(list)} p`, binds: list, where: f.sql.replace(/^p\.is_active = 1/, '+p.is_active = 1') };
}

function countFast(db, filters, f) {
  return memo('count', { sql: f.sql, binds: f.binds, group: LAYOUT.group }, COUNT_SECONDS, async () => {
    const shop = shopRows(filters, f);
    if (shop) {
      const one = await db.prepare(`SELECT ${LAYOUT.group ? `COUNT(DISTINCT ${LAYOUT.groupById ? gk() : 'p.group_key'})` : 'COUNT(*)'} AS n, COUNT(*) AS rows
      FROM ${shop.from} WHERE ${shop.where}`).bind(...shop.binds, ...f.binds).first();
      return { n: Number((one && one.n) || 0), rows: Number((one && one.rows) || 0) };
    }
    let from = `${LAYOUT.from} p${countIndex(filters)}`;
    let key = gk();
    let where = f.sql;
    if (LAYOUT.legacy) {
      // L263: a list with no category and no search is counted from the covering index too (every column it needs is in it).
      const plain = filters && !filters.search && (!filters.category || !(LAYOUT.collections && LAYOUT.collections[filters.category]));
      from = `${LAYOUT.fastFrom(plain ? ' INDEXED BY idx_products_old_cover' : '')} p`;
      if (!LAYOUT.groupById) key = 'p.group_key';
      if (filters && filters.search) where = where.replace(/^p\.is_active = 1/, '+p.is_active = 1');
    } else if (filters && !filters.search) {
      // L329: a view of a few retailers is counted from their rows only (the same number).
      const few = fewOnly(filters.view, await census(db, filters.view && filters.view.cutoff));
      if (few) { from = `${LAYOUT.from} p${FEW_INDEX}`; where = `${f.sql}${few}`; }
    }
    const r = await db.prepare(`SELECT ${LAYOUT.group ? `COUNT(DISTINCT ${key})` : 'COUNT(*)'} AS n, COUNT(*) AS rows
      FROM ${from} WHERE ${where}`).bind(...f.binds).first();
    return { n: Number((r && r.n) || 0), rows: Number((r && r.rows) || 0) };
  });
}

// A search in the default order (lessons L181, src/lib/search-rank.js): the matches in the rough order of the search
// index (what the product is, whole words, accessories and toys lower), then in stock and the fixed shuffle. The first
// SEARCH_WINDOW of them are put in the Hub's order (L177); a page after the window continues in the rough order, so no
// product is on two pages. Every match is read, as before (to count and to sort them), plus six lookups in the search
// index narrowed to the search's matches: live, 17/11/2026, +9-14% rows read and the page query about 3-5 times slower
// (TGW "laptop" 17 -> 87 ms) before the 5-minute page cache.
async function listRanked(db, filters, f, plan, order, page, perPage, offset) {
  const rough = `${plan.coarse.sql}, ${order}`;
  const count = (await fastMode(db))
    ? countFast(db, filters, f).then(c => c.n)
    : db.prepare(`SELECT ${LAYOUT.group ? `COUNT(DISTINCT ${gk()})` : 'COUNT(*)'} AS n FROM ${LAYOUT.from} p${countIndex(filters)} WHERE ${f.sql}`)
      .bind(...f.binds).first().then(r => Number((r && r.n) || 0));
  const end = offset + perPage;
  const windowRows = offset < SEARCH_WINDOW
    ? db.prepare(cardSql(f.sql, rough, 'LIMIT ?')).bind(...f.binds, ...plan.coarse.binds, SEARCH_WINDOW).all()
    : null;
  const from = Math.max(offset, SEARCH_WINDOW);
  const restRows = end > SEARCH_WINDOW
    ? db.prepare(cardSql(f.sql, rough, 'LIMIT ? OFFSET ?')).bind(...f.binds, ...plan.coarse.binds, end - from, from).all()
    : null;
  const [total, win, rest] = await Promise.all([count, windowRows, restRows]);
  const rows = [
    ...(win ? plan.rankWindow(win.results || []).slice(offset, end) : []),
    ...(rest ? rest.results || [] : [])
  ];
  return { products: fixAll(rows), total, page, pages: Math.ceil(total / perPage) };
}

async function listFast(db, filters, f, sortName, order, page, perPage, offset) {
  const counted = await countFast(db, filters, f);
  const total = counted.n;
  const out = rows => ({ products: fixAll(rows), total, page, pages: Math.ceil(total / perPage) });
  if (!total || offset >= total) return out([]);
  const collection = LAYOUT.collections && LAYOUT.collections[filters.category];
  const plainCat = Boolean(filters.category) && !filters.search && !collection;
  // The older layout walks a collection too (L193): one walk per category name of its categories, merged.
  const cats = plainCat ? [filters.category] : LAYOUT.legacy && filters.category && !filters.search && collection ? (collection.from || []) : [];
  // Lessons L263: on the older layout a list with no category and no search (/api/products of the Hub and the app) is the
  // walk of EVERY category name of the site, merged like a collection. Before, it numbered every row the view shows
  // (window functions over ~570,000-670,000 rows for the Hub's Greek view on WGW and HGW: 11-13 s and 8-10 million rows
  // read a call, D1 "overloaded" on 1 Dec 2026). Only when every active row has a category name of the config (the census
  // says so), so the walk misses no row; otherwise the numbering, as before. Not with "in stock only": there the walks of
  // the older layout sort each name's in-stock rows (the stock column of idx_products_old_featured is then fixed and SQLite
  // does not keep the index order: 1,000,000 rows, 2.6 s against 1.6 s), so that list keeps the numbering, as live.
  const everyCat = LAYOUT.legacy && !filters.category && !filters.search && !filters.inStock;
  let walk = Infinity;
  if (cats.length || everyCat) {
    const rows = await census(db, filters.view && filters.view.cutoff);
    const mine = everyCat ? rows : rows.filter(x => cats.includes(x.c));
    const unnamed = everyCat && rows.some(x => x.c === null && x.n > 0);
    const catRows = mine.reduce((t, x) => t + x.n, 0);
    if (!unnamed) walk = ((offset + perPage) * Math.max(catRows, counted.rows)) / Math.max(1, counted.rows);
  }
  if (LAYOUT.legacy) {
    const names = everyCat ? [...new Set(Object.values(LAYOUT.map).flat())] : [...new Set(cats.flatMap(c => LAYOUT.catBinds(c)))];
    const walked = walk <= 2 * counted.rows && (names.length === 1 || LAYOUT.group) ? await legacyWalk(db, f, names, sortName, perPage, offset) : null;
    if (walked) return out(walked);
    const shop = shopRows(filters, f);
    if (shop) {
      const own = await db.prepare(cardSql(shop.where, order, 'LIMIT ? OFFSET ?', shop.from)).bind(...shop.binds, ...f.binds, perPage, offset).all();
      return out(own.results);
    }
    const rows = await db.prepare(cardSql(f.sql, order, 'LIMIT ? OFFSET ?')).bind(...f.binds, perPage, offset).all();
    return out(rows.results);
  }
  // L329: a view of a few retailers reads only their rows, whatever the list (category, search, every product).
  // Not with search words: there the search index finds the rows first (L313).
  const few = filters.search ? '' : fewOnly(filters.view, await census(db, filters.view && filters.view.cutoff));
  if (few) {
    const where = f.sql.replace(/^\s*p\.is_active = 1\b/, `p.is_active = 1${few}`);
    const sql = where === f.sql ? `${f.sql}${few}` : where;
    const stmt = LAYOUT.group
      ? cardStatement(db, true, sql, f.binds, order, 'LIMIT ? OFFSET ?', [perPage, offset], FEW_INDEX)
      : db.prepare(`SELECT ${CARD_COLUMNS} FROM products p${FEW_INDEX} WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...f.binds, perPage, offset);
    return out((await stmt.all()).results);
  }
  const hint = ` INDEXED BY ${SORT_INDEX[sortName]}`;
  if (walk <= 2 * counted.rows) {
    const stmt = LAYOUT.group
      ? cardStatement(db, true, f.sql, f.binds, order, 'LIMIT ? OFFSET ?', [perPage, offset], hint)
      : db.prepare(`SELECT ${CARD_COLUMNS} FROM products p${hint} WHERE ${f.sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...f.binds, perPage, offset);
    return out((await stmt.all()).results);
  }
  const rows = await db.prepare(cardSql(f.sql, order, 'LIMIT ? OFFSET ?')).bind(...f.binds, perPage, offset).all();
  return out(rows.results);
}

// listFast()'s walk on the older layout (lessons L193), in the sort's own index (LEGACY_SORT_INDEX). One category name: one
// statement. Several (WGW "Watches" and "Jewellery & Watches", a collection of several categories): one walk per name,
// merged by SQLite (UNION ALL with ORDER BY reads each walk in its index order and never sorts them), because one walk of
// "site_category IN (a, b)" would sort the whole category. A product has one site_category, so no card is in two walks.
// D1 takes at most 5 SELECTs in one UNION ALL: more names go in groups of 5, each merged and cut at offset + perPage (the
// cards of the page are among the first offset + perPage of their group), and the groups merged again (WGW "Gifts for
// Her": 6 names). The same cards in the same order as cardSql() with SORTS (legacyWalkOrder). null: a statement D1 would
// refuse (more than 100 values, 25 names or 90,000 characters): the caller numbers the rows instead, as before.
// Lessons L408 (1 Jan 2027, wave M: 219 shops hidden in the UK view of WGW): the walk's own list (`p.retailer NOT IN (...)`, one per
// category name, 19 of them) passed the 90,000 characters, and the list of every product would have been numbered again
// (11-13 s, L263). Only then the one list they all share goes to D1 once, as ONE value (the names between line breaks), and
// each walk looks the row's shop up in it. Not a subquery, so the walk keeps its index order; the same rows.
const OWN_LIST_RE = /\+p\.retailer (NOT IN|IN) \(('(?:[^']|'')*'(?:, '(?:[^']|'')*')*)\)/g;
export function listAsValue(sql, param) {
  const lists = new Set([...String(sql).matchAll(OWN_LIST_RE)].map(m => m[2]));
  if (lists.size !== 1) return null;
  const names = [...lists][0].match(/'(?:[^']|'')*'/g).map(v => v.slice(1, -1).replace(/''/g, "'"));
  if (names.some(n => n.includes('\n'))) return null;
  return { value: `\n${names.join('\n')}\n`,
    sql: String(sql).replace(OWN_LIST_RE, (_, op) => `instr(${param}, char(10) || p.retailer || char(10)) ${op === 'IN' ? '>' : '='} 0`) };
}
const D1_COMPOUND = 5;
const D1_VALUES = 100;
const D1_SQL_CHARS = 90000;
async function legacyWalk(db, f, names, sortName, perPage, offset) {
  const w = legacyWalkOrder(sortName);
  const hint = ` INDEXED BY ${LEGACY_SORT_INDEX[sortName]}`;
  const where = byNumber(f.sql);
  const value = i => `?${where.next + i}`;
  const tail = `LIMIT ${value(names.length)} OFFSET ${value(names.length + 1)}`;
  const grouped = names.length > D1_COMPOUND;
  const top = value(names.length + 2);
  const binds = [...f.binds, ...names, perPage, offset, ...(grouped ? [offset + perPage] : [])];
  if (binds.length > D1_VALUES || names.length > D1_COMPOUND * D1_COMPOUND) return null;
  const arm = i => legacyStreamSql(where.sql, hint, value(i), names.length > 1 ? w.extra : '');
  let sql;
  if (names.length === 1) sql = `${arm(0)}\n    ORDER BY ${w.order} ${tail}`;
  else if (!grouped) sql = `${names.map((_, i) => arm(i)).join('\n    UNION ALL ')}\n    ORDER BY ${w.compound} ${tail}`;
  else {
    const groups = [];
    for (let i = 0; i < names.length; i += D1_COMPOUND) {
      const arms = names.slice(i, i + D1_COMPOUND).map((_, k) => arm(i + k));
      groups.push(`SELECT * FROM (${arms.join('\n    UNION ALL ')}\n    ORDER BY ${w.compound} LIMIT ${top})`);
    }
    sql = `${groups.join('\n    UNION ALL ')}\n    ORDER BY ${w.compound} ${tail}`;
  }
  sql = hoistLists(sql);
  if (sql.length > D1_SQL_CHARS) {
    const short = listAsValue(sql, `?${where.next + names.length + (grouped ? 3 : 2)}`);
    if (!short || binds.length + 1 > D1_VALUES) return null;
    sql = short.sql;
    binds.push(short.value);
    if (sql.length > D1_SQL_CHARS) return null;
  }
  const r = await db.prepare(sql).bind(...binds).all();
  return names.length > 1 && w.extra ? (r.results || []).map(({ fh: _shuffle, ...row }) => row) : r.results || [];
}

// Products per subcategory of a category (only for a category whose site config lists subcategories: ZGW birds).
// A subcategory with `match` (words in the name, TGW Mini PCs) is counted by those words, under its own name.
// Kept for a while (memo) like the other counts (L159; without fast mode too, since 10 Dec 2026). The words of a
// subcategory (TGW Mini PCs) are found in every name of the category: on the live TGW about 65,000 rows and 200 ms of D1
// for every page of Laptops & Computing, 2.3-2.7 s on 10 Dec 2026.
export async function subcategoryCounts(db, category, subs = [], view = null) {
  const args = {
    category,
    subs: (subs || []).map(x => [x && x.name, (x && x.match) || null, (x && x.exclude) || null]),
    view: viewArgs(view)
  };
  return memo('subcats', args, COUNT_SECONDS, () => subcategoryRead(db, category, subs, view));
}
// Lessons L331 (17 Dec 2026, Ελεγκτής: "laptops on Technology: 503 from Greece and Germany"): the subcategory counts of a
// category page read every active row of the category from the table (the subcategory and the name are in no index):
// TGW laptops-computing, 95,545 rows, 2.2 s for the subcategories and 4.8 s for "Mini PCs" (names) in the Greek view, so
// the page went over its time and never got into the memo. A view with few retailers (L329, fewOnly) reads only its own
// rows through idx_products_retailer: 43 ms and 129 ms, the same numbers.
async function subcategoryRead(db, category, subs, view) {
  const c = catWhere(category);
  const v = vis(view);
  let few = '';
  if (!LAYOUT.legacy && view && Array.isArray(view.only) && view.only.length && (await fastMode(db))) {
    try { few = fewOnly(view, await census(db, view.cutoff)); } catch { few = ''; }
  }
  const from = few ? `${LAYOUT.from} p${FEW_INDEX} WHERE p.is_active = 1${few}` : `${LAYOUT.from} p WHERE p.is_active = 1`;
  const byName = (subs || []).filter(s => s && s.match && nameMatch({ words: s.match, not: s.exclude }));
  const list = [db.prepare(`SELECT p.subcategory AS name, COUNT(*) AS n FROM ${from} AND ${c.sql}
    AND p.subcategory IS NOT NULL${andVis(v)} GROUP BY p.subcategory`).bind(...c.binds, ...v.binds)];
  for (const s of byName) {
    const nm = nameMatch({ words: s.match, not: s.exclude });
    list.push(db.prepare(`SELECT ? AS name, COUNT(*) AS n FROM ${from} AND ${c.sql} AND ${nm.sql}${andVis(v)}`)
      .bind(s.name, ...c.binds, ...nm.binds, ...v.binds));
  }
  const res = await db.batch(list);
  const out = Object.fromEntries((res[0].results || []).map(x => [x.name, Number(x.n) || 0]));
  for (let i = 1; i < res.length; i++) for (const x of res[i].results || []) out[x.name] = Number(x.n) || 0;
  return out;
}

// subMatch (TGW Mini PCs): the brands, shops and prices of that subcategory only.
// Fast mode (L159): the same three queries on the covering index of the category (no row of the table is read unless
// subMatch needs the name), kept for a while (memo). Without the hint SQLite chose the brand index for the brands and read
// the rows of every brand of the site (local test, 1,000,000 rows: 2.2 s).
export async function facets(db, category, subMatch = null, view = null) {
  const args = { category, subMatch, view: viewArgs(view) };
  // Without fast mode the same three queries without the index hint (the same answer, kept the same way).
  if (!(await fastMode(db))) return memo('facets', args, COUNT_SECONDS, () => facetsRead(db, category, subMatch, view, ''));
  const plain = !(LAYOUT.collections && LAYOUT.collections[category]);
  const cover = LAYOUT.legacy ? ' INDEXED BY idx_products_old_cover' : ' INDEXED BY idx_products_cat_cover';
  try { return await memo('facets', args, COUNT_SECONDS, () => facetsRead(db, category, subMatch, view, plain ? cover : '')); }
  catch (err) { return noIndexRetry(db, err, () => facets(db, category, subMatch, view)); }
}
async function facetsRead(db, category, subMatch, view, hint) {
  const base = catWhere(category);
  const nm = subMatch ? nameMatch(subMatch) : null;
  const v = vis(view);
  const c0 = nm ? { sql: `${base.sql} AND ${nm.sql}`, binds: [...base.binds, ...nm.binds] } : base;
  const c = v.sql ? { sql: `${c0.sql} AND ${v.sql}`, binds: [...c0.binds, ...v.binds] } : c0;
  const [brands, retailers, price] = await db.batch([
    db.prepare(`SELECT brand AS name, COUNT(*) AS n FROM ${rowsFrom(hint)} WHERE p.is_active = 1 AND ${c.sql}
      AND brand IS NOT NULL AND TRIM(brand) <> '' GROUP BY brand ORDER BY n DESC, brand LIMIT 40`).bind(...c.binds),
    db.prepare(`SELECT retailer AS name, COUNT(*) AS n FROM ${rowsFrom(hint)} WHERE p.is_active = 1 AND ${c.sql}
      GROUP BY retailer ORDER BY n DESC, retailer`).bind(...c.binds),
    db.prepare(`SELECT MIN(price) AS lo, MAX(price) AS hi FROM ${rowsFrom(hint)} WHERE p.is_active = 1 AND ${c.sql}`).bind(...c.binds)
  ]);
  return {
    brands: brands.results || [],
    retailers: retailers.results || [],
    priceLow: Number(price.results?.[0]?.lo || 0),
    priceHigh: Number(price.results?.[0]?.hi || 0)
  };
}

// The brands and shops among the products a search finds (the search words only, like facets() for a category), so the
// search page can filter by shop and brand too. Owner, 7 Nov 2026, on TGW: "doesn't have feature to select by retailer";
// the search already obeyed ?retailer= and ?brand=, only its page had no list to choose from (lessons L98).
export async function searchFacets(db, search, view = null) {
  const f = buildFilter({ search, view });
  if (!f) return { brands: [], retailers: [] };
  // One query, shop and brand together. "+p.is_active" lets SQLite start from the products the search words found, not
  // from every active product: on the live TGW "wireless mouse" reads about 2,200 rows instead of 30,000 (D1 counts
  // rows read; the free plan allows 5 million a day for the whole account).
  const where = f.sql.replace(/^p\.is_active = 1/, '+p.is_active = 1');
  const rows = (await db.prepare(`SELECT p.retailer AS retailer, p.brand AS brand, COUNT(*) AS n FROM ${LAYOUT.from} p
    WHERE ${where} GROUP BY p.retailer, p.brand`).bind(...f.binds).all()).results || [];
  const sum = key => {
    const m = new Map();
    for (const r of rows) {
      const name = typeof r[key] === 'string' ? r[key] : '';  // as stored: the filter asks for the exact name
      if (name.trim()) m.set(name, (m.get(name) || 0) + (Number(r.n) || 0));
    }
    return [...m].map(([name, n]) => ({ name, n })).sort((x, y) => y.n - x.n || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  };
  return { brands: sum('brand').slice(0, 40), retailers: sum('retailer') };
}

// Up to 4 active products, in the order asked (compare page).
export async function getProductsByIds(db, ids) {
  if (!ids.length) return [];
  const r = await db.prepare(`SELECT * FROM ${LAYOUT.from} p WHERE p.is_active = 1 AND p.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const byId = new Map(fixAll(r.results).map(p => [Number(p.id), p]));
  return ids.map(id => byId.get(id)).filter(Boolean);
}

// Products of a buying guide (lessons L82), by primary key only: with "p.is_active = 1" SQLite chose the is_active
// index on the AGW database and read 9,868 rows for 11 products; "+p.is_active" keeps it on the key (22 rows, L51).
export async function getGuideProducts(db, ids) {
  if (!ids.length) return [];
  const r = await db.prepare(`SELECT * FROM ${LAYOUT.from} p WHERE +p.is_active = 1 AND p.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  return fixAll(r.results);
}

// opts.photos (the product page only, lessons L206): the product's extra photos as product.images, an array of 0-4 https
// addresses (src/lib/photos.js). The new layout's SELECT * has the column once it exists; the older layout's view names
// its columns, so it adds `images` only when hasImagesColumn() found it. The query reads the same one row by its key.
// opts.priceKey (the product page with the price history on): the older layout adds price_key, the product's key in the
// price log; the newer layout's SELECT * has stable_key already. Still the same one row by its key.
export async function getProduct(db, id, opts = {}) {
  const read = from => db.prepare(`SELECT * FROM ${from} p WHERE p.id = ? AND p.is_active = 1 LIMIT 1`).bind(id).first();
  const keyed = Boolean(opts.priceKey && LAYOUT.legacy);
  const plain = keyed ? LAYOUT.keyFrom : LAYOUT.from;
  let raw;
  if (opts.photos && LAYOUT.legacy && (await hasImagesColumn(db))) {
    // The column went away again (a rollback with DROP COLUMN) within the 10 minutes: the page reads as before at once.
    try { raw = await read(keyed ? LAYOUT.photoKeyFrom : LAYOUT.photoFrom); } catch (err) {
      if (!/no such column: images/i.test(String((err && err.message) || err))) throw err;
      photosSeen.set(db, { ok: false, until: Date.now() + FAST_RECHECK_MS });
      raw = await read(plain);
    }
  } else raw = await read(plain);
  const row = fix(raw);
  if (row && opts.photos) row.images = parseImages(row.images, row.image_url);
  return row;
}

// ---- More photos (lessons L206) ----
// The one schema change of L206, the same text as sites/<site>/migrations/0004_product_images.sql (new layout) and
// 0002_product_images.sql (older sites), put in the live databases by tools/d1-photo-column.ps1. A nullable column at the
// end of the table: SQLite writes no row for it, every INSERT names its columns, and no index or view uses it.
export const IMAGES_COLUMN_SQL = 'ALTER TABLE products ADD COLUMN images TEXT;';
const photosSeen = new WeakMap();
// True when the products table of this database has the column `images`. One small read of the table's column list
// (never a SELECT that could fail), kept for 10 minutes per database binding like fastMode(), so the column takes effect
// without a deploy and the code works the same before and after it is added.
export async function hasImagesColumn(db) {
  if (!db || typeof db !== 'object') return false;
  const seen = photosSeen.get(db);
  if (seen && seen.until > Date.now()) return seen.ok;
  let ok = false;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('products') WHERE name = 'images'").first();
    ok = Number(r && r.n) === 1;
  } catch { ok = false; }
  photosSeen.set(db, { ok, until: Date.now() + FAST_RECHECK_MS });
  return ok;
}
// The extra photos of listed products (GET /api/products?images=1, lessons L206): id -> array, only for products that have
// some. One read by primary key of at most the listed rows; nothing at all before the column exists.
export async function imagesFor(db, products) {
  const out = new Map();
  const list = (products || []).filter(p => p && Number.isSafeInteger(Number(p.id)));
  if (!list.length || !(await hasImagesColumn(db))) return out;
  let r;
  try {
    r = await db.prepare('SELECT id, images FROM products WHERE id IN (SELECT value FROM json_each(?)) AND images IS NOT NULL')
      .bind(JSON.stringify(list.map(p => Number(p.id)))).all();
  } catch (err) {
    if (!/no such column: images/i.test(String((err && err.message) || err))) throw err;
    photosSeen.set(db, { ok: false, until: Date.now() + FAST_RECHECK_MS });
    return out;
  }
  const main = new Map(list.map(p => [Number(p.id), p.image_url]));
  for (const x of r.results || []) {
    const imgs = parseImages(x.images, main.get(Number(x.id)) || '');
    if (imgs.length) out.set(Number(x.id), imgs);
  }
  return out;
}

// A hidden card of a product that still has another card on the site (InStock sent one card per size/colour; the
// clean-up kept one). Its old address then goes to the card that stays (301), so a link from Google keeps working.
// Same retailer, same shop page in the Awin link (.../products%2F<page>%3Fvariant...). Older layout only.
const SHOP_PAGE = /products%2F([a-z0-9._~-]{2,200})%3Fvariant/i;
export async function activeVariantOf(db, id) {
  if (!LAYOUT.legacy) return null;
  const gone = await db.prepare('SELECT retailer, affiliate_url FROM products WHERE id = ? AND is_active = 0 LIMIT 1').bind(id).first();
  const m = gone && SHOP_PAGE.exec(String(gone.affiliate_url || ''));
  if (!m) return null;
  // L339: `+is_active` keeps SQLite off the is_active index, so the retailer index reads only this shop's rows (D1 query
  // insights 12-19 Dec 2026: 3,792 old product addresses, mostly crawlers, read 1.78 billion rows, ~856,000 each on HGW).
  const alt = await db
    .prepare(`SELECT id, product_name FROM products WHERE +is_active = 1 AND retailer = ? AND instr(affiliate_url, ?) > 0 ORDER BY price ASC, id ASC LIMIT 1`)
    .bind(gone.retailer, `products%2F${m[1]}%3Fvariant`)
    .first();
  return alt ? fix(alt) : null;
}

// The address of a row read without fix() (the older layout builds it from the saved name, as everywhere else).
export function productSlugOf(row) {
  return LAYOUT.legacy ? legacySlug(row && row.product_name) : (row && row.product_slug) || '';
}

export async function getProductForRedirect(db, id) {
  if (LAYOUT.legacy) {
    return db
      .prepare(`SELECT id, awin_product_id, awin_advertiser_id, retailer, brand, site_category, category_slug, product_name,
        product_slug, affiliate_url, currency, last_seen_at FROM ${LAYOUT.from} p WHERE p.id = ? AND p.is_active = 1 LIMIT 1`)
      .bind(id)
      .first();
  }
  return db
    .prepare('SELECT id, awin_advertiser_id, retailer, category_slug, product_name, product_slug, affiliate_url, last_seen_at FROM products WHERE id = ? AND is_active = 1 LIMIT 1')
    .bind(id)
    .first();
}

// Products of the same category closest in price (one card per product group, never the product's own group).
// The full query orders the cards by distance from the price, then by id. The rows next to the price are read in
// that same order through the category+price index: NEAR at or above the price, NEAR below it. The cards are then
// built from the groups of those rows only. A side that stopped at its limit has read every row of its side that
// comes before its last row; so when the last card comes before that row (or is it) on every such side, no other
// group can come before it: the result is the full query's. Otherwise (or with opts.full) the full query runs.
// Many products often share one price (CGW: 873 at £10.95 in one category), so all the rows read on a side can be
// at the same distance; the id decides between them, as in the full query (lessons L51: an earlier version compared
// distances only, so every product with 40 others at its own price ran the full query).
// Below the price the full query wants the rows of one price by the LOWER id first, but the index walks them by the
// higher id first. Sorting them in SQL read the whole last price block of that side (AGW-like data: often 1,000-2,000
// rows, lessons L105). So the side is read backwards along the index (no sort, NEAR rows), and when it stops inside a
// price block, that one block is read again from its lowest id (no sort, at most NEAR rows): together exactly the first
// NEAR rows of the side in the full query's order.
// The cards of the groups are then chosen from the plain rows of those groups (cardsOf), not with the window functions
// of cardSql: D1 counts the rows of every window step too (AGW-like data: about 1,500 rows instead of about 450).
// Price is NOT NULL in both layouts, so no NULL price comes first.
// opts.view (lessons L107): only products the visitor may see. Then the sides read exactly the same NEAR index rows as
// without a view, and the rows the visitor may not see are left out in JavaScript (the same test as the SQL, see
// src/lib/visibility.js): a side never walks further than without the view, whatever share of the category is hidden
// (Car Gear World: 98% of the tyres are from a Belgian shop, so a filtered walk could read thousands of rows for 40).
// The cards are then those that are sure to be the first ones of the full filtered query (before the last row read on
// each side that stopped at its limit), so they may be fewer than `limit`, never different. No full query runs.
export async function similarProducts(db, product, limit = 8, opts = {}) {
  if (!product.category_slug) return [];
  const c = catWhere(product.category_slug);
  const where = `p.is_active = 1 AND ${c.sql} AND p.id <> ? AND ${gk()} <> ?`;
  const binds = [...c.binds, product.id, offerKey(product)];
  const order = 'ABS(p.price - ?) ASC, p.id ASC';
  const v = vis(opts.view);
  const full = async () => fixAll((await db.prepare(cardSql(where + andVis(v), order, 'LIMIT ?')).bind(...binds, ...v.binds, product.price, limit).all()).results);
  const price = Number(product.price);
  if (opts.full || !Number.isFinite(price)) return full();
  const near = Math.max(1, Number(opts.near) || NEAR);
  if (v.sql) return similarInView(db, { where, binds, price, near, limit, view: opts.view, v });
  const side = (cond, sideOrder, value, n) => db
    .prepare(`SELECT ${CARD_COLUMNS}, ${gk()} AS gk FROM ${LAYOUT.from} p WHERE ${where} AND ${cond}
      ORDER BY ${sideOrder} LIMIT ?`)
    .bind(...binds, value, n);
  const [up, back] = (await db.batch([
    side('p.price >= ?', 'p.price ASC, p.id ASC', price, near),
    side('p.price < ?', 'p.price DESC, p.id DESC', price, near)
  ])).map(r => r.results || []);
  // Below the price, in the full query's order: each price block of the rows read backwards, turned round (lower id
  // first). Prices are compared as SQLite returned them (===), never re-sorted in JS.
  if (back.some(row => typeof row.price !== 'number')) return full();
  const blocks = [];
  for (const row of back) {
    const last = blocks[blocks.length - 1];
    if (last && last[0].price === row.price) last.push(row); else blocks.push([row]);
  }
  let down = blocks.flatMap(b => b.reverse());
  if (back.length >= near) {
    // The read stopped inside its last price block: that block again, from its lowest id.
    const cut = blocks[blocks.length - 1];
    const keep = back.length - cut.length;
    const block = (await side('p.price = ?', 'p.id ASC', cut[0].price, near - keep).all()).results || [];
    if (block.length !== near - keep) return full();
    down = [...down.slice(0, keep), ...block];
  }
  const dist = row => Math.abs(Number(row.price) - price);
  // The full query's order: closer first, then the lower id (negative when a comes first).
  const before = (a, b) => dist(a) - dist(b) || Number(a.id) - Number(b.id);
  const ends = [up, down].filter(rows => rows.length >= near).map(rows => rows[rows.length - 1]);
  const proved = rows => (rows.length >= limit ? ends.every(end => before(rows[limit - 1], end) <= 0) : ends.length === 0);
  const read = [...up, ...down].sort(before);
  if (!LAYOUT.group) {
    const rows = read.slice(0, limit).map(({ gk: _key, ...row }) => row);
    return proved(rows) ? fixAll(rows) : full();
  }
  const keys = [...new Set(read.map(r => r.gk))];
  if (!keys.length) return ends.length === 0 ? [] : full();
  const f = groupFilter(keys);
  const groupRows = (await db
    .prepare(`SELECT ${CARD_COLUMNS}, first_seen_at, gtin, ${gk()} AS gk FROM ${f.from} WHERE ${where} AND ${f.where}`)
    .bind(...f.fromBinds, ...binds, ...f.whereBinds)
    .all()).results || [];
  const rows = cardsOf(groupRows, before, limit);
  if (!rows) return full();
  return proved(rows) ? fixAll(rows) : full();
}

// similarProducts() for a view: the same NEAR rows on each side as without a view (no block read again), the hidden ones
// dropped in JavaScript, then the cards of the groups of the rows left, among the rows of those groups the visitor may
// see. Proof, side by side: above the price the rows were read in the full query's order, so every card up to the last
// row read (inclusive) is sure; below it the rows were read by price down and then by the HIGHER id, so rows of the last
// price read with a lower id may still come first in the full query: only a card strictly closer than that price is
// sure. A side that read fewer than NEAR rows read the whole side. The sure cards are a prefix of the full query's.
async function similarInView(db, { where, binds, price, near, limit, view, v }) {
  const side = (cond, sideOrder, value) => db
    .prepare(`SELECT ${CARD_COLUMNS}, ${gk()} AS gk FROM ${LAYOUT.from} p WHERE ${where} AND ${cond}
      ORDER BY ${sideOrder} LIMIT ?`)
    .bind(...binds, value, near);
  const [up, back] = (await db.batch([
    side('p.price >= ?', 'p.price ASC, p.id ASC', price),
    side('p.price < ?', 'p.price DESC, p.id DESC', price)
  ])).map(r => r.results || []);
  if ([...up, ...back].some(row => typeof row.price !== 'number' || typeof row.id !== 'number')) return [];
  const dist = row => Math.abs(row.price - price);
  const before = (a, b) => dist(a) - dist(b) || a.id - b.id;
  const upEnd = up.length >= near ? up[up.length - 1] : null;
  const backEnd = back.length >= near ? back[back.length - 1] : null;
  const sure = card => (!upEnd || before(card, upEnd) <= 0) && (!backEnd || dist(card) < dist(backEnd));
  const seen = [...up, ...back].filter(row => hiddenReason(view, row) === '');
  if (!seen.length) return [];
  let cards;
  if (!LAYOUT.group) {
    cards = seen.sort(before);
  } else {
    const keys = [...new Set(seen.map(r => r.gk))];
    const f = groupFilter(keys);
    const groupRows = (await db
      .prepare(`SELECT ${CARD_COLUMNS}, first_seen_at, gtin, ${gk()} AS gk FROM ${f.from} WHERE ${where} AND ${f.where} AND ${v.sql}`)
      .bind(...f.fromBinds, ...binds, ...f.whereBinds, ...v.binds)
      .all()).results || [];
    cards = cardsOf(groupRows, before, Infinity);
    if (!cards) return [];
  }
  const out = [];
  for (const card of cards) {
    if (out.length >= limit || !sure(card)) break;
    if (LAYOUT.group) out.push(card);
    else { const { gk: _key, ...row } = card; out.push(row); }
  }
  return fixAll(out);
}

// The cards that cardSql() makes, from the plain rows of whole product groups: per group (gk) its best offer (in stock
// first, then the lowest price, then the lowest id), with rr = rn = 1 and offer_count = how many different retailers
// the group's rows have; then sorted by `order` and cut at `limit`. The same choice as the window functions, on the
// same values. Values that JavaScript could compare differently from SQLite (not plain numbers or text) give null:
// the caller then runs the full query.
function cardsOf(rows, order, limit) {
  const groups = new Map();
  for (const row of rows) {
    if (typeof row.gk !== 'string' || typeof row.retailer !== 'string' || typeof row.price !== 'number'
      || typeof row.in_stock !== 'number' || typeof row.id !== 'number') return null;
    const g = groups.get(row.gk);
    if (g) g.push(row); else groups.set(row.gk, [row]);
  }
  const better = (a, b) => b.in_stock - a.in_stock || (a.price < b.price ? -1 : a.price > b.price ? 1 : 0) || a.id - b.id;
  const cards = [];
  for (const g of groups.values()) {
    const best = g.reduce((x, y) => (better(y, x) < 0 ? y : x));
    cards.push({ ...best, rr: 1, rn: 1, offer_count: new Set(g.map(r => r.retailer)).size });
  }
  return cards.sort(order).slice(0, limit);
}

// Order of the "newest" cards: first_seen_at DESC, id DESC. Negative when a comes first; NULL dates come last.
function newerFirst(a, b) {
  const fa = a.first_seen_at, fb = b.first_seen_at;
  if (fa !== fb) {
    if (fa === null || fa === undefined) return 1;
    if (fb === null || fb === undefined) return -1;
    return fa > fb ? -1 : 1;
  }
  return Number(b.id) - Number(a.id);
}

// The newest products in stock, one card per product group (home page). On the older sites this read every row
// (CGW: 1.2 million rows per home page). Now: the NEAR newest rows, then the cards of their groups only. Every row
// newer than the last one read was read, so when the last card is not older than it, the result is the full
// query's; otherwise the full query runs. The new layout keeps its query (its first_seen_at index makes it cheap).
async function newestCards(db, limit, opts = {}) {
  const v = vis(opts.view);
  const where = `p.is_active = 1 AND p.in_stock = 1${andVis(v)}`;
  const order = 'p.first_seen_at DESC, p.id DESC';
  const full = async () => (await db.prepare(cardSql(where, order, 'LIMIT ?')).bind(...v.binds, limit).all()).results || [];
  if (!LAYOUT.group || !LAYOUT.legacy || opts.full) return full();
  const near = Math.max(1, Number(opts.near) || NEAR);
  const read = (await db.prepare(`SELECT p.id, p.first_seen_at FROM ${LAYOUT.from} p WHERE ${where} ORDER BY ${order} LIMIT ?`)
    .bind(...v.binds, near).all()).results || [];
  if (!read.length) return [];
  // Dates are text in the older layout; anything else is compared by the full query instead of guessed here.
  if (read.some(r => r.first_seen_at !== null && typeof r.first_seen_at !== 'string')) return full();
  // The group key of each row read, by its id (the id list drives the join, as in groupFilter).
  const keyRows = (await db
    .prepare(`SELECT ${gk()} AS gk FROM (SELECT value AS pid FROM json_each(?)) pick CROSS JOIN ${LAYOUT.from} p WHERE p.id = pick.pid`)
    .bind(JSON.stringify(read.map(r => Number(r.id)))).all()).results || [];
  const f = groupFilter([...new Set(keyRows.map(r => r.gk))]);
  const rows = (await db
    .prepare(cardSql(`${where} AND ${f.where}`, order, 'LIMIT ?', f.from))
    .bind(...f.fromBinds, ...v.binds, ...f.whereBinds, limit).all()).results || [];
  const proved = rows.length >= limit ? newerFirst(rows[limit - 1], read[read.length - 1]) <= 0 : read.length < near;
  return proved ? rows : full();
}

// opts.full: the old queries that read every row (tests compare the two). opts.view: what the visitor may see (L107).
// "Below RRP" (the list once called "Today's price drops"): in stock, priced at least 5% under the feed's RRP,
// and checked in the last CHECK_AFTER_DAYS days. Not asked for on the older layout, which has no RRP.
export async function homeData(db, categorySlugs, opts = {}) {
  const v = vis(opts.view);
  const fresh = opts.view && opts.view.checkFrom ? { sql: ' AND likelihood(+p.last_seen_at >= ?, 1.0)', binds: [opts.view.checkFrom] } : { sql: '', binds: [] };
  if (!opts.full && await fastMode(db)) {
    try { return await homeFast(db, categorySlugs, opts, v, fresh); }
    catch (err) { return noIndexRetry(db, err, () => homeData(db, categorySlugs, opts)); }
  }
  // The three numbers that read every active row of the view (counts per category, retailers, the date) are kept for a
  // while (memo), like the census of fast mode; "Below RRP" and the newest cards are read as before.
  const countsRead = async () => {
    const [counts, retailers, updated] = await db.batch([
      db.prepare(`SELECT category_slug AS slug, COUNT(*) AS n FROM ${LAYOUT.from} p WHERE p.is_active = 1${andVis(v)} GROUP BY category_slug`).bind(...v.binds),
      db.prepare(`SELECT retailer AS name, COUNT(*) AS n FROM ${LAYOUT.from} p WHERE p.is_active = 1${andVis(v)} GROUP BY retailer ORDER BY n DESC, retailer`).bind(...v.binds),
      db.prepare(`SELECT MAX(last_seen_at) AS t FROM ${LAYOUT.from} p WHERE p.is_active = 1${andVis(v)}`).bind(...v.binds)
    ]);
    return { counts: counts.results || [], retailers: retailers.results || [], updated: updated.results?.[0]?.t || '' };
  };
  const dealsRead = hasRrp()
    ? db.prepare(cardSql(`p.is_active = 1 AND p.in_stock = 1 AND p.was_price > p.price
      AND (p.was_price - p.price) / p.was_price BETWEEN 0.05 AND 0.9${andVis(v)}${fresh.sql}`, '(p.was_price - p.price) / p.was_price DESC, p.id ASC', 'LIMIT 11')).bind(...v.binds, ...fresh.binds).all()
    : null;
  const [kept, deals] = await Promise.all([opts.full ? countsRead() : memo('home', { view: viewArgs(opts.view) }, COUNT_SECONDS, countsRead), dealsRead]);
  const newest = { results: await newestCards(db, 11, opts) };
  const byCat = Object.fromEntries(kept.counts.map(r => [r.slug, Number(r.n)]));
  const totalProducts = Object.values(byCat).reduce((a, b) => a + b, 0);
  Object.assign(byCat, opts.full ? await collectionCounts(db, opts.view) : await collectionCountsKept(db, opts.view));
  const categoryCounts = Object.fromEntries(categorySlugs.map(s => [s, byCat[s] || 0]));
  return {
    categoryCounts,
    totalProducts,
    deals: fixAll(deals ? deals.results : []),
    newest: fixAll(newest.results),
    retailers: kept.retailers,
    lastUpdated: kept.updated
  };
}

// homeData() in fast mode (lessons L159): the counts, the retailers and the date from the census (one read of the covering
// index per hour and data centre, for every view), "Below RRP" walking idx_products_deals (the saving's own order) and the
// newest cards walking idx_products_active_seen, each until its 11 cards. The same answer as homeData() reading every row.
async function homeFast(db, categorySlugs, opts, v, fresh) {
  const view = opts.view || null;
  const all = await census(db, view && view.cutoff);
  const rows = censusFor(all, view);
  const few = fewOnly(view, all);
  const byCat = {};
  const byRetailer = new Map();
  let lastUpdated = '';
  for (const x of rows) {
    byCat[x.c] = (byCat[x.c] || 0) + x.count;
    byRetailer.set(x.r, (byRetailer.get(x.r) || 0) + x.count);
    if (typeof x.t === 'string' && x.t > lastUpdated) lastUpdated = x.t;
  }
  const retailers = [...byRetailer].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || binary(a.name, b.name));
  const card = (where, binds, order, hint) => (LAYOUT.group || LAYOUT.legacy
    ? cardStatement(db, true, where, binds, order, 'LIMIT 11', [], hint)
    : db.prepare(`SELECT ${CARD_COLUMNS} FROM products p${hint} WHERE ${where} ORDER BY ${order} LIMIT 11`).bind(...binds));
  // The newest: the new layout's (is_active, first_seen_at) index; on the older layout the L51 index (is_active, created_at),
  // created_at being its first_seen_at (lessons L193).
  const newestIndex = LAYOUT.legacy ? ' INDEXED BY idx_products_active_created' : ' INDEXED BY idx_products_active_seen';
  const list = [few
    ? card(`p.is_active = 1${few} AND p.in_stock = 1${andVis(v)}`, v.binds, 'p.first_seen_at DESC, p.id DESC', FEW_INDEX)
    : card(`p.is_active = 1 AND p.in_stock = 1${andVis(v)}`, v.binds, 'p.first_seen_at DESC, p.id DESC', newestIndex)];
  if (hasRrp()) {
    list.push(card(`p.is_active = 1${few} AND p.in_stock = 1 AND p.was_price > p.price
      AND (p.was_price - p.price) / p.was_price BETWEEN 0.05 AND 0.9${andVis(v)}${fresh.sql}`, [...v.binds, ...fresh.binds],
    '(p.was_price - p.price) / p.was_price DESC, p.id ASC', few ? FEW_INDEX : ' INDEXED BY idx_products_deals'));
  }
  const [newest, deals] = await db.batch(list);
  const totalProducts = Object.values(byCat).reduce((a, b) => a + b, 0);
  Object.assign(byCat, await collectionCountsKept(db, view));
  return {
    categoryCounts: Object.fromEntries(categorySlugs.map(s => [s, byCat[s] || 0])),
    totalProducts,
    deals: fixAll(deals ? deals.results : []),
    newest: fixAll(newest.results),
    retailers,
    lastUpdated
  };
}

// view: the UK view (the Hub and the group page show these numbers to everyone).
// One query for the whole site (lessons L106, L130): every active row is counted per retailer, with how many of them are
// fresh (price checked in the last HIDE_AFTER_DAYS days). The UK numbers (products, retailers, retailer_names) are the
// fresh rows of the retailers the UK view shows, exactly as before; all_products and delivery add every fresh row of every
// retailer, with the countries the retailer delivers to (site.deliversTo), so the group page can show each country.
// The rows read are the same as before: the old query walked every active row too and filtered them afterwards.
export async function stats(db, view = null, site = null) {
  const cutoff = view && view.cutoff ? view.cutoff : '';
  let rows;
  if (await fastMode(db)) {
    // Fast mode (L159): the same numbers from the census, in the same order (retailer COLLATE NOCASE).
    let all;
    try { all = await census(db, cutoff); } catch (err) { return noIndexRetry(db, err, () => stats(db, view, site)); }
    const by = new Map();
    for (const x of all) by.set(x.r, (by.get(x.r) || 0) + (cutoff ? x.fresh : x.n));
    const nocase = s => s.replace(/[A-Z]/g, ch => ch.toLowerCase());
    rows = [...by].map(([name, fresh]) => ({ name: String(name ?? ''), fresh })).filter(x => x.fresh > 0)
      .sort((a, b) => binary(nocase(a.name), nocase(b.name)));
  } else {
    // Without fast mode: one read of every active row, kept for a while (memo) like the census.
    rows = await memo('stats', { cutoff }, CENSUS_SECONDS, async () => {
      const fresh = cutoff ? 'SUM(CASE WHEN p.last_seen_at >= ? THEN 1 ELSE 0 END)' : 'COUNT(*)';
      const r = await db.prepare(
        `SELECT retailer, ${fresh} AS fresh FROM ${LAYOUT.from} p WHERE p.is_active = 1 GROUP BY retailer ORDER BY retailer COLLATE NOCASE`
      ).bind(...(cutoff ? [cutoff] : [])).all();
      return (r.results || []).map(x => ({ name: String(x.retailer ?? ''), fresh: Number(x.fresh || 0) })).filter(x => x.fresh > 0);
    });
  }
  const inUk = name => !view || ((!view.hidden || !view.hidden.includes(name)) && (!view.only || view.only.includes(name)));
  const uk = rows.filter(x => inUk(x.name));
  return {
    products: uk.reduce((t, x) => t + x.fresh, 0),
    retailers: uk.length,
    retailer_names: uk.map(x => x.name),
    all_products: rows.reduce((t, x) => t + x.fresh, 0),
    // The countries whose visitors see the retailer (a feed in another language only where it is spoken, lessons L165).
    delivery: rows.map(x => ({ retailer: x.name, products: x.fresh, countries: shownCountries(site, x.name) }))
  };
}

export async function categoryCounts(db, view = null) {
  if (await fastMode(db)) {
    let all;
    try { all = await census(db, view && view.cutoff); } catch (err) { return noIndexRetry(db, err, () => categoryCounts(db, view)); }
    const out = {};
    for (const x of censusFor(all, view)) if (x.c) out[x.c] = (out[x.c] || 0) + x.count;
    return Object.assign(out, await collectionCountsKept(db, view));
  }
  // Without fast mode: every active row of the view, kept for a while (memo) like the census.
  const out = await memo('catcounts', { view: viewArgs(view) }, CENSUS_SECONDS, async () => {
    const v = vis(view);
    const r = await db.prepare(`SELECT category_slug AS slug, COUNT(*) AS n FROM ${LAYOUT.from} p WHERE p.is_active = 1${andVis(v)} GROUP BY category_slug`).bind(...v.binds).all();
    return Object.fromEntries((r.results || []).filter(x => x.slug).map(x => [x.slug, Number(x.n)]));
  });
  return Object.assign({ ...out }, await collectionCountsKept(db, view));
}

// The sitemaps list the products of the UK view only (lessons L107): never a product the page would hide.
// Product sitemap n holds the products with ids (n-1)*size+1 .. n*size, so it reads at most `size` rows whatever share of
// them is hidden (with LIMIT/OFFSET over the shown rows, the first sitemap of Construction Gear World walked 54,000 rows
// for 10,000, and sitemap n always walked every row before it). The index lists every id range up to the highest id,
// which is one row to read (the table's own key), not a count of every active product.
export async function sitemapMaxId(db) {
  const r = await db.prepare('SELECT MAX(id) AS m FROM products').first();
  return Number(r?.m || 0);
}

// opts.allowlist (the index allowlist is in force, src/lib/seo-index.js): only the products of the id range that are on it.
// The rows are found through seo_index (its primary key, the ids of the range) and then each product by its own key, so
// the sitemap reads the listed rows of the range, never more than without the allowlist.
// L313 (14 Dec 2026): "+p.is_active" keeps it so. With "p.is_active = 1" SQLite walked idx_products_deals (is_active=?)
// over every active product instead: AGW, one sitemap page, 728,366 rows read -> 2 (EXPLAIN on the live database); the
// product sitemaps of AGW, TGW and SGW read about 0.24 billion rows a day before this.
export async function sitemapChunk(db, n, size, view = null, opts = {}) {
  const v = vis(view);
  const lo = (n - 1) * size + 1;
  const hi = n * size;
  const only = opts && opts.allowlist ? ' AND p.id IN (SELECT s.product_id FROM seo_index s WHERE s.product_id BETWEEN ? AND ?)' : '';
  const r = await db
    .prepare(`SELECT id, product_name, product_slug, updated_at FROM ${LAYOUT.from} p WHERE p.id BETWEEN ? AND ?${only} AND +p.is_active = 1${andVis(v)} ORDER BY p.id LIMIT ?`)
    .bind(lo, hi, ...(only ? [lo, hi] : []), ...v.binds, size)
    .all();
  return fixAll(r.results);
}

// ---- The index allowlist (src/lib/seo-index.js) ----
// Is the allowlist in force on this database (the table seo_index is there and has a row), and is this product on it?
// One small statement: two looks at the primary key of seo_index. A database without the table: not in force (as before).
export async function seoIndexOf(db, id) {
  try {
    const r = await db
      .prepare('SELECT EXISTS(SELECT 1 FROM seo_index) AS ready, EXISTS(SELECT 1 FROM seo_index WHERE product_id = ?) AS listed')
      .bind(id)
      .first();
    return { ready: Number(r && r.ready) === 1, listed: Number(r && r.listed) === 1 };
  } catch (err) {
    if (noSeoTable(err)) return { ready: false, listed: false };
    throw err;
  }
}
// Only whether it is in force (deep category pages): one row of seo_index at most.
export async function seoIndexReady(db) {
  try {
    const r = await db.prepare('SELECT EXISTS(SELECT 1 FROM seo_index) AS ready').first();
    return Number(r && r.ready) === 1;
  } catch (err) {
    if (noSeoTable(err)) return false;
    throw err;
  }
}
// The allowlist for the sitemaps: null when it is not in force (no table, or an empty one), otherwise the highest id on it
// (the sitemap index lists the id ranges up to it; 0 when the list holds only the tool's mark of "no product here", id 0).
// Two looks at the primary key of seo_index.
export async function seoIndexMax(db) {
  try {
    const r = await db.prepare('SELECT EXISTS(SELECT 1 FROM seo_index) AS ready, (SELECT MAX(product_id) FROM seo_index) AS m').first();
    return Number(r && r.ready) === 1 ? Math.max(0, Number((r && r.m) || 0)) : null;
  } catch (err) {
    if (noSeoTable(err)) return null;
    throw err;
  }
}

// A product row that is still in the database but no longer active (it left the feed, or a clean-up hid it): its id and
// category, so its old address answers 301 to the category page instead of 404 (an address Google knew keeps leading
// somewhere useful). One row by its key. An id that is not in the table at all: null (404 as before).
export async function goneProduct(db, id) {
  const r = await db.prepare(`SELECT p.id, p.category_slug FROM ${LAYOUT.from} p WHERE p.id = ? AND p.is_active = 0 LIMIT 1`).bind(id).first();
  return r || null;
}

// A Linkwise promo (lessons L290): one tracking link of the retailer's own active products for its programme, so /go/ can
// make the deep link with our Linkwise code from the feed (never written in the code, lessons L226). '' when none.
export async function linkwiseProductLink(db, retailer, programme) {
  const id = Number(programme);
  if (!(id > 0) || !retailer) return '';
  return productLinkLike(db, retailer, `https://go.linkwi.se/z/${id}-%`);
}

// An Adtraction promo (lessons L335): one tracking link of the retailer's own active products on its own tracking host,
// so /go/ can make the deep link with our channel from the feed (never written in the code). '' when none.
export async function adtractionProductLink(db, retailer, host) {
  const h = String(host || '').toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) || !retailer) return '';
  return productLinkLike(db, retailer, `https://${h}/t/t?%`);
}

// One Rakuten tracking link of a retailer's own products (lessons L383), for the deep link of its code.
export async function rakutenProductLink(db, retailer) {
  return retailer ? productLinkLike(db, retailer, 'https://click.linksynergy.com/%') : '';
}

// One active product link of a retailer that starts as `pattern` says, read through the retailer index (lessons L335).
// The older sites' table has is_active and retailer in two separate indexes, and SQLite took the is_active one: every
// /go/ of a Linkwise code read all the active rows (MGW, Notino GR: 158,924 rows, 1.7 s, 18 Dec 2026). There `+is_active`
// keeps that index out and the retailer index answers in one row; the new sites' index is (is_active, retailer) itself.
async function productLinkLike(db, retailer, pattern) {
  const active = LAYOUT.legacy ? '+is_active = 1' : 'is_active = 1';
  const row = await db
    .prepare(`SELECT affiliate_url FROM products WHERE ${active} AND retailer = ? AND affiliate_url LIKE ? LIMIT 1`)
    .bind(String(retailer), pattern)
    .first();
  return row ? String(row.affiliate_url || '') : '';
}

export async function logClick(db, row) {
  if (LAYOUT.legacy) {
    // The older sites' click table (same columns their dashboards and the Hub reports read).
    await db
      .prepare(`INSERT INTO affiliate_clicks (product_id, awin_product_id, retailer, brand, site_category, product_name,
        page_path, language, display_currency, country_code, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'retailer_click')`)
      .bind(row.product_id, row.awin_product_id || '', row.retailer || '', row.brand || '', row.site_category || '',
        row.product_name || '', row.page_path || '', row.language || '', row.display_currency || 'GBP', row.country_code || '')
      .run();
    return;
  }
  await db
    .prepare(`INSERT INTO affiliate_clicks (product_id, awin_advertiser_id, retailer, category_slug, page_path, country_code, click_ref)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(row.product_id, row.awin_advertiser_id, row.retailer, row.category_slug, row.page_path, row.country_code, row.click_ref)
    .run();
}

// A Yadore click (lessons L235) in ONE statement that also checks the clicks of the day: it is written only while the
// site has fewer than `site` and the store fewer than `store` clicks since `day` (UTC). D1 runs one write at a time, so
// clicks at the same moment can never pass the caps together (independent review, 25 Nov 2026). Returns the rows written
// (0 = a cap was reached). clicked_at is the engine's clock (the real time on the live site; the fixed day in the tests),
// in the same text form as datetime('now'). gap: no other Yadore click of the site in the last `gap` seconds (no bursts:
// clicks at the same moment, from one person or many, go one at a time; round 3 of the review).
// source: 'yadore_click' or 'kelkoo_click' (L276), the click table's source in the old layout.
export async function logYadoreClick(db, row, { day, site, store, prefix, at, gap = 0, source = 'yadore_click' }) {
  const text = t => new Date(t).toISOString().replace('T', ' ').slice(0, 19);
  const when = text(at);
  const caps = 'WHERE (SELECT COUNT(*) FROM affiliate_clicks WHERE clicked_at >= ? AND retailer LIKE ?) < ? AND (SELECT COUNT(*) FROM affiliate_clicks WHERE clicked_at >= ? AND retailer = ?) < ? AND (SELECT COUNT(*) FROM affiliate_clicks WHERE clicked_at > ? AND retailer LIKE ?) < 1';
  const capArgs = [day, `${prefix}%`, site, day, row.retailer, store, gap > 0 ? text(at - gap * 1000) : '9999-12-31 23:59:59', `${prefix}%`];
  let r;
  if (LAYOUT.legacy) {
    r = await db
      .prepare(`INSERT INTO affiliate_clicks (product_id, awin_product_id, retailer, brand, site_category, product_name,
        page_path, language, display_currency, country_code, source, clicked_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? ${caps}`)
      .bind(row.product_id, row.awin_product_id || '', row.retailer || '', row.brand || '', row.site_category || '',
        row.product_name || '', row.page_path || '', row.language || '', row.display_currency || 'GBP', row.country_code || '',
        source === 'kelkoo_click' ? 'kelkoo_click' : 'yadore_click', when, ...capArgs)
      .run();
  } else {
    r = await db
      .prepare(`INSERT INTO affiliate_clicks (product_id, awin_advertiser_id, retailer, category_slug, page_path, country_code, click_ref, clicked_at)
        SELECT ?, ?, ?, ?, ?, ?, ?, ? ${caps}`)
      .bind(row.product_id, row.awin_advertiser_id, row.retailer, row.category_slug, row.page_path, row.country_code, row.click_ref, when, ...capArgs)
      .run();
  }
  return Number((r && r.meta && r.meta.changes) || 0);
}

export async function addNewsletter(db, { email, consentText, sourcePath }) {
  const r = await db
    .prepare('INSERT INTO newsletter (email, consent_text, source_path) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING')
    .bind(email, consentText, sourcePath)
    .run();
  return r.meta?.changes || 0;
}
