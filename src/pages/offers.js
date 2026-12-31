// Discount codes pages and the offer bar (lessons L32). Data: site.promos (promos/promos.js).
import { html, raw } from '../lib/html.js';
import { page, tr, keepName, breadcrumbs, breadcrumbSchema, deliveryLine } from './layout.js';
import { activePromos, barPromo, promoRetailers } from '../lib/promos.js';
import { seasonBanner } from './season.js';

export const OFFERS_PATH = '/discount-codes/';

function money(amount, currency = 'GBP') {
  const n = Number(amount);
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
}

function ukDate(day) {
  const d = new Date(`${day}T12:00:00Z`);
  return { date: day, text: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d) };
}

// What a code or coupon takes off: money (off, in the retailer's currency) or, for a code, a percentage (pct, lessons
// L186: Angel Barocco EARLYBF10 10% with no minimum, Einhell 15% from £50). Only the retailer's own figure, never "up to".
function amount(p) {
  const pct = Number(p.pct);
  return p.kind === 'code' && pct > 0 ? `${pct}%` : money(p.off, p.currency);
}
const hasMinimum = p => Number(p.minSpend) > 0;

// Product lines that are words, not a retailer's names, have their own text in the dictionaries (lessons L290: iQueens GR
// "10% off selected products" reads "10% έκπτωση σε επιλεγμένα προϊόντα" in the Greek view). Other lines stay as written.
// L406 (31 Dec 2026): "when you buy 2 items" (ESR DE HPNY20, read in German, Dutch and Spanish) has its own text too.
const ON_WORDS = new Set(['selected products', 'when you buy 2 items']);

function offerText(p) {
  if (p.kind === 'code' || p.kind === 'coupon') {
    // A code that waives the retailer's delivery charge from a spend (lessons L330: NORMA24 DE AFM_VSK_Dez26, from €75),
    // in the neutral words of L103 (never the words of a shop that ships); with no minimum spend, the same words without
    // one (lessons L346: Parabita GR FREE, Greek view of WGW only).
    if (p.freeDelivery) {
      return hasMinimum(p) ? tr('No delivery charge from the retailer when you spend {0}', money(p.minSpend, p.currency)) : tr('No delivery charge from the retailer');
    }
    if (p.on && ON_WORDS.has(p.on)) return tr(`{0} off ${p.on}`, amount(p));
    // A code for one product line (lessons L196): "15% off iK1S", with the line's name kept as the retailer wrote it.
    if (p.on) return tr('{0} off {1}', amount(p), keepName(p.on));
    return hasMinimum(p) ? tr('{0} off when you spend {1}', amount(p), money(p.minSpend, p.currency)) : tr('{0} off your order', amount(p));
  }
  // A retailer's campaign without a code (kind 'sale'): only "Campaign by <retailer>", never "sale", "up to n% off" or a
  // saving we cannot check (lessons L107; "<retailer> sale" until 10 Dec 2026, words of the L107 list, chat 2).
  return tr('Campaign by {0}', keepName(p.retailer));
}

// The terms of a code or coupon are the retailer's own (its figure, its minimum, its product line), shown as such in the
// normal text of the card: "Terms set by <retailer>: 10% off when you spend £30". Never a big "10% off" headline (until
// 10 Dec 2026 the line was the card's headline, words of the L107 list, chat 2); a campaign has no terms line.
function offerLine(p) {
  if (p.kind === 'code' || p.kind === 'coupon') {
    return html`<p class="promo-offer"><span class="promo-terms-label">${tr('Terms set by {0}:', keepName(p.retailer))}</span> ${offerText(p)}</p>`;
  }
  return html`<p class="promo-offer">${offerText(p)}</p>`;
}

// The button says "View at <retailer>", as on every product (owner's rule, stricter than L103: never the word "shop"
// in our texts, lessons L114). In the all view (a country that is not open, lessons L151) the card says where the
// retailer delivers, as the product cards do. A code without a campaign name (a Black Friday code still valid in December,
// 8 Dec 2026) shows no campaign line rather than a stale one (lessons L107).
function promoCard(p, site) {
  const view = site && site.promoView;
  return html`<li class="promo-card${p.kind === 'code' ? ' promo-code-card' : ''}">
  ${p.campaign ? html`<p class="promo-campaign">${tr(p.campaign)}</p>` : ''}
  ${p.kind === 'code' ? html`<p class="promo-code"><span class="promo-code-label">${tr('Code')}</span> <strong translate="no">${p.code}</strong></p>` : ''}
  ${offerLine(p)}
  ${view && view.everyRetailer ? deliveryLine(site, p.retailer, { cls: 'notice-ship', max: 0 }) : ''}
  ${p.noEnd ? '' : html`<p class="promo-valid">${tr('Valid until {0}', ukDate(p.end))}</p>`}
  <p class="promo-actions">
    ${p.kind === 'code' ? html`<button type="button" class="btn btn-outline btn-copy" data-copy="${p.code}" hidden>${tr('Copy code')}</button>` : ''}
    <a class="btn btn-deal" href="/go/${p.id}" rel="sponsored nofollow noopener" target="_blank">${tr('View at {0}', keepName(p.retailer))}</a>
  </p>
</li>`;
}

function retailerBlock(promos, headingTag, site) {
  const codes = promos.filter(p => p.kind === 'code');
  const sales = promos.filter(p => p.kind !== 'code');
  const h = headingTag;
  return html`
  ${codes.length ? html`${raw(`<${h}>`)}${tr('Discount codes')}${raw(`</${h}>`)}<ul class="promo-list">${codes.map(p => promoCard(p, site))}</ul>` : ''}
  ${sales.length ? html`${raw(`<${h}>`)}${tr('Retailer campaigns')}${raw(`</${h}>`)}<ul class="promo-list">${sales.map(p => promoCard(p, site))}</ul>` : ''}`;
}

function howTo(retailer) {
  return html`<p class="promo-note">${tr('Copy the code, open {0} with the button and enter the code at checkout. {0} sets the final terms, so check the discount before you pay.', keepName(retailer))}</p>`;
}

export function offersIndexPage(site, now = Date.now()) {
  const promos = activePromos(site, now);
  const retailers = promoRetailers(site, now);
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Discount codes', path: OFFERS_PATH }];
  const body = html`
<div class="wrap">
  ${breadcrumbs(crumbs)}
  <header class="page-head">
    <h1>${tr('Discount codes and offers')}</h1>
    <p class="lede">${tr('Codes and campaigns that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.')}</p>
  </header>
  ${seasonBanner(site, 'offers-list', now, promos.length)}
  <div id="offers-list"></div>
  ${retailers.length ? retailers.map(r => html`<section class="section" aria-labelledby="r-${r.slug}">
    <h2 id="r-${r.slug}" translate="no"><a href="${OFFERS_PATH}${r.slug}/">${r.name}</a></h2>
    ${retailerBlock(promos.filter(p => p.slug === r.slug), 'h3', site)}
    ${howTo(r.name)}
  </section>`) : html`<div class="empty"><h2>${tr('No codes right now')}</h2><p>${tr('Check back soon. In the meantime, compare prices in the categories.')}</p></div>`}
</div>`;
  return page(site, {
    title: `Discount codes and offers | ${site.name}`,
    // Who publishes the codes, and that this site only lists them (Google Ads review, lessons L103): never "our
    // retailers" or "Shop through <site>".
    description: `Current discount codes and campaigns from ${retailers.map(r => r.name).join(', ') || `retailers listed on ${site.name}`}, with end dates. Codes published by the retailers, compared on ${site.name}.`,
    path: OFFERS_PATH,
    robots: promos.length ? 'index,follow' : 'noindex,follow',
    body,
    schema: [breadcrumbSchema(site, crumbs)]
  });
}

// null when the retailer has no offers on this site at all (404).
export function retailerOffersPage(site, slug, now = Date.now()) {
  const known = (site.promos || []).find(p => p.slug === slug);
  if (!known) return null;
  const retailer = known.retailer;
  const promos = activePromos(site, now).filter(p => p.slug === slug);
  const path = `${OFFERS_PATH}${slug}/`;
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Discount codes', path: OFFERS_PATH }, { name: retailer, path, keep: true }];
  const body = html`
<div class="wrap">
  ${breadcrumbs(crumbs)}
  <header class="page-head">
    <h1>${tr('{0} discount codes', keepName(retailer))}</h1>
    <p class="lede">${tr('Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.', keepName(retailer))}</p>
  </header>
  ${promos.length ? html`${retailerBlock(promos, 'h2', site)}${howTo(retailer)}`
    : html`<div class="empty"><h2>${tr('No codes right now')}</h2><p>${tr('Check back soon. In the meantime, compare prices in the categories.')}</p></div>`}
</div>`;
  const codes = promos.filter(p => p.kind === 'code');
  return page(site, {
    title: `${retailer} discount codes${codes.length ? ` (${codes.length} active)` : ''} | ${site.name}`,
    description: codes.length
      // The codes and their end dates; their terms are on the page, never "n% off" in the search result (L107 list, chat 2).
      ? `${codes.length} ${retailer} discount codes from ${retailer}'s affiliate programme${codes.slice(0, 3).some(c => !c.noEnd) ? ', with end dates' : ''}: ${codes.slice(0, 3).map(c => (c.noEnd ? c.code : `${c.code} (until ${ukDate(c.end).text})`)).join(', ')}. ${retailer} sets the terms of each code.`
      : `${retailer} discount codes and campaigns, when ${retailer} has them.`,
    path,
    robots: promos.length ? 'index,follow' : 'noindex,follow',
    body,
    schema: [breadcrumbSchema(site, crumbs)]
  });
}

// One short line at the top of every page. A code's or coupon's terms only as the retailer's, after "Terms set by
// <retailer>:", as in the code cards; never "<retailer>: 10% off with code X" (until 11 Dec 2026, words of the L107 list).
export function promoBarHtml(site, now = Date.now()) {
  const p = barPromo(site, now);
  if (!p) return '';
  const terms = p.kind === 'code' || p.kind === 'coupon';
  return html`<div class="promo-bar"><p class="wrap promo-row"><span aria-hidden="true">${p.bar}</span>
  ${terms ? html`${tr('Terms set by {0}:', keepName(p.retailer))} ${offerText(p)}` : tr('Campaign by {0}', keepName(p.retailer))}
  ${p.kind === 'code' ? html`<span class="promo-bar-code">· ${tr('Code')} <strong translate="no">${p.code}</strong></span>` : ''}
  <a href="${OFFERS_PATH}${p.slug}/">${tr('All codes')}<span aria-hidden="true"> &rarr;</span></a></p></div>`;
}
