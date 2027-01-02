// Lessons L255 (Manager, 30 Nov 2026): Polish on the Hub, the 12th language (the 13 sites have had it since L162).
// "Polski" in the language menu after Русский; a visitor from Poland without a choice of their own gets the home page
// and /about/ in Polish (L175); a Polish sign-up keeps pl-PL; the legal pages in Polish (L176). Every Polish text of the
// Hub keeps the rules of the sites' Polish (polish.test.mjs): no price drops or earlier prices (L107), no partner or
// "our shop" words (L103), the names as they are, the same {placeholders}.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { HUB_LOCALES, countryLanguage } from '../../sites/gwh/worker.js';
import { HUB_LANGUAGES } from '../../tools/gwh-deals.mjs';

const PUB = 'sites/gwh/public';
const read = f => readFileSync(f, 'utf8');
const pub = f => read(`${PUB}/${f}`);
const LOCALES = ['en-GB', 'el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'sq-AL', 'ro-RO', 'ru-RU', 'pl-PL'];
const PL = LOCALES.indexOf('pl-PL');
// The same patterns as polish.test.mjs (the sites' Polish).
const PRICE_DROP = /obniżk|obniżon|przecen|spadek cen|była cena|poprzednia cena|(?<!nie )wcześniejsza cena|taniej o \d|oszczędzasz|oszczędź/i;
const PARTNER = /partnersk|partnerz|partnerów|zaufan|Kupuj według kategorii|nasz(e|ych|ymi|ym) sklep/i;
const NAMES = ['Gear World', 'Awin', 'CJ', 'Google', 'Cloudflare', 'MailerLite', 'Evangelos Kalogerakis', 'gearworldhub.com', 'Joybuy', 'Tooled Up', 'PCHUB.UK'];
const vars = s => (String(s).match(/\{[a-z]+\}/g) || []).sort().join(',');

// The text of the literal that starts at `from` ([...] or {...}), with strings and their braces skipped.
function literal(code, from) {
  const open = code[from];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    const c = code[i];
    if (c === '"' || c === "'" || c === '`') {
      for (i++; i < code.length && code[i] !== c; i++) if (code[i] === '\\') i++;
      continue;
    }
    if (c === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
    if (c === '[' || c === '{') depth++;
    if (c === ']' || c === '}') { depth--; if (depth === 0) return code.slice(from, i + 1); }
  }
  throw new Error('no end');
}
const evalLiteral = text => vm.runInNewContext(`(${text})`);
// key: [12 texts] of a script, in the order of LOCALES.
function rows(code, start = 0, end = code.length) {
  const out = {};
  const re = /\n\s+([A-Za-z0-9]+):\s*\[/g;
  re.lastIndex = start;
  let m;
  while ((m = re.exec(code)) && m.index < end) {
    const list = evalLiteral(literal(code, m.index + m[0].length - 1));
    if (list.length === LOCALES.length && list.every(s => typeof s === 'string')) out[m[1]] = list;
  }
  return out;
}
// The object of a language ("pl-PL": {...}) in a script.
function block(code, locale, after = 0) {
  const at = code.indexOf(`"${locale}": {`, after);
  assert.ok(at >= 0, `${locale} block`);
  return evalLiteral(literal(code, code.indexOf('{', at)));
}
const texts = v => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : Object.values(v).flatMap(texts));

function checkPolish(where, polish, english) {
  assert.ok(typeof polish === 'string' && polish.trim() === polish && polish.length > 0, `${where}: a text`);
  assert.doesNotMatch(polish, PRICE_DROP, `${where}: no price drop (L107): ${polish}`);
  assert.doesNotMatch(polish, PARTNER, `${where}: no partner or shop word (L103): ${polish}`);
  if (english !== undefined) {
    assert.equal(vars(polish), vars(english), `${where}: the same {placeholders}`);
    for (const name of NAMES) if (english.includes(name)) assert.ok(polish.includes(name), `${where}: "${name}" stays: ${polish}`);
  }
}

test('L255: one list of 12 languages, Polish last, in every script, the Worker, the newsletter and the deals tool', () => {
  for (const f of ['translations.js', 'hub-v2.js', 'gear-world-camera.js', 'about/about.js', 'legal/legal.js']) {
    const m = pub(f).match(/(?:const|var) LOCALES = (\[[^\]]+\])/);
    assert.ok(m, f);
    assert.deepEqual(JSON.parse(m[1].replace(/\s+/g, '')), LOCALES, f);
  }
  assert.deepEqual(HUB_LOCALES, LOCALES, 'worker.js HUB_LOCALES');
  assert.equal(countryLanguage('PL'), 'pl-PL', 'a visitor from Poland gets Polish (L175)');
  assert.deepEqual(HUB_LANGUAGES, LOCALES.slice(1), 'tools/gwh-deals.mjs: the campaign names in the 11 other languages');
  assert.match(read('sites/gwh/mailerlite.js'), /const LOCALES = new Set\(\["en-GB", "el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "ru-RU", "pl-PL"\]\);/);
  const worker = read('sites/gwh/worker.js');
  const allowed = worker.slice(worker.indexOf('const allowedLocales = new Set(['), worker.indexOf(']);', worker.indexOf('const allowedLocales = new Set([')));
  assert.deepEqual([...allowed.matchAll(/"([a-z]{2}-[A-Z]{2})"/g)].map(m => m[1]), LOCALES, '/api/newsletter keeps pl-PL');
  assert.ok(!/no Polish on the Hub/.test(worker));
  const html = pub('index.html');
  const options = [...html.matchAll(/<option value="([a-z]{2}-[A-Z]{2})">([^<]+)<\/option>/g)];
  assert.deepEqual(options.map(m => m[1]), LOCALES, 'the language menu, in the same order');
  assert.equal(options[PL][2], 'Polski');
  // A new ?v= for every script that changed (L31).
  // translations.js and gear-world-camera.js changed again on 7/12/2026 (L282: the title, the new card): a later ?v=.
  for (const f of ['translations.js', 'email-signup.js', 'gear-world-camera.js']) assert.ok(html.includes(`/${f}?v=20261201-pl1"`) || html.includes(`/${f}?v=20261218-sites1"`) || (f !== 'email-signup.js' && (html.includes(`/${f}?v=20261207-look1"`) || html.includes(`/${f}?v=20261210-gr1"`) || (f === 'translations.js' && html.includes(`/${f}?v=20261213-shop1"`)))), f);
  assert.ok(/\/hub-v2\.js\?v=(20261201-pl1|20261204-l275|20261205-q1|20261207-look1|20261206-light1|20261209-pc1|20261211-ph1|20261213-eur1|20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)"/.test(html), 'hub-v2.js: Polish, or a later version (L275)');
  assert.ok(pub('about/index.html').includes('/about/about.js?v=20261201-pl1"') || pub('about/index.html').includes('/about/about.js?v=20261210-gr1"') || pub('about/index.html').includes('/about/about.js?v=20261218-sites1"'), 'Polish, or a later version (L293, L336)');
});

test('L255: every Polish text of the home page, the camera and /about/, translated, with the rules of the sites\' Polish', () => {
  // Texts that are the same in Polish and English on purpose: names, and Google's English badge (no Polish file in play/).
  const SAME = new Set(['navWorlds', 'priceBetween', 'seasonHalloween', 'seasonBlackFriday', 'appBadge']);
  const tr = pub('translations.js');
  const S = rows(tr, tr.indexOf('const S = {'), tr.indexOf('let currentLocale'));
  const H = rows(pub('hub-v2.js'));
  const C = rows(pub('gear-world-camera.js'));
  const A = rows(pub('about/about.js'));
  assert.ok(Object.keys(S).length >= 80 && Object.keys(H).length >= 110 && Object.keys(C).length >= 15 && Object.keys(A).length === 6,
    `${Object.keys(S).length} ${Object.keys(H).length} ${Object.keys(C).length} ${Object.keys(A).length}`);
  for (const [file, list] of [['translations.js', S], ['hub-v2.js', H], ['gear-world-camera.js', C], ['about.js', A]]) {
    for (const [key, row] of Object.entries(list)) {
      checkPolish(`${file} ${key}`, row[PL], row[0]);
      if (!SAME.has(key)) assert.notEqual(row[PL], row[0], `${file} ${key}: translated`);
    }
  }
  assert.equal(H.appBadge[PL], 'Get it on Google Play', 'the English badge keeps its English words (WCAG 2.5.3)');
  assert.match(pub('hub-v2.js'), /appBadge: \["sq-AL", "pl-PL"\]/);
  assert.match(pub('hub-v2.js'), /const APP_BADGES = \["el", "de", "fr", "it", "es", "pt", "nl", "ro", "ru"\];/, 'no Polish badge file yet');
  // The meta description: 120-160 characters, no number (gwh-seo.test.mjs checks every language).
  assert.ok([...S.metaDesc[PL]].length >= 120 && [...S.metaDesc[PL]].length <= 160);
});

test('L255: the world cards, the sign-up box, the cookie banner and the deals in Polish', () => {
  const tr = pub('translations.js');
  const v2 = tr.indexOf('const V2 = {');
  const en = block(tr, 'en-GB', v2);
  const pl = block(tr, 'pl-PL', v2);
  assert.deepEqual(Object.keys(pl), Object.keys(en));
  assert.equal(pl.titles.length, 13);
  assert.equal(pl.descriptions.length, 13);
  assert.equal(pl.steps.length, en.steps.length);
  texts(pl).forEach((t, i) => checkPolish(`V2 pl-PL ${i}`, t, texts(en)[i]));
  for (const f of ['email-signup.js', 'analytics.js']) {
    const code = pub(f);
    const e = block(code, 'en-GB');
    const p = block(code, 'pl-PL');
    assert.deepEqual(Object.keys(p), Object.keys(e), f);
    for (const k of Object.keys(e)) {
      checkPolish(`${f} ${k}`, p[k], e[k]);
      assert.notEqual(p[k], e[k], `${f} ${k}: translated`);
    }
  }
  const deals = JSON.parse(pub('hub-deals.json')).deals;
  for (const d of deals) if (d.campaignNames && d.campaignNames['pl-PL']) checkPolish(`deal ${d.id}`, d.campaignNames['pl-PL']);
  assert.ok(deals.some(d => d.campaignNames && d.campaignNames['pl-PL']), 'the campaign names from the sites\' Polish dictionaries');
});

test('L255: the legal pages in Polish, with the rules of the sites\' Polish', () => {
  const d = JSON.parse(pub('legal/i18n/pl-PL.json'));
  for (const [en, pl] of Object.entries(d)) checkPolish(`legal "${en.slice(0, 50)}"`, pl, en);
  assert.ok(/afiliacyjn/.test(d['Affiliate disclosure']), '"afiliacyjny", never "partnerski"');
  assert.match(read('sites/gwh/public-allowlist.txt'), /^legal\/i18n\/pl-PL\.json$/m);
  assert.match(read('tools/gwh-hub-v2.ps1'), /'public\/legal\/i18n\/pl-PL\.json' = 'νέο αρχείο:/, 'the release plan describes the new file (L04)');
});
