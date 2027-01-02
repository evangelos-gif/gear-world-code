// Gear World Hub: the Gear World app on Google Play (owner, 22 Nov 2026: "we got the app, put it on the page so people
// can download it" — "on the home page, at the top, on every site", lessons L218). Under the search of gearworldhub.com:
// "Gear World app", one line, and Google's own "Get it on Google Play" badge to the app's page, with a close button. The
// row is in the file, hidden until hub-v2.js shows it (not on an iPhone or iPad, not after a close). The app is on Google
// Play only in the UK, Greece, Cyprus, Poland and the US, so the Worker takes the row out for every other country; the UK page stays the
// file itself (L119), so the Hub tool's comparisons keep working.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { APP_COUNTRIES, APP_STORE_COUNTRIES, APP_START, APP_END, APP_STORE_START, APP_STORE_END, withoutAppRow, withoutAppStore, withoutGooglePlay, withAppStoreCountry, withAppCountry, QA_COUNTRY_HEADER } from '../../sites/gwh/worker.js';

const PUB = 'sites/gwh/public';
const read = rel => readFileSync(`${PUB}/${rel}`, 'utf8');
const HOME = read('index.html');
const WORKER = readFileSync('sites/gwh/worker.js', 'utf8');
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const QA = 'GearWorldQA-bot/1.0 (+read-only check)';
const FILES = ['en', 'el', 'de', 'fr', 'it', 'es', 'pt', 'nl', 'ro', 'ru'];
const STORE_FILES = ['en', 'el', 'de', 'fr', 'it', 'es', 'pt', 'nl', 'pl', 'ro', 'ru'];
const STORE_LINK = 'https://apps.apple.com/gb/app/gear-world/id6826229215';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const LINK = 'https://play.google.com/store/apps/details?id=com.gearworldhub.app&amp;utm_source=gearworld-hub&amp;utm_medium=site&amp;utm_campaign=app_bar';
const L107 = /\bshop|\bcart\b|\bsale\b|\bdeals?\b|\bofficial\b|\bpartner|lowest price|% off|\bsave\b/i;

const rowOf = html => {
  const i = html.indexOf(APP_START);
  return i < 0 ? '' : html.slice(i, html.indexOf(APP_END, i) + APP_END.length);
};

function req(path, { cc, ua = ANDROID, headers = {}, method = 'GET' } = {}) {
  const r = new Request(`https://gearworldhub.com${path}`, { method, headers: { 'User-Agent': ua, ...headers } });
  if (cc !== undefined) Object.defineProperty(r, 'cf', { value: cc === null ? {} : { country: cc } });
  return r;
}
const page = (text = HOME) => new Response(text, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, max-age=60', ETag: '"abc"' } });

test('L218: the row is under the search, in the file, hidden, with Google\'s badge to the app\'s page and a close button', () => {
  const row = rowOf(HOME);
  assert.ok(row, 'between GWH-APP-START and GWH-APP-END');
  assert.equal(HOME.split(APP_START).length, 2, 'once');
  const copy = HOME.indexOf('<div class="hero-copy">');
  assert.ok(HOME.indexOf(APP_START) > HOME.indexOf('<div class="gwh2-popular">') && HOME.indexOf(APP_START) > copy, 'after the popular searches, in the hero');
  assert.ok(HOME.indexOf(APP_START) < HOME.indexOf('<aside class="gwh3-picks gwh3-hero-picks"'), 'before the products beside the search (owner 6/12/2026, idea A)');
  assert.ok(row.includes('<div class="gwh2-app" id="gwh2App" hidden>'), 'hidden until hub-v2.js shows it');
  assert.ok(row.includes('<span class="gwh2-app-name" translate="no">Gear World app</span> <span data-gwh2="appLine">Search all our sites from your phone.</span>'));
  assert.ok(row.includes(`<a class="gwh2-app-badge" href="${LINK}" target="_blank" rel="noopener" data-gwh2-aria="appBadge" aria-label="Get it on Google Play">`), 'the app\'s page, with the Hub in utm_source');
  assert.ok(row.includes('<img src="/play/google-play-en.png?v=20261123-app1" data-gwh2-badge alt="" width="646" height="250" decoding="async">'), 'Google\'s English badge, versioned (L31)');
  assert.ok(!row.includes('<button') && !row.includes('gwh2AppClose'), 'no close button (L332, owner 17 Dec 2026: the two links stay)');
  const body = row.replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/style=|<script|\son[a-z]+="/i.test(body), 'CSP: no inline style, script or handler');
  assert.ok(!L107.test(body.replace(/<[^>]+>/g, ' ')), 'no L107 word');
  assert.equal((body.match(/<a /g) || []).length, 2, 'two links: the App Store and Google Play (L332)');
  assert.ok(row.includes(`${APP_STORE_START}<a class="gwh2-app-badge gwh2-app-apple" href="${STORE_LINK}" target="_blank" rel="noopener" data-gwh2-aria="appStore" aria-label="Download on the App Store"><img src="/play/app-store-en.svg?v=20261217-app2" data-gwh2-store alt="" width="120" height="40" decoding="async"></a>${APP_STORE_END}`), 'Apple\'s English badge to the UK App Store, versioned (L31, L332)');
  assert.ok(row.indexOf('gwh2-app-apple') < row.indexOf('play.google.com'), 'App Store first (Apple\'s rule)');
  assert.ok(!/\/(out|go)\//.test(body), 'not a product link');
  assert.match(HOME, /<link rel="stylesheet" href="\/hub-v2\.css\?v=(20261123-app1|20261207-look1|20261217-app2)">/);
  assert.match(HOME, /<script src="\/hub-v2\.js\?v=(20261123-app1|20261124-hub1|20261130-xd1|20261201-pl1|20261204-l275|20261205-q1|20261207-look1|20261206-light1|20261209-pc1|20261211-ph1|20261213-eur1|20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)" defer><\/script>/); // L222: a later version (the Featured pick gone)
});

test('L218: Google\'s own badge files (unchanged PNGs), allowed in public/, described by the Hub tool', () => {
  assert.deepEqual(readdirSync(`${PUB}/play`).sort(), [...FILES.map(l => `google-play-${l}.png`), ...STORE_FILES.map(l => `app-store-${l}.svg`)].sort());
  // Apple's own black badges (L332), unchanged SVG files from Apple's marketing tools: nothing active in them.
  for (const l of STORE_FILES) {
    const svg = read(`play/app-store-${l}.svg`);
    assert.match(svg, /^<svg [^>]*viewBox="0 0 (119\.66407|126\.50751) 40"/, `${l}: Apple's badge`);
    assert.match(svg, /<title>Download_on_the_App_Store_Badge_[A-Z-]+_RGB_blk_[0-9A-Z_]+<\/title>/, `${l}: the black badge`);
    assert.ok(!/<script|href=|on[a-z]+=|<foreignObject|url\(/i.test(svg), `${l}: nothing active`);
  }
  for (const l of FILES) {
    const b = readFileSync(`${PUB}/play/google-play-${l}.png`);
    assert.equal(b.subarray(1, 4).toString(), 'PNG', l);
    assert.equal(b.readUInt32BE(16), 646, `${l}: width`);
    assert.equal(b.readUInt32BE(20), 250, `${l}: height`);
  }
  assert.equal(readFileSync(`${PUB}/play/google-play-en.png`).length, 4904, 'the file Google serves for "en"');
  const allow = readFileSync('sites/gwh/public-allowlist.txt', 'utf8').split('\n').map(s => s.trim());
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  for (const l of FILES) {
    assert.ok(allow.includes(`play/google-play-${l}.png`), `allowlist: ${l} (L04)`);
    assert.ok(tool.includes(`'public/play/google-play-${l}.png' = `), `the tool's plan describes ${l}`);
  }
  for (const l of STORE_FILES) {
    assert.ok(allow.includes(`play/app-store-${l}.svg`), `allowlist: App Store ${l} (L04)`);
    assert.ok(tool.includes(`'public/play/app-store-${l}.svg' = `), `the tool's plan describes App Store ${l}`);
  }
  // L357 (23 Dec 2026): the preview check follows the App Store countries: the US and Germany with their own App Store,
  // Germany without Google Play (the HUB ALL run of 23/12 11:36 stopped on the old expectations, nothing went live).
  for (const cc of ['gb', 'gr', 'us', 'de']) assert.ok(tool.includes(`.Contains('https://apps.apple.com/${cc}/app/gear-world/id6826229215')`), `the tool checks the App Store badge of ${cc}`);
  assert.ok(!tool.includes("$storeUs = $usHtml.Contains('apps.apple.com')") && !tool.includes('-and -not $storeUs'), 'no check that the US has no App Store any more');
  assert.ok(tool.includes("$playDe = $deHtml.Contains('play.google.com')") && tool.includes('$appDe -and -not $playDe'), 'Germany: the row with the App Store only, no Google Play');
  assert.ok(tool.includes("$appDe = $deHtml.Contains('id=\"gwh2App\"')") && tool.includes("$appUs = $usHtml.Contains('id=\"gwh2App\"')"), 'the tool checks the row from the UK, Greece, the US and Germany');
});

function hub() {
  const window = { addEventListener() {}, dispatchEvent() {} };
  vm.runInNewContext(read('hub-v2.js'), { window, document: { readyState: 'loading', addEventListener() {} }, URL, URLSearchParams, Intl, console });
  return window.GearWorldHubV2;
}

test('L218: the texts of the row in the 11 languages of the Hub (the badge text is Google\'s own in each language)', () => {
  const h = hub();
  assert.equal(h.strings.appClose, undefined, 'no close button, no text for it (L332)');
  for (const key of ['appLine', 'appBadge', 'appStore']) {
    const list = h.strings[key];
    assert.equal(list.length, h.locales.length, key);
    assert.ok(list.every(s => s.trim()), key);
    // Albanian shows Google's English badge, so its label is the badge's own English words (label in name, WCAG 2.5.3).
    // Polish too (L255): play/ has no Polish file of Google's, so the English badge and its English words.
    const english = ['sq-AL', 'pl-PL'].map(l => h.locales.indexOf(l));
    assert.ok(english.every(i => i > 0));
    if (key === 'appBadge') for (const i of english) assert.equal(list[i], list[0], `${h.locales[i]}: the English badge's words`);
    // Apple has a Polish badge, not an Albanian one (L332).
    const sq = h.locales.indexOf('sq-AL');
    if (key === 'appStore') assert.equal(list[sq], list[0], 'sq-AL: the English App Store badge\'s words');
    const same = i => (key === 'appBadge' && english.includes(i)) || (key === 'appStore' && i === sq);
    assert.equal(new Set(list.slice(1).filter((s, i) => !same(i + 1))).has(list[0]), false, `${key}: translated`);
    assert.ok(list.every(s => !L107.test(s)), `${key}: no L107 word`);
  }
  assert.equal(h.strings.appLine[0], 'Search all our sites from your phone.'); // L336
  // L336: the line says «our sites»; the name stays in its own span, «Gear World app», never translated.
  assert.ok(h.strings.appLine.every(s => !/Gear Worlds?|κόσμ/.test(s)), 'sites, never Gear Worlds');
  assert.equal(h.strings.appBadge[0], 'Get it on Google Play');
  assert.ok(h.strings.appBadge.every(s => s.includes('Google Play')));
  assert.equal(h.strings.appBadge[h.locales.indexOf('el-GR')], 'Αποκτήστε το στο Google Play');
  assert.ok(h.strings.appStore.every(s => s.includes('App Store')), 'the name stays');
  assert.deepEqual(JSON.parse(JSON.stringify(h.locales.map((l, i) => [l, h.strings.appStore[i]]))), [['en-GB', 'Download on the App Store'], ['el-GR', 'Λήψη στο App Store'], ['de-DE', 'Laden im App Store'], ['fr-FR', 'Télécharger dans l’App Store'], ['it-IT', 'Scarica su App Store'], ['es-ES', 'Consíguelo en el App Store'], ['pt-PT', 'Descarregar na App Store'], ['nl-NL', 'Download in de App Store'], ['sq-AL', 'Download on the App Store'], ['ro-RO', 'Descărcați de pe App Store'], ['ru-RU', 'Загрузите в App Store'], ['pl-PL', 'Pobierz w App Store']], 'the words of Apple\'s badge in each language (label in name)');
  assert.deepEqual([...h.sameAsEnglish.appStore], ['sq-AL']);
});

// The part of hub-v2.js that shows the row, run alone with a small page.
function appPart({ lang = 'en-GB', ua = ANDROID, touch = 5, closed = false, withRow = true, apple = true, play = true } = {}) {
  const js = read('hub-v2.js');
  const start = js.indexOf('  const APP_BADGES = ');
  const end = js.indexOf('\n  function renderAll()', start);
  assert.ok(start > 0 && end > start, 'found in hub-v2.js');
  const removed = [];
  const links = { play, apple };
  const img = { src: '/play/google-play-en.png?v=20261123-app1', parentNode: { remove: () => { links.play = false; removed.push('play'); } }, getAttribute: n => (n === 'src' ? img.src : null) };
  const store = { src: '/play/app-store-en.svg?v=20261217-app2', parentNode: { remove: () => { links.apple = false; removed.push('apple'); } }, getAttribute: n => (n === 'src' ? store.src : null) };
  const pick = q => (q === '[data-gwh2-badge]' ? (links.play ? img : null) : q === '[data-gwh2-store]' ? (links.apple ? store : null) : null);
  const row = { hidden: true, remove: () => removed.push('row'), querySelector: pick };
  const saved = new Map(closed ? [['gwh2-app-closed', '1']] : []);
  const ctx = {
    navigator: { userAgent: ua, maxTouchPoints: touch },
    localStorage: { getItem: k => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) },
    locale: () => lang,
    document: {
      getElementById: id => (id === 'gwh2App' && withRow ? row : null),
      querySelector: pick
    }
  };
  vm.runInNewContext(`${js.slice(start, end)}\nthis.setupApp = setupApp; this.appBadge = appBadge;`, ctx);
  ctx.setupApp();
  ctx.appBadge();
  return { row, img, apple: store, removed, store: saved };
}

test('L218, L332: hub-v2.js shows the row (no Google Play on an iPhone or iPad, no App Store on Android, not after a close) and the badges in the page\'s language', () => {
  const shown = appPart();
  assert.equal(shown.row.hidden, false, 'shown');
  assert.equal(shown.img.src, '/play/google-play-en.png?v=20261123-app1');
  assert.deepEqual(shown.removed, ['apple'], 'Android: no App Store badge');
  // L332 (owner, 17 Dec 2026: "the two links permanent, so nobody can remove them"): a close from before is cleared.
  const before = appPart({ closed: true });
  assert.equal(before.row.hidden, false, 'closed before: shown again');
  assert.equal(before.store.has('gwh2-app-closed'), false, 'the old close is cleared from the browser');
  const js0 = read('hub-v2.js');
  assert.ok(!js0.includes('gwh2AppClose') && !js0.includes('localStorage.setItem("gwh2-app-closed"'), 'no close any more');
  for (const ua of [IPHONE, 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X)']) {
    const r = appPart({ ua });
    assert.deepEqual(r.removed, ['play'], `${ua}: the App Store badge, no Google Play`);
    assert.equal(r.row.hidden, false, ua);
    assert.deepEqual(appPart({ ua, apple: false }).removed, ['play', 'row'], `${ua}: no App Store badge (the Worker took it out): no row, as before`);
  }
  const ipad = appPart({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', touch: 5 });
  assert.deepEqual(ipad.removed, ['play'], 'an iPad asking for desktop pages: App Store only');
  const mac = appPart({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', touch: 0, lang: 'el-GR' });
  assert.equal(mac.row.hidden, false, 'a Mac');
  assert.deepEqual(mac.removed, [], 'a computer: both badges');
  assert.equal(mac.apple.src, '/play/app-store-el.svg?v=20261217-app2', 'Apple\'s Greek badge');
  assert.equal(appPart({ ua: DESKTOP, lang: 'pl-PL' }).apple.src, '/play/app-store-pl.svg?v=20261217-app2', 'Apple has a Polish badge');
  assert.equal(appPart({ ua: DESKTOP, lang: 'pl-PL' }).img.src, '/play/google-play-en.png?v=20261123-app1', 'Google: no Polish file (L255)');
  assert.equal(appPart({ ua: DESKTOP, lang: 'sq-AL' }).apple.src, '/play/app-store-en.svg?v=20261217-app2', 'Albanian: English');
  assert.deepEqual(appPart({ apple: false }).removed, [], 'Android in Cyprus, Poland or the US: Google Play only');
  assert.equal(appPart({ lang: 'el-GR' }).img.src, '/play/google-play-el.png?v=20261123-app1');
  assert.equal(appPart({ lang: 'pt-PT' }).img.src, '/play/google-play-pt.png?v=20261123-app1');
  assert.equal(appPart({ lang: 'sq-AL' }).img.src, '/play/google-play-en.png?v=20261123-app1', 'Albanian: English (Google\'s Albanian file has the old logo)');
  assert.doesNotThrow(() => appPart({ withRow: false }), 'a page without the row (another country)');
  const js = read('hub-v2.js');
  assert.match(js, /function renderAll\(\) \{\n {4}applyTexts\(\);\n {4}appBadge\(\);/, 'the badge follows a language change (renderAll)');
  assert.match(js, /setupApp\(\);\n {4}renderAll\(\);/);
});

test('L218, L332, L357: the Worker keeps the row for the UK, Greece, Cyprus, Poland, the US, Germany and the Netherlands (the UK page is the file), the App Store badge in the first six with their own App Store, and takes the row out elsewhere', async () => {
  assert.deepEqual(APP_COUNTRIES, ['GB', 'GR', 'CY', 'PL', 'US', 'DE', 'NL']); // L410: DE and NL on Google Play
  assert.deepEqual(APP_STORE_COUNTRIES, ['GB', 'GR', 'CY', 'PL', 'US', 'DE']);
  const uk = page();
  assert.equal(await withAppCountry(req('/', { cc: 'GB' }), uk), uk, 'GB: untouched (the file)');
  const gr = await withAppCountry(req('/', { cc: 'GR' }), page());
  const grText = await gr.text();
  assert.equal(grText, HOME.replace(STORE_LINK, 'https://apps.apple.com/gr/app/gear-world/id6826229215'), 'GR: the file with the Greek App Store in the link');
  assert.equal(gr.headers.get('Cache-Control'), 'private, max-age=60');
  for (const cc of ['CY', 'PL', 'US', 'DE']) {
    const text = await (await withAppCountry(req('/', { cc }), page())).text();
    assert.equal(text, HOME.replace(STORE_LINK, `https://apps.apple.com/${cc.toLowerCase()}/app/gear-world/id6826229215`), `${cc}: both badges, its own App Store`);
    assert.ok(text.includes('id="gwh2App"') && text.includes('play.google.com') && text.includes(`apps.apple.com/${cc.toLowerCase()}/app/`), cc);
  }
  // The Netherlands (L410): Google Play only, the App Store badge out. A country of the App Store alone (none since L410)
  // would keep that badge alone (withoutGooglePlay, L357).
  const nl = await (await withAppCountry(req('/', { cc: 'NL' }), page())).text();
  assert.equal(nl, withoutAppStore(HOME));
  assert.ok(nl.includes('play.google.com') && !nl.includes('apps.apple.com'));
  const de = withoutGooglePlay(HOME.replace(STORE_LINK, 'https://apps.apple.com/de/app/gear-world/id6826229215'));
  assert.ok(de.includes('id="gwh2App"') && de.includes('apps.apple.com/de/app/') && !de.includes('play.google.com') && de.includes('GWH-APPSTORE-END -->\n          </div>'), 'DE: the App Store badge alone');
  assert.equal(withoutGooglePlay('<a class="gwh2-app-badge" href="https://play.google.com/x">'), '<a class="gwh2-app-badge" href="https://play.google.com/x">', 'only inside the row');
  for (const ua of [IPHONE]) {
    const t = await (await withAppCountry(req('/', { cc: 'GR', ua }), page())).text();
    assert.ok(t.includes('apps.apple.com/gr/'), 'an iPhone in Greece: the Greek App Store (hub-v2.js takes Google Play out)');
  }
  const storeCut = withoutAppStore(HOME);
  assert.equal(storeCut, HOME.slice(0, HOME.lastIndexOf('\n', HOME.indexOf(APP_STORE_START)) + 1) + HOME.slice(HOME.indexOf(APP_STORE_END) + APP_STORE_END.length + 1), 'the badge\'s own line only');
  assert.equal(withoutAppStore('<p>x</p>'), '<p>x</p>');
  assert.equal(withAppStoreCountry('<a href="https://apps.apple.com/gb/app/x">', 'GR'), '<a href="https://apps.apple.com/gb/app/x">', 'only between the markers');
  const g = page();
  assert.equal(await withAppCountry(req('/', { cc: 'DE', ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }), g), g, 'Google counts as the UK');
  const local = page();
  assert.equal(await withAppCountry(req('/'), local), local, 'no country at all: the UK page');
  const qaGr = page();
  assert.ok((await (await withAppCountry(req('/', { cc: 'DE', ua: QA, headers: { [QA_COUNTRY_HEADER]: 'GR' } }), qaGr)).text()).includes('apps.apple.com/gr/'), 'the QA check as Greece');
  for (const [cc, opts] of [['FR', {}], ['IE', {}], ['CA', {}], ['XX', { cc: 'T1' }], ['QA FR', { cc: 'GB', ua: QA, headers: { [QA_COUNTRY_HEADER]: 'FR' } }]]) {
    const res = await withAppCountry(req('/', { cc, ...opts }), page());
    const text = await res.text();
    assert.ok(!text.includes('gwh2App') && !text.includes('GWH-APP'), `${cc}: no row`);
    assert.equal(text, withoutAppRow(HOME), cc);
    assert.equal(res.headers.get('Cache-Control'), 'private, max-age=60', cc);
    assert.equal(res.headers.get('ETag'), null, `${cc}: not the file any more`);
  }
  const index = await (await withAppCountry(req('/index.html', { cc: 'FR' }), page())).text();
  assert.ok(!index.includes('gwh2App'), '/index.html too');
  // Only the row goes: the rest of the page is the file.
  const cut = withoutAppRow(HOME);
  assert.equal(cut, HOME.slice(0, HOME.lastIndexOf('\n', HOME.indexOf(APP_START)) + 1) + HOME.slice(HOME.indexOf(APP_END) + APP_END.length + 1));
  assert.ok(cut.includes('<div class="gwh2-chips" id="gwh2Popular"></div>') && cut.includes('<aside class="gwh3-picks gwh3-hero-picks"') && cut.includes('id="gwh2Campaigns"'));
  assert.equal(withoutAppRow('<p>no row</p>'), '<p>no row</p>');
  // Other pages, methods and answers: untouched.
  const about = page('<html>about</html>');
  assert.equal(await withAppCountry(req('/about/', { cc: 'DE' }), about), about);
  const head = page();
  assert.equal(await withAppCountry(req('/', { cc: 'DE', method: 'HEAD' }), head), head);
  const json = new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  assert.equal(await withAppCountry(req('/', { cc: 'DE' }), json), json);
  const missing = new Response('no', { status: 404, headers: { 'Content-Type': 'text/html' } });
  assert.equal(await withAppCountry(req('/', { cc: 'DE' }), missing), missing);
  assert.ok(WORKER.includes('await withCountryBar(request, await withAppCountry(request, await withMegaCountry(request, await hubFetch(request, env, ctx))))'), 'on every answer, after the Mega Stores bar');
});

test('L218, L332: the cookies page no longer names gwh2-app-closed (no close button) and has a new date; the legal script asks for the new dictionaries', () => {
  const c = read('cookies/index.html');
  assert.ok(!c.includes('gwh2-app-closed'), 'the row is gone');
  assert.match(c, /<p class="lg-updated">Last updated: 17 December 2026<\/p>/, 'the day the change went live (17 Dec 2026 evening)');
  for (const f of readdirSync(`${PUB}/legal/i18n`)) {
    const d = JSON.parse(read(`legal/i18n/${f}`));
    assert.match(d['Last updated: 17 December 2026'], /17/, f);
  }
  assert.match(read('legal/legal.js'), /var VERSION = "20261228-push2";/); // L373: the notifications line of the privacy page
  for (const p of ['about', 'privacy', 'cookies', 'terms', 'affiliate-disclosure', 'contact']) assert.ok(read(`${p}/index.html`).includes('/legal/legal.js?v=20261228-push2'), p);
  assert.ok(read('hub-v2.js').includes('localStorage.removeItem("gwh2-app-closed")'), 'an old close is cleared');
});
