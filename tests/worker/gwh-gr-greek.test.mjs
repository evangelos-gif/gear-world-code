// gearworld.gr in Greek FROM THE SERVER for everyone (lessons L305; owner 13 Dec 2026 "na to kanoume simera", GR
// Manager: «το gearworld.gr να δείχνει ελληνικά σε όλους»). Crawlers, link previews (Viber, Facebook) and the checks of
// Microsoft Ads run no scripts: before L305 they saw <html lang="el-GR"> with English texts. Every Greek page of
// gearworld.gr now has its texts, attributes, title, description and share tags in Greek from the Worker, from the Greek
// the Hub scripts already have (sites/gwh/gr-texts.js, tools/gwh-gr-texts.mjs). gearworldhub.com does not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { GR_TITLE, GR_DESCRIPTION, GR_ORIGIN, GR_PAGE_DESCRIPTIONS, translateGrHtml, grText } from '../../sites/gwh/worker.js';
import { grTextsModule, OUT } from '../../tools/gwh-gr-texts.mjs';

const PUB = 'sites/gwh/public';
const ASSETS = {
  fetch: async req => {
    let p = new URL(req.url).pathname;
    if (p.endsWith('/')) p += 'index.html';
    const f = `${PUB}${p}`;
    if (!existsSync(f)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', ETag: '"x"' } });
  }
};
const AGENTS = {
  bingbot: ['Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'US'],
  microsoftAds: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 BingPreview/1.0b', 'IE'],
  facebook: ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'US'],
  viber: ['Viber/22.0 (Android)', 'GR'],
  googlebot: ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'US'],
  ukBrowser: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'GB']
};
async function page(url, agent = 'bingbot') {
  const [ua, cc] = AGENTS[agent];
  const r = new Request(url, { headers: { 'User-Agent': ua } });
  Object.defineProperty(r, 'cf', { value: { country: cc } });
  const res = await hub.fetch(r, { ASSETS }, { waitUntil: p => p });
  return { res, text: await res.text() };
}
const PAGES = ['/', '/about/', '/my-list/', '/privacy/', '/cookies/', '/terms/', '/affiliate-disclosure/', '/contact/'];
// An English sentence: one of these words. Brand names (Gear World, Mega Stores, Amazon ...), the codes of the worlds,
// the address contact@gearworldhub.com, «Cookies» (the same word in Greek) and the language menu are not sentences.
const ENGLISH = /\b(the|and|for|your|you|with|from|every|search|find|our|we|to|of|on|by|is|are|it|this|that|more|all|see|choose|explore|ideas|gift|gifts|stores|store|products|product|price|buy|retailer|retailers|codes|last|updated|contact|privacy|terms|about|list|saved|page|home|legal|menu|settings|language)\b/i;
const GREEK = /[Ͱ-Ͽ]{3}/;
// Names, not sentences: the Mega Stores bar (translate="no") and the code of the Stores card (ALL, like CGW, MGW ...).
const NAMES = new Set(['Mega Stores', 'ALL']);
function englishLeft(html) {
  const t = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<select id="gwhLanguage"[\s\S]*?<\/select>/i, '');
  const texts = t.replace(/<[^>]+>/g, '\n').split('\n').map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => ENGLISH.test(s) && !GREEK.test(s) && !/^[\w.+-]+@[\w.-]+$/.test(s) && !/^[a-z0-9_-]+$/.test(s) && !NAMES.has(s));
  const attrs = [...t.matchAll(/\s(placeholder|aria-label|title|data-label)="([^"]*)"/g), ...t.matchAll(/<meta (?:name|property)="(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)" content="([^"]*)"/g)]
    .map(m => `${m[1]}: ${m[2]}`).filter(s => ENGLISH.test(s.slice(s.indexOf(': ') + 2)) && !GREEK.test(s));
  return [...texts, ...attrs];
}

test('L305: sites/gwh/gr-texts.js is what the Greek of the Hub scripts gives (node tools/gwh-gr-texts.mjs)', () => {
  assert.equal(readFileSync(OUT, 'utf8'), grTextsModule(), 'run: node tools/gwh-gr-texts.mjs');
});

test('L305: every Greek page of gearworld.gr is Greek from the server, for crawlers, link previews and ad checks', async () => {
  for (const path of PAGES) {
    for (const agent of Object.keys(AGENTS)) {
      const { res, text } = await page(GR_ORIGIN + path, agent);
      assert.equal(res.status, 200, `${path} ${agent}`);
      assert.match(text, /<html\b[^>]*lang="el-GR"/, `${path} ${agent}: lang`);
      assert.deepEqual(englishLeft(text), [], `${path} ${agent}: English left on the page`);
      assert.ok(!/Gear World Hub/.test(text.replace(/<script[\s\S]*?<\/script>/gi, '')), `${path}: only «Gear World»`);
    }
  }
});

test('L305: the home page of gearworld.gr: Greek share tags with og-gr.jpg, Ελληνικά chosen, the Greek Google Play badge', async () => {
  const { text } = await page(GR_ORIGIN + '/', 'facebook');
  const meta = name => (text.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`)) || [])[1];
  assert.equal(meta('og:title'), GR_TITLE);
  assert.equal(meta('og:description'), GR_DESCRIPTION);
  assert.equal(meta('og:url'), `${GR_ORIGIN}/`);
  assert.equal(meta('og:image'), `${GR_ORIGIN}/og-gr.jpg`);
  assert.equal(meta('og:locale'), 'el_GR');
  assert.equal(meta('og:locale:alternate'), 'en_GB');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), `${GR_ORIGIN}/og-gr.jpg`);
  assert.match(meta('og:image:alt'), /Ελλάδα/);
  assert.ok(existsSync(`${PUB}/og-gr.jpg`) && existsSync(`${PUB}/og-hub.jpg`), 'both pictures are in the Hub files');
  const select = (text.match(/<select id="gwhLanguage"[\s\S]*?<\/select>/) || [''])[0];
  assert.equal((select.match(/\sselected/g) || []).length, 1);
  assert.match(select, /<option value="el-GR" selected>Ελληνικά<\/option>/);
  assert.ok(text.includes('/play/google-play-el.png') && !text.includes('/play/google-play-en.png'));
  assert.ok(existsSync(`${PUB}/play/google-play-el.png`));
  // The searches of the «Popular» chips and every address stay as they are; scripts are not touched.
  const { text: hubText } = await page('https://gearworldhub.com/', 'ukBrowser');
  const q = t => [...t.matchAll(/data-q="([^"]*)"/g)].map(m => m[1]).join('|');
  assert.equal(q(text), q(hubText));
  const scripts = t => [...t.matchAll(/<script\b[\s\S]*?<\/script>/gi)].map(m => m[0]).join('\n');
  assert.equal(scripts(text).replace(/Gear World Hub/g, 'Gear World'), scripts(hubText).replace(/Gear World Hub/g, 'Gear World'));
});

test('L305: the other Greek pages get their Greek description; the legal pages their note once', async () => {
  for (const [path, desc] of Object.entries(GR_PAGE_DESCRIPTIONS)) {
    const { text } = await page(GR_ORIGIN + path, 'bingbot');
    assert.ok(text.includes(`<meta name="description" content="${desc}">`), path);
  }
  for (const path of ['/privacy/', '/cookies/', '/terms/', '/affiliate-disclosure/', '/contact/']) {
    const { text } = await page(GR_ORIGIN + path, 'bingbot');
    assert.equal((text.match(/lg-lang-note/g) || []).length, 1, `${path}: one note`);
    assert.match(text, /Αυτή είναι μετάφραση/);
  }
  const js = readFileSync(`${PUB}/legal/legal.js`, 'utf8');
  assert.match(js, /!document\.querySelector\("\.lg-lang-note"\)/, 'legal.js never adds the note a second time');
});

test('L305: gearworldhub.com keeps its English page, with English share tags and og-hub.jpg', async () => {
  for (const agent of ['ukBrowser', 'googlebot', 'facebook']) {
    const { text } = await page('https://gearworldhub.com/', agent);
    assert.match(text, /<meta property="og:image" content="https:\/\/gearworldhub\.com\/og-hub\.jpg">/);
    assert.match(text, /<meta property="og:url" content="https:\/\/gearworldhub\.com\/">/);
    assert.match(text, /<meta property="og:locale" content="en_GB">/);
    assert.ok(!/<meta [^>]*og-gr\.jpg/.test(text));
    assert.ok(text.includes('/play/google-play-en.png'));
  }
  const { text } = await page('https://gearworldhub.com/', 'googlebot');
  assert.match(text, /<title>Gear World Hub – Gear and Gift Ideas From Every Gear World<\/title>/);
  assert.ok(!/<option value="el-GR" selected/.test(text));
  assert.ok(text.includes('Choose a world') || text.includes('CHOOSE A WORLD'), 'still English on gearworldhub.com');
});

test('L305: translateGrHtml changes texts and the three label attributes only, never scripts, styles or addresses', () => {
  const html = '<p class="x" data-q="Search">Search</p><script>var a = ">Search<";</script><style>.a:after{content:">Search<"}</style>' +
    '<input placeholder="Search products, brands or categories" value="Search"><a href="/Search" title="Search">Search</a><!-- >Search< -->';
  const out = translateGrHtml(html);
  const el = grText('Search');
  assert.ok(el && el !== 'Search');
  assert.ok(out.includes(`<p class="x" data-q="Search">${el}</p>`));
  assert.ok(out.includes('<script>var a = ">Search<";</script>'));
  assert.ok(out.includes('<style>.a:after{content:">Search<"}</style>'));
  assert.ok(out.includes('<!-- >Search< -->'));
  assert.ok(out.includes('value="Search"') && out.includes('href="/Search"'));
  assert.ok(!out.includes('placeholder="Search products'));
  assert.equal(grText('Picked from 8 Gear Worlds'), 'Επιλογές από 8 Gear Worlds');
  assert.equal(grText('Nothing like this text exists'), null);
});
