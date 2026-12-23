// GWH-BLOG (lessons L359; owner, 23 Dec 2026: «να τα βάζει η ίδια, όχι η 4», the plan's blocks of 10:45, 10:55 and 11:00).
// The blog of the Hub (gearworldhub.com/blog/, English) and of gearworld.gr (gearworld.gr/blog/, Greek). The chat
// «Blog · Άρθρα» publishes the articles itself, without a deploy: it writes rows of the table blog_articles of the Hub's
// D1 (gear-world-registry, binding gear_world_registry; sites/gwh/migrations/0005_blog.sql), INSERT and UPDATE only, after
// the owner's phrase «ΕΓΚΡΙΝΩ ΑΡΘΡΑ BLOG <ημερομηνία>».
//
// Whoever writes a row, this code trusts none of it:
// - every text is plain text, escaped here; HTML or a script in a row shows as its letters, never as a tag;
// - the body knows three things only: an empty line starts a paragraph, a line «## …» is a subheading, a line «- …» is a
//   bullet; a link is [text](https://…) or a bare https://… address, and becomes a link ONLY to our own addresses
//   (BLOG_DOMAINS: the 13 sites, the Hub, gearworld.gr, Mega Stores, the Group), never /out/ or /go/ (a retailer link):
//   any other address stays as plain text;
// - a row shows only with status 'published' and its published_at (YYYY-MM-DD) today or earlier (London); 'draft' and
//   'hidden' answer 404; a wrong slug, language or date never shows; long texts are cut at the limits below;
// - the pages are noindex while the blog has no article, kept 5 minutes (one D1 read per page and data centre at most
//   every 5 minutes), and a busy database answers 503 «try again», never another page.
// English rows (lang 'en') are the Hub's, Greek rows (lang 'el') gearworld.gr's. A translation (translation_of = the slug
// of the English article) shows nowhere yet, in no list, page or map, gearworld.gr included (Blog · Άρθρα, 13:15): the
// translations step (Thu 24 Dec 2026) gives them gearworldhub.com/blog/<lang>/<slug>/ with hreflang.
// Owner, 23 Dec 2026 13:15 («και βγαίνουν live σήμερα», with pictures):
// - image / image_alt: a picture of ours only (a file of the Hub such as /hub-cgw.jpg, or an https address of our own
//   domains), .jpg .jpeg .png or .webp; at the top of the article, in the list, in og:image and in the schema;
// - a line [[product:cgw-119212]] on its own: a card of that product, read live from its site as the /dora/ pages do
//   (photo, name, price, the day of the price check, the retailer, a link to the product's page on our site, never /out/
//   or /go/); several such lines in a row make one grid; a product that is gone, out of stock or does not deliver to the
//   blog's country (en = GB, el = GR) shows nothing, not even its code.

import { GR_PAGE_SITES, euro, greekDay } from "./gr-pages.js";
import { HUB_USER_AGENT } from "./security.js";
import { photosBlocked } from "./photos-blocked.js";

export const BLOG_TABLE = "blog_articles";
export const BLOG_CACHE_SECONDS = 300;
// A new version with every change of the pages, so a release never shows the copy of the 5 minutes before (L344).
export const BLOG_CACHE_VERSION = "20261223-l359";
export const BLOG_LIMITS = Object.freeze({ title: 120, summary: 300, body: 20000, list: 60, alt: 150, cards: 24 });
export const BLOG_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
export const BLOG_STATUSES = Object.freeze(["draft", "published", "hidden"]);
// Our own addresses: the only hosts a link of an article may lead to (www. allowed).
export const BLOG_DOMAINS = Object.freeze([
  "gearworldhub.com", "gearworld.gr", "megastoresgearworld.com", "gearworldgroup.com",
  "constructiongearworld.com", "gardengearworld.com", "homegearworld.com", "kidsgearworld.com", "mensgearworld.com",
  "womensgearworld.com", "technologygearworld.com", "cargearworld.com", "travelgearworld.com", "sportygearworld.com",
  "bikergearworld.com", "gaminggearworld.com", "petsgearworld.com"
]);
const DOMAINS = new Set(BLOG_DOMAINS);

const EDITIONS = Object.freeze({
  en: Object.freeze({
    lang: "en", htmlLang: "en-GB", origin: "https://gearworldhub.com", site: "Gear World Hub", locale: "en_GB",
    h1: "Gear World blog", title: "Gear World blog: guides and tips", crumbHome: "Home", crumb: "Blog",
    lead: "Guides and tips from Gear World, the price comparison of our 13 sites.",
    empty: "The first articles are on their way.", all: "All articles", updated: "Updated", by: "By",
    country: "GB", currency: "GBP", checked: "Price checked", store: "Retailer", view: "See the product",
    gone: "This article is not available.", goneLead: "It may have been moved or taken down.",
    busy: "The blog is busy right now. Please try again in a minute.",
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    footer: `<footer class="lg-footer">
  <div class="lg-wrap">
    <nav class="lg-legal" aria-label="Legal">
      <a href="/about/">About</a>
      <a href="/privacy/">Privacy</a>
      <a href="/cookies/">Cookies</a>
      <a href="/terms/">Terms</a>
      <a href="/affiliate-disclosure/">Affiliate disclosure</a>
      <a href="/contact/">Contact</a>
    </nav>
    <p>&copy; 2026 Gear World · Evangelos Kalogerakis, United Kingdom · We do not sell products: we show you which store has them. When you buy through a link on one of our sites, we may earn a commission from the store, at no extra cost to you.</p>
  </div>
</footer>`
  }),
  el: Object.freeze({
    lang: "el", htmlLang: "el-GR", origin: "https://gearworld.gr", site: "Gear World Ελλάδα", locale: "el_GR",
    h1: "Το blog του Gear World", title: "Το blog του Gear World: οδηγοί και συμβουλές", crumbHome: "Αρχική", crumb: "Blog",
    lead: "Οδηγοί και συμβουλές από το Gear World, τη σύγκριση τιμών των 13 ιστοσελίδων μας.",
    empty: "Τα πρώτα άρθρα έρχονται σύντομα.", all: "Όλα τα άρθρα", updated: "Ενημερώθηκε", by: "Από",
    country: "GR", currency: "EUR", checked: "τιμή ελέγχου", store: "Κατάστημα", view: "Δες το προϊόν",
    gone: "Αυτό το άρθρο δεν είναι διαθέσιμο.", goneLead: "Μπορεί να μετακινήθηκε ή να αποσύρθηκε.",
    busy: "Το blog είναι απασχολημένο αυτή τη στιγμή. Δοκιμάστε ξανά σε ένα λεπτό.",
    months: ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"],
    footer: `<footer class="lg-footer">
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
</footer>`
  })
});
export function blogEdition(lang) { return EDITIONS[lang] || null; }

export function escHtml(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// Plain text of a row: one form of every letter (NFC), \n line ends, no control characters, at most `max` letters.
export function plainText(v, max) {
  const t = String(v ?? "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  return [...t].slice(0, max).join("");
}
const oneLine = (v, max) => plainText(v, max).replace(/\s+/g, " ").trim();

// The address of a link of an article, or '' when it may not be a link (not https, not ours, /out/ or /go/, a user name).
export function blogLink(href) {
  let u;
  try { u = new URL(String(href || "").trim()); } catch (_) { return ""; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return "";
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  if (!DOMAINS.has(host)) return "";
  let path;
  try { path = decodeURIComponent(u.pathname); } catch (_) { return ""; }
  if (/^\/+(?:out|go)(?:\/|$)/i.test(path.replace(/\\/g, "/"))) return "";
  return u.toString();
}
// The picture of an article: a file of the Hub ("/hub-cgw.jpg") or an https address of our own domains, a .jpg, .jpeg,
// .png or .webp, nothing else ('' when it is not one). The page uses it as it is; og:image gets the full address.
const IMAGE_PATH = /^\/(?!\/)[A-Za-z0-9._~\/-]{1,200}\.(?:jpe?g|png|webp)$/i;
export function blogImage(src) {
  const t = String(src || "").trim();
  if (!t) return "";
  if (t.startsWith("/")) return IMAGE_PATH.test(t) && !/\.\.|\/\//.test(t) ? t : "";
  const href = blogLink(t);
  if (!href) return "";
  const u = new URL(href);
  return !u.search && !u.hash && IMAGE_PATH.test(u.pathname) && !/\.\.|\/\//.test(u.pathname) ? u.toString() : "";
}
const absolute = (src, ed) => (src.startsWith("/") ? ed.origin + src : src);

// One line of text with its links: [text](https://…) and bare https://… addresses (ours only become links).
const LINK = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s()<>]{1,600})\)|(https?:\/\/[^\s<>()\[\]]{1,600})/g;
export function inlineHtml(text) {
  const s = String(text || "");
  let out = "";
  let last = 0;
  for (const m of s.matchAll(LINK)) {
    out += escHtml(s.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined) {
      const href = blogLink(m[2]);
      out += href ? `<a href="${escHtml(href)}">${escHtml(m[1])}</a>` : escHtml(m[1]);
      continue;
    }
    // A bare address: a full stop or comma after it belongs to the sentence.
    let url = m[3];
    let tail = "";
    const t = /[.,;:!?»"']+$/.exec(url);
    if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
    const href = blogLink(url);
    out += (href ? `<a href="${escHtml(href)}">${escHtml(url)}</a>` : escHtml(url)) + escHtml(tail);
  }
  return out + escHtml(s.slice(last));
}
// ---- Product cards ([[product:cgw-119212]], read live from the sites like the /dora/ pages) ----
export const PRODUCT_LINE = /^\[\[product:([a-z]{3})-(\d{1,12})\]\]$/;
// The products an article names, in order, once each, at most BLOG_LIMITS.cards (only the 13 sites' codes).
export function productRefs(text) {
  const out = [];
  const seen = new Set();
  for (const line of plainText(text, BLOG_LIMITS.body).split("\n")) {
    const m = PRODUCT_LINE.exec(line.trim());
    if (!m || !GR_PAGE_SITES[m[1]]) continue;
    const id = Number(m[2]);
    const key = `${m[1]}:${id}`;
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(key)) continue;
    seen.add(key);
    out.push({ site: m[1], id });
    if (out.length >= BLOG_LIMITS.cards) break;
  }
  return out;
}
const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
export function deliversTo(list, cc) {
  const codes = (Array.isArray(list) ? list : []).map(c => String(c || "").trim().toUpperCase());
  return codes.includes(cc) || (cc === "GB" && codes.includes("UK")) || codes.includes("WORLD") || (codes.includes("EU") && EU.has(cc));
}
// A product that may have a card in this edition: its site's own product page (never /out/ or /go/), in the edition's
// currency, in stock or "check at the retailer", delivering to the edition's country, with a day of the price check.
export function cardProduct(p, site, ed) {
  if (!p || photosBlocked(p.retailer)) return false;
  let page;
  try { page = new URL(String(p.product_url || "")); } catch (_) { return false; }
  const host = page.hostname.toLowerCase().replace(/^www\./, "");
  if (page.protocol !== "https:" || host !== GR_PAGE_SITES[site] || /\/(out|go)\//i.test(page.pathname)) return false;
  return deliversTo(p.delivers_to, ed.country) && String(p.currency || "").toUpperCase() === ed.currency && Number(p.price) > 0 &&
    String(p.stock_status || "") !== "out_of_stock" && Boolean(greekDay(p.checked_at)) && String(p.product_name || "").trim() !== "";
}
// The cards' products: one question per site (GET /api/products?ids=, the edition's country), a slow site never holds
// the page more than 4.5 seconds, a site that does not answer gives no cards. Map "site:id" -> product.
export async function blogProducts(refs, ed, fetcher = fetch) {
  const bySite = new Map();
  for (const r of refs) {
    if (!bySite.has(r.site)) bySite.set(r.site, []);
    bySite.get(r.site).push(r.id);
  }
  const found = new Map();
  await Promise.all([...bySite].map(async ([site, ids]) => {
    const url = new URL("/api/products", `https://${GR_PAGE_SITES[site]}`);
    url.searchParams.set("ids", ids.join(","));
    url.searchParams.set("limit", String(ids.length));
    url.searchParams.set("deliver_to", ed.country);
    url.searchParams.set("badges", "1");
    url.searchParams.set("translate", "0");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const r = await fetcher(url.toString(), { headers: { Accept: "application/json", "User-Agent": HUB_USER_AGENT }, signal: controller.signal });
      if (!r || !r.ok) return;
      const body = await r.json();
      for (const p of Array.isArray(body && body.products) ? body.products : []) {
        const id = Number(p && p.id);
        if (ids.includes(id) && cardProduct(p, site, ed)) found.set(`${site}:${id}`, p);
      }
    } catch (_) { /* no cards from this site */ } finally {
      clearTimeout(timer);
    }
  }));
  return found;
}
function money(n, ed) {
  const v = Number(n);
  if (ed.currency === "EUR") return euro(v);
  const [whole, cents] = v.toFixed(2).split(".");
  return `£${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}
function productCard(p, ed) {
  const page = new URL(String(p.product_url));
  if (ed.lang === "el") page.searchParams.set("lang", "el");
  const img = /^https:\/\//.test(String(p.image_url || "")) ? `<span class="gwb-photo"><img src="${escHtml(p.image_url)}" alt="${escHtml(oneLine(p.product_name, 200))}" width="320" height="320" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>` : "";
  const day = ed.lang === "el" ? greekDay(p.checked_at) : blogDay(String(p.checked_at).slice(0, 10), ed);
  return `<li class="gwb-card"><a class="gwb-plink" href="${escHtml(page.toString())}">${img}<span class="gwb-pname" translate="no">${escHtml(oneLine(p.product_name, 200))}</span><span class="gwb-price">${escHtml(money(p.price, ed))} <small>${escHtml(ed.checked)} ${escHtml(day)}</small></span><span class="gwb-store">${escHtml(ed.store)}: <span translate="no">${escHtml(oneLine(p.retailer, 80))}</span></span><span class="gwb-go">${escHtml(ed.view)}</span></a></li>`;
}

// The body of an article: paragraphs, «## » subheadings, «- » bullets and product cards, nothing else. products: the
// Map of blogProducts (a card line whose product is not in it shows nothing).
export function bodyHtml(text, ed = EDITIONS.en, products = new Map()) {
  const lines = plainText(text, BLOG_LIMITS.body).split("\n");
  const out = [];
  let para = [];
  let list = [];
  let cards = [];
  const flushPara = () => { if (para.length) out.push(`<p>${para.map(inlineHtml).join(" ")}</p>`); para = []; };
  const flushList = () => { if (list.length) out.push(`<ul>${list.map(x => `<li>${inlineHtml(x)}</li>`).join("")}</ul>`); list = []; };
  const flushCards = () => { if (cards.length) out.push(`<ul class="gwb-cards">${cards.join("")}</ul>`); cards = []; };
  const flush = () => { flushPara(); flushList(); flushCards(); };
  let shown = 0;
  for (const raw of lines) {
    const t = raw.replace(/\s+$/, "").trim();
    const c = PRODUCT_LINE.exec(t);
    if (c) {
      flushPara();
      flushList();
      const p = GR_PAGE_SITES[c[1]] ? products.get(`${c[1]}:${Number(c[2])}`) : null;
      if (p && shown < BLOG_LIMITS.cards) { cards.push(productCard(p, ed)); shown++; }
      continue;
    }
    if (!t) { flush(); continue; }
    flushCards();
    const h = /^#{2,3}\s+(.+)$/.exec(t);
    if (h) { flush(); out.push(`<h2>${inlineHtml(h[1].trim())}</h2>`); continue; }
    const b = /^[-•*]\s+(.+)$/.exec(t);
    if (b) { flushPara(); list.push(b[1].trim()); continue; }
    flushList();
    para.push(t);
  }
  flush();
  return out.join("\n");
}

// "2026-12-23" -> "23 December 2026" / "23 Δεκεμβρίου 2026" ('' when it is not a day).
export function blogDay(d, ed) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ""));
  if (!m) return "";
  const month = Number(m[2]) - 1;
  if (month < 0 || month > 11) return "";
  return `${Number(m[3])} ${ed.months[month]} ${m[1]}`;
}
export function londonDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// A row as it may be shown, or null (wrong language, slug, status, date, or no title).
export function cleanArticle(row, lang, today) {
  if (!row || row.lang !== lang || !BLOG_SLUG.test(String(row.slug || ""))) return null;
  // A translation: not shown before the translations step (Blog · Άρθρα, 13:15).
  if (String(row.translation_of ?? "").trim()) return null;
  if (row.status !== "published") return null;
  const day = String(row.published_at || "").slice(0, 10);
  if (!DAY.test(day) || day > today) return null;
  const title = oneLine(row.title, BLOG_LIMITS.title);
  if (!title) return null;
  const updated = String(row.updated_at || "").slice(0, 10);
  return {
    slug: row.slug, title, summary: oneLine(row.summary, BLOG_LIMITS.summary), body: row.body === undefined ? undefined : String(row.body ?? ""),
    published: day, updated: DAY.test(updated) && updated > day ? updated : "", author: oneLine(row.author, 80) || "Gear World",
    image: blogImage(row.image), imageAlt: oneLine(row.image_alt, BLOG_LIMITS.alt)
  };
}

// ---- D1 (read only) ----
const missingTable = err => /no such table/i.test(String((err && err.message) || err));
export async function listArticles(db, lang, today, limit = BLOG_LIMITS.list) {
  if (!db) return [];
  try {
    const r = await db.prepare(`SELECT lang, slug, title, summary, status, published_at, updated_at, author, image, image_alt, translation_of FROM ${BLOG_TABLE} WHERE lang = ? AND status = 'published' AND published_at <= ? AND (translation_of IS NULL OR translation_of = '') ORDER BY published_at DESC, id DESC LIMIT ?`)
      .bind(lang, today, limit).all();
    return ((r && r.results) || []).map(x => cleanArticle(x, lang, today)).filter(Boolean);
  } catch (err) {
    if (missingTable(err)) return [];
    throw err;
  }
}
export async function getArticle(db, lang, slug, today) {
  if (!db || !BLOG_SLUG.test(String(slug || ""))) return null;
  try {
    const row = await db.prepare(`SELECT lang, slug, title, summary, body, status, published_at, updated_at, author, image, image_alt, translation_of FROM ${BLOG_TABLE} WHERE lang = ? AND slug = ? AND status = 'published' AND published_at <= ? AND (translation_of IS NULL OR translation_of = '') LIMIT 1`)
      .bind(lang, slug, today).first();
    return cleanArticle(row, lang, today);
  } catch (err) {
    if (missingTable(err)) return null;
    throw err;
  }
}

// ---- The pages ----
// /blog -> /blog/; /blog/ = the list; /blog/<slug>/ = an article; /blog/<slug> -> /blog/<slug>/; anything else under
// /blog/ is a 404 of the blog; null = not a blog address.
export function blogRoute(pathname) {
  const p = String(pathname || "");
  if (p === "/blog") return { kind: "redirect", to: "/blog/" };
  if (p === "/blog/" || p === "/blog/index.html") return { kind: "index", path: "/blog/" };
  const m = /^\/blog\/([^/]+)(\/?)$/.exec(p);
  if (!m) return p.startsWith("/blog/") ? { kind: "missing", path: p } : null;
  if (!BLOG_SLUG.test(m[1])) return { kind: "missing", path: p };
  if (!m[2]) return { kind: "redirect", to: `/blog/${m[1]}/` };
  return { kind: "article", slug: m[1], path: `/blog/${m[1]}/` };
}
const BLOG_STYLE = `<style>
.gwb-lead{font-size:1.05rem;line-height:1.55;max-width:46rem}
.gwb-list{list-style:none;margin:1.5rem 0;padding:0;display:grid;gap:1rem;max-width:46rem}
.gwb-item{border:1px solid #d5dbe3;border-radius:12px;background:#fff;color:#0b2a4a}
.gwb-item a{display:block;padding:1rem 1.1rem;color:inherit;text-decoration:none}
.gwb-item a:hover,.gwb-item a:focus{background:#f4f6f9}
.gwb-item h2{margin:0 0 .35rem;font-size:1.15rem;color:#1f5fa8}
.gwb-item p{margin:0;line-height:1.5}
.gwb-date{display:block;margin-top:.45rem;font-size:.85rem;color:#5a6472}
.gwb-meta{color:#c9d4e3;font-size:.95rem}
.gwb-body{max-width:46rem;line-height:1.65;font-size:1.05rem}
.gwb-body h2{margin:1.8rem 0 .6rem;font-size:1.25rem}
.gwb-body ul{padding-left:1.2rem}
.gwb-body a{color:#6cb6ff}
.gwb-back{margin-top:2rem}
.gwb-thumb{display:block;aspect-ratio:16/9;margin:-1rem -1.1rem .8rem;border-radius:12px 12px 0 0;overflow:hidden;background:#f4f6f9}
.gwb-thumb img,.gwb-hero img{width:100%;height:100%;object-fit:cover;display:block}
.gwb-hero{max-width:46rem;margin:1rem 0 1.5rem;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#132238}
.gwb-cards{list-style:none;margin:1.5rem 0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.gwb-card{border:1px solid #d5dbe3;border-radius:12px;background:#fff;color:#0b2a4a;overflow:hidden}
.gwb-plink{display:flex;flex-direction:column;gap:.35rem;height:100%;padding:.75rem;color:inherit;text-decoration:none}
.gwb-photo{display:block;aspect-ratio:1/1;background:#f4f6f9;border-radius:8px;overflow:hidden}
.gwb-photo img{width:100%;height:100%;object-fit:contain}
.gwb-pname{font-weight:600;line-height:1.3}
.gwb-price{font-size:1.15rem;font-weight:700;color:#0b2a4a}
.gwb-price small{display:block;font-size:.75rem;font-weight:400;color:#5a6472}
.gwb-store{font-size:.85rem;color:#3d4652}
.gwb-go{margin-top:auto;align-self:flex-start;background:#1f5fa8;color:#fff;border-radius:999px;padding:.45rem .9rem;font-weight:600;font-size:.9rem}
.gwb-plink:hover .gwb-go,.gwb-plink:focus .gwb-go{background:#c45a00}
.gwb-body .gwb-cards a{color:inherit}
</style>`;
function shell(ed, { title, description, path, robots, body, crumb, ld, ogType = "website", image = "" }) {
  const url = ed.origin + path;
  const json = ld ? JSON.stringify(ld).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e") : "";
  return `<!doctype html>
<html lang="${ed.htmlLang}" data-gw-blog="${ed.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${escHtml(url)}">
<meta name="robots" content="${robots}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${escHtml(ed.site)}">
<meta property="og:locale" content="${ed.locale}">
<meta property="og:title" content="${escHtml(title)}">
<meta property="og:description" content="${escHtml(description)}">
<meta property="og:url" content="${escHtml(url)}">
<meta property="og:image" content="${escHtml(image ? absolute(image, ed) : `${ed.origin}${ed.lang === "el" ? "/og-gr.jpg" : "/og-hub.jpg"}`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/legal/legal.css?v=20261022">
${BLOG_STYLE}
${json ? `<script type="application/ld+json">${json}</script>` : ""}
</head>
<body>
<header class="lg-header">
  <div class="lg-wrap"><a class="lg-brand" href="/">Gear <span>World</span></a></div>
</header>
<main class="lg-wrap lg-main">
  <nav class="lg-crumbs" aria-label="${ed.lang === "el" ? "Διαδρομή" : "Breadcrumb"}"><a href="/">${escHtml(ed.crumbHome)}</a> <span aria-hidden="true">/</span> ${crumb}</nav>
  ${body}
</main>
${ed.footer}
</body>
</html>
`;
}
export function blogIndexHtml(ed, articles) {
  const items = articles.map(a => `<li class="gwb-item"><a href="/blog/${escHtml(a.slug)}/">${a.image ? `<span class="gwb-thumb"><img src="${escHtml(a.image)}" alt="${escHtml(a.imageAlt)}" loading="lazy" decoding="async"></span>` : ""}<h2>${escHtml(a.title)}</h2>${a.summary ? `<p>${escHtml(a.summary)}</p>` : ""}<span class="gwb-date"><time datetime="${a.published}">${escHtml(blogDay(a.published, ed))}</time></span></a></li>`);
  const ld = articles.length ? {
    "@context": "https://schema.org", "@type": "Blog", name: ed.h1, url: `${ed.origin}/blog/`, inLanguage: ed.htmlLang,
    blogPost: articles.map(a => ({ "@type": "BlogPosting", headline: a.title, url: `${ed.origin}/blog/${a.slug}/`, datePublished: a.published, ...(a.image ? { image: absolute(a.image, ed) } : {}) }))
  } : null;
  return shell(ed, {
    title: ed.title, description: ed.lead, path: "/blog/", robots: articles.length ? "index,follow" : "noindex,follow", ld,
    crumb: `<span>${escHtml(ed.crumb)}</span>`,
    body: `<h1>${escHtml(ed.h1)}</h1>
  <p class="gwb-lead">${escHtml(ed.lead)}</p>
  ${items.length ? `<ul class="gwb-list">\n${items.join("\n")}\n</ul>` : `<p class="gwb-lead">${escHtml(ed.empty)}</p>`}`
  });
}
export function blogArticleHtml(ed, a, products = new Map()) {
  const path = `/blog/${a.slug}/`;
  const meta = [`<time datetime="${a.published}">${escHtml(blogDay(a.published, ed))}</time>`];
  if (a.updated) meta.push(`${escHtml(ed.updated)} <time datetime="${a.updated}">${escHtml(blogDay(a.updated, ed))}</time>`);
  meta.push(`${escHtml(ed.by)} ${escHtml(a.author)}`);
  const ld = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: a.title, description: a.summary || undefined,
    datePublished: a.published, dateModified: a.updated || a.published, inLanguage: ed.htmlLang,
    author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: "Gear World" },
    mainEntityOfPage: ed.origin + path, ...(a.image ? { image: absolute(a.image, ed) } : {})
  };
  return shell(ed, {
    title: `${a.title} | Gear World`, description: a.summary || a.title, path, robots: "index,follow", ld, ogType: "article", image: a.image,
    crumb: `<a href="/blog/">${escHtml(ed.crumb)}</a> <span aria-hidden="true">/</span> <span>${escHtml(a.title)}</span>`,
    body: `<article>
  <h1>${escHtml(a.title)}</h1>
  <p class="gwb-meta">${meta.join(" · ")}</p>
  ${a.image ? `<figure class="gwb-hero"><img src="${escHtml(a.image)}" alt="${escHtml(a.imageAlt)}" decoding="async"></figure>` : ""}
  <div class="gwb-body">
${bodyHtml(a.body, ed, products)}
  </div>
  <p class="gwb-back"><a href="/blog/">← ${escHtml(ed.all)}</a></p>
</article>`
  });
}
function notFoundHtml(ed, path) {
  return shell(ed, {
    title: `${ed.gone} | Gear World`, description: ed.gone, path, robots: "noindex,follow",
    crumb: `<a href="/blog/">${escHtml(ed.crumb)}</a>`,
    body: `<h1>${escHtml(ed.gone)}</h1>
  <p class="gwb-lead">${escHtml(ed.goneLead)}</p>
  <p class="gwb-back"><a href="/blog/">← ${escHtml(ed.all)}</a></p>`
  });
}

// The paths of the published articles of one language, for the sitemap of gearworld.gr ([] on any error).
export async function blogSitemapPaths(env, lang, now = new Date()) {
  try {
    const list = await listArticles(env && env.gear_world_registry, lang, londonDay(now), 500);
    return list.length ? ["/blog/", ...list.map(a => `/blog/${a.slug}/`)] : [];
  } catch (_) { return []; }
}

// The answer of a blog address (null for any other address). isGr: the page is gearworld.gr's (Greek rows), else the
// Hub's (English rows). One copy per page for 5 minutes (Cache API); HEAD answers without a body.
export async function blogResponse(request, env, ctx, isGr, opts = {}) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const route = blogRoute(url.pathname);
  if (!route) return null;
  const ed = blogEdition(isGr ? "el" : "en");
  if (route.kind === "redirect") return new Response(null, { status: 301, headers: { Location: route.to, "Cache-Control": "public, max-age=3600" } });
  const html = (text, status, cache) => new Response(request.method === "HEAD" ? null : text, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache, "Content-Language": ed.htmlLang, "X-Content-Type-Options": "nosniff" }
  });
  if (route.kind === "missing") return html(notFoundHtml(ed, route.path), 404, "public, max-age=300");
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  const key = new Request(`${ed.origin}/__blog-${BLOG_CACHE_VERSION}-${ed.lang}${route.path}`, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) return html(await hit.text(), Number(hit.headers.get("X-GW-Blog-Status")) || 200, `public, max-age=${BLOG_CACHE_SECONDS}`);
    } catch (_) { /* no copy */ }
  }
  const db = env && env.gear_world_registry;
  const today = londonDay(opts.now || new Date());
  let text;
  let status = 200;
  try {
    if (route.kind === "index") {
      text = blogIndexHtml(ed, await listArticles(db, ed.lang, today));
    } else {
      const a = await getArticle(db, ed.lang, route.slug, today);
      const refs = a ? productRefs(a.body) : [];
      if (a) text = blogArticleHtml(ed, a, refs.length ? await blogProducts(refs, ed, opts.fetcher || fetch) : new Map());
      else { text = notFoundHtml(ed, route.path); status = 404; }
    }
  } catch (err) {
    console.error("blog read failed", err && err.message);
    return html(shell(ed, { title: ed.busy, description: ed.busy, path: route.path, robots: "noindex,follow", crumb: `<a href="/blog/">${escHtml(ed.crumb)}</a>`, body: `<h1>${escHtml(ed.busy)}</h1>` }), 503, "no-store");
  }
  if (cache) {
    const put = cache.put(key, new Response(text, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${BLOG_CACHE_SECONDS}`, "X-GW-Blog-Status": String(status) } })).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
  }
  return html(text, status, `public, max-age=${BLOG_CACHE_SECONDS}`);
}
