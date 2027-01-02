// L410 (2 Jan 2027, the Hub release of Saturday): the words of the customer checks of gearworld.gr, Cyprus, the page of the
// winter sales, and the year of the small prints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchCategoryIntent, giftSearchIntents, visitorCountry, grEditionCountry, GR_COUNTRY_BAR_TEXT, CY_COUNTRY_BAR_TEXT, withCountryBar } from '../../sites/gwh/worker.js';
import { GR_WINTER, grPageFor, renderGrPage, grWinterBox, grPagePaths, useGrVideoClock, grPageResponse } from '../../sites/gwh/gr-pages.js';
import { blogEdition } from '../../sites/gwh/blog.js';

const req = (url, cc, ua = 'Mozilla/5.0') => { const r = new Request(url, { headers: { 'User-Agent': ua } }); if (cc) Object.defineProperty(r, 'cf', { value: { country: cc } }); return r; };

test('L410: «δώρο για γυναίκα / άντρα / παιδί» ask the right site; a name keeps its page; other searches do not change', () => {
  for (const [q, id] of [['δώρο για γυναίκα', 'gr-gift-woman'], ['Δώρα για τη μαμά', 'gr-gift-woman'], ['γυναικεία δώρα', 'gr-gift-woman'], ['δώρο για φίλη', 'gr-gift-woman'],
    ['δώρο για άντρα', 'gr-gift-man'], ['δώρο για τον μπαμπά', 'gr-gift-man'], ['ανδρικό δώρο', 'gr-gift-man'], ['δώρο για φίλο', 'gr-gift-man'],
    ['δώρο για παιδί', 'gr-gift-child'], ['δώρα για παιδιά', 'gr-gift-child'], ['παιδικό δώρο', 'gr-gift-child'], ['δώρο για βαφτιστήρι', 'gr-gift-child'],
    ['δώρο για Μανώλη', 'gr-gift-christos'], ['δώρο για Χρήστο', 'gr-gift-christos'], ['δώρο για τη Χριστίνα', 'gr-gift-christos'],
    ['δώρο για Αντώνη', 'gr-gift-antonis'], ['δώρο για την Αντωνία', 'gr-gift-antonis'], ['δώρο για Θανάση', 'gr-gift-thanasis'], ['δώρο για Τάσο', 'gr-gift-tasos'],
    ['δώρο για την Αναστασία', 'gr-gift-tasos'], ['δώρο για Γρηγόρη', 'gr-gift-grigoris'], ['δώρο για Μαργαρίτα', 'gr-gift-grigoris'], ['δώρο για Γιάννη', 'gr-gift-giannis'],
    ['δώρο Πρωτοχρονιάς', 'gr-gift-vasilis']]) {
    const hit = matchCategoryIntent(q);
    assert.equal(hit && hit.id, id, q);
  }
  for (const q of ['δώρο χρηστικό', 'δώρο', 'χαρτί δώρου', 'γυναικεία μπουφάν', 'παιδικά παπούτσια', 'gift for a woman']) {
    const hit = matchCategoryIntent(q);
    assert.ok(!hit || !/^gr-gift/.test(hit.id), q);
  }
  // No name belongs to two pages.
  const seen = new Map();
  for (const i of giftSearchIntents()) for (const p of new Set(i.phrases)) { assert.ok(!seen.has(p) || seen.get(p) === i.id, `${p}: ${seen.get(p)} and ${i.id}`); seen.set(p, i.id); }
});

test('L410: a visitor in Cyprus gets what is delivered to Cyprus on gearworld.gr; Greece, everyone else and Google as before', async () => {
  const gr = 'https://gearworld.gr/';
  assert.equal(visitorCountry(req(gr, 'CY')), 'CY');
  for (const cc of ['GR', 'GB', 'DE', undefined]) assert.equal(visitorCountry(req(gr, cc)), 'GR', String(cc));
  assert.equal(grEditionCountry(req(gr, 'CY', 'Mozilla/5.0 (compatible; Googlebot/2.1)')), 'GR');
  assert.equal(visitorCountry(req('https://gearworldhub.com/', 'CY')), 'CY');
  const page = () => new Response('<body><header class="site-header"></header></body>', { headers: { 'Content-Type': 'text/html' } });
  const cy = await (await withCountryBar(req(gr, 'CY'), page())).text();
  assert.ok(cy.includes(CY_COUNTRY_BAR_TEXT) && /στην Κύπρο/.test(cy) && !/στην Ελλάδα/.test(cy));
  assert.ok((await (await withCountryBar(req(gr, 'GR'), page())).text()).includes(GR_COUNTRY_BAR_TEXT));
  assert.ok(/^Σας δείχνουμε/.test(GR_COUNTRY_BAR_TEXT) && /Ελέγξτε/.test(GR_COUNTRY_BAR_TEXT), 'the plural of the page');
});

test('L410: /ekptoseis/ with GR\'s words, in the map until its last day; its box on the home page 11 Jan - 27 Feb (Athens)', async () => {
  const at = iso => useGrVideoClock(() => Date.parse(iso));
  try {
    at('2027-01-05T10:00:00Z');
    const route = grPageFor('/ekptoseis/');
    assert.equal(route.kind, 'winter');
    assert.ok(grPagePaths().includes('/ekptoseis/'));
    const html = await renderGrPage(route, () => { throw new Error('no question to the sites'); });
    assert.ok(html.includes('<title>Χειμερινές εκπτώσεις 2027: σύγκρινε τιμές | Gear World</title>'));
    assert.ok(GR_WINTER.description.length <= 155 && html.includes(GR_WINTER.description));
    assert.equal((html.match(/href="\/\?q=/g) || []).length, 8);
    assert.ok(html.includes(`/?q=${encodeURIComponent('γυναικείο μπουφάν')}`));
    assert.ok(html.includes('href="/dora/antonis/"') && html.includes('href="/dora/thanasis/"'));
    assert.ok(/content="index,follow"/.test(html) && !/grp-lead"><\/p>/.test(html));
    const body = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
    assert.ok(!/\bSALE\b|\d ?%|Ήταν €|χαμηλότερη τιμή|αγόρασε τώρα|καλάθι|\/out\/|\/go\//i.test(body));
    assert.ok(/© 2027|&copy; 2027/.test(html), 'the year of the small print');
    at('2027-02-27T21:00:00Z');
    assert.equal(grPageFor('/ekptoseis/').kind, 'winter', 'the last day');
    at('2027-02-27T22:30:00Z');
    assert.equal(grPageFor('/ekptoseis/').kind, 'redirect');
    assert.ok(!grPagePaths().includes('/ekptoseis/'));
    const res = await grPageResponse(req('https://gearworld.gr/ekptoseis/', 'GR'), {}, null, true, { cache: null });
    assert.deepEqual([res.status, res.headers.get('Location')], [302, 'https://gearworld.gr/']);
  } finally { useGrVideoClock(null); }
  assert.equal(grWinterBox(new Date('2027-01-10T21:59:00Z')), '');
  assert.ok(grWinterBox(new Date('2027-01-10T22:00:00Z')).includes('href="/ekptoseis/"'));
  assert.ok(grWinterBox(new Date('2027-02-27T21:59:00Z')));
  assert.equal(grWinterBox(new Date('2027-02-27T22:00:00Z')), '');
  assert.ok(readFileSync('sites/gwh/worker.js', 'utf8').includes('m + grWinterBox('));
});

test('L410: the Greek blog says «Άρθρα» and «σύνδεσμο μιας ιστοσελίδας»', () => {
  const el = blogEdition('el');
  assert.equal(el.crumb, 'Άρθρα');
  for (const f of ['sites/gwh/blog.js', 'sites/gwh/gr-pages.js']) {
    const t = readFileSync(f, 'utf8');
    assert.ok(!/link ενός site/.test(t) && /σύνδεσμο μιας ιστοσελίδας/.test(t), f);
  }
});
