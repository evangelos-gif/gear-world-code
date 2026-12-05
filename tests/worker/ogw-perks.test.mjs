// A store's own announced perk on Mega Stores (owner, 5 Dec 2026: «ναι να μπει», lessons L281): Tsakiris Mallas GR,
// «Δωρεάν μεταφορικά σε όλες τις παραγγελίες» (Linkwise «New offers», 3 Dec 2026, until 31/12/2026 22:00 Athens). Only
// a known kind with its fixed wording, only in the countries it names, only until it ends; the store's line (promo-offer),
// "Valid until", and the note on each store's own terms. Never on the UK page, in Cyprus or after the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import liveSite from '../../sites/ogw/site.config.js';
import { createGuidesWorker, storePerks, PERK_TEXT, deliversHere } from '../../src/marketplace-guides.js';

const site = { ...liveSite, hiddenNetworks: [] };
const LIVE = 'https://megastoresgearworld.com';
const ON = { AMAZON_LINKS: 'on', LINKWISE_CODE: 'CD12345' };
const SLUG = 'tsakiris-mallas-gr';
const tsakiris = site.stores.find(s => s.slug === SLUG);
const worker = at => createGuidesWorker(site, { fetch: async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } }), cache: null, now: () => Date.parse(at) });
async function get(path, country, at = '2026-12-05T13:00:00Z') {
  const req = new Request(LIVE + path);
  Object.defineProperty(req, 'cf', { value: { country } });
  const r = await worker(at).fetch(req, ON);
  return { status: r.status, text: await r.text() };
}
const GREEK = 'Δωρεάν μεταφορικά σε όλες τις παραγγελίες στην Ελλάδα';

test('L281: config: every perk is a known kind, for countries the store delivers to, with a real end', () => {
  const withPerks = site.stores.filter(s => Array.isArray(s.perks) && s.perks.length);
  assert.deepEqual(withPerks.map(s => s.slug), [SLUG], 'only Tsakiris Mallas GR today');
  for (const s of withPerks) {
    for (const p of s.perks) {
      assert.ok(Object.prototype.hasOwnProperty.call(PERK_TEXT, p.kind), `${s.slug}: a known kind (${p.kind})`);
      assert.ok(p.countries.length && p.countries.every(c => s.deliversTo.includes(c)), `${s.slug}: countries inside deliversTo`);
      assert.ok(Date.parse(p.from) < Date.parse(p.until), `${s.slug}: from before until`);
      assert.equal(p.day, p.until.slice(0, 10), `${s.slug}: the day shown is the last day`);
      assert.ok(!/\d\s?%|£|€|\bsale\b|\bsave\b|\bofficial\b/i.test(PERK_TEXT[p.kind]), 'no percentage, amount or L107 word');
    }
  }
  assert.deepEqual(tsakiris.perks, [{ kind: 'free-delivery-gr', countries: ['GR'], from: '2026-12-03T00:00:00Z', until: '2026-12-31T20:00:00Z', day: '2026-12-31' }]);
});

test('L281: storePerks: Greece only, from the 3rd, until 31 Dec 20:00 UTC (22:00 in Athens)', () => {
  const at = iso => Date.parse(iso);
  assert.equal(storePerks(tsakiris, at('2026-12-05T13:00:00Z'), 'GR').length, 1);
  assert.equal(storePerks(tsakiris, at('2026-12-31T19:59:59Z'), 'GR').length, 1, 'still on 31 Dec before 22:00 Athens');
  assert.equal(storePerks(tsakiris, at('2026-12-31T20:00:00Z'), 'GR').length, 0, 'gone at 22:00 Athens');
  assert.equal(storePerks(tsakiris, at('2026-12-02T23:59:59Z'), 'GR').length, 0, 'not before the 3rd');
  assert.ok(deliversHere(tsakiris, 'CY'));
  assert.equal(storePerks(tsakiris, at('2026-12-05T13:00:00Z'), 'CY').length, 0, 'Cyprus: the store is listed, the perk is for Greece');
  assert.equal(storePerks(tsakiris, at('2026-12-05T13:00:00Z'), 'GB').length, 0);
  for (const s of site.stores.filter(x => x.slug !== SLUG)) assert.equal(storePerks(s, at('2026-12-05T13:00:00Z'), 'GR').length, 0, `${s.slug}: no perk`);
  assert.equal(storePerks({ ...tsakiris, perks: [{ ...tsakiris.perks[0], kind: 'anything' }] }, at('2026-12-05T13:00:00Z'), 'GR').length, 0, 'an unknown kind never shows');
});

test('L281: the /gr/ store page and card show the perk in Greek; the UK, Cyprus and after the end do not', async () => {
  const page = await get(`/gr/stores/${SLUG}/`, 'GR');
  assert.equal(page.status, 200);
  assert.match(page.text, new RegExp(`<section class="wrap section store-perks">\\s*<ul class="promo-list"><li class="promo-card perk-card" data-end="2026-12-31T20:00:00Z">\\s*<p class="promo-offer">${GREEK}</p>\\s*<p class="promo-valid">Ισχύει έως 31 Δεκ 2026</p>`));
  assert.match(page.text, /store-perks[\s\S]*?<p class="promo-note">Κάθε κατάστημα ορίζει τους δικούς του όρους/);
  assert.ok(!/href="[^"]*\/(out|go)\//.test(page.text), 'no /out/ or /go/');
  const home = await get('/gr/', 'GR');
  const card = (home.text.match(new RegExp(`<li class="store-card">(?:(?!</li>\\s*<li class="store-card">)[\\s\\S])*?/gr/stores/${SLUG}/[\\s\\S]*?</li>\\s*(?=<li class="store-card">|</ul>)`)) || [''])[0];
  assert.ok(card, 'the card of the store on /gr/');
  assert.match(card, new RegExp(`<div class="store-perk" data-end="2026-12-31T20:00:00Z"><p class="promo-offer">${GREEK}</p>\\s*<p class="promo-valid">Ισχύει έως 31 Δεκ 2026</p></div>`));
  assert.equal((home.text.match(/class="store-perk"/g) || []).length, 1, 'one store with a perk');
  // The UK view of the main site: the Greek stores are not listed (L210), so no perk.
  assert.ok(!/store-perk|perk-card/.test((await get('/', 'GB')).text), 'UK home');
  // Cyprus on the main site: the store is listed for Cyprus, the perk is for Greece only.
  assert.ok(!/store-perk|perk-card|Free delivery/.test((await get(`/stores/${SLUG}/`, 'CY')).text), 'Cyprus store page');
  assert.ok(!/store-perk|perk-card|Free delivery/.test((await get('/', 'CY')).text), 'Cyprus home');
  // A Greek visitor on the main site: the same box, in Greek (the site opens in the visitor's language); in English with ?lang=en.
  assert.ok((await get(`/stores/${SLUG}/`, 'GR')).text.includes(`<p class="promo-offer">${GREEK}</p>`), 'main site from Greece');
  assert.match((await get(`/stores/${SLUG}/?lang=en`, 'GR')).text, /<p class="promo-offer">Free delivery on all orders in Greece<\/p>\s*<p class="promo-valid">Valid until 31 Dec 2026<\/p>/);
  // After the end: gone from the page and the card.
  const after = '2026-12-31T20:00:00Z';
  assert.ok(!/store-perks|perk-card/.test((await get(`/gr/stores/${SLUG}/`, 'GR', after)).text), 'page after the end');
  assert.ok(!/store-perk/.test((await get('/gr/', 'GR', after)).text), 'card after the end');
});

test('L281: the CSS of the box (dashed gold, no red or green)', () => {
  const css = readFileSync(new URL('../../sites/ogw/public/assets/ogw.css', import.meta.url), 'utf8');
  assert.match(css, /\.store-perk \{ display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; background: #0c1628; border: 1px dashed var\(--gold\); border-radius: 8px; \}/);
  assert.match(css, /\.store-card \.store-perk \.promo-offer \{ color: #fff; font-weight: 600; \}/);
});
