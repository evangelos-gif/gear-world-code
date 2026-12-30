// Company page for retailers and affiliate networks: who runs the sites, which sites, how we promote.
// One page, no cookies, no database. Live product counts come from each site's public /api/stats.
import { html, raw, toString } from './lib/html.js';
import { htmlResponse, textResponse, redirect } from './lib/http.js';
import { versionResponse } from './lib/version.js';
import { COUNTRY_NAMES, WORLDWIDE } from './lib/delivery.js';
import { listCovers, cleanCountry } from './lib/visibility.js';
import { OPEN_COUNTRIES, OPEN_RULE, openCheck } from './lib/open-countries.js';
import { MAP_SIZE, MAP_EUROPE, MAP_SHAPES, MAP_DOTS } from './group-map.js';
import { CONTINENTS, COUNTRY_CODES } from './group-countries.js';
import { linkLanguage } from './lib/country-language.js';
import { APP_BAR_TEXT, APP_BADGE_LABEL, APP_STORE_LABEL, appBadges, appPlayUrl, appStoreUrl } from './lib/app.js';

export { CONTINENTS, COUNTRY_CODES };

const STATS_TTL = 3600;

const retailerKey = n => String(n).replace(/\s+UK$/i, '').trim().toLowerCase();
const RETAILER_LIST_MAX = 200;

// How long the page waits for one site's /api/stats. A site's own copy of its numbers lasts an hour; the first visit
// after that runs its database count, which took 3.5 seconds on CGW (134,698 products) on 17/11/2026 (lessons L179).
const SITE_STATS_TIMEOUT_MS = 6000;

// One site's /api/stats answer, read the same way whether it is fresh or the site's last answer (lessons L179).
function siteNumbers(s, d) {
  const products = Number(d && d.products);
  if (!Number.isFinite(products) || products <= 0) return null;
  const names = Array.isArray(d.retailer_names) ? d.retailer_names.map(String) : [];
  const delivery = Array.isArray(d.delivery)
    ? d.delivery.map(x => ({ retailer: String(x && x.retailer || ''), products: Math.max(0, Number(x && x.products) || 0),
      countries: Array.isArray(x && x.countries) ? x.countries.map(String) : [] })).filter(x => x.retailer && x.products > 0)
    : names.length ? [{ retailer: names[0], products, countries: ['GB'], names }] : [];
  const all = Number(d.all_products);
  return { site: s, products, all: Number.isFinite(all) && all >= products ? all : products, names, delivery };
}

// The part of an answer kept as the site's last answer: only the numbers the sum reads.
const keepAnswer = d => ({ products: d.products, all_products: d.all_products, retailer_names: d.retailer_names, delivery: d.delivery });

// Adds up the sites' /api/stats. A site that does not answer within 6 seconds (or answers with an error) counts with
// its last answer (`last`, by site address) when there is one, and is left out of the sum only when there is none:
// on 17/11/2026 CGW answered late and the page showed 296,527 products instead of 431,225 for an hour (lessons L179).
// products: every listed product (all countries); ukProducts: the UK view; countries: per country the products, the
// retailers, the products of the retailer with the most (top, for the open-country rule, lessons L151) and each site's
// share, from the retailers' delivery countries. A site that still answers the older /api/stats (no "delivery") counts
// its UK numbers for the UK only. answers: the fresh answers by site address, for the next call's `last`;
// sitesLate: how many sites did not answer this time (counted from their last answer or left out).
export async function networkStats(site, fetcher = fetch, last = {}) {
  const answers = {};
  const results = await Promise.all(site.sites.filter(s => s.stats).map(async s => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), SITE_STATS_TIMEOUT_MS);
      const r = await fetcher(new URL('/api/stats', s.url).toString(), { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      clearTimeout(timer);
      if (r.ok) {
        const d = await r.json();
        const fresh = siteNumbers(s, d);
        if (fresh) { answers[s.url] = keepAnswer(d); return fresh; }
      }
    } catch {
      // late or down: the last answer below
    }
    const old = last && typeof last === 'object' && Object.prototype.hasOwnProperty.call(last, s.url) ? last[s.url] : null;
    const kept = old ? siteNumbers(s, old) : null;
    return kept ? { ...kept, late: true } : { late: true, missing: true };
  }));
  const sitesLate = results.filter(x => x.late).length;
  const ok = results.filter(x => !x.missing);
  const allNames = new Set();
  const ukNames = new Set();
  const countries = Object.fromEntries(COUNTRY_CODES.map(cc => [cc, { products: 0, retailers: new Set(), byRetailer: new Map(), names: new Map(), sites: [] }]));
  const worldwide = { products: 0, retailers: new Set() };
  for (const r of ok) {
    for (const n of r.names) ukNames.add(retailerKey(n));
    const perCountry = {};
    for (const x of r.delivery) {
      const keys = (x.names || [x.retailer]).map(retailerKey);
      keys.forEach(k => allNames.add(k));
      if (x.countries.includes(WORLDWIDE)) { worldwide.products += x.products; keys.forEach(k => worldwide.retailers.add(k)); }
      for (const cc of COUNTRY_CODES) {
        if (!listCovers(x.countries, cc)) continue;
        countries[cc].products += x.products;
        keys.forEach(k => countries[cc].retailers.add(k));
        // The same retailer on several sites is one retailer (its products added up); a site on the older /api/stats
        // gives its UK number under its first retailer.
        const k = keys[0];
        countries[cc].byRetailer.set(k, (countries[cc].byRetailer.get(k) || 0) + x.products);
        // The name as the site writes it, for the country page's list (lessons L160); not from the older /api/stats.
        if (!x.names && !countries[cc].names.has(k)) countries[cc].names.set(k, x.retailer.replace(/\s+UK$/i, '').trim());
        perCountry[cc] = (perCountry[cc] || 0) + x.products;
      }
    }
    for (const [cc, n] of Object.entries(perCountry)) countries[cc].sites.push([r.site.name, r.site.url, n]);
  }
  const plain = Object.fromEntries(Object.entries(countries).map(([cc, c]) => [cc, { products: c.products, retailers: c.retailers.size,
    top: Math.max(0, ...c.byRetailer.values()), sites: c.sites.sort((a, b) => b[2] - a[2]),
    // Which retailers deliver there, most products first (lessons L160: a network checks its own market).
    list: [...c.names.entries()].map(([k, n]) => [n, c.byRetailer.get(k) || 0]).filter(x => x[1] > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, RETAILER_LIST_MAX) }]));
  return {
    products: ok.reduce((t, x) => t + x.all, 0),
    ukProducts: ok.reduce((t, x) => t + x.products, 0),
    retailers: allNames.size || ukNames.size,
    sitesCounted: ok.length,
    sitesLate,
    countries: plain,
    worldwide: { products: worldwide.products, retailers: worldwide.retailers.size },
    answers
  };
}

// When a site did not answer, the sum is kept for 5 minutes only, so the page asks again soon (lessons L179).
const STATS_RETRY_TTL = 300;
// Each site's last answer, kept a week in this data centre's cache (lessons L179).
const LAST_ANSWERS_TTL = 7 * 24 * 3600;

export async function cachedStats(site, ctx, fetcher = fetch) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  // -2: the numbers per country (L130); -3: top (L151); -4: the retailers of each country (L160)
  const key = new Request(`https://${site.domain}/__stats-cache-4`);
  const lastKey = new Request(`https://${site.domain}/__stats-last-answers-1`);
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit.json();
  }
  let last = {};
  if (cache) {
    try {
      const saved = await cache.match(lastKey);
      const read = saved ? await saved.json() : null;
      if (read && typeof read === 'object' && !Array.isArray(read)) last = read;
    } catch {
      last = {};
    }
  }
  const { answers, ...stats } = await networkStats(site, fetcher, last);
  if (cache && stats.sitesCounted) {
    const ttl = stats.sitesLate ? STATS_RETRY_TTL : STATS_TTL;
    const puts = [cache.put(key, new Response(JSON.stringify(stats), { headers: { 'Cache-Control': `max-age=${ttl}` } }))];
    if (Object.keys(answers).length) {
      puts.push(cache.put(lastKey, new Response(JSON.stringify({ ...last, ...answers }), { headers: { 'Cache-Control': `max-age=${LAST_ANSWERS_TTL}` } })));
    }
    const put = Promise.all(puts);
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
  }
  return stats;
}

// One formatter for the whole Worker (the home page formats a few hundred numbers and names per visit).
const NUMBER_FORMAT = new Intl.NumberFormat('en-GB');
const fmt = n => NUMBER_FORMAT.format(n);
const asset = (site, p) => `/assets/${p}?v=${encodeURIComponent(site.assetVersion)}`;

// Legal pages (lessons L17). They describe this company page only: one page, no forms, no cookies of its own.
// Each Gear World site has its own legal pages. NOTE: a starting point that needs review by a qualified adviser (T31).
const LEGAL_UPDATED = '26 October 2026';
const FOOTER_LINKS = [
  ['/how-we-make-money/', 'How we make money'],
  ['/privacy/', 'Privacy policy'],
  ['/cookies/', 'Cookies'],
  ['/terms/', 'Terms of use']
];

const mail = site => (site.contactEmail ? html`<a href="mailto:${site.contactEmail}">${site.contactEmail}</a>` : 'the contact address on our home page');

const LEGAL = {
  '/how-we-make-money/': site => ({
    title: 'How we make money',
    description: `How the ${site.name} sites earn money through affiliate links.`,
    content: html`
<p>The Gear World sites are free to use. We earn money through affiliate links.</p>
<h2>What an affiliate link is</h2>
<p>When a shopper selects a "View at" button on one of our sites, they go to the retailer through an affiliate network such as Awin. If they then buy something, the retailer may pay us a commission. The shopper pays the same price as they would if they went to the retailer directly.</p>
<h2>How this affects what shoppers see</h2>
<p>We do not rank products by commission, and a retailer cannot pay to change a price or a product's position on our sites. Each site explains this on its own "How we make money" page.</p>
<h2>This page</h2>
<p>This company page has no affiliate links. It links only to the Gear World sites.</p>`
  }),

  '/privacy/': site => ({
    title: 'Privacy policy',
    description: `How ${site.name} (${site.domain}) handles personal data.`,
    content: html`
<p class="updated">Last updated: ${LEGAL_UPDATED}</p>
<p>This policy covers ${site.domain}, the company page of ${site.name}, and explains your rights under UK data protection law (UK GDPR and the Data Protection Act 2018). Each Gear World site has its own privacy policy, linked in its footer.</p>
<h2>Who is responsible</h2>
<p>The data controller is ${site.operatorName}. Contact: ${mail(site)}.</p>
<h2>What we collect</h2>
<ul>
<li><strong>Visiting this page.</strong> This page has no forms, no accounts and no analytics. We do not record your visit.</li>
<li><strong>Email.</strong> If you email us, we keep your message and email address to reply and to keep a record of our business contacts (legitimate interests). We delete them when they are no longer needed.</li>
<li><strong>Hosting.</strong> The site is hosted by Cloudflare, which processes technical data such as IP addresses to deliver and protect the site.</li>
</ul>
<h2>Cookies</h2>
<p>This page sets no cookies of its own. See the <a href="/cookies/">cookies page</a>.</p>
<h2>Sharing and transfers</h2>
<p>We do not sell personal data. Our service provider (Cloudflare) may process data outside the UK with appropriate safeguards.</p>
<h2>Your rights</h2>
<p>You can ask for access to, correction or deletion of your data, ask us to restrict or stop using it, and ask for a copy. Email ${mail(site)}. You can also complain to the Information Commissioner's Office at <a href="https://ico.org.uk/">ico.org.uk</a>.</p>`
  }),

  '/cookies/': site => ({
    title: 'Cookies',
    description: `Which cookies ${site.domain} uses.`,
    content: html`
<p class="updated">Last updated: ${LEGAL_UPDATED}</p>
<p>${site.domain} sets no advertising, analytics or tracking cookies and stores nothing on your device, so there is no cookie banner.</p>
<h2>Strictly necessary</h2>
<p>Our hosting provider Cloudflare may set short-lived security cookies to protect the site from bots. They are needed for the site to work safely and do not track you across sites.</p>
<h2>Our other sites</h2>
<p>Each Gear World site explains its own cookies on its cookies page.</p>`
  }),

  '/terms/': site => ({
    title: 'Terms of use',
    description: `The terms for using ${site.domain}.`,
    content: html`
<p class="updated">Last updated: ${LEGAL_UPDATED}</p>
<p>These terms apply when you use ${site.domain}, operated by ${site.operatorName}. By using the site you accept them.</p>
<h2>What the site does</h2>
<p>This page gives retailers and affiliate networks information about ${site.name} and its sites. It does not sell anything. The product and retailer numbers come from the sites' public statistics, are updated every hour and are approximate.</p>
<h2>Links to other websites</h2>
<p>We are not responsible for the content of websites we link to. Each Gear World site has its own terms of use.</p>
<h2>Liability</h2>
<p>Nothing in these terms limits liability that cannot be limited by law. Otherwise we are not liable for losses arising from your use of this site.</p>
<h2>Law</h2>
<p>These terms are governed by the law of England and Wales.</p>
<h2>Contact</h2>
<p>${mail(site)}</p>`
  })
};

export function legalPaths() {
  return Object.keys(LEGAL);
}

// The same header and footer on every page; the footer always links to the legal pages (L17).
function shell(site, { title, description, path, body, robots = '' }) {
  const year = new Date().getUTCFullYear();
  return toString(html`<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="https://${site.domain}${path}">
${robots ? html`<meta name="robots" content="${robots}">` : ''}
<meta property="og:title" content="${site.name}">
<meta property="og:description" content="Independent product search and price-comparison sites. Each product shows the retailer that sells it and where that retailer delivers.">
<meta property="og:url" content="https://${site.domain}${path}">
<link rel="icon" href="${asset(site, 'favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${asset(site, 'group.css')}">
</head>
<body>
<header class="top"><div class="wrap top-row">
  <a class="brand" href="/"><img src="${asset(site, 'logo.svg')}" alt="" width="40" height="40"><span>${site.name}</span></a>
  <a class="top-link" href="${path === '/' ? '#contact' : '/#contact'}">Contact</a>
</div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="wrap">
  <nav aria-label="Legal"><ul class="foot-links">${FOOTER_LINKS.map(([href, label]) => html`<li><a href="${href}">${label}</a></li>`)}</ul></nav>
  <p>This site sets no cookies of its own and does no tracking. Product numbers come from the sites' public statistics and are updated every hour.</p>
  <p>&copy; ${year} ${site.name} · Run by ${site.operatorName} · We don't sell products: we link to retailers.</p>
</div></footer>
</body>
</html>`);
}

export function legalPage(site, path) {
  const make = LEGAL[path];
  if (!make) return null;
  const p = make(site);
  return shell(site, {
    title: `${p.title} | ${site.name}`,
    description: p.description,
    path,
    body: html`
<section class="wrap section prose">
  <h1>${p.title}</h1>
  ${p.content}
</section>`
  });
}

// The name of a country in English: the delivery list's own name, else the browser's (Intl), else the code.
const THE = ['GB', 'US', 'NL'];
const inName = cc => (THE.includes(cc) ? `the ${countryName(cc)}` : countryName(cc));

const NAMES = new Map();
let regionNames = null;
export function countryName(cc) {
  if (COUNTRY_NAMES[cc] && cc !== 'EU') return COUNTRY_NAMES[cc];
  if (NAMES.has(cc)) return NAMES.get(cc);
  let name = cc;
  try { regionNames = regionNames || new Intl.DisplayNames(['en-GB'], { type: 'region' }); name = regionNames.of(cc) || cc; } catch { name = cc; }
  NAMES.set(cc, name);
  return name;
}

const countryPath = cc => `/countries/${cc.toLowerCase()}/`;
// The countries are shown only when at least one site answered: never a page of zeros ("No retailers yet") that is not true.
const hasNumbers = stats => Boolean(stats && stats.countries && stats.sitesCounted > 0);
const coming = (site, cc) => Array.isArray(site.coming) && site.coming.includes(cc);
const COMING_TEXT = 'More retailers coming: approved, products being added';
// Above the countries and on each country's page (owner's choice A, 14 Nov 2026, L155): true for every country, unlike
// "More coming", which stays only where a retailer has really approved us.
const GROWING_TEXT = 'New retailers are added every week.';
const nums = c => html`${fmt(c.products)} products deliver here</span>
  <span class="cnum">${fmt(c.retailers)} ${c.retailers === 1 ? 'retailer' : 'retailers'}`;

// The open-country rule (lessons L151, src/lib/open-countries.js), per country, in words: what a visitor from there
// sees on the sites today, and what is missing before the country can open. The list of open countries changes only
// with the update of all the sites (tools/sites-update-all.ps1), never from these numbers by themselves.
export function countryState(site, stats, cc) {
  const c = (stats && stats.countries && stats.countries[cc]) || { products: 0, retailers: 0, top: 0 };
  const check = openCheck(c);
  if (OPEN_COUNTRIES.includes(cc)) return { kind: 'open', check, status: 'Open: shows only what delivers here', short: 'Open', missing: '' };
  // The US keep their own view of 14 Nov 2026 (lessons L141): what ships there, on a site that has such a retailer.
  const us = cc === 'US';
  const status = us ? 'Shows what ships to the US, on the sites that have it' : 'Shows all products, each with where its retailer delivers';
  const short = us ? 'Own view: what ships to the US' : 'Shows all with delivery badge';
  // The list of open countries is written by hand: a country that meets the rule opens only with an update of the sites.
  if (check.meets) return { kind: us ? 'us' : 'all', check, status, short, missing: 'Meets the rule: can open in a future update of all the sites' };
  const m = check.missing;
  const parts = [
    m.products ? `${fmt(m.products)} more ${m.products === 1 ? 'product' : 'products'}` : '',
    m.retailers ? `${m.retailers} more ${m.retailers === 1 ? 'retailer' : 'retailers'}` : '',
    m.share ? `one retailer has ${Math.ceil(check.share * 100)}% (max ${Math.round(OPEN_RULE.share * 100)}%)` : ''
  ].filter(Boolean);
  return { kind: us ? 'us' : 'all', check, status, short, missing: `To open: ${parts.join(', ')}` };
}

// Blue shades by the number of products, grey for none, orange around a country where retailers are coming. Every colour
// is also said in words (the legend, each country's title and the list below). The top shade starts at 80,000 (the owner,
// 29 Dec 2026, L392; before: 30,000, L151), and 30,000 to 79,999 has its own shade. The legend says only how many products
// deliver there, never "open" or "closed" (L155).
const MAP_TOP = 80000;
const SHADES = [[MAP_TOP, 'm5'], [30000, 'm4'], [10000, 'm3'], [1000, 'm2'], [1, 'm1']];
const shade = n => (SHADES.find(([min]) => n >= min) || [0, 'm0'])[1];
const LEGEND = [
  ['m5', `${fmt(MAP_TOP)} products or more`], ['m4', `${fmt(30000)} to ${fmt(MAP_TOP - 1)} products`],
  ['m3', `${fmt(10000)} to ${fmt(29999)} products`],
  ['m2', `${fmt(1000)} to ${fmt(9999)} products`], ['m1', 'Fewer than 1,000 products'], ['m0', 'No products yet'],
  ['mc', 'Coming: retailers approved, products being added']
];
const productWords = c => (c.products ? `${fmt(c.products)} products from ${fmt(c.retailers)} ${c.retailers === 1 ? 'retailer' : 'retailers'}` : 'no products yet');

// The world map above the list (lessons L152), and a close-up of Europe (most listed countries are there; on a phone
// the world map alone is too small to tap them): the shapes of src/group-map.js, drawn on the server, no script, no
// style attribute (CSP), no file from another site. A listed country is a link to its page; the list below says the
// same in words, so the maps are hidden from screen readers and their links from the Tab key.
function worldMap(site, stats) {
  const cs = stats.countries || {};
  const w = stats.worldwide || { products: 0, retailers: 0 };
  const listed = new Set(COUNTRY_CODES);
  // The public words are what delivers where, never the open-country rule ("To open: ..." read as "closed" to a
  // visitor, owner 14 Nov 2026, L155): the rule's numbers go to the Manager's morning check (countryState).
  const titleOf = cc => {
    return [`${countryName(cc)}: ${productWords(cs[cc] || { products: 0 })}.`, coming(site, cc) ? `${COMING_TEXT}.` : ''].filter(Boolean).join(' ');
  };
  const other = w.products ? `every other country, ${fmt(w.products)} products from ${w.retailers === 1 ? 'a retailer that delivers' : 'retailers that deliver'} worldwide` : 'no products yet';
  const cls = cc => [shade(listed.has(cc) ? (cs[cc] || { products: 0 }).products : w.products), listed.has(cc) ? 'mp' : '', coming(site, cc) ? 'mc' : ''].filter(Boolean).join(' ');
  const draw = (europe, r) => html`${MAP_SHAPES.filter(s => !europe || s[2]).map(([cc, d]) => {
    // d: the repo's own drawing (src/group-map.js, only path letters and numbers, tests/worker/group.test.mjs): as it is.
    if (listed.has(cc)) return html`<a href="${countryPath(cc)}" tabindex="-1"><title>${titleOf(cc)}</title><path class="${cls(cc)}" d="${raw(d)}"/></a>`;
    if (cc) return html`<path class="${cls(cc)}" d="${raw(d)}"><title>${countryName(cc)}: ${other}.</title></path>`;
    return html`<path class="${cls(cc)}" d="${raw(d)}"/>`;
  })}${MAP_DOTS.map(([cc, x, y]) => html`<a href="${countryPath(cc)}" tabindex="-1"><title>${titleOf(cc)}</title><circle class="${cls(cc)}" cx="${x}" cy="${y}" r="${r}"/></a>`)}`;
  return html`<figure class="gmap">
  <svg class="gmap-svg" viewBox="0 0 ${MAP_SIZE[0]} ${MAP_SIZE[1]}" aria-hidden="true" focusable="false">${draw(false, 14)}</svg>
  <p class="gmap-h" aria-hidden="true">Europe, closer</p>
  <svg class="gmap-svg gmap-europe" viewBox="${MAP_EUROPE.join(' ')}" aria-hidden="true" focusable="false">${draw(true, 6)}</svg>
  <figcaption><ul class="legend">${LEGEND.map(([c, words]) => html`<li><span class="sw ${c}"></span>${words}</li>`)}</ul>
  <p class="note">Select a country on the map, or in the list below, to see its numbers by site.</p></figcaption>
</figure>`;
}

// "Where the retailers deliver": every continent and its countries, each a link to the country's own page.
function countryList(site, stats, current = '') {
  const cs = stats.countries || {};
  return html`
${CONTINENTS.map(([name, list]) => html`<h3 class="continent">${name}</h3>
<ul class="countries">${list.map(cc => {
    const c = cs[cc] || { products: 0, retailers: 0 };
    return html`<li${cc === current ? html` class="here"` : ''}><a href="${countryPath(cc)}"${cc === current ? html` aria-current="page"` : ''}><span class="cn">${countryName(cc)}</span>
  <span class="cnum">${c.products ? nums(c) : coming(site, cc) ? 'Coming soon' : 'No retailers yet'}</span>
${coming(site, cc) ? html`<span class="tag">More coming</span>` : ''}</a></li>`;
  })}</ul>`)}
${stats.worldwide && stats.worldwide.products ? html`<p class="worldwide">Every other country: ${fmt(stats.worldwide.products)} products from ${fmt(stats.worldwide.retailers)} ${stats.worldwide.retailers === 1 ? 'retailer that delivers' : 'retailers that deliver'} worldwide. A visitor from there sees all the products, each with where its retailer delivers.</p>` : ''}
<p class="note">Updated about every hour from the sites' own numbers. A product counts in every country its retailer delivers to.</p>`;
}

// The visitor's own country (Cloudflare), at the top of the home page. Added per request: the home page is never kept
// by a shared cache (cache 'private').
function yourCountry(site, stats, country) {
  const cc = cleanCountry(country);
  if (!cc) return '';
  const c = stats.countries && stats.countries[cc];
  if (!c && (countryName(cc) === cc || /unknown/i.test(countryName(cc)))) return '';
  if (!c) {
    const w = stats.worldwide || { products: 0, retailers: 0 };
    return html`<aside class="yours" aria-label="Your country"><p><strong>Visiting from ${countryName(cc)}?</strong>
${w.products ? `${fmt(w.products)} products from ${w.retailers === 1 ? 'a retailer that delivers' : 'retailers that deliver'} worldwide.` : ''}</p>
<p><a href="#countries">See where the retailers deliver</a></p></aside>`;
  }
  return html`<aside class="yours" aria-label="Your country"><p><strong>From ${inName(cc)}?</strong>
${c.products ? `${fmt(c.products)} products from ${fmt(c.retailers)} ${c.retailers === 1 ? 'retailer' : 'retailers'} deliver to ${inName(cc)}.` : ''}
${coming(site, cc) ? COMING_TEXT + '.' : ''}</p>
<p class="yours-links"><a href="${countryPath(cc)}">See ${inName(cc)}</a> <a href="#countries">See other countries</a></p></aside>`;
}

// The Gear World app on Google Play (owner, 22 Nov 2026, lessons L218: "on the Group and Mega Stores too") and on the App
// Store (L332): the official English badges in the hero (before the facts, so they are near the top on a phone), App
// Store first (Apple's rule), each only for a visitor from a country of that store: no Google Play on an iPhone or iPad
// (the user agent here, the CSS for an iPad that asks for desktop pages), no App Store on Android. No close button: this
// page has no script and stores nothing. A row with Google Play only says so (data-play-only), for the CSS.
function appRow(site, badges, country) {
  return html`<div class="app-bar"${badges.apple ? '' : raw(' data-play-only')}>
  <p class="app-text"><span class="app-name" translate="no">Gear World app</span> <span class="app-words">${APP_BAR_TEXT}</span></p>
  ${badges.apple ? html`<a class="app-badge app-badge-apple" href="${appStoreUrl(country)}" target="_blank" rel="noopener" aria-label="${APP_STORE_LABEL}"><img src="${asset(site, 'app/app-store-en.svg')}" alt="" width="120" height="40" decoding="async"></a>` : ''}
  ${badges.play ? html`<a class="app-badge app-badge-play" href="${appPlayUrl('group')}" target="_blank" rel="noopener" aria-label="${APP_BADGE_LABEL}"><img src="${asset(site, 'app/google-play-en.png')}" alt="" width="646" height="250" decoding="async"></a>` : ''}
</div>`;
}

function appBar(site, country, userAgent) {
  const badges = appBadges(country, userAgent);
  return badges.apple || badges.play ? appRow(site, badges, country) : '';
}

export function groupPage(site, stats, country = '', userAgent = '') {
  const uk = stats.countries && stats.countries.GB ? stats.ukProducts : 0;
  const facts = [
    stats.products ? `${fmt(stats.products)} products listed` : '',
    uk && uk !== stats.products ? `${fmt(uk)} deliver to the UK` : '',
    stats.retailers ? `${fmt(stats.retailers)}+ retailers` : '',
    `${site.sites.length} themed sites and a search hub`,
    '12 languages'
  ].filter(Boolean);
  const body = html`
<section class="hero"><div class="wrap">
  <p class="eyebrow">For retailers and affiliate networks</p>
  <h1>Independent product search and price-comparison sites</h1>
  <p class="lede">Each product shows the retailer that sells it and where that retailer delivers.</p>
  <p class="lede">${site.name} runs ${site.sites.length} themed price comparison sites and a shared search hub. We list retailers' products from their affiliate product feeds, so shoppers can compare prices in one place and then buy direct from the retailer.</p>
  ${appBar(site, country, userAgent)}
  <ul class="facts">${facts.map(f => html`<li>${f}</li>`)}</ul>
  ${hasNumbers(stats) ? yourCountry(site, stats, country) : ''}
</div></section>

${hasNumbers(stats) ? html`<section class="wrap section" id="countries" aria-labelledby="countries-h">
  <h2 id="countries-h">Where the retailers deliver</h2>
  <p class="rule">${GROWING_TEXT}</p>
  ${worldMap(site, stats)}
  ${countryList(site, stats)}
</section>` : ''}

<section class="wrap section" aria-labelledby="sites-h">
  <h2 id="sites-h">Our sites</h2>
  <ul class="cards">
    <li class="card card-hub"><h3><a href="${site.hub.url}">${site.hub.name}</a></h3><p>${site.hub.text}</p><p class="domain">${new URL(site.hub.url).hostname}</p></li>
    ${site.sites.map(s => html`<li class="card"><h3><a href="${s.url}">${s.name}</a></h3><p>${s.text}</p><p class="domain">${new URL(s.url).hostname}</p></li>`)}
  </ul>
</section>

<section class="wrap section two" aria-labelledby="how-h">
  <div>
    <h2 id="how-h">How we promote retailers</h2>
    <ul class="ticks">
      <li>Product listings from your affiliate feed: price, stock and a "View at" button on every product page, category page and in our side-by-side compare tool.</li>
      <li>Price comparison: when several retailers sell the same product (same EAN), shoppers see every price in one table.</li>
      <li>Your own promotions and voucher codes, only as you provide them, always with their end dates. Expired codes are removed automatically.</li>
      <li>Pages in 12 languages, with prices in GBP and an approximate price in the shopper's currency.</li>
      <li>Every retailer link goes through the affiliate network with a click reference per site and product, so you can see where each sale came from.</li>
      <li>Product pages with structured data for search engines: the lowest and highest price across retailers, the number of retailers, and the GTIN when the feed has one.</li>
    </ul>
  </div>
  <div>
    <h2 id="not-h">What we do not do</h2>
    <ul class="crosses">
      <li>No paid search bidding on your brand name.</li>
      <li>No cashback, reward or other incentive traffic.</li>
      <li>No unapproved, leaked or expired voucher codes.</li>
      <li>No toolbars, pop-ups or cookie stuffing.</li>
      <li>No fake reviews: we compare prices and stock from the retailers' feeds. We do not claim to test products.</li>
    </ul>
  </div>
</section>

<section class="wrap section" id="contact" aria-labelledby="contact-h">
  <h2 id="contact-h">Contact</h2>
  <dl class="contact">
    ${site.contactEmail ? html`<div><dt>Email</dt><dd><a href="mailto:${site.contactEmail}">${site.contactEmail}</a></dd></div>` : ''}
    <div><dt>Awin publisher ID</dt><dd>${String(site.awinPublisherId)}</dd></div>
    <div><dt>Operator</dt><dd>${site.operatorName}</dd></div>
  </dl>
</section>`;
  return shell(site, {
    title: `${site.name} | Independent price comparison sites`,
    description: `${site.name} runs ${site.sites.length} independent price comparison sites and a shared search hub. Information for retailers and affiliate networks.`,
    path: '/',
    body
  });
}

// One country's page (L130): what delivers there, from which sites, and every other country. Numbers only, so it is not
// for search engines (noindex, follow) and not in the sitemap; the home page links to it.
// A site's address for one country (owner, 15 Nov 2026, lessons L160): the site shows only what delivers there, with
// a bar that says so (?for=<cc>, src/engine.js). Only the Group links this way.
// Since L184 (owner, 17 Nov 2026) also in that country's language (?lang=, src/lib/country-language.js): the United
// States page opens the sites in English even on a phone that kept another language; Belgium, Switzerland, Luxembourg
// and Canada name none.
export function browseLink(url, cc) {
  const u = new URL(url);
  u.searchParams.set('for', String(cc).toLowerCase());
  const lang = linkLanguage(cc);
  if (lang) u.searchParams.set('lang', lang);
  return u.toString();
}

export function countryPage(site, stats, cc) {
  const c = (stats.countries && stats.countries[cc]) || { products: 0, retailers: 0, sites: [] };
  if (!hasNumbers(stats)) {
    return shell(site, { title: `Gear World in ${inName(cc)} | ${site.name}`, description: `Products from the Gear World sites whose retailers deliver to ${inName(cc)}.`,
      path: countryPath(cc), robots: 'noindex, follow',
      body: html`<section class="wrap section prose"><h1>Gear World in ${inName(cc)}</h1><p>The numbers are being updated. Please look again in a few minutes.</p><p><a href="/">Back to ${site.name}</a></p></section>` });
  }
  const body = html`
<section class="hero hero-small"><div class="wrap">
  <p class="eyebrow"><a href="/#countries">Where the retailers deliver</a></p>
  <h1>Gear World in ${inName(cc)}</h1>
  <ul class="facts">
    <li>${c.products ? `${fmt(c.products)} products deliver to ${inName(cc)}` : coming(site, cc) ? 'Coming soon' : 'No retailers deliver here yet'}</li>
    ${c.retailers ? html`<li>${fmt(c.retailers)} ${c.retailers === 1 ? 'retailer' : 'retailers'}</li>` : ''}
    ${coming(site, cc) ? html`<li class="tag-li">${COMING_TEXT}</li>` : ''}
  </ul>
  <p class="lede">Every product shows where its retailer delivers. ${GROWING_TEXT}</p>
</div></section>
${c.sites && c.sites.length ? html`<section class="wrap section" aria-labelledby="by-site-h">
  <h2 id="by-site-h">By site</h2>
  <p class="note">Open a site to see only the products that deliver to ${inName(cc)}.</p>
  <ul class="by-site">${c.sites.map(([n, url, k]) => html`<li><a href="${browseLink(url, cc)}">${n}</a><span>${fmt(k)} products</span></li>`)}</ul>
</section>` : ''}
${c.list && c.list.length ? html`<section class="wrap section" aria-labelledby="retailers-h">
  <h2 id="retailers-h">Retailers that deliver to ${inName(cc)}</h2>
  <ul class="by-site">${c.list.map(([n, k]) => html`<li><span class="rn">${n}</span><span>${fmt(k)} ${k === 1 ? 'product' : 'products'}</span></li>`)}</ul>
</section>` : ''}
<section class="wrap section" id="countries" aria-labelledby="countries-h">
  <h2 id="countries-h">Other countries</h2>
  ${countryList(site, stats, cc)}
</section>`;
  return shell(site, {
    title: `Gear World in ${inName(cc)} | ${site.name}`,
    description: `Products from the Gear World sites whose retailers deliver to ${inName(cc)}.`,
    path: countryPath(cc),
    robots: 'noindex, follow',
    body
  });
}

export function createGroupWorker(site) {
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      if (url.hostname === `www.${site.domain}`) {
        url.hostname = site.domain;
        return redirect(url.toString(), 301);
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return textResponse('Method not allowed', { status: 405, cache: 'none' });
      const preview = url.hostname !== site.domain && !['localhost', '127.0.0.1'].includes(url.hostname);
      // Which code version is live, for the deploy tools' check (lessons L156).
      if (url.pathname === '/api/version') return versionResponse(env);
      if (url.pathname === '/robots.txt') {
        return textResponse(preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: https://${site.domain}/sitemap.xml\n`, { method: request.method });
      }
      if (url.pathname === '/sitemap.xml') {
        return textResponse(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://${site.domain}/</loc></url>\n</urlset>\n`, { type: 'application/xml', method: request.method });
      }
      if (url.pathname === '/' || url.pathname === '/index.html') {
        const stats = await cachedStats(site, ctx);
        // The "your country" box and the app row (L218) depend on who asks: never kept by a shared cache (L130).
        const country = request.cf && request.cf.country;
        const res = htmlResponse(groupPage(site, stats, country, request.headers.get('user-agent') || ''), { method: request.method, cache: 'private' });
        if (preview) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return res;
      }
      // A country's page: /countries/de/ (small letters, with the final slash); an unknown country goes to the list.
      const cm = url.pathname.match(/^\/countries\/([A-Za-z]{2})\/?$/);
      if (cm) {
        const cc = cm[1].toUpperCase();
        if (!COUNTRY_CODES.includes(cc)) return redirect(`https://${site.domain}/#countries`, 302);
        if (url.pathname !== countryPath(cc)) { url.pathname = countryPath(cc); return redirect(url.toString(), 301); }
        const stats = await cachedStats(site, ctx);
        const res = htmlResponse(countryPage(site, stats, cc), { method: request.method, cache: 'page' });
        res.headers.set('X-Robots-Tag', preview ? 'noindex, nofollow' : 'noindex, follow');
        return res;
      }
      if (url.pathname === '/countries/' || url.pathname === '/countries') return redirect(`https://${site.domain}/#countries`, 302);
      // Legal pages; the address without the final slash goes to the one with it.
      if (!url.pathname.endsWith('/') && LEGAL[`${url.pathname}/`]) {
        url.pathname = `${url.pathname}/`;
        return redirect(url.toString(), 301);
      }
      if (LEGAL[url.pathname]) {
        const res = htmlResponse(legalPage(site, url.pathname), { method: request.method, cache: 'page' });
        if (preview) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return res;
      }
      if (env && env.ASSETS && url.pathname.startsWith('/assets/')) return env.ASSETS.fetch(request);
      return redirect(`https://${site.domain}/`, 302);
    }
  };
}
