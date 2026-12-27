// Lessons L103: after L101 and L102, a full sweep of every text of the 13 sites, the Hub and gearworldgroup.com still
// found words of a shop or of a partnership: "Shop by category", "12 retailer partners" ("Partnerhändler",
// "συνεργαζόμενα καταστήματα"), "trusted retailers", codes "that retailers give to their affiliate partners", "Shop
// through <site>" and "our retailers" in the codes page description, "From (our shops)" in the Car guide, a hidden
// "Buy" header, the Hub's "partner banners" and "partner links" (the Hub has no affiliate links), "partnership
// enquiries", the Greek "partner shops", the French "paniers" and "Baskets", "Pretend shopping" and "shops" in the gift
// guides, a winter slide promising sales that may not be listed, and the old styles.css with the sponsored-card rules.
// Retailer names inside a translated text ("View at", "Stock at", "Shop at", the codes) were not kept untranslated.
// These tests make sure none of it comes back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import { productCard, viewAt, keepName, tr } from '../../src/pages/layout.js';
import { offersIndexPage, retailerOffersPage, promoBarHtml } from '../../src/pages/offers.js';
import { guidePage, guideProductIds } from '../../src/pages/guides.js';
import * as db from '../../src/db.js';
import { toString } from '../../src/lib/html.js';
import { groupPage, legalPage, legalPaths } from '../../src/group.js';
import group from '../../sites/group/site.config.js';
import { sitemapBody } from '../../tools/gwh-sitemap.mjs';

const CODES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const LANGS = ['de-DE', 'el-GR', 'es-ES', 'fr-FR', 'it-IT', 'nl-NL', 'pl-PL', 'pt-PT', 'ro-RO', 'ru-RU', 'sq-AL']; // pl-PL: lessons L162
const NOW = Date.parse('2026-11-08T12:00:00Z');

// English words of a shop that sells, ships or takes payment, or that claims a partnership.
const SHOP_EN = /\b(Shop by category|retailer partners?|affiliate partners|trusted retailers|our shops|our stores?|our retailers|our partners|Shop through|partner (banners|links|shops)|partnership|add to (cart|basket|bag)|buy now|order now|free (delivery|shipping)|we (deliver|ship)\b|Gear World retailers|UK (shoppers|retailers)|Pretend shopping)\b/i;
// The same, as the 10 languages of the sites said it before L103 (and "trusted" in each language).
const SHOP_LANGS = /Partnerhändler|Affiliate-Partnern|vertrauenswürdig|Nach Kategorie einkaufen|unsere Händler|συνεργαζόμεν|στους συνεργάτες|αξιόπιστ|Αγορές ανά κατηγορία|στα καταστήματά μας|tiendas? asociadas?|de confianza|Compra por categoría|nuestras tiendas|marchands? partenaires?|partenaires affiliés|de confiance|Acheter par catégorie|nos marchands|negozi? partner|partner affiliati|affidabil|Acquista per categoria|nei nostri negozi|partnerwinkels?|affiliatepartners|betrouwba|Winkelen per categorie|onze winkels|lojas? parceiras?|de confiança|Compre por categoria|as nossas lojas|magazine? partener|partenerilor|de încredere|Cumpără pe categorii|magazinele noastre|магазин(ов)?-партн|своим партн|надёжн|Покупки по категориям|наши магазины|dyqane? partner|partnerëve|besueshm|Bli sipas kategorisë|dyqanet tona|partnersk|partnerz|partnerów|zaufan|Kupuj według kategorii|nasz(e|ych|ymi|ym) sklep/;

test('the 143 dictionaries: the neutral texts in every language, and no shop, partner or "trusted" word left', () => {
  const NEW = ['Browse by category', 'retailer compared', 'retailers compared', '{0} compares prices across retailers.', 'Retailer link',
    'Codes and campaigns that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.',
    'Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.'];
  const GONE = ['Shop by category', 'retailer partner', 'retailer partners', '{0} compares prices from trusted retailers.', 'Buy', 'From (our shops)',
    'Codes and sales that retailers give to their affiliate partners. Every code has an end date and is removed when it ends.',
    'Codes and sales that {0} gives to its affiliate partners. Every code has an end date and is removed when it ends.',
    // 10 Dec 2026 (L107 words, chat 2): no "sales", "deals" or "the best" in the sign-up box and the codes pages.
    'Codes and sales that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.',
    'Codes and sales that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.',
    'Get deal updates', 'Deal updates.', 'Email me deals from Gear World.', 'Sales and campaigns', '{0} sale',
    'The best deals from {0} and the other Gear Worlds, about once a week. Free, and you can unsubscribe any time.',
    "Get our weekly email: prices we've checked and the stores' codes."];
  let files = 0;
  for (const c of CODES) {
    const dir = `sites/${c}/public/assets/i18n`;
    assert.deepEqual(readdirSync(dir).map(f => f.replace('.json', '')).sort(), LANGS, c);
    for (const lang of LANGS) {
      const raw = readFileSync(`${dir}/${lang}.json`, 'utf8');
      const d = JSON.parse(raw);
      for (const k of NEW) assert.ok(d[k] && d[k].trim() && d[k] !== k, `${c}/${lang}: "${k}"`);
      for (const k of GONE) assert.ok(!(k in d), `${c}/${lang}: old "${k}"`);
      if (c === 'agw') assert.ok(d['Price from (retailers listed)'] && d['Price from (retailers listed)'] !== 'Price from (retailers listed)', `agw/${lang}: the guide row`);
      if (c === 'agw') assert.ok(!('Lowest price (retailers listed)' in d), `agw/${lang}: no "lowest price" row (L107)`);
      for (const k of NEW.filter(x => x.includes('{0}'))) assert.match(d[k], /\{0\}/, `${c}/${lang}: "${k}" keeps {0}`);
      for (const [k, v] of Object.entries(d)) {
        assert.ok(!SHOP_EN.test(k), `${c}/${lang}: key "${k}"`);
        assert.ok(!SHOP_LANGS.test(v), `${c}/${lang}: "${k}" => "${v}"`);
      }
      // The same layout as before: keys in code-point order, one space, a new line at the end (small diffs).
      const sorted = {};
      for (const k of Object.keys(d).sort()) sorted[k] = d[k];
      assert.equal(raw, JSON.stringify(sorted, null, 1) + '\n', `${c}/${lang}: sorted, as before`);
      files++;
    }
  }
  assert.equal(files, 143);
});

test('the site code and settings: no shop or partner wording in what pages show (comments aside)', () => {
  const sources = [...readdirSync('src/pages').map(f => `src/pages/${f}`), 'src/lib/seasons.js', 'src/lib/promos.js', 'src/group.js',
    ...CODES.map(c => `sites/${c}/site.config.js`), 'sites/agw/guides.js', 'sites/cgw/guides.js', 'sites/wgw/guides.js'];
  for (const f of sources) {
    const code = readFileSync(f, 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    const m = code.match(SHOP_EN);
    assert.ok(!m, `${f}: "${m && m[0]}"`);
    assert.ok(!/visually-hidden">Buy</.test(code), `${f}: a hidden "Buy" header`);
  }
  for (const c of CODES) {
    assert.match(readFileSync(`sites/${c}/site.config.js`, 'utf8'), new RegExp(`assetVersion: '(2026-11-08-${c}-(cleanup|security)|2026-11-09-${c}-compliance|2026-11-1[02]-${c}-codes|2026-11-14-${c}-boots|2026-11-15-${c}-pl|2026-11-16-${c}-lang|2026-11-17-${c}-legal|2026-11-19-${c}-popup|2026-11-20-${c}-photos|2026-11-21-${c}-au|2026-11-23-${c}-app|2026-12-02-${c}-yadore|2026-12-05-${c}-kelkoo|2026-12-11-${c}-allupd|2026-12-12-${c}-disc|2026-12-17-${c}-appstore|2026-12-18-${c}-sites|2026-12-19-${c}-app|2026-12-22-${c}-kits|2026-12-23-${c}-outy|2026-12-24-${c}-thu)-\\d+'`), `${c}: a new asset version for the new dictionaries (L31; -security- for L106, -codes- for L115)`);
    // The served script, stylesheet and icons have no shop words even in a comment, and no shopping-cart drawing.
    for (const f of ['site.js', 'site.css', 'icons.svg']) {
      const text = readFileSync(`sites/${c}/public/assets/${f}`, 'utf8');
      assert.ok(!/Gear Cart|Shop by category|shopping|\bpartner|sponsor(?!ed nofollow)/i.test(text), `${c}/${f}`);
    }
    assert.ok(!/<symbol id="cart"/.test(readFileSync(`sites/${c}/public/assets/icons.svg`, 'utf8')), `${c}: no cart icon`);
    assert.ok(!/icon: 'cart'/.test(readFileSync(`sites/${c}/site.config.js`, 'utf8')), `${c}: no category with the cart icon`);
  }
  // The gearworldgroup.com page speaks to retailers of "your own promotions", never "official".
  for (const page of [groupPage(group, { products: 1000, retailers: 10 }), groupPage(group, { products: 1000, retailers: 10 }, 'GB', ''), ...legalPaths().map(p => legalPage(group, p))]) {
    assert.ok(!/\bofficial\b|\bpartners?\b|sponsored/i.test(page.replace(/rel="[^"]*"/g, '')), 'group page: no official, partner or sponsored');
  }
});

test('tr(): keepName() keeps a retailer name (or a code) in its own translate="no" span, every time it appears', () => {
  assert.deepEqual(keepName('Joybuy'), { text: 'Joybuy', keep: true });
  assert.equal(toString(viewAt('B&Q')), '<span data-i18n="View at {0}" data-i18n-0="B&amp;Q" data-i18n-keep="0">View at <span translate="no">B&amp;Q</span></span>');
  assert.equal(toString(tr('Copy the code, open {0} with the button. {0} sets the terms.', keepName('Very'))),
    '<span data-i18n="Copy the code, open {0} with the button. {0} sets the terms." data-i18n-0="Very" data-i18n-keep="0">Copy the code, open <span translate="no">Very</span> with the button. <span translate="no">Very</span> sets the terms.</span>');
  const site = { code: 'TGW', currency: 'GBP', locale: 'en-GB', assetVersion: 'x' };
  const card = toString(productCard(site, { id: 7, product_name: 'P', brand: 'B', retailer: 'Joybuy', price: 9.99, currency: 'GBP', in_stock: 1, image_url: 'https://img.example/a.jpg', product_slug: 'p', offer_count: 1 }));
  assert.ok(card.includes('<span data-i18n="View at {0}" data-i18n-0="Joybuy" data-i18n-keep="0">View at <span translate="no">Joybuy</span></span></a>'), card);
  // No tr() of a retailer name without keepName() / viewAt() left in the page code.
  for (const f of readdirSync('src/pages').map(x => `src/pages/${x}`)) {
    const code = readFileSync(f, 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.ok(!/tr\('View at \{0\}', (?!keepName)/.test(code), `${f}: "View at" without the kept name`);
    for (const m of code.matchAll(/\btr\('[^']*\{0\}[^']*', ([a-z]+\.)?retailer\b/g)) assert.fail(`${f}: ${m[0]} without keepName()`);
  }
});

// A real TGW page from the engine, over node:sqlite with the TGW synthetic products (as in ads-review.test.mjs).
async function tgwPages(paths) {
  const s = (await import('../../sites/tgw/site.config.js')).default;
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync('sites/tgw/migrations').filter(f => f.endsWith('.sql')).sort()) sql.exec(readFileSync(`sites/tgw/migrations/${f}`, 'utf8'));
  sql.exec(readFileSync('tests/fixtures/tgw-seed.sql', 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  const env = { DB: { prepare: t => stmt(t), batch: async l => Promise.all(l.map(x => x.all())) }, CLICK_LOG: 'off',
    FX_FETCH: async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } }) };
  const w = createWorker(s);
  const ids = sql.prepare("SELECT id FROM products WHERE is_active = 1 AND stable_key IS NOT NULL ORDER BY id LIMIT 2").all().map(r => r.id);
  const out = {};
  for (const p of paths(ids)) {
    const res = await w.fetch(new Request(`https://${s.domain}${p}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' }, redirect: 'manual' }), env, { waitUntil: x => x });
    out[p] = res.status === 200 ? await res.text() : '';
  }
  return out;
}
const visible = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<(h1|h2|h3|p|span|strong|a|dd|td|li|div|th)\b[^>]*translate="no"[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/\srel="[^"]*"/g, ' ');

test('TGW pages: "Browse by category", "retailers compared", "compares prices across retailers", kept retailer names', async () => {
  const out = await tgwPages(ids => ['/', `/compare/?ids=${ids.join(',')}`, `/saved/?items=${ids.join(',')}`, '/about/', '/deals/']);
  const home = out['/'];
  assert.match(home, /<a class="btn btn-gold" href="#cats-h">Browse by category<\/a>/);
  assert.match(home, /<h2 id="cats-h">Browse by category<\/h2>/);
  assert.match(home, /<li><strong>[\d,]+<\/strong> <span data-i18n="retailers? compared">retailers? compared<\/span><\/li>/);
  assert.match(home, /<span data-i18n="\{0\} compares prices across retailers\." data-i18n-0="Technology Gear World">Technology Gear World compares prices across retailers\.<\/span>/);
  for (const [path, html] of Object.entries(out)) {
    assert.ok(html, `${path} opens`);
    const m = visible(html).match(SHOP_EN);
    assert.ok(!m, `${path}: "${m && m[0]}"`);
    const views = [...html.matchAll(/<span data-i18n="View at \{0\}"([^>]*)>View at ([\s\S]*?)<\/span><\/a>/g)];
    for (const v of views) assert.ok(/data-i18n-keep="0"/.test(v[1]) && /^<span translate="no">[^<]+<\/span>$/.test(v[2]), `${path}: ${v[0]}`);
    if (path !== '/about/') assert.ok(views.length > 0, `${path}: has "View at" buttons`);
  }
  assert.match(out[Object.keys(out)[1]], /<th scope="row"><span class="visually-hidden">Retailer link<\/span><\/th>/, 'compare: the hidden header of the buttons row');
});

test('discount codes: neutral description, "published through their affiliate programmes", kept retailer names and codes', async () => {
  const tgw = (await import('../../sites/tgw/site.config.js')).default;
  const idx = offersIndexPage(tgw, NOW);
  const desc = idx.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(!/Shop through|our retailers/.test(desc), desc);
  assert.match(desc, /Codes published by the retailers, compared on Technology Gear World\.$/);
  assert.match(idx, /Codes and campaigns that retailers publish through their affiliate programmes\./);
  // Without any code, the description names nobody: "retailers listed on <site>".
  const none = offersIndexPage({ ...tgw, promos: [] }, NOW).match(/<meta name="description" content="([^"]+)">/)[1];
  assert.match(none, /from retailers listed on Technology Gear World, with end dates\./);
  // The Joybuy Halloween codes were removed on 9/11/2026 (lessons L107): a code of the same shape, for this test only.
  const shop = { ...tgw, promos: [{ id: 'joybuy-test', retailer: 'Joybuy', slug: 'joybuy', awinMid: 123932, currency: 'GBP', kind: 'code', campaign: 'Test', code: 'testcode', off: 4, minSpend: 20,
    url: 'https://www.joybuy.co.uk/', sites: ['TGW'], start: '2026-11-01', end: '2026-12-31', bar: '🎁', source: 'test' }] };
  const slug = (shop.promos.find(p => p.start <= '2026-11-08' && p.end >= '2026-11-08') || {}).slug;
  assert.ok(slug, 'a running code on 8/11/2026 in the test data');
  const r = retailerOffersPage(shop, slug, NOW);
  const retailer = shop.promos.find(p => p.slug === slug).retailer;
  const k = `data-i18n-0="${retailer}" data-i18n-keep="0">`;
  assert.ok(r.includes(`<h1><span data-i18n="{0} discount codes" ${k}<span translate="no">${retailer}</span> discount codes</span></h1>`), 'heading');
  assert.ok(r.includes(`<span data-i18n="Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends." ${k}Codes and campaigns that <span translate="no">${retailer}</span> publishes`), 'lede');
  // The card button: "View at <retailer>", never "Shop at" (owner's rule, stricter than L103: lessons L114).
  assert.ok(r.includes(`<span data-i18n="View at {0}" ${k}View at <span translate="no">${retailer}</span></span></a>`), '"View at"');
  assert.ok(!/Shop at/.test(r), 'no "Shop at"');
  assert.ok(r.includes(`<span translate="no">${retailer}</span> with the button and enter the code at checkout. <span translate="no">${retailer}</span> sets the final terms`), 'how to use a code: both names kept');
  assert.ok(!/affiliate partners/.test(r));
  const bar = toString(promoBarHtml(shop, NOW));
  // The bar: the code's terms after "Terms set by <retailer>:", the retailer and the code each in a translate="no" element
  // (L107 list, 11 Dec 2026: until then "<retailer>: £4 off £20+ with code X").
  assert.ok(bar.includes(`Terms set by <span translate="no">${retailer}</span>:</span> `), bar);
  const code = (shop.promos.find(p => p.kind === 'code' && p.start <= '2026-11-08' && p.end >= '2026-11-08') || {}).code;
  assert.ok(bar.includes(`<strong translate="no">${code}</strong>`) && !/with code/.test(bar), bar);
});

test('the Car guide: "Price from (retailers listed)", not "From (our shops)" or "Lowest price" (L107); its buttons keep the retailer name', async () => {
  const agw = (await import('../../sites/agw/site.config.js')).default;
  const g = agw.guides[0];
  const products = guideProductIds(g).map(id => ({ id, product_name: `P ${id}`, product_slug: `p-${id}`, retailer: 'Tooled Up', price: g.prices[id], currency: 'GBP', image_url: 'https://img.example/x.jpg', in_stock: 1, last_seen_at: '2026-10-24 10:00:00' }));
  db.useLayout(agw);
  const html = guidePage(agw, g, products);
  assert.match(html, /<th scope="row">Price from \(retailers listed\)<\/th>/);
  assert.ok(!/lowest price/i.test(html), 'no "lowest price" anywhere on the guide (L107)');
  assert.ok(!/our shops/.test(html));
  assert.ok(html.includes('<span data-i18n="View at {0}" data-i18n-0="Tooled Up" data-i18n-keep="0">View at <span translate="no">Tooled Up</span></span>'));
});

// ---------- the Hub ----------
const PUB = 'sites/gwh/public';
const hubFiles = () => {
  const out = [];
  const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) { if (e.name !== 'seasonal') walk(p); } else if (/\.(html|js|css|json)$/.test(e.name)) out.push(p); } };
  walk(PUB);
  return out;
};

test('the Hub: no shop, partner, sponsor or basket wording in any page, script or stylesheet, in 11 languages', () => {
  const HUB_BAD = /\bshops?\b|shopping|\bpartners?\b|partnership|sponsor|gwh-business|συνεργαζόμεν|\bpaniers?\b|"Baskets"|Boxing Day and January sales|our retailers|trusted/i;
  const files = [...hubFiles(), 'sites/gwh/guides/guides.json'];
  assert.ok(files.length >= 25, `${files.length} files`);
  for (const f of files) {
    // Image addresses of a retailer's own CDN (cdn.shopify.com) and the toy's own name are not our words.
    const text = readFileSync(f, 'utf8').replace(/https:\/\/cdn\.shopify\.com\/[^"\s]+/g, '').replace(/rel="[^"]*"/g, '');
    const m = text.match(HUB_BAD);
    assert.ok(!m, `${f}: "${m && m[0]}"`);
  }
  // "retailer" is translated inside the other languages (it was left in English in 7 of them).
  const tjs = readFileSync(`${PUB}/translations.js`, 'utf8');
  for (const [lang, word] of [['fr', 'site du marchand'], ['it', 'sito del negozio'], ['es', 'web de la tienda'], ['pt', 'site da loja'], ['sq', 'faqen e dyqanit'], ['ro', 'site-ul magazinului'], ['ru', 'сайте продавца'], ['el', 'ιστοσελίδα του καταστήματος']]) {
    assert.ok(tjs.includes(word), `${lang}: ${word}`);
  }
  assert.ok(!/\b(du|del|do) retailer\b|на сайте retailer|retailer-it|retailerului/.test(tjs), 'no English "retailer" inside another language');
  assert.match(tjs, /cta\.textContent = data\.explore;/);
  // The deals list: the retailer name untranslated, no "shop" class.
  const hjs = readFileSync(`${PUB}/hub-v2.js`, 'utf8');
  assert.match(hjs, /<span class="gwh2-deal-retailer" translate="no">\$\{esc\(d\.retailer\)\}<\/span>/);
  assert.match(readFileSync(`${PUB}/hub-v2.css`, 'utf8'), /\.gwh2-deal-retailer\{/);
});

test('the Hub legal pages say what is there: no affiliate links on the Hub (since L222), who runs it, honest dates', () => {
  const disc = readFileSync(`${PUB}/affiliate-disclosure/index.html`, 'utf8');
  // 9/11/2026 (L107): the links of the sites go through Awin or CJ, so the date moved on with the text. 17/11/2026
  // (L176): from L121 (14/11/2026) the "Featured pick" card of the home page was a Sovrn Commerce link straight to the
  // retailer, so the pages named that one exception. 24/11/2026 (L222): Sovrn turned the Hub down and the card went, so
  // "The Hub itself has no affiliate links" is true again, and the date moved on with the text.
  assert.match(disc, /<p class="lg-updated">Last updated: 24 November 2026<\/p>/);
  assert.match(disc, /never straight to a retailer\. The Hub itself has no affiliate links and no paid placements\. On a Gear World site/);
  assert.ok(!/Sovrn|Featured pick|one exception/.test(disc), 'no Sovrn card any more');
  assert.match(disc, /\(search results, gift guides, deals and the site cards\) take you to pages of the Gear World sites, never straight to a retailer/);
  // The card and its words are gone from the home page (L222).
  const home = readFileSync(`${PUB}/index.html`, 'utf8');
  assert.ok(!/data-gwh2="featured|Featured pick|sovrn/i.test(home), 'no Featured pick card');
  for (const page of ['privacy', 'cookies', 'about']) {
    assert.ok(!/Sovrn|Featured pick/.test(readFileSync(`${PUB}/${page}/index.html`, 'utf8')), `${page}: no Sovrn`);
  }
  assert.match(readFileSync(`${PUB}/cookies/index.html`, 'utf8'), /and the affiliate network \(Awin, or for a few retailers CJ\), may set their own cookies\./);
  assert.match(readFileSync(`${PUB}/about/index.html`, 'utf8'), /we may earn a commission through the Awin and CJ affiliate networks\.<\/p>/);
  const priv = readFileSync(`${PUB}/privacy/index.html`, 'utf8');
  // 8/11/2026 (L106): the sign-up forms use Cloudflare Turnstile, so the date moved on with the text; 17/11/2026 (L175,
  // L176): the language line and "outside the UK and the European Economic Area"; 20/11/2026 (L180): a search written
  // as a sentence may be read by Cloudflare Workers AI (live 17/11/2026 21:19, so the date stays 17 November).
  // 18/11/2026: the small sign-up window and "Remind me on 27 Nov" (L182). 24/11/2026: no Sovrn link any more (L222).
  assert.match(priv, /<p class="lg-updated">Last updated: 28 December 2026<\/p>/); // L373, L384: notifications
  assert.match(priv, /Searches in a language other than English, or written as a sentence, may be read by Cloudflare Workers AI, inside our hosting provider, to translate them into English and to find the product, any price limit and who it is for\./);
  assert.match(priv, /also use Cloudflare Turnstile/);
  assert.match(priv, /The Hub itself has no affiliate links; the links to retailers on those sites go through the Awin affiliate network, or for a few retailers through CJ \(Commission Junction\)\./);
  assert.match(priv, /the <a href="https:\/\/www\.awin\.com\/gb\/privacy">Awin privacy policy<\/a> and the <a href="https:\/\/www\.cj\.com\/legal\/privacy">CJ privacy policy<\/a>\./);
  assert.ok(!/sovrn|Featured pick/i.test(priv), 'no Sovrn privacy policy any more');
  const terms = readFileSync(`${PUB}/terms/index.html`, 'utf8');
  assert.match(terms, /<p class="lg-updated">Last updated: 7 November 2026<\/p>/);
  assert.match(terms, /operated by Gear World \(run by Evangelos Kalogerakis, United Kingdom\)/);
  assert.match(readFileSync(`${PUB}/contact/index.html`, 'utf8'), /and for business enquiries from retailers and affiliate networks, email/);
  // The Hub really has no affiliate link: nothing on it goes to Awin, a retailer redirect or /out/ / /go/.
  for (const f of hubFiles()) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!/awin1\.com|\/out\/\d|\/go\/[a-z0-9]/.test(text), `${f}: an affiliate link`);
  }
  // The sites: privacy, cookies and terms changed on 7/11/2026 (L101) and again on 8/11/2026 (Turnstile on the
  // "Get deal updates" form, L106), so their date says so.
  // And on 9/11/2026 (Awin or CJ, L107), on 15/11/2026 (the cookie gw_for of the Group's country links, L160), and on
  // 17/11/2026 (translated, EU GDPR and EU consumer law, L176), and on 18/11/2026 (the small sign-up window and "Remind
  // me on 27 Nov", L182).
  assert.match(readFileSync('src/pages/info.js', 'utf8'), /const UPDATED = '(18 November 2026';\nconst UPDATED_ISO = '2026-11-18|23 November 2026';\nconst UPDATED_ISO = '2026-11-23|2 December 2026';\nconst UPDATED_ISO = '2026-12-02|5 December 2026';\nconst UPDATED_ISO = '2026-12-05|11 December 2026';\nconst UPDATED_ISO = '2026-12-11|19 December 2026';\nconst UPDATED_ISO = '2026-12-19|17 December 2026';\nconst UPDATED_ISO = '2026-12-17)';/); // L218: the cookies page names the app row's browser storage; L235: the Yadore box
});

function hub() {
  const window = { addEventListener() {}, dispatchEvent() {} };
  vm.runInNewContext(readFileSync(`${PUB}/hub-v2.js`, 'utf8'), { window, document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, Intl, console });
  return window.GearWorldHubV2;
}

test('the Hub deals slides speak of the retailers\' codes only while one runs, otherwise of the e-mail sign-up', () => {
  const h = hub();
  const deals = JSON.parse(readFileSync(`${PUB}/hub-deals.json`, 'utf8')).deals;
  const at = d => Date.parse(`${d}T12:00:00Z`);
  const dealsSlides = Array.from(h.campaigns.filter(c => c.href === '#deals').map(c => c.id)).sort();
  assert.deepEqual(dealsSlides, ['black-friday', 'halloween', 'winter-sales']);
  const winter = h.campaigns.find(c => c.id === 'winter-sales');
  const signUp = { text: 'soonText', cta: 'soonCta', href: '#newsletter' };
  assert.deepEqual({ ...h.campaignView(winter, deals, true, at('2026-12-28')) }, { text: 'bfText', cta: 'bfCta', href: '#deals' }, 'a code runs until 31/12');
  assert.deepEqual({ ...h.campaignView(winter, deals, true, at('2027-01-05')) }, signUp, 'no code runs on 5/1/2027');
  assert.deepEqual({ ...h.campaignView(winter, [], true, at('2026-12-28')) }, signUp, 'an empty list');
  assert.deepEqual({ ...h.campaignView(winter, deals, false, at('2026-12-28')) }, signUp, 'while the list is loading');
  for (const id of ['christmas', 'new-year-fitness', 'valentines-day', 'black-friday-soon']) {
    const c = h.campaigns.find(x => x.id === id);
    assert.deepEqual({ ...h.campaignView(c, [], false) }, { text: c.text, cta: c.cta, href: c.href }, `${id} does not depend on the deals`);
  }
  assert.equal(h.hasRealDeals(deals, true, at('2026-12-28')), true);
  assert.equal(h.hasRealDeals(deals, false, at('2026-12-28')), false);
  // The winter slide is named after the season, like the others ("... across 13 sites", L336), never "sales".
  assert.equal(h.strings.salesTitle[0], 'After Christmas across 13 sites'); // L336: sites, never Gear Worlds
  for (const k of ['salesTitle', 'salesEyebrow']) {
    assert.equal(h.strings[k].length, 12);
    for (const t of h.strings[k]) assert.ok(!/sale|soldes|saldi|rebajas|saldos|uitverkoop|ulje|reduceri|распродаж|εκπτώσ|Schlussverkauf/i.test(t), `${k}: ${t}`);
  }
  // The button of the seasonal video follows the same rule.
  const js = readFileSync(`${PUB}/hub-v2.js`, 'utf8');
  assert.equal((js.match(/hasRealDeals\(deals, dealsLoaded\) \? tx\("bfCta"\) : tx\("soonCta"\)/g) || []).length, 2);
  assert.ok(!/activeDeals\(deals\)\.length \|\| !dealsLoaded/.test(js), 'no "See the deals" before the list has loaded');
  assert.ok(h.strings.ideaTrainers[3] === 'Chaussures de sport');
});

test('the Hub: styles.css (not loaded by the page) keeps no rule of the sponsored card; new ?v= for the changed files', () => {
  const css = readFileSync(`${PUB}/styles.css`, 'utf8');
  assert.ok(!/gwh-business|sponsor|shop/i.test(css));
  const index = readFileSync(`${PUB}/index.html`, 'utf8');
  assert.ok(!/\/styles\.css/.test(index), 'the page does not load styles.css');
  assert.ok(/\/translations\.js\?v=(20261108-cleanup1|20261114-badges\d+|20261117-lang\d+|20261120-search\d+|20261201-pl\d+|20261207-look\d+|20261210-gr\d+|20261213-shop\d+|20261218-sites1)/.test(index), 'translations.js (a later version since L153, L175, L180)');
  assert.ok(/\/hub-v2\.css\?v=(20261108-cleanup1|20261109-compliance\d+|20261116-stores\d+|20261120-popup\d+|20261123-mega\d+|20261123-app\d+|20261207-look\d+|20261217-app\d+)/.test(index), 'hub-v2.css (a later version since L107; L166 the Stores card; L218 the Google Play row)');
  assert.ok(!/partner/i.test(index));
});

test('the Hub sitemap has /about/ (owner, 7/11/2026); the tools ask this release\'s phrases', async () => {
  const body = await sitemapBody('new');
  assert.ok(body.includes('<loc>https://gearworldhub.com/about/</loc>'));
  const hubTool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  // The releases after this one ask their own phrases (L105 robots.txt: HUB ROBOTS; L106 security fixes: HUB SECURITY).
  // L107 Google Ads compliance: HUB COMPLIANCE (live 9/11/2026). L109 gift guide prices: HUB GUIDE PRICES (live 9/11/2026).
  // L119 Mitgo verification and guide prices of 13/11/2026: HUB MITGO.
  // L121 Sovrn Commerce link of 14/11/2026: HUB SOVRN (L119 HUB MITGO live 13/11/2026).
  // L150 Impact verification of 14/11/2026: HUB IMPACT (L121 HUB SOVRN live 14/11/2026 16:50).
  // L153 delivery badges of 14/11/2026: HUB BADGES (L150 HUB IMPACT live 14/11/2026 18:48).
  // L166 Stores of 16/11/2026: HUB STORES (L153 HUB BADGES live 14/11/2026 19:53).
  // L173 search model of 17/11/2026: HUB AI (L166 HUB STORES live 16/11/2026 20:12).
  // L180 search typed as a sentence (Idea 9) of 20/11/2026: HUB SEARCH (L173-L177 HUB AI live 17/11/2026 18:39).
  // L271 (2/12/2026): NO TEMU, after L254 CHRISTMAS DELIVERY of 30/11/2026 (HUB SEARCH: L180 to L252).
  // L282 (7/12/2026): the new look, HUB LOOK (L271 HUB NO TEMU live 3/12/2026).
  // L282 (6/12/2026): white first, HUB LIGHT (HUB LOOK live 6/12/2026 13:42).
  // L293 (10/12/2026): gearworld.gr, HUB GR (HUB LIGHT live 6/12/2026, the Christmas strip L286 9/12/2026).
  assert.ok(hubTool.includes("$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW'") && hubTool.includes("$PhraseLive = 'ΕΓΚΡΙΝΩ HUB GR LIVE'") && hubTool.includes("$PhraseDomain = 'ΕΓΚΡΙΝΩ HUB GR DOMAIN'"));
  assert.ok(!/\$Phrase(Preview|Live) = 'ΕΓΚΡΙΝΩ HUB (COMPLIANCE|SECURITY|ROBOTS|CLEANUP|WORDING|ADS|GUIDES|GUIDE PRICES|MITGO|SOVRN|IMPACT|BADGES|STORES|REGISTRY|AI|SEARCH|NO TEMU|LOOK|LIGHT) /.test(hubTool), 'no phrase of an earlier release');
  assert.ok(hubTool.includes("$PhraseRemovePreview = 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'"));
  const tests = readFileSync('tests/run-tests.ps1', 'utf8');
  assert.ok(tests.includes("'egkrino hub gr preview'") && tests.includes("'egkrino hub gr live'") && !/HUB LIGHT (PREVIEW|LIVE)|hub light (preview|live)|HUB LOOK (PREVIEW|LIVE)|hub look (preview|live)|HUB NO TEMU (PREVIEW|LIVE)|hub no temu (preview|live)|CHRISTMAS DELIVERY (PREVIEW|LIVE)|christmas delivery (preview|live)|HUB WORDING|hub wording|HUB CLEANUP|hub cleanup|HUB ROBOTS|hub robots|hub security (preview|live)|hub compliance (preview|live)|hub guide prices (preview|live)|hub mitgo (preview|live)|hub sovrn (preview|live)|hub impact (preview|live)|hub badges (preview|live)|hub stores (preview|live)|hub ai (preview|live)|HUB AI (PREVIEW|LIVE)/.test(tests));
  const sitesTool = readFileSync('tools/ads-fixes-sites.ps1', 'utf8');
  assert.ok(sitesTool.includes("$Phrase = 'ΕΓΚΡΙΝΩ ADS FIXES'"));
  assert.ok(sitesTool.includes("'Browse by category'") && sitesTool.includes('data-i18n-keep="0"'), 'the live check looks for the L103 wording');
  // Colours the owner can tell apart (lessons L35): no red or green in the report.
  assert.ok(!/-ForegroundColor (Green|Red)|'(Green|Red)'/.test(sitesTool));
  assert.ok(readFileSync('tools/gwh-sitemap.ps1', 'utf8').includes('15 σελίδες')); // L254: the live sitemap had 14, the new one 15
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\n\| L103 \|/);
});
