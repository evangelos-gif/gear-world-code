// Kelkoo (pay per click, lessons L276). Kelkoo Group accepted Gear World as a publisher (Maria, its publisher team): Greece
// and the UK at the start (Kelkoo has no Cyprus). The owner chose «ΕΓΚΡΙΝΩ KELKOO ΚΟΥΤΙ: Α» (4 Dec 2026): ONE box with
// Yadore and Kelkoo together (src/lib/yadore.js yadoreBox), the same product of the same store once, each network with its
// own clicks of the day. Kelkoo's rules (Maria): fewer than 100 clicks a day per campaign at the start, raised only once
// there are sales; a campaign with ~500 clicks and no sale is paused (the secret KELKOO_PAUSE, tools/kelkoo.ps1); on EVERY
// click the publisher parameters: originReferer = the full address of the page of the click (percent-encoded, never a
// placeholder or a redirect), publisherSubId (the same for every click of a site) and publisherTrafficType (what our
// traffic is). They go on the Go URL at the click (the API docs: publisher parameters are not part of the Go URL's
// signature, so they may be added there), so the cached answer of a search never carries one page's address.
// The token is a Worker secret, KELKOO_API_KEY (a token made in the Publisher Center), put there by tools/kelkoo.ps1 from
// a hidden PowerShell prompt (never in chat, GitHub or the plan). Without it nothing of this file runs.
// API: https://api.kelkoogroup.net/publisher/shopping/v2 (Swagger "Shopping API 13.19.0", read 4 Dec 2026): GET
// /search/offers with "Authorization: Bearer <token>"; GET /feeds/merchants for each merchant's forbidden traffic types.
// This file uses the helpers of yadore.js only inside its functions (the two files import each other).
import { storeKey, neverStore, L107_WORDS, promoTitle, ownStores, retailerKey, YADORE_EXCLUDE } from './yadore.js';

export const KELKOO_NAME = 'Kelkoo';
export const KELKOO_API = 'https://api.kelkoogroup.net/publisher/shopping/v2/search/offers';
export const KELKOO_MERCHANT_API = 'https://api.kelkoogroup.net/publisher/shopping/v2/feeds/merchants';
// The Yadore market of the visitor → Kelkoo's country. Cyprus: none (not in Kelkoo's list of countries).
export const KELKOO_COUNTRY = Object.freeze({ gr: 'gr', uk: 'uk' });
export const KELKOO_ASK = 50; // offers asked per word (the API allows 1-99)
export const KELKOO_CACHE_SECONDS = 3600; // one answer kept per data centre, like Yadore's
export const KELKOO_MERCHANT_SECONDS = 6 * 3600;
export const KELKOO_TIMEOUT_MS = 2500;
// What our traffic is, from Kelkoo's list (pcw = price comparison website: our pages list one product at several stores
// with their prices). Maria checks it on the first clicks; a merchant that forbids it never shows.
export const KELKOO_TRAFFIC_TYPE = 'pcw';
export const KELKOO_CLICK_PREFIX = `${KELKOO_NAME} · `;
export const KELKOO_SITE_COUNT = 13;
// Clicks a day for the whole network (UTC day): 91 = 7 a site, so no Kelkoo campaign ever gets 100 in a day (Maria:
// fewer than 100 clicks a day per campaign at the start). A higher step is a new line with its date, after sales.
export const KELKOO_DAILY = Object.freeze([
  Object.freeze({ from: '2026-12-05', total: 91 })
]);
export function kelkooCaps(at) {
  const day = new Date(at).toISOString().slice(0, 10);
  let step = null;
  for (const c of KELKOO_DAILY) if (c.from <= day) step = c;
  if (!step) return null;
  const site = Math.ceil(step.total / KELKOO_SITE_COUNT);
  return { total: step.total, site, store: site };
}
export function kelkooKey(env) {
  const k = String((env && env.KELKOO_API_KEY) || '').trim();
  return /^[\x21-\x7e]{20,4000}$/.test(k) ? k : '';
}
export function kelkooCountry(market) {
  return Object.prototype.hasOwnProperty.call(KELKOO_COUNTRY, market) ? KELKOO_COUNTRY[market] : '';
}
// Campaigns paused at once (the ~500-click rule): the secret KELKOO_PAUSE, store names separated by commas or new lines.
export function kelkooPaused(env) {
  return new Set(String((env && env.KELKOO_PAUSE) || '').split(/[,\n]/).map(storeKey).filter(Boolean));
}
// A Kelkoo store on a site: never one of the stores we never show, no L107 word, not paused, not one of our own retailers
// on that site (the same product twice).
export function kelkooStoreAllowed(env, market, name, code) {
  const k = storeKey(name);
  if (!k || neverStore(k) || L107_WORDS.test(k)) return false;
  if (kelkooPaused(env).has(k)) return false;
  const excluded = ((YADORE_EXCLUDE[market] || {})[String(code || '').toLowerCase()] || []).map(storeKey);
  if (excluded.includes(k)) return false;
  if (code && ownStores(market, code).has(retailerKey(k))) return false;
  return true;
}
// Kelkoo's own hosts for a Go URL (e.g. uk-go.kelkoogroup.net): a link of the box never leads anywhere else.
export function kelkooHost(u) {
  return Boolean(u) && /(^|\.)kelkoo(group)?\.(net|com|co\.uk|gr|fr|de|it|es|nl|be|ie)$/i.test(u.hostname);
}
function httpsUrl(v) {
  try {
    const u = new URL(String(v || ''));
    return u.protocol === 'https:' ? u : null;
  } catch { return null; }
}
const BAD_STOCK = /out.?of.?stock|unavailable|discontinu|sold.?out/i;

// The offers of one answer, in the same shape as Yadore's (net 'k'): title, store, price, currency, image, click (the
// Go URL), cpc. blocked: the merchant ids that forbid our traffic type (kelkooMerchantRules).
export function readKelkooOffers(json, env, market, { site = null, blocked = null } = {}) {
  const list = json && Array.isArray(json.offers) ? json.offers : [];
  const code = String((site && site.code) || '').toLowerCase();
  const out = [];
  for (const o of list) {
    if (!o || typeof o !== 'object') continue;
    const click = httpsUrl(o.goUrl);
    // A long Go URL would make a link the click path refuses (TOKEN_RE, with the page address beside it): left out.
    if (!click || !kelkooHost(click) || click.toString().length > 1500) continue;
    if (o.flag && typeof o.flag === 'object' && o.flag.offensiveContent) continue;
    const merchant = o.merchant && typeof o.merchant === 'object' ? o.merchant : {};
    const mid = String(merchant.id === undefined || merchant.id === null ? '' : merchant.id);
    if (blocked && mid && blocked.has(mid)) continue;
    const store = String(merchant.name || o.merchantName || '').replace(/\s+/g, ' ').trim();
    if (!store || store.length > 80 || !kelkooStoreAllowed(env, market, store, code)) continue;
    const title = String(o.title || '').replace(/\s+/g, ' ').trim();
    if (!title || title.length > 200 || L107_WORDS.test(title) || promoTitle(title)) continue;
    const price = Number(o.price);
    const currency = String(o.currency || '').toUpperCase();
    if (!(price > 0 && price < 100000) || !/^[A-Z]{3}$/.test(currency)) continue;
    if (BAD_STOCK.test(String(o.availabilityStatus || ''))) continue;
    const img = httpsUrl(Array.isArray(o.images) && o.images[0] ? (o.images[0].zoomUrl || o.images[0].url) : '');
    if (!img) continue;
    const cpc = Number(o.estimatedCpc) || 0;
    out.push({ title: title.slice(0, 160), store, price, currency, image: img.toString(), click: click.toString(), cpc, net: 'k', mid });
  }
  return out;
}

// The merchants of a country that may not get our traffic: not visible, or our traffic type in their forbidden types.
// Kept 6 hours in this data centre's cache. When the list cannot be read: null, and no Kelkoo offer at all (a click
// Kelkoo would not pay is never sent).
const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
export function kelkooBlocked(json) {
  const list = Array.isArray(json) ? json : (json && Array.isArray(json.merchants) ? json.merchants : (json && Array.isArray(json.data) ? json.data : null));
  if (!list) return null;
  const out = new Set();
  for (const m of list) {
    if (!m || typeof m !== 'object' || m.id === undefined || m.id === null) continue;
    const forbidden = (Array.isArray(m.forbiddenTrafficTypes) ? m.forbiddenTrafficTypes : []).map(norm);
    if (m.visible === false || forbidden.some(t => t === KELKOO_TRAFFIC_TYPE || t.startsWith('pricecomparison'))) out.add(String(m.id));
  }
  return out;
}
function edgeCache(env) {
  try { return typeof caches !== 'undefined' && caches.default && env.EDGE_CACHE !== 'off' ? caches.default : null; } catch { return null; }
}
async function getJson(env, url, timeout) {
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), timeout);
  try {
    const res = await (env.KELKOO_FETCH || fetch)(url, { headers: { Authorization: `Bearer ${kelkooKey(env)}`, Accept: 'application/json', 'Accept-Encoding': 'gzip' }, signal: timer.signal });
    if (!res || !res.ok) { console.warn('kelkoo', new URL(url).pathname, res ? res.status : 'no answer'); return null; }
    return await res.json();
  } catch (err) {
    console.warn('kelkoo', new URL(url).pathname, err && err.name === 'AbortError' ? 'timeout' : 'failed');
    return null;
  } finally {
    clearTimeout(stop);
  }
}
// The list can be large (every merchant of a country): the page waits for it at most KELKOO_TIMEOUT_MS; a slower answer
// still fills the cache in the background (ctx.waitUntil), so the next page has it, and only the small list of blocked
// merchant ids is kept.
export const KELKOO_MERCHANT_FETCH_MS = 20000;
export async function kelkooMerchantRules(env, ctx, { country, origin, wait = KELKOO_TIMEOUT_MS }) {
  if (!kelkooKey(env) || !country) return null;
  const cacheUrl = `${origin}/api/kelkoo-merchants?${new URLSearchParams({ c: country })}`;
  const cache = edgeCache(env);
  if (cache) {
    try {
      const hit = await cache.match(new Request(cacheUrl));
      if (hit) { const j = await hit.json(); return new Set((j && j.blocked) || []); }
    } catch { /* the cache is only a help */ }
  }
  const api = new URL(KELKOO_MERCHANT_API);
  api.searchParams.set('country', country);
  api.searchParams.set('format', 'json');
  const work = (async () => {
    const blocked = kelkooBlocked(await getJson(env, api.toString(), KELKOO_MERCHANT_FETCH_MS));
    if (blocked && cache) {
      const copy = new Response(JSON.stringify({ blocked: [...blocked] }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${KELKOO_MERCHANT_SECONDS}` } });
      await cache.put(new Request(cacheUrl), copy).catch(() => {});
    }
    return blocked;
  })().catch(() => null);
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work);
  let timer = null;
  const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), wait); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}

// Only what the box reads (fieldsAlias=all brings descriptions and features too).
export function slimOffer(o) {
  if (!o || typeof o !== 'object') return null;
  const m = o.merchant && typeof o.merchant === 'object' ? o.merchant : {};
  const img = Array.isArray(o.images) && o.images[0] && typeof o.images[0] === 'object' ? [{ url: o.images[0].url, zoomUrl: o.images[0].zoomUrl }] : [];
  return { title: o.title, price: o.price, currency: o.currency, availabilityStatus: o.availabilityStatus, images: img, goUrl: o.goUrl,
    estimatedCpc: o.estimatedCpc, merchant: { id: m.id, name: m.name }, flag: o.flag && o.flag.offensiveContent ? { offensiveContent: true } : undefined };
}

// One answer of Kelkoo for one word, kept an hour in this data centre's cache. { json, at } or null; never throws.
export async function askKelkoo(env, ctx, { country, keyword, origin, at, timeout = KELKOO_TIMEOUT_MS }) {
  if (!kelkooKey(env) || !country || !keyword) return null;
  const api = new URL(KELKOO_API);
  api.searchParams.set('country', country);
  api.searchParams.set('query', keyword);
  // Every field (an unknown name in additionalFields would make Kelkoo refuse the call); the copy kept is slim.
  api.searchParams.set('fieldsAlias', 'all');
  api.searchParams.set('pageSize', String(KELKOO_ASK));
  const cacheUrl = `${origin}/api/kelkoo-cache?${new URLSearchParams({ c: country, k: keyword, n: String(KELKOO_ASK) })}`;
  const cache = edgeCache(env);
  if (cache) {
    try {
      const hit = await cache.match(new Request(cacheUrl));
      if (hit) return { json: await hit.json(), at: Number(hit.headers.get('X-GW-Fetched')) || at };
    } catch { /* the cache is only a help */ }
  }
  const json = await getJson(env, api.toString(), timeout);
  if (!json || !Array.isArray(json.offers)) return null;
  if (cache) {
    const slim = { offers: json.offers.map(slimOffer) };
    const copy = new Response(JSON.stringify(slim), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${KELKOO_CACHE_SECONDS}`, 'X-GW-Fetched': String(at) } });
    const put = cache.put(new Request(cacheUrl), copy).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  }
  return { json, at };
}

// The Go URL of a click with the publisher parameters (Maria): originReferer = the full address of the page
// where the click happened (URLSearchParams percent-encodes it), publisherSubId = the site (the same on every click of
// that site), publisherTrafficType = KELKOO_TRAFFIC_TYPE. Values already on the Go URL are replaced, never doubled.
export function kelkooGoUrl(goUrl, { origin, page, code }) {
  const u = new URL(goUrl);
  const path = String(page || '/').startsWith('/') ? String(page || '/') : '/';
  u.searchParams.set('publisherSubId', `gw-${String(code || '').toLowerCase()}`.slice(0, 127));
  u.searchParams.set('publisherTrafficType', KELKOO_TRAFFIC_TYPE);
  u.searchParams.set('originReferer', `${String(origin || '').replace(/\/$/, '')}${path}`.slice(0, 511));
  return u.toString();
}
