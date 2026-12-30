// GWH-DAY (lessons L367; owner 23 Dec 2026, chat 1's block 14:20, idea 6): the card of the day at the top of the home page
// of gearworldhub.com (English) and gearworld.gr (Greek). The Hub has no products and no affiliate links of its own (L103),
// so the card is one product of a Gear World site, chosen by that site for the visitor's country (its /api/day-pick, the
// same choice as its own home page: price checked in the last 48 hours, in stock, with a photo, and the retailer delivers
// to the country). One site a day, in turn (London's day); when that site has no product below its RRP, the next ones are
// asked (at most DAY_TRIES sites), and an "idea of the day" (no RRP) is kept only when none has one. The card links to the
// Hub's own /pick/<site>-<id>/, which sends to the site's product page (L22, ?highlight=), so the Hub's analytics count the
// presses by path; never to /out/ or /go/. "Pick of the day" with "Below RRP", else "Idea of the day"; never "deal",
// "Προσφορά", a percentage, "Was" or "sale" (L107). The card and its style link are wrapped in the <!--GWH-BLOG--> marks
// of the home page's additions (L361), so the tools that compare the page with the file leave them out.
import { GR_PAGE_SITES } from "./gr-pages.js";
import { HUB_USER_AGENT } from "./security.js";

export const DAY_CACHE_VERSION = "20261224-l367";
export const DAY_CSS = "/day-pick.css";
export const DAY_PICK_API = "/api/day-pick";
export const DAY_TRIES = 4;
export const DAY_CACHE_SECONDS = 3600;
export const DAY_COUNTRIES = ["GB", "IE", "GR", "CY", "PL", "NL", "BE", "DE", "AT", "ES", "US"];
// The order of the sites, one a day (a site that sends nothing gives its day to the next).
export const DAY_SITES = ["tgw", "hgw", "sgw", "agw", "wgw", "mgw", "kgw", "ggw", "cgw", "vgw", "bgw", "pgw", "zgw"];
export const DAY_SITE_NAMES = {
  cgw: "Construction Gear World", mgw: "Men's Gear World", wgw: "Women's Gear World", kgw: "Kids' Gear World",
  hgw: "Home Gear World", ggw: "Garden Gear World", tgw: "Technology Gear World", agw: "Car Gear World",
  vgw: "Travel Gear World", sgw: "Sporty Gear World", bgw: "Biker Gear World", pgw: "Gaming Gear World", zgw: "Pets Gear World"
};
const PICK_PATH = /^\/pick\/([a-z]{3})-(\d{1,10})\/?$/;
const MARK = "<!--GWH-BLOG-->";
const MARK_END = "<!--/GWH-BLOG-->";
const marked = s => `${MARK}${s}${MARK_END}`;

const TEXT = {
  en: { locale: "en-GB", pick: "Pick of the day", idea: "Idea of the day", below: "Below RRP", rrp: "RRP", checked: "Price checked", at: "Sold by", see: "See it on", aria: "The product of the day" },
  el: { locale: "el-GR", pick: "Επιλογή της ημέρας", idea: "Ιδέα της ημέρας", below: "Κάτω από την προτεινόμενη τιμή", rrp: "Προτεινόμενη τιμή", checked: "Έλεγχος τιμής", at: "Πωλείται από", see: "Δείτε το στο", aria: "Το προϊόν της ημέρας" }
};

export function escHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
export function londonDay(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}
const dayNumber = day => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);
const oneLine = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// A product a site sent that the card may show: on that site's own address (never /out/ or /go/), in stock, a price, an
// https photo, checked today or yesterday (London's day: at most 48 hours ago), and for a "pick" below its RRP.
export function goodDayProduct(code, kind, p, now = Date.now()) {
  if (!p || !GR_PAGE_SITES[code]) return false;
  let u;
  try { u = new URL(String(p.product_url || "")); } catch (_) { return false; }
  if (u.protocol !== "https:" || u.hostname !== GR_PAGE_SITES[code] || /\/(out|go)\//i.test(u.pathname)) return false;
  if (!Number.isSafeInteger(Number(p.id)) || Number(p.id) <= 0) return false;
  if (String(p.stock_status || "") !== "in_stock" || !(Number(p.price) > 0) || !/^https:\/\//i.test(String(p.image_url || ""))) return false;
  if (!/^[A-Z]{3}$/.test(String(p.currency || ""))) return false;
  const today = londonDay(now);
  const yesterday = londonDay(Date.parse(`${today}T12:00:00Z`) - 86400000);
  if (![today, yesterday].includes(String(p.checked_at || ""))) return false;
  if (kind === "pick" && !(Number(p.was_price) > Number(p.price))) return false;
  return oneLine(p.product_name, 200) !== "" && oneLine(p.retailer, 80) !== "";
}

async function askDaySite(fetcher, code, cc) {
  const url = new URL(DAY_PICK_API, `https://${GR_PAGE_SITES[code]}`);
  url.searchParams.set("deliver_to", cc);
  url.searchParams.set("badges", "1");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const r = await fetcher(url.toString(), { headers: { Accept: "application/json", "User-Agent": HUB_USER_AGENT }, signal: controller.signal });
    if (!r || !r.ok) return null;
    const body = await r.json();
    const pick = body && body.pick;
    if (!pick || !["pick", "idea"].includes(pick.kind)) return null;
    return { code, kind: pick.kind, product: pick.product };
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// The card's product for a country and a day: { code, kind, product } or null. One copy per country and day, for an hour.
export async function dayPickFor(env, ctx, cc, opts = {}) {
  const country = String(cc || "").toUpperCase();
  if (!DAY_COUNTRIES.includes(country)) return null;
  const now = opts.now || Date.now();
  const day = londonDay(now);
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  const key = new Request(`https://gearworldhub.com/__day-pick-${DAY_CACHE_VERSION}-${country}-${day}`, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const kept = JSON.parse(await hit.text());
        return kept && kept.code && goodDayProduct(kept.code, kept.kind, kept.product, now) ? kept : null;
      }
    } catch (_) { /* no copy */ }
  }
  const fetcher = opts.fetcher || fetch;
  const start = dayNumber(day) % DAY_SITES.length;
  let idea = null;
  let found = null;
  for (let i = 0; i < DAY_TRIES && !found; i++) {
    const code = DAY_SITES[(start + i) % DAY_SITES.length];
    const got = await askDaySite(fetcher, code, country);
    if (!got || !goodDayProduct(code, got.kind, got.product, now)) continue;
    if (got.kind === "pick") found = got;
    else if (!idea) idea = got;
  }
  const chosen = found || idea;
  if (cache) {
    const put = cache.put(key, new Response(JSON.stringify(chosen), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${DAY_CACHE_SECONDS}` } })).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put); else await put;
  }
  return chosen;
}

function money(amount, currency, locale) {
  try { return new Intl.NumberFormat(locale, { style: "currency", currency }).format(Number(amount)); } catch (_) { return ""; }
}
function checkedDay(day, locale) {
  const t = Date.parse(`${day}T12:00:00Z`);
  if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(t));
}

export function dayCardHtml(lang, pick) {
  const t = TEXT[lang];
  if (!t || !pick || !pick.product || !GR_PAGE_SITES[pick.code]) return "";
  const p = pick.product;
  const isPick = pick.kind === "pick";
  const href = `/pick/${pick.code}-${Number(p.id)}/`;
  const price = money(p.price, p.currency, t.locale);
  if (!price) return "";
  const rrp = isPick ? money(p.was_price, p.currency, t.locale) : "";
  const site = DAY_SITE_NAMES[pick.code];
  return `<section class="gwd-card" data-gw-day="${isPick ? "pick" : "idea"}" aria-label="${escHtml(t.aria)}">`
    + `<a class="gwd-photo" href="${href}"><img src="${escHtml(p.image_url)}" alt="" width="112" height="112" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>`
    + `<div class="gwd-text"><h2 class="gwd-title">${escHtml(isPick ? t.pick : t.idea)}</h2>`
    + (isPick ? `<p class="gwd-badge">${escHtml(t.below)}</p>` : "")
    + `<p class="gwd-name"><a href="${href}" translate="no">${escHtml(oneLine(p.product_name, 110))}</a></p>`
    + `<p class="gwd-price"><strong>${escHtml(price)}</strong>${rrp ? ` <span class="gwd-rrp">${escHtml(t.rrp)} ${escHtml(rrp)}</span>` : ""}</p>`
    + `<p class="gwd-facts">${escHtml(t.at)} <span translate="no">${escHtml(oneLine(p.retailer, 80))}</span> · ${escHtml(t.checked)} ${escHtml(checkedDay(p.checked_at, t.locale))}</p></div>`
    + `<p class="gwd-actions"><a class="gwd-btn" href="${href}">${escHtml(t.see)} <span translate="no">${escHtml(site)}</span></a></p>`
    + `</section>`;
}

export const DAY_STYLE = `.gwd-card{display:grid;grid-template-columns:112px minmax(0,1fr);gap:10px 14px;align-items:start;margin:12px 0 0;padding:14px;background:#fff;color:#111a28;border:1px solid #dde3ea;border-bottom:5px solid var(--accent,#f2b84b);border-radius:12px;text-align:left;}
.gwd-photo img{display:block;width:112px;height:112px;object-fit:contain;background:#fff;border-radius:8px;}
.gwd-title{margin:0 0 4px;font-size:18px;line-height:1.2;color:#111a28;}
.gwd-badge{display:inline-block;margin:0 0 6px;padding:2px 10px;border-radius:999px;background:var(--accent,#f2b84b);color:#111a28;font-weight:700;font-size:13px;}
.gwd-name{margin:0 0 4px;font-weight:700;line-height:1.3;}
.gwd-name a{color:#111a28;}
.gwd-price{margin:0;font-size:20px;}
.gwd-rrp{font-size:13px;color:#4b5666;font-weight:600;}
.gwd-facts{margin:4px 0 0;font-size:13px;color:#4b5666;}
.gwd-actions{grid-column:1/-1;margin:0;}
.gwd-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 18px;border-radius:8px;background:var(--accent,#f2b84b);color:#111a28;font-weight:700;text-decoration:none;max-width:100%;}
.gwd-btn:hover,.gwd-btn:focus-visible{filter:brightness(1.05);text-decoration:underline;}
@media (min-width:700px){.gwd-card{grid-template-columns:140px minmax(0,1fr);}.gwd-photo img{width:140px;height:140px;}.gwd-actions{grid-column:2;}}
`;

// Where the card goes: on gearworld.gr after the blog card (L362: the blog right under the search), else right under the
// search box's message line; on gearworldhub.com right under the search box's message line. null: not the page we know.
const SEARCH_LINE = '<div class="search-message" id="searchMessage" aria-live="polite"></div>';
export function dayInsertAt(html, lang) {
  const text = String(html ?? "");
  if (lang === "el") {
    const blog = text.indexOf('data-gw-blog-home="el"');
    if (blog >= 0) {
      const end = text.indexOf(MARK_END, blog);
      if (end >= 0) return end + MARK_END.length;
    }
  }
  const line = text.indexOf(SEARCH_LINE);
  return line >= 0 ? line + SEARCH_LINE.length : -1;
}
export function dayHomeHtml(html, lang, pick) {
  const text = String(html ?? "");
  const card = dayCardHtml(lang, pick);
  if (!card) return text;
  const at = dayInsertAt(text, lang);
  if (at < 0 || !text.includes("</head>")) return text;
  const withCard = text.slice(0, at) + marked(card) + text.slice(at);
  return withCard.replace("</head>", () => marked(`<link rel="stylesheet" href="${DAY_CSS}?v=${DAY_CACHE_VERSION}">`) + "</head>");
}

// /pick/<site>-<id>/: to the site's product page through its ?highlight= (L22), with the language of gearworld.gr. Any
// other site code or id: the home page. Never kept by a cache, never indexed.
export function dayPickRedirect(request, isGr, browseFor = "") {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  if (url.pathname === DAY_CSS) {
    return new Response(request.method === "HEAD" ? null : DAY_STYLE, {
      headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" }
    });
  }
  if (!url.pathname.startsWith("/pick/")) return null;
  const m = PICK_PATH.exec(url.pathname);
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "strict-origin-when-cross-origin" };
  if (!m || !GR_PAGE_SITES[m[1]] || !(Number(m[2]) > 0)) return new Response(null, { status: 302, headers: { ...headers, Location: "/" } });
  const to = new URL("/", `https://${GR_PAGE_SITES[m[1]]}`);
  to.searchParams.set("highlight", String(Number(m[2])));
  // L375: the site records the buttons of this page as clicks from the Hub ("(hub)").
  to.searchParams.set("via", "hub");
  if (isGr) to.searchParams.set("lang", "el-GR");
  // L399: a visitor of gearworld.gr from abroad opens the page in the Greek view (?for=gr), with price and shop button.
  if (/^[a-z]{2}$/.test(String(browseFor || ""))) to.searchParams.set("for", String(browseFor));
  return new Response(null, { status: 302, headers: { ...headers, Location: to.toString() } });
}
