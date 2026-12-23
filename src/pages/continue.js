// The "You are going to <retailer>" page (lessons L291): what a click on /out/<id> or /go/<id> gets when it did not come
// from a page of the Gear World network (src/lib/click-gate.js). The same "View at <retailer>" button as on every
// product; only a press on it goes to the retailer and is recorded. noindex, never kept by a cache.
import { html } from '../lib/html.js';
import { page, tr, keepName, viewAt } from './layout.js';
import { cleanUtm } from '../lib/ads.js';

// The address of the button: the same /out/<id> or /go/<id>, with only the campaign of the visit kept (utm_source,
// utm_campaign, cleaned as for Awin, lessons L93), never anything else from the address that was opened.
export function continueHref(url) {
  const keep = new URLSearchParams();
  for (const k of ['utm_source', 'utm_campaign']) {
    const v = cleanUtm(url.searchParams.get(k));
    if (v) keep.set(k, v);
  }
  const q = keep.toString();
  return url.pathname + (q ? `?${q}` : '');
}

// Lessons L358 (owner and chat 1, 23 Dec 2026: "the buttons do not lead to the stores, everything goes nowhere or back to
// our website"). A button of the box of offers from other stores (/out/y/, L235) that may not go on (an old or changed
// link, a store no longer on the list, the clicks of the day used up, the same offer twice, another country) sent the
// person straight back to the category page with no word, which looked like a broken button. Now a person gets this
// small page, noindex and never kept by a cache, with one button back to the page they came from. A bot still gets the
// silent redirect. Nothing is recorded and nobody is sent to Yadore or Kelkoo from here.
// reason: the reason of yadoreClick or visitorGate ('again', 'visitor', 'cap', 'busy', 'database', any other).
export const OFFER_GONE_TITLE = 'This offer is no longer available';
export function offerGoneText(reason) {
  if (reason === 'again') return 'You have already opened this offer today.';
  if (reason === 'visitor' || reason === 'cap' || reason === 'busy' || reason === 'database') return 'Offers from other stores open a few times a day. Try again later.';
  return 'Offers from other stores change often. The page has the current ones.';
}
// back: the path of the page to go back to (this site's own, never an /out/ address).
export function offerGonePage(site, { back, reason, path }) {
  const href = typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') && !back.startsWith('/out/') ? back : '/';
  const body = html`
<div class="wrap narrow">
  <article class="prose continue-page offer-gone">
    <h1>${tr(OFFER_GONE_TITLE)}</h1>
    <p>${tr(offerGoneText(reason))}</p>
    <p><a class="btn btn-deal" href="${href}">${tr('Back to the page')}</a></p>
  </article>
</div>`;
  return page(site, {
    title: `${OFFER_GONE_TITLE} | ${site.name}`,
    description: `${site.name}: ${OFFER_GONE_TITLE}.`,
    path: String(path || '/'),
    canonical: null,
    robots: 'noindex,nofollow',
    body
  });
}

// what: { retailer, name, checked (YYYY-MM-DD or ''), go (the same /out/ or /go/ address), back: { href, key } }
export function continuePage(site, what) {
  const retailer = String(what.retailer || '');
  const checked = /^\d{4}-\d{2}-\d{2}/.test(String(what.checked || '')) ? String(what.checked).slice(0, 10) : '';
  const body = html`
<div class="wrap narrow">
  <article class="prose continue-page">
    <h1>${tr('You are going to {0}', keepName(retailer))}</h1>
    ${what.name ? html`<p class="continue-name">${what.name}</p>` : ''}
    ${checked ? html`<p class="continue-checked">${tr('Price checked')}: <time datetime="${checked}">${checked}</time></p>` : ''}
    <p><a class="btn btn-deal" href="${what.go}" rel="sponsored nofollow noopener">${viewAt(retailer)}</a></p>
    <p class="shelf-note">${tr('You buy on the {0} website, at their price.', keepName(retailer))} <a href="/how-we-make-money/">${tr('How we make money')}</a></p>
    <p><a href="${what.back.href}">${tr(what.back.key)}</a></p>
  </article>
</div>`;
  return page(site, {
    title: `${retailer} | ${site.name}`,
    description: `${site.name}: the link to ${retailer}.`,
    path: what.go,
    canonical: null,
    robots: 'noindex,nofollow',
    body
  });
}
