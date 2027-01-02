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
export const GR_GIFT_MAX = 14; // 14 (L390, 29 Dec 2026): GR added the 3 products of the posts to fotis and giannis
// 48 (13 Dec 2026): GR's week of 14-20 Dec has 42 products (videos, Stories, the PlayStation of Wednesday).
// 96 (L351, 21 Dec 2026): GR's week of 21-27 Dec has 91 (Reels, TikTok, Shorts, name-day cards, carousels).
// 100 (L381, 26 Dec 2026): with GR's changes of 25 and 26 Dec the week of 21-27 Dec has 99.
export const GR_VIDEO_MAX = 100;

// ---- The lists (GR writes them in the plan; chat 4 copies them here) ----
// A week of «Είδες στο βίντεο»: week = the Monday of that week (YYYY-MM-DD); intro = GR's sentence (optional); items =
// [{ site: "wgw", id: 84882, q: "δερμάτινα γάντια", max: 60, min: 20, sub: "Gloves" }] newest post first (q, max, min and
// sub only for a replacement: GR's words, the price range, and the subcategory a replacement must have, GR 11 Dec).
// The lists themselves are in gr-lists.js.
export const GR_VIDEO_WEEKS = GR_VIDEO_WEEKS_LIST;
// A name-day page: slug (Latin letters, the address), name (as in the title, genitive: «Βασίλη»), day (as said in Greek:
// «1 Ιανουαρίου»), title, description (≤ 155 characters, for Google), intro (GR's own text, not a translation) and
// 8-14 items as above; optional h1 (the heading, when the title says more, e.g. the date), choose (GR's tips, «Πώς να
// διαλέξεις») and wishes (GR's wishes; «Για τη Βασιλική: «…»» keeps its label, the copy button copies the wish only).
// A page with no intro or fewer than 8 items is not published (no address, not in the map).
export const GR_GIFT_PAGES = GR_GIFT_PAGES_LIST;

// L410 (GR · Manager, 28 Dec 2026, tab «GR → 4» «ekptoseis»; owner «nai» the same day): the page of the winter sales of
// gearworld.gr, /ekptoseis/. Words of GR: when they are (by law, 11 Jan to end of Feb 2027), eight searches that had products of
// several shops for Greece, how to look. No price, no percentage, nothing that Gear World sells anything itself. Its box
// is on the home page from the first to the last day (Athens); after the last day the page is closed.
export const GR_WINTER = Object.freeze({
  path: "/ekptoseis/", start: "2027-01-11", end: "2027-02-27",
  title: "Χειμερινές εκπτώσεις 2027: σύγκρινε τιμές", h1: "Χειμερινές εκπτώσεις 2027", meta: "Δευτέρα 11 Ιανουαρίου έως Σάββατο 27 Φεβρουαρίου 2027",
  description: "Οι χειμερινές εκπτώσεις 2027 κρατούν από Δευτέρα 11 Ιανουαρίου ως Σάββατο 27 Φεβρουαρίου. Σύγκρινε τιμές σε € από καταστήματα που στέλνουν στην Ελλάδα.",
  intro: "Οι χειμερινές εκπτώσεις ξεκινούν επίσημα τη Δευτέρα 11 Ιανουαρίου 2027 και κρατούν ως το Σάββατο 27 Φεβρουαρίου. Πριν αγοράσεις, δες την τιμή του ίδιου προϊόντος σε περισσότερα καταστήματα. Στο Gear World κάθε τιμή είναι σε € και γράφει πότε ελέγχθηκε.",
  cards: [
    { label: "Γυναικεία μπουφάν", q: "γυναικείο μπουφάν" }, { label: "Ανδρικά μπουφάν", q: "ανδρικό μπουφάν" },
    { label: "Αθλητικά παπούτσια", q: "αθλητικά παπούτσια" }, { label: "Ανδρικά παπούτσια", q: "ανδρικά παπούτσια" },
    { label: "Πουλόβερ", q: "πουλόβερ" }, { label: "Σακίδια πλάτης", q: "σακίδιο πλάτης" }, { label: "Ρολόγια", q: "ρολόι" }, { label: "Σεντόνια", q: "σεντόνια" }
  ],
  tips: ["Δες πότε ελέγχθηκε η τιμή: στις εκπτώσεις οι τιμές αλλάζουν συχνά.", "Δες στο κατάστημα το κόστος αποστολής και τις επιστροφές πριν παραγγείλεις.", "Ψάξε με τη λέξη του προϊόντος ή με φωτογραφία."],
  nameDays: ["antonis", "thanasis"]
});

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
// L381 (26 Dec 2026): a week is on gearworld.gr from its own Monday, Athens time, so a week GR writes ahead (the one of
// 28 Dec, in the release of 27 Dec) never takes /video/ from the week whose videos are still coming out. The clock is
// Date.now(); the unit tests fix it (tests/worker/test-clock.mjs) so their pages do not change with the real date.
let grVideoNow = () => Date.now();
export function useGrVideoClock(fn) { grVideoNow = typeof fn === "function" ? fn : () => Date.now(); }
const athensIso = now => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
export function videoWeeks(list = GR_VIDEO_WEEKS, now = grVideoNow()) {
  const today = athensIso(now);
  return (Array.isArray(list) ? list : [])
    .filter(w => w && isMonday(w.week) && w.week <= today && cleanItems(w.items).length)
    .slice().sort((a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : 0));
}
export function giftPages(list = GR_GIFT_PAGES) {
  return (Array.isArray(list) ? list : []).filter(p => p && /^[a-z][a-z0-9-]{1,40}$/.test(String(p.slug || "")) &&
    String(p.title || "").trim() && String(p.intro || "").trim() && String(p.name || "").trim() && cleanItems(p.items).length >= GR_GIFT_MIN);
}
// The addresses of the pages that are published (for the map of gearworld.gr).
export function grPagePaths(weeks = GR_VIDEO_WEEKS, gifts = GR_GIFT_PAGES) {
  const w = videoWeeks(weeks);
  return [...(w.length ? ["/video/", ...w.slice(1).map(x => `/video/${x.week}/`)] : []), ...giftPages(gifts).map(p => `/dora/${p.slug}/`),
    ...(weeks === GR_VIDEO_WEEKS && gifts === GR_GIFT_PAGES && athensIso(grVideoNow()) <= GR_WINTER.end ? [GR_WINTER.path] : [])];
}
// Which page an address is (null when none).
export function grPageFor(pathname, weeks = GR_VIDEO_WEEKS, gifts = GR_GIFT_PAGES) {
  const path = String(pathname || "");
  // L410: the page of the winter sales; after their last day its address opens the home page (for now only: next winter again).
  if (path === GR_WINTER.path) return athensIso(grVideoNow()) <= GR_WINTER.end ? { kind: "winter", path, canonical: path } : { kind: "redirect", to: "/", status: 302 };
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
  // L375: gearworld.gr is the Hub: the site records this page's buttons as clicks from the Hub ("(hub)").
  u.searchParams.set("via", "hub");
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
    <span class="grp-go">Δες το προϊόν</span>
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
    <p>&copy; 2026 Gear World · Evangelos Kalogerakis, Ηνωμένο Βασίλειο · Δεν πουλάμε προϊόντα: σας δείχνουμε σε ποιο κατάστημα θα τα βρείτε. Όταν αγοράζετε μέσα από σύνδεσμο μιας ιστοσελίδας μας, μπορεί να πάρουμε προμήθεια από το κατάστημα, χωρίς επιπλέον κόστος για εσάς.</p>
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
.grp-word{display:flex;flex-direction:column;gap:.4rem;padding:1rem}
.grp-word-go{color:#0b5cad;font-weight:600}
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
export const GR_PAGE_CACHE_VERSION = "20270102-l410";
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
function pageHtml({ title, description, canonical, h1, metaLine, note = "", intro, cards, empty, extra = "", noindex = false, crumb }) {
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
  ${note}
  ${intro ? intro.split(/\n{2,}/).map(par => `<p class="grp-lead">${escHtml(par.trim())}</p>`).join("\n  ") : ""}
  ${cards.length ? `<ul class="grp-grid">\n${cards.map(card).join("\n")}\n</ul>` : empty ? `<p class="grp-lead">${escHtml(empty)}</p>` : ""}
  ${extra}
</main>
${GR_FOOTER.replace("&copy; 2026", `&copy; ${athensIso(grVideoNow()).slice(0, 4)}`)}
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
// L357 (GR · Έλεγχος σαν πελάτης, 23 Dec 2026): GR's intro counts its ideas («Μαζέψαμε 10 ιδέες»); when fewer cards show
// today (a product hidden, no replacement), the number in the intro is the number of cards on the page. Only that number,
// only when it is the page's own count of items. Since L370 the description (for Google) too.
export function grIdeasCount(text, total, shown) {
  const t = String(text || "");
  if (!(shown > 0) || !(total > shown)) return t;
  return t.replace(new RegExp(`(^|[^0-9])${total} ιδέες`), (m, pre) => `${pre}${shown} ιδέες`);
}
// L373 (GR · Έλεγχος σαν πελάτης, 25 Dec 2026: the posts of Christmas Day sent to /dora/christos/, which spoke of
// "before Christmas"): on a name day and in the 30 days after it the page says that what is ordered arrives after the
// day, and links to the next name day of the list. The day of a page: «25 Δεκεμβρίου»; the date of Athens decides.
const GR_FOLDED_MONTHS = ["ιανουαριου", "φεβρουαριου", "μαρτιου", "απριλιου", "μαιου", "ιουνιου", "ιουλιου", "αυγουστου", "σεπτεμβριου", "οκτωβριου", "νοεμβριου", "δεκεμβριου"];
const fold = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function grFeastDay(text) {
  const m = /^\s*(\d{1,2})\s+(\S+)/.exec(fold(text));
  if (!m) return null;
  const month = GR_FOLDED_MONTHS.indexOf(m[2]);
  const day = Number(m[1]);
  return month >= 0 && day >= 1 && day <= 31 ? { month, day } : null;
}
export function athensUtcDay(now = Date.now()) {
  const [y, mo, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now)).split("-").map(Number);
  return Date.UTC(y, mo - 1, d);
}
// Days from the feast to today (0 = today), counting the feast of this year or of last year (1 Jan after 25 Dec).
function daysSinceFeast(feast, today) {
  const y = new Date(today).getUTCFullYear();
  let at = Date.UTC(y, feast.month, feast.day);
  if (at > today) at = Date.UTC(y - 1, feast.month, feast.day);
  return Math.round((today - at) / 86400000);
}
export function grFeastNote(page, pages, now = Date.now()) {
  const feast = grFeastDay(page && page.day);
  if (!feast) return "";
  const today = athensUtcDay(now);
  const since = daysSinceFeast(feast, today);
  if (since < 0 || since > 30) return "";
  const lead = since === 0 ? "Η γιορτή είναι σήμερα" : `Η γιορτή ήταν στις ${String(page.day).trim()}`;
  let next = null;
  let nextIn = Infinity;
  for (const other of Array.isArray(pages) ? pages : []) {
    const f = grFeastDay(other && other.day);
    if (!f || other.slug === page.slug) continue;
    const ahead = (365 - daysSinceFeast(f, today)) % 365;
    if (ahead > 0 && ahead <= 60 && ahead < nextIn) { next = other; nextIn = ahead; }
  }
  const link = next ? ` <a href="/dora/${escHtml(next.slug)}/">Επόμενη γιορτή: ${escHtml(String(next.h1 || next.title).trim())} (${escHtml(String(next.day).trim())})</a>` : "";
  return `<p class="grp-meta grp-after">${escHtml(lead)}: ό,τι παραγγείλεις φτάνει μετά. Δες στο κατάστημα πότε φτάνει.${link}</p>`;
}
export async function renderGrPage(route, fetcher = fetch, weeks = GR_VIDEO_WEEKS, now = Date.now()) {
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
  if (route.kind === "winter") {
    const g = GR_WINTER;
    const days = giftPages(GR_GIFT_PAGES).filter(p => g.nameDays.includes(p.slug));
    const extra = `<ul class="grp-grid grp-words">${g.cards.map(c => `<li class="grp-card"><a class="grp-link grp-word" href="/?q=${encodeURIComponent(c.q)}"><span class="grp-name">${escHtml(c.label)}</span><span class="grp-word-go">Σύγκρινε τιμές →</span></a></li>`).join("")}</ul>
  <section class="grp-more"><h2>Πώς να ψάξεις</h2><ul>${g.tips.map(x => `<li>${escHtml(x)}</li>`).join("")}</ul></section>
  ${days.length ? `<section class="grp-more"><h2>Γιορτάζουν τον Ιανουάριο</h2><ul>${days.map(p => `<li><a href="/dora/${escHtml(p.slug)}/">${escHtml(String(p.h1 || p.title).trim())} (${escHtml(String(p.day).trim())})</a></li>`).join("")}</ul></section>` : ""}`;
    return pageHtml({ title: `${g.title} | Gear World`, description: g.description, canonical: route.canonical, h1: g.h1, metaLine: g.meta,
      intro: g.intro, cards: [], crumb: g.h1, empty: "", extra, noindex: false });
  }
  const p = route.page;
  const cards = await listedProducts(p.items, fetcher, GR_GIFT_MAX);
  const h1 = String(p.h1 || p.title).trim();
  return pageHtml({
    title: `${String(p.title).trim()} | Gear World`,
    // L370 (GR · Ελεγκτής, 24 Dec 2026: /dora/stefanos/ «10 ιδέες δώρου» in its description, 9 cards on the page): the
    // description counts the cards shown too, like the intro.
    description: grIdeasCount(String(p.description || p.intro).trim(), cleanItems(p.items).length, cards.length).slice(0, 155),
    canonical: route.canonical, h1, metaLine: p.day ? `Γιορτάζει: ${String(p.day).trim()}` : "", note: grFeastNote(p, GR_GIFT_PAGES, now),
    intro: grIdeasCount(String(p.intro).trim(), cleanItems(p.items).length, cards.length), cards, crumb: h1,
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
  if (route.kind === "redirect") return Response.redirect(GR_PAGES_ORIGIN + route.to, route.status || 301);
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  // L344: the version is in the key, so a release shows its own page at once, not the copy of the hour before.
  // L381: and the week, so /video/ moves to the new week on its Monday, not an hour later.
  const key = new Request(`${GR_PAGES_ORIGIN}/__gr-page-${GR_PAGE_CACHE_VERSION}${route.path}${route.week ? `@${route.week.week}` : ""}`, { method: "GET" });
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

// GWH-GR-NAMEDAY (L350; GR · Manager 19 Dec 2026, owner «δώσε εντολή στην 4 για το κουτάκι εορτών»): the box «Ποιος
// γιορτάζει» under the search of gearworld.gr only. The /dora/ pages whose name day is from today to NAMEDAY_DAYS ahead
// (Athens time), at most NAMEDAY_MAX, by date: «Γιορτάζει ο Χρήστος · 25 Δεκεμβρίου» (on the day «Γιορτάζει σήμερα ο
// Χρήστος»), the names of the page's intro, «Δες ιδέες δώρου →»; the day after, the card is gone. A small link to /video/
// under them. Greek, singular, plain <a href> in the server's HTML (Google follows them), no price, no retailer, no
// /out/ or /go/. Colours from the page's own theme (blue on dark or light), never red or green.
export const NAMEDAY_DAYS = 21;
export const NAMEDAY_MAX = 3;
const GR_MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const athensDay = now => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
// "25 Δεκεμβρίου" → { month: 11, day: 25 } (null when it is not a day of a month).
export function grDayOf(text) {
  const m = String(text || "").trim().match(/^(\d{1,2})\s+(\S+)$/);
  if (!m) return null;
  const month = GR_MONTHS.indexOf(m[2]);
  const day = Number(m[1]);
  return month >= 0 && day >= 1 && day <= 31 ? { month, day } : null;
}
// The names of a page («Γιορτάζουν: Χρήστος, Χριστίνα, ...» in its intro).
export function grNamesOf(page) {
  const m = String((page && page.intro) || "").match(/Γιορτάζουν:\s*([^.\n]+)/);
  return m ? m[1].split(/\s*,\s*/).map(x => x.trim()).filter(Boolean) : [];
}
// The cards of the box for this moment: [{ slug, path, first, day, days, names }], nearest first.
export function grNameDayCards(now = new Date(), gifts = GR_GIFT_PAGES) {
  const today = athensDay(now);
  const [y, mo, d] = today.split("-").map(Number);
  const t0 = Date.UTC(y, mo - 1, d);
  const out = [];
  for (const g of giftPages(gifts)) {
    const at = grDayOf(g.day);
    const names = grNamesOf(g);
    if (!at || !names.length) continue;
    let when = Date.UTC(y, at.month, at.day);
    if (when < t0) when = Date.UTC(y + 1, at.month, at.day);
    const days = Math.round((when - t0) / 86400000);
    if (days > NAMEDAY_DAYS) continue;
    // The name of the page's title (its genitive, «του Γιάννη») among the names: «Γιορτάζει ο Γιάννης», not «Ιωάννης».
    const gen = n => (/ος$/.test(n) ? n.slice(0, -2) + "ου" : /ς$/.test(n) ? n.slice(0, -1) : n);
    const first = names.find(n => gen(n) === g.name) || names[0];
    out.push({ slug: g.slug, path: `/dora/${g.slug}/`, first, day: g.day, days, names });
  }
  return out.sort((a, b) => a.days - b.days).slice(0, NAMEDAY_MAX);
}
const NAMEDAY_STYLE = `<style>
.gr-nd{margin:1rem 0 .5rem;padding:.9rem 1rem;border:1px solid var(--line-strong,rgba(255,255,255,.18));border-radius:14px;background:var(--card,#132238);color:var(--text,#f5f7fb)}
.gr-nd-title{margin:0 0 .6rem;font-size:1.05rem}
.gr-nd-list{list-style:none;margin:0;padding:0;display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
.gr-nd-link{display:flex;flex-direction:column;gap:.25rem;height:100%;padding:.7rem .8rem;border:1px solid var(--line,rgba(255,255,255,.10));border-radius:10px;color:inherit;text-decoration:none}
.gr-nd-link:hover,.gr-nd-link:focus{background:var(--card-hover,#1a2d48)}
.gr-nd-who{font-weight:700}
.gr-nd-names{color:var(--soft,#b4c1d4);font-size:.9rem}
.gr-nd-go{margin-top:auto;color:var(--blue,#6cb6ff);font-weight:600}
.gr-nd-note{margin:.6rem 0 0;color:var(--soft,#b4c1d4);font-size:.85rem}
.gr-nd-video{margin:.35rem 0 0;font-size:.9rem}
.gr-nd-video a{color:var(--blue,#6cb6ff)}
</style>`;
// L410: the box of the winter sales above the name days, only on their days (Athens time).
export function grWinterBox(now = new Date()) {
  const today = athensDay(now);
  if (today < GR_WINTER.start || today > GR_WINTER.end) return "";
  return `<!-- GWH-GR-WINTER (L410) -->${NAMEDAY_STYLE}<section class="gr-nd" aria-label="Χειμερινές εκπτώσεις"><a class="gr-nd-link" href="${GR_WINTER.path}"><span class="gr-nd-who">Χειμερινές εκπτώσεις: σύγκρινε τιμές</span><span class="gr-nd-names">Σε €, από καταστήματα που στέλνουν στην Ελλάδα, ως τις 27 Φεβρουαρίου.</span><span class="gr-nd-go">Δες πού να ψάξεις →</span></a></section><!-- GWH-GR-WINTER-END -->`;
}
// The box itself ('' when no name day is near).
export function grNameDayBox(now = new Date(), gifts = GR_GIFT_PAGES) {
  const cards = grNameDayCards(now, gifts);
  if (!cards.length) return "";
  const who = c => (c.days === 0 ? `Γιορτάζει σήμερα ο ${c.first}` : `Γιορτάζει ο ${c.first} · ${c.day}`);
  const names = c => c.names.slice(0, 4).join(", ") + (c.names.length > 4 ? "…" : "");
  return `<!-- GWH-GR-NAMEDAY (L350) -->${NAMEDAY_STYLE}<section class="gr-nd" aria-labelledby="grNdTitle">
<h2 class="gr-nd-title" id="grNdTitle">Ποιος γιορτάζει</h2>
<ul class="gr-nd-list">${cards.map(c => `<li><a class="gr-nd-link" href="${escHtml(c.path)}"><span class="gr-nd-who">${escHtml(who(c))}</span><span class="gr-nd-names">${escHtml(names(c))}</span><span class="gr-nd-go">Δες ιδέες δώρου →</span></a></li>`).join("")}</ul>
<p class="gr-nd-note">Ιδέες από καταστήματα που στέλνουν στην Ελλάδα.</p>
<p class="gr-nd-video"><a href="/video/">Είδες κάτι σε βίντεό μας; Όλα τα προϊόντα εδώ →</a></p>
</section><!-- GWH-GR-NAMEDAY-END -->`;
}
