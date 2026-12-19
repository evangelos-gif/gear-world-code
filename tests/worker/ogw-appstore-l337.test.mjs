// L337 (19 Dec 2026, Calendar of chat 1 «Mega Stores: ιστοσελίδα + App Store»; owner's rule «ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ
// ΓΙΑ ΚΟΣΜΟΥΣ», L336): on megastoresgearworld.com (1) Apple's "Download on the App Store" badge before Google's, as on the
// 13 sites and the Group (L332): UK and Greece, never on Android; Google's never on an iPhone or iPad; (2) the Greek
// texts say «ιστοσελίδα», never «site»; (3) "our sites", never "every Gear World". Fake fetch, a fixed day, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import site from '../../sites/ogw/site.config.js';
import { createGuidesWorker, makeContext, appRow, appWanted } from '../../src/marketplace-guides.js';
import { toString } from '../../src/lib/html.js';
import { APP_BAR_TEXT, APP_STORE_LABEL, APP_STORE_FILES, appStoreUrl } from '../../src/lib/app.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-12-19T10:00:00Z');
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const read = f => readFileSync(f, 'utf8');
const row = text => (text.match(/<div class="app-bar"(?: data-play-only)?>[\s\S]*?<\/div>/) || [''])[0];
const noFetch = async () => new Response(JSON.stringify({ ok: true, products: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
async function home(path, { cc = null, ua = DESKTOP } = {}) {
  const w = createGuidesWorker(site, { fetch: noFetch, cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { headers: { 'user-agent': ua } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  return (await w.fetch(req, {})).text();
}

test('L337: Apple\'s badge first for the UK and Greece (their own App Store), then Google\'s; Google\'s alone elsewhere', async () => {
  const uk = row(await home('/', { cc: 'GB' }));
  assert.ok(uk.startsWith('<div class="app-bar">'), 'a row with Apple\'s badge');
  assert.ok(uk.indexOf('apps.apple.com') < uk.indexOf('play.google.com'), 'App Store first (Apple\'s rule)');
  assert.ok(uk.includes(`href="${appStoreUrl('GB')}" target="_blank" rel="noopener" aria-label="${APP_STORE_LABEL}"`), 'the UK App Store');
  assert.ok(uk.includes(`src="/assets/app/app-store-en.svg?v=${site.assetVersion}" alt="" width="120" height="40"`), 'Apple\'s English badge, 120x40');
  const gr = row(await home('/', { cc: 'GR' }));
  assert.ok(gr.includes('href="https://apps.apple.com/gr/app/gear-world/id6826229215"') && gr.includes('aria-label="Λήψη στο App Store"') && gr.includes('/assets/app/app-store-el.svg'), 'Greece: the Greek App Store, badge and words');
  for (const cc of ['US', 'PL', 'CY']) {
    const r = row(await home('/', { cc }));
    assert.ok(r.startsWith('<div class="app-bar" data-play-only>') && r.includes('play.google.com') && !r.includes('apps.apple.com'), `${cc}: Google's badge only`);
  }
  const android = row(await home('/', { cc: 'GB', ua: ANDROID }));
  assert.ok(android.includes('play.google.com') && !android.includes('apps.apple.com'), 'Android: never the App Store');
  const iphone = row(await home('/', { cc: 'GR', ua: IPHONE }));
  assert.ok(iphone.includes('apps.apple.com/gr/') && !iphone.includes('play.google.com'), 'iPhone in Greece: the App Store only');
  for (const cc of ['DE', 'FR', 'IE', 'NL']) assert.equal(row(await home('/', { cc })), '', `${cc}: no row`);
  assert.equal(appWanted('DE', DESKTOP), null);
  assert.deepEqual(appWanted('gb', DESKTOP), { apple: true, play: true, country: 'GB' });
  // The edition of Greece (/gr/) the same way.
  const ed = row(await home('/gr/', { cc: 'GR' }));
  assert.ok(ed.includes('apps.apple.com/gr/') && ed.includes('play.google.com'), '/gr/: both badges');
  // Without c.app (homePage alone): Google's row, as before L337.
  const c = makeContext(site, 'en-GB', false, 'off', '/', 'GB');
  c.app = true;
  assert.ok(toString(appRow(c)).includes('data-play-only'));
});

test('L337: Apple\'s files in the allowlist (11 languages, French wider), the CSS, the words in 11 dictionaries', () => {
  const allow = read('sites/ogw/public-allowlist.txt').split('\n');
  for (const f of APP_STORE_FILES) {
    const svg = read(`sites/ogw/public/assets/app/app-store-${f}.svg`);
    assert.match(svg, /^<svg[\s\S]*<\/svg>\s*$/, `${f}: Apple's SVG`);
    assert.ok(!/<script|on[a-z]+=/i.test(svg), `${f}: no script in the file`);
    assert.ok(allow.includes(`assets/app/app-store-${f}.svg`), `${f} in the allowlist`);
    assert.equal(svg, readFileSync(`sites/ogw/public/assets/app/app-store-${f}.svg`, 'utf8'));
  }
  const css = read('sites/ogw/public/assets/ogw.css');
  assert.match(css, /\.app-badge-apple img \{ height: 40px; \}/, 'Apple\'s badge at its own height');
  for (const f of readdirSync('sites/ogw/i18n')) {
    const d = JSON.parse(read(`sites/ogw/i18n/${f}`));
    assert.ok(d[APP_STORE_LABEL], `${f}: Apple's words`);
    assert.ok(d[APP_BAR_TEXT] && !/Gear World/.test(d[APP_BAR_TEXT]), `${f}: «our sites»`);
    assert.ok(d['One Hub. All our sites.'] && !('One Hub. Every Gear World.' in d) && !('Search every Gear World from your phone.' in d), `${f}: no «every Gear World»`);
  }
  assert.equal(APP_BAR_TEXT, 'Search all our sites from your phone.');
  const tool = read('tools/ogw-site.ps1');
  assert.ok(tool.includes("$storeGb = $appGbPage.text.Contains('href=\"https://apps.apple.com/gb/app/gear-world/id6826229215\"')"), 'the tool checks Apple\'s badge from the UK');
});

test('L337: the Greek texts of Mega Stores say «ιστοσελίδα», never «site», and no text counts «Gear Worlds»', () => {
  const el = JSON.parse(read('sites/ogw/i18n/el-GR.json'));
  for (const [k, v] of Object.entries(el)) assert.ok(!/\bsites?\b/i.test(v), `"${k}" => "${v}"`);
  assert.equal(el['The Gear World sites'], 'Οι ιστοσελίδες του Gear World');
  assert.equal(el['On {0} Gear World sites'], 'Σε {0} ιστοσελίδες του Gear World');
  assert.equal(el['On 1 Gear World site'], 'Σε 1 ιστοσελίδα του Gear World');
  for (const f of readdirSync('sites/ogw/i18n')) {
    const d = JSON.parse(read(`sites/ogw/i18n/${f}`));
    for (const [k, v] of Object.entries(d)) {
      assert.ok(!/\bworlds\b|\b(every|each) Gear World\b(?! site)/i.test(k), `${f}: key "${k}"`);
      assert.ok(!/(?<!\p{L})(κόσμοι|κόσμους|κόσμων|κόσμο)(?!\p{L})|κάθε Gear World/u.test(v), `${f}: "${v}"`);
    }
  }
  const src = read('src/marketplace-guides.js');
  assert.ok(src.includes("${t('One Hub. All our sites.')}") && !src.includes('One Hub. Every Gear World.'));
});
