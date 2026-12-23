// Everything the app reads comes from gearworldhub.com and the Gear World sites' public APIs.
// Nothing here writes to a site, except the newsletter sign-up (the same endpoint the Hub page uses).
import { clientHeaders, deliveryCountry, isShown, parseAppConfig, type AppConfig } from './client.ts';
import { hubLocale } from '../i18n/core.ts';

export const HUB_URL = 'https://gearworldhub.com';
export const LEGAL = {
  privacy: `${HUB_URL}/privacy/`,
  terms: `${HUB_URL}/terms/`,
  affiliate: `${HUB_URL}/affiliate-disclosure/`,
  contact: `${HUB_URL}/contact/`,
  email: 'contact@gearworldhub.com',
  // Who runs Gear World, written the same way on the Hub, the sites and the store pages (owner, 7/11/2026).
  operator: 'Evangelos Kalogerakis, United Kingdom'
} as const;

export type Category = { key: string; name: string; slug: string };
export type World = { key: string; name: string; domain: string; base: string; audience: string; categories: Category[] };

export type Product = {
  key: string;
  id: string;
  worldKey: string;
  worldName: string;
  base: string;
  name: string;
  brand: string;
  retailer: string;
  category: string;
  price: number | null;
  /** The retailer's RRP from the feed: shown only as "RRP £X", never as a crossed-out old price (lessons L107). */
  wasPrice: number | null;
  currency: string;
  inStock: boolean | null;
  /** The price was checked 14-30 days ago: no stock claim, "Check price and stock at the retailer" (lessons L107). */
  checkRetailer: boolean;
  /** The day the site last checked this price (YYYY-MM-DD), or null when the site does not say. */
  checked: string | null;
  image: string;
  productUrl: string;
  outUrl: string;
};

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest';

/** Used when the Hub cannot be reached on the very first start. The live list always wins. */
export const FALLBACK_WORLDS: World[] = [
  ['CGW', 'Construction Gear World', 'constructiongearworld.com', 'construction'],
  ['MGW', 'Mens Gear World', 'mensgearworld.com', 'adult'],
  ['WGW', 'Womens Gear World', 'womensgearworld.com', 'adult'],
  ['KGW', 'Kids Gear World', 'kidsgearworld.com', 'kids'],
  ['HGW', 'Home Gear World', 'homegearworld.com', 'home'],
  ['GGW', 'Garden Gear World', 'gardengearworld.com', 'garden'],
  ['TGW', 'Technology Gear World', 'technologygearworld.com', 'technology'],
  ['AGW', 'Car Gear World', 'cargearworld.com', 'car'],
  ['VGW', 'Travel Gear World', 'travelgearworld.com', 'travel'],
  ['SGW', 'Sporty Gear World', 'sportygearworld.com', 'sport'],
  ['BGW', 'Biker Gear World', 'bikergearworld.com', 'motorbike'],
  ['PGW', 'Gaming Gear World', 'gaminggearworld.com', 'gaming'],
  ['ZGW', 'Pets Gear World', 'petsgearworld.com', 'pets']
].map(([key, name, domain, audience]) => ({ key, name, domain, base: `https://${domain}`, audience, categories: [] }));

const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function safeBase(domainOrUrl: unknown): string | null {
  const s = String(domainOrUrl ?? '').trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/+$/, '');
  return DOMAIN_RE.test(s) ? `https://${s}` : null;
}

/** Only https links are ever opened from the app. (No URL class: React Native's is incomplete.) */
export function safeHttps(url: unknown): string | null {
  const s = String(url ?? '').trim();
  return /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#][^\s]*)?$/i.test(s) ? s : null;
}

// ?via=app (lessons L327, owner 16 Dec 2026): the site sends a click with this mark straight to the retailer when it
// comes from a phone in GB, IE, GR, CY or PL, without the Cloudflare check and the "You are going to" page that a link
// with no page of ours gets. Never more than this mark in the address.
export function outUrl(base: string, id: string | number): string {
  return `${base}/out/${encodeURIComponent(String(id))}?via=app`;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v)).trim();
const checkRetailer = (v: unknown): boolean => str(v).toLowerCase() === 'check_retailer';
/** A day (YYYY-MM-DD) from the site's "price_checked" (or "last_seen_at"), or null. Never a day in the future. */
export function checkedDay(v: unknown, today = new Date().toISOString().slice(0, 10)): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(str(v));
  if (!m || Number.isNaN(Date.parse(`${m[1]}T00:00:00Z`))) return null;
  return m[1] <= today ? m[1] : null;
}
const stock = (v: unknown): boolean | null => {
  const s = str(v).toLowerCase();
  if (s === 'in_stock' || s === 'instock' || s === 'in stock') return true;
  if (s === 'out_of_stock' || s === 'outofstock' || s === 'out of stock') return false;
  return null;
};

export class ApiError extends Error {
  status: number;
  /** How long the site asked us to wait before asking again (its Retry-After header), in ms; 0 when it did not say. */
  retryAfterMs: number;
  constructor(message: string, status = 0, retryAfterMs = 0) {
    super(message);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

async function fetchJsonOnce<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, headers: { Accept: 'application/json', ...clientHeaders(), ...(init.headers ?? {}) } });
    const text = await res.text();
    let data: unknown = null;
    try { data = JSON.parse(text); } catch { /* not JSON */ }
    if (!res.ok) {
      throw new ApiError((data as { error?: string } | null)?.error || `HTTP ${res.status}`, res.status, retryAfterMs(res.headers.get('Retry-After')));
    }
    if (data === null) throw new ApiError('Invalid response', res.status);
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

/** A Retry-After header ("5" seconds, or an HTTP date) in ms; 0 when there is none or it cannot be read. */
export function retryAfterMs(value: string | null | undefined, now = Date.now()): number {
  const v = (value ?? '').trim();
  if (!v) return 0;
  if (/^\d{1,6}$/.test(v)) return Number(v) * 1000;
  const at = Date.parse(v);
  return Number.isFinite(at) ? Math.max(0, at - now) : 0;
}

/**
 * Asks again when a site or the Hub answers "busy" (502, 503, 504) or the connection drops. On 1/12/2026 the sites
 * answered 503 to about one request in five: their database was busy (chat 1, 1/12/2026). Asking again at once only
 * adds to the load, so the app waits first: a few seconds, longer the second time, never less than the site's own
 * Retry-After, and a little more or less on each phone so that phones do not ask all together. If the site asks for a
 * longer wait than maxWaitMs, the person sees "busy, try again in a minute" (busyError). Only reads (GET) are asked
 * again, twice at most; a timeout is never asked again (the slow request would run again on the busy database).
 * Chat 4, 1/12/2026: a busy site answers 503 with {"ok":false,"error":"busy"} and Retry-After: 60. Until that time
 * has passed the app does not ask that site again at all (also not when the person presses "Try again"): it answers
 * "busy" at once, without loading the site.
 */
export const RETRY = { waitMs: [2500, 6000], maxWaitMs: 10000 };
const RETRY_STATUS = [502, 503, 504];
/** Until when each site (host) asked not to be asked again; never longer than 5 minutes, whatever the site says. */
const busyUntil = new Map<string, number>();
const MAX_BUSY_MS = 5 * 60 * 1000;
const hostOf = (url: string) => { try { return new URL(url).host; } catch { return ''; } };

/**
 * A site or the Hub answered busy (its database) or unavailable (502, 503, 504): not the person's internet, so the
 * message does not ask them to check their connection.
 */
export function isBusy(e: unknown): boolean {
  return e instanceof ApiError && (e.message === 'busy' || RETRY_STATUS.includes(e.status));
}

/** Which message the person sees when a list could not load. */
export function errorKey(e: unknown): 'busyError' | 'loadError' {
  return isBusy(e) ? 'busyError' : 'loadError';
}

/**
 * `retry: false` (the «Ψάξε για μένα» background search, 23/12/2026): one request at most, never asked again; a site
 * that asked to wait is still not asked at all.
 */
export async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 12000, retry = true): Promise<T> {
  const isRead = !init.method || init.method.toUpperCase() === 'GET';
  const canRetry = retry && isRead;
  const host = hostOf(url);
  const until = busyUntil.get(host) ?? 0;
  if (isRead && until > Date.now()) throw new ApiError('busy', 503, until - Date.now());
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchJsonOnce<T>(url, init, timeoutMs);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      if (err && host && RETRY_STATUS.includes(err.status) && err.retryAfterMs > 0) {
        busyUntil.set(host, Date.now() + Math.min(err.retryAfterMs, MAX_BUSY_MS));
      }
      const busy = err !== null && (err.message === 'network' || RETRY_STATUS.includes(err.status));
      if (!canRetry || !err || !busy || attempt >= RETRY.waitMs.length) throw e;
      const wait = Math.max(RETRY.waitMs[attempt] * (0.8 + Math.random() * 0.4), err.retryAfterMs);
      if (wait > RETRY.maxWaitMs) throw e;
      await new Promise(resolve => setTimeout(resolve, wait));
    }
  }
}

// ---------- Hub registry: the list of worlds (new worlds appear here without a new app version) ----------

type RegistryResponse = {
  ok: boolean;
  sites?: { site_key: string; site_name: string; domain: string; audience?: string | null;
    categories?: { category_key: string; category_name: string; slug: string }[] }[];
};

export function parseRegistry(data: RegistryResponse): World[] {
  if (!data || data.ok !== true || !Array.isArray(data.sites)) throw new ApiError('Invalid registry');
  const worlds: World[] = [];
  for (const s of data.sites) {
    const base = safeBase(s.domain);
    const key = str(s.site_key).toUpperCase();
    if (!base || !/^[A-Z]{2,6}$/.test(key)) continue;
    worlds.push({
      key,
      name: str(s.site_name) || key,
      domain: base.slice(8),
      base,
      audience: str(s.audience),
      categories: (s.categories ?? [])
        .filter(c => /^[a-z0-9-]{1,80}$/.test(str(c.slug)))
        .map(c => ({ key: str(c.category_key), name: str(c.category_name), slug: str(c.slug) }))
    });
  }
  if (worlds.length === 0) throw new ApiError('Empty registry');
  return worlds;
}

export async function getWorlds(): Promise<World[]> {
  return parseRegistry(await fetchJson<RegistryResponse>(`${HUB_URL}/api/registry`));
}

// ---------- Search across all worlds (the Hub search) ----------

type HubSearchResponse = {
  ok: boolean; error?: string; count?: number; partial?: boolean; failed_sites?: string[]; country_code?: string;
  sites?: Record<string, number>;
  results?: Record<string, unknown>[];
};

/** `country`: the country the Hub answered for (its country_code), '' when it did not say. */
export type SearchResult = { products: Product[]; counts: Record<string, number>; partial: boolean; country?: string };

export function parseHubResult(r: Record<string, unknown>): Product | null {
  const base = safeBase(r.site_url);
  const id = str(r.id ?? r.product_id);
  const name = str(r.product_name);
  if (!base || !id || !name) return null;
  const worldKey = str(r.site).toUpperCase();
  return {
    key: `${worldKey}:${id}`,
    id,
    worldKey,
    worldName: str(r.site_name) || worldKey,
    base,
    name,
    brand: str(r.brand),
    retailer: str(r.retailer),
    category: str(r.category),
    price: num(r.price),
    wasPrice: null,
    currency: str(r.currency) || 'GBP',
    inStock: stock(r.stock_status),
    checkRetailer: checkRetailer(r.stock_status),
    // The Hub's new look (L282, 7/12/2026) names the day as "checked_at"; older answers say "price_checked".
    checked: checkedDay(r.checked_at ?? r.price_checked ?? r.last_seen_at),
    image: safeHttps(r.image_url) ?? '',
    productUrl: safeHttps(r.product_url) ?? base,
    outUrl: outUrl(base, id)
  };
}

/**
 * The Hub's "delivers_to" of a result, when it sends one: with a chosen delivery country, a product shows only if the
 * retailer delivers there (10/12/2026: the Hub's search and picks for Greece also listed UK-only products, e.g. 86 of
 * 104 for "backpack"). A result without the list stays.
 */
export function deliversTo(r: unknown, country: string): boolean {
  if (!country) return true;
  const list = (r as { delivers_to?: unknown } | null)?.delivers_to;
  if (!Array.isArray(list) || list.length === 0) return true;
  return list.some(c => typeof c === 'string' && c.trim().toUpperCase() === country);
}

export function parseSearch(data: HubSearchResponse, chosenCountry: string = ''): SearchResult {
  if (!data || data.ok !== true) throw new ApiError(data?.error || 'Search failed');
  const products = (data.results ?? []).filter(r => deliversTo(r, chosenCountry)).map(parseHubResult)
    .filter((p): p is Product => p !== null && isShown(p));
  // The counts per Gear World are of the products shown, so a world filter never says more than it shows (10/12/2026).
  const counts: Record<string, number> = {};
  for (const p of products) counts[p.worldKey] = (counts[p.worldKey] ?? 0) + 1;
  const country = str(data.country_code).toUpperCase();
  return { products, counts, partial: Boolean(data.partial), country: /^[A-Z]{2}$/.test(country) ? country : '' };
}

/** The Hub search; with a chosen delivery country (1.0.2) the Hub is told it, otherwise it uses where the phone is. */
export function searchUrl(query: string): string {
  const q = query.trim().slice(0, 80);
  const country = deliveryCountry();
  return `${HUB_URL}/api/search?q=${encodeURIComponent(q)}${country ? `&country=${country}` : ''}`;
}

/** `once` (the «Ψάξε για μένα» background search): one request, never asked again; the same address and answer. */
export async function searchAll(query: string, opts: { once?: boolean } = {}): Promise<SearchResult> {
  return parseSearch(await fetchJson<HubSearchResponse>(searchUrl(query), {}, 20000, !opts.once), deliveryCountry());
}

// ---------- «Picked from N Gear Worlds» (the Hub's new look, 7/12/2026, lessons L282) ----------

export const PICKS_URL = `${HUB_URL}/api/picks`;

export type Picks = { country: string; products: Product[]; worlds: string[] };

/**
 * The Hub's picks with a chosen delivery country (Hub 59e2e27, live Mon 7/12/2026): ?country= as for the search;
 * without one the Hub answers for where the phone is.
 */
export function picksUrl(): string {
  const country = deliveryCountry();
  return country ? `${PICKS_URL}?country=${country}` : PICKS_URL;
}

/**
 * The Hub's picks: one search per Gear World chosen by the Hub, answered by the site for the delivery country (2
 * products each). An answer for another country than the one chosen in Settings is not shown (a Hub before 7/12/2026
 * ignores ?country= and answers for where the phone is; those products may not be delivered there). Fewer than 2 Gear
 * Worlds, a bad answer or no endpoint: nothing is shown.
 */
export function parsePicks(data: unknown, chosenCountry: string = ''): Picks {
  const none: Picks = { country: '', products: [], worlds: [] };
  if (!data || typeof data !== 'object') return none;
  const d = data as { ok?: unknown; country_code?: unknown; results?: unknown };
  if (d.ok !== true || !Array.isArray(d.results)) return none;
  const country = /^[A-Z]{2}$/.test(str(d.country_code)) ? str(d.country_code) : '';
  if (chosenCountry && country !== chosenCountry) return none;
  const seen = new Set<string>();
  const products: Product[] = [];
  for (const r of d.results) {
    if (!r || typeof r !== 'object' || !deliversTo(r, country)) continue;
    const p = parseHubResult(r as Record<string, unknown>);
    if (!p || !p.image || p.price === null || seen.has(p.key) || !isShown(p)) continue;
    seen.add(p.key);
    products.push(p);
  }
  const worlds = [...new Set(products.map(p => p.worldKey))];
  return worlds.length >= 2 ? { country, products, worlds } : none;
}

export async function getPicks(): Promise<Picks> {
  try {
    return parsePicks(await fetchJson<unknown>(picksUrl(), {}, 15000), deliveryCountry());
  } catch {
    // 404 before the Hub's release, 503 when no site answered: the section simply stays away.
    return { country: '', products: [], worlds: [] };
  }
}

// ---------- The Hub's file for the app: what to hide, changed on the Hub without a new app version (1.0.2) ----------

export async function getAppConfig(): Promise<AppConfig> {
  return parseAppConfig(await fetchJson<unknown>(`${HUB_URL}/app-config.json`, { headers: { 'Cache-Control': 'no-cache' } }));
}

// ---------- Deals: the Hub's list of retailer offers (new deals appear without a new app version) ----------

/** The Hub's deals file as it came; `parseDeals` (seasons.ts) checks it. */
export async function getDealsData(): Promise<unknown> {
  return fetchJson<unknown>(`${HUB_URL}/hub-deals.json`, { headers: { 'Cache-Control': 'no-cache' } });
}

// ---------- Photo search: the Hub names the product in a photo (the same endpoint as the Hub's camera button) ----------

/**
 * Sends one JPEG (already made smaller on the phone) to the Hub once. The Hub does not store it.
 * Returns the HTTP status and the answer as it came; throws ApiError('network' | 'timeout') when there is no answer.
 */
export async function photoSearch(jpeg: Uint8Array): Promise<{ status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const body = new Uint8Array(jpeg).buffer;
    const res = await fetch(`${HUB_URL}/api/photo-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg', Accept: 'application/json', ...clientHeaders() },
      body,
      signal: controller.signal
    });
    let data: unknown = null;
    try { data = JSON.parse(await res.text()); } catch { /* not JSON */ }
    return { status: res.status, data };
  } catch (e) {
    throw new ApiError(e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

// ---------- One world: the site's own product API ----------

type SiteProductsResponse = {
  ok: boolean;
  products?: Record<string, unknown>[];
  pagination?: { page: number; limit: number; total: number; has_more: boolean };
};

export type WorldPage = { products: Product[]; total: number; hasMore: boolean; page: number };

export function parseSiteProduct(p: Record<string, unknown>, world: Pick<World, 'key' | 'name' | 'base'>): Product | null {
  const id = str(p.id);
  const name = str(p.product_name);
  if (!id || !name) return null;
  return {
    key: `${world.key}:${id}`,
    id,
    worldKey: world.key,
    worldName: world.name,
    base: world.base,
    name,
    brand: str(p.brand),
    retailer: str(p.retailer),
    category: str(p.site_category),
    price: num(p.price),
    wasPrice: num(p.was_price),
    currency: str(p.currency) || 'GBP',
    inStock: stock(p.stock_status),
    checkRetailer: checkRetailer(p.stock_status),
    checked: checkedDay(p.checked_at ?? p.price_checked ?? p.last_seen_at),
    image: safeHttps(p.image_url) ?? '',
    productUrl: safeHttps(p.product_url) ?? world.base,
    outUrl: outUrl(world.base, id)
  };
}

export function worldProductsUrl(world: Pick<World, 'base'>, opts: { search?: string; category?: string; sort?: SortKey; page?: number; limit?: number }): string {
  // Built by hand: URLSearchParams is incomplete in React Native.
  const parts: [string, string][] = [];
  if (opts.search && opts.search.trim()) parts.push(['search', opts.search.trim().slice(0, 80)]);
  if (opts.category) parts.push(['category', opts.category]);
  if (opts.sort && opts.sort !== 'featured') parts.push(['sort', opts.sort]);
  parts.push(['page', String(Math.max(1, opts.page ?? 1))]);
  parts.push(['limit', String(Math.min(60, Math.max(1, opts.limit ?? 24)))]);
  // A chosen delivery country (1.0.2): the site lists what is delivered there; without it the site uses where the phone is.
  const country = deliveryCountry();
  if (country) parts.push(['deliver_to', country]);
  return `${world.base}/api/products?${parts.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

export async function worldProducts(world: World, opts: Parameters<typeof worldProductsUrl>[1]): Promise<WorldPage> {
  // 25 s: with delivery country Greece some sites took 11-14 s to answer on 1/12/2026.
  const data = await fetchJson<SiteProductsResponse>(worldProductsUrl(world, opts), {}, 25000);
  if (!data || data.ok !== true) throw new ApiError('Products failed');
  const products = (data.products ?? []).map(p => parseSiteProduct(p, world)).filter((p): p is Product => p !== null && isShown(p));
  const pg = data.pagination;
  return { products, total: pg?.total ?? products.length, hasMore: Boolean(pg?.has_more), page: pg?.page ?? 1 };
}

// ---------- Saved products: the newest price of a few products of one world ----------

export function productsByIdUrl(world: Pick<World, 'base'>, ids: string[]): string {
  const clean = ids.map(id => String(id).trim()).filter(id => /^\d{1,12}$/.test(id)).slice(0, 60);
  const country = deliveryCountry();
  return `${world.base}/api/products?ids=${encodeURIComponent(clean.join(','))}&limit=${Math.max(1, clean.length)}${country ? `&deliver_to=${country}` : ''}`;
}

/**
 * The asked products as the site has them now. `listed` says whether the answer can be trusted for "no longer listed":
 * a site that does not know `ids=` yet answers with other products, and then nothing is marked as gone.
 */
export function pickAsked(products: Product[], ids: string[]): { found: Product[]; listed: boolean } {
  const asked = new Set(ids.map(String));
  const listed = products.every(p => asked.has(p.id));
  return { found: products.filter(p => asked.has(p.id)), listed };
}

export async function productsById(world: Pick<World, 'key' | 'name' | 'base'>, ids: string[]): Promise<{ found: Product[]; listed: boolean }> {
  const data = await fetchJson<SiteProductsResponse>(productsByIdUrl(world, ids), {}, 25000);
  if (!data || data.ok !== true) throw new ApiError('Products failed');
  const products = (data.products ?? []).map(p => parseSiteProduct(p, world)).filter((p): p is Product => p !== null);
  // Hidden or Amazon products count as answered but are not given back, so a saved one shows as no longer listed.
  const { found, listed } = pickAsked(products, ids);
  return { found: found.filter(isShown), listed };
}

// ---------- Newsletter (same endpoint and consent as the Hub page) ----------

export function isValidEmail(email: string): boolean {
  const e = email.trim();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

export async function subscribe(email: string, locale: string): Promise<void> {
  const data = await fetchJson<{ ok: boolean; error?: string }>(`${HUB_URL}/api/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // The Hub's newsletter knows its own 11 languages; Polish sign-ups go in as English until the Hub has Polish.
    body: JSON.stringify({ email: email.trim().toLowerCase(), locale: hubLocale(locale), consent: true, website: '' })
  });
  if (!data.ok) throw new ApiError(data.error || 'subscribe_failed');
}
