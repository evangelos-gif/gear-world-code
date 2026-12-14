// Lessons L316 (owner, 14 Dec 2026, «na ftiaxoume afto tora»): gearworld.gr said «Τα περισσότερα καταστήματα πιο κάτω
// παραδίδουν μόνο στο Ηνωμένο Βασίλειο» above the search, but there the search asks deliver_to=GR and Greece has its own
// retailers. Greece (gearworld.gr and a visitor from Greece on gearworldhub.com) gets a bar that says what happens; every
// other country outside the UK keeps the old bar; the UK and crawlers on gearworldhub.com still get none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { COUNTRY_BAR_TEXT, COUNTRY_BAR_TEXT_GR, countryBarHtml } from '../../sites/gwh/worker.js';
import { GR_TEXTS } from '../../sites/gwh/gr-texts.js';

const PUB = 'sites/gwh/public';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const ASSETS = {
  fetch: async req => {
    let p = new URL(req.url).pathname;
    if (p.endsWith('/')) p += 'index.html';
    const f = `${PUB}${p}`;
    if (!existsSync(f)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    const type = f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: '"x"' } });
  }
};
function req(url, cc, ua = BROWSER) {
  const r = new Request(url, { headers: { 'User-Agent': ua } });
  Object.defineProperty(r, 'cf', { value: { country: cc } });
  return r;
}
async function page(url, cc, ua) {
  const r = await hub.fetch(req(url, cc, ua), { ASSETS }, { waitUntil: p => p });
  return r.text();
}
const bar = text => (text.match(/<div class="gwh2-country-bar"[\s\S]*?<\/div>/) || [''])[0];
const GR_GREEK = 'Σας δείχνουμε πρώτα καταστήματα που στέλνουν στην Ελλάδα. Ελέγξτε πάντα την αποστολή πριν αγοράσετε.';

test('L316: gearworld.gr shows the Greek bar «Σας δείχνουμε πρώτα καταστήματα που στέλνουν στην Ελλάδα», never «Ηνωμένο Βασίλειο»', async () => {
  for (const [cc, ua] of [['GB', BROWSER], ['GR', BROWSER], ['US', GOOGLEBOT], ['DE', BROWSER]]) {
    const text = await page('https://gearworld.gr/', cc, ua);
    const b = bar(text);
    assert.equal(b, `<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBarGr">${GR_GREEK}</p></div>`, `${cc}: the Greek bar from the server`);
    // The footer keeps «Διαχείριση: Evangelos Kalogerakis, Ηνωμένο Βασίλειο» (who runs the site, L293): that is true.
    assert.ok(!text.replace(/<footer[\s\S]*<\/footer>/, '').includes('Ηνωμένο Βασίλειο'), `${cc}: no «Ηνωμένο Βασίλειο» above the footer`);
    assert.ok(!text.includes('Most retailers below deliver to the UK only'), `${cc}: no English UK sentence`);
  }
});

test('L316: on gearworldhub.com a visitor from Greece gets the Greece bar; other countries keep the old bar; UK and crawlers none', async () => {
  const gr = bar(await page('https://gearworldhub.com/', 'GR'));
  assert.equal(gr, `<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBarGr">${COUNTRY_BAR_TEXT_GR}</p></div>`);
  for (const cc of ['DE', 'US', 'CY']) {
    const b = bar(await page('https://gearworldhub.com/', cc));
    assert.ok(b.includes('data-gwh2="countryBar">') && b.includes(COUNTRY_BAR_TEXT.replace(/'/g, '&#39;')), `${cc}: the old bar`);
  }
  assert.equal(bar(await page('https://gearworldhub.com/', 'GB')), '', 'never for the UK');
  assert.equal(bar(await page('https://gearworldhub.com/', 'GR', GOOGLEBOT)), '', 'not for a crawler on gearworldhub.com');
  assert.equal(countryBarHtml(req('https://gearworldhub.com/', 'gr')).includes('countryBarGr'), true, 'country in any case');
});

test('L316: the Greece bar in the 12 languages of the Hub, in gr-texts.js, and the deploy check takes out both bars', () => {
  const js = readFileSync(`${PUB}/hub-v2.js`, 'utf8');
  const line = js.match(/\n    countryBarGr: (\[[^\n]*\]),\n/);
  assert.ok(line, 'countryBarGr in hub-v2.js');
  const list = JSON.parse(line[1]);
  assert.equal(list.length, 12);
  assert.equal(list[0], COUNTRY_BAR_TEXT_GR);
  assert.equal(list[1], GR_GREEK);
  for (const t of list) {
    assert.ok(t.length > 40 && t.length < 130, t);
    assert.ok(!/(UK|Ηνωμένο|Royaume|Regno|Reino|Koninkrijk|Königreich|Mbretërin|Regatul|Великобрит|Brytani)/.test(t), `no UK: ${t}`);
  }
  assert.equal(GR_TEXTS[COUNTRY_BAR_TEXT_GR], GR_GREEK, 'gearworld.gr gets the Greek from the server');
  assert.match(readFileSync(`${PUB}/index.html`, 'utf8'), /<script src="\/hub-v2\.js\?v=20261214-bar1" defer><\/script>/, 'a new version, so no browser keeps a hub-v2.js without countryBarGr');
  const ps1 = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  const rx = new RegExp(ps1.match(/\$clean = \[regex\]::Replace\(\$clean, '([^']+)', ''\)/)[1]);
  assert.ok(rx.test(`<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBarGr">${GR_GREEK}</p></div>`));
  assert.ok(rx.test(`<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBar">${COUNTRY_BAR_TEXT.replace(/'/g, '&#39;')}</p></div>`));
});
