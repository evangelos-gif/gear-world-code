import { html, raw } from '../lib/html.js';
import { categoryPath, productPath, formatDate, truncate } from '../lib/text.js';
import { page, productGrid, searchForm, icon, absolute, asset, categoryImage, tr, priceTag, rrpTag, viewAt } from './layout.js';

// ---- The card of the day (lessons L366) ----
// Owner, 23 Dec 2026 (chat 1's block 14:20, idea 6): one product at the top of the home page, chosen by itself every day
// from what the page has already read (no new database read): the "Below RRP" list first (in stock, at least 5% under the
// feed's RRP), else the newest products. Only a product whose price was checked in the last DAY_FRESH_HOURS hours, in stock,
// with a photo, and in the visitor's view (the lists are read for the view, so the retailer delivers to the visitor). The
// day is London's: the pick changes at midnight there. "Pick of the day" with "Below RRP" for a product under its RRP,
// otherwise "Idea of the day"; never "deal", a percentage, "Was" or "sale" (lessons L107). The card's button is the
// product's own /out/ link with ?b=day, so the click record ("<site>-<id>-day") tells it apart. The product is not shown
// again in the lists below it (L03).
export const DAY_FRESH_HOURS = 48;
export const DAY_MARK = 'day';
const londonDay = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
const seenAt = p => {
  const s = String((p && p.last_seen_at) || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return NaN;
  const iso = s.includes('T') ? s : s.replace(' ', 'T');
  return Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
};
export function dayPick(data, now = Date.now()) {
  const fresh = p => {
    const t = seenAt(p);
    return Number(p.in_stock) === 1 && /^https:\/\//i.test(String(p.image_url || '')) && Number(p.price) > 0
      && Number.isFinite(t) && t <= now + 3600000 && now - t <= DAY_FRESH_HOURS * 3600000;
  };
  const below = p => Number(p.was_price) > Number(p.price);
  const day = Math.floor(Date.parse(`${londonDay(now)}T00:00:00Z`) / 86400000);
  const choose = list => {
    const ok = list.filter(fresh).sort((a, b) => Number(a.id) - Number(b.id));
    return ok.length ? ok[day % ok.length] : null;
  };
  const deal = choose((data.deals || []).filter(below));
  if (deal) return { product: deal, kind: 'pick' };
  const idea = choose(data.newest || []);
  return idea ? { product: idea, kind: 'idea' } : null;
}

function dayCard(site, pick) {
  const p = pick.product;
  const path = productPath(p);
  const rrp = pick.kind === 'pick' ? rrpTag(site, p) : '';
  const checked = formatDate(p.last_seen_at, site.locale);
  return html`<section class="wrap section day-pick" aria-labelledby="day-h" data-day="${pick.kind}">
  <div class="day-card">
    <a class="day-photo" href="${path}"><img src="${p.image_url}" alt="" width="320" height="320" decoding="async" referrerpolicy="no-referrer"></a>
    <div class="day-text">
      <h2 id="day-h" class="day-title">${pick.kind === 'pick' ? 'Pick of the day' : 'Idea of the day'}</h2>
      ${pick.kind === 'pick' ? html`<p class="day-badge">Below RRP</p>` : ''}
      ${p.brand ? html`<p class="label-brand" translate="no">${p.brand}</p>` : ''}
      <p class="day-name"><a href="${path}" translate="no">${truncate(p.product_name, 110)}</a></p>
      <p class="label-price">${priceTag(site, p.price, p.currency)}${rrp ? html` ${rrp}` : ''}</p>
      <p class="day-facts"><span>Sold by</span> <span translate="no">${p.retailer}</span>${checked ? html` · <span>Price checked</span> <time datetime="${String(p.last_seen_at).slice(0, 10)}">${checked}</time>` : ''}</p>
    </div>
    <p class="day-actions">
      <a class="btn btn-deal" href="/out/${p.id}?b=${DAY_MARK}" rel="sponsored nofollow noopener" target="_blank">${viewAt(p.retailer)}</a>
      <a class="btn btn-outline" href="${path}">See the product</a>
    </p>
  </div>
</section>`;
}

export function homePage(site, data, now = Date.now()) {
  const fmt = n => new Intl.NumberFormat(site.locale).format(n);
  // L366: the card of the day first, and not again in the lists below.
  const pick = dayPick(data, now);
  const pickId = pick ? Number(pick.product.id) : 0;
  // Each product appears once on the page (L03): products below their RRP first, then new products not already shown.
  // "Below RRP" (lessons L107): the feed's RRP is not a previous price, so the list never says "price drop".
  const deals = data.deals.filter(p => Number(p.id) !== pickId).slice(0, 8);
  const newest = data.newest.filter(p => Number(p.id) !== pickId && !deals.some(d => d.id === p.id)).slice(0, 8);
  const hero = site.heroImage;
  const retailerCount = data.retailers.length;
  const body = html`
<section class="hero${hero ? ' hero-photo' : ''}">
  ${hero ? html`<img class="hero-img" src="${asset(site, hero.src)}" srcset="${asset(site, hero.small)} 960w, ${asset(site, hero.src)} ${hero.width}w" sizes="100vw" width="${hero.width}" height="${hero.height}" alt="" fetchpriority="high" decoding="async">` : ''}
  <div class="wrap hero-inner">
    ${site.heroEyebrow ? html`<p class="eyebrow">${site.heroEyebrow}</p>` : ''}
    <h1>${site.heroTitle}</h1>
    <p class="lede">${site.heroText}</p>
    ${searchForm(site, '', 'hero-search')}
    <p class="hero-actions">
      <a class="btn btn-gold" href="#cats-h">Browse by category</a>
      ${data.deals.length ? html`<a class="btn btn-outline" href="/deals/">Below RRP</a>` : ''}
    </p>
    ${data.lastUpdated ? html`<p class="hero-facts">${tr('Prices last updated {0}.', { date: String(data.lastUpdated).slice(0, 10), text: formatDate(data.lastUpdated, site.locale) })}</p>` : ''}
  </div>
</section>
${pick ? dayCard(site, pick) : ''}

<section class="stats" aria-label="In numbers">
  <ul class="stats-list">
    <li><strong>${fmt(data.totalProducts)}</strong> <span>products</span></li>
    <li><strong>${fmt(retailerCount)}</strong> ${retailerCount === 1 ? tr('retailer compared') : tr('retailers compared')}</li>
    <li><strong>${fmt(site.categories.length)}</strong> <span>main categories</span></li>
    <li>Independent comparison</li>
  </ul>
</section>

<section class="wrap section" aria-labelledby="cats-h">
  <h2 id="cats-h">Browse by category</h2>
  <ul class="cat-grid">
    ${site.categories.map(c => {
      const img = categoryImage(site, c.slug);
      return html`<li>
      <a class="cat-tile" href="${categoryPath(c.slug)}">
        ${img ? html`<img src="${img}" alt="" width="720" height="480" loading="lazy" decoding="async">` : icon(c.icon, 'cat-icon')}
        <span class="cat-text">
          <span class="cat-name">${c.name}</span>
          <span class="cat-count">${data.categoryCounts[c.slug] ? tr('{0} products', fmt(data.categoryCounts[c.slug])) : tr('Coming soon')}</span>
        </span>
        ${icon('chevron', 'cat-chevron')}
      </a>
    </li>`;
    })}
  </ul>
</section>

${deals.length ? html`<section class="wrap section" aria-labelledby="deals-h">
  <div class="section-head"><h2 id="deals-h">Below RRP</h2><a href="/deals/" class="more-link">See all below RRP</a></div>
  ${productGrid(site, deals)}
</section>` : ''}

${newest.length ? html`<section class="wrap section" aria-labelledby="new-h">
  <h2 id="new-h">Just added</h2>
  ${productGrid(site, newest)}
</section>` : ''}

<section class="wrap section how" aria-labelledby="how-h">
  <h2 id="how-h">${tr('How {0} works', site.name)}</h2>
  <ol class="steps">
    <li><h3>Find the product</h3><p>Search or browse by category. Every listing shows the current price and the retailer.</p></li>
    <li><h3>Compare prices</h3><p>Filter by brand, price and stock. When a retailer lists an RRP, we show it next to the price.</p></li>
    <li><h3>Buy from the retailer</h3><p>The button takes you to the retailer's own website. You pay them directly, at their price.</p></li>
  </ol>
</section>

${site.turnstileSiteKey ? html`<section class="wrap section" aria-labelledby="news-h">
  <div class="newsletter">
    <h2 id="news-h">Get our weekly email</h2>
    <p>${tr('Product picks and retailer codes from {0} and our other sites, about once a week. Free, and you can unsubscribe any time.', site.name)}</p>
    <form data-newsletter>
      <label for="news-email">${tr('Email address')}</label>
      <input id="news-email" name="email" type="email" autocomplete="email" required maxlength="254">
      <label class="check"><input type="checkbox" name="consent" required> ${tr('I agree to receive the weekly email.')} <a href="/privacy/">${tr('Privacy policy')}</a></label>
      <div class="cf-turnstile" data-sitekey="${site.turnstileSiteKey}"></div>
      <button class="btn btn-quiet" type="submit">${tr('Sign up')}</button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>` : ''}

${data.retailers.length ? html`<section class="wrap section" aria-labelledby="ret-h">
  <h2 id="ret-h">Retailers we compare</h2>
  <ul class="retailer-list">${data.retailers.map(r => html`<li><span translate="no">${r.name}</span><span class="count">${fmt(r.n)}</span></li>`)}</ul>
</section>` : ''}
`;
  return page(site, {
    title: site.homeTitle,
    description: site.homeDescription,
    path: '/',
    body,
    bodyClass: 'home',
    schema: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: absolute(site, '/') },
      { '@context': 'https://schema.org', '@type': 'Organization', name: site.name, url: absolute(site, '/'), logo: absolute(site, '/assets/logo.svg') }
    ]
  });
}
