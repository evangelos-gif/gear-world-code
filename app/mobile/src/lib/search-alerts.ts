// «Ψάξε για μένα» / "Search for me" (owner 23/12/2026): the person saves a search (the words, and if they want a price
// limit in their delivery currency); every few hours the phone runs it again in the background, with the background
// price check (src/lib/price-task.ts, one task «gw-price-alerts»), and shows one local notification, in the app's
// language, when new products appear that it has not seen before. A tap opens the search screen for those words.
// Plain logic, no React or native code, tested with plain Node. The list stays on the phone (AsyncStorage): nothing goes
// to our server except the search itself, the same request the search screen makes (gearworldhub.com/api/search).
// The notification never names a price, a discount or a retailer, and never says that Gear World sells anything (L107).

export const SEARCH_ALERTS_KEY = 'gw-search-alerts-v1';
export const MAX_SEARCH_ALERTS = 5;
/** The product keys remembered per search as "already seen", newest first: the Hub answers about 100 (8 per site). */
export const MAX_SEEN = 300;
export const QUERY_MIN = 2;
/** The Hub search reads at most 80 characters (searchUrl in api.ts). */
export const QUERY_MAX = 80;
export const LIMIT_MAX = 1_000_000;
/** The words of the search in the notification's title, at most. */
export const TITLE_QUERY_MAX = 40;
/** Each saved search has one notification: a newer one takes the place of the older (never a flood). */
export const SEARCH_NOTIFY_PREFIX = 'gw-search-';

export type SearchAlert = {
  id: string;
  /** The words, as searched. */
  query: string;
  /** The price limit in `currency`, or null for every price. */
  max: number | null;
  currency: string;
  /** The delivery country sent with the search when `seen` was made ('' = automatic, where the phone is). */
  where: string;
  /** The country the Hub answered for (its country_code), '' when it did not say. */
  hub: string;
  /** Product keys ("CGW:1047") already seen, newest first, at most MAX_SEEN. */
  seen: string[];
  /** true when `seen` comes from a complete answer; after a partial one (a site missing) nothing is told yet. */
  full: boolean;
  /** The day it was saved (YYYY-MM-DD, phone time). */
  savedAt: string;
  /** When the phone last ran it in the background (ms), 0 = not yet. */
  checkedAt: number;
};

/** What a search result needs to have for this (Product in api.ts has it all). */
export type AlertProduct = { key: string; price: number | null; currency: string; inStock: boolean | null };
export type AlertAnswer = { products: readonly AlertProduct[]; partial: boolean; country?: string };

const ID = /^[a-z0-9]{4,24}$/;
const KEY = /^[A-Z]{2,6}:[0-9A-Za-z_-]{1,40}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CUR = /^[A-Z]{3}$/;
const CC = /^[A-Z]{2}$/;

/** The words of a search: one line, no control characters, single spaces, at most QUERY_MAX characters. */
export function cleanQuery(value: unknown): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, QUERY_MAX).trim();
}

/** The same search, whatever the capitals and spaces. */
export function sameQuery(a: string, b: string): boolean {
  return cleanQuery(a).toLowerCase() === cleanQuery(b).toLowerCase();
}

/**
 * The price limit as typed: empty means no limit; "50", "49.99" or "49,99" (up to 7 digits and 2 decimals) is a
 * limit; anything else is not accepted.
 */
export function parseLimit(text: string): { ok: true; value: number | null } | { ok: false } {
  const s = String(text ?? '').replace(/\s+/g, '');
  if (!s) return { ok: true, value: null };
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(s)) return { ok: false };
  const value = Number(s.replace(',', '.'));
  return value > 0 && value <= LIMIT_MAX ? { ok: true, value } : { ok: false };
}

/** The currency of each country the app knows, for the price limit. */
const CURRENCY: Record<string, string> = {
  GB: 'GBP', US: 'USD', PL: 'PLN',
  GR: 'EUR', CY: 'EUR', DE: 'EUR', NL: 'EUR', AT: 'EUR', BE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', PT: 'EUR', IE: 'EUR',
  FI: 'EUR', LU: 'EUR', MT: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR', LT: 'EUR', HR: 'EUR'
};

export function currencyFor(country: string | null | undefined): string | null {
  return CURRENCY[String(country ?? '').trim().toUpperCase()] ?? null;
}

/**
 * The currency of the price limit: that of the first known country (the chosen delivery country, the country the Hub
 * answered for, the phone's region), else the currency most of the results are in, else pounds.
 */
export function alertCurrency(countries: readonly (string | null | undefined)[], products: readonly AlertProduct[]): string {
  for (const c of countries) {
    const cur = currencyFor(c);
    if (cur) return cur;
  }
  const count = new Map<string, number>();
  for (const p of products) if (CUR.test(p.currency)) count.set(p.currency, (count.get(p.currency) ?? 0) + 1);
  let best = '';
  for (const [cur, n] of count) if (!best || n > (count.get(best) ?? 0)) best = cur;
  return best || 'GBP';
}

export function newAlertId(now = Date.now(), random = Math.random()): string {
  return `${now.toString(36)}${Math.floor(random * 36 ** 4).toString(36).padStart(4, '0')}`.slice(0, 24);
}

/** Each key once, in the order given (newest first), at most MAX_SEEN. */
export function capSeen(keys: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const k of keys) {
    if (typeof k !== 'string' || !KEY.test(k) || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
    if (out.length >= MAX_SEEN) break;
  }
  return out;
}

/** A stored saved search, checked; null when something is missing or wrong. */
export function validAlert(x: unknown): SearchAlert | null {
  if (!x || typeof x !== 'object') return null;
  const r = x as Record<string, unknown>;
  const id = typeof r.id === 'string' && ID.test(r.id) ? r.id : '';
  const query = cleanQuery(r.query);
  if (!id || query.length < QUERY_MIN) return null;
  const max = typeof r.max === 'number' && Number.isFinite(r.max) && r.max > 0 && r.max <= LIMIT_MAX ? r.max : null;
  const currency = typeof r.currency === 'string' && CUR.test(r.currency) ? r.currency : 'GBP';
  const where = typeof r.where === 'string' && CC.test(r.where) ? r.where : '';
  const hub = typeof r.hub === 'string' && CC.test(r.hub) ? r.hub : '';
  const seen = Array.isArray(r.seen) ? capSeen(r.seen as string[]) : [];
  const savedAt = typeof r.savedAt === 'string' && DAY.test(r.savedAt) ? r.savedAt : '';
  const checkedAt = typeof r.checkedAt === 'number' && Number.isFinite(r.checkedAt) && r.checkedAt > 0 ? Math.floor(r.checkedAt) : 0;
  return { id, query, max, currency, where, hub, seen, full: r.full === true, savedAt, checkedAt };
}

/** The stored list: only good saved searches, each id and each search once, at most MAX_SEARCH_ALERTS. */
export function parseSearchAlerts(raw: string | null | undefined): SearchAlert[] {
  let list: unknown;
  try { list = JSON.parse(raw || '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out: SearchAlert[] = [];
  for (const x of list) {
    const a = validAlert(x);
    if (a && !out.some(o => o.id === a.id || sameQuery(o.query, a.query))) out.push(a);
    if (out.length >= MAX_SEARCH_ALERTS) break;
  }
  return out;
}

export function serializeSearchAlerts(list: readonly SearchAlert[]): string {
  return JSON.stringify(list.slice(0, MAX_SEARCH_ALERTS));
}

/**
 * A new saved search. Every product the person sees now is marked as seen, so the first notification is only about
 * products that are really new. After a partial answer (a site did not answer) the first complete answer in the
 * background is taken as seen too, without a notification.
 */
export function seedAlert(o: {
  id: string; query: string; max: number | null; currency: string; where: string; answer: AlertAnswer; today: string;
}): SearchAlert {
  return {
    id: o.id,
    query: cleanQuery(o.query),
    max: o.max !== null && Number.isFinite(o.max) && o.max > 0 && o.max <= LIMIT_MAX ? o.max : null,
    currency: CUR.test(o.currency) ? o.currency : 'GBP',
    where: CC.test(o.where) ? o.where : '',
    hub: o.answer.country && CC.test(o.answer.country) ? o.answer.country : '',
    seen: capSeen(o.answer.products.map(p => p.key)),
    full: !o.answer.partial,
    savedAt: DAY.test(o.today) ? o.today : '',
    checkedAt: 0
  };
}

/** Puts a saved search in the list: the same words again replace the old one (a new limit); never more than 5. */
export function putAlert(list: readonly SearchAlert[], alert: SearchAlert): SearchAlert[] {
  const i = list.findIndex(a => sameQuery(a.query, alert.query));
  if (i >= 0) return list.map((a, j) => (j === i ? alert : a));
  return list.length >= MAX_SEARCH_ALERTS ? [...list] : [...list, alert];
}

export function removeAlert(list: readonly SearchAlert[], id: string): SearchAlert[] {
  return list.filter(a => a.id !== id);
}

/** Within the limit: every price when there is none; else a real price, in the limit's currency, not above it. */
export function withinLimit(p: AlertProduct, alert: Pick<SearchAlert, 'max' | 'currency'>): boolean {
  if (alert.max === null) return true;
  return p.price !== null && p.price > 0 && p.currency === alert.currency && p.price <= alert.max;
}

/**
 * One background answer for one saved search. `fresh` is how many products are new (never seen before for this search),
 * not out of stock, and within the limit. Every product of the answer becomes "seen" (products still in the answer go
 * first, so they are never dropped by the cap). Nothing is told when the delivery country changed or the Hub answered
 * for another country (the products differ: they are all taken as seen again), or while `seen` is not yet from a
 * complete answer.
 */
export function checkAlert(alert: SearchAlert, answer: AlertAnswer, where: string, now: number): { alert: SearchAlert; fresh: number } {
  const keys = answer.products.map(p => p.key);
  const hubNow = answer.country && CC.test(answer.country) ? answer.country : '';
  const w = CC.test(where) ? where : '';
  const moved = w !== alert.where || (alert.hub !== '' && hubNow !== '' && hubNow !== alert.hub);
  const base = { ...alert, checkedAt: now };
  if (moved) {
    return { alert: { ...base, where: w, hub: hubNow, seen: capSeen(keys), full: !answer.partial }, fresh: 0 };
  }
  const seen = capSeen([...keys, ...alert.seen]);
  const hub = alert.hub || hubNow;
  if (!alert.full) return { alert: { ...base, hub, seen, full: !answer.partial }, fresh: 0 };
  const before = new Set(alert.seen);
  const counted = new Set<string>();
  for (const p of answer.products) {
    if (before.has(p.key) || counted.has(p.key) || !KEY.test(p.key)) continue;
    if (p.inStock === false || !withinLimit(p, alert)) continue;
    counted.add(p.key);
  }
  return { alert: { ...base, hub, seen }, fresh: counted.size };
}

/**
 * The one background task («gw-price-alerts», price-task.ts) is kept registered while at least one price alert or one
 * saved search exists, and only then.
 */
export function backgroundWanted(priceAlerts: number, savedSearches: number): boolean {
  return priceAlerts > 0 || savedSearches > 0;
}

/** The saved searches in the order the background runs them: the one looked at longest ago first. */
export function orderForRun(list: readonly SearchAlert[]): SearchAlert[] {
  return [...list].sort((a, b) => a.checkedAt - b.checkedAt);
}

/**
 * The result of one background search put into the list as it is stored now (read just before writing): a search
 * deleted or saved again meanwhile (a new id) is left as the person left it. null when there is nothing to write.
 */
export function mergeRun(stored: readonly SearchAlert[], updated: SearchAlert): SearchAlert[] | null {
  if (!stored.some(a => a.id === updated.id)) return null;
  return stored.map(a => (a.id === updated.id ? updated : a));
}

export type NotifyWords = {
  title: 'searchAlertNotifTitle';
  body: 'searchAlertNewOne' | 'searchAlertNewMany' | 'searchAlertNewOneLimit' | 'searchAlertNewManyLimit';
  vars: { query: string; n: number };
};

/** Which texts the notification uses: the words searched and how many are new; never a price or a retailer. */
export function notifyWords(alert: Pick<SearchAlert, 'query' | 'max'>, fresh: number): NotifyWords {
  const q = cleanQuery(alert.query);
  const query = q.length > TITLE_QUERY_MAX ? `${q.slice(0, TITLE_QUERY_MAX - 1).trimEnd()}…` : q;
  const one = fresh === 1;
  const limit = alert.max !== null;
  const body = one ? (limit ? 'searchAlertNewOneLimit' : 'searchAlertNewOne') : (limit ? 'searchAlertNewManyLimit' : 'searchAlertNewMany');
  return { title: 'searchAlertNotifTitle', body, vars: { query, n: fresh } };
}

/** The search a tapped notification opens: only good words. */
export function isAlertQuery(q: unknown): q is string {
  return typeof q === 'string' && q === cleanQuery(q) && q.length >= QUERY_MIN;
}

export type RunDeps = {
  read: () => Promise<SearchAlert[]>;
  write: (list: SearchAlert[]) => Promise<void>;
  /** One request for the search; throws when there is no answer (offline, a busy Hub, a timeout). */
  search: (query: string) => Promise<AlertAnswer>;
  notify: (alert: SearchAlert, fresh: number) => Promise<void>;
  /** The delivery country sent with the search now ('' = automatic). */
  where: string;
  now?: () => number;
};

/**
 * The background part: each saved search once, the one looked at longest ago first, one request each. A search that
 * gets no answer is left as it was (silent; it is first in the next run). Each answer is stored at once (so a stopped
 * task loses nothing), and at most one notification is shown per saved search. Returns how many were shown.
 */
export async function runSearchAlerts(deps: RunDeps): Promise<number> {
  const now = deps.now ?? (() => Date.now());
  let shown = 0;
  for (const a of orderForRun(await deps.read())) {
    let answer: AlertAnswer;
    try { answer = await deps.search(a.query); } catch { continue; }
    const r = checkAlert(a, answer, deps.where, now());
    const next = mergeRun(await deps.read(), r.alert);
    if (!next) continue;
    await deps.write(next);
    if (r.fresh > 0) {
      // Notifications off or not available: the products stay seen, so turning them on later brings no burst.
      try { await deps.notify(r.alert, r.fresh); shown++; } catch { /* nothing more to do */ }
    }
  }
  return shown;
}
