// Lessons L306 (Ελεγκτής, 12 Dec 2026): under a product that ships to Greece, a visitor from Greece saw only UK retailers
// in pounds (HGW 264888 clock: Homespace Direct £19; KGW 74038: Joybuy, Plusshop UK). The suggestions under a product
// (similar products, other retailers' offers) now come only from retailers that deliver to the visitor's country when
// the view shows every retailer; the UK, Google and every other view are unchanged, and the page copy is kept per view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewFor, homeView, suggestionView, hiddenReason, cacheKeyUrl } from '../../src/lib/visibility.js';
import hgw from '../../sites/hgw/site.config.js';
import kgw from '../../sites/kgw/site.config.js';
import { deliveryCountries } from '../../src/lib/delivery.js';

const covers = (site, retailer, cc) => {
  const list = deliveryCountries(site, retailer);
  return list.includes(cc) || list.includes('WORLD') || (list.includes('EU') && ['GR', 'CY', 'FR', 'DE', 'IE', 'NL', 'BE'].includes(cc));
};

test('L306: a visitor of the all view gets suggestions only from retailers that deliver to their country', () => {
  // Greece was the case of L306; since 14 Dec 2026 it is open (L320) and its whole view has only what delivers there
  // (next test). France is in the all view (Ireland was, until it opened on 15 Dec 2026, L322): the same rule.
  for (const site of [hgw, kgw]) {
    const view = viewFor(site, 'FR');
    assert.equal(view.everyRetailer, true, `${site.code}: the all view (every retailer, with badges)`);
    const s = suggestionView(site, view);
    assert.notEqual(s, view);
    assert.equal(s.everyRetailer, false);
    assert.match(s.group, /-s-fr$/);
    const row = r => ({ retailer: r, last_seen_at: '2099-01-01' });
    // A UK-only retailer (not in the site's list, so the default: the UK) is left out; one that ships to France stays.
    assert.equal(hiddenReason(s, row('Homespace Direct')), 'country');
    const irish = Object.keys(site.deliversTo.retailers || {}).find(r => covers(site, r, 'FR') && !hiddenReason(view, row(r)));
    assert.ok(irish, `${site.code} has a retailer that ships to France`);
    assert.equal(hiddenReason(s, row(irish)), '', irish);
    // Nothing the visitor's own view hides comes back.
    for (const r of view.hidden || []) assert.notEqual(hiddenReason(s, row(r)), '', r);
  }
});

test('L306, L320: Greece is open: the page and its suggestions show only what delivers to Greece', () => {
  for (const site of [hgw, kgw]) {
    const view = viewFor(site, 'GR');
    assert.equal(view.everyRetailer, false, `${site.code}: a view of its own`);
    assert.equal(suggestionView(site, view), view, `${site.code}: the suggestions are the view itself`);
    const row = r => ({ retailer: r, last_seen_at: '2099-01-01' });
    assert.equal(hiddenReason(view, row('Homespace Direct')), 'country', 'a UK-only retailer: never');
    assert.ok(view.only.length > 0 && view.only.every(r => covers(site, r, 'GR') || (site.deliversTo.languages || {})[r] === 'el'), `${site.code}: ${view.only.join(', ')}`);
  }
});

test('L306: the UK, Google, an unknown country and a country with a view of its own keep their view', () => {
  const uk = viewFor(hgw, 'GB');
  assert.equal(suggestionView(hgw, uk), uk);
  const home = homeView(hgw);
  assert.equal(suggestionView(hgw, home), home);
  const none = viewFor(hgw, '');
  assert.equal(suggestionView(hgw, none), none);
  assert.equal(suggestionView(hgw, null), null);
});

test('L306: one page copy per country only where the suggestions differ', () => {
  const gr = suggestionView(hgw, viewFor(hgw, 'GR'));
  const uk = suggestionView(hgw, viewFor(hgw, 'GB'));
  const url = 'https://homegearworld.com/product/x-264888/';
  assert.notEqual(cacheKeyUrl(url, gr), cacheKeyUrl(url, uk));
  assert.equal(new URL(cacheKeyUrl(url, gr)).searchParams.get('gw-view'), gr.group);
});

test('L306: the product page asks for similar products and offers with the suggestion view, and keeps its copy by it', () => {
  const src = readFileSync('src/engine.js', 'utf8');
  assert.match(src, /const suggest = suggestionView\(site, view\);/);
  assert.match(src, /db\.similarProducts\(env\.DB, product, 8, \{ view: suggest \}\), db\.offersFor\(env\.DB, product, 12, \{ view: suggest \}\)/);
  assert.match(src, /\}, suggest, ydAny \? `yd-\$\{ydAny\}` : ''\);/);
  // The product itself is still judged by the visitor's view (the notice, no price or button, L107).
  assert.match(src, /const reason = hiddenReason\(view, product\);/);
});
