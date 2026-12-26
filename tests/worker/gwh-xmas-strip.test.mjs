// The Hub's Christmas strip (chat 1, 7 Dec 2026, lessons L286; the sites' strip is L284): the dates of /christmas-delivery/,
// only for a country with a date still to come, never Greece or Cyprus, 9-24 Dec 2026, never on /christmas-delivery/
// itself, after the page cache, in the visitor's language with a × that remembers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import {
  HUB_XMAS_DATES, HUB_XMAS_COUNTRIES, HUB_XMAS_NO_STRIP, HUB_XMAS_FROM, HUB_XMAS_UNTIL, HUB_XMAS_MARKUP,
  hubXmasDates, hubXmasStripHtml, withXmasStrip
} from '../../sites/gwh/worker.js';

const read = f => readFileSync(f, 'utf8');
const at = s => Date.parse(s);
const TEXTS = [
  "Christmas delivery to {0}: Royal Mail's last posting date is {1}. Check the retailer's own dates.",
  "Christmas delivery in the UK: Royal Mail's last posting date is {0}. Check the retailer's own dates.",
  "Christmas delivery in the UK: Royal Mail's last posting dates are {0} to {1}. Check the retailer's own dates."
];

test('the dates are the ones of the Hub page, country by country, and the same as the sites\' strip', async () => {
  const page = read('sites/gwh/public/christmas-delivery/index.html');
  const sections = [...page.matchAll(/<section class="gd-group xd-country" id="xd-[a-z]{2}" data-country="([A-Z]{2})"([\s\S]*?)<\/section>/g)];
  assert.ok(sections.length >= 10);
  assert.deepEqual(sections.map(s => s[1]), HUB_XMAS_COUNTRIES, 'the same countries, in the same order');
  for (const [, cc, body] of sections) {
    const dates = [...body.matchAll(/data-end="(\d{4}-\d\d-\d\d)"/g)].map(m => m[1]);
    assert.deepEqual(HUB_XMAS_DATES[cc] || [], dates, cc);
  }
  // The sites' strip (src/lib/xmas-strip.js) is on the sites' branch until ALL UPDATES joins them: then both must agree.
  if (existsSync('src/lib/xmas-strip.js')) {
    const s = await import('../../src/lib/xmas-strip.js');
    assert.deepEqual(s.XMAS_DATES, HUB_XMAS_DATES);
    assert.deepEqual(s.XMAS_COUNTRIES, HUB_XMAS_COUNTRIES);
    assert.deepEqual(s.XMAS_NO_STRIP, HUB_XMAS_NO_STRIP);
    assert.equal(s.XMAS_FROM, HUB_XMAS_FROM);
    assert.equal(s.XMAS_UNTIL, HUB_XMAS_UNTIL);
    assert.deepEqual(s.XMAS_TEXTS, TEXTS);
  }
});

test('only with a date still to come, from 9 to 24 Dec 2026 (London), never Greece or Cyprus', () => {
  assert.equal(hubXmasStripHtml('GB', at('2026-12-08T23:59:59Z')), '', 'not before 9 Dec');
  assert.equal(hubXmasStripHtml('GB', at('2026-12-25T00:00:00Z')), '', 'not from 25 Dec');
  assert.equal(hubXmasStripHtml('GR', at('2026-12-09T10:00:00Z')), '', 'Greece: never the Royal Mail date from the UK');
  assert.equal(hubXmasStripHtml('CY', at('2026-12-10T10:00:00Z')), '');
  assert.equal(hubXmasStripHtml('NO', at('2026-12-10T10:00:00Z')), '', 'a country without dates: no plain line');
  assert.equal(hubXmasStripHtml('IT', at('2026-12-10T10:00:00Z')), '', 'a section without dates: nothing');
  const gb = hubXmasStripHtml('GB', at('2026-12-10T10:00:00Z'));
  assert.ok(gb.includes('data-cc="GB" data-d0="2026-12-18" data-d1="2026-12-23"'));
  assert.ok(gb.includes('Christmas delivery in the UK: Royal Mail&#39;s last posting dates are 18 Dec 2026 to 23 Dec 2026. Check the retailer&#39;s own dates.'));
  const lastUk = hubXmasStripHtml('GB', at('2026-12-23T23:59:00Z'));
  assert.ok(lastUk.includes('posting date is 23 Dec 2026.') && !lastUk.includes('data-d1'), 'one date left: the single text');
  assert.equal(hubXmasStripHtml('GB', at('2026-12-24T00:00:00Z')), '', 'all UK dates passed');
  const ie = hubXmasStripHtml('IE', at('2026-12-15T23:00:00Z'));
  assert.ok(ie.includes('Christmas delivery to Ireland: Royal Mail&#39;s last posting date is 15 Dec 2026.'), 'a date counts until the end of its day');
  assert.equal(hubXmasStripHtml('IE', at('2026-12-16T00:00:00Z')), '');
  assert.deepEqual(hubXmasDates('GB', at('2026-12-19T12:00:00Z')), ['2026-12-19', '2026-12-21', '2026-12-23']);
});

test('the strip: the Hub page with utm_campaign=xmas-delivery and #c-<country>, still, closable, no L107 words', () => {
  const html = hubXmasStripHtml('IE', at('2026-12-10T10:00:00Z'));
  assert.match(html, /^<!--GWH-XMAS--><link rel="stylesheet" href="\/xmas-strip\.css\?v=20261209-x1"><div class="gwh-xmas" data-gwh-xmas data-cc="IE" data-d0="2026-12-15" role="note">/);
  assert.ok(html.includes('href="/christmas-delivery/?utm_source=gwh&amp;utm_medium=strip&amp;utm_campaign=xmas-delivery#c-ie"'));
  assert.ok(html.includes('<button type="button" class="gwh-xmas-close" data-gwh-xmas-close aria-label="Close" hidden>'));
  assert.ok(html.endsWith('<script src="/xmas-strip.js?v=20261209-x1" defer></script><!--/GWH-XMAS-->'));
  assert.ok(!/\/(out|go)\//.test(html));
  const words = html.replace(/<[^>]+>/g, ' ');
  assert.ok(!/\b(shop|shopping|cart|buy now|sale|deals?|free delivery|we deliver|official|partner|lowest price|% off)\b/i.test(words), words);
  assert.equal(html.replace(HUB_XMAS_MARKUP, ''), '', 'the checks of live-baseline.txt can take it out whole');
});

const page = '<!doctype html><html lang="en"><head><title>Hub</title></head><body class="gwh2"><header class="site-header"></header></body></html>';
const answer = (type = 'text/html; charset=utf-8') => new Response(page, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=300' } });
const request = (path, { country = 'GB', ua = 'Mozilla/5.0 test', method = 'GET', qa = '' } = {}) => {
  const headers = { 'User-Agent': ua };
  if (qa) headers['X-GW-QA-Country'] = qa;
  const r = new Request(`https://gearworldhub.com${path}`, { method, headers });
  if (country) Object.defineProperty(r, 'cf', { value: { country } });
  return r;
};

test('withXmasStrip: the first thing in <body>, private, on every Hub page but /christmas-delivery/, never on JSON or POST', async () => {
  const day = at('2026-12-10T10:00:00Z');
  const home = await withXmasStrip(request('/', { country: 'IE' }), answer(), day);
  const text = await home.text();
  assert.ok(text.startsWith('<!doctype html><html lang="en"><head><title>Hub</title></head><body class="gwh2"><!--GWH-XMAS-->'));
  assert.ok(text.includes('<!--/GWH-XMAS--><header class="site-header">'));
  assert.equal(home.headers.get('Cache-Control'), 'private, max-age=60');
  assert.equal(text.replace(HUB_XMAS_MARKUP, ''), page, 'without the strip: the page byte for byte (live-baseline.txt, L156)');
  for (const path of ['/guides/christmas-gifts-for-her/', '/stores/', '/about/', '/black-friday/', '/my-list/']) {
    assert.ok((await (await withXmasStrip(request(path), answer(), day)).text()).includes('data-gwh-xmas'), path);
  }
  for (const path of ['/christmas-delivery/', '/christmas-delivery/index.html']) {
    assert.equal(await (await withXmasStrip(request(path), answer(), day)).text(), page, `${path}: the page itself has the dates`);
  }
  const json = answer('application/json');
  assert.equal(await withXmasStrip(request('/api/picks'), json, day), json);
  const post = answer();
  assert.equal(await withXmasStrip(request('/', { method: 'POST' }), post, day), post);
  assert.ok(!(await (await withXmasStrip(request('/', { country: 'GR' }), answer(), day)).text()).includes('GWH-XMAS'), 'Greece: none');
  const bot = await (await withXmasStrip(request('/', { country: 'US', ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }), answer(), day)).text();
  assert.ok(bot.includes('data-cc="GB"'), 'Google\'s crawlers count as the UK');
  const qa = await (await withXmasStrip(request('/', { country: 'US', ua: 'GearWorldQA-bot/1.0 (+read-only check)', qa: 'DE' }), answer(), day)).text();
  assert.ok(qa.includes('data-cc="DE"'), 'the network\'s checks name their country (L158)');
  const old = answer();
  assert.equal(await withXmasStrip(request('/'), old, at('2026-12-26T10:00:00Z')), old, 'after Christmas: the answer as it was');
});

test('the Worker adds it on every answer, after the stored copy, and the deploy tools take it out before comparing', () => {
  const worker = read('sites/gwh/worker.js');
  assert.match(worker, /await withXmasStrip\(request, await withCountryBar\(request,/);
  assert.match(worker, /export async function withXmasStrip\(request, response, at = hubXmasClock\(\)\)/, 'the Worker\'s day, fixed in the tests');
  for (const tool of ['gwh-hub-v2', 'gwh-photo', 'gwh-search-labels', 'gwh-mailerlite', 'poster-setup']) {
    assert.ok(read(`tools/${tool}.ps1`).includes("$clean = [regex]::Replace($clean, '<!--GWH-XMAS-->[\\s\\S]*?<!--/GWH-XMAS-->', '')"), tool);
  }
  const allow = read('sites/gwh/public-allowlist.txt').split(/\r?\n/);
  assert.ok(allow.includes('xmas-strip.js') && allow.includes('xmas-strip.css'));
  const css = read('sites/gwh/public/xmas-strip.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/animation|transition|blink/.test(css), 'still: no movement');
  assert.ok(!/#(?:[0-9a-f]{3}){1,2}\b/i.test(css.replace(/#(fbf3dc|14213d|e3cf8e|1d4ed8|c9b16a)\b/gi, '')), 'only gold, dark blue and blue (L35)');
  assert.match(read('docs/LESSONS.md'), /^\| L286 \|/m);
});

// A small page for xmas-strip.js: the strip element, localStorage, <html data-country-lang>, window events.
function runScript({ cc = 'GB', d0 = '2026-12-18', d1 = '2026-12-23', storage = {}, countryLang = '', locale = '' } = {}) {
  const listeners = {};
  const attrs = { 'data-cc': cc, 'data-d0': d0 };
  if (d1) attrs['data-d1'] = d1;
  const textEl = { textContent: 'English' };
  const close = { hidden: true, attrs: { 'aria-label': 'Close' }, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.click = f; } };
  const strip = {
    attrs, removed: false,
    getAttribute: k => (k in attrs ? attrs[k] : null),
    setAttribute(k, v) { attrs[k] = v; },
    querySelector: s => (s === '[data-gwh-xmas-text]' ? textEl : s === '[data-gwh-xmas-close]' ? close : null),
    parentNode: { removeChild() { strip.removed = true; strip.parentNode = null; } }
  };
  const store = { ...storage };
  const window = {
    addEventListener: (t, f) => { listeners[t] = f; },
    GWH_getLocale: locale ? () => locale : undefined
  };
  const context = {
    window,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { querySelector: s => (s === '[data-gwh-xmas]' ? strip : null), documentElement: { getAttribute: k => (k === 'data-country-lang' ? countryLang : null) } },
    Intl
  };
  vm.runInNewContext(read('sites/gwh/public/xmas-strip.js'), context);
  return { strip, textEl, close, store, listeners };
}

test('xmas-strip.js: the visitor\'s language, the country\'s name and dates in it, a × that remembers', () => {
  const en = runScript();
  assert.equal(en.textEl.textContent, "Christmas delivery in the UK: Royal Mail's last posting dates are 18 Dec 2026 to 23 Dec 2026. Check the retailer's own dates.");
  assert.equal(en.close.hidden, false, 'the × shows once the script runs');
  const el = runScript({ countryLang: 'el-GR' });
  assert.match(el.textEl.textContent, /^Παράδοση για τα Χριστούγεννα στο Ηνωμένο Βασίλειο: οι τελευταίες ημερομηνίες αποστολής της Royal Mail είναι 18 Δεκ 2026 έως 23 Δεκ 2026\./);
  assert.equal(el.close.attrs['aria-label'], 'Κλείσιμο');
  assert.equal(el.strip.attrs.lang, 'el-GR');
  const chosen = runScript({ cc: 'DE', d0: '2026-12-15', d1: '', countryLang: 'el-GR', storage: { 'gwh-language': 'de-DE', 'gwh-language-chosen': '1' } });
  assert.match(chosen.textEl.textContent, /^Lieferung bis Weihnachten \(Deutschland\): Der letzte Versandtag von Royal Mail ist der 15\. Dez\. 2026\./, 'the visitor\'s own choice first');
  const home = runScript({ cc: 'IE', d0: '2026-12-15', d1: '', locale: 'fr-FR' });
  assert.match(home.textEl.textContent, /^Livraison pour Noël \(Irlande\) : la dernière date d'envoi de Royal Mail est le 15 déc\. 2026\./, 'the home page\'s current language');
  home.listeners['gwh-language-change']({ detail: { locale: 'pl-PL' } });
  assert.match(home.textEl.textContent, /^Dostawa na święta \(Irlandia\): ostatni termin nadania Royal Mail to 15 gru 2026\./, 'follows the language menu');
  home.close.click();
  assert.equal(home.store['gwh-xmas-2026'], 'closed');
  assert.equal(home.strip.removed, true);
  const again = runScript({ storage: { 'gwh-xmas-2026': 'closed' } });
  assert.equal(again.strip.removed, true, 'closed once: gone in this browser');
  assert.equal(again.textEl.textContent, 'English');
});

test('xmas-strip.js: the 12 languages of the Hub, word for word the sites\' texts where this branch has them', () => {
  const js = read('sites/gwh/public/xmas-strip.js');
  const T = JSON.parse(`{${/var T = \{([\s\S]*?)\n  \};/.exec(js)[1].replace(/(\w+): \[/g, '"$1": [')}}`);
  const LOCALES = JSON.parse(/var LOCALES = (\[[^\]]+\]);/.exec(js)[1]);
  assert.deepEqual(LOCALES, ['en-GB', 'el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'sq-AL', 'ro-RO', 'ru-RU', 'pl-PL']);
  assert.deepEqual([T.one[0], T.uk[0], T.range[0]], TEXTS);
  for (const key of ['one', 'uk', 'range', 'close']) assert.equal(T[key].length, 12, key);
  for (let i = 1; i < 12; i++) {
    const dict = `sites/agw/public/assets/i18n/${LOCALES[i]}.json`;
    if (!existsSync(dict)) continue;
    const d = JSON.parse(read(dict));
    if (!(TEXTS[0] in d)) continue;
    assert.deepEqual([T.one[i], T.uk[i], T.range[i]], TEXTS.map(t => d[t]), LOCALES[i]);
    assert.equal(T.close[i], d.Close, LOCALES[i]);
  }
  for (const list of [T.one, T.range]) for (const t of list) assert.ok(t.includes('{0}') && t.includes('{1}'));
});

test('the whole Hub Worker on 10 Dec: the strip on the home page for the UK, none on /christmas-delivery/, none in Greece', async () => {
  const { default: hub, useHubXmasClock } = await import('../../sites/gwh/worker.js');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hub</title></head><body class="gwh2"><header class="site-header"><nav>menu</nav></header><main>search</main></body></html>';
  const env = { ASSETS: { fetch: async () => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' } }) } };
  const ask = async (path, country) => {
    const req = new Request(`https://gearworldhub.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } });
    Object.defineProperty(req, 'cf', { value: { country } });
    const r = await hub.fetch(req, env, { waitUntil: p => p });
    return { r, text: await r.text() };
  };
  try {
    useHubXmasClock(() => at('2026-12-10T10:00:00Z'));
    const uk = await ask('/', 'GB');
    assert.ok(uk.text.includes('<body class="gwh2"><!--GWH-XMAS-->'), 'right after <body>');
    assert.ok(uk.text.includes('data-cc="GB"'));
    assert.equal(uk.r.headers.get('Cache-Control'), 'private, max-age=60');
    assert.ok(!(await ask('/', 'GR')).text.includes('GWH-XMAS'));
    useHubXmasClock(() => at('2026-12-25T00:00:00Z'));
    assert.ok(!(await ask('/', 'GB')).text.includes('GWH-XMAS'), '25 Dec: gone by itself');
  } finally {
    useHubXmasClock(() => Date.parse('2026-10-21T12:00:00Z'));
  }
});
