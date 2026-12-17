// Lessons L218 (owner, 22 Nov 2026: "we got the app, put it on the page so people can download it" — "on the home page,
// at the top, on every site"): the official "Get it on Google Play" badge of the Gear World app, under the hero buttons of
// the home page of the 13 sites (and in the hero of gearworldgroup.com, at the end of this file). Only for visitors from a country where the app is published (GB, GR, CY, PL, US), never on an
// iPhone or iPad, never in a cached copy, in the visitor's language (Google's own badge files), with a close button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, withAppBar } from '../../src/engine.js';
import { appBarHtml } from '../../src/pages/layout.js';
import { APP_PLAY_URL, APP_COUNTRIES, APP_BADGE_LANGS, APP_BADGE_FILES, APP_BAR_TEXT, APP_BADGE_LABEL, APP_STORE_LABEL, APP_STORE_COUNTRIES, APP_STORE_FILES, APP_STORE_ID, appBarWanted, appBadges, appPlayUrl, appStoreUrl, appStoreSize } from '../../src/lib/app.js';
import { translatableTexts } from './i18n-keys.mjs';

const read = f => readFileSync(f, 'utf8');
const SITES = readdirSync('sites').filter(n => existsSync(`sites/${n}/site.config.js`) && existsSync(`sites/${n}/public/assets/site.js`));
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

test('L218, L332: Google Play only where it has the app (GB, GR, CY, PL, US) and never on an iPhone or iPad; App Store only in GB and GR and never on Android', () => {
  assert.deepEqual(APP_COUNTRIES, ['GB', 'GR', 'CY', 'PL', 'US']);
  assert.deepEqual(APP_STORE_COUNTRIES, ['GB', 'GR']);
  for (const cc of ['GB', 'GR', 'gb', 'gr']) {
    assert.deepEqual(appBadges(cc, DESKTOP), { apple: true, play: true }, `${cc} computer: both`);
    assert.deepEqual(appBadges(cc, ANDROID), { apple: false, play: true }, `${cc} Android: Google Play`);
    for (const ua of [IPHONE, IPAD]) assert.deepEqual(appBadges(cc, ua), { apple: true, play: false }, `${cc} ${ua}: App Store`);
    assert.deepEqual(appBadges(cc, ''), { apple: true, play: true }, `${cc} no user agent: both (the site script still drops Google Play on an iPad)`);
  }
  for (const cc of ['CY', 'PL', 'US', 'cy']) {
    assert.deepEqual(appBadges(cc, DESKTOP), { apple: false, play: true }, `${cc}: the App Store has no app there`);
    assert.deepEqual(appBadges(cc, ANDROID), { apple: false, play: true }, cc);
    for (const ua of [IPHONE, IPAD, 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X)']) {
      assert.deepEqual(appBadges(cc, ua), { apple: false, play: false }, `${cc} ${ua}`);
      assert.equal(appBarWanted(cc, ua), false, `${cc}: no row on an iPhone`);
    }
  }
  for (const cc of ['DE', 'FR', 'IE', 'NL', 'BE', 'CA', 'XX', 'T1', '', null, undefined]) {
    assert.equal(appBarWanted(cc, ANDROID), false, String(cc));
    assert.equal(appBarWanted(cc, IPHONE), false, String(cc));
  }
  assert.equal(appBarWanted('GB', IPHONE), true, 'an iPhone in the UK: the App Store row');
  assert.equal(appBarWanted('GR', ANDROID), true);
});

test('L332: the App Store link names the visitor\'s App Store country (GB or GR), the UK one otherwise', () => {
  assert.equal(APP_STORE_ID, '6826229215');
  assert.equal(appStoreUrl('GB'), 'https://apps.apple.com/gb/app/gear-world/id6826229215');
  assert.equal(appStoreUrl('gr'), 'https://apps.apple.com/gr/app/gear-world/id6826229215');
  for (const cc of ['', 'DE', null, 'T1']) assert.equal(appStoreUrl(cc), 'https://apps.apple.com/gb/app/gear-world/id6826229215', String(cc));
  assert.deepEqual(appStoreSize('fr-FR'), [127, 40], 'Apple\'s French badge is wider');
  for (const l of ['en-GB', 'el-GR', 'sq-AL', 'de-DE']) assert.deepEqual(appStoreSize(l), [120, 40], l);
});

test('L218: the badge links to the app\'s page on Google Play, with the site in utm_source', () => {
  assert.equal(APP_PLAY_URL, 'https://play.google.com/store/apps/details?id=com.gearworldhub.app');
  assert.equal(appPlayUrl('TGW'), 'https://play.google.com/store/apps/details?id=com.gearworldhub.app&utm_source=gearworld-tgw&utm_medium=site&utm_campaign=app_bar');
  assert.equal(appPlayUrl('cgw'), 'https://play.google.com/store/apps/details?id=com.gearworldhub.app&utm_source=gearworld-cgw&utm_medium=site&utm_campaign=app_bar');
  assert.equal(appPlayUrl('a"b<c'), 'https://play.google.com/store/apps/details?id=com.gearworldhub.app&utm_source=gearworld-abc&utm_medium=site&utm_campaign=app_bar', 'only letters and digits from the code');
});

test('L218, L332: the row: the badges in English (the site script swaps the language), App Store first, the close button for the script, no inline style or script', () => {
  for (const s of SITES) {
    const site = config[s];
    const row = appBarHtml(site);
    const v = encodeURIComponent(site.assetVersion);
    assert.match(row, /^<div class="app-bar" data-app-bar>/, `${s}: no badges named: Google Play only (tools/layout-check.mjs)`);
    assert.ok(!row.includes('app-store'), s);
    assert.ok(row.includes(`<a class="app-badge app-badge-play" href="${appPlayUrl(site.code).replace(/&/g, '&amp;')}" target="_blank" rel="noopener" aria-label="Get it on Google Play">`), `${s}: the link`);
    assert.ok(row.includes(`<img src="/assets/app/google-play-en.png?v=${v}" data-app-badge data-langs="el de it es fr nl pl pt ro ru" alt="" width="646" height="250" decoding="async">`), `${s}: the English badge, versioned (L31)`);
    assert.ok(row.includes('<span class="app-name" translate="no">Gear World app</span> <span class="app-words">Search every Gear World from your phone.</span>'), `${s}: the words`);
    assert.ok(row.includes('<button type="button" class="app-close" data-app-close aria-label="Close" hidden>'), `${s}: the close button waits for the script`);
    assert.ok(!/style=|<script|on[a-z]+="/i.test(row), `${s}: CSP: no inline style, script or handler`);
    assert.ok(!/\bshop|\bcart\b|\bsale\b|\bdeals?\b|\bofficial\b|\bpartner|lowest price|% off|\bsave\b/i.test(row), `${s}: no L107 word`);
    // Every text of the row is in every dictionary (L24), and the site script can find it.
    const keys = [...translatableTexts(`<body>${row}</body>`)].sort();
    assert.deepEqual(keys, ['Close', 'Get it on Google Play', 'Search every Gear World from your phone.'], s);
    // Both badges (a computer in Greece): Apple's first, with the Greek App Store in the link.
    const both = appBarHtml(site, { apple: true, play: true }, 'GR');
    assert.match(both, /^<div class="app-bar" data-app-bar>/, s);
    assert.ok(both.includes(`<a class="app-badge app-badge-apple" href="https://apps.apple.com/gr/app/gear-world/id6826229215" target="_blank" rel="noopener" aria-label="Download on the App Store"><img src="/assets/app/app-store-en.svg?v=${v}" data-app-store data-langs="el de it es fr nl pl pt ro ru" alt="" width="120" height="40" decoding="async"></a>`), `${s}: Apple's English badge, versioned`);
    assert.ok(both.indexOf('app-badge-apple') < both.indexOf('app-badge-play'), `${s}: App Store first (Apple's rule)`);
    assert.ok(!/style=|<script|on[a-z]+="/i.test(both), `${s}: CSP`);
    const apple = appBarHtml(site, { apple: true, play: false }, 'GB');
    assert.ok(apple.includes('href="https://apps.apple.com/gb/app/gear-world/id6826229215"') && !apple.includes('google-play') && apple.startsWith('<div class="app-bar" data-app-bar>'), `${s}: an iPhone in the UK`);
    assert.equal(appBarHtml(site, { apple: false, play: false }, 'DE'), '', `${s}: no badge, no row`);
    const bothKeys = [...translatableTexts(`<body>${both}</body>`)].sort();
    assert.deepEqual(bothKeys, ['Close', 'Download on the App Store', 'Get it on Google Play', 'Search every Gear World from your phone.'], s);
    keys.push('Download on the App Store');
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const dict = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      for (const k of keys) {
        // Albanian shows Google's English badge, so its label is the badge's own English words (label in name, WCAG 2.5.3).
        // So does Apple's (Apple has no Albanian badge).
        if (f === 'sq-AL.json' && (k === 'Get it on Google Play' || k === 'Download on the App Store')) { assert.equal(dict[k], k, `${s}/${f}: the English badge's words`); continue; }
        assert.ok(dict[k] && dict[k] !== k, `${s}/${f}: ${k}`);
        if (k !== 'Close') assert.match(dict[k], /Google Play|Gear World|App Store/, `${s}/${f}: ${k} keeps the name`);
      }
    }
  }
  assert.equal(APP_BAR_TEXT, 'Search every Gear World from your phone.');
  assert.equal(APP_BADGE_LABEL, 'Get it on Google Play');
  assert.equal(APP_STORE_LABEL, 'Download on the App Store');
  // The words of Apple's own badge in each language (label in name, WCAG 2.5.3).
  const words = { 'el-GR': 'Λήψη στο App Store', 'de-DE': 'Laden im App Store', 'it-IT': 'Scarica su App Store', 'es-ES': 'Consíguelo en el App Store', 'fr-FR': 'Télécharger dans l’App Store', 'nl-NL': 'Download in de App Store', 'pl-PL': 'Pobierz w App Store', 'pt-PT': 'Descarregar na App Store', 'ro-RO': 'Descărcați de pe App Store', 'ru-RU': 'Загрузите в App Store' };
  for (const [f, w] of Object.entries(words)) assert.equal(JSON.parse(read(`sites/tgw/public/assets/i18n/${f}.json`))['Download on the App Store'], w, f);
});

test('L218: Google\'s own badge files, the same on every site, allowed in public/, and the master copy in TGW', () => {
  assert.deepEqual(APP_BADGE_FILES, ['en', ...APP_BADGE_LANGS]);
  assert.ok(!APP_BADGE_LANGS.includes('sq'), 'Albanian keeps English: Google\'s Albanian file has the old logo');
  for (const s of SITES) {
    const dir = `sites/${s}/public/assets/app`;
    assert.deepEqual(readdirSync(dir).sort(), [...APP_BADGE_FILES.map(l => `google-play-${l}.png`), ...APP_STORE_FILES.map(l => `app-store-${l}.svg`)].sort(), s);
    // Apple's own black badges (L332), unchanged SVG files from Apple's marketing tools: no script, no link, no outside file.
    for (const l of APP_STORE_FILES) {
      const f = `${dir}/app-store-${l}.svg`;
      const svg = read(f);
      assert.match(svg, /^<svg [^>]*viewBox="0 0 (119\.66407|126\.50751) 40"/, `${f}: Apple's badge`);
      assert.match(svg, /<title>Download_on_the_App_Store_Badge_[A-Z-]+_RGB_blk_[0-9A-Z_]+<\/title>/, `${f}: the black badge`);
      assert.ok(!/<script|href=|on[a-z]+=|<foreignObject|url\(/i.test(svg), `${f}: nothing active`);
      assert.equal(sha(f), sha(`sites/tgw/public/assets/app/app-store-${l}.svg`), `${f}: the same file as TGW (tools/theme-site.mjs)`);
    }
    assert.match(read(`sites/${s}/public-allowlist.txt`), /^assets\/app\/app-store-\*\.svg$/m, `${s}: allowlist (L04)`);
    for (const l of APP_BADGE_FILES) {
      const f = `${dir}/google-play-${l}.png`;
      const b = readFileSync(f);
      assert.equal(b.subarray(1, 4).toString(), 'PNG', f);
      assert.equal(b.readUInt32BE(16), 646, `${f}: width`);
      assert.equal(b.readUInt32BE(20), 250, `${f}: height`);
      assert.equal(sha(f), sha(`sites/tgw/public/assets/app/google-play-${l}.png`), `${f}: the same file as TGW (tools/theme-site.mjs)`);
    }
    assert.match(read(`sites/${s}/public-allowlist.txt`), /^assets\/app\/google-play-\*\.png$/m, `${s}: allowlist (L04)`);
  }
  assert.deepEqual(APP_STORE_FILES, APP_BADGE_FILES, 'Apple: the same languages (no Albanian badge either)');
  assert.match(read('sites/tgw/public/assets/app/app-store-en.svg'), /Badge_US-UK_RGB_blk/, 'English: Apple\'s US-UK badge');
  assert.match(read('sites/tgw/public/assets/app/app-store-el.svg'), /Badge_GR_RGB_blk/, 'Greek: Apple\'s Greek badge');
  assert.match(read('sites/tgw/public/assets/app/app-store-fr.svg'), /viewBox="0 0 126\.50751 40"/, 'French: the wider one');
  // The English file is the one Google serves for "en" (its own palette PNG, 4,904 bytes).
  assert.equal(readFileSync('sites/tgw/public/assets/app/google-play-en.png').length, 4904);
});

test('L218: the row goes right after the hero buttons, once, and the answer is the visitor\'s only', async () => {
  const site = config.tgw;
  const home = '<!doctype html><html><body><header class="masthead"></header><main><section class="hero"><div class="hero-inner"><p class="hero-actions">\n  <a class="btn btn-gold" href="#cats-h">Browse by category</a>\n</p><p class="hero-facts">x</p></div></section></main></body></html>';
  const page = cc => new Response(home, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cc } });
  const row = appBarHtml(site);
  const res = await withAppBar(page('public, max-age=300'), row);
  const text = await res.text();
  assert.equal(text.split('data-app-bar').length, 2, 'once');
  assert.ok(text.includes(`Browse by category</a>\n</p>${row}<p class="hero-facts">`), 'after the buttons, before the facts');
  assert.equal(res.headers.get('Cache-Control'), 'private, max-age=60');
  assert.equal((await withAppBar(page('no-store'), row)).headers.get('Cache-Control'), 'no-store', 'no-store stays');
  const plain = new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });
  assert.equal(await withAppBar(plain, row), plain, 'only HTML');
  const noButtons = await (await withAppBar(new Response('<html><body><main>x</main></body></html>', { headers: { 'Content-Type': 'text/html' } }), row)).text();
  assert.ok(!noButtons.includes('data-app-bar'), 'a page without hero buttons: nothing');
});

function memD1(schema) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: 0 } })
  });
  return { prepare: t => stmt(t), batch: async list => Promise.all(list.map(s => s.all())) };
}

test('L218, L332: the Worker adds the row to the home page for GB, GR, CY, PL, US (and Google), not elsewhere, App Store on an iPhone only in GB and GR, never in the cached copy', async () => {
  const schema = readdirSync('sites/agw/migrations').sort().map(f => read(`sites/agw/migrations/${f}`)).join('\n');
  const DB = memD1(schema + '\n' + read('tests/fixtures/agw-seed.sql'));
  const env = { DB, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } };
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { store.set(key.url, res); }
  } };
  const worker = createWorker(config.agw);
  const get = async (path, country, ua = ANDROID, headers = {}) => {
    const req = new Request(`https://cargearworld.com${path}`, { headers: { 'User-Agent': ua, ...headers } });
    if (country) Object.defineProperty(req, 'cf', { value: { country } });
    const res = await worker.fetch(req, env, { waitUntil: p => p });
    return { res, text: await res.text() };
  };
  const has = t => t.includes('data-app-bar');
  try {
    for (const cc of ['GB', 'GR', 'CY', 'PL', 'US']) {
      const r = await get('/', cc);
      assert.equal(r.res.status, 200, cc);
      assert.ok(has(r.text), `${cc}: the row`);
      assert.equal(r.text.split('data-app-bar').length, 2, `${cc}: once`);
      assert.ok(/<p class="hero-actions">[\s\S]*?<\/p><div class="app-bar" data-app-bar>/.test(r.text), `${cc}: right after the hero buttons`);
      assert.ok(!r.text.includes('app-store-en.svg'), `${cc}: Android: no App Store badge`);
      assert.ok(r.text.includes('utm_source=gearworld-agw'), `${cc}: the site in utm_source`);
      assert.equal(r.res.headers.get('Cache-Control').split(',')[0], 'private', `${cc}: the visitor's only`);
      assert.ok(has((await get('/?lang=el-GR', cc)).text), `${cc}: with ?lang= too`);
    }
    for (const cc of ['DE', 'FR', 'IE', 'NL', '']) assert.ok(!has((await get('/', cc)).text), `${cc || 'unknown'}: no row`);
    for (const ua of [IPHONE, IPAD]) {
      for (const [cc, store] of [['GB', 'gb'], ['GR', 'gr']]) {
        const r = (await get('/', cc, ua)).text;
        assert.ok(has(r) && r.includes(`href="https://apps.apple.com/${store}/app/gear-world/id6826229215"`), `${cc} ${ua}: the App Store row`);
        assert.ok(!r.includes('google-play-en.png') && !r.includes('play.google.com/store/apps/details?id=com.gearworldhub.app&amp;utm'), `${cc}: no Google Play on an iPhone or iPad`);
      }
      for (const cc of ['CY', 'PL', 'US']) assert.ok(!has((await get('/', cc, ua)).text), `${cc}: no row on an iPhone or iPad (no App Store there)`);
    }
    const computer = (await get('/', 'GB', DESKTOP)).text;
    assert.ok(has(computer) && computer.includes('app-store-en.svg') && computer.includes('google-play-en.png'), 'a computer in the UK: both badges');
    assert.ok(computer.indexOf('app-store-en.svg') < computer.indexOf('google-play-en.png'), 'App Store first');
    assert.ok(has((await get('/', 'DE', GOOGLEBOT)).text), 'Google\'s crawler counts as the UK (L107)');
    assert.ok(has((await get('/', 'DE', 'GearWorldQA-bot/1.0 (+read-only check)', { 'X-GW-QA-Country': 'GR' })).text), 'the network\'s checks as Greece (L158)');
    for (const path of ['/search?q=car', '/about/', '/category/no-such-category/']) assert.ok(!has((await get(path, 'GB')).text), `${path}: only the home page`);
    assert.ok(store.size > 0, 'pages were cached');
    for (const res of store.values()) assert.ok(!has(await res.clone().text()), 'the cached copies: never');
    assert.ok(!has((await get('/', 'GB', IPHONE)).text.replace(/data-app-bar/, '')), 'the row once on an iPhone, even after the page was cached');
  } finally {
    globalThis.caches = before;
  }
});

// The site script part, run alone: the badge in the visitor's language, the close remembered, nothing on an iPad that
// says "Macintosh".
function appScript({ lang = 'en-GB', stored = {}, ua = ANDROID, touch = 5, withBar = true, apple = false, play = true } = {}) {
  const js = read('sites/tgw/public/assets/site.js');
  const start = js.indexOf('  function setupAppBar() {');
  const end = js.indexOf('\n  }\n', start) + 4;
  const part = js.slice(start, end);
  assert.ok(start > 0 && part.length < 2000, 'found in site.js');
  const removed = [];
  const dropped = [];
  const listeners = {};
  const close = { hidden: true, addEventListener: (type, fn) => { listeners[type] = fn; } };
  const bar = { parentNode: { removeChild: b => removed.push(b) }, removeChild: c => dropped.push(c), querySelector: q => (q === '[data-app-badge]' ? (play ? img : null) : q === '[data-app-store]' ? (apple ? store : null) : q === '[data-app-close]' ? close : null) };
  const link = { parentNode: bar, name: 'google-play-link' };
  const img = { src: '/assets/app/google-play-en.png?v=1', parentNode: link, getAttribute: n => (n === 'src' ? img.src : n === 'data-langs' ? APP_BADGE_LANGS.join(' ') : null) };
  const store = { src: '/assets/app/app-store-en.svg?v=1', getAttribute: n => (n === 'src' ? store.src : n === 'data-langs' ? APP_BADGE_LANGS.join(' ') : null) };
  const saved = new Map(Object.entries(stored));
  const ctx = {
    wantedLanguage: () => lang,
    navigator: { userAgent: ua, maxTouchPoints: touch },
    document: { querySelector: q => (q === '[data-app-bar]' && withBar ? bar : null) },
    read: (k, fallback) => (saved.has(k) ? saved.get(k) : fallback),
    write: (k, v) => saved.set(k, v)
  };
  vm.runInNewContext(`${part}\nsetupAppBar();`, ctx);
  return { img, apple: store, close, removed, dropped, store: saved, click: () => listeners.click && listeners.click() };
}

test('L218: the site script: the badge in the visitor\'s language, the close button remembered, no badge on an iPad', () => {
  assert.equal(appScript({ lang: 'el-GR' }).img.src, '/assets/app/google-play-el.png?v=1');
  assert.equal(appScript({ lang: 'pt-PT' }).img.src, '/assets/app/google-play-pt.png?v=1');
  assert.equal(appScript({ lang: 'pl-PL' }).img.src, '/assets/app/google-play-pl.png?v=1');
  assert.equal(appScript({ lang: 'sq-AL' }).img.src, '/assets/app/google-play-en.png?v=1', 'Albanian: English');
  assert.equal(appScript({ lang: 'en-GB' }).img.src, '/assets/app/google-play-en.png?v=1');
  const shown = appScript();
  assert.equal(shown.close.hidden, false, 'the close button shows with the script');
  assert.equal(shown.removed.length, 0);
  shown.click();
  assert.equal(shown.removed.length, 1, 'closed');
  assert.equal(shown.store.get('app-bar'), 'closed', 'remembered');
  assert.equal(appScript({ stored: { 'app-bar': 'closed' } }).removed.length, 1, 'closed before: gone');
  const ipad = appScript({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15', touch: 5 });
  assert.equal(ipad.removed.length, 1, 'an iPad that asks for desktop pages: gone');
  assert.equal(appScript({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', touch: 0 }).removed.length, 0, 'a Mac: shown');
  assert.doesNotThrow(() => appScript({ withBar: false }), 'a page without the row');
  // L332: Apple's badge in the visitor's language too, and on an iPad that asks for desktop pages only Google Play goes.
  const both = appScript({ lang: 'el-GR', apple: true, ua: DESKTOP, touch: 0 });
  assert.equal(both.apple.src, '/assets/app/app-store-el.svg?v=1');
  assert.equal(both.img.src, '/assets/app/google-play-el.png?v=1');
  assert.equal(appScript({ lang: 'fr-FR', apple: true }).apple.src, '/assets/app/app-store-fr.svg?v=1');
  assert.equal(appScript({ lang: 'sq-AL', apple: true }).apple.src, '/assets/app/app-store-en.svg?v=1', 'Albanian: English');
  const ipadBoth = appScript({ lang: 'el-GR', apple: true, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', touch: 5 });
  assert.equal(ipadBoth.removed.length, 0, 'an iPad with the App Store badge: the row stays');
  assert.deepEqual(ipadBoth.dropped.map(x => x.name), ['google-play-link'], 'but without Google Play');
  assert.equal(ipadBoth.apple.src, '/assets/app/app-store-el.svg?v=1');
  assert.equal(ipadBoth.close.hidden, false);
  const iphone = appScript({ apple: true, play: false, ua: IPHONE, touch: 5 });
  assert.equal(iphone.removed.length + iphone.dropped.length, 0, 'an iPhone: the App Store row as it came');
  assert.equal(appScript({ apple: true, stored: { 'app-bar': 'closed' } }).removed.length, 1, 'closed before: gone, App Store too');
  const js = read('sites/tgw/public/assets/site.js');
  assert.match(js, /\n {2}setupAppBar\(\);\n {2}setupGallery\(\);\n\n {2}\/\/ Language first/, 'at once, before the dictionary loads: a closed row never shows (review P3)');
  assert.ok(!/loadLanguage\(\)\.then\(function \(\) \{[^}]*setupAppBar/.test(js), 'not again after the language');
  for (const s of SITES) assert.equal(read(`sites/${s}/public/assets/site.js`), js, `${s}: the same site.js`);
});

test('L218: the stylesheet of every site has the row, after the hero buttons on a phone (L30)', () => {
  for (const s of SITES) {
    const css = read(`sites/${s}/public/assets/site.css`);
    assert.match(css, /\.app-bar \{ display: flex;/, s);
    assert.match(css, /\.app-close \{[^}]*width: 44px; height: 44px;/, `${s}: a 44 px close button`);
    assert.match(css, /\.app-close\[hidden\] \{ display: none; \}/, s);
    assert.match(css, /\.app-bar \.app-badge-apple img \{ height: 40px; \}/, `${s}: Apple's badge 40 px, also on a phone (L332)`);
    const phone = css.slice(css.indexOf('@media (max-width: 699px)'));
    assert.match(phone, /\.hero-actions \{ order: 2;[\s\S]*?\.app-bar \{ order: 2; gap: 10px 12px;/, `${s}: on a phone, right after the buttons, with Google's clear space (a quarter of the badge)`);
  }
});

test('L218: the cookies page of every site names the browser storage of a closed app row, in every dictionary', async () => {
  const { infoPage } = await import('../../src/pages/info.js');
  const K = "If you close the Gear World app row on the home page, your browser's local storage remembers it, so the row does not come back. This is not a cookie and is not sent to us.";
  assert.match(read('src/pages/info.js'), /const UPDATED = '(23 November 2026';\nconst UPDATED_ISO = '2026-11-23|2 December 2026';\nconst UPDATED_ISO = '2026-12-02|5 December 2026';\nconst UPDATED_ISO = '2026-12-05|11 December 2026';\nconst UPDATED_ISO = '2026-12-11)';/, 'a new date on the legal pages (then L235, the Yadore box)');
  for (const s of SITES) {
    const html = infoPage(config[s], '/cookies/');
    assert.ok(String(html).includes(`<p>${K.replace(/'/g, '&#39;')}</p>`) || String(html).includes(`<p>${K}</p>`), `${s}: the line`);
    for (const f of readdirSync(`sites/${s}/public/assets/i18n`)) {
      const dict = JSON.parse(read(`sites/${s}/public/assets/i18n/${f}`));
      assert.ok(dict[K] && dict[K] !== K && dict[K].includes('Gear World'), `${s}/${f}`);
    }
  }
  const tool = read('tools/layout-check.mjs');
  assert.match(tool, /appBarHtml\(\{ code, assetVersion: v \}\)/, 'tools/layout-check.mjs measures the first screen with the app row too');
  assert.ok(tool.includes("check(fold.app, `${label}: the app row is on the page, right after the hero buttons (L218)`);"), 'and checks that the row is really there');
});

// ---------------- gearworldgroup.com (owner, 22 Nov 2026: "yes", on the Group and Mega Stores too) ----------------
import { groupPage, createGroupWorker } from '../../src/group.js';
import { appBadgeFile } from '../../src/lib/app.js';
import groupSite from '../../sites/group/site.config.js';

const GROUP_STATS = { products: 100, retailers: 2, sitesCounted: 1, ukProducts: 100, countries: { GB: { products: 100, retailers: 2, sites: [] } } };
const groupRow = page => (page.match(/<div class="app-bar"( data-play-only)?>[\s\S]*?<\/div>/) || [''])[0];

test('L218, L332 Group: the English badges in the hero, before the facts, each for its store\'s countries, App Store first', () => {
  for (const cc of APP_COUNTRIES) {
    const page = groupPage(groupSite, GROUP_STATS, cc, DESKTOP);
    const row = groupRow(page);
    assert.ok(row, cc);
    const at = page.indexOf('<div class="app-bar');
    assert.ok(page.lastIndexOf('<p class="lede">') < at && at < page.indexOf('<ul class="facts">'), `${cc}: after the text, before the facts (near the top on a phone)`);
    assert.ok(at < page.indexOf('</div></section>'), `${cc}: in the hero`);
    assert.ok(row.includes(`href="${APP_PLAY_URL}&amp;utm_source=gearworld-group&amp;utm_medium=site&amp;utm_campaign=app_bar"`), `${cc}: the link with utm`);
    assert.ok(row.includes(`src="/assets/app/google-play-en.png?v=${groupSite.assetVersion}"`), `${cc}: Google's English badge`);
    assert.ok(row.includes('aria-label="Get it on Google Play"') && row.includes('width="646" height="250"'), cc);
    assert.ok(row.includes(APP_BAR_TEXT) && row.includes('<span class="app-name" translate="no">Gear World app</span>'), cc);
    assert.ok(!row.includes('<button') && !/<script/.test(page), `${cc}: no close button, the page has no script`);
    const apple = APP_STORE_COUNTRIES.includes(cc);
    assert.equal(row.includes(`<a class="app-badge app-badge-apple" href="https://apps.apple.com/${cc.toLowerCase()}/app/gear-world/id6826229215" target="_blank" rel="noopener" aria-label="Download on the App Store"><img src="/assets/app/app-store-en.svg?v=${groupSite.assetVersion}" alt="" width="120" height="40" decoding="async"></a>`), apple, `${cc}: App Store ${apple}`);
    assert.equal(row.startsWith('<div class="app-bar" data-play-only>'), !apple, cc);
    if (apple) assert.ok(row.indexOf('app-badge-apple') < row.indexOf('app-badge-play'), `${cc}: App Store first`);
  }
  for (const cc of ['DE', 'FR', 'IE', 'NL', 'XX', '']) assert.ok(!groupRow(groupPage(groupSite, GROUP_STATS, cc, DESKTOP)), `no row from ${cc || 'no country'}`);
  for (const ua of [IPHONE, IPAD]) {
    const gb = groupRow(groupPage(groupSite, GROUP_STATS, 'GB', ua));
    assert.ok(gb.includes('app-badge-apple') && !gb.includes('google-play'), 'an iPhone or iPad in the UK: App Store only');
    assert.ok(!groupRow(groupPage(groupSite, GROUP_STATS, 'US', ua)), 'an iPhone in the US: no row (no App Store there)');
  }
  const android = groupRow(groupPage(groupSite, GROUP_STATS, 'GB', ANDROID));
  assert.ok(android.includes('google-play') && !android.includes('app-store'), 'Android in the UK: Google Play only');
});

test('L218 Group Worker: the row from the visitor\'s country and browser, the home page stays private; the files and CSS', async () => {
  const w = createGroupWorker({ ...groupSite, sites: [] });
  const home = async (cc, ua) => {
    const req = new Request('https://gearworldgroup.com/', { headers: { 'user-agent': ua } });
    Object.defineProperty(req, 'cf', { value: { country: cc } });
    const res = await w.fetch(req, {}, {});
    return { cache: res.headers.get('cache-control'), text: await res.text() };
  };
  for (const [cc, ua, want] of [['GB', DESKTOP, true], ['US', ANDROID, true], ['PL', DESKTOP, true], ['DE', DESKTOP, false], ['GB', IPHONE, true], ['US', IPHONE, false]]) {
    const r = await home(cc, ua);
    assert.equal(r.cache, 'private, max-age=60', cc);
    assert.equal(r.text.includes('class="app-bar"'), want, `${cc} ${want}`);
  }
  assert.equal(sha('sites/group/public/assets/app/google-play-en.png'), sha('sites/tgw/public/assets/app/google-play-en.png'), 'the same Google file as the sites');
  assert.ok(read('sites/group/public-allowlist.txt').split('\n').includes('assets/app/google-play-en.png'));
  assert.equal(sha('sites/group/public/assets/app/app-store-en.svg'), sha('sites/tgw/public/assets/app/app-store-en.svg'), 'the same Apple file as the sites');
  assert.ok(read('sites/group/public-allowlist.txt').split('\n').includes('assets/app/app-store-en.svg'));
  assert.equal(groupSite.assetVersion, '2026-12-17-group-13', 'a new asset version for the new CSS (L31, L332)');
  const css = read('sites/group/public/assets/group.css');
  assert.match(css, /\.app-bar \{ display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin: 22px 0 0; \}/, 'clear space of a quarter of the badge height (60px / 4 = 15px)');
  assert.match(css, /\.app-badge img \{ display: block; height: 60px; width: auto; \}/);
  assert.match(css, /\.app-bar \.app-badge-apple img \{ height: 40px; \}/, 'Apple\'s badge 40 px (L332)');
  assert.match(css, /@supports \(-webkit-touch-callout: none\) \{ \.app-badge-play, \.app-bar\[data-play-only\] \{ display: none; \} \}/, 'an iPad that asks for desktop pages: no Google Play, no row without the App Store');
  assert.match(read('src/group.js'), /sets no advertising, analytics or tracking cookies and stores nothing on your device/, 'still true: no close button, nothing stored');
  assert.ok(read('tools/group-site.ps1').includes(`if ($r.Content.Contains('class="app-bar"'))`), 'the Group tool looks for the row after the deploy');
});

test('L218: the badge file for a page language (Albanian and the rest: English)', () => {
  for (const l of APP_BADGE_LANGS) assert.equal(appBadgeFile(`${l}-XX`), l);
  for (const l of ['en-GB', 'sq-AL', 'sq', '', null, 'tr-TR']) assert.equal(appBadgeFile(l), 'en', String(l));
  assert.equal(appBadgeFile('EL-gr'), 'el');
});
