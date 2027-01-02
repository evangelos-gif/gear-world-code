// L350 (GR · Manager, 19 Dec 2026; owner «δώσε εντολή στην 4 για το κουτάκι εορτών»): the box «Ποιος γιορτάζει» under
// the search of gearworld.gr only: the /dora/ pages whose name day is from today to 21 days ahead (Athens time), at most
// 3, by date; «Γιορτάζει σήμερα ο …» on the day, gone the day after; plain <a href> links to the /dora/ pages and /video/;
// Greek, singular, no price, no retailer, no /out/ or /go/; gearworldhub.com does not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { useHubXmasClock } from '../../sites/gwh/worker.js';
import { grNameDayCards, grNameDayBox, grDayOf, grNamesOf, grPageFor, GR_GIFT_PAGES, GR_VIDEO_WEEKS, NAMEDAY_DAYS } from '../../sites/gwh/gr-pages.js';
import { TEST_DAY } from './test-clock.mjs';

const PUB = 'sites/gwh/public';
const ASSETS = {
  fetch: async req => {
    let p = new URL(req.url).pathname;
    if (p.endsWith('/')) p += 'index.html';
    const f = `${PUB}${p}`;
    if (!existsSync(f)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' } });
  }
};
function req(url) {
  const r = new Request(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' } });
  Object.defineProperty(r, 'cf', { value: { country: 'GR' } });
  return r;
}
const at = iso => new Date(iso);
const withDay = async (iso, fn) => {
  useHubXmasClock(() => Date.parse(iso));
  try { return await fn(); } finally { useHubXmasClock(() => Date.parse(`${TEST_DAY}T12:00:00Z`)); }
};
const box = html => (html.match(/<!-- GWH-GR-NAMEDAY \(L350\) -->[\s\S]*?<!-- GWH-GR-NAMEDAY-END -->/) || [''])[0];

test('L350: the days and names of the /dora/ pages are read from GR\'s lists', () => {
  assert.deepEqual(grDayOf('25 Δεκεμβρίου'), { month: 11, day: 25 });
  assert.deepEqual(grDayOf('6 Ιανουαρίου'), { month: 0, day: 6 });
  assert.equal(grDayOf('Χριστούγεννα'), null);
  for (const g of GR_GIFT_PAGES) {
    assert.ok(grDayOf(g.day), `${g.slug}: a day`);
    assert.ok(grNamesOf(g).length >= 2, `${g.slug}: «Γιορτάζουν: …» in its intro`);
  }
  assert.ok(grNamesOf(GR_GIFT_PAGES.find(g => g.slug === 'fotis')).includes('Ιορδάνης'), 'fotis has the 5 names of GR · Γιορτές');
});

test('L350: the next name days of 21 days, at most 3, nearest first; «σήμερα» on the day; gone the day after', () => {
  const slugs = iso => grNameDayCards(at(iso)).map(c => c.slug);
  assert.deepEqual(slugs('2026-12-21T10:00:00Z'), ['christos', 'stefanos', 'vasilis']);
  assert.deepEqual(slugs('2026-12-26T10:00:00Z'), ['stefanos', 'vasilis', 'fotis'], 'the day after Christmas: no Christos');
  assert.deepEqual(slugs('2027-01-05T10:00:00Z'), ['fotis', 'giannis', 'antonis']); // L410
  assert.deepEqual(slugs('2027-01-08T10:00:00Z'), ['antonis', 'thanasis', 'tasos']);
  assert.deepEqual(slugs('2027-01-23T10:00:00Z'), ['grigoris']);
  assert.deepEqual(slugs('2027-01-26T10:00:00Z'), [], 'nothing near: no box');
  assert.equal(grNameDayBox(at('2027-01-26T10:00:00Z')), '');
  // Athens time: 24 Dec 23:30 UTC is already the 25th in Greece.
  const xmas = grNameDayCards(at('2026-12-24T23:30:00Z'))[0];
  assert.deepEqual([xmas.slug, xmas.days], ['christos', 0]);
  assert.ok(box(grNameDayBox(at('2026-12-24T23:30:00Z'))).includes('Γιορτάζει σήμερα ο Χρήστος'));
  // The name of the page's own title: «ο Γιάννης», not the first name of the list (Ιωάννης).
  assert.equal(grNameDayCards(at('2027-01-06T10:00:00Z')).find(c => c.slug === 'giannis').first, 'Γιάννης');
  assert.ok(grNameDayCards(at('2026-12-01T10:00:00Z')).every(c => c.days <= NAMEDAY_DAYS));
});

test('L350: the box: Greek, singular, plain links to pages that exist, no price, retailer, /out/ or /go/, no «κόσμοι»', () => {
  const html = grNameDayBox(at('2026-12-21T10:00:00Z'));
  assert.match(html, /<h2 class="gr-nd-title" id="grNdTitle">Ποιος γιορτάζει<\/h2>/);
  assert.ok(html.includes('Γιορτάζει ο Χρήστος · 25 Δεκεμβρίου'));
  assert.ok(html.includes('Χρήστος, Χριστίνα, Χρύσα, Εμμανουήλ…'));
  assert.equal((html.match(/>Δες ιδέες δώρου →</g) || []).length, 3);
  assert.ok(html.includes('<a href="/video/">Είδες κάτι σε βίντεό μας; Όλα τα προϊόντα εδώ →</a>'));
  assert.ok(html.includes('Ιδέες από καταστήματα που στέλνουν στην Ελλάδα.'));
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links, ['/dora/christos/', '/dora/stefanos/', '/dora/vasilis/', '/video/']);
  for (const l of links) assert.ok(grPageFor(l, GR_VIDEO_WEEKS, GR_GIFT_PAGES), `${l} is a page of gearworld.gr`);
  const words = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
  assert.ok(!/€|£|\d+[,.]\d{2}/.test(words), 'no price');
  assert.ok(!/\/out\/|\/go\//.test(html));
  assert.ok(!/κόσμ|Gear Worlds?\b|worlds/i.test(words));
  assert.ok(!/Δείτε|Γράψτε|ψάχνετε/.test(words), 'singular');
  assert.ok(!/(^|[^a-z])(red|green)\b|#[0-9a-f]{0,2}(f00|0f0)\b/i.test(html), 'no red or green');
});

test('L350: on the home page of gearworld.gr under the search, in the server\'s HTML; never on gearworldhub.com', async () => {
  await withDay('2026-12-21T10:00:00Z', async () => {
    const gr = await (await hub.fetch(req('https://gearworld.gr/'), { ASSETS }, { waitUntil: p => p })).text();
    const b = box(gr);
    assert.ok(b.includes('href="/dora/christos/"'), 'the box on gearworld.gr');
    assert.ok(gr.indexOf('id="searchMessage"') < gr.indexOf('GWH-GR-NAMEDAY'), 'under the search');
    assert.ok(gr.indexOf('GWH-GR-NAMEDAY') < gr.indexOf('class="gwh2-popular"'));
    const uk = await (await hub.fetch(req('https://gearworldhub.com/'), { ASSETS }, { waitUntil: p => p })).text();
    assert.ok(!/Ποιος γιορτάζει|GWH-GR-NAMEDAY|gr-nd/.test(uk), 'gearworldhub.com does not change');
  });
  // The test day of the other tests (21 Oct): no name day near, no box, so their pages are the files as before.
  const gr = await (await hub.fetch(req('https://gearworld.gr/'), { ASSETS }, { waitUntil: p => p })).text();
  assert.equal(box(gr), '');
});

test('L350: the /dora/ cards say «Δες το προϊόν» (singular, like the box)', () => {
  const src = readFileSync('sites/gwh/gr-pages.js', 'utf8');
  assert.ok(src.includes('<span class="grp-go">Δες το προϊόν</span>'));
  assert.ok(!src.includes('Δείτε το προϊόν'));
});
