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
  return `https://${domain}/__gw-memo/${name}/${await hashOf(JSON.stringify(args))}?v=${MEMO_VERSION}`;
}

// A stored copy: { at: <ms when read from D1>, lease: <ms until which a request is reading it again>, value }.
const usable = x => (x && typeof x === 'object' && Number.isFinite(x.at) && Object.prototype.hasOwnProperty.call(x, 'value') ? x : null);

// cache: a Cache (caches.default in the Worker; tests pass their own). domain: the site's domain.
// opts.now: the clock (tests); Date.now otherwise.
export function edgeMemo(domain, cache, opts = {}) {
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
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
    let value;
    try {
      value = await compute();
    } catch (err) {
      if (old && isDbBusy(err) && t - old.at < keepFor * 1000) return old.value;
      throw err;
    }
    if (key) await keep(key, { at: now(), lease: 0, value }, keepFor);
    return value;
  };
}
