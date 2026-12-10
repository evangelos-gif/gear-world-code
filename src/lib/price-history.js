// Price history on the product page (owner, 10 Dec 2026, «1-2-3» point 3): a small line of the prices we recorded for
// this product on this site, so a visitor can see how its price moved. The data are the daily price log of the 13
// sites (lessons L100): the D1 database gear-world-prices, which only the private Worker gear-world-prices reads and
// writes. A site never binds that database (D1 has no read-only binding, and the older sites' tools put the site's own
// database id in every REPLACE_WITH_DATABASE_ID of their template): it asks the price Worker through the service binding
// PRICES (no id, no secret, no public address), which answers GET /history with ONE indexed SELECT.
// No binding (or PRICE_HISTORY = "off"): the product page is exactly as before, and nothing more is read.
//
// What a day on the line means: the price log writes a row only when something changes (L100), and a day's run for a
// site writes every change only when it ends "ok". A "capped" run (daily write limit) or an "error" run may have missed a
// change, so such a day is left out (a gap), never guessed. A day counts only when the run of that site ended "ok", the
// product was listed and in stock that day, and the log had already seen it.
//
// Words (lessons L101, L103, L107, L109): only what the line is. Never "was", "price drop", "save", "% off", "lowest",
// "below", "deal", a crossed-out price, or any word that says a price is good or cheap.
import { noAlerts } from './retailer-terms.js';

export const HISTORY_DAYS = 60;          // the line covers at most the last 60 days
export const HISTORY_MIN_DAYS = 7;       // shown only with at least 7 recorded days
export const HISTORY_FRESH_DAYS = 3;     // and only when the newest of them is at most 3 days old
export const HISTORY_TIMEOUT_MS = 500;   // the page never waits longer for it (the block is left out instead)
export const HISTORY_MEMO_SECONDS = 3600; // one answer per product, day and data centre is kept for an hour
export const HISTORY_PATH = '/history';
export const HISTORY_ORIGIN = 'https://gear-world-prices.internal';
export const HISTORY_KEY_MAX = 400;

const DAY_MS = 86400000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// A real calendar day written as YYYY-MM-DD (2026-02-30 is not one).
export function validDay(value) {
  const s = String(value ?? '');
  if (!DAY_RE.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function isoDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// The days of the line, oldest first: `n` UTC days that end on `end` (YYYY-MM-DD).
export function historyDays(end, n = HISTORY_DAYS) {
  if (!validDay(end)) throw new Error('not a day');
  const last = Date.parse(`${end}T00:00:00Z`);
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(isoDay(last - i * DAY_MS));
  return out;
}

// The key of a product in the price log (sites/prices/price-log.js siteSql): the stable key on the newer sites; on the
// older sites the shop as the database stores it (not the shown name of database.retailerNames) and its own product code,
// or "awin-<Awin product id>" without one. The same SQL as the price log, on the products table of the older layout.
export function legacyPriceKeySql(table = '') {
  const t = table ? `${table}.` : '';
  return `${t}retailer || ':' || COALESCE(NULLIF(TRIM(${t}merchant_product_id), ''), 'awin-' || ${t}awin_product_id)`;
}

export function priceKeyOf(product, legacy) {
  if (!product) return '';
  const k = legacy ? product.price_key : product.stable_key;
  const s = k === null || k === undefined ? '' : String(k);
  return s && s.length <= HISTORY_KEY_MAX && !/[\u0000-\u001f]/.test(s) ? s : '';
}

// ONE statement, three parts, each read through a primary key (EXPLAIN QUERY PLAN on gear-world-prices, 10 Dec 2026:
// "SEARCH price_runs USING PRIMARY KEY (day=? AND site=?)" and twice "SEARCH price_log USING PRIMARY KEY (site=? AND
// pkey=? AND day...)", about 100 rows read):
//   1. how the run of this site ended on each day of the line (the days are written into the SQL, so each is one lookup
//      of the key (day, site), never a walk through every site's runs);
//   2. the log rows of this product inside the line;
//   3. its last log row before the line (its state on the first day).
// ?1 site, ?2 product key, ?3 the first day. The days come from historyDays() and are checked again here.
export function historySql(days) {
  if (!Array.isArray(days) || !days.length || days.length > HISTORY_DAYS || !days.every(validDay)) throw new Error('bad days');
  const list = days.map(d => `'${d}'`).join(', ');
  return `SELECT 'run' AS k, day, NULL AS price, NULL AS in_stock, NULL AS listed, status FROM price_runs WHERE day IN (${list}) AND site = ?1
UNION ALL SELECT 'log', day, price, in_stock, listed, NULL FROM price_log WHERE site = ?1 AND pkey = ?2 AND day >= ?3
UNION ALL SELECT * FROM (SELECT 'log', day, price, in_stock, listed, NULL FROM price_log WHERE site = ?1 AND pkey = ?2 AND day < ?3 ORDER BY day DESC LIMIT 1)`;
}

// The rows of historySql() as the price Worker sends them: { runs: [[day, status]], log: [[day, price, in_stock, listed]] }.
export function splitRows(rows) {
  const runs = [];
  const log = [];
  for (const r of rows || []) {
    if (!r || !validDay(r.day)) continue;
    if (r.k === 'run') runs.push([r.day, String(r.status ?? '')]);
    else if (r.k === 'log') log.push([r.day, Number(r.price), Number(r.in_stock) ? 1 : 0, Number(r.listed) ? 1 : 0]);
  }
  log.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { runs, log };
}

// One point per day of the line: { day, price } on a recorded day, null on a gap. recorded: how many points.
export function buildSeries(days, runs, log) {
  const status = new Map((Array.isArray(runs) ? runs : []).filter(r => Array.isArray(r)).map(r => [String(r[0]), String(r[1])]));
  const rows = (Array.isArray(log) ? log : []).filter(r => Array.isArray(r) && validDay(r[0]))
    .slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const points = [];
  let j = 0;
  let state = null;
  for (const day of days) {
    while (j < rows.length && rows[j][0] <= day) state = rows[j++];
    const price = state ? Math.round(Number(state[1]) * 100) / 100 : NaN;
    const ok = status.get(day) === 'ok' && state && Number(state[3]) === 1 && Number(state[2]) === 1 && Number.isFinite(price) && price > 0;
    points.push(ok ? { day, price } : null);
  }
  const shown = points.filter(Boolean);
  return {
    points,
    recorded: shown.length,
    first: shown.length ? shown[0].day : '',
    last: shown.length ? shown[shown.length - 1].day : ''
  };
}

// Is the block allowed for this product on this page? Only a product in stock (price checked in the last 14 days, so no
// "Check price and stock at the retailer"), in the currency of the page (the site currency), never a bol.com product
// (lessons L204: no price history of any kind), and with a key in the price log.
export function historyAllowed(site, product, legacy) {
  if (!site || !product) return false;
  if (Number(product.in_stock) !== 1 || product.checkRetailer) return false;
  const pageCurrency = String(site.currency || 'GBP').toUpperCase();
  if (String(product.currency || site.currency || 'GBP').toUpperCase() !== pageCurrency) return false;
  if (noAlerts(product)) return false;
  return Boolean(priceKeyOf(product, legacy));
}

// The site's switch: on only with the service binding PRICES, and off again with the variable PRICE_HISTORY = "off".
export function historyOn(env) {
  if (!env || String(env.PRICE_HISTORY || '').toLowerCase() === 'off') return false;
  const b = env.PRICES;
  return Boolean(b && typeof b.fetch === 'function');
}

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('price history: too slow')), ms);
  promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
});

// Asks the price Worker for one product: { runs, log }, or throws (nothing kept then).
async function ask(binding, code, key, end, timeoutMs) {
  const url = new URL(HISTORY_PATH, HISTORY_ORIGIN);
  url.searchParams.set('site', code);
  url.searchParams.set('key', key);
  url.searchParams.set('end', end);
  const res = await withTimeout(Promise.resolve(binding.fetch(url.toString(), { method: 'GET', headers: { Accept: 'application/json' } })), timeoutMs);
  if (!res || res.status !== 200) throw new Error(`price history: ${res ? res.status : 'no answer'}`);
  const data = await withTimeout(res.json(), timeoutMs);
  if (!data || data.v !== 1 || !Array.isArray(data.runs) || !Array.isArray(data.log)) throw new Error('price history: not the expected answer');
  return { runs: data.runs, log: data.log };
}

// The series for the product page, or null (no block). Never throws: a slow or failing price Worker only leaves the block
// out. memo: the engine's edge memo (src/lib/memo.js), or null.
export async function priceHistoryFor(env, { site, product, legacy, at, memo = null, timeoutMs = HISTORY_TIMEOUT_MS }) {
  try {
    if (!historyOn(env) || !historyAllowed(site, product, legacy)) return null;
    const code = String(site.code || '').toLowerCase();
    const key = priceKeyOf(product, legacy);
    const end = isoDay(at);
    const get = () => ask(env.PRICES, code, key, end, timeoutMs);
    const data = memo ? await memo('price-history', { code, key, end }, HISTORY_MEMO_SECONDS, get) : await get();
    const series = buildSeries(historyDays(end), data.runs, data.log);
    if (series.recorded < HISTORY_MIN_DAYS) return null;
    if (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${series.last}T00:00:00Z`) > HISTORY_FRESH_DAYS * DAY_MS) return null;
    return series;
  } catch {
    return null;
  }
}

