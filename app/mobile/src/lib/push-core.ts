// «Ειδοποιήσεις Gear World» / Gear World notifications (owner 23/12/2026, version 1.0.9): real push from our server,
// through the Expo Push API, and only to people who turned the switch on in Settings. Two kinds:
//   A · topics the person picks: "new articles & guides" (about 1 a week), "gift ideas before holidays", and (owner
//       23/12/2026, «Καλά Χριστούγεννα κτλ.») "news & greetings from Gear World", e.g. Merry Christmas, short news;
//   B · campaigns per country and language: at most 2 a week.
// The Hub sends each person the words in their app language and for their country. The app tells the Hub only a push
// token, the app language, the country chosen in the app (never one worked out from the internet address), the time
// zone, the topics and the app version, at gearworldhub.com/api/push/register; switching off sends
// gearworldhub.com/api/push/unregister. Until the Hub has them (404 on 23/12/2026) the app keeps a "pending" mark and
// tries again at the next start: quietly, once per start, never in a loop.
// The price alerts, «Θύμισέ μου» and «Ψάξε για μένα» stay local notifications (notify.ts, remind-notify.ts,
// search-alert-notify.ts); this is separate from them. Plain logic, no React or native code, tested with plain Node;
// the phone's side is push.ts.
import { FALLBACK_WORLDS, HUB_URL } from './api.ts';
import { isCountry, MEGA_STORES_URL } from './client.ts';
import { cleanQuery, QUERY_MIN } from './search-alerts.ts';
import { DEFAULT_LOCALE, isLocale } from '../i18n/core.ts';

export const PUSH_KEY = 'gw-push-v1';
export const REGISTER_URL = `${HUB_URL}/api/push/register`;
export const UNREGISTER_URL = `${HUB_URL}/api/push/unregister`;

/** The topics, in this order everywhere; the Hub reads these words. All four are on when the switch is turned on. */
export const PUSH_TOPICS = ['articles', 'gifts', 'news', 'campaigns'] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number];

/**
 * The two Android channels of the push messages. A channel id can never change after release (the phone keeps the
 * person's choices under it), so these stay as they are. The Hub sends `channelId` with every message: "gw-topics" for
 * A (articles, gifts, news) and "gw-campaigns" for B. The local channels (price-alerts, reminders, search-alerts) stay apart.
 */
export const PUSH_CHANNELS = { topics: 'gw-topics', campaigns: 'gw-campaigns' } as const;
export const TOPIC_CHANNEL: Record<PushTopic, string> = {
  articles: PUSH_CHANNELS.topics, gifts: PUSH_CHANNELS.topics, news: PUSH_CHANNELS.topics, campaigns: PUSH_CHANNELS.campaigns
};

/** The Hub hears again from a registered phone at least this often (a start after 30 days), so old tokens can expire. */
export const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;
/** Old tokens the Hub still has to forget, at most. */
export const MAX_DROP = 5;

export type PushState = {
  /** The master switch in Settings: off until the person turns it on. */
  on: boolean;
  /** The topics chosen, in PUSH_TOPICS order. */
  topics: PushTopic[];
  /** The Expo push token last got on this phone ('' = none). */
  token: string;
  /** What the Hub last accepted (bodyKey of the register request), '' = not registered. */
  sent: string;
  /** When the Hub last accepted it (ms). */
  sentAt: number;
  /** true when the Hub still has to hear from us (a register or unregister did not go through): next start. */
  pending: boolean;
  /** Tokens the Hub must forget (after switching off, or when the phone got a new token). */
  drop: string[];
  /** The last try could not get a token (no internet, or a phone without Google Play services): a note in Settings. */
  noToken: boolean;
};

export const DEFAULT_PUSH: PushState = {
  on: false, topics: [...PUSH_TOPICS], token: '', sent: '', sentAt: 0, pending: false, drop: [], noToken: false
};

const TOKEN = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/;

/** An Expo push token ("ExponentPushToken[…]"), as push.ts gets it from Expo. */
export function isExpoToken(v: unknown): v is string {
  return typeof v === 'string' && TOKEN.test(v);
}

export function isTopic(v: unknown): v is PushTopic {
  return typeof v === 'string' && (PUSH_TOPICS as readonly string[]).includes(v);
}

/** The chosen topics, each once, in PUSH_TOPICS order. */
export function cleanTopics(list: unknown): PushTopic[] {
  const given = Array.isArray(list) ? list : [];
  return PUSH_TOPICS.filter(t => given.includes(t));
}

/** One topic on or off. */
export function withTopic(topics: readonly PushTopic[], topic: PushTopic, on: boolean): PushTopic[] {
  return cleanTopics(on ? [...topics, topic] : topics.filter(t => t !== topic));
}

/** The stored state; anything broken or missing falls back to "off". */
export function parsePushState(raw: string | null | undefined): PushState {
  let d: Record<string, unknown> = {};
  try {
    const x = raw ? JSON.parse(raw) : null;
    if (x && typeof x === 'object' && !Array.isArray(x)) d = x as Record<string, unknown>;
  } catch { /* a broken copy is "off" */ }
  const topics = Array.isArray(d.topics) ? cleanTopics(d.topics) : [...PUSH_TOPICS];
  const drop = Array.isArray(d.drop) ? [...new Set(d.drop.filter(isExpoToken))].slice(-MAX_DROP) : [];
  const sentAt = typeof d.sentAt === 'number' && Number.isFinite(d.sentAt) && d.sentAt > 0 ? d.sentAt : 0;
  return {
    on: d.on === true,
    topics,
    token: isExpoToken(d.token) ? d.token : '',
    sent: typeof d.sent === 'string' && d.sent.length <= 2000 ? d.sent : '',
    sentAt,
    pending: d.pending === true,
    drop,
    noToken: d.noToken === true
  };
}

export function serializePushState(s: PushState): string {
  return JSON.stringify(parsePushState(JSON.stringify(s)));
}

// ---------- The one-time card on Home (owner 23/12/2026: «προρυθμισμένο», the customer turns it off if they want) ----------
// On the first opening of 1.0.9 (after installing or updating), once per install, Home shows a card with the consent
// words and the four topics already on; nothing is switched on until the person taps «Ναι, θέλω ειδοποιήσεις» (the
// phone's own question comes only then). «Όχι τώρα» or closing it keeps the switch off, and the card never comes back
// by itself. Until it is answered nothing is registered and no token is asked for: the switch is still off.

export const PUSH_CARD_KEY = 'gw-push-card-v1';
export type CardAnswer = '' | 'yes' | 'no';

/** The topics the card starts with: all four on (pre-set); the person can turn any off before saying yes. */
export const CARD_TOPICS: readonly PushTopic[] = [...PUSH_TOPICS];

export function parseCardAnswer(raw: unknown): CardAnswer {
  return raw === 'yes' || raw === 'no' ? raw : '';
}

/** The card shows only while it was never answered (here or by the Settings switch) and push is off and possible. */
export function cardWanted(answer: CardAnswer, s: Pick<PushState, 'on'>, available: boolean, storeShots = false): boolean {
  return available && !storeShots && answer === '' && !s.on;
}

/** The first answer stays: the card's yes or no, or the first use of the Settings switch. */
export function cardAnswerAfter(current: CardAnswer, switchedOnNow: boolean): CardAnswer {
  return current || (switchedOnNow ? 'yes' : 'no');
}

/** The card's yes: the switch on with the topics as they were left on the card. */
export function acceptedOnCard(s: PushState, topics: readonly PushTopic[]): PushState {
  return { ...s, on: true, topics: cleanTopics(topics) };
}

/** Turning the switch on: the topics chosen before stay; when none were left, all four are on again. */
export function switchedOn(s: PushState): PushState {
  return { ...s, on: true, topics: s.topics.length ? cleanTopics(s.topics) : [...PUSH_TOPICS] };
}

/**
 * The country the person chose in the app (Settings → delivery country), as the Hub searches get it; on "Automatic"
 * the country set on the phone (its region), as for the blog and Mega Stores. Never a country from the internet
 * address: '' when neither says.
 */
export function pushCountry(chosen: string | null | undefined, phoneRegion?: string | null): string {
  if (isCountry(chosen)) return chosen;
  const region = String(phoneRegion ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(region) ? region : '';
}

/** An IANA time zone such as "Europe/London", or ''. */
export function cleanTimeZone(v: unknown): string {
  const s = String(v ?? '').trim();
  return /^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/.test(s) ? s : '';
}

export function cleanVersion(v: unknown): string {
  const s = String(v ?? '').trim();
  return /^[0-9][0-9A-Za-z.+-]{0,30}$/.test(s) ? s : '';
}

/** `country` is already pushCountry's answer (the chosen country, else the phone's region, else ''). */
export type PushContext = { platform: string; locale: string; country: string; timeZone: string; appVersion: string };

/** The register request, exactly the fields the Hub reads (owner 23/12/2026). */
export type RegisterBody = {
  token: string;
  platform: 'android' | 'ios';
  locale: string;
  country: string;
  timeZone: string;
  topics: PushTopic[];
  appVersion: string;
};

export function registerBody(token: string, ctx: PushContext, topics: readonly PushTopic[]): RegisterBody {
  return {
    token,
    platform: ctx.platform === 'ios' ? 'ios' : 'android',
    locale: isLocale(ctx.locale) ? ctx.locale : DEFAULT_LOCALE,
    country: /^[A-Z]{2}$/.test(ctx.country) ? ctx.country : '',
    timeZone: cleanTimeZone(ctx.timeZone),
    topics: cleanTopics(topics),
    appVersion: cleanVersion(ctx.appVersion)
  };
}

/** The same request gives the same key, so it is sent again only when something in it changed. */
export function bodyKey(b: RegisterBody): string {
  return JSON.stringify([b.token, b.platform, b.locale, b.country, b.timeZone, b.topics, b.appVersion]);
}

/** Register again: something changed (token, language, country, time zone, topics, version), it failed, or it is old. */
export function needsRegister(s: PushState, body: RegisterBody, now: number): boolean {
  return s.pending || s.sent !== bodyKey(body) || !s.sentAt || now - s.sentAt >= REFRESH_MS || now < s.sentAt;
}

/** The person wants push and the phone allows it: then the Hub should have this phone, else it should forget it. */
export function pushWanted(s: Pick<PushState, 'on' | 'topics'>, allowed: boolean): boolean {
  return s.on && s.topics.length > 0 && allowed;
}

/**
 * The Hub accepted a register or unregister only with a 2xx answer in JSON with "ok": true. Anything else (the 404 of
 * today, an HTML page, a busy 503) is "not yet": the app tries again at the next start.
 */
export function hubAccepted(status: number, text: string): boolean {
  if (status < 200 || status > 299) return false;
  try {
    const d = JSON.parse(text) as { ok?: unknown } | null;
    return Boolean(d && typeof d === 'object' && d.ok === true);
  } catch {
    return false;
  }
}

export type PushDeps = {
  read: () => Promise<PushState>;
  write: (s: PushState) => Promise<void>;
  /** The notification permission as it is now, never asking. */
  allowed: () => Promise<boolean>;
  /** The Expo push token (it creates the two channels first). Called only while the switch is on. Throws when none. */
  token: () => Promise<string>;
  /** One POST to the Hub: true when it accepted (hubAccepted). Never throws, never asks again by itself. */
  post: (url: string, body: object) => Promise<boolean>;
  /**
   * The phone stops renewing its token by itself (Expo's own token refresh at every start, which getting a token turned
   * on), so after switching off nothing asks Google or Apple for a token again. Never throws.
   */
  stopTokenRefresh: () => Promise<void>;
  context: () => Promise<PushContext>;
  now: () => number;
};

const dropList = (list: readonly string[], add: string[], keep: string) =>
  [...new Set([...list, ...add])].filter(t => isExpoToken(t) && t !== keep).slice(-MAX_DROP);

/**
 * Brings the Hub in line with the switch, once: at every start, when the language, country or topics change, when the
 * switch is turned on or off, and when the phone gets a new token. With the switch on and notifications allowed:
 * gets the token, registers when something changed, and asks the Hub to forget old tokens. Otherwise: asks the Hub to
 * forget the token and drops it. Whatever fails leaves `pending` for the next start; nothing is tried twice here.
 */
export async function syncPush(d: PushDeps): Promise<PushState> {
  const start = await d.read();
  let s: PushState = { ...start, topics: [...start.topics], drop: [...start.drop] };
  if (pushWanted(s, s.on && s.topics.length > 0 ? await d.allowed() : false)) {
    let token = '';
    try { token = await d.token(); } catch { token = ''; }
    if (!isExpoToken(token)) {
      s = { ...s, noToken: true, pending: true };
    } else {
      const old = s.token && s.token !== token ? [s.token] : [];
      s = { ...s, noToken: false, token, drop: dropList(s.drop, old, token) };
      const body = registerBody(token, await d.context(), s.topics);
      let ok = true;
      if (needsRegister(s, body, d.now())) {
        ok = await d.post(REGISTER_URL, body);
        s = ok ? { ...s, sent: bodyKey(body), sentAt: d.now() } : { ...s, sent: '', sentAt: 0 };
      }
      // Old tokens only after the new one is registered, so the phone is never without one at the Hub.
      if (ok) {
        const left: string[] = [];
        for (const t of s.drop) if (!(await d.post(UNREGISTER_URL, { token: t }))) left.push(t);
        s = { ...s, drop: left };
        ok = left.length === 0;
      }
      s = { ...s, pending: !ok };
    }
  } else {
    // Switched off (or no topic left, or notifications no longer allowed): the phone stops renewing its token and the
    // Hub forgets it.
    if (s.token || s.drop.length) await d.stopTokenRefresh();
    const forget = dropList(s.drop, s.token ? [s.token] : [], '');
    const left: string[] = [];
    for (const t of forget) if (!(await d.post(UNREGISTER_URL, { token: t }))) left.push(t);
    s = { ...s, token: '', sent: '', sentAt: 0, drop: left, pending: left.length > 0, noToken: false };
  }
  if (serializePushState(s) !== serializePushState(start)) await d.write(s);
  return s;
}

// ---------- A tapped push message: data.kind = 'push' and data.path (in the app) or data.url (our own website) ----------

/** The app's own screens a push may open, and what each may carry. Never a product page (it needs the product's data). */
export type PushTarget =
  | { kind: 'home' }
  | { kind: 'search'; q: string }
  | { kind: 'world'; key: string; category: string }
  | { kind: 'screen'; pathname: '/saved' | '/settings' | '/remind' | '/search-alerts' }
  | { kind: 'url'; url: string };

const SCREENS = ['/saved', '/settings', '/remind', '/search-alerts'] as const;

/** Our own websites: the Hub, gearworld.gr, Mega Stores and the 13 sites, and any site the Hub's list adds. */
export function pushHosts(extra: readonly string[] = []): Set<string> {
  const hosts = ['gearworldhub.com', 'gearworld.gr', MEGA_STORES_URL.replace(/^https:\/\/|\/$/g, ''), ...FALLBACK_WORLDS.map(w => w.domain), ...extra];
  return new Set(hosts.map(h => String(h).trim().toLowerCase()).filter(h => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h)));
}

function decodeAll(s: string): string | null {
  let cur = s;
  for (let i = 0; i < 4; i++) {
    let next: string;
    try { next = decodeURIComponent(cur); } catch { return null; }
    if (next === cur) return cur;
    cur = next;
  }
  return null;
}

/** A link a push may open in the browser: https, one of our hosts, no port or login, never /out/ or /go/. */
export function safePushUrl(v: unknown, hosts: Set<string>): string | null {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s || s.length > 2000 || /[\s\\]/.test(s)) return null;
  const m = /^https:\/\/([a-z0-9.-]+)(\/[^?#]*)?([?#].*)?$/i.exec(s);
  if (!m) return null;
  const host = m[1].toLowerCase().replace(/\.$/, '');
  if (!hosts.has(host) && !(host.startsWith('www.') && hosts.has(host.slice(4)))) return null;
  const path = decodeAll(m[2] ?? '/');
  if (path === null) return null;
  const p = path.replace(/\/{2,}/g, '/').toLowerCase();
  if (/^\/(?:out|go)(?:[/?#;]|$)/.test(p)) return null;
  return s;
}

function queryParams(q: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of q.split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = i < 0 ? part : part.slice(0, i);
    const v = i < 0 ? '' : part.slice(i + 1);
    try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch { /* skipped */ }
  }
  return out;
}

/** One of the app's own screens, from a path such as "/search?q=drill"; null for anything else. */
export function pushPath(v: unknown): PushTarget | null {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s || s.length > 300 || !s.startsWith('/') || s.startsWith('//') || /[\s\\]/.test(s)) return null;
  const [rawPath, rawQuery = ''] = s.split('#')[0].split('?');
  const path = rawPath.replace(/\/+$/, '') || '/';
  const params = queryParams(rawQuery);
  if (path === '/') return { kind: 'home' };
  if (path === '/search') {
    const q = cleanQuery(params.q);
    return q.length >= QUERY_MIN ? { kind: 'search', q } : null;
  }
  const w = /^\/world\/([A-Za-z]{3})$/.exec(path);
  if (w) {
    const category = /^[a-z0-9-]{1,60}$/.test(params.category ?? '') ? params.category : '';
    return { kind: 'world', key: w[1].toUpperCase(), category };
  }
  const screen = SCREENS.find(x => x === path);
  return screen ? { kind: 'screen', pathname: screen } : null;
}

/**
 * What a tapped push opens: data.path when it is one of the app's screens, else data.url when it is our own website
 * (opened in the browser), else Home. Never a retailer's link.
 */
export function pushTarget(data: unknown, extraHosts: readonly string[] = []): PushTarget {
  const d = (data && typeof data === 'object' ? data : {}) as { path?: unknown; url?: unknown };
  const inApp = pushPath(d.path);
  if (inApp) return inApp;
  const url = safePushUrl(d.url, pushHosts(extraHosts));
  return url ? { kind: 'url', url } : { kind: 'home' };
}
