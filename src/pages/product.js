// Product page: server-rendered, with a clear button to the retailer (lessons L20) and valid structured data (L12).
import { html, raw } from '../lib/html.js';
import { categoryPath, productPath, formatPrice, truncate, formatDate } from '../lib/text.js';
import { normalizeGtin, gtinSchemaKey } from '../lib/gtin.js';
import { page, productGrid, breadcrumbs, breadcrumbSchema, absolute, tr, keepName, viewAt, priceTag, retailerFlag, deliveryText, deliveryLine, shownLine, browseForLinks, deliversLabel, rrpTag, stockText, icon } from './layout.js';
import { REMIND_UNTIL_ISO, REMIND_PATH } from '../lib/remind.js';
import { deliveryCountries, shownCountries } from '../lib/delivery.js';
import { titleName } from '../lib/title.js';
import { noAlerts } from '../lib/retailer-terms.js';
import { parseImages } from '../lib/photos.js';
import { yadoreSection } from './listing.js';
import { priceHistorySection } from './price-history.js';

function specsList(product) {
  let specs = {};
  try { specs = product.specs_json ? JSON.parse(product.specs_json) : {}; } catch { specs = {}; }
  const rows = [];
  if (product.brand) rows.push(['Brand', product.brand]);
  if (product.mpn) rows.push(['Model number', product.mpn]);
  const gtin = normalizeGtin(product.gtin);
  if (gtin) rows.push(['EAN / GTIN', gtin]);
  if (product.item_condition && product.item_condition !== 'new') rows.push(['Condition', product.item_condition[0].toUpperCase() + product.item_condition.slice(1)]);
  for (const [k, v] of Object.entries(specs)) {
    if (rows.length >= 20) break;
    if (v === null || v === undefined || String(v).trim() === '' || k === 'description') continue;
    rows.push([String(k).slice(0, 40), String(v).slice(0, 160)]);
  }
  return rows;
}

// A product the visitor may not see (lessons L107): its retailer does not deliver to the visitor's country, or we have
// no price check for it from the last 30 days. An old link still opens (200, not 404), with a clear notice, no price,
// no button to the retailer and noindex. notice: 'country' or 'stale'. The page is cached per country group (many
// countries share one copy), so it never names a country: "does not deliver to your country", next to the line that
// says where the retailer does deliver.
// yd (lessons L269): the box of offers from other stores through Yadore, for a visitor of a Yadore market (GR, UK, CY);
// on a page whose product is not for this visitor it is what they can still use.
export function hiddenProductPage(site, product, category, notice, yd = null) {
  const path = productPath(product);
  const crumbs = [
    { name: 'Home', path: '/' },
    ...(category ? [{ name: category.name, path: categoryPath(category.slug) }] : []),
    { name: truncate(product.product_name, 60), path, keep: true }
  ];
  // A feed in another language (lessons L165): the retailer may deliver to the visitor's country, so the notice says why
  // instead, and the line under it names the countries whose visitors see it.
  const message = notice === 'country'
    ? tr('{0} does not deliver to your country.', keepName(product.retailer))
    : notice === 'language'
      ? tr('{0} describes this product in a language other than English, so we show it only to visitors from these countries:', keepName(product.retailer))
      : tr("We have no price check for this product from the last 30 days, so we don't show it.");
  const body = html`
<div class="wrap">
  ${breadcrumbs(crumbs)}
  <article class="product product-hidden" data-hidden="${notice}">
    <div class="product-photo">
      <img src="${product.image_url}" alt="" width="560" height="560" decoding="async" referrerpolicy="no-referrer">
    </div>
    <div class="product-label">
      ${product.brand ? html`<p class="label-brand" translate="no">${product.brand}</p>` : ''}
      <h1 translate="no">${product.product_name}</h1>
      <div class="notice-box" role="status">
        <p class="notice-text">${message}</p>
        ${notice === 'country' ? deliveryLine(site, product.retailer, { cls: 'notice-ship', max: 0 }) : notice === 'language' ? shownLine(site, product.retailer) : ''}
        ${notice === 'country' ? browseForLinks(path, deliveryCountries(site, product.retailer)) : notice === 'language' ? browseForLinks(path, shownCountries(site, product.retailer)) : ''}
      </div>
      <ul class="chip-list">
        ${category ? html`<li><a href="${categoryPath(category.slug)}">${category.name}</a></li>` : ''}
        <li><a href="/">${tr('Browse all categories')}</a></li>
      </ul>
    </div>
  </article>
  ${yadoreSection(site, yd)}
</div>`;
  return page(site, {
    title: `${truncate(product.product_name, 70)} | ${site.name}`,
    description: truncate(`${product.product_name}. Compare ${site.topic} prices on ${site.name}.`, 158),
    path,
    // L348 (FB · Ομάδες Facebook, 21 Dec 2026): Facebook reads our pages from the US, where a UK-only product has this
    // page; the preview showed the site's general picture for every UK post. The product's own photo, as on its page.
    ...(/^https:\/\//i.test(String(product.image_url || '')) ? { ogImage: product.image_url } : {}),
    robots: 'noindex,follow',
    currentCategory: category ? category.slug : '',
    body,
    schema: [breadcrumbSchema(site, crumbs)]
  });
}

// "Remind me on 27 Nov" (lessons L182, src/lib/remind.js): closed until the visitor opens it, under the buttons. A
// normal form post that the site script sends as JSON; the Turnstile widget is the one of "Get our weekly email". It goes
// away by itself on 27 Nov at 06:00 London (the engine stops showing it, and the script removes it from an older copy).
// No "deals", percentage or "Was" in its texts (lessons L103, L107). Never on a bol.com product (lessons L204: its terms
// allow no alerts of any kind, src/lib/retailer-terms.js).
function remindBox(site, product) {
  return html`<details class="remind" data-remind="${REMIND_UNTIL_ISO}">
          <summary>Remind me on 27 Nov</summary>
          <form class="remind-form" action="${REMIND_PATH}" method="post">
            <p class="remind-what"><span>We will send you one email on 27 Nov with a link to this product, so you can check its price that day.</span> <span>One email holds up to three products: the last three you choose.</span></p>
            <label class="visually-hidden" for="rm-email">Email address</label>
            <input id="rm-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="Your email address">
            <button type="submit">Remind me</button>
            <input type="hidden" name="product" value="${product.id}">
            <span class="du-hp" aria-hidden="true"><label for="rm-website">Leave this empty</label><input id="rm-website" name="website" type="text" tabindex="-1" autocomplete="off"></span>
            <label class="remind-consent"><input type="checkbox" name="consent" value="yes" required> <span>Email me once, on 27 Nov, about this product. MailerLite sends the email for us. <a href="/privacy/">Privacy policy</a></span></label>
            <div class="remind-turnstile" data-remind-turnstile data-sitekey="${site.dealTurnstileKey}"></div>
          </form>
          <p class="remind-status" data-remind-status role="status" aria-live="polite" hidden></p>
        </details>`;
}

// ---- The photo gallery (lessons L206) ----
// Only when the product has extra photos (product.images, src/db.js getProduct with photos): the main photo first, then
// the others, in one box of the same fixed size as the single photo (no layout shift), swiped on a phone (CSS scroll-snap)
// or moved with the arrows and the dots (the site script, assets/site.js setupGallery; no library). The main photo loads
// as before; the others carry only data-src and a 1x1 transparent image (loading="lazy"), so nothing of them is fetched
// until the visitor swipes, clicks or moves the focus into the gallery. A photo that does not load is taken out. Without
// the script only the main photo shows. Cards, lists, the Hub and the emails keep their one photo. The alt text of an extra
// photo ("<name> – Photo 2 of 4") uses the dictionary text "Photo {0} of {1}": the site script writes it in the visitor's
// language (L24; the product name stays as it is).
// Only the retailer's own photos from its feed, never AI-made ones, and no 360-degree spin: a real 360-degree or 3D viewer
// may be added only if a retailer's feed supplies one.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export function productPhotos(product) {
  return parseImages(product && product.images, product && product.image_url);
}
function photoGallery(product, extras) {
  const all = [product.image_url, ...extras];
  const n = all.length;
  const name = product.product_name;
  return html`<div class="product-photo product-gallery" data-gallery>
      <div class="gallery-track" data-gallery-track>
        ${all.map((src, i) => html`<div class="gallery-slide" id="photo-${i + 1}">${i === 0
    ? html`<img src="${src}" alt="${name}" width="560" height="560" decoding="async" referrerpolicy="no-referrer">`
    : html`<img src="${BLANK}" data-src="${src}" alt="${name} – Photo ${i + 1} of ${n}" width="560" height="560" loading="lazy" decoding="async" referrerpolicy="no-referrer">`}</div>`)}
      </div>
      <button type="button" class="gallery-arrow gallery-prev" data-gallery-prev aria-label="Previous photo" hidden>${icon('chevron', 'icon gallery-chevron')}</button>
      <button type="button" class="gallery-arrow gallery-next" data-gallery-next aria-label="Next photo" hidden>${icon('chevron', 'icon gallery-chevron')}</button>
      <p class="gallery-dots" data-gallery-dots hidden>${all.map((_, i) => html`<a href="#photo-${i + 1}" data-gallery-dot="${i}"${i === 0 ? raw(' aria-current="true"') : ''}><span class="visually-hidden">${tr('Photo {0} of {1}', i + 1, n)}</span></a>`)}</p>
    </div>`;
}

// ---- The button that stays on a phone's screen (lessons L365) ----
// Owner, 23 Dec 2026 (chat 1's block 14:10, idea 1: more people pressing the button): on a phone the price and the button
// to the retailer stay at the bottom of the screen while the visitor reads the page. Only on a product page the visitor may
// see (never on the page with a "does not deliver" or "no price check" notice, hiddenProductPage), only on a narrow screen
// (the site CSS, .buy-bar), never in print, and hidden while the compare bar is open (body.has-compare-bar). The same
// button as the big one: the same /out/ link with ?b=bar, so the click record (affiliate_clicks.click_ref "<site>-<id>-bar")
// tells the two apart; the clickref sent to Awin does not change. No JavaScript.
export const BUY_BAR_MARK = 'bar';
function buyBar(site, product) {
  const checked = formatDate(product.last_seen_at, site.locale);
  return html`<div class="buy-bar" data-buy-bar>
    <p class="buy-bar-what"><span class="buy-bar-price">${priceTag(site, product.price, product.currency)}</span>${checked ? html`<span class="buy-bar-checked">Price checked <time datetime="${String(product.last_seen_at).slice(0, 10)}">${checked}</time></span>` : ''}</p>
    <a class="btn btn-deal buy-bar-btn" href="/out/${product.id}?b=${BUY_BAR_MARK}" rel="sponsored nofollow noopener" target="_blank">${viewAt(product.retailer)}</a>
  </div>`;
}

// history: the price history of this product (src/lib/price-history.js), or null: no block, the page as before.
// opts.noindex: the index allowlist is in force and this product is not on it (src/lib/seo-index.js): the same page for
// visitors, noindex,follow for search engines (its canonical still itself).
export function productPage(site, product, category, similar, offers = [], yd = null, history = null, opts = {}) {
  const photos = productPhotos(product);
  const path = productPath(product);
  const price = formatPrice(product.price, product.currency || site.currency, site.locale);
  const rrp = rrpTag(site, product);
  const inStock = Number(product.in_stock) === 1;
  const checked = formatDate(product.last_seen_at, site.locale);
  const description = truncate(product.description || '', 2500);
  const rows = specsList(product);
  const delivers = deliveryText(site, product.retailer);
  const crumbs = [
    { name: 'Home', path: '/' },
    ...(category ? [{ name: category.name, path: categoryPath(category.slug) }] : []),
    { name: truncate(product.product_name, 60), path, keep: true }
  ];
  const metaDescription = truncate(
    `${product.product_name}: ${price}${inStock || product.checkRetailer ? '' : ' (out of stock)'} at ${product.retailer}. Compare ${site.topic} prices on ${site.name}.`,
    158
  );
  const gtin = normalizeGtin(product.gtin);
  // Gear World sells nothing (Google Ads review, 7 Nov 2026, lessons L101): the prices of the retailers as an
  // AggregateOffer, the markup of a comparison page (Google "product snippets"). A plain Offer is what a shop that
  // sells the product writes (Google "merchant listings", which also need Gear World to be the seller).
  const currency = String(product.currency || site.currency).toUpperCase();
  // The retailers in stock when there are any, so the low price is one you can get.
  const all = offers.length ? offers : [product];
  const inStockOffers = all.filter(o => Number(o.in_stock) === 1);
  const prices = (inStockOffers.length ? inStockOffers : all)
    .filter(o => String(o.currency || site.currency).toUpperCase() === currency)
    .map(o => Number(o.price))
    .filter(n => Number.isFinite(n) && n > 0);
  if (!prices.length) prices.push(Number(product.price));
  const offer = {
    '@type': 'AggregateOffer',
    priceCurrency: currency,
    lowPrice: Math.min(...prices).toFixed(2),
    highPrice: Math.max(...prices).toFixed(2),
    offerCount: prices.length
  };
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.product_name,
    url: absolute(site, path),
    // Every photo of the gallery (lessons L206): the main one first.
    image: [product.image_url, ...photos],
    description: truncate(description || metaDescription, 500),
    sku: String(product.id),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(product.mpn ? { mpn: product.mpn } : {}),
    ...(gtin ? { [gtinSchemaKey(gtin)]: gtin } : {}),
    offers: offer
  };

  const body = html`
<div class="wrap">
  ${breadcrumbs(crumbs)}
  <article class="product">
    ${photos.length ? photoGallery(product, photos) : html`<div class="product-photo">
      <img src="${product.image_url}" alt="${product.product_name}" width="560" height="560" decoding="async" referrerpolicy="no-referrer">
    </div>`}
    <div class="product-label">
      ${product.brand ? html`<p class="label-brand" translate="no">${product.brand}</p>` : ''}
      <h1 translate="no">${product.product_name}</h1>
      <div class="shelf">
        <p class="shelf-price">${priceTag(site, product.price, product.currency)}${rrp ? html` ${rrp}` : ''}</p>
        <dl class="shelf-facts">
          <div><dt>Sold by</dt><dd><span translate="no">${product.retailer}${retailerFlag(site, product.retailer)}</span> <span class="not-us">(not by Gear World)</span></dd></div>
          ${delivers ? html`<div><dt>${deliversLabel(product.retailer)}</dt><dd class="ship-dd">${delivers}</dd></div>` : ''}
          <div><dt>${tr('Stock at {0}', keepName(product.retailer))}</dt>${stockText(product, 'dd')}</div>
          ${product.item_condition === 'refurbished' ? html`<div><dt>Condition</dt><dd>Refurbished</dd></div>` : ''}
          ${checked ? html`<div><dt>Price checked</dt><dd><time datetime="${String(product.last_seen_at).slice(0, 10)}">${checked}</time></dd></div>` : ''}
        </dl>
        <a class="btn btn-deal btn-big" href="/out/${product.id}" rel="sponsored nofollow noopener" target="_blank">${viewAt(product.retailer)}</a>
        <div class="card-actions card-actions-big">
          <button type="button" class="btn-compare btn-compare-big" data-compare="${product.id}" aria-pressed="false" hidden>+ Compare</button>
          ${site.cart ? html`<button type="button" class="btn-cart btn-cart-big" data-cart="${product.id}" aria-pressed="false" hidden>+ Save</button>` : ''}
        </div>
        ${site.remindOpen && site.dealTurnstileKey && !noAlerts(product) ? remindBox(site, product) : ''}
        ${offers.length > 1 ? html`<p class="shelf-offers"><a href="#prices">${tr('Compare {0} retailers', offers.length)}</a></p>` : ''}
        <p class="shelf-note">${tr('You buy on the {0} website, at their price.', keepName(product.retailer))} <a href="/how-we-make-money/">How this works</a></p>
      </div>
    </div>
  </article>

  ${offers.length > 1 ? html`<section class="section" id="prices" aria-labelledby="prices-h">
    <h2 id="prices-h">${tr('Prices at {0} retailers', offers.length)}</h2>
    <ul class="offer-list">${offers.map((o, i) => html`<li class="offer-row${Number(o.id) === Number(product.id) ? ' offer-current' : ''}">
      <span class="offer-who"><span class="offer-retailer" translate="no">${o.retailer}${retailerFlag(site, o.retailer)}</span>${deliveryLine(site, o.retailer, { cls: 'offer-ship', tag: 'span', max: 0 })}</span>
      <span class="offer-price">${priceTag(site, o.price, o.currency)}</span>
      ${stockText(o, 'span', 'offer-stock')}
      <a class="btn btn-deal" href="/out/${o.id}" rel="sponsored nofollow noopener" target="_blank">${viewAt(o.retailer)}</a>
    </li>`)}</ul>
    <p class="offer-note">${site.database && site.database.groupTable ? tr('The same product at each retailer, matched by its product code. Prices and stock as the retailers report them.') : tr('Same product code (EAN) at each retailer. Prices and stock as the retailers report them.')}</p>
  </section>` : ''}${history ? html`

  ${priceHistorySection(site, history)}` : ''}

  ${description ? html`<section class="section prose" aria-labelledby="desc-h">
    <h2 id="desc-h">About this product</h2>
    <p translate="no">${description}</p>
  </section>` : ''}

  ${rows.length ? html`<section class="section" aria-labelledby="spec-h">
    <h2 id="spec-h">Specifications</h2>
    <dl class="spec-sheet" translate="no">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  </section>` : ''}

  ${yadoreSection(site, yd)}

  ${similar.length ? html`<section class="section" aria-labelledby="sim-h">
    <h2 id="sim-h">Similar products</h2>
    ${productGrid(site, similar)}
  </section>` : ''}
  ${buyBar(site, product)}
</div>`;

  return page(site, {
    // Brand first and the model number in it, where the feed's data can be trusted (lessons L217).
    title: `${titleName(product, site)} | ${price} | ${site.name}`,
    description: metaDescription,
    path,
    ogType: 'product',
    ogImage: product.image_url,
    ...(opts && opts.noindex ? { robots: 'noindex,follow' } : {}),
    currentCategory: category ? category.slug : '',
    // L365: room at the bottom of a phone's screen for the button that stays there.
    bodyClass: 'has-buy-bar',
    body,
    schema: [productSchema, breadcrumbSchema(site, crumbs)]
  });
}
