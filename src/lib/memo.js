// Numbers that change only when an import runs, kept for a while in this data centre's cache (lessons L159): the counts of
// a list, the filters of a category, the census of the site (src/db.js memo()). The key is the site's own address under a
// path no page has (/__gw-memo/), with a hash of the question; the answer is JSON with the moment it was read. A failure of
// the cache never fails the page: the numbers are then read from D1, as before.
//
// 10 Dec 2026 (chat 4, D1 query insights of 12 hours): with 15 minutes per data centre the heaviest of these questions still
// ran about 95 times on Women's Gear World (the collection and list counts, ~1.47 million rows each; the census 98 times)
// and the TGW census 4 times in 3 minutes, and D1 answered "overloaded ... 10 second window" now and then on WGW, HGW, TGW
// and SGW. Now:
//   - every one of them is fresh for an hour (src/db.js STATS_SECONDS), in the cache that all copies of the Worker in a
//     data centre share (caches.default; the sites have no KV namespace, and a new one would need a new ID);
//   - stale-while-revalidate: for SWR_SECONDS after the hour, ONE request reads D1 again (it takes a lease of
//     LEASE_SECONDS on the copy) and every other request meanwhile gets the copy at once, so an expiry never sends every
//     visitor of that moment to D1 together;
//   - stale-if-busy: while D1 is busy (overloaded, an import), a copy up to KEEP_SECONDS old is used instead of failing;
//     any other error still reaches the caller (src/db.js noIndexRetry() needs it).
//
// 14 Dec 2026 (owner «ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES», lessons L315): one copy per data centre still meant ~170
// readings of the census a day per site (D1 query insights 7-12 Dec: the census, the counts and the filters of the categories
// ~1.7 billion rows a day of the ~3.5). Behind the cache of the data centre there is now the site's own small table
// gw_memo in its D1 (sites/<site>/migrations/*_gw_memo.sql, made by tools/memo-table.ps1): a data centre without a fresh
// copy reads ONE row there (the copy another data centre made), and only when that row is old does ONE request in the
// whole world read the products again (a lease in the row, LEASE_SECONDS). Only the questions that read many rows share
// (SHARED_NAMES, never a search: its count is small since L313 and its words would fill the table). Without the table
// (before the tool ran, or a failure of D1 there) everything works as before: per data centre.
import { isDbBusy, STALE_SECONDS } from './http.js';

export const MEMO_VERSION = 'l159-2';
export const SWR_SECONDS = 10 * 60;
export const LEASE_SECONDS = 30;
export const KEEP_SECONDS = STALE_SECONDS;

async function hashOf(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Only in the Worker itself (Cloudflare's runtime) and with its page cache on: never in the Node tests or the local checks
// (EDGE_CACHE=off), so they always read the database they just changed.
export function memoAllowed(env) {
  if (env && env.EDGE_CACHE === 'off') return false;
  if (typeof caches === 'undefined' || !caches || !caches.default) return false;
  return typeof navigator !== 'undefined' && navigator && navigator.userAgent === 'Cloudflare-Workers';
}

// The address a question is kept under: the site's own domain (one site never reads another's numbers), the question's
// name and a hash of everything its answer depends on (args), and the version of the stored shape.
export async function memoKeyUrl(domain, name, args) {
  return `https://${domain}/${await memoPath(name, args)}`;
}
// The same key without the domain: the key of the row in the site's own gw_memo (one database per site).
export async function memoPath(name, args) {
  return `__gw-memo/${name}/${await hashOf(JSON.stringify(args))}?v=${MEMO_VERSION}`;
}

// ---- The shared copy in the site's own D1 (L315) ----
export const MEMO_TABLE = 'gw_memo';
export const SHARED_NAMES = Object.freeze(['census', 'catcounts', 'stats', 'collections', 'home', 'subcats', 'facets', 'count']);
export const SHARED_MAX_CHARS = 900000; // a bigger answer stays per data centre (D1 keeps rows up to 2 MB)
export const SHARED_KEEP_DAYS = 2; // rows older than this are deleted now and then (CLEAN_EVERY of the writes)
export const CLEAN_EVERY = 500;
// A question that shares: one of SHARED_NAMES, without search words (a search's count reads only its matches, L313).
export function sharedQuestion(name, args) {
  if (!SHARED_NAMES.includes(name)) return false;
  let text = '';
  try { text = JSON.stringify(args) || ''; } catch { return false; }
  return !/products_fts|"search"\s*:\s*"[^"]/.test(text);
}
const NO_TABLE = new Set(); // per copy of the Worker: the databases (sites) without the table, so no error on every page
const noTable = err => /no such table:\s*gw_memo/i.test(String((err && err.message) || err || ''));
async function readShared(db, key) {
  const r = await db.prepare('SELECT value, at, lease FROM gw_memo WHERE key = ?').bind(key).first();
  if (!r || !Number.isFinite(Number(r.at))) return null;
  let value;
  try { value = JSON.parse(r.value); } catch { return null; }
  return { at: Number(r.at), lease: Number(r.lease) || 0, value };
}
// The lease of the row: one request in the world reads the products again; the others keep the row's copy.
async function leaseShared(db, key, t) {
  const r = await db.prepare('UPDATE gw_memo SET lease = ? WHERE key = ? AND lease <= ?').bind(t + LEASE_SECONDS * 1000, key, t).run();
  return Number((r && r.meta && r.meta.changes) || 0) > 0;
}
async function writeShared(db, key, at, value, t) {
  const text = JSON.stringify(value);
  if (typeof text !== 'string' || text.length > SHARED_MAX_CHARS) return false;
  await db.prepare('INSERT INTO gw_memo (key, value, at, lease) VALUES (?, ?, ?, 0) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at, lease = 0')
    .bind(key, text, at).run();
  if (Math.floor(Math.random() * CLEAN_EVERY) === 0) await db.prepare('DELETE FROM gw_memo WHERE at < ?').bind(t - SHARED_KEEP_DAYS * 86400 * 1000).run();
  return true;
}

// A stored copy: { at: <ms when read from D1>, lease: <ms until which a request is reading it again>, value }.
const usable = x => (x && typeof x === 'object' && Number.isFinite(x.at) && Object.prototype.hasOwnProperty.call(x, 'value') ? x : null);

// cache: a Cache (caches.default in the Worker; tests pass their own). domain: the site's domain.
// opts.now: the clock (tests); Date.now otherwise. opts.db: the site's D1 (the shared copy, L315); without it, per data
// centre only, as before.
export function edgeMemo(domain, cache, opts = {}) {
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const db = opts.db && typeof opts.db.prepare === 'function' ? opts.db : null;
  async function keep(key, entry, seconds) {
    try {
      await cache.put(key, new Response(JSON.stringify(entry), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.max(1, Math.round(seconds))}` }
      }));
    } catch { /* not kept this time */ }
  }
  return async (name, args, seconds, compute) => {
    const fresh = Math.max(1, Math.round(Number(seconds) || 1));
    const keepFor = fresh + KEEP_SECONDS;
    let key = null;
    let old = null;
    try {
      key = new Request(await memoKeyUrl(domain, name, args), { method: 'GET' });
      const hit = await cache.match(key);
      if (hit) old = usable(await hit.json());
    } catch { old = null; /* read it from D1 below */ }
    const t = now();
    if (old) {
      const age = t - old.at;
      if (age < fresh * 1000) return old.value;
      if (age < (fresh + SWR_SECONDS) * 1000) {
        // Another request of this data centre is reading it again: this one gets the copy at once.
        if (Number(old.lease) > t) return old.value;
        await keep(key, { at: old.at, lease: t + LEASE_SECONDS * 1000, value: old.value }, keepFor - age / 1000);
      }
    }
    // The shared copy (L315): one row of gw_memo. A failure there never fails the page: per data centre, as before.
    const share = Boolean(db) && !NO_TABLE.has(domain) && sharedQuestion(name, args);
    let skey = null;
    let row = null;
    if (share) {
      try {
        skey = await memoPath(name, args);
        row = await readShared(db, skey);
        if (row) {
          const rage = t - row.at;
          const copy = { at: row.at, lease: 0, value: row.value };
          if (rage < fresh * 1000) {
            if (key) await keep(key, copy, keepFor - rage / 1000);
            return row.value;
          }
          // Old: ONE request in the world takes the lease and reads the products; the others keep the row's copy.
          if (!(await leaseShared(db, skey, t)) && rage < (fresh + SWR_SECONDS) * 1000) return row.value;
        }
      } catch (err) {
        if (noTable(err)) NO_TABLE.add(domain);
        skey = null;
      }
    }
    let value;
    try {
      value = await compute();
    } catch (err) {
      if (old && isDbBusy(err) && t - old.at < keepFor * 1000) return old.value;
      if (row && isDbBusy(err) && t - row.at < keepFor * 1000) return row.value;
      throw err;
    }
    const at = now();
    if (key) await keep(key, { at, lease: 0, value }, keepFor);
    if (skey) {
      try { await writeShared(db, skey, at, value, t); } catch (err) { if (noTable(err)) NO_TABLE.add(domain); }
    }
    return value;
  };
}
