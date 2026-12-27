// Lessons L176 (owner, 17 Nov 2026: the policies in the language of every country). The Hub's legal pages are
// translated by legal.js from public/legal/i18n/<language>.json: each block of the page by its English HTML, the
// translation with the same links and tags. These checks run without a browser; the page check opens them in one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const PUB = 'sites/gwh/public';
const LANGS = ['el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'sq-AL', 'ro-RO', 'ru-RU', 'pl-PL'];
const PAGES = ['privacy', 'cookies', 'terms', 'affiliate-disclosure', 'contact', 'about'];
const read = f => readFileSync(`${PUB}/${f}`, 'utf8');
const tags = s => (s.match(/<[^>]+>/g) || []).sort();
const NOTE = 'This is a translation. If it differs from the English text, the English text applies.';

test('L176: one file per language of the Hub, the same English texts in each, every link and tag kept', () => {
  assert.deepEqual(readdirSync(`${PUB}/legal/i18n`).sort(), LANGS.map(l => `${l}.json`).sort());
  const dicts = Object.fromEntries(LANGS.map(l => [l, JSON.parse(read(`legal/i18n/${l}.json`))]));
  const keys = Object.keys(dicts['el-GR']).sort();
  assert.ok(keys.length >= 100, `${keys.length} texts`);
  assert.ok(keys.includes(NOTE));
  for (const l of LANGS) {
    const raw = read(`legal/i18n/${l}.json`);
    const d = dicts[l];
    assert.deepEqual(Object.keys(d).sort(), keys, `${l}: the same texts`);
    const sorted = {};
    for (const k of Object.keys(d).sort()) sorted[k] = d[k];
    assert.equal(raw, JSON.stringify(sorted, null, 1) + '\n', `${l}: sorted, one space, a new line at the end`);
    for (const [k, v] of Object.entries(d)) {
      assert.ok(typeof v === 'string' && v.trim() === v && v.length > 0, `${l}: "${k}"`);
      assert.deepEqual(tags(v), tags(k), `${l}: the same links and tags in "${k.slice(0, 60)}"`);
      for (const name of ['Gear World', 'Awin', 'CJ', 'Google', 'Cloudflare', 'MailerLite', 'Evangelos Kalogerakis', 'gearworldhub.com']) {
        // German joins a name into a word with hyphens (Gear-World-Website): still the name.
        if (k.includes(name)) assert.ok(v.replace(/-/g, ' ').includes(name), `${l}: "${name}" stays in "${v.slice(0, 80)}"`);
      }
    }
    assert.notEqual(d[NOTE], NOTE, `${l}: the note is translated`);
  }
});

test('L176: every text of the dictionaries is on a legal page (or said by legal.js), and the pages ask for it', () => {
  const legalJs = read('legal/legal.js');
  const html = PAGES.map(p => read(`${p}/index.html`)).join('\n');
  // The browser's HTML of a block: the same text with © for &copy; and one space for each run of white space.
  const flat = html.replace(/&copy;/g, '©').replace(/\s+/g, ' ');
  for (const k of Object.keys(JSON.parse(read('legal/i18n/el-GR.json')))) {
    assert.ok(flat.includes(k) || legalJs.includes(`"${k}"`) || flat.includes(`>${k}<`) || flat.includes(`"${k}"`), `on a page: ${k.slice(0, 80)}`);
  }
  for (const p of PAGES) {
    const h = read(`${p}/index.html`);
    assert.match(h, /<html lang="en" data-lg-i18n>/, p);
    assert.match(h, /<script src="\/legal\/legal\.js\?v=(20261119-remind1|20261123-app1|20261124-legal1|20261207-look1|20261210-gr1|20261213-gr2|20261217-app2|20261217-app3|20261218-sites1|20261226-push1|20261228-push2)" defer><\/script>/, p);
  }
  assert.match(legalJs, /var VERSION = "(20261119-remind1|20261123-app1|20261124-legal1|20261207-look1|20261217-app2|20261217-app3|20261218-sites1|20261226-push1|20261228-push2)";/, 'the dictionaries are asked with the same ?v= as the script (L180: the privacy sentence of 20/11/2026; L222: the texts without Sovrn)');
  // The order of the language: the visitor's choice (English only with the mark of the menu), then the country.
  assert.match(legalJs, /LOCALES\.indexOf\(lang\) < 0 \|\| \(lang === "en-GB" && !chosen\)/);
  assert.match(legalJs, /document\.documentElement\.getAttribute\("data-country-lang"\)/);
  assert.match(legalJs, /hasAttribute\("data-lg-i18n"\)/, 'only pages that ask for it (the guides and stores stay English)');
  const allow = read('../public-allowlist.txt');
  for (const l of LANGS) assert.match(allow, new RegExp(`^legal/i18n/${l}\\.json$`, 'm'));
  for (const g of readdirSync(`${PUB}/guides`, { withFileTypes: true }).filter(d => d.isDirectory())) {
    assert.ok(!read(`guides/${g.name}/index.html`).includes('data-lg-i18n'), `guides/${g.name}: English only`);
  }
});

test('L176: the cookies page lists the new browser storage of L175 and the seasonal pause', () => {
  const c = read('cookies/index.html');
  for (const name of ['gwh-language', 'gwh-language-chosen', 'gwh2-season-paused', 'gwh_cookie_consent']) assert.ok(c.includes(`<code>${name}</code>`), name);
  // 18/11/2026: the browser storage of the small sign-up window (L182).
  assert.match(c, /<p class="lg-updated">Last updated: ((18|23|24) November|(7|17|19) December) 2026<\/p>/); // L218: 23/11, the app row's storage; L222: 24/11, no Sovrn; L282: 7/12, page colours and My list
  for (const name of ['gwh_popup_date', 'gwh_popup_done']) assert.ok(c.includes(`<code>${name}</code>`), name);
  const p = read('privacy/index.html');
  assert.match(p, /<li><strong>Language\.<\/strong> If you have not chosen a language, the Hub shows its pages in the language of your country, as reported by our hosting provider\. Your country is not stored\.<\/li>/);
  assert.match(p, /may process data outside the UK and the European Economic Area\./);
});

// The other way round (the check of 17/11/2026): every block that legal.js translates on a page has its text in the
// dictionaries, so no English is left inside a translated page. Blocks of code names only (gwh-language, _ga, _ga_*), the
// e-mail link and the brand stay as they are. The /about/ article is translated by about.js (data-about), and the status
// line of the cookies page and the reset button are written by legal.js itself.
test('L176: every block of the legal pages is in the dictionaries (page to dictionary)', () => {
  const dict = JSON.parse(read('legal/i18n/el-GR.json'));
  const norm = h => h.replace(/&copy;/g, '©').replace(/\s+/g, ' ').trim();
  const part = (h, re) => (h.match(re) || [, ''])[1];
  const KEEP = /^(<a href="mailto:[^"]+">[^<]+<\/a>|<code>[^<]+<\/code>(, <code>[^<]+<\/code>)*|Gear <span>World<\/span> Hub)$/;
  let counted = 0;
  for (const p of PAGES) {
    const h = read(`${p}/index.html`);
    const prose = p === 'about' ? '' : part(h, /<article class="lg-prose">([\s\S]*?)<\/article>/);
    const crumbs = part(h, /<nav class="lg-crumbs"[^>]*>([\s\S]*?)<\/nav>/);
    const blocks = [];
    for (const m of prose.matchAll(/<(h1|h2|p|li|th)( [^>]*)?>([\s\S]*?)<\/\1>/g)) if (!/id="gwhAnalyticsStatus"/.test(m[2] || '')) blocks.push(m[3]);
    for (const m of prose.matchAll(/<td[^>]*><span>([\s\S]*?)<\/span><\/td>/g)) blocks.push(m[1]);
    for (const m of crumbs.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)) blocks.push(m[1]);
    const last = crumbs.match(/<span>([^<]*)<\/span>\s*$/);
    if (last) blocks.push(last[1]);
    for (const m of part(h, /<nav class="lg-legal"[^>]*>([\s\S]*?)<\/nav>/).matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)) blocks.push(m[1]);
    for (const m of part(h, /<footer class="lg-footer">([\s\S]*?)<\/footer>/).matchAll(/<p>([\s\S]*?)<\/p>/g)) blocks.push(m[1]);
    for (const b of blocks.map(norm)) {
      if (/<button /.test(b) || !/[A-Za-z]/.test(b.replace(/<[^>]+>/g, '')) || KEEP.test(b)) continue;
      counted++;
      assert.ok(Object.prototype.hasOwnProperty.call(dict, b), `${p}: not in the dictionaries: ${b.slice(0, 120)}`);
    }
  }
  assert.ok(counted >= 150, `${counted} blocks`);
  // The three cells of the cookies table with words next to the code names (the gap of the first version).
  for (const k of ['<code>gwh_cookie_consent</code> (before 3 November 2026: <code>gwh_analytics_consent</code>)',
    '<code>_gcl_au</code>, <code>_gcl_aw</code> and similar', '<code>__cf_bm</code> and similar']) assert.ok(k in dict, k);
});

// From L121 (14/11/2026) to L222 the "Featured pick" card of the home page was a Sovrn Commerce link, and from L176
// (17/11/2026) the disclosure, privacy, cookies and /about/ pages named it in every language. Sovrn turned the Hub down
// on 23/11/2026 and the card went (L222): the pages say again, in every language, that the Hub itself has no affiliate
// links (the words of before L176), and no text names Sovrn or the card.
const NO_LINKS = /Hub[^.]{0,30}(δεν έχει affiliate|keine Affiliate-Links|n'a pas de liens d'affiliation|non ha link di affiliazione|no tiene enlaces de afiliación|não tem links de afiliados|geen affiliatelinks|nuk ka lidhje afiliimi|nu are linkuri de afiliere|нет партнёрских ссылок|nie zawiera linków afiliacyjnych)/;
test('L222: no Sovrn and no "Featured pick" in any language; the Hub has no affiliate links, said in every language', () => {
  const CARD_WORDS = /Sovrn|Featured pick|Προτεινόμενο προϊόν|Empfohlenes Produkt|Produit à la une|Prodotto in evidenza|Producto destacado|Produto em destaque|Uitgelicht product|Produkt i zgjedhur|Produs recomandat|Рекомендуемый товар/;
  for (const p of PAGES) assert.ok(!/sovrn|Featured pick/i.test(read(`${p}/index.html`)), `${p}: no Sovrn`);
  for (const l of LANGS) {
    const d = JSON.parse(read(`legal/i18n/${l}.json`));
    for (const [k, v] of Object.entries(d)) assert.ok(!CARD_WORDS.test(k) && !CARD_WORDS.test(v), `${l}: ${k.slice(0, 80)}`);
    assert.equal(Object.values(d).filter(v => NO_LINKS.test(v)).length, 2, `${l}: the disclosure and privacy say the Hub has no affiliate links`);
    assert.equal(Object.keys(d).filter(k => /The Hub itself has no affiliate links/.test(k)).length, 2, `${l}: the two English texts`);
    // The dates: the pages changed on 24/11/2026 (the cookies page again on 7/12/2026, L282: page colours and My list)
    // and the dictionaries keep only the dates the pages show.
    assert.deepEqual(Object.keys(d).filter(k => k.startsWith('Last updated:')).sort(), ['Last updated: 17 December 2026', 'Last updated: 24 November 2026', 'Last updated: 28 December 2026', 'Last updated: 7 November 2026'], l); // L332: the cookies page changed again on 17/12; L384: the privacy page on 28/12
    assert.ok(d['Last updated: 17 December 2026'].includes('17') && d['Last updated: 17 December 2026'].includes('2026'), l);
    assert.ok(d['Last updated: 24 November 2026'].includes('24') && d['Last updated: 24 November 2026'].includes('2026'), l);
  }
  assert.match(read('affiliate-disclosure/index.html'), /<p class="lg-updated">Last updated: 24 November 2026<\/p>/);
  assert.match(read('privacy/index.html'), /<p class="lg-updated">Last updated: 28 December 2026<\/p>/); // L373, L384: notifications
  assert.match(read('cookies/index.html'), /<p class="lg-updated">Last updated: 17 December 2026<\/p>/, 'cookies (L282, then L332)');
  const about = read('about/about.js');
  assert.ok(!CARD_WORDS.test(about), 'the /about/ lead no longer names Sovrn');
  assert.equal((about.match(/Awin/g) || []).length, 12, 'the /about/ lead still names Awin (and CJ) in the 12 languages (Polish since L255)');
});
