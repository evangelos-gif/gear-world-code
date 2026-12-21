// GWH-GR-PAGES (lessons L302, Manager → 4, 11 Dec 2026, approved by the owner): Greek pages of gearworld.gr for Google.
// The 13 sites show Google only English, so the Greek pages for Search live on gearworld.gr:
//   /video/            «Είδες στο βίντεο;» — the products of the Greek posts of the newest week (GR gives the list
//                      every Sunday in the plan); /video/<Monday YYYY-MM-DD>/ keeps every older week.
//   /dora/<name>/      «Δώρο για τη γιορτή του …» — 8-12 products from retailers that deliver to Greece.
// Every product is read live from its own Gear World site (GET /api/products?ids=, L302, for the Greek view
// ?deliver_to=GR) and shown only when it delivers to Greece, in euros, in stock, with the day its price was checked
// («τιμή ελέγχου»). A product that is gone is replaced, when the list gives a search (q), by the first product of the same
// site that matches it, delivers to Greece and fits the price range; otherwise it is left out. Every card opens the
// product's page on its site in Greek (?lang=el), never /out/ or /go/ (the Hub has no affiliate links, L22). The
// commission is said once, in the footer (L300). The texts and the products are GR's; nothing here is made up.
import { HUB_USER_AGENT } from "./security.js";
import { photosBlocked } from "./photos-blocked.js";
import { GR_VIDEO_WEEKS_LIST, GR_GIFT_PAGES_LIST } from "./gr-lists.js";

export const GR_PAGES_ORIGIN = "https://gearworld.gr";
// The 13 Gear World sites a list may name (code: domain).
export const GR_PAGE_SITES = {
  cgw: "constructiongearworld.com", mgw: "mensgearworld.com", wgw: "womensgearworld.com", kgw: "kidsgearworld.com",
  hgw: "homegearworld.com", ggw: "gardengearworld.com", tgw: "technologygearworld.com", agw: "cargearworld.com",
  vgw: "travelgearworld.com", sgw: "sportygearworld.com", bgw: "bikergearworld.com", pgw: "gaminggearworld.com",
  zgw: "petsgearworld.com"
};
export const GR_GIFT_MIN = 8;
export const GR_GIFT_MAX = 12;
// 48 (13 Dec 2026): GR's week of 14-20 Dec has 42 products (videos, Stories, the PlayStation of Wednesday).
export const GR_VIDEO_MAX = 48;

// ---- The lists (GR writes them in the plan; chat 4 copies them here) ----
// A week of «Είδες στο βίντεο»: week = the Monday of that week (YYYY-MM-DD); intro = GR's sentence (optional); items =
// [{ site: "wgw", id: 84882, q: "δερμάτινα γάντια", max: 60, min: 20, sub: "Gloves" }] newest post first (q, max, min and
// sub only for a replacement: GR's words, the price range, and the subcategory a replacement must have, GR 11 Dec).
// The lists themselves are in gr-lists.js.
export const GR_VIDEO_WEEKS = GR_VIDEO_WEEKS_LIST;
// A name-day page: slug (Latin letters, the address), name (as in the title, genitive: «Βασίλη»), day (as said in Greek:
// «1 Ιανουαρίου»), title, description (≤ 155 characters, for Google), intro (GR's own text, not a translation) and
// 8-12 items as above; optional h1 (the heading, when the title says more, e.g. the date), choose (GR's tips, «Πώς να
// διαλέξεις») and wishes (GR's wishes; «Για τη Βασιλική: «…»» keeps its label, the copy button copies the wish only).
// A page with no intro or fewer than 8 items is not published (no address, not in the map).
export const GR_GIFT_PAGES = GR_GIFT_PAGES_LIST;

// ---- Helpers ----
const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
export function deliversToGreece(list) {
  const codes = (Array.isArray(list) ? list : []).map(c => String(c || "").trim().toUpperCase());
  return codes.includes("GR") || codes.includes("WORLD") || (codes.includes("EU") && EU.has("GR"));
}
export function escHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[ch]);
}
// 12.9 -> «12,90 €» (Greek: comma for decimals, dot for thousands, € after the number).
export function euro(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  const [whole, cents] = n.toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${cents} €`;
}
// "2026-12-11" -> «11/12/2026»; anything else -> "".
export function greekDay(value) {
  const m = /^(20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(String(value || "").slice(0, 10));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}
function cleanItems(items) {
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const site = String((it && it.site) || "").toLowerCase();
    const id = Number(it && it.id);
    if (!GR_PAGE_SITES[site] || !Number.isSafeInteger(id) || id <= 0) continue;
    const q = String((it && it.q) || "").normalize("NFC").trim().slice(0, 80);
    const max = Number(it && it.max);
    const min = Number(it && it.min);
    const sub = String((it && it.sub) || "").normalize("NFC").trim().slice(0, 80);
    out.push({ site, id, q, max: Number.isFinite(max) && max > 0 ? max : null, min: Number.isFinite(min) && min > 0 ? min : null, sub });
  }
  return out;
}
function isMonday(day) {
  const m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(String(day || ""));
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCDay() === 1 && d.toISOString().slice(0, 10) === day;
}
export function videoWeeks(list = GR_VIDEO_WEEKS) {
  return (Array.isArray(list) ? list : [])
    .filter(w => w && isMonday(w.week) && cleanItems(w.items).length)
    .slice().sort((a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : 0));
}
export function giftPages(list = GR_GIFT_PAGES) {
  return (Array.isArray(list) ? list : []).filter(p => p && /^[a-z][a-z0-9-]{1,40}$/.test(String(p.slug || "")) &&
    String(p.title || "").trim() && String(p.intro || "").trim() && String(p.name || "").trim() && cleanItems(p.items).length >= GR_GIFT_MIN);
}
// The addresses of the pages that are published (for the map of gearworld.gr).
export function grPagePaths(weeks = GR_VIDEO_WEEKS, gifts = GR_GIFT_PAGES) {
  const w = videoWeeks(weeks);
  return [...(w.length ? ["/video/", ...w.slice(1).map(x => `/video/${x.week}/`)] : []), ...giftPages(gifts).map(p => `/dora/${p.slug}/`)];
}
// Which page an address is (null when none).
export function grPageFor(pathname, weeks = GR_VIDEO_WEEKS, gifts = GR_GIFT_PAGES) {
  const path = String(pathname || "");
  const w = videoWeeks(weeks);
  if (path === "/video/" && w.length) return { kind: "video", week: w[0], path, canonical: "/video/" };
  let m = /^\/video\/(20\d\d-\d\d-\d\d)\/$/.exec(path);
  if (m && w.length) {
    const week = w.find(x => x.week === m[1]);
    if (!week) return null;
    // The newest week has one address only: /video/.
    return week === w[0] ? { kind: "redirect", to: "/video/" } : { kind: "video", week, path, canonical: path };
  }
  m = /^\/dora\/([a-z][a-z0-9-]{1,40})\/$/.exec(path);
  if (m) {
    const page = giftPages(gifts).find(p => p.slug === m[1]);
    return page ? { kind: "gift", page, path, canonical: path } : null;
  }
  return null;
}

// ---- Products, live from the sites ----
// L303: never a product of a shop whose photos do not load (the list of sites/gwh/photos-blocked.js).
function goodProduct(p) {
  return p && !photosBlocked(p.retailer) && deliversToGreece(p.delivers_to) && String(p.currency || "").toUpperCase() === "EUR" && Number(p.price) > 0 &&
    String(p.stock_status || "") !== "out_of_stock" && greekDay(p.checked_at) && /^https:\/\//.test(String(p.product_url || "")) &&
    !/\/(out|go)\//i.test(String(p.product_url || ""));
}
async function askSite(fetcher, site, params) {
  const url = new URL("/api/products", `https://${GR_PAGE_SITES[site]}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  url.searchParams.set("deliver_to", "GR");
  url.searchParams.set("badges", "1");
  url.searchParams.set("translate", "0");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const r = await fetcher(url.toString(), { headers: { Accept: "application/json", "User-Agent": HUB_USER_AGENT }, signal: controller.signal });
    if (!r || !r.ok) return [];
    const body = await r.json();
    return Array.isArray(body && body.products) ? body.products : [];
  } catch (_) {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
// A replacement (GR, 11 Dec 2026): the same subcategory as the product it replaces and not below half its price, so a
// watch is never replaced by a watch strap.
function fitsReplacement(x, it) {
  const price = Number(x && x.price);
  if (it.max && !(price <= it.max)) return false;
  if (it.min && !(price >= it.min)) return false;
  if (it.sub && String((x && x.subcategory) || "").trim().toLowerCase() !== it.sub.toLowerCase()) return false;
  return true;
}
// The products of a list, in its order: each one as its site has it now, or its replacement, or left out.
export async function listedProducts(items, fetcher = fetch, limit = GR_VIDEO_MAX) {
  const list = cleanItems(items);
  const bySite = new Map();
  for (const it of list) {
    if (!bySite.has(it.site)) bySite.set(it.site, []);
    if (!bySite.get(it.site).includes(it.id)) bySite.get(it.site).push(it.id);
  }
  const found = new Map();
  await Promise.all([...bySite].map(async ([site, ids]) => {
    // An older site (before L302) ignores ?ids= and answers its usual list: only the ids asked are ever taken.
    const rows = await askSite(fetcher, site, { ids: ids.slice(0, 60).join(","), limit: 60 });
    for (const p of rows) if (ids.includes(Number(p.id))) found.set(`${site}:${Number(p.id)}`, p);
  }));
  const used = new Set();
  const out = [];
  for (const it of list) {
    if (out.length >= limit) break;
    let p = found.get(`${it.site}:${it.id}`);
    if (!goodProduct(p) || used.has(`${it.site}:${Number(p.id)}`)) {
      p = null;
      if (it.q) {
        const rows = await askSite(fetcher, it.site, { search: it.q, limit: 24, ...(it.max ? { max: it.max } : {}), ...(it.min ? { min: it.min } : {}) });
        p = rows.find(x => goodProduct(x) && !used.has(`${it.site}:${Number(x.id)}`) && fitsReplacement(x, it)) || null;
      }
    }
    if (!p) continue;
    used.add(`${it.site}:${Number(p.id)}`);
    out.push({ site: it.site, product: p });
  }
  return out;
}

// ---- The page ----
export function productPageLink(product) {
  const u = new URL(String(product.product_url));
  u.searchParams.set("lang", "el");
  return u.toString();
}
function card({ product: p }) {
  const brand = String(p.brand || "").trim();
  return `<li class="grp-card">
  <a class="grp-link" href="${escHtml(productPageLink(p))}">
    <span class="grp-photo"><img src="${escHtml(p.image_url || "")}" alt="${escHtml(p.product_name || "")}" width="320" height="320" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>
    ${brand ? `<span class="grp-brand" translate="no">${escHtml(brand)}</span>` : ""}
    <span class="grp-name" translate="no">${escHtml(p.product_name || "")}</span>
    <span class="grp-price">${escHtml(euro(p.price))} <small>τιμή ελέγχου ${escHtml(greekDay(p.checked_at))}</small></span>
    <span class="grp-store">Κατάστημα: <span translate="no">${escHtml(p.retailer || "")}</span> · στέλνει στην Ελλάδα</span>
    <span class="grp-go">Δείτε το προϊόν</span>
  </a>
</li>`;
}
const GR_FOOTER = `<footer class="lg-footer">
  <div class="lg-wrap">
    <nav class="lg-legal" aria-label="Νομικά">
      <a href="/about/">Σχετικά</a>
      <a href="/privacy/">Απόρρητο</a>
      <a href="/cookies/">Cookies</a>
      <a href="/terms/">Όροι</a>
      <a href="/affiliate-disclosure/">Γνωστοποίηση συνεργασιών</a>
      <a href="/contact/">Επικοινωνία</a>
    </nav>
    <p>&copy; 2026 Gear World · Evangelos Kalogerakis, Ηνωμένο Βασίλειο · Δεν πουλάμε προϊόντα: σας δείχνουμε σε ποιο κατάστημα θα τα βρείτε. Όταν αγοράζετε μέσα από link ενός site μας, μπορεί να πάρουμε προμήθεια από το κατάστημα, χωρίς επιπλέον κόστος για εσάς.</p>
  </div>
</footer>`;
const GR_STYLE = `<style>
.grp-lead{font-size:1.05rem;line-height:1.55;max-width:46rem}
.grp-meta{color:#c9d4e3;font-size:.95rem}
.grp-grid{list-style:none;margin:1.5rem 0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
.grp-card{border:1px solid #d5dbe3;border-radius:12px;background:#fff;color:#0b2a4a;overflow:hidden}
.grp-link{display:flex;flex-direction:column;gap:.35rem;height:100%;padding:.75rem;color:inherit;text-decoration:none}
.grp-photo{display:block;aspect-ratio:1/1;background:#f4f6f9;border-radius:8px;overflow:hidden}
.grp-photo img{width:100%;height:100%;object-fit:contain}
.grp-brand{font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;color:#1f5fa8}
.grp-name{font-weight:600;line-height:1.3}
.grp-price{font-size:1.15rem;font-weight:700;color:#0b2a4a}
.grp-price small{display:block;font-size:.75rem;font-weight:400;color:#5a6472}
.grp-store{font-size:.85rem;color:#3d4652}
.grp-go{margin-top:auto;align-self:flex-start;background:#1f5fa8;color:#fff;border-radius:999px;padding:.45rem .9rem;font-weight:600;font-size:.9rem}
.grp-link:hover .grp-go,.grp-link:focus .grp-go{background:#c45a00}
.grp-weeks{margin-top:2rem}
.grp-more{max-width:46rem;margin-top:2rem}
.grp-more ul{padding-left:1.2rem;line-height:1.55}
.grp-wishes{list-style:none;padding:0}
.grp-wishes li{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:.6rem 0;padding:.6rem .8rem;border:1px solid #d5dbe3;border-radius:10px;background:#fff;color:#0b2a4a}
.grp-wish-for{font-weight:600}
.grp-copy{border:1px solid #1f5fa8;background:#fff;color:#1f5fa8;border-radius:999px;padding:.25rem .75rem;font:inherit;font-size:.85rem;cursor:pointer}
.grp-copy:hover,.grp-copy:focus{border-color:#c45a00;color:#c45a00}
</style>`;
// The share picture of gearworld.gr (1200×630, L302 og): a page whose first product has no picture shows it.
export const GR_OG_IMAGE = "/og-gr.jpg";
// The cached copies of these pages (one an hour) are kept under this version: a new one with every change of the page.
export const GR_PAGE_CACHE_VERSION = "20261221-l344";
// «Για τη Βασιλική: «Χρόνια πολλά…»» -> label «Για τη Βασιλική», wish «Χρόνια πολλά…» (the copy button copies the wish).
export function splitWish(text) {
  let t = String(text || "").normalize("NFC").trim().replace(/^«\s*/, "").replace(/\s*»$/, "");
  let label = "";
  const m = /^(Για (?:τη|την|τον|το) [^:«»]{1,40}):\s*/.exec(t);
  if (m) { label = m[1]; t = t.slice(m[0].length).replace(/^«\s*/, ""); }
  return { label, wish: t };
}
function giftExtra(p) {
  const parts = [];
  const choose = (Array.isArray(p.choose) ? p.choose : []).map(x => String(x || "").trim()).filter(Boolean);
  if (choose.length) parts.push(`<section class="grp-more"><h2>Πώς να διαλέξεις</h2><ul>${choose.map(x => `<li>${escHtml(x)}</li>`).join("")}</ul></section>`);
  const wishes = (Array.isArray(p.wishes) ? p.wishes : []).map(splitWish).filter(w => w.wish);
  if (wishes.length) {
    parts.push(`<section class="grp-more"><h2>Ευχές</h2><ul class="grp-wishes">${wishes.map(w =>
      `<li>${w.label ? `<span class="grp-wish-for">${escHtml(w.label)}:</span> ` : ""}<span class="grp-wish">«${escHtml(w.wish)}»</span> <button type="button" class="grp-copy" data-copy="${escHtml(w.wish)}">Αντιγραφή</button></li>`).join("")}</ul></section>`);
  }
  parts.push(`<p class="grp-more">Δεν βρήκες αυτό που ψάχνεις; <a href="/">Ψάξε στο Gear World</a> ό,τι έχεις στο μυαλό σου.</p>`);
  return parts.join("\n  ");
}
function pageHtml({ title, description, canonical, h1, metaLine, intro, cards, empty, extra = "", noindex = false, crumb }) {
  const url = GR_PAGES_ORIGIN + canonical;
  const items = cards.map(c => c.product);
  const ld = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, url, inLanguage: "el-GR",
    mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: productPageLink(p), name: String(p.product_name || "") })) }
  };
  const json = JSON.stringify(ld).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e");
  return `<!doctype html>
<html lang="el-GR" data-country-lang="el-GR" data-gw-edition="gr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${escHtml(url)}">
<link rel="alternate" hreflang="el-GR" href="${escHtml(url)}">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow"}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gear World Ελλάδα">
<meta property="og:locale" content="el_GR">
<meta property="og:title" content="${escHtml(title)}">
<meta property="og:description" content="${escHtml(description)}">
<meta property="og:url" content="${escHtml(url)}">
${items[0] && /^https:\/\//.test(String(items[0].image_url || "")) ? `<meta property="og:image" content="${escHtml(items[0].image_url)}">` : `<meta property="og:image" content="${GR_PAGES_ORIGIN}${GR_OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/legal/legal.css?v=20261022">
${GR_STYLE}
<script type="application/ld+json">${json}</script>
</head>
<body>
<header class="lg-header">
  <div class="lg-wrap"><a class="lg-brand" href="/">Gear <span>World</span></a></div>
</header>
<main class="lg-wrap lg-main">
  <nav class="lg-crumbs" aria-label="Διαδρομή"><a href="/">Αρχική</a> <span aria-hidden="true">/</span> <span>${escHtml(crumb)}</span></nav>
  <h1>${escHtml(h1)}</h1>
  ${metaLine ? `<p class="grp-meta">${escHtml(metaLine)}</p>` : ""}
  ${intro ? intro.split(/\n{2,}/).map(par => `<p class="grp-lead">${escHtml(par.trim())}</p>`).join("\n  ") : ""}
  ${cards.length ? `<ul class="grp-grid">\n${cards.map(card).join("\n")}\n</ul>` : `<p class="grp-lead">${escHtml(empty)}</p>`}
  ${extra}
</main>
${GR_FOOTER}
${/class="grp-copy"/.test(extra) ? '<script src="/gr-copy.js?v=20261213" defer></script>' : ""}
</body>
</html>
`;
}
function weekLabel(week) {
  const start = new Date(`${week}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86400000);
  const two = n => String(n).padStart(2, "0");
  return `${two(start.getUTCDate())}/${two(start.getUTCMonth() + 1)} – ${two(end.getUTCDate())}/${two(end.getUTCMonth() + 1)}/${end.getUTCFullYear()}`;
}
export async function renderGrPage(route, fetcher = fetch, weeks = GR_VIDEO_WEEKS) {
  if (route.kind === "video") {
    const w = route.week;
    const cards = await listedProducts(w.items, fetcher, GR_VIDEO_MAX);
    const all = videoWeeks(weeks);
    const others = all.filter(x => x !== w).slice(0, 8);
    const extra = others.length ? `<nav class="grp-weeks" aria-label="Άλλες εβδομάδες"><h2>Άλλες εβδομάδες</h2><ul>${others.map(x => `<li><a href="${x === all[0] ? "/video/" : `/video/${x.week}/`}">${escHtml(weekLabel(x.week))}</a></li>`).join("")}</ul></nav>` : "";
    const label = weekLabel(w.week);
    return pageHtml({
      title: `Είδες στο βίντεο; Τα προϊόντα της εβδομάδας ${label} | Gear World`,
      description: `Τα προϊόντα από τα βίντεο του Gear World για την εβδομάδα ${label}, από καταστήματα που στέλνουν στην Ελλάδα, με τιμή σε ευρώ και ημερομηνία ελέγχου.`.slice(0, 155),
      canonical: route.canonical, h1: "Είδες στο βίντεο;", metaLine: `Τα προϊόντα από τα βίντεο της εβδομάδας ${label}`,
      intro: String(w.intro || "").trim(), cards, crumb: "Είδες στο βίντεο;",
      empty: "Τα προϊόντα αυτής της εβδομάδας ανανεώνονται. Δοκιμάστε την αναζήτηση στην αρχική σελίδα.",
      extra, noindex: !cards.length
    });
  }
  const p = route.page;
  const cards = await listedProducts(p.items, fetcher, GR_GIFT_MAX);
  const h1 = String(p.h1 || p.title).trim();
  return pageHtml({
    title: `${String(p.title).trim()} | Gear World`,
    description: String(p.description || p.intro).trim().slice(0, 155),
    canonical: route.canonical, h1, metaLine: p.day ? `Γιορτάζει: ${String(p.day).trim()}` : "",
    intro: String(p.intro).trim(), cards, crumb: h1,
    empty: "Τα προϊόντα αυτής της σελίδας ανανεώνονται. Δοκιμάστε την αναζήτηση στην αρχική σελίδα.",
    extra: giftExtra(p), noindex: cards.length < 4
  });
}

// The answer for gearworld.gr (null for any other address or page). One copy per page for 1 hour (Cache API), so the
// sites are asked at most once an hour per page; HEAD answers without a body.
export async function grPageResponse(request, env, ctx, isGr, opts = {}) {
  if (!isGr || (request.method !== "GET" && request.method !== "HEAD")) return null;
  const url = new URL(request.url);
  const weeks = opts.weeks || GR_VIDEO_WEEKS;
  const gifts = opts.gifts || GR_GIFT_PAGES;
  const route = grPageFor(url.pathname, weeks, gifts);
  if (!route) return null;
  if (route.kind === "redirect") return Response.redirect(GR_PAGES_ORIGIN + route.to, 301);
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  // L344: the version is in the key, so a release shows its own page at once, not the copy of the hour before.
  const key = new Request(`${GR_PAGES_ORIGIN}/__gr-page-${GR_PAGE_CACHE_VERSION}${route.path}`, { method: "GET" });
  let html = null;
  if (cache) { try { const hit = await cache.match(key); if (hit) html = await hit.text(); } catch (_) { html = null; } }
  if (html === null) {
    html = await renderGrPage(route, opts.fetcher || fetch, weeks);
    if (cache) {
      const put = cache.put(key, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" } })).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
    }
  }
  return new Response(request.method === "HEAD" ? null : html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600", "Content-Language": "el-GR" }
  });
}
