#!/usr/bin/env node
// Gear World QA gate. READ-ONLY: only GET requests.
// Checks a running site against the rules in docs/LESSONS.md and exits 1 if any rule fails.
//
// Usage:
//   node tools/qa-gate.mjs <baseUrl> --site sites/tgw [--prelaunch] [--live] [--out report.txt]
//   node tools/qa-gate.mjs https://mensgearworld.com --config-free --domain mensgearworld.com   (audit an older site)
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeGtin } from '../src/lib/gtin.js';
import { legacySlug } from '../src/db.js';
import { savingClaims } from './gwh-guides.mjs';

const args = process.argv.slice(2);
const base = (args.find(a => /^https?:\/\//.test(a)) || 'http://127.0.0.1:8787').replace(/\/$/, '');
const opt = name => args.includes(`--${name}`);
const val = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : ''; };

const siteDir = val('site');
let site = null;
if (siteDir) site = (await import(pathToFileURL(resolve(siteDir, 'site.config.js')).href)).default;
const domain = val('domain') || (site ? site.domain : new URL(base).hostname);
const canonicalOrigin = `https://${domain}`;

const results = [];
function check(lesson, ok, name, detail = '') {
  results.push({ lesson, ok: Boolean(ok), name, detail });
}

// Retailer links (/out/, /go/) are checked with HEAD and a browser user agent: the Cloudflare bot rule blocks
// bot user agents there (lessons L32), and the Worker records clicks only for GET, so a check never counts as one.
const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36 GearWorldQA';
async function get(path, { redirect = 'manual', method = 'GET' } = {}) {
  const url = path.startsWith('http') ? path : base + path;
  const outLink = method === 'HEAD' && /^\/(out|go)\//.test(path);
  // Otherwise "bot" in the user agent: our Worker never records a click from this checker.
  const ua = outLink ? BROWSER_UA : 'GearWorldQA-bot/1.0 (+read-only check)';
  // A retailer link answers at once only to a click from one of our pages (lessons L291): the check says it is one.
  const headers = outLink ? { 'User-Agent': ua, Referer: `${base}/`, 'Sec-Fetch-Site': 'same-origin' } : { 'User-Agent': ua };
  const r = await fetch(url, { method, redirect, headers });
  const body = r.status === 204 ? '' : await r.text();
  return { status: r.status, headers: r.headers, body, url };
}

// ---------- HTML helpers (regex based; pages are generated, so this is predictable) ----------
const stripNetwork = h => h.replace(/<section data-gw-network[\s\S]*?<\/section>/g, '');
const all = (h, re) => [...h.matchAll(re)];
const textOf = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
const title = h => textOf((h.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
const canonical = h => (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || '';
const robots = h => (h.match(/<meta name="robots" content="([^"]+)"/) || [])[1] || 'index,follow';
const jsonLd = h => all(h, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).map(m => {
  try { return JSON.parse(m[1]); } catch { return { __invalid: true }; }
});

const pageTitles = new Map();

// Words of a shop that sells, ships or takes payment, or that claims a partnership (Google Ads review, lessons L101-L103).
// Read from the page as the server sends it (meta description, aria labels and alt texts too), without the names that
// stay untranslated (translate="no": products, brands, retailers) and without the rel="sponsored" of affiliate links.
const SHOP_WORDS = /\b(add to (cart|basket|bag)|buy now|order now|shop now|shop by category|shop through|our (shops?|stores?|retailers|partners|stock)|retailer partners?|partner (shops?|stores?|retailers)|affiliate partners|trusted retailers|gear world retailers|UK (shoppers|retailers)|we (deliver|ship|dispatch)\b|free (delivery|shipping)|official (store|shop|retailer|partner|stockist|reseller)|authori[sz]ed (dealer|retailer|reseller|stockist|partner)|sponsored (card|partner|listing))/i;
function withoutKeptNames(h) {
  return h.replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<(h1|h2|h3|p|span|strong|a|dd|td|li|div|th)\b[^>]*translate="no"[^>]*>[\s\S]*?<\/\1>/g, ' ')
    .replace(/\srel="[^"]*"/g, ' ');
}

function htmlChecks(path, res, { expectStatus = 200, indexable = true } = {}) {
  const h = res.body;
  const ct = res.headers.get('content-type') || '';
  check('L05', res.status === expectStatus, `${path}: status ${expectStatus}`, `got ${res.status}`);
  check('L05', /text\/html/i.test(ct) && /charset=utf-8/i.test(ct), `${path}: Content-Type has charset=utf-8`, ct);
  for (const hname of ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security', 'content-security-policy']) {
    check('L06', res.headers.has(hname), `${path}: header ${hname}`);
  }
  // Security fixes (lessons L106): HSTS one year with the subdomains (no preload); Turnstile loads only when someone
  // starts to use the "Get deal updates" form, never with the page.
  check('L106', res.headers.get('strict-transport-security') === 'max-age=31536000; includeSubDomains', `${path}: HSTS one year with the subdomains`, res.headers.get('strict-transport-security'));
  check('L106', !/<script[^>]+challenges\.cloudflare\.com/.test(h), `${path}: Turnstile is not loaded with the page`);
  const kb = Buffer.byteLength(h) / 1024;
  check('L02', kb < 100, `${path}: HTML under 100 KB`, `${kb.toFixed(1)} KB`);
  const styleTags = all(h, /<style\b/g).length;
  const inlineScripts = all(h, /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/g).length;
  const styleAttrs = all(h, /\sstyle="/g).length;
  check('L02', styleTags === 0 && inlineScripts === 0 && styleAttrs === 0, `${path}: no inline <style>, <script> or style=""`,
    `style tags ${styleTags}, inline scripts ${inlineScripts}, style attributes ${styleAttrs}`);
  const h1 = all(h, /<h1\b/g).length;
  check('L03', h1 === 1, `${path}: exactly one <h1>`, `found ${h1}`);
  const h2s = all(h, /<h2[^>]*>([\s\S]*?)<\/h2>/g).map(m => textOf(m[1]));
  const dupH2 = h2s.filter((x, i) => h2s.indexOf(x) !== i && !/^(Categories|About this site|Gear World network)$/.test(x));
  check('L03', dupH2.length === 0, `${path}: no repeated section headings`, dupH2.join(', '));
  // One search box per page: the header's; on the home page the hero's (the site's CSS hides the header's there).
  const boxes = all(h, /<form class="search ([\w-]*)"/g).map(m => m[1]).join(', ');
  const wantBoxes = path === '/' ? 'masthead-search, hero-search' : 'masthead-search';
  check('L03', boxes === wantBoxes, `${path}: one search box`, boxes);
  const t = title(h);
  check('L10', t.length >= 10 && t.length <= 110, `${path}: <title> present (10-110 chars)`, t);
  if (indexable && expectStatus === 200 && robots(h).startsWith('index')) {
    const want = canonicalOrigin + path;
    check('L11', canonical(h) === want, `${path}: canonical points to itself`, `${canonical(h)} vs ${want}`);
    if (pageTitles.has(t)) check('L10', false, `${path}: unique <title>`, `same as ${pageTitles.get(t)}`);
    else pageTitles.set(t, path);
  }
  if (site) {
    const body = stripNetwork(h);
    // A marker must start a word: "Men's Gear" must not match inside "Women's Gear".
    const found = site.foreignMarkers.filter(mk => (/^[A-Z]{3}$/.test(mk) ? new RegExp(`\\b${mk}\\b`) : new RegExp('(?<![A-Za-z])' + mk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).test(body));
    check('L01', found.length === 0, `${path}: no names or text from other sites`, found.join(', '));
  }
  for (const link of ['/privacy/', '/terms/', '/cookies/', '/how-we-make-money/', '/contact/']) {
    check('L17', h.includes(`href="${link}"`), `${path}: footer links to ${link}`);
  }
  check('L17', h.includes(`&copy; ${new Date().getUTCFullYear()}`), `${path}: footer shows the current year`);
  for (const ld of jsonLd(h)) check('L12', !ld.__invalid, `${path}: JSON-LD is valid JSON`);
  if (site) {
    const words = withoutKeptNames(h).match(SHOP_WORDS);
    check('L103', !words, `${path}: no shop or partner wording (we do not sell, ship or take payment)`, words ? words[0] : '');
  }
  // Lessons L31: /assets/ files are cached for a year, so every link to them carries ?v=<version>.
  // Fonts are the exception: they must match the stylesheet's url() exactly, and a new font gets a new file name.
  const unversioned = all(h, /(?:href|src|srcset)="(\/assets\/[^"?#\s]+)(?=[#"\s])/g).map(x => x[1]).filter(u => !u.startsWith('/assets/fonts/'));
  if (site) check('L31', unversioned.length === 0, `${path}: every /assets/ link has ?v= (no stale files from the year-long cache)`, unversioned.slice(0, 3).join(' '));
}

// ---------- run ----------
const stats = await get('/api/stats');
// total: the UK view (/api/stats products, what the sitemaps list). shown: what this checker sees, asking without a
// country: since lessons L151 the "all" view of every country that is not open, every fresh product (all_products).
let total = 0;
let shown = 0;
try { const s = JSON.parse(stats.body); total = s.products || 0; shown = s.all_products || total; } catch { /* old sites */ }
check('L09', stats.status === 200, '/api/stats answers', `status ${stats.status}`);

// Home
const home = await get('/');
htmlChecks('/', home);
const fmtShown = new Intl.NumberFormat('en-GB').format(shown);
check('L09', shown === 0 || home.body.includes(fmtShown), '/: real product count is in the HTML (not filled in later by JavaScript)', `expected ${fmtShown} (the all view, L151)`);
check('L09', !/>\s*0\s*(products|PRODUCTS)/.test(home.body) || total === 0, '/: no "0 products" placeholder');
// "<retailer> delivers to" (lessons L62, L101, L102): the card says who delivers, with the retailer name untranslated.
const SHIP_WORD = /<span class="ship-word"><span data-i18n="\{0\} delivers to" data-i18n-0="[^"]+" data-i18n-keep="0"><span translate="no">[^<]+<\/span> delivers to<\/span><\/span>:/;
if (site && site.deliversTo && total > 0) {
  check('L62', new RegExp(`<p class="label-ship" data-ship="[A-Z ]+">[\\s\\S]*?${SHIP_WORD.source}`).test(home.body), '/: product cards say where the retailer delivers ("<retailer> delivers to")');
}
if (site) check('L102', !/<span class="ship-word">Delivers to<\/span>|>Delivers to:/.test(home.body), '/: never a bare "Delivers to" on a card (the retailer delivers, not Gear World)');
// Lessons L103: "Browse by category", and the retailer name of every "View at" button in its own translate="no" span.
if (site) check('L103', /<a class="btn btn-gold" href="#cats-h">Browse by category<\/a>/.test(home.body) && /<h2 id="cats-h">Browse by category<\/h2>/.test(home.body), '/: "Browse by category" (not "Shop by category")');
const VIEW_AT = /<span data-i18n="View at \{0\}"([^>]*)>View at ([\s\S]*?)<\/span><\/a>/g;
const viewAtKept = h => all(h, VIEW_AT).every(m => /data-i18n-keep="0"/.test(m[1]) && /^<span translate="no">[^<]*<\/span>$/.test(m[2]));
if (site && total > 0) check('L103', all(home.body, VIEW_AT).length > 0 && viewAtKept(home.body), '/: every "View at <retailer>" keeps the retailer name untranslated (translate="no")');

// Categories
const categoryPaths = site ? site.categories.map(c => `/category/${c.slug}/`) : all(home.body, /href="(\/category\/[^"?#]+\/)"/g).map(m => m[1]).filter((v, i, a) => a.indexOf(v) === i);
let productPaths = [];
const emptyCategories = new Set();
for (const p of categoryPaths) {
  const r = await get(p);
  // A thin category (fewer than 20 visible products, lessons L107) is noindex and out of the sitemap, like an empty one.
  const thin = /data-thin-category/.test(r.body);
  htmlChecks(p, r, { indexable: !/data-empty-category/.test(r.body) && !thin });
  const cards = all(r.body, /href="(\/product\/[^"]+\/)"/g).map(m => m[1]);
  if (thin) {
    emptyCategories.add(p);
    check('L107', cards.length > 0 && /noindex/.test(robots(r.body)), `${p}: a thin category lists its products and is noindex`);
  } else if (/data-empty-category/.test(r.body)) {
    // A category with no products yet: honest "coming soon", kept out of Google until it has products.
    emptyCategories.add(p);
    check('L10', cards.length === 0 && /noindex/.test(robots(r.body)), `${p}: empty category says "coming soon" and is noindex`);
  } else {
    check('L10', total === 0 || cards.length > 0 || r.body.includes('No products match'), `${p}: products are in the HTML`, `${cards.length} product links`);
  }
  productPaths.push(...cards.slice(0, 1));
}
check('L10', emptyCategories.size < categoryPaths.length || total === 0 || all(home.body, /href="\/product\//g).length > 0, 'at least one category has products');

// Product pages
productPaths = [...new Set(productPaths)].slice(0, 6);
for (const p of productPaths) {
  const r = await get(p);
  htmlChecks(p, r);
  const out = r.body.match(/<a class="btn btn-deal[^"]*" href="(\/out\/\d+)" rel="([^"]+)"/);
  check('L20', Boolean(out), `${p}: has a button to the retailer (/out/<id>)`);
  if (out) check('L20', /sponsored/.test(out[2]) && /nofollow/.test(out[2]), `${p}: retailer link is rel="sponsored nofollow"`, out[2]);
  if (site && site.deliversTo) {
    check('L62', /<dt><span data-i18n="\{0\} delivers to"[^>]*><span translate="no">[^<]+<\/span> delivers to<\/span><\/dt><dd class="ship-dd">[\s\S]*?(data-country="[A-Z]{2}"|>Worldwide<)/.test(r.body), `${p}: says where the retailer delivers ("<retailer> delivers to")`);
    check('L102', !/<span class="ship-word">Delivers to<\/span>/.test(r.body), `${p}: the price list says "<retailer> delivers to" too, never a bare "Delivers to"`);
  }
  // Google Ads review (lessons L101): the page says who sells the product, and that it is not Gear World.
  check('L101', /<dt>Sold by<\/dt><dd><span translate="no">[^<]+(?:<img [^>]+>)?<\/span> <span class="not-us">\(not by Gear World\)<\/span><\/dd>/.test(r.body), `${p}: "Sold by <retailer> (not by Gear World)"`);
  check('L101', /<dt><span data-i18n="Stock at \{0\}"[^>]*>Stock at (?:<span translate="no">)?[^<]+(?:<\/span>)?<\/span><\/dt>/.test(r.body), `${p}: "Stock at <retailer>"`);
  if (site) {
    check('L103', /<dt><span data-i18n="Stock at \{0\}" data-i18n-0="[^"]+" data-i18n-keep="0">Stock at <span translate="no">[^<]+<\/span><\/span><\/dt>/.test(r.body), `${p}: "Stock at <retailer>" keeps the retailer name untranslated`);
    check('L103', all(r.body, VIEW_AT).length > 0 && viewAtKept(r.body), `${p}: every "View at <retailer>" (the button and the price list) keeps the retailer name untranslated`);
  }
  check('L101', !/<dt>Retailer<\/dt>|<dt>Stock<\/dt>/.test(r.body), `${p}: no bare "Retailer" or "Stock" label`);
  const prod = jsonLd(r.body).find(x => x['@type'] === 'Product');
  check('L12', Boolean(prod), `${p}: Product structured data present`);
  if (prod) {
    const gtinKeys = Object.keys(prod).filter(k => /^gtin/.test(k));
    for (const k of gtinKeys) check('L12', normalizeGtin(prod[k]) === String(prod[k]), `${p}: ${k} passes the GS1 check digit`, String(prod[k]));
    check('L12', prod.offers && Number(prod.offers.lowPrice) > 0 && Number(prod.offers.highPrice) >= Number(prod.offers.lowPrice), `${p}: offer has a price`);
    // Google Ads review (lessons L101): the markup of a comparison page, never the one of a shop that sells.
    check('L101', prod.offers && prod.offers['@type'] === 'AggregateOffer' && !prod.offers.seller && Number(prod.offers.offerCount) >= 1, `${p}: AggregateOffer (product snippet), no Offer and no seller`);
  }
  // Lessons L206: a product with extra photos gets a gallery whose extra photos are not fetched with the page (data-src,
  // a 1x1 image, loading="lazy"), with every photo in the structured data, and no inline handler (CSP).
  const gallery = r.body.match(/<div class="product-photo product-gallery" data-gallery>([\s\S]*?)<\/div>\s*<div class="product-label">/);
  if (gallery) {
    const imgs = all(gallery[1], /<img ([^>]+)>/g).map(m => m[1]);
    check('L206', imgs.length >= 2 && !/loading=|data-src=/.test(imgs[0]) && imgs.slice(1).every(a => /\bsrc="data:image\/gif;base64,[^"]+"/.test(a) && /\bdata-src="https:\/\/[^"]+"/.test(a) && /\bloading="lazy"/.test(a)),
      `${p}: photo gallery: the main photo as before, the others only on a swipe or a click (data-src, lazy)`);
    check('L206', Boolean(prod) && Array.isArray(prod.image) && prod.image.length === imgs.length, `${p}: Product structured data lists every photo of the gallery`, `${prod && prod.image ? prod.image.length : 0} vs ${imgs.length}`);
    check('L206', !/\son[a-z]+="/.test(gallery[1]), `${p}: photo gallery without inline handlers (CSP)`);
  }
  // Only on sites built from this repo: older sites might record a click even for a check, so they are skipped.
  if (out && site) {
    const o = await get(out[1], { method: 'HEAD' });
    const loc = o.headers.get('location') || '';
    check('L15', o.status === 302 && /^https?:\/\//.test(loc), `${out[1]}: redirects to the retailer`, `${o.status} ${loc.slice(0, 80)}`);
    check('L15', /noindex/i.test(o.headers.get('x-robots-tag') || ''), `${out[1]}: X-Robots-Tag noindex`);
    if (/awin1\.com/.test(loc)) check('L15', /[?&]clickref=/.test(loc), `${out[1]}: Awin link carries a clickref`);
  }
}

// Deals, info, search, 404
for (const p of ['/deals/', '/about/', '/how-we-make-money/', '/contact/', '/privacy/', '/cookies/', '/terms/']) {
  const r = await get(p);
  htmlChecks(p, r);
  // Google Ads review (lessons L101): who runs the network, in the footer of every page and at the top of /about/.
  if (site) check('L101', /<p class="footer-legal"><span translate="no">&copy; \d{4} Gear World<\/span> · <span>Run by Evangelos Kalogerakis, United Kingdom<\/span> · <span>We don't sell products: we link to retailers and may earn a commission\.<\/span><\/p>/.test(r.body), `${p}: footer says who runs Gear World and that it sells nothing`);
  if (site && p === '/about/') {
    check('L101', /<p class="about-lead">Gear World is a network of independent product search and price-comparison sites from the same publisher\. We do not sell products, take payments or handle deliveries\./.test(r.body), '/about/: says what Gear World is and what it does not do');
    check('L101', /<p class="about-run"><span>Run by Evangelos Kalogerakis, United Kingdom<\/span><\/p>/.test(r.body), '/about/: "Run by Evangelos Kalogerakis, United Kingdom"');
    check('L101', /<a href="mailto:contact@gearworldhub\.com" translate="no">contact@gearworldhub\.com<\/a>/.test(r.body), '/about/: contact@gearworldhub.com');
    check('L101', !/UK retailers/.test(r.body), '/about/: never "UK retailers"');
  }
  if (opt('prelaunch')) check('L17', !r.body.includes('To be completed before launch'), `${p}: no placeholder text`);
}
// No "offers" promise without real retailer offers (Google Ads review, lessons L102): the seasonal banner speaks of gifts
// or of comparing prices, and shows only above a list that has something in it (the codes page is checked under L32).
if (site) {
  for (const p of ['/deals/', '/discount-codes/']) {
    const r = await get(p);
    check('L102', !/Christmas offers|Black Friday offers|Halloween offers|Seasonal offers/.test(r.body), `${p}: no seasonal "offers" wording`);
    const listed = p === '/deals/' ? /href="\/out\/\d+"/.test(r.body) : /class="promo-card/.test(r.body);
    check('L102', !/class="season-banner/.test(r.body) || listed, `${p}: the seasonal banner shows only above real ${p === '/deals/' ? 'price drops' : 'codes'}`);
  }
}
// Google Ads compliance (lessons L107): the feed's RRP is shown as "RRP £x", never as a "was" price or a saving, and
// no page speaks of price drops (the sites keep no price history they could prove one with).
if (site) {
  for (const p of ['/', '/deals/', '/how-we-make-money/', ...productPaths.slice(0, 3)]) {
    const r = await get(p);
    check('L107', !/price drops?|previous price|Save \d+%|class="was"|class="tag-save"/i.test(r.body), `${p}: no price-drop or "was price" wording`);
  }
  // The Hub files in this copy of the code (gift guides, deals, scripts): no "previous price", <s> or gd-save.
  const hubClaims = savingClaims();
  check('L107', hubClaims.length === 0, 'sites/gwh/public: no "previous price", <s> or gd-save', hubClaims.slice(0, 5).join('; '));
}
const search = await get('/search?q=usb');
htmlChecks('/search?q=usb', search, { indexable: false });
check('L10', /noindex/.test(robots(search.body)), '/search: noindex');
const missing = await get('/this-page-does-not-exist-qa');
htmlChecks('/this-page-does-not-exist-qa', missing, { expectStatus: 404, indexable: false });

// robots and sitemaps
const rb = await get('/robots.txt');
check('L10', rb.status === 200 && /Sitemap: https:\/\//.test(rb.body), '/robots.txt lists the sitemap');
check('L15', /Disallow: \/out\//.test(rb.body), '/robots.txt blocks /out/');
const sm = await get('/sitemap.xml');
const maps = all(sm.body, /<loc>([^<]+)<\/loc>/g).map(m => m[1]);
check('L10', sm.status === 200 && maps.length >= 1, '/sitemap.xml is a sitemap index', `${maps.length} sitemaps`);
let productUrls = 0;
let staticUrls = [];
for (const m of maps) {
  const path = new URL(m).pathname;
  const r = await get(path);
  const locs = all(r.body, /<loc>([^<]+)<\/loc>/g).map(x => x[1]);
  if (/sitemap-static/.test(path)) staticUrls = locs;
  else productUrls += locs.length;
  check('L11', locs.every(l => l.startsWith(canonicalOrigin + '/')), `${path}: every URL uses ${canonicalOrigin}`);
}
// With the index allowlist (site.seoIndex, src/lib/seo-index.js) and a filled seo_index the sitemaps list only the products
// on it, never more than the active ones; without the table (or with it empty) every active product, as before.
const allowlist = Boolean(site && site.seoIndex === true);
check('L10', allowlist ? productUrls <= total : productUrls === total, allowlist ? 'sitemaps list only active products (index allowlist)' : 'sitemaps list every active product', `${productUrls} URLs, ${total} products`);
for (const p of categoryPaths) {
  if (emptyCategories.has(p)) check('L10', !staticUrls.includes(canonicalOrigin + p), `sitemap-static leaves out the empty or thin category ${p} (noindex)`);
  else check('L10', staticUrls.includes(canonicalOrigin + p), `sitemap-static lists ${p}`);
}

// public/ allowlist (lessons L04)
if (siteDir) {
  const pubDir = join(siteDir, 'public');
  const allow = readFileSync(join(siteDir, 'public-allowlist.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  const toRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
  const walk = d => readdirSync(d).flatMap(n => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
  const files = existsSync(pubDir) ? walk(pubDir).map(f => relative(pubDir, f).split('\\').join('/')) : [];
  const extra = files.filter(f => !allow.some(a => toRe(a).test(f)));
  check('L04', extra.length === 0, 'public/ only has allowed files', extra.join(', '));
}

// Gear World Hub search (lessons L22): the hub reads /api/products and links to /?search=<q>&highlight=<id>
if (site) {
  const api = await get('/api/products?search=a&page=1&limit=8');
  let first = null;
  try { first = (JSON.parse(api.body).products || [])[0] || null; } catch { first = null; }
  const need = ['id', 'product_name', 'brand', 'retailer', 'site_category', 'price', 'currency', 'stock_status', 'image_url'];
  check('L22', api.status === 200 && (total === 0 || (first && need.every(k => k in first))), '/api/products: has the fields the hub search reads', first ? Object.keys(first).join(',') : String(api.status));
  if (first) {
    const h = await get(`/?search=x&highlight=${first.id}`);
    const loc = h.headers.get('location') || '';
    check('L22', h.status === 302 && new RegExp(`-${first.id}/$`).test(loc), '/?highlight=<id> (hub link) opens that product', `${h.status} ${loc}`);
  }
  const s = await get('/?search=laptop');
  check('L22', s.status === 302 && /\/search\?q=laptop$/.test(s.headers.get('location') || ''), '/?search=<q> (hub link) opens the search page', `${s.status} ${s.headers.get('location')}`);
}

// Compare 2-4 products (lessons L23): the site says "compare", so the tool must exist and be honest.
if (site) {
  check('L23', /data-compare="\d+"/.test(home.body), '/: product cards have a Compare button');
  const cat = site.categories[0] ? site.categories[0].slug : '';
  const list = await get(`/api/products?category=${cat}&limit=3`);
  let ps = [];
  try { ps = JSON.parse(list.body).products || []; } catch { ps = []; }
  if (ps.length >= 2) {
    const c = await get(`/compare/?ids=${ps[0].id},${ps[1].id}`);
    check('L23', c.status === 200, '/compare/: opens with 2 products', String(c.status));
    check('L23', /<meta name="robots" content="noindex/.test(c.body), '/compare/: noindex (address changes with the products)');
    check('L23', (c.body.match(/href="\/out\/\d+" rel="sponsored nofollow/g) || []).length >= 2, '/compare/: a retailer button for every product');
    check('L23', c.body.includes('Our pick') || c.body.includes('we do not pick one'), '/compare/: our pick, or why there is none');
    check('L23', c.body.includes('How we pick:'), '/compare/: the pick rule is shown');
    check('L102', /<th scope="row">Sold by<\/th>/.test(c.body) && /<th scope="row">Stock at the retailer<\/th>/.test(c.body) && (!site.deliversTo || /<th scope="row">The retailer delivers to<\/th>/.test(c.body)) && !/<th scope="row">(Retailer|Stock|Delivers to)<\/th>/.test(c.body), '/compare/: "Sold by", "Stock at the retailer"' + (site.deliversTo ? ', "The retailer delivers to"' : '') + ': never a bare "Retailer", "Stock" or "Delivers to"');
  }
  const bad = await get('/compare/?ids=abc,0,-1');
  check('L23', bad.status === 200 && bad.body.includes('Choose 2 to'), '/compare/: bad ids show the help text');
}

// Languages (lessons L24): the same 11 as the hub, one small dictionary file per language.
if (site && (site.languages || []).length > 1) {
  const sel = (home.body.match(/<select data-pref="lang"[\s\S]*?<\/select>/) || [''])[0];
  const codes = all(sel, /<option value="([^"]+)"/g).map(m => m[1]);
  check('L24', codes.length === site.languages.length, `/: language picker lists ${site.languages.length} languages`, codes.join(','));
  check('L24', /<html lang="en-GB"/.test(home.body), '/: pages are written in English by the server (one canonical page per address)');
  for (const l of site.languages.filter(x => x.code !== 'en-GB')) {
    const r = await get(`/assets/i18n/${l.code}.json?v=${encodeURIComponent(site.assetVersion)}`, { redirect: 'follow' });
    let n = 0;
    try { n = Object.keys(JSON.parse(r.body)).length; } catch { n = 0; }
    check('L24', r.status === 200 && n > 0, `/assets/i18n/${l.code}.json loads`, `${r.status}, ${n} texts`);
  }
  check('L24', /translate="no"/.test(home.body), '/: product names, brands and retailers are marked translate="no"');
}

// Currencies (lessons L25): prices stay in the retailer's currency, with "≈" in the visitor's currency.
if (site && (site.displayCurrencies || []).length > 1) {
  const sel = (home.body.match(/<select data-pref="currency"[\s\S]*?<\/select>/) || [''])[0];
  const codes = all(sel, /<option value="([^"]+)"/g).map(m => m[1]);
  check('L25', codes.join(',') === site.displayCurrencies.join(','), `/: currency picker lists ${site.displayCurrencies.join(', ')}`, codes.join(','));
  check('L25', /data-price="\d+\.\d{2}" data-currency="[A-Z]{3}"/.test(home.body), '/: prices carry data-price for the converted price');
  const fx = await get('/api/fx');
  let d = null;
  try { d = JSON.parse(fx.body); } catch { d = null; }
  check('L25', fx.status === 200 && d && d.base === site.currency && typeof d.rates === 'object', '/api/fx answers with the site currency as base', fx.body.slice(0, 120));
  if (d && d.ok) {
    const others = site.displayCurrencies.filter(c => c !== site.currency);
    check('L25', others.every(c => Number(d.rates[c]) > 0), '/api/fx has a rate for every display currency', JSON.stringify(d.rates));
  }
}

// Saved list (lessons L26, L101; the "Gear Cart" until 7 Nov 2026): a list in the browser; every retailer button
// goes through /out/<id>. No cart, quantity or total anywhere (Google Ads, "unacceptable business practices").
if (site && site.cart) {
  check('L101', /data-cart="\d+"/.test(home.body) && /\+ Save<\/button>/.test(home.body), '/: product cards have a + Save button');
  check('L101', /href="\/saved\/"[^>]*data-cart-link/.test(home.body) && /#saved"/.test(home.body), '/: header links to the saved list, with the bookmark icon');
  check('L101', !/\+ Cart<|Gear Cart|>Cart</.test(home.body), '/: no "Cart" anywhere');
  const cat = site.categories[0] ? site.categories[0].slug : '';
  const list = await get(`/api/products?category=${cat}&limit=2`);
  let ps = [];
  try { ps = JSON.parse(list.body).products || []; } catch { ps = []; }
  if (ps.length) {
    const c = await get(`/saved/?items=${ps.map(p => p.id).join(',')},abc,0`);
    htmlChecks('/saved/?items=…', c, { indexable: false });
    check('L26', /<meta name="robots" content="noindex/.test(c.body), '/saved/: noindex');
    const outs = (c.body.match(/href="\/out\/\d+" rel="sponsored nofollow/g) || []).length;
    check('L26', outs === ps.length, '/saved/: a retailer button through /out/ for every item', `${outs} buttons, ${ps.length} items`);
    check('L26', !/awin1\.com/.test(c.body), '/saved/: no direct affiliate links (clicks must go through /out/)');
    check('L26', c.body.includes(`data-cart-items="${ps.map(p => p.id).join(',')}"`), '/saved/: bad items are dropped, good ones kept');
    check('L101', !/Estimated total|class="qty"|Quantity/.test(c.body), '/saved/: no total and no quantity');
    const old = await get(`/cart/?items=${ps.map((p, i) => `${p.id}:${i + 2}`).join(',')}`);
    check('L101', old.status === 301 && (old.headers.get('location') || '').endsWith(`/saved/?items=${ps.map(p => p.id).join(',')}`), '/cart/?items=… (older addresses) leads to /saved/ with the same products');
  }
  const empty = await get('/saved/');
  check('L26', empty.status === 200 && /Your saved list is empty/.test(empty.body), '/saved/: an empty list explains what to do');
  check('L26', /Disallow: \/saved\//.test(rb.body), '/robots.txt blocks /saved/');
}

// Voice search: the microphone is allowed for this site's own pages only.
if (site && site.voiceSearch) {
  check('L06', /microphone=\(self\)/.test(home.headers.get('permissions-policy') || ''), 'Permissions-Policy allows the microphone for this site only', home.headers.get('permissions-policy'));
  check('L06', /camera=\(\)/.test(home.headers.get('permissions-policy') || ''), 'Permissions-Policy keeps the camera off until camera search exists');
  check('L22', /data-voice/.test(home.body), '/: search boxes have a microphone button');
}

// Older database kept as it is (lessons L28): product addresses must be the ones the old site used.
if (site && site.database && site.database.layout === 'legacy') {
  const api = await get('/api/products?limit=60');
  let ps = [];
  try { ps = JSON.parse(api.body).products || []; } catch { ps = []; }
  const wrong = ps.filter(x => new URL(x.product_url).pathname !== `/product/${legacySlug(x.product_name)}-${x.id}/`);
  check('L28', ps.length > 0 && wrong.length === 0, 'product addresses are the same as on the old site', wrong.slice(0, 3).map(x => x.product_url).join(' '));
  const known = new Set(Object.values(site.database.categories).flat());
  check('L28', ps.every(x => x.site_category), '/api/products keeps the old category name for the Hub');
  const unmapped = [...new Set(ps.map(x => x.site_category).filter(c => !known.has(c)))];
  if (unmapped.length) console.warn(`note: categories in the database without a page: ${unmapped.join(', ')}`);
}

// Retailer links earn commission (lessons L29): for every retailer with an Awin programme, /out/ goes to Awin.
if (site && site.awin && site.awin.advertisers) {
  for (const [retailer, mid] of Object.entries(site.awin.advertisers)) {
    const list = await get(`/api/products?retailer=${encodeURIComponent(retailer)}&limit=3`);
    let ps = [];
    try { ps = JSON.parse(list.body).products || []; } catch { ps = []; }
    for (const x of ps.filter(y => y.retailer === retailer).slice(0, 2)) {
      const o = await get(`/out/${x.id}`, { method: 'HEAD' });
      const loc = o.headers.get('location') || '';
      let u = null;
      try { u = new URL(loc); } catch { u = null; }
      const ok = u && u.hostname === 'www.awin1.com' && /[?&]clickref=/.test(loc) &&
        (u.searchParams.get('awinaffid') === String(site.awin.publisherId) || u.searchParams.get('a') === String(site.awin.publisherId)) &&
        (u.searchParams.get('awinmid') === String(mid) || u.searchParams.get('m') === String(mid));
      check('L29', ok, `/out/${x.id} (${retailer}) goes through Awin with our publisher id`, loc.slice(0, 140));
    }
  }
}

// Discount codes (lessons L32): only while an offer runs; every button goes through /go/ to Awin.
if (site && (site.promos || []).length) {
  const { activePromos } = await import(pathToFileURL(resolve('src/lib/promos.js')).href);
  const { viewFor } = await import(pathToFileURL(resolve('src/lib/visibility.js')).href);
  // A code shows only to a visitor whose view lists its retailer (lessons L114). This checker asks without a country:
  // since lessons L151 the all view (every retailer), which is the UK view on a site whose UK view hides none.
  const act = activePromos(site, Date.now(), viewFor(site, ''));
  const idx = await get('/discount-codes/');
  htmlChecks('/discount-codes/', idx, { indexable: act.length > 0 });
  // The top bar shows the first running offer that has a bar emoji (src/lib/promos.js barPromo); a running sale without
  // one has no bar (since 9/11/2026 no offer has one: the Joybuy Halloween code was the bar, lessons L107).
  const barred = act.filter(p => p.bar);
  check('L32', barred.length === 0 || /class="promo-bar"/.test(home.body), '/: offer bar shown while an offer with a bar runs');
  check('L32', barred.length > 0 || !/class="promo-bar"/.test(home.body), '/: no offer bar when no offer with a bar runs');
  for (const slug of [...new Set(act.map(p => p.slug))]) {
    const path = `/discount-codes/${slug}/`;
    const r = await get(path);
    htmlChecks(path, r);
    const codes = act.filter(p => p.slug === slug && p.kind === 'code');
    check('L32', codes.every(c => r.body.includes(`translate="no">${c.code}</strong>`)), `${path}: every active code is on the page`);
    check('L32', (r.body.match(/Valid until/g) || []).length >= act.filter(p => p.slug === slug).length, `${path}: every offer shows its end date`);
    check('L32', !/awin1\.com/.test(r.body), `${path}: buttons go through /go/, never straight to Awin`);
    // Lessons L103: the retailer name (and the code in the offer bar) stays untranslated wherever the language puts it.
    // The button of a code card is "View at <retailer>", never "Shop at" (owner's rule, stricter than L103: lessons L114).
    const viewAtBtn = all(r.body, /<a class="btn btn-deal" href="\/go\/[a-z0-9-]+"[^>]*><span data-i18n="View at \{0\}"([^>]*)>View at <span translate="no">[^<]+<\/span><\/span><\/a>/g);
    check('L103', viewAtBtn.length >= act.filter(x => x.slug === slug).length && viewAtBtn.every(m => /data-i18n-keep="0"/.test(m[1])), `${path}: "View at <retailer>" keeps the retailer name untranslated`);
    check('L114', !/Shop at|data-i18n="Shop at/.test(r.body), `${path}: no "Shop at" on the code cards`);
    check('L103', /<h1><span data-i18n="\{0\} discount codes" data-i18n-0="[^"]+" data-i18n-keep="0"><span translate="no">[^<]+<\/span> discount codes<\/span><\/h1>/.test(r.body), `${path}: the heading keeps the retailer name untranslated`);
    check('L32', staticUrls.includes(canonicalOrigin + path), `sitemap-static lists ${path}`);
    for (const p of act.filter(x => x.slug === slug).slice(0, 2)) {
      const o = await get(`/go/${p.id}`, { method: 'HEAD' });
      const loc = o.headers.get('location') || '';
      let u = null;
      try { u = new URL(loc); } catch { u = null; }
      check('L32', o.status === 302 && u && u.hostname === 'www.awin1.com' && u.searchParams.get('awinaffid') === String(site.awinPublisherId) &&
        u.searchParams.get('awinmid') === String(p.awinMid) && /promo/.test(u.searchParams.get('clickref') || ''), `/go/${p.id}: Awin deep link with our id and clickref`, `${o.status} ${loc.slice(0, 120)}`);
    }
  }
}

// The discount codes bar (lessons L115, owner's decision of 10 Nov 2026): one link to /discount-codes/ between the
// masthead row and the menu, exactly when the footer links to the codes (the same codes of the same view: this checker
// asks without a country, so since L151 the all view), with neutral words only (no retailer, campaign, saving or shop words).
if (site) {
  const { activePromos } = await import(pathToFileURL(resolve('src/lib/promos.js')).href);
  const { viewFor } = await import(pathToFileURL(resolve('src/lib/visibility.js')).href);
  const running = activePromos(site, Date.now(), viewFor(site, ''));
  const FOOTER_CODES = '<li><a href="/discount-codes/">Discount codes</a></li>';
  const BAR = /<\/div>\s*<a class="codes-bar" href="\/discount-codes\/">([\s\S]*?)<\/a>\s*<nav class="catbar"/;
  for (const [path, res] of [['/', home], ['/about/', await get('/about/')], ['/this-page-does-not-exist/', await get('/this-page-does-not-exist/')]]) {
    const bar = res.body.match(BAR);
    const any = (res.body.match(/class="codes-bar"/g) || []).length;
    check('L115', running.length ? Boolean(bar) && any === 1 : any === 0, `${path}: ${running.length ? 'the codes bar between the masthead row and the menu' : 'no codes bar (no code runs)'}`, `${running.length} running, ${any} bar(s)`);
    check('L115', Boolean(bar) === res.body.includes(FOOTER_CODES), `${path}: the codes bar shows exactly when the footer links to the codes`);
    if (bar) {
      const words = bar[1].replace(/<[^>]*>/g, ' ') + ' ' + [...bar[1].matchAll(/data-i18n="([^"]*)"/g)].map(m => m[1]).join(' ');
      const bad = words.match(/shop|cart|basket|buy now|UK retailers|save \d|\d+ ?%|price drop|was £|partner|official|trusted|black ?friday|deals?\b/i);
      const names = running.map(p => p.retailer).concat(running.map(p => p.code || '')).filter(n => n && words.includes(n));
      check('L115', !bad && !names.length, `${path}: the codes bar has neutral words only (no retailer, code, campaign or shop word)`, (bad ? bad[0] : '') + names.join(', '));
    }
  }
  // On /discount-codes/ itself the bar says aria-current="page" (a screen reader hears it is the page they are on) and
  // stays the same visible link; on every other page it does not.
  if (running.length) {
    const codesPage = await get('/discount-codes/');
    const tagOf = body => (body.match(/<a class="codes-bar"[^>]*>/) || [''])[0];
    check('L115', tagOf(codesPage.body) === '<a class="codes-bar" href="/discount-codes/" aria-current="page">' && tagOf(home.body) === '<a class="codes-bar" href="/discount-codes/">',
      '/discount-codes/: the codes bar says aria-current="page" there, and not on the home page', `${tagOf(codesPage.body)} | ${tagOf(home.body)}`);
  }
}

// Launch readiness
if (opt('prelaunch') && site) {
  for (const k of ['contactEmail', 'operatorName']) check('L17', Boolean(site[k]), `config: ${k} is filled in`);
  // The newsletter form is shown only when Turnstile is set up; launching without it is allowed.
  check('L17', !/id="news-h"/.test(home.body) || Boolean(site.turnstileSiteKey), '/: newsletter form only with Turnstile');
}

// Live-only checks: one canonical host with a single redirect (lessons L11)
if (opt('live')) {
  const www = await fetch(`https://www.${domain}/`, { redirect: 'manual' });
  check('L11', www.status === 301 && (www.headers.get('location') || '').startsWith(`${canonicalOrigin}/`), `www.${domain} redirects 301 to ${canonicalOrigin}`, `${www.status} ${www.headers.get('location')}`);
  const http = await fetch(`http://${domain}/`, { redirect: 'manual' });
  check('L11', [301, 308].includes(http.status), `http://${domain} redirects to https`, String(http.status));
}

// ---------- report ----------
const failed = results.filter(r => !r.ok);
const lines = [
  `GEAR WORLD QA GATE (read-only) ${new Date().toISOString()}`,
  `Base: ${base} | Domain: ${domain} | Checks: ${results.length} | Passed: ${results.length - failed.length} | Failed: ${failed.length}`,
  ''
];
const byLesson = {};
for (const r of results) (byLesson[r.lesson] = byLesson[r.lesson] || []).push(r);
for (const lesson of Object.keys(byLesson).sort()) {
  const rs = byLesson[lesson];
  const bad = rs.filter(r => !r.ok);
  lines.push(`${bad.length ? 'FAIL' : 'PASS'} ${lesson} (${rs.length - bad.length}/${rs.length})`);
  for (const r of bad) lines.push(`   x ${r.name}${r.detail ? ` [${r.detail}]` : ''}`);
}
const report = lines.join('\n') + '\n';
process.stdout.write(report);
if (val('out')) writeFileSync(val('out'), report);
process.exit(failed.length ? 1 : 0);
