// GWH-PUSH (lessons L373; the owner's decisions of 23-24 Dec 2026: web push from Sat 26/12, up to 2 a week to begin with,
// only for whoever presses «Θέλω ειδοποιήσεις» / "Yes, notify me": one «Επιλογή της εβδομάδας» and one reminder of a name
// day or a big day; chat 5's app 1.0.9 registers its Expo token here).
//
// What the Hub keeps, in the D1 table push_subscriptions (migrations/0006_push.sql): the push address the browser or the
// phone gives (a browser's push service URL with its two keys, or the app's ExponentPushToken), the language, the country,
// the topics and the dates. Nothing else, no IP address. A browser address that its push service calls gone (404, 410) and
// an app token that Expo calls DeviceNotRegistered are deleted.
//
//   GET  /api/push/key          the public VAPID key (Worker secret VAPID_PUBLIC_KEY), or 404 while it is not set
//   POST /api/push/subscribe    a browser: {endpoint, keys: {p256dh, auth}, lang, topics?}       (our pages only)
//   POST /api/push/unsubscribe  a browser: {endpoint}                                            (ok when unknown)
//   POST /api/push/register     the app: {token, platform, locale, country, timeZone, topics, appVersion}
//   POST /api/push/unregister   the app: {token}                                                 (ok when unknown)
//   POST /api/push/send         the owner's tool only (Bearer PUSH_ADMIN_TOKEN): a plan with dry_run, else one page sent
//
// Only a 2xx {"ok":true} means done for the app (its contract, block of chat 5, 24/12/2026); while the table or the keys
// are not there the answer is 503, and the app simply tries again the next time it opens.
// Sending: RFC 8291 (aes128gcm, Message Encryption for Web Push) and RFC 8292 (VAPID), with WebCrypto only; the
// test of tests/worker/gwh-push.test.mjs repeats the example of RFC 8291 Appendix A byte for byte.

export const PUSH_TOPICS = Object.freeze(["articles", "gifts", "news", "campaigns"]);
export const PUSH_TITLE_MAX = 40;
export const PUSH_BODY_MAX = 100;
export const PUSH_PAGE_MAX = 40; // subscriptions sent per call of /api/push/send (the tool asks page after page)
export const PUSH_SUBJECT = "https://gearworldgroup.com/";
export const PUSH_CSS = "/push.css";
export const PUSH_JS = "/gw-push.js";
export const PUSH_SW = "/sw.js";
export const PUSH_CACHE_VERSION = "20261228-l384";
const EXPO_SEND = "https://exp.host/--/api/v2/push/send";
const OUR_HOSTS = new Set(["gearworldhub.com", "www.gearworldhub.com", "gearworld.gr", "www.gearworld.gr"]);
// The push services of the browsers (Chrome/Edge/Opera/Samsung: FCM; Firefox: Mozilla; Safari: Apple; old Edge: WNS).
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_\-]{10,120}\]$/;
// The words the sites and social never use (lessons L107), also in a notification.
const BANNED = /\b(shop|shopping|cart|buy now|uk retailers|official|partner|sale|lowest price|was £)\b|save \d+ ?%|\d+ ?% off/i;

// --- small helpers -------------------------------------------------------------------------------------------------
const enc = new TextEncoder();
export function b64u(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(text) {
  const t = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
  });
}
function nowIso() { return new Date().toISOString(); }
function clean(value, max) { return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max); }
function cleanTopics(list) {
  const picked = Array.isArray(list) ? PUSH_TOPICS.filter(t => list.includes(t)) : [];
  return picked.length ? picked : [];
}
function safeEqual(a, b) {
  const x = enc.encode(String(a || ""));
  const y = enc.encode(String(b || ""));
  if (!x.length || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// --- RFC 8291: the encrypted body of one web push message ------------------------------------------------------------
// subscription: {p256dh, auth} (base64url, as the browser gives them). test: {asPrivateJwk, salt} to repeat RFC 8291 A.
export async function encryptWebPush(payload, subscription, test = null) {
  const uaPublic = unb64u(subscription.p256dh);
  const authSecret = unb64u(subscription.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4 || authSecret.length !== 16) throw new Error("bad subscription keys");
  let asPrivate;
  let asPublic;
  if (test && test.asPrivateJwk) {
    asPrivate = await crypto.subtle.importKey("jwk", test.asPrivateJwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const { d, ...pub } = test.asPrivateJwk;
    asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", await crypto.subtle.importKey("jwk", { ...pub, key_ops: [] }, { name: "ECDH", namedCurve: "P-256" }, true, [])));
  } else {
    const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    asPrivate = pair.privateKey;
    asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  }
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPrivate, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = test && test.salt ? unb64u(test.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(typeof payload === "string" ? enc.encode(payload) : payload, new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plain));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

// --- RFC 8292: the VAPID header of one push service ------------------------------------------------------------------
export async function vapidHeader(endpoint, env, nowSeconds = Math.floor(Date.now() / 1000)) {
  const jwk = JSON.parse(String(env.VAPID_PRIVATE_JWK || "{}"));
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: PUSH_SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${claims}`)));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${String(env.VAPID_PUBLIC_KEY || "")}`;
}

// --- checks of what comes in -----------------------------------------------------------------------------------------
export function validEndpoint(endpoint) {
  try {
    const u = new URL(String(endpoint || ""));
    return u.protocol === "https:" && PUSH_HOSTS.test(u.hostname) && String(endpoint).length <= 1000;
  } catch (_) { return false; }
}
export function validLang(value) { return /^[a-z]{2}(-[A-Z]{2})?$/.test(String(value || "")); }
export function ourLink(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" && OUR_HOSTS.has(u.hostname) && !/^\/(out|go)(\/|$)/i.test(u.pathname);
  } catch (_) { return false; }
}
// A message the owner's tool wants to send: the limits of the plan block (title up to 40, text up to 100, a page of ours).
export function checkMessage(m) {
  const problems = [];
  const title = String((m && m.title) || "").trim();
  const body = String((m && m.body) || "").trim();
  if (!title || [...title].length > PUSH_TITLE_MAX) problems.push(`title: 1-${PUSH_TITLE_MAX} characters`);
  if (!body || [...body].length > PUSH_BODY_MAX) problems.push(`body: 1-${PUSH_BODY_MAX} characters`);
  if (!ourLink(m && m.url)) problems.push("url: a page of gearworldhub.com or gearworld.gr, never /out/ or /go/");
  if (!PUSH_TOPICS.includes(String((m && m.topic) || ""))) problems.push(`topic: one of ${PUSH_TOPICS.join(", ")}`);
  if (BANNED.test(`${title} ${body}`)) problems.push("words of lessons L107 (shop, sale, % off ...)");
  return problems;
}

async function readJson(request, max = 4096) {
  const type = String(request.headers.get("Content-Type") || "");
  if (!/^application\/json/i.test(type)) return null;
  const text = await request.text();
  if (text.length > max) return null;
  try { const v = JSON.parse(text); return v && typeof v === "object" ? v : null; } catch (_) { return null; }
}
async function tableReady(db) {
  if (!db) return false;
  try {
    const row = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'push_subscriptions'").first();
    return Boolean(row);
  } catch (_) { return false; }
}
function fromOurPage(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return OUR_HOSTS.has(new URL(origin).hostname); } catch (_) { return false; }
}

async function upsert(db, row) {
  const now = nowIso();
  await db.prepare(
    "INSERT INTO push_subscriptions (kind, endpoint, p256dh, auth, lang, country, topics, platform, app_version, time_zone, site, created_at, updated_at, fails) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0) " +
    "ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, country = excluded.country, " +
    "topics = excluded.topics, platform = excluded.platform, app_version = excluded.app_version, time_zone = excluded.time_zone, " +
    "site = excluded.site, updated_at = excluded.updated_at, fails = 0"
  ).bind(row.kind, row.endpoint, row.p256dh || "", row.auth || "", row.lang, row.country, row.topics, row.platform || "",
    row.appVersion || "", row.timeZone || "", row.site || "", now, now).run();
}

// --- the routes ------------------------------------------------------------------------------------------------------
export async function handlePush(request, env, ctx) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/push/")) return null;
  const db = env && env.gear_world_registry;
  const route = url.pathname.slice("/api/push/".length).replace(/\/$/, "");
  if (route === "key") {
    if (request.method !== "GET" && request.method !== "HEAD") return json({ ok: false, error: "method" }, 405);
    // No database read here: every home page asks it. Without the table a subscription answers 503 instead.
    const key = String((env && env.VAPID_PUBLIC_KEY) || "");
    if (!/^B[A-Za-z0-9_-]{86}$/.test(key)) return json({ ok: false, error: "not_ready" }, 404);
    const r = json({ ok: true, key });
    r.headers.set("Cache-Control", "public, max-age=3600");
    return r;
  }
  if (!["subscribe", "unsubscribe", "register", "unregister", "send"].includes(route)) return json({ ok: false, error: "not_found" }, 404);
  if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);
  if (route === "send") return handleSend(request, env, ctx, db);
  if (!(await tableReady(db))) return json({ ok: false, error: "not_ready" }, 503);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "bad_request" }, 400);

  if (route === "subscribe" || route === "unsubscribe") {
    // A browser subscribes only from a page of ours (its Origin); the push address must be a browser push service.
    if (!fromOurPage(request)) return json({ ok: false, error: "origin" }, 403);
    const endpoint = String(body.endpoint || "");
    if (!validEndpoint(endpoint)) return json({ ok: false, error: "endpoint" }, 400);
    if (route === "unsubscribe") {
      await db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND kind = 'web'").bind(endpoint).run();
      return json({ ok: true });
    }
    const keys = body.keys || {};
    let p256dh;
    let auth;
    try { p256dh = unb64u(keys.p256dh); auth = unb64u(keys.auth); } catch (_) { return json({ ok: false, error: "keys" }, 400); }
    if (p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) return json({ ok: false, error: "keys" }, 400);
    const host = new URL(request.headers.get("Origin")).hostname.replace(/^www\./, "");
    const gr = host === "gearworld.gr";
    const lang = validLang(body.lang) ? String(body.lang) : gr ? "el-GR" : "en-GB";
    const country = gr ? (String((request.cf && request.cf.country) || "").toUpperCase() === "CY" ? "CY" : "GR")
      : String((request.cf && request.cf.country) || "").toUpperCase().slice(0, 2);
    // L384: «replaces» = the old address of this browser (the service worker's pushsubscriptionchange, or a page that
    // found its address unknown here): the new one keeps the old one's language, country and topics, and the old goes.
    const replaces = validEndpoint(body.replaces) && String(body.replaces) !== endpoint ? String(body.replaces) : "";
    const prev = replaces ? await db.prepare("SELECT lang, country, topics FROM push_subscriptions WHERE endpoint = ? AND kind = 'web'").bind(replaces).first() : null;
    // «known»: was this address already here? A page that sends an old address learns that we lost it (the push service
    // said 404/410) and makes a new one by itself, with no box and no question (L384).
    // A daily check of a known address sends no language: the row keeps its own language, country and topics.
    const row = await db.prepare("SELECT lang, country, topics FROM push_subscriptions WHERE endpoint = ? AND kind = 'web'").bind(endpoint).first();
    const known = !!row;
    const from = !validLang(body.lang) ? (row || prev) : null;
    const topics = cleanTopics(body.topics);
    await upsert(db, { kind: "web", endpoint, p256dh: b64u(p256dh), auth: b64u(auth),
      lang: from && validLang(from.lang) ? String(from.lang) : lang, country: from && from.country ? String(from.country) : country,
      topics: topics.length ? topics.join(",") : (from && from.topics ? String(from.topics) : PUSH_TOPICS.join(",")), site: host });
    if (replaces) await db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND kind = 'web'").bind(replaces).run();
    return json({ ok: true, known });
  }

  // The app (chat 5's contract): X-GW-Client gear-world-app/<version>, an Expo token, the whole list of topics.
  if (!/^gear-world-app\/[0-9][0-9A-Za-z.\-]{0,19}$/.test(String(request.headers.get("X-GW-Client") || ""))) return json({ ok: false, error: "client" }, 403);
  const token = String(body.token || "");
  if (!EXPO_TOKEN.test(token)) return json({ ok: false, error: "token" }, 400);
  if (route === "unregister") {
    await db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND kind = 'expo'").bind(token).run();
    return json({ ok: true });
  }
  const platform = ["android", "ios"].includes(String(body.platform)) ? String(body.platform) : "";
  if (!platform) return json({ ok: false, error: "platform" }, 400);
  const topics = cleanTopics(body.topics);
  if (!topics.length) return json({ ok: false, error: "topics" }, 400);
  await upsert(db, {
    kind: "expo", endpoint: token, lang: validLang(body.locale) ? String(body.locale) : "en-GB",
    country: /^[A-Z]{2}$/.test(String(body.country || "")) ? String(body.country) : "", topics: topics.join(","), platform,
    appVersion: clean(body.appVersion, 20), timeZone: clean(body.timeZone, 64), site: "app"
  });
  return json({ ok: true });
}

// --- sending (the owner's tool only) ---------------------------------------------------------------------------------
async function handleSend(request, env, ctx, db) {
  const auth = String(request.headers.get("Authorization") || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!env || !env.PUSH_ADMIN_TOKEN || !safeEqual(token, env.PUSH_ADMIN_TOKEN)) return json({ ok: false, error: "forbidden" }, 403);
  if (!(await tableReady(db))) return json({ ok: false, error: "not_ready" }, 503);
  const m = await readJson(request, 8192);
  if (!m) return json({ ok: false, error: "bad_request" }, 400);
  const problems = checkMessage(m);
  if (problems.length) return json({ ok: false, error: "message", problems }, 400);
  const where = ["(',' || topics || ',') LIKE ?"];
  const binds = [`%,${m.topic},%`];
  const langs = Array.isArray(m.langs) ? m.langs.filter(validLang) : [];
  const countries = Array.isArray(m.countries) ? m.countries.filter(c => /^[A-Z]{2}$/.test(String(c))) : [];
  const kinds = Array.isArray(m.kinds) ? m.kinds.filter(k => k === "web" || k === "expo") : [];
  // A filter that is sent must hold only valid values (L387): an empty, broken or wrongly typed list would otherwise
  // mean "everyone", and a notification that has gone out cannot be called back.
  for (const [name, list] of [["langs", langs], ["countries", countries], ["kinds", kinds]]) {
    if (m[name] === undefined) continue;
    if (!Array.isArray(m[name]) || !list.length || list.length !== m[name].length) return json({ ok: false, error: "filter", problems: [`${name}: a list of valid values`] }, 400);
  }
  if (langs.length) { where.push(`lang IN (${langs.map(() => "?").join(",")})`); binds.push(...langs); }
  if (countries.length) { where.push(`country IN (${countries.map(() => "?").join(",")})`); binds.push(...countries); }
  if (kinds.length) { where.push(`kind IN (${kinds.map(() => "?").join(",")})`); binds.push(...kinds); }
  const sql = where.join(" AND ");
  if (m.dry_run) {
    const rows = (await db.prepare(`SELECT kind, lang, country, COUNT(*) AS n FROM push_subscriptions WHERE ${sql} GROUP BY kind, lang, country ORDER BY n DESC`).bind(...binds).all()).results || [];
    return json({ ok: true, dry_run: true, total: rows.reduce((n, r) => n + Number(r.n), 0), groups: rows });
  }
  if (!/^B[A-Za-z0-9_-]{86}$/.test(String(env.VAPID_PUBLIC_KEY || "")) || !env.VAPID_PRIVATE_JWK) return json({ ok: false, error: "keys" }, 503);
  const afterId = Math.max(0, Number(m.after_id) || 0);
  const page = ((await db.prepare(`SELECT id, kind, endpoint, p256dh, auth FROM push_subscriptions WHERE ${sql} AND id > ? ORDER BY id LIMIT ?`)
    .bind(...binds, afterId, PUSH_PAGE_MAX).all()).results) || [];
  const message = { title: String(m.title).trim(), body: String(m.body).trim(), url: String(m.url), tag: clean(m.id || m.topic, 40) };
  const result = { ok: true, sent: 0, removed: 0, failed: 0, next_after_id: page.length === PUSH_PAGE_MAX ? page[page.length - 1].id : null };
  const gone = [];
  const failed = [];
  const web = page.filter(r => r.kind === "web");
  const expo = page.filter(r => r.kind === "expo");
  const payload = JSON.stringify(message);
  for (const row of web) {
    try {
      const bodyBytes = await encryptWebPush(payload, row);
      const res = await fetch(row.endpoint, {
        method: "POST",
        headers: { "Authorization": await vapidHeader(row.endpoint, env), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": "86400", "Urgency": "normal" },
        body: bodyBytes
      });
      if (res.status === 404 || res.status === 410) gone.push(row.id);
      else if (res.ok) result.sent++;
      else failed.push(row.id);
    } catch (_) { failed.push(row.id); }
  }
  if (expo.length) {
    const data = { kind: "push", url: message.url };
    const channelId = m.topic === "campaigns" ? "gw-campaigns" : "gw-topics";
    try {
      const res = await fetch(EXPO_SEND, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(expo.map(r => ({ to: r.endpoint, title: message.title, body: message.body, data, channelId, sound: m.topic === "campaigns" ? null : "default" })))
      });
      const answer = await res.json().catch(() => ({}));
      const tickets = Array.isArray(answer && answer.data) ? answer.data : [];
      expo.forEach((r, i) => {
        const t = tickets[i] || {};
        if (t.status === "ok") result.sent++;
        else if (t.details && t.details.error === "DeviceNotRegistered") gone.push(r.id);
        else failed.push(r.id);
      });
    } catch (_) { failed.push(...expo.map(r => r.id)); }
  }
  for (const id of gone) await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(id).run();
  for (const id of failed) await db.prepare("UPDATE push_subscriptions SET fails = fails + 1 WHERE id = ?").bind(id).run();
  result.removed = gone.length;
  result.failed = failed.length;
  return json(result);
}

// --- the card on the home pages of gearworldhub.com and gearworld.gr ---------------------------------------------------
// Hidden until push.js has checked that the browser can do it and the Hub has its key; nothing is asked before a press.
// L384 (owner, 27 Dec 2026): no «Stop» or «Done» on the card. After a yes the whole card goes, and «Stop notifications»
// is in the Hub's Settings (public/index.html, public/my-list/index.html, texts in public/hub-look.js).
const TEXT = {
  en: { h: "Get our weekly pick", p: "Up to 2 notifications a week: the pick of the week and the big days. Stop any time in Settings.", yes: "Yes, notify me",
    blocked: "Notifications are off for this site in your browser. To allow them, tap the icon to the left of the address, then Notifications.",
    error: "That did not work. Please try again later." },
  el: { h: "Ειδοποιήσεις Gear World", p: "Έως 2 την εβδομάδα: η επιλογή της εβδομάδας και οι μεγάλες μέρες. Τις σταματάς όποτε θέλεις από τις Ρυθμίσεις.", yes: "Θέλω ειδοποιήσεις",
    blocked: "Οι ειδοποιήσεις είναι κλειστές για αυτή τη σελίδα στον browser. Για να τις ανοίξεις, πάτα το εικονίδιο αριστερά από τη διεύθυνση και μετά «Ειδοποιήσεις».",
    error: "Δεν έγινε. Δοκίμασε ξανά αργότερα." }
};
const MARK = "<!--GWH-BLOG-->";
const MARK_END = "<!--/GWH-BLOG-->";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function pushCardHtml(lang) {
  const t = TEXT[lang === "el" ? "el" : "en"];
  const data = Object.entries({ blocked: t.blocked, error: t.error, lang: lang === "el" ? "el-GR" : "" })
    .map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
  return `<section class="gwp-card" data-gw-push hidden${data} aria-labelledby="gwp-h"><h2 id="gwp-h">${esc(t.h)}</h2><p class="gwp-text">${esc(t.p)}</p>` +
    `<p class="gwp-actions"><button type="button" class="gwp-yes">${esc(t.yes)}</button></p><p class="gwp-state" aria-live="polite"></p></section>`;
}
// After the day card (L367) when there is one, else where the day card would go (the line under the search).
export function pushHomeHtml(html, lang, insertAt) {
  const text = String(html ?? "");
  // L386 (28 Dec 2026): only the card itself counts as «already there». The «Stop notifications» part of Settings
  // (data-gw-push-settings, L384) is in public/index.html, and the old test «data-gw-push» took it for the card, so
  // the live home page had no card and no script from 18:26 to the next release.
  if (/data-gw-push[\s>]/.test(text)) return text;
  const day = text.indexOf("gwd-card");
  let at = -1;
  if (day >= 0) {
    const end = text.indexOf(MARK_END, day);
    if (end >= 0) at = end + MARK_END.length;
  }
  if (at < 0) at = insertAt(text, lang);
  if (at < 0 || !text.includes("</head>") || !text.includes("</body>")) return text;
  const out = text.slice(0, at) + MARK + pushCardHtml(lang) + MARK_END + text.slice(at);
  return out
    .replace("</head>", () => `${MARK}<link rel="stylesheet" href="${PUSH_CSS}?v=${PUSH_CACHE_VERSION}">${MARK_END}</head>`)
    .replace("</body>", () => `${MARK}<script src="${PUSH_JS}?v=${PUSH_CACHE_VERSION}" defer></script>${MARK_END}</body>`);
}

export const PUSH_STYLE = `.gwp-card{max-width:760px;margin:14px auto;padding:14px 16px;border:1px solid #c9d6e6;border-radius:12px;background:#f5f9ff;color:#14213d}
.gwp-card[hidden]{display:none}.gwp-card h2{margin:0 0 4px;font-size:1.05rem}.gwp-text{margin:0 0 10px;font-size:.95rem;line-height:1.4}
.gwp-actions{margin:0}.gwp-card button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#1d4ed8;color:#fff;font-weight:600;font-size:1rem;cursor:pointer}
.gwp-state{margin:8px 0 0;font-size:.9rem}
@media (prefers-color-scheme:dark){.gwp-card{background:#0f1b2d;border-color:#2c4363;color:#e8eef7}}
@media print{.gwp-card{display:none}}`;

// The page script (served at /gw-push.js) and the service worker (at /sw.js, so its scope is the whole site). Both come
// from this file, not from public/, so a release carries them with the server code.
// L384 (owner, 27 Dec 2026): only a yes makes the card go: after the yes the whole card goes, and it never shows again in
// this browser, not even for a moment (it stays hidden until these checks are done); with the permission there the
// address is kept alive quietly (a new one when the browser has none or we lost it), with no card and no question.
// Everyone else keeps the card, «in case they want to press it again» (owner): a closed question, «Block» (no message;
// a press after it says where to allow it, as the browser cannot ask again) and «Stop notifications» in Settings (the
// card comes back; a new yes needs no question). All in this browser only (localStorage "gwh-push": "yes" or
// "stopped", "gwh-push-day": the day of the last quiet check), never a cookie.
export const PUSH_CLIENT_JS = `(function () {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
  var box = document.querySelector("[data-gw-push]");
  var set = document.querySelector("[data-gw-push-settings]");
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function today() { return new Date().toISOString().slice(0, 10); }
  function lang() { return (box && box.getAttribute("data-lang")) || navigator.language || ""; }
  function key(b64) {
    var s = (b64 + "===".slice((b64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(s), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function post(path, body) {
    return fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : { ok: false }; });
  }
  function save(sub, replaces, quiet) {
    var j = sub.toJSON(), body = { endpoint: j.endpoint, keys: j.keys };
    if (!quiet) body.lang = lang();
    if (replaces) body.replaces = replaces;
    return post("/api/push/subscribe", body);
  }
  function registration() {
    return navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(function () { return navigator.serviceWorker.ready; });
  }
  function fresh(reg, k, old) {
    var gone = old ? old.endpoint : "";
    return (old ? old.unsubscribe().catch(function () {}) : Promise.resolve())
      .then(function () { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(k) }); })
      .then(function (sub) { return save(sub, gone, !!gone).then(function (a) { if (!a || !a.ok) throw new Error("save"); put("gwh-push-day", today()); return sub; }); });
  }
  // With the permission there: keep this browser's address alive, quietly, at most once a day.
  function keep(k) {
    return registration().then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (!sub || (sub.expirationTime && sub.expirationTime < Date.now())) return fresh(reg, k, sub);
        if (get("gwh-push-day") === today()) return sub;
        return save(sub, "", true).then(function (a) {
          if (a && a.ok && a.known === false) return fresh(reg, k, sub);
          if (a && a.ok) put("gwh-push-day", today());
          return sub;
        });
      });
    });
  }
  function card(k) {
    // The box, for everyone who does not have a yes in this browser now: a first visit, a closed or refused
    // question, «Block», or «Stop notifications» (owner, 27 Dec 2026: «it stays there in case they want it again»).
    if (!box) return;
    var state = box.querySelector(".gwp-state"), yes = box.querySelector(".gwp-yes");
    state.textContent = "";
    box.hidden = false;
    if (yes.getAttribute("data-on")) return;
    yes.setAttribute("data-on", "1");
    yes.addEventListener("click", function () {
      yes.disabled = true;
      state.textContent = "";
      var before = Notification.permission;
      (before === "granted" ? Promise.resolve("granted") : Notification.requestPermission()).then(function (p) {
        // «Block» earlier: the browser cannot ask again, so the box says where to allow it (only after a press).
        if (p === "denied") { if (before === "denied") state.textContent = box.getAttribute("data-blocked"); return null; }
        if (p !== "granted") return null;
        return registration().then(function (reg) {
          return reg.pushManager.getSubscription().then(function (old) { return fresh(reg, k, old); });
        }).then(function (sub) { put("gwh-push", "yes"); box.hidden = true; settings(sub, k); });
      }).catch(function () { state.textContent = box.getAttribute("data-error"); }).then(function () { yes.disabled = false; });
    });
  }
  function settings(sub, k) {
    if (!set) return;
    var stop = set.querySelector("[data-gw-push-stop]"), done = set.querySelector("[data-gw-push-done]"), error = set.querySelector("[data-gw-push-error]");
    set.hidden = false; stop.hidden = false; done.hidden = true; error.hidden = true;
    stop.onclick = function () {
      stop.disabled = true;
      var endpoint = sub.endpoint;
      sub.unsubscribe().catch(function () {}).then(function () { return post("/api/push/unsubscribe", { endpoint: endpoint }); })
        .then(function (a) {
          if (!a || !a.ok) throw new Error("stop");
          // «stopped»: no quiet new address any more, and the box is back for a new yes.
          put("gwh-push", "stopped"); stop.hidden = true; error.hidden = true; done.hidden = false;
          card(k);
        })
        .catch(function () { error.hidden = false; })
        .then(function () { stop.disabled = false; });
    };
  }
  fetch("/api/push/key", { credentials: "omit" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
    if (!k || !k.key) return;
    // Only a yes hides the box: the permission is there and «Stop notifications» was not pressed.
    if (Notification.permission === "granted" && get("gwh-push") !== "stopped") {
      keep(k.key).then(function (sub) { put("gwh-push", "yes"); settings(sub, k.key); }).catch(function () { card(k.key); });
      return;
    }
    card(k.key);
  }).catch(function () {});
})();
`;

export const PUSH_SW_JS = `// Gear World notifications (L373): shows what the Hub sends and opens only pages of gearworldhub.com and gearworld.gr.
var OURS = ["gearworldhub.com", "www.gearworldhub.com", "gearworld.gr", "www.gearworld.gr"];
function safe(url) {
  try {
    var u = new URL(url, self.location.origin);
    if (u.protocol === "https:" && OURS.indexOf(u.hostname) >= 0 && !/^\\/(out|go)(\\/|$)/i.test(u.pathname)) return u.href;
  } catch (e) {}
  return self.location.origin + "/";
}
self.addEventListener("push", function (event) {
  var m = {};
  try { m = event.data ? event.data.json() : {}; } catch (e) { m = {}; }
  var title = String(m.title || "Gear World").slice(0, 60);
  event.waitUntil(self.registration.showNotification(title, {
    body: String(m.body || "").slice(0, 160), tag: String(m.tag || "gear-world"), data: { url: safe(m.url) }
  }));
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = safe(event.notification.data && event.notification.data.url);
  event.waitUntil(self.clients.openWindow(url));
});
// L384: when the browser changes or loses the address, a new one is written by itself (no card, no question); it keeps
// the old one's language, country and topics on the Hub («replaces»), and the old one is deleted there.
function b64key(b64) {
  var s = (b64 + "===".slice((b64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  var raw = atob(s), out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
self.addEventListener("pushsubscriptionchange", function (event) {
  var old = event.oldSubscription;
  var gone = old && old.endpoint ? old.endpoint : "";
  var next = event.newSubscription ? Promise.resolve(event.newSubscription)
    : fetch("/api/push/key", { credentials: "omit" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
        if (!k || !k.key) throw new Error("key");
        return self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64key(k.key) });
      });
  event.waitUntil(next.then(function (sub) {
    var j = sub.toJSON(), body = { endpoint: j.endpoint, keys: j.keys };
    if (gone) body.replaces = gone;
    return fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "omit" });
  }).catch(function () {}));
});
`;

// The three files above, from the Worker: GET /push.css, /gw-push.js, /sw.js. Anything else: null.
export function pushAsset(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const path = new URL(request.url).pathname;
  const files = {
    [PUSH_CSS]: ["text/css; charset=utf-8", PUSH_STYLE, "public, max-age=86400"],
    [PUSH_JS]: ["application/javascript; charset=utf-8", PUSH_CLIENT_JS, "public, max-age=86400"],
    [PUSH_SW]: ["application/javascript; charset=utf-8", PUSH_SW_JS, "no-cache"]
  };
  const f = files[path];
  if (!f) return null;
  return new Response(request.method === "HEAD" ? null : f[1], { headers: { "Content-Type": f[0], "Cache-Control": f[2], "X-Content-Type-Options": "nosniff" } });
}
