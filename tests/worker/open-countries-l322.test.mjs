// Lessons L322 (15 Dec 2026): the open-country rule of 80,000 products / 4 retailers / 30%, the four countries that are
// always open, the delivery countries checked on each shop's own page, and the Hub's search of a country with no
// retailer on a site ("a customer check before every live": never a product that does not deliver to the visitor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPEN_COUNTRIES, OPEN_EXCEPTIONS, OPEN_RULE, openCheck } from '../../src/lib/open-countries.js';
import { CHECKED_DELIVERY } from '../../src/lib/checked-delivery.js';
import { deliveryCountries } from '../../src/lib/delivery.js';
import { apiNoProductsFor, countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';

const snapshot = JSON.parse(readFileSync(new URL('./fixtures/open-countries-2026-12-15.json', import.meta.url), 'utf8')).countries;
const CODES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];

test('L322: the rule is 80,000 products, 4 retailers, no retailer over 30%', () => {
  assert.deepEqual(OPEN_RULE, { products: 80000, retailers: 4, share: 0.3 });
  assert.equal(openCheck({ products: 80000, retailers: 4, top: 24000 }).meets, true);
  assert.equal(openCheck({ products: 79999, retailers: 40, top: 1 }).meets, false);
  assert.equal(openCheck({ products: 200000, retailers: 3, top: 1 }).meets, false);
  assert.equal(openCheck({ products: 200000, retailers: 40, top: 60001 }).meets, false);
});

test('L322: a country that meets the rule on the day of the update is open (else the test fails)', () => {
  for (const [cc, c] of Object.entries(snapshot)) {
    if (cc === 'US') continue; // the US keeps its own view (L141)
    if (openCheck(c).meets) assert.ok(OPEN_COUNTRIES.includes(cc), `${cc} meets the rule (${c.products} products, ${c.retailers} retailers) but is not open`);
  }
});

test('L322: an open country meets the rule, or is one of the four that are always open', () => {
  assert.deepEqual([...OPEN_EXCEPTIONS].sort(), ['CY', 'GB', 'IE', 'PL']);
  for (const cc of OPEN_EXCEPTIONS) assert.ok(OPEN_COUNTRIES.includes(cc), cc);
  for (const cc of OPEN_COUNTRIES) {
    if (OPEN_EXCEPTIONS.includes(cc)) continue;
    assert.ok(snapshot[cc], `no numbers for ${cc}`);
    assert.ok(openCheck(snapshot[cc]).meets, `${cc} is open but does not meet the rule`);
  }
  assert.deepEqual([...OPEN_COUNTRIES].sort(), ['AT', 'BE', 'CY', 'DE', 'ES', 'GB', 'GR', 'IE', 'NL', 'PL']);
});

test('L322: the checked countries add only the countries that opened, never the UK, Ireland or WORLD', () => {
  const allowed = ['NL', 'BE', 'DE', 'AT', 'ES'];
  assert.ok(Object.keys(CHECKED_DELIVERY).length >= 50);
  for (const [name, list] of Object.entries(CHECKED_DELIVERY)) {
    assert.ok(list.length > 0, name);
    for (const cc of list) assert.ok(allowed.includes(cc), `${name}: ${cc}`);
  }
  assert.ok(!Object.prototype.hasOwnProperty.call(CHECKED_DELIVERY, 'Coolblue NL'), 'Coolblue NL does not deliver to Belgium');
  assert.ok(!Object.prototype.hasOwnProperty.call(CHECKED_DELIVERY, 'Westwing DE'), 'Westwing DE does not deliver to Austria');
});

test('L322: a shop with a line of its own gets its checked countries; the site default does not', () => {
  const site = { deliversTo: { default: ['GB'], retailers: { 'Spartoo NL': ['NL'], 'Avocadostore DE': ['DE'] } } };
  assert.deepEqual(deliveryCountries(site, 'Spartoo NL'), ['NL', 'BE']);
  assert.deepEqual(deliveryCountries(site, 'Avocadostore DE'), ['DE', 'AT']);
  const unnamed = { deliversTo: { default: ['GB'], retailers: {} } };
  assert.deepEqual(deliveryCountries(unnamed, 'Spartoo NL'), ['GB']);
});

test('L322: the Hub search of an open country (or the US) with no retailer on a site gets no products', () => {
  const site = { code: 'demo', deliversTo: { default: ['GB'], retailers: { 'Shop NL': ['NL'], 'Shop US': ['US'] } } };
  assert.equal(apiNoProductsFor(site, 'IE'), true);
  assert.equal(apiNoProductsFor(site, 'AT'), true);
  assert.equal(apiNoProductsFor(site, 'NL'), false);
  assert.equal(apiNoProductsFor(site, 'BE'), true);
  assert.equal(apiNoProductsFor(site, 'GB'), false);
  assert.equal(apiNoProductsFor(site, 'US'), false);
  assert.equal(apiNoProductsFor(site, 'FR'), false); // not open: the all view with each card's delivery line (L151)
  assert.equal(apiNoProductsFor(site, ''), false);
  const noUs = { code: 'demo2', deliversTo: { default: ['GB'], retailers: {} } };
  assert.equal(apiNoProductsFor(noUs, 'US'), true);
});

test('L322: every site stays within its page-group limit with the six new countries', async () => {
  for (const code of CODES) {
    const site = (await import(`../../sites/${code}/site.config.js`)).default;
    const n = countryGroups(site).list.length;
    assert.ok(n <= viewGroupLimit(code), `${code}: ${n} page groups, limit ${viewGroupLimit(code)}`);
  }
  assert.equal(viewGroupLimit('hgw'), 14);
  assert.equal(viewGroupLimit('tgw'), 13);
});
