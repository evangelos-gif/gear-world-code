// L307 (GR · Manager 12 Dec 2026, decision of the Manager 23:20: «το gearworld.gr να δείχνει πάντα την ελληνική έκδοση σε
// όλους και στα bots»): the home page of gearworld.gr reaches every visitor and every bot (Google, Facebook, Viber)
// in Greek from the server, the same words its own scripts write in a browser (sites/gwh/gr-home-el.js, made by
// tools/gwh-gr-home-el.mjs). gearworldhub.com is not changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { greekHomeHtml } from '../../sites/gwh/worker.js';
import { GR_HOME_TEXT, GR_HOME_ATTR } from '../../sites/gwh/gr-home-el.js';
import { pageTexts } from '../../tools/gwh-gr-home-el.mjs';

const PUB = 'sites/gwh/public';
const INDEX = readFileSync(`${PUB}/index.html`, 'utf8');
const ASSETS = {
  fetch: async req => {
    let f = `${PUB}${new URL(req.url).pathname}`;
    if (f.endsWith('/')) f += 'index.html';
    if (!existsSync(f)) return new Response('Not found', { status: 404 });
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' } });
  }
};
async function page(url, ua) {
  const r = new Request(url, { headers: { 'User-Agent': ua } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  const res = await hub.fetch(r, { ASSETS }, { waitUntil: p => p });
  return res.text();
}
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const VIBER = 'Viber/24.0 (compatible; link preview)';
const visible = html => pageTexts(html.replace(/<div\s+class="gwh-analytics-consent"[\s\S]*?<\/div>\s*<\/div>/, ''));

test('L307: the Greek words are fresh: every English text of the list is still on the page, every Greek one is Greek', () => {
  const { texts, attrs } = pageTexts(INDEX);
  assert.ok(GR_HOME_TEXT.length >= 60, 'the page\'s texts');
  for (const [en, el] of GR_HOME_TEXT) {
    assert.ok(texts.has(en), `«${en}» is no longer on public/index.html: run tools/gwh-gr-home-el.mjs again`);
    assert.match(el, /[Ͱ-Ͽ]/, en);
  }
  for (const [en] of GR_HOME_ATTR) assert.ok(attrs.has(en), `label «${en}»: run tools/gwh-gr-home-el.mjs again`);
  assert.equal(new Set(GR_HOME_TEXT.map(p => p[0])).size, GR_HOME_TEXT.length, 'one Greek per English text');
});

test('L307: gearworld.gr is Greek from the server for Google, Viber and a browser; no text of the list stays English', async () => {
  for (const ua of [GOOGLEBOT, VIBER, 'Mozilla/5.0 test']) {
    const html = await page('https://gearworld.gr/', ua);
    const { texts, attrs } = visible(html);
    for (const [en] of GR_HOME_TEXT) assert.ok(!texts.has(en), `«${en}» still in English (${ua})`);
    for (const [en] of GR_HOME_ATTR) assert.ok(!attrs.has(en), `label «${en}» still in English`);
    for (const g of ['ΕΠΙΛΕΞΤΕ ΚΟΣΜΟ', 'ΠΩΣ ΛΕΙΤΟΥΡΓΕΙ', 'Ιδέες δώρων', 'Μέχρι πόσο;', 'Εξερεύνηση →']) assert.ok(html.includes(g), g);
    assert.ok(!/Gear World Hub/.test(html));
  }
});

test('L307: gearworldhub.com keeps its English page, and scripts, styles and comments are never changed', async () => {
  const html = await page('https://gearworldhub.com/', 'Mozilla/5.0 test');
  for (const en of ['CHOOSE A WORLD', 'HOW IT WORKS', 'Gift finder', 'Up to how much?']) assert.ok(html.includes(en), en);
  assert.ok(!html.includes('ΕΠΙΛΕΞΤΕ ΚΟΣΜΟ'));
  const sample = '<p>CHOOSE A WORLD</p><script>var a = ">CHOOSE A WORLD<";</script><!-- >Home< --><span aria-label="Close">  Home  </span>';
  assert.equal(greekHomeHtml(sample), '<p>ΕΠΙΛΕΞΤΕ ΚΟΣΜΟ</p><script>var a = ">CHOOSE A WORLD<";</script><!-- >Home< --><span aria-label="Κλείσιμο">  Σπίτι  </span>');
  assert.equal(greekHomeHtml('<b>Tools &amp; Workwear</b>'), '<b>Εργαλεία &amp; Ρούχα Εργασίας</b>');
});
