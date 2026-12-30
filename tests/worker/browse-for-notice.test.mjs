// L400 (owner, 30 Dec 2026, «na ginei na min ehoume provlima apo pouthena»): a product a visitor may not see (a feed in
// Greek seen from England, a retailer that does not deliver to the visitor's country) was a dead end from every entry
// point: a post, a Facebook group, Google, the app. Its notice now ends in a link for each open country where it is shown
// or delivered: the same page with ?for=<cc> (L160), which shows the price and the retailer's button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { browseForLinks, BROWSE_FOR_TEXT } from '../../src/pages/layout.js';
import { toString } from '../../src/lib/html.js';

const PATH = '/product/prezioza-209-0003130-1000ml-inox-bialetti-316099/';
const out = (path, list) => toString(browseForLinks(path, list));

test('L400: one link per open country, at most 3, with ?for=<cc> on the same page', () => {
  const h = out(PATH, ['GR', 'CY']);
  assert.ok(h.includes(`href="${PATH}?for=gr"`));
  assert.ok(h.includes(`href="${PATH}?for=cy"`));
  assert.ok(h.includes('rel="nofollow"'));
  assert.ok(h.includes(`data-i18n="${BROWSE_FOR_TEXT}"`));
  assert.ok(h.includes('data-i18n-0-country="GR"'));
  assert.equal((out(PATH, ['GR', 'CY', 'IE', 'DE', 'AT']).match(/\?for=/g) || []).length, 3);
});

test('L400: no link for a closed country, EU or WORLD, a bad path, or an empty list', () => {
  assert.equal(out(PATH, ['FR', 'IT', 'EU', 'WORLD']), '');
  assert.equal(out(PATH, []), '');
  assert.equal(out(`${PATH}?x=1`, ['GR']), '');
  assert.equal(out('https://evil.example/', ['GR']), '');
  assert.equal((out(PATH, ['gr', 'GR']).match(/\?for=gr/g) || []).length, 1);
});

test('L400: the hidden product page shows the links under its notice (language and country), not for a stale price', () => {
  const src = readFileSync('src/pages/product.js', 'utf8');
  assert.ok(src.includes("notice === 'country' ? browseForLinks(path, deliveryCountries(site, product.retailer)) : notice === 'language' ? browseForLinks(path, shownCountries(site, product.retailer)) : ''"));
});

test('L400: every dictionary of the 13 sites has the new text, with its {0}', () => {
  let n = 0;
  for (const site of readdirSync('sites')) {
    let files = [];
    try { files = readdirSync(`sites/${site}/public/assets/i18n`).filter(f => f.endsWith('.json')); } catch { continue; }
    for (const f of files) {
      const d = JSON.parse(readFileSync(`sites/${site}/public/assets/i18n/${f}`, 'utf8'));
      assert.ok(typeof d[BROWSE_FOR_TEXT] === 'string' && d[BROWSE_FOR_TEXT].includes('{0}'), `${site}/${f}`);
      n++;
    }
  }
  assert.equal(n, 143);
  assert.ok(!/\bshop(ping)?\b|\bsale\b|\bofficial\b|\bpartner/i.test(BROWSE_FOR_TEXT), 'L107 words');
  assert.ok(/\| L400 \|/.test(readFileSync('docs/LESSONS.md', 'utf8')));
});
