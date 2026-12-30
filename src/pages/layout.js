// Page shell and shared components. No inline styles or scripts (CSP), no site names (config only).
import { html, raw, jsonLd, toString } from '../lib/html.js';
import { productPath, categoryPath, formatPrice } from '../lib/text.js';
import { promoBarHtml } from './offers.js';
import { activePromos } from '../lib/promos.js';
import { deliveryCountries, shownCountries, COUNTRY_NAMES, FLAGS, WORLDWIDE } from '../lib/delivery.js';
import { OPEN_COUNTRIES } from '../lib/open-countries.js';
import { GOOGLE_ADS_ID, OUTBOUND_LABEL, GEAR_WORLD_DOMAINS } from '../lib/ads.js';
import { APP_BAR_TEXT, APP_BADGE_LABEL, APP_BADGE_LANGS, APP_STORE_LABEL, appPlayUrl, appStoreUrl } from '../lib/app.js';

// Files under /assets/ are cached for a year, so every link to them carries ?v=<assetVersion> (lessons L31).
// Without it, a phone kept an old icons.svg that had no cart icon, and the cart button showed empty (the saved
// list has its own "saved" icon, a bookmark, since 7 Nov 2026: lessons L101).
let ICONS = '/assets/icons.svg';
export function useSiteAssets(site) {
  ICONS = asset(site, 'icons.svg');
}

export function icon(name, cls = 'icon') {
  return html`<svg class="${cls}" aria-hidden="true" focusable="false"><use href="${ICONS}#${name}"></use></svg>`;
}

export function asset(site, path) {
  return `/assets/${path}?v=${encodeURIComponent(site.assetVersion)}`;
}

// Photo for a category tile or banner, when the site has category photos (public/assets/img/cat-<slug>.webp).
export function categoryImage(site, slug) {
  return site.categoryImages ? asset(site, `img/cat-${slug}.webp`) : '';
}

// Site name with the family part ("Gear World") marked, so the CSS can colour it.
function brandName(site) {
  const accent = site.brandAccent || '';
  const i = accent ? site.name.lastIndexOf(accent) : -1;
  if (i <= 0) return html`<span class="brand-name">${site.name}</span>`;
  return html`<span class="brand-name">${site.name.slice(0, i).trim()} <span class="brand-accent">${accent}</span></span>`;
}

// Text with a changing part, e.g. tr('View at {0}', 'Joybuy'). The server writes the English text; the site
// script translates the key and puts the parts back in, so word order can change per language (lessons L24).
// A part can be a date: { date: '2026-10-18', text: '18 Oct 2026' }; the script writes it in the visitor's language.
// A part can be a name that is never translated: { text: 'Joybuy', keep: true }. It sits in its own translate="no"
// span, wherever the language puts it, so a browser translation cannot change a retailer name (lessons L24, L102).
export function tr(key, ...args) {
  const txt = a => (a && typeof a === 'object' ? a.text : a);
  const kept = args.map((a, i) => (a && typeof a === 'object' && a.keep ? i : -1)).filter(i => i >= 0);
  const inner = String(key).split(/(\{\d+\})/).map(part => {
    const m = /^\{(\d+)\}$/.exec(part);
    const i = m ? Number(m[1]) : -1;
    if (i < 0 || i >= args.length) return escText(part);
    const value = escText(String(txt(args[i])));
    // A country (a notice "<retailer> does not deliver to <country>"): the site script writes its name in the visitor's
    // language, like the delivery countries (lessons L62, L107).
    return kept.includes(i) ? `<span translate="no">${value}</span>` : value;
  }).join('');
  const attrs = args.map((a, i) => ` data-i18n-${i}="${escAttr(txt(a))}"` +
    (a && typeof a === 'object' && a.date ? ` data-i18n-${i}-date="${escAttr(a.date)}"` : '') +
    (a && typeof a === 'object' && a.country ? ` data-i18n-${i}-country="${escAttr(a.country)}"` : '')).join('') +
    (kept.length ? ` data-i18n-keep="${kept.join(' ')}"` : '');
  return raw(`<span data-i18n="${escAttr(key)}"${attrs}>${inner}</span>`);
}
// A name inside a translated text that is never translated, such as a retailer or a discount code:
// tr('View at {0}', keepName('Joybuy')). It gets its own translate="no" span (lessons L24, L102, L103).
export function keepName(text) {
  return { text: String(text ?? ''), keep: true };
}

// "View at <retailer>", the button to the retailer everywhere (cards, product page, price list, compare, saved list,
// guides). The retailer name stays untranslated, wherever the language puts it (lessons L103).
export function viewAt(retailer) {
  return tr('View at {0}', keepName(retailer));
}
const escText = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = v => escText(v).replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Exchange rates for this request (site.convertForeignPrices), set by the engine: { base, rates: { EUR: 1.15 } }.
let RATES = null;
export function useRates(r) {
  RATES = r && r.ok && r.rates ? r : null;
}

// A price in the site currency, marked so the site script can add "≈ €…" in the visitor's currency (lessons L25).
// A price in another currency (a retailer that sells in euros) stays in that currency, with "≈ £…" next to it.
export function priceTag(site, amount, currency, cls = 'price') {
  const base = String(site.currency || 'GBP').toUpperCase();
  const cur = String(currency || base).toUpperCase();
  const text = formatPrice(amount, cur, site.locale);
  if (!text) return '';
  const tag = html`<span class="${cls}" data-price="${Number(amount).toFixed(2)}" data-currency="${cur}">${text}</span>`;
  const rate = cur !== base && RATES && String(RATES.base).toUpperCase() === base ? Number(RATES.rates[cur]) : 0;
  const approx = rate > 0 ? formatPrice(Number(amount) / rate, base, site.locale) : '';
  return approx ? html`${tag} <span class="fx-base" translate="no">≈ ${approx}</span>` : tag;
}

// Small flag next to a retailer that sells from another country (site.retailerCountries: { 'Reidl': 'DE' }).
// A site that says where each retailer delivers (site.deliversTo, lessons L62) shows that instead.
export function retailerFlag(site, name) {
  if (site.deliversTo) return '';
  const cc = site.retailerCountries && site.retailerCountries[String(name || '')];
  if (!cc || !/^[A-Z]{2}$/.test(cc)) return '';
  const label = COUNTRY_NAMES[cc] || cc;
  return html` <img class="flag" src="${asset(site, `flags/${cc.toLowerCase()}.svg`)}" alt="${label}" title="${label}" width="18" height="12">`;
}

// Where the retailer delivers (lessons L62): the flags (only a help for the eye) and the country names.
// The names are English in the HTML; the site script swaps each one (data-country) for the browser's own name
// of that country in the visitor's language. max: how many countries to name (a card: 2, then "+3"); 0 = all.
function deliveryParts(site, retailer, max) {
  const list = deliveryCountries(site, retailer);
  if (!list.length) return null;
  if (list[0] === WORLDWIDE) {
    return { codes: list, flags: html`<span class="ship-flags">${icon('globe', 'icon ship-globe')}</span>`, names: html`<span class="ship-names"><span class="ship-world">Worldwide</span></span>` };
  }
  const shown = max > 0 ? list.slice(0, max) : list;
  const more = list.length - shown.length;
  const withFlag = shown.filter(c => FLAGS.includes(c));
  return {
    codes: list,
    flags: withFlag.length ? html`<span class="ship-flags">${withFlag.map(c => html`<img class="flag" src="${asset(site, `flags/${c.toLowerCase()}.svg`)}" alt="" width="18" height="12">`)}</span>` : '',
    names: html`<span class="ship-names">${shown.map((c, i) => html`${i ? ', ' : ''}<span data-country="${c}">${COUNTRY_NAMES[c]}</span>`)}${more > 0 ? html` <span class="ship-more">+${more}</span>` : ''}</span>`
  };
}

// Flags, then the names: the value next to "<retailer> delivers to" on the product page and the compare page.
export function deliveryText(site, retailer, { max = 0 } = {}) {
  const d = deliveryParts(site, retailer, max);
  return d ? html`${d.flags ? html`${d.flags} ` : ''}${d.names}` : '';
}

// "<retailer> delivers to", the label of the delivery countries everywhere (product page, cards, price list, saved
// list): it is the retailer that delivers, never Gear World (Google Ads review, lessons L101, L102). The retailer
// name stays untranslated in its own translate="no" span (L24).
export function deliversLabel(retailer) {
  return tr('{0} delivers to', keepName(retailer || ''));
}

// "[flags] <retailer> delivers to: Germany, Austria" as a line of its own (product cards, the price list, the saved
// list). The flags open the line, so a flag is never left alone at the end of one; the names move to the next line
// together. tag 'span' for a place where a paragraph is not allowed. data-ship keeps the codes for the site script.
// A site without delivery data (no deliversTo) shows nothing.
export function deliveryLine(site, retailer, { cls = 'label-ship', tag = 'p', max = 2 } = {}) {
  const d = deliveryParts(site, retailer, max);
  if (!d) return '';
  const inner = html`${d.flags ? html`${d.flags} ` : ''}<span class="ship-word">${deliversLabel(retailer)}</span>: ${d.names}`;
  const codes = d.codes.join(' ');
  return tag === 'span'
    ? html`<span class="${cls}" data-ship="${codes}">${inner}</span>`
    : html`<p class="${cls}" data-ship="${codes}">${inner}</p>`;
}

// The countries whose visitors see a retailer with a feed in another language than English (lessons L165), for the
// notice of its products everywhere else: the flags and names as in deliveryLine, under the notice that says why.
export function shownLine(site, retailer) {
  const list = shownCountries(site, retailer);
  if (!list.length) return '';
  const withFlag = list.filter(c => FLAGS.includes(c));
  return html`<p class="notice-ship" data-ship="${list.join(' ')}">${withFlag.length ? html`<span class="ship-flags">${withFlag.map(c => html`<img class="flag" src="${asset(site, `flags/${c.toLowerCase()}.svg`)}" alt="" width="18" height="12">`)}</span> ` : ''}<span class="ship-names">${list.map((c, i) => html`${i ? ', ' : ''}<span data-country="${c}">${COUNTRY_NAMES[c]}</span>`)}</span></p>`;
}

// The feed's recommended retail price, when the retailer lists one above the price: "RRP £24.99" (lessons L107). Never a
// struck-through "was" price and never "Save n%": an RRP is not a price the product was sold at before.
export function rrpTag(site, p) {
  const rrp = Number(p && p.was_price);
  if (!(rrp > Number(p && p.price))) return '';
  const text = formatPrice(rrp, (p && p.currency) || site.currency, site.locale);
  return text ? html`<span class="rrp">${tr('RRP {0}', keepName(text))}</span>` : '';
}

// The stock line of a product (product page, price list, compare, saved list). A price last checked 14-30 days ago
// (row.checkRetailer, set by the engine from the visitor's view, lessons L107) makes no stock claim.
export const CHECK_TEXT = 'Check price and stock at the retailer';
export function stockText(p, tag = 'span', cls = '') {
  const c = cls ? `${cls} ` : '';
  if (p && p.checkRetailer) return tag === 'dd' ? html`<dd class="${c}check">${tr(CHECK_TEXT)}</dd>` : html`<span class="${c}check">${tr(CHECK_TEXT)}</span>`;
  const ok = Number(p && p.in_stock) === 1;
  const word = ok ? 'In stock' : 'Out of stock';
  return tag === 'dd' ? html`<dd class="${c}${ok ? 'ok' : 'warn'}">${word}</dd>` : html`<span class="${c}${ok ? 'ok' : 'warn'}">${word}</span>`;
}

const CURRENCY_LABELS = { GBP: '£ GBP', EUR: '€ EUR', USD: '$ USD', PLN: 'zł PLN', ALL: 'Lek ALL', RON: 'lei RON', RUB: '₽ RUB' };

export function absolute(site, path) {
  return `https://${site.domain}${path}`;
}

// The full HTML document. `robots` defaults to index,follow.
export function page(site, opts) {
  const {
    title, description, path, canonical = path, robots = 'index,follow', ogImage, ogType = 'website',
    body, schema = [], prev, next, currentCategory = '', searchValue = '', bodyClass = ''
  } = opts;
  const year = new Date().getUTCFullYear();
  const image = ogImage || absolute(site, asset(site, 'og-image.png'));
  // The codes of this visitor's view, read once: the bar under the masthead and the footer link show on the same
  // condition (lessons L115). <body data-codes> lets a phone keep the hero search on the first screen (L30).
  const promos = activePromos(site);
  const bar = codesBarFor(promos, path === CODES_PATH);
  const doc = html`<!doctype html>
<html lang="${site.lang}" data-store="${site.storagePrefix || site.code.toLowerCase()}" data-v="${site.assetVersion}" data-currency="${site.currency}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="${robots}">
${canonical ? html`<link rel="canonical" href="${absolute(site, canonical)}">` : ''}
${prev ? html`<link rel="prev" href="${absolute(site, prev)}">` : ''}
${next ? html`<link rel="next" href="${absolute(site, next)}">` : ''}
<meta property="og:site_name" content="${site.name}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${absolute(site, canonical || path)}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${site.themeColor || '#18202b'}">
<link rel="icon" href="${asset(site, 'favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${asset(site, 'apple-touch-icon.png')}">
<link rel="preload" href="/assets/fonts/barlow-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/barlow-sc-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset(site, 'site.css')}">
<script src="${asset(site, 'site.js')}" defer></script>
${adsHead(site)}
${site.cloudflareAnalyticsToken ? html`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="${JSON.stringify({ token: site.cloudflareAnalyticsToken })}"></script>` : ''}
${schema.map(s => jsonLd(s))}
</head>
<body class="${bodyClass}"${bar ? raw(' data-codes') : ''}>
<a class="skip" href="#main">Skip to content</a>
${header(site, currentCategory, searchValue, bar)}
<main id="main">
${body}
</main>
${footer(site, year, path, promos.length > 0)}
${consentBanner(site)}
</body>
</html>`;
  return toString(doc);
}

// Google Ads (lessons L93). Only our own script is in the page: consent.js loads the Google tag (gtag.js) once, and only
// after the visitor selects "Allow" in the banner. Before that nothing goes to Google. site.googleAds: false turns it off.
function adsHead(site) {
  if (site.googleAds === false) return '';
  return html`<meta name="gw-ads" content="${GOOGLE_ADS_ID}" data-label="${OUTBOUND_LABEL}" data-domain="${site.domain}" data-linker="${GEAR_WORLD_DOMAINS.join(' ')}">
<script src="${asset(site, 'consent.js')}" defer></script>`;
}

// The cookie banner: hidden until consent.js shows it (no choice saved yet). "Allow" and "Reject" look the same
// (UK GDPR: saying no is as easy as saying yes). "Cookie settings" in the footer opens it again.
function consentBanner(site) {
  if (site.googleAds === false) return '';
  return html`<section class="consent" data-consent hidden aria-label="Cookies">
  <div class="wrap consent-row">
    <p class="consent-text">We would like to use Google cookies to see which of our ads bring visitors to this site. They are set only if you allow them, and you can change your choice at any time. <a href="/cookies/">More about cookies</a></p>
    <div class="consent-buttons">
      <button type="button" class="consent-btn" data-consent-choice="granted">Allow</button>
      <button type="button" class="consent-btn" data-consent-choice="denied">Reject</button>
    </div>
  </div>
</section>`;
}

// Language and currency pickers: shown by the site script, because they need it to work.
function prefsBar(site) {
  const langs = site.languages || [];
  const curs = site.displayCurrencies || [];
  if (langs.length < 2 && curs.length < 2) return '';
  return html`<div class="prefs" data-prefs hidden>
    <div class="wrap prefs-row">
      ${langs.length > 1 ? html`<label class="pref">${icon('globe', 'icon pref-icon')}<span class="visually-hidden">Language</span>
        <select data-pref="lang" aria-label="Language" translate="no">${langs.map(l => html`<option value="${l.code}"${l.code === site.lang ? raw(' selected') : ''}>${l.label}</option>`)}</select>
      </label>` : ''}
      ${curs.length > 1 ? html`<label class="pref"><span class="visually-hidden">Currency</span>
        <select data-pref="currency" aria-label="Currency" translate="no">${curs.map(c => html`<option value="${c}"${c === site.currency ? raw(' selected') : ''}>${CURRENCY_LABELS[c] || c}</option>`)}</select>
      </label>` : ''}
    </div>
  </div>`;
}

function cartLink(site) {
  if (!site.cart) return '';
  return html`<a class="cart-link" href="/saved/" data-cart-link>${icon('saved')}<span class="cart-word">Saved list</span><span class="cart-count" data-cart-count hidden>0</span></a>`;
}

// The bar for a visitor outside the UK who gets the UK view or, since L151, the all view (lessons L107, owner's option A,
// 9 Nov 2026). It is never
// part of a cached page: the engine puts it above the header of each answer that needs it (src/engine.js withUkBar).
export const UK_BAR_TEXT = "We're adding retailers for your country. Most retailers below deliver to the UK only. Check delivery before you buy.";
export function ukBarHtml() {
  return toString(html`<div class="country-bar" role="note"><p class="wrap country-row">${tr(UK_BAR_TEXT)}</p></div>`);
}

// The bar while browsing as one country from the Group's country page (lessons L160): which country, and a link back
// to the visitor's own view (?for=off removes the cookie). The country name follows the visitor's language, like the
// delivery lines. Never part of a cached page (src/engine.js puts it on each answer).
export const BROWSE_BAR_TEXT = 'You are seeing only the products that deliver to {0}.';
export const BROWSE_BAR_LINK = 'Show what delivers to my country';
// L400 (owner, 30 Dec 2026, «na ginei na min ehoume provlima apo pouthena»): the notice of a product this visitor may
// not see (src/pages/product.js hiddenProductPage) ends in a link for each open country where it is shown (a feed in
// Greek: Greece and Cyprus) or where its retailer delivers: the same page with ?for=<cc> (L160), with the price and the
// retailer's button. So a Greek in England who opens it from a post, a group, Google or the app can still send it as a
// gift. Up to 3 countries, open ones only (src/lib/open-countries.js). The list depends only on the retailer, never on
// the visitor, so the page cache (one copy per view group) stays right. rel="nofollow": Search keeps the UK view (L160).
export const BROWSE_FOR_TEXT = '{0}: see the price and the retailer for delivery there';
export function browseForLinks(path, countries) {
  const list = [...new Set((countries || []).map(c => String(c || '').toUpperCase()))]
    .filter(c => OPEN_COUNTRIES.includes(c) && Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, c)).slice(0, 3);
  if (!list.length || !/^\/[^?#]*$/.test(String(path || ''))) return '';
  return html`<ul class="notice-for">${list.map(c => html`<li><a href="${path}?for=${c.toLowerCase()}" rel="nofollow">${tr(BROWSE_FOR_TEXT, { text: COUNTRY_NAMES[c], country: c })}</a></li>`)}</ul>`;
}
export function browseBarHtml(country, path = '/') {
  const cc = String(country || '').toUpperCase();
  const name = COUNTRY_NAMES[cc] || cc;
  const back = `${/^\/[^?#]*$/.test(path) ? path : '/'}?for=off`;
  return toString(html`<div class="country-bar browse-bar" role="note"><p class="wrap country-row">${tr(BROWSE_BAR_TEXT, { text: name, country: cc })} <a href="${back}" rel="nofollow">${tr(BROWSE_BAR_LINK)}</a></p></div>`);
}

// The Gear World app on Google Play (owner, 22 Nov 2026, lessons L218) and the App Store (L332): a row at the top of the
// home page, right under the hero buttons, so the search box and "Browse by category" keep their place on a phone's
// first screen (L30). The official badges (Apple's SVG and Google's PNG, never redrawn), App Store first (Apple's rule),
// in English in the HTML; the site script swaps each for the visitor's language (data-langs) and drops the Google Play
// badge on an iPad that asks for desktop pages (the whole row when it has no App Store badge, as before). No close button
// since L332 (owner, 17 Dec 2026: "the two links permanent, so nobody can remove them"). Never part of a cached page:
// the engine adds it to each answer of a visitor from a country of the app, with the badges of that visitor
// (src/lib/app.js appBadges, src/engine.js withAppBar). Without badges named (tools/layout-check.mjs): Google Play only.
export function appBarHtml(site, badges = { apple: false, play: true }, country = '') {
  const apple = Boolean(badges && badges.apple);
  const play = Boolean(badges && badges.play);
  if (!apple && !play) return '';
  const langs = APP_BADGE_LANGS.join(' ');
  return toString(html`<div class="app-bar" data-app-bar>
    <p class="app-text"><span class="app-name" translate="no">Gear World app</span> <span class="app-words">${APP_BAR_TEXT}</span></p>
    ${apple ? html`<a class="app-badge app-badge-apple" href="${appStoreUrl(country)}" target="_blank" rel="noopener" aria-label="${APP_STORE_LABEL}"><img src="${asset(site, 'app/app-store-en.svg')}" data-app-store data-langs="${langs}" alt="" width="120" height="40" decoding="async"></a>` : ''}
    ${play ? html`<a class="app-badge app-badge-play" href="${appPlayUrl(site.code)}" target="_blank" rel="noopener" aria-label="${APP_BADGE_LABEL}"><img src="${asset(site, 'app/google-play-en.png')}" data-app-badge data-langs="${langs}" alt="" width="646" height="250" decoding="async"></a>` : ''}
  </div>`);
}

// The discount codes bar (owner's decision, 10 Nov 2026, lessons L115): a thin bar between the masthead row and the menu,
// one link to /discount-codes/ with a tag icon and how many codes run. It shows exactly when the footer link "Discount
// codes" shows: the same activePromos(site), so the same visitor's view (site.promoView, lessons L107, L114) and no D1
// read (the codes live in the site config). It is part of the page HTML, so a cached page keeps it in the copy of its
// own view group (cacheKeyUrl) and it works without JavaScript. Neutral words only: no retailer, no campaign name (no
// "Black Friday"), no saving; a code is a "code", a sale or coupon (no code to type) an "offer".
// On the codes page itself the bar says so to a screen reader (aria-current="page"), and stays a visible link.
const CODES_PATH = '/discount-codes/';
export function codesCountText(promos) {
  const codes = promos.filter(p => p.kind === 'code').length;
  const offers = promos.length - codes;
  if (!offers) return codes === 1 ? tr('1 active code') : tr('{0} active codes', codes);
  if (!codes) return offers === 1 ? tr('1 active offer') : tr('{0} active offers', offers);
  return tr('{0} active codes and offers', promos.length);
}
export function codesBar(site, now = Date.now(), current = false) {
  return codesBarFor(activePromos(site, now), current);
}
// The bar for a given list of codes (tools/layout-check.mjs adds it to a page without one, to measure the worst case).
export function codesBarFor(promos, current = false) {
  if (!promos.length) return '';
  return html`<a class="codes-bar" href="${CODES_PATH}"${current ? raw(' aria-current="page"') : ''}>
    <span class="wrap codes-row">${icon('tag', 'icon codes-icon')}<span class="codes-word">Discount codes</span> <span class="codes-count">${codesCountText(promos)}</span>${icon('chevron', 'icon codes-chevron')}</span>
  </a>`;
}

function header(site, currentCategory, searchValue, codes = '') {
  return html`<header class="masthead">
  ${promoBarHtml(site)}
  ${prefsBar(site)}
  <div class="wrap masthead-row">
    <a class="brand" href="/" aria-label="${site.name} home" translate="no">
      <img src="${asset(site, 'logo.svg')}" alt="" width="40" height="40">
      ${brandName(site)}
    </a>
    ${cartLink(site)}
    ${searchForm(site, searchValue, 'masthead-search')}
  </div>
  ${codes}
  <nav class="catbar" aria-label="Categories">
    <ul class="wrap catbar-list">
      ${site.categories.map(c => html`<li><a href="${categoryPath(c.slug)}"${c.slug === currentCategory ? raw(' aria-current="page"') : ''}>${c.nav || c.name}</a></li>${
        // A subcategory with `menu: true` gets its own link right after its category (TGW Mini PCs, lessons L97).
        (Array.isArray(c.subcategories) ? c.subcategories : []).filter(s => s.menu).map(s => html`<li><a href="${categoryPath(c.slug)}?sub=${s.slug}">${s.nav || s.name}</a></li>`)}`)}
    </ul>
  </nav>
  ${site.hub && site.hub.tagline ? html`<section data-gw-network class="hub-strip" aria-label="${site.hub.name}">
    <div class="wrap hub-row">
      <span class="hub-name" translate="no">${site.hub.name}</span>
      <span class="hub-tagline">${site.hub.tagline}</span>
      <a class="hub-link" href="${site.hub.url}">Explore the Hub <span aria-hidden="true">&rarr;</span></a>
    </div>
  </section>` : ''}
</header>`;
}

export function searchForm(site, value = '', cls = '') {
  return html`<form class="search ${cls}" action="/search" method="get" role="search">
  <label class="visually-hidden" for="q-${cls}">Search products</label>
  <input id="q-${cls}" name="q" type="search" value="${value}" placeholder="${site.searchPlaceholder}" autocomplete="off" maxlength="80" required>
  ${site.voiceSearch ? html`<button type="button" class="search-mic" data-voice aria-label="Voice search" title="Voice search" aria-pressed="false" hidden>${icon('mic')}</button>` : ''}
  <button type="submit">${icon('search')}<span>Search</span></button>
  ${site.voiceSearch ? html`<p class="voice-status" role="status" aria-live="polite" hidden></p>` : ''}
</form>`;
}

// "Get our weekly email" (until 10 Dec 2026 "Get deal updates": words of the L107 list, chat 2): a plain form post. It is
// shown only when the site can pass the sign-up to Gear World Hub (service binding HUB), which keeps the one list of
// members (lessons L92), and when it has its Turnstile sitekey (F02, L07, L106): the site script loads Turnstile only when
// the visitor starts using the form, and its token goes with the form. It says what the email has (product picks and the
// retailers' codes), never "deals" or "the best".
function dealUpdates(site, path) {
  if (!site.dealUpdates || !site.dealTurnstileKey) return '';
  return html`<section class="deal-updates" id="deal-updates" aria-labelledby="deal-updates-h">
  <div class="wrap deal-updates-row">
    <div class="deal-updates-text">
      <h2 id="deal-updates-h">Get our weekly email</h2>
      <p>${tr('Product picks and retailer codes from {0} and our other sites, about once a week. Free, and you can unsubscribe any time.', site.name)}</p>
    </div>
    <form class="deal-form" action="/api/newsletter" method="post">
      <label class="visually-hidden" for="du-email">Email address</label>
      <input id="du-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="Your email address">
      <input type="hidden" name="page" value="${path || '/'}">
      <span class="du-hp" aria-hidden="true"><label for="du-website">Leave this empty</label><input id="du-website" name="website" type="text" tabindex="-1" autocomplete="off"></span>
      <label class="du-consent"><input type="checkbox" name="consent" value="yes" required> Send me the weekly Gear World email. <a href="/privacy/">Privacy policy</a></label>
      <div class="du-turnstile" data-du-turnstile data-sitekey="${site.dealTurnstileKey}" data-action="deal-updates"></div>
      <button type="submit">Sign up</button>
      <p class="du-status" data-du-status role="status" aria-live="polite" hidden></p>
    </form>
  </div>
</section>`;
}

function footer(site, year, path = '/', hasCodes = activePromos(site).length > 0) {
  return html`<footer class="site-footer">
${dealUpdates(site, path)}
  <div class="wrap footer-grid">
    <section>
      <h2>Categories</h2>
      <ul>${site.categories.map(c => html`<li><a href="${categoryPath(c.slug)}">${c.name}</a></li>`)}</ul>
    </section>
    <section>
      <h2>About this site</h2>
      <ul>
        ${hasCodes ? html`<li><a href="/discount-codes/">Discount codes</a></li>` : ''}
        ${site.guides && site.guides.length ? html`<li><a href="/guides/">Buying guides</a></li>` : ''}
        <li><a href="/about/">About us</a></li>
        <li><a href="/how-we-make-money/">How we make money</a></li>
        <li><a href="/contact/">Contact</a></li>
        <li><a href="/privacy/">Privacy policy</a></li>
        <li><a href="/cookies/">Cookies</a></li>
        ${site.googleAds === false ? '' : html`<li><button type="button" class="consent-open" data-consent-open hidden>Cookie settings</button></li>`}
        <li><a href="/terms/">Terms of use</a></li>
      </ul>
    </section>
    <section data-gw-network>
      <h2>Gear World network</h2>
      <ul>
        <li><a href="${site.hub.url}" translate="no">${site.hub.name}</a></li>
        ${site.network.map(n => html`<li><a href="${n.url}" translate="no">${n.name}</a></li>`)}
      </ul>
    </section>
  </div>
  <div class="wrap footer-note">
    <p>${tr('{0} compares prices across retailers.', site.name)} ${' '}When you buy through a link on this site we may earn a commission from the retailer, at no extra cost to you. Prices and stock can change. Always check the final price on the retailer's website.</p>
    <p class="footer-legal"><span translate="no">&copy; ${year} Gear World</span> · <span>Run by Evangelos Kalogerakis, United Kingdom</span> · <span>We don't sell products: we link to retailers.</span></p>
  </div>
</footer>`;
}

// Product card designed as an electronic shelf label.
export function productCard(site, p, { headingLevel = 3 } = {}) {
  const href = productPath(p);
  const rrp = rrpTag(site, p);
  const h = headingLevel === 2 ? 'h2' : 'h3';
  return html`<article class="label-card">
  <a class="label-photo" href="${href}" tabindex="-1" aria-hidden="true">
    <img src="${p.image_url}" alt="" loading="lazy" decoding="async" width="240" height="240" referrerpolicy="no-referrer">
  </a>
  <div class="label-body">
    ${p.brand ? html`<p class="label-brand" translate="no">${p.brand}</p>` : ''}
    ${raw(`<${h} class="label-name" translate="no">`)}<a href="${href}">${p.product_name}</a>${raw(`</${h}>`)}
    <p class="label-price">${priceTag(site, p.price, p.currency)}${rrp ? html` ${rrp}` : ''}</p>
    <p class="label-meta"><span class="retailer" translate="no">${p.retailer}${retailerFlag(site, p.retailer)}</span>${Number(p.offer_count) > 1 ? html`<a class="offers-link" href="${href}#prices">${tr('{0} retailers', p.offer_count)}</a>` : ''}${p.item_condition === 'refurbished' ? html`<span class="badge">Refurbished</span>` : ''}${p.checkRetailer ? html`<span class="badge badge-check">${tr(CHECK_TEXT)}</span>` : Number(p.in_stock) === 1 ? '' : html`<span class="badge badge-out">Out of stock</span>`}</p>
    ${deliveryLine(site, p.retailer)}
    <a class="btn btn-deal" href="/out/${p.id}" rel="sponsored nofollow noopener" target="_blank">${viewAt(p.retailer)}</a>
    <div class="card-actions">
      <button type="button" class="btn-compare" data-compare="${p.id}" aria-pressed="false" hidden>+ Compare</button>
      ${site.cart ? html`<button type="button" class="btn-cart" data-cart="${p.id}" aria-pressed="false" hidden>+ Save</button>` : ''}
    </div>
  </div>
</article>`;
}

export function productGrid(site, products, opts = {}) {
  return html`<div class="label-grid">${products.map(p => productCard(site, p, opts))}</div>`;
}

// Items with keep: true (a product name) are not translated.
export function breadcrumbs(items) {
  const no = it => (it.keep ? raw(' translate="no"') : '');
  return html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map((it, i) =>
    i === items.length - 1
      ? html`<li><span aria-current="page"${no(it)}>${it.name}</span></li>`
      : html`<li><a href="${it.path}"${no(it)}>${it.name}</a></li>`)}</ol></nav>`;
}

export function breadcrumbSchema(site, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absolute(site, it.path) }))
  };
}
