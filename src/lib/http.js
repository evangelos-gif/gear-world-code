// Response helpers. Every response from the engine passes through secureHeaders() (lessons L05, L06).

// The same value is in sites/*/public/_headers (static files under /assets/).
export const HSTS = 'max-age=31536000; includeSubDomains';

const CSP = [
  "default-src 'self'",
  // Google Ads (lessons L93): these addresses are only reached after the visitor allows cookies in the banner.
  "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com",
  "style-src 'self'",
  "img-src 'self' data: https:",
  // The seasonal banner videos come from the Hub (one copy for all 11 sites, src/lib/seasons.js).
  "media-src 'self' https://gearworldhub.com",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com https://www.googletagmanager.com https://www.google.com https://google.com https://googleads.g.doubleclick.net https://www.googleadservices.com",
  'frame-src https://challenges.cloudflare.com https://td.doubleclick.net https://www.googletagmanager.com',
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  'report-uri /api/csp-report'
].join('; ');

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Microphone only for this site's own pages (voice search). Camera stays off until camera search exists.
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // HSTS (lessons L06 / T23): one day while the sites were new; one year with the subdomains since the security
  // fixes of 8/11/2026 (F08, lessons L106). No "preload" yet: that list is hard to leave, so it is a later decision.
  'Strict-Transport-Security': HSTS,
  'Content-Security-Policy': CSP
};

export function secureHeaders(headers) {
  const h = new Headers(headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!h.has(k)) h.set(k, v);
  return h;
}

export function htmlResponse(body, { status = 200, cache = 'page', headers = {}, method = 'GET' } = {}) {
  const h = secureHeaders(headers);
  h.set('Content-Type', 'text/html; charset=utf-8');
  h.set('Cache-Control', cacheControl(cache));
  return new Response(method === 'HEAD' ? null : body, { status, headers: h });
}

export function jsonResponse(data, { status = 200, cache = 'none', headers = {} } = {}) {
  const h = secureHeaders(headers);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', cacheControl(cache));
  return new Response(JSON.stringify(data), { status, headers: h });
}

export function textResponse(body, { status = 200, type = 'text/plain', cache = 'hour', method = 'GET' } = {}) {
  const h = secureHeaders({});
  h.set('Content-Type', `${type}; charset=utf-8`);
  h.set('Cache-Control', cacheControl(cache));
  return new Response(method === 'HEAD' ? null : body, { status, headers: h });
}

export function redirect(location, status = 301, extra = {}) {
  const h = secureHeaders(extra);
  h.set('Location', location);
  h.set('Cache-Control', status === 301 ? 'public, max-age=3600' : 'no-store');
  return new Response(null, { status, headers: h });
}

function cacheControl(kind) {
  switch (kind) {
    case 'page': return 'public, max-age=60, s-maxage=300';
    case 'hour': return 'public, max-age=3600';
    case 'short': return 'public, max-age=60';
    // A page that depends on who asks (the group page's "your country" box): never kept by a shared cache.
    case 'private': return 'private, max-age=60';
    default: return 'no-store';
  }
}

// Edge cache for anonymous GET pages: lowers D1 reads and speeds up pages. keyUrl: the address the copy is kept under
// (the page address plus the visitor's country group, lessons L107); the page address alone without one.
//
// A busy database (lessons L159): an import running on it ("D1_ERROR: Currently processing a long-running import", KGW
// 15 Nov 2026 12:39) or too much work at once ("D1 DB is overloaded", AGW 14 Nov 2026). Both pass in seconds or minutes.
// Next to each 5-minute copy a day-long copy is kept (?gw-stale=1 in its key); while the database is busy the page answers
// with that copy (no-store, X-GW-Stale: 1). Without one the error goes on to the engine, which answers 503 with
// Retry-After instead of 500 (isDbBusy).
// "too many SQL variables" (more than D1's 100 values in one statement) is a mistake of the code, never a busy database:
// it stays an error (lessons L193), so the checks see it.
export function isDbBusy(err) {
  const text = String((err && (err.message || err)) || '');
  if (/too many SQL variables/i.test(text)) return false;
  // "Currently processing an import job." is D1's newer wording of the import lock (seen 10-11 Dec 2026 on WGW, HGW, MGW,
  // KGW during the imports: 103 answers of 500 instead of the stale copy or 503, lessons L298).
  return /\bD1\b|D1_ERROR/.test(text) && /overloaded|long-running import|import job|too many|queued|timed? ?out|connection lost|reset|unavailable|try again/i.test(text);
}
export const STALE_SECONDS = 86400;
// The Cache-Control of a fresh answer, kept beside its copy in the cache and put back when the copy goes out (L106, L264).
const KEEP_HEADER = 'X-GW-Client-Cache-Control';
function restoreClientCache(hit) {
  const original = hit.headers.get(KEEP_HEADER);
  if (original === null) return hit;
  const h = new Headers(hit.headers);
  h.delete(KEEP_HEADER);
  if (original) h.set('Cache-Control', original); else h.delete('Cache-Control');
  return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: h });
}
export function staleKeyUrl(keyUrl) {
  const u = new URL(String(keyUrl));
  u.searchParams.set('gw-stale', '1');
  return u.toString();
}
export async function withEdgeCache(request, ctx, produce, env, keyUrl = request.url) {
  if (request.method !== 'GET' || typeof caches === 'undefined') return produce();
  if (env && env.EDGE_CACHE === 'off') return produce();
  const cache = caches.default;
  const key = new Request(keyUrl, { method: 'GET' });
  const hit = await cache.match(key);
  // Lessons L264: a kept copy goes out with the Cache-Control of a fresh answer. Cloudflare gives a copy from the cache the
  // zone's browser cache time (4 hours, seen on 2 Dec 2026: "max-age=14400") unless the copy carries its own: so the
  // fresh answer's header is kept beside it (KEEP_HEADER, as withPathCache does) and put back here.
  if (hit) return restoreClientCache(hit);
  const staleKey = new Request(staleKeyUrl(keyUrl), { method: 'GET' });
  // L370 (24 Dec 2026): the answer is made inside ctx.waitUntil, together with its two copies. An ask whose caller stopped
  // waiting (the Hub's search cut big sites off after 4.5 s, then 7 s; Cloudflare logged them as clientDisconnected) still
  // finishes, for up to 30 s, and its copy is there for the next ask instead of being lost with the cut-off request.
  const canWait = Boolean(ctx && typeof ctx.waitUntil === 'function');
  let keep = null;
  const work = (async () => {
    const made = await produce();
    if (made.status === 200 && canWait) {
      const kept = new Response(made.clone().body, made);
      kept.headers.set(KEEP_HEADER, made.headers.get('Cache-Control') || '');
      const copy = made.clone();
      const h = new Headers(copy.headers);
      h.set('Cache-Control', `public, max-age=${STALE_SECONDS}`);
      keep = Promise.all([cache.put(key, kept), cache.put(staleKey, new Response(copy.body, { status: 200, headers: h }))]);
    }
    return made;
  })();
  if (canWait) ctx.waitUntil(work.then(() => keep, () => null).catch(() => null));
  let response;
  try {
    response = await work;
  } catch (err) {
    if (!isDbBusy(err)) throw err;
    let old = null;
    try { old = await cache.match(staleKey); } catch { old = null; }
    if (!old) throw err;
    const h = new Headers(old.headers);
    h.set('Cache-Control', 'no-store');
    h.set('X-GW-Stale', '1');
    return new Response(old.body, { status: 200, headers: h });
  }
  return response;
}

// A longer edge cache for one public answer that changes slowly (L106: /api/stats, about 1 hour). The key is the path
// alone, so a query string (?x=1) never skips the cache and never fills it with copies. The visitor gets exactly the
// answer and the headers of a fresh one: the longer life is only on the copy kept in this data centre's cache.
export async function withPathCache(request, ctx, keyUrl, seconds, produce, env) {
  if (request.method !== 'GET' || (env && env.EDGE_CACHE === 'off')) return produce();
  let cache = null;
  try { cache = typeof caches !== 'undefined' && caches.default ? caches.default : null; } catch { cache = null; }
  if (!cache) return produce();
  const key = new Request(keyUrl, { method: 'GET' });
  try {
    const hit = await cache.match(key);
    if (hit) {
      const h = new Headers(hit.headers);
      const original = h.get(KEEP_HEADER);
      h.delete(KEEP_HEADER);
      if (original) h.set('Cache-Control', original); else h.delete('Cache-Control');
      return new Response(hit.body, { status: hit.status, headers: h });
    }
  } catch { /* the cache is only a help */ }
  const response = await produce();
  if (response.status !== 200) return response;
  const copy = new Response(response.clone().body, response);
  copy.headers.set(KEEP_HEADER, response.headers.get('Cache-Control') || '');
  copy.headers.set('Cache-Control', `public, max-age=${seconds}`);
  const put = cache.put(key, copy).catch(() => {});
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  return response;
}
