// Mega Stores follow-up of 10 Dec 2026 (chat 1), three small fixes for the next Mega Stores deploy:
// 1. No «best»/«better» in our guide texts, in any language (the tech guide's intro "Tech gifts work best when…", and the
//    three other "better" lines the same check found), lessons L107: no claim we cannot prove.
// 2. The 7 checks (/guides/black-friday-checks-before-you-choose/): Black Friday and Cyber Monday 2026 are over, so after
//    Cyber Monday (site.cyberMonday, the day the hero's Black Friday button already uses, L208) the lists, the guide pages
//    and the page itself say "7 checks before you choose"; the address and the steps stay the same.
// 3. The legal pages name Awin (the Joybuy and AliExpress buttons of the tech ideas go through awin1.com), like the
//    Linkwise part of L226, with the 13 sites' Awin privacy link, and "Last updated: 11 December 2026" (L103).
// Fake fetch, fixed days, never the network; no link is opened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import site from '../../sites/ogw/site.config.js';
import { createGuidesWorker, checksText, blackFridayParts, countdown, pagePaths, ukDay } from '../../src/marketplace-guides.js';

const LIVE = 'https://megastoresgearworld.com';
const ON = { AMAZON_LINKS: 'on' };
const OFF = { AMAZON_LINKS: 'off' };
const PRE = { AMAZON_LINKS: 'preview' };
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const LANGS = ['el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'pl-PL', 'sq-AL', 'ro-RO', 'ru-RU'];
const DICTS = Object.fromEntries(LANGS.map(l => [l, JSON.parse(readFileSync(`sites/ogw/i18n/${l}.json`, 'utf8'))]));
const at = day => Date.parse(`${day}T12:00:00Z`);
const CHECKS = `/guides/${site.checks.slug}/`;

function fakeFetch() {
  return async () => new Response(JSON.stringify({ ok: true, products: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function get(path, { cc = 'GB', env = ON, s = site, day = '2026-12-10', lang = '' } = {}) {
  const w = createGuidesWorker(s, { fetch: fakeFetch(), cache: null, now: () => at(day) });
  const url = lang ? `${LIVE}${path}${path.includes('?') ? '&' : '?'}lang=${lang}` : LIVE + path;
  const req = new Request(url, { headers: { 'user-agent': BROWSER } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, env);
  return { r, text: await r.text() };
}
const visible = text => text.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const tag = (text, name) => ((text.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1] || '');

// «best» and «better» in every language of the site (and the comparative and superlative forms of "good").
const BEST = {
  'en-GB': /\b(best|better)\b/i,
  'el-GR': /καλύτερ/i,
  'de-DE': /\bbeste[nrs]?\b|\bbesser|am besten/i,
  'fr-FR': /meilleur|\bmieux\b/i,
  'it-IT': /miglior|\bmeglio\b/i,
  'es-ES': /\bmejor(es)?\b/i,
  'pt-PT': /\bmelhor(es)?\b/i,
  'nl-NL': /\bbeste?\b|\bbeter\b|het best\b/i,
  'pl-PL': /najlep|lepsz|\blepiej\b/i,
  'sq-AL': /më (i |e |të )?mir/i,
  'ro-RO': /mai bun|cel mai bine|\bmai bine\b/i,
  'ru-RU': /лучш|\bлучше\b/i
};
// The words of L103 and L107 in every language (the lists of tests/worker/ogw-i18n.test.mjs).
const EN_BAD = /\bshop\b|\bshopping\b|\bcart\b|\bbasket\b|buy now|\bofficial\b|\bpartners?\b|\btrusted\b|free delivery|\bdeals?\b|\bsale\b|\bsave\b|\d\s?%|lowest price|best price|\bdiscounts?\b|\boffers?\b|\bcheapest\b/i;
const BAD = {
  'el-GR': /προσφορ|έκπτωσ|εκπτώσ|εξοικονομ|γλιτώ|φθην|χαμηλότερη τιμή|επίσημ|καλάθι|συνεργαζόμεν|στους συνεργάτες/i,
  'de-DE': /Angebot|Rabatt|\bSale\b|sparen|Schnäppchen|günstigst|niedrigste|Partner|offiziell|Warenkorb/i,
  'fr-FR': /\boffres?\b|promo|réduction|remise|soldes|économis|bon plan|partenaire|officiel|panier|boutique/i,
  'it-IT': /offert|scont|saldi|risparmi|partner|ufficial|carrello/i,
  'es-ES': /\bofertas?\b|descuento|rebaja|ahorr|asociad|oficial|carrito/i,
  'pt-PT': /\bofertas?\b|promoç|desconto|saldos|poupa|econom|parceir|oficial|carrinho/i,
  'nl-NL': /aanbieding|korting|uitverkoop|bespa|partner|officieel|winkelwagen/i,
  'pl-PL': /promocj|ofert|rabat|zniżk|wyprzeda|oszczęd|obniżk|przecen|oficjaln|koszyk/i,
  'sq-AL': /ofert|zbritje|ulje|kursen|partner|zyrtar|shport/i,
  'ro-RO': /ofert|reducere|reduceri|promoți|economis|partener|oficial|coș\b/i,
  'ru-RU': /скидк|распродаж|акци[яию]|предложени|сэконом|выгод|официальн|корзин/i
};

const TECH_INTRO = 'Tech gifts are easier to choose when they fit what someone already has. Check which phone or system the gift works with before you choose.';
const NEW_TEXTS = [
  TECH_INTRO,
  'Pick a scent he already likes, even in a small bottle, rather than a big bottle of a guess.',
  'Look for a small set of the knives that get used every day, rather than a block of twelve.',
  'Cabin bags, packing cubes, travel tech and a neck pillow for the way.'
];
const OLD_TEXTS = [
  'Tech gifts work best when they fit what someone already has. Check which phone or system the gift works with before you choose.',
  'A smaller bottle of a scent he likes is better than a big bottle of a guess.',
  'Three good knives are better than a block of twelve.',
  'Cabin bags, packing cubes, travel tech and better sleep on the way.'
];
const CHECKS_TITLE = '7 checks before you choose';
const CHECKS_INTRO = 'These checks take a few minutes and work on any marketplace, on any day of the year.';
const AWIN_MONEY = 'On the tech gift ideas, the buttons that open a search on {0} are our own affiliate links through Awin, an affiliate network. If you buy after following one, the store may pay us a commission. You pay the same price as you would if you went to the store directly.';
const AWIN_PRIVACY = 'On the tech gift ideas, the buttons that open a search on {0} first pass through Awin (awin1.com), which records the click and may set a cookie so the store can pay the commission.';
const AWIN_POLICY = 'Awin privacy policy';

// ---------------------------------------------------------------- 1. «best»

test('follow-up 1: the tech guide intro says "easier to choose", in every language, with no best or better', async () => {
  const tech = site.guides.find(g => g.slug === 'tech-gift-ideas');
  assert.equal(tech.intro, TECH_INTRO);
  const en = await get('/guides/tech-gift-ideas/');
  assert.equal(en.r.status, 200);
  assert.ok(en.text.includes(`<p class="lede">${TECH_INTRO}</p>`), 'the English intro');
  const el = visible((await get('/guides/tech-gift-ideas/', { lang: 'el-GR' })).text);
  assert.ok(el.includes('Τα δώρα τεχνολογίας διαλέγονται πιο εύκολα όταν ταιριάζουν με όσα έχει ήδη κάποιος.'), 'the Greek intro');
  assert.ok(!/καλύτερ/.test(DICTS['el-GR'][TECH_INTRO]), 'no «καλύτερα» in Greek');
  for (const l of LANGS) {
    assert.ok(DICTS[l][TECH_INTRO], `${l}: translated`);
    assert.ok(!BEST[l].test(DICTS[l][TECH_INTRO]) && !BEST['en-GB'].test(DICTS[l][TECH_INTRO]), `${l}: "${DICTS[l][TECH_INTRO]}"`);
  }
});

test('follow-up 1: no best or better in any guide text of ours (config) or any translation of it (11 dictionaries)', () => {
  const ours = JSON.stringify({ guides: site.guides, checks: site.checks, stores: site.stores.map(s => s.line || '') });
  assert.ok(!BEST['en-GB'].test(ours), `config: "${(ours.match(/.{0,60}\b(best|better)\b.{0,40}/i) || [])[0]}"`);
  for (const l of LANGS) {
    for (const [k, v] of Object.entries(DICTS[l])) {
      assert.ok(!BEST['en-GB'].test(k), `a dictionary key with best or better: "${k}"`);
      assert.ok(!BEST[l].test(v), `${l}: "${v}"`);
    }
  }
  // The four texts that had it now have their own words, in every dictionary; the old ones are gone.
  for (const t of NEW_TEXTS) {
    assert.ok(JSON.stringify(site.guides).includes(JSON.stringify(t).slice(1, -1)), `config: ${t}`);
    for (const l of LANGS) assert.ok(DICTS[l][t] && DICTS[l][t] !== t, `${l}: ${t}`);
  }
  for (const t of OLD_TEXTS) for (const l of LANGS) assert.ok(!(t in DICTS[l]), `${l}: the old "${t}" is gone`);
});

// ---------------------------------------------------------------- 2. the 7 checks after Cyber Monday

test('follow-up 2: the checks keep the Black Friday title exactly in the window of the Black Friday block and hero button', () => {
  assert.equal(site.checks.slug, 'black-friday-checks-before-you-choose', 'the address stays (no broken links)');
  assert.deepEqual(site.checks.after, { title: CHECKS_TITLE, intro: CHECKS_INTRO });
  assert.ok(!/black friday/i.test(JSON.stringify(site.checks.after)));
  assert.equal(site.cyberMonday, '2026-11-30', 'the day the code already used (no new date)');
  // Every day from 1 Nov 2026 to 6 Jan 2027: Black Friday in the title only while the hero's Black Friday button and the
  // countdown say Black Friday (the existing logic, L208).
  for (let t = at('2026-11-01'); t <= at('2027-01-06'); t += 86400000) {
    const title = checksText(site, t).title;
    const bf = blackFridayParts(site, t) !== null;
    assert.equal(/Black Friday/.test(title), bf, `${ukDay(new Date(t))}: ${title}`);
    assert.equal(/Black Friday/.test(countdown(site, new Date(t))), bf, `${ukDay(new Date(t))}: the countdown agrees`);
  }
  // The change is at midnight in London: 30 Nov late evening still Cyber Monday, 1 Dec just after midnight the new title.
  assert.equal(checksText(site, Date.parse('2026-11-30T23:30:00Z')).title, 'Black Friday: 7 checks before you choose');
  assert.equal(checksText(site, Date.parse('2026-12-01T00:30:00Z')).title, CHECKS_TITLE);
  // With the 2026 dates nothing says Black Friday in 2027, not even on Black Friday 2027 itself.
  for (const d of ['2027-01-15', '2027-06-01', '2027-11-26', '2027-11-29', '2027-12-24']) {
    const k = checksText(site, at(d));
    assert.equal(k.title, CHECKS_TITLE, d);
    assert.equal(k.intro, CHECKS_INTRO, d);
  }
  // Once the dates of 2027 are set, the Black Friday title comes back only with the countdown (the same window).
  const next = { ...site, blackFriday: '2027-11-26', cyberMonday: '2027-11-29' };
  for (const d of ['2027-01-15', '2027-11-25', '2027-11-29', '2027-11-30']) {
    assert.equal(/Black Friday/.test(checksText(next, at(d)).title), blackFridayParts(next, at(d)) !== null, d);
  }
  // The steps and the address never change.
  for (const d of ['2026-11-19', '2026-12-10']) {
    const k = checksText(site, at(d));
    assert.equal(k.slug, site.checks.slug);
    assert.deepEqual(k.steps, site.checks.steps);
    assert.equal(k.steps.length, 7);
  }
});

test('follow-up 2: on 10 Dec the home list, the guide pages and the checks page say "7 checks before you choose", never Black Friday', async () => {
  const home = await get('/');
  assert.ok(home.text.includes(`<h3><a href="${CHECKS}">${CHECKS_TITLE}</a></h3>`), 'the home page list');
  for (const g of site.guides) {
    const { text } = await get(`/guides/${g.slug}/`);
    assert.ok(text.includes(`<a href="${CHECKS}">${CHECKS_TITLE}</a>`), `${g.slug}: the link under the ideas`);
    assert.ok(!/black friday/i.test(visible(text)), `${g.slug}: no Black Friday`);
  }
  const page = await get(CHECKS);
  assert.equal(page.r.status, 200);
  assert.equal(tag(page.text, 'title'), `${CHECKS_TITLE} | Mega Stores Gear World`);
  assert.equal(tag(page.text, 'h1'), CHECKS_TITLE);
  assert.ok(page.text.includes(`<p class="lede">${CHECKS_INTRO}</p>`));
  assert.equal((page.text.match(/<li><h2>/g) || []).length, 7, 'the 7 steps');
  for (const s of site.checks.steps) assert.ok(visible(page.text).includes(s.name), s.name);
  assert.ok(pagePaths(site, 'on').includes(CHECKS), 'still in the sitemap');
  // No page of the sitemap says Black Friday on 10 Dec (the UK, Greece), in English and Greek; only the address has the words.
  for (const p of pagePaths(site, 'on')) {
    for (const [cc, lang] of [['GB', ''], ['GR', 'el-GR']]) {
      const { r, text } = await get(p, { cc, lang });
      assert.ok(r.status === 200 || r.status === 404, `${p} ${cc}: ${r.status}`);
      assert.ok(!/black friday/i.test(visible(text)), `${p} ${cc}: "${(visible(text).match(/.{0,50}black friday.{0,30}/i) || [])[0]}"`);
    }
  }
  // In Greek: the new title and intro.
  const el = await get(CHECKS, { lang: 'el-GR' });
  assert.equal(tag(el.text, 'h1'), '7 έλεγχοι πριν διαλέξετε');
  assert.ok(visible(el.text).includes('Αυτοί οι έλεγχοι παίρνουν λίγα λεπτά και ισχύουν σε κάθε πλατφόρμα αγορών, οποιαδήποτε μέρα του χρόνου.'));
  assert.ok(visible((await get('/', { lang: 'el-GR' })).text).includes('7 έλεγχοι πριν διαλέξετε'));
});

test('follow-up 2: before Cyber Monday ended the pages had the Black Friday title, as before', async () => {
  for (const day of ['2026-11-19', '2026-11-30']) {
    const page = await get(CHECKS, { day });
    assert.equal(tag(page.text, 'h1'), 'Black Friday: 7 checks before you choose', day);
    assert.ok(page.text.includes(`<p class="lede">${site.checks.intro}</p>`), day);
    assert.ok((await get('/guides/tech-gift-ideas/', { day })).text.includes(`<a href="${CHECKS}">Black Friday: 7 checks before you choose</a>`), day);
  }
  assert.equal(tag((await get(CHECKS, { day: '2026-12-01' })).text, 'h1'), CHECKS_TITLE);
});

test('follow-up 2: the new title and intro in 11 languages, without Black Friday or the words of L103/L107', () => {
  for (const k of [CHECKS_TITLE, CHECKS_INTRO]) {
    assert.ok(!EN_BAD.test(k) && !/black friday/i.test(k), k);
    for (const l of LANGS) {
      const v = DICTS[l][k];
      assert.ok(v && v !== k, `${l}: "${k}" translated`);
      assert.ok(!/black friday/i.test(v) && !BAD[l].test(v) && !BEST[l].test(v), `${l}: "${v}"`);
    }
  }
  for (const l of LANGS) assert.ok(DICTS[l][CHECKS_TITLE].startsWith('7 '), `${l}: the number first`);
});

// ---------------------------------------------------------------- 3. Awin in the legal pages

test('follow-up 3: with Amazon links on, the UK legal pages say the Joybuy and AliExpress buttons go through Awin', async () => {
  const money = await get('/how-we-make-money/');
  assert.ok(money.text.includes('<h2 translate="no">Awin</h2>'), 'its own part, like Amazon and Linkwise');
  assert.ok(money.text.includes(`<p>${AWIN_MONEY.replace('{0}', '<span translate="no">Joybuy</span> and <span translate="no">AliExpress</span>')}</p>`), 'the names never translated');
  // The order of the parts: Amazon, Awin, then the Gear World sites.
  const i = n => money.text.indexOf(n);
  assert.ok(i('<h2 translate="no">Amazon</h2>') < i('<h2 translate="no">Awin</h2>') && i('<h2 translate="no">Awin</h2>') < i('<h2>The Gear World sites</h2>'));
  const privacy = await get('/privacy/');
  assert.ok(privacy.text.includes(AWIN_PRIVACY.replace('{0}', '<span translate="no">Joybuy</span> and <span translate="no">AliExpress</span>')), 'privacy: the click through awin1.com');
  assert.ok(privacy.text.includes(`<p><a href="https://www.awin.com/gb/privacy">${AWIN_POLICY}</a></p>`), 'privacy: the Awin privacy policy');
  // The same address as the 13 sites' approved privacy page (src/pages/info.js).
  assert.ok(readFileSync('src/pages/info.js', 'utf8').includes('<p><a href="https://www.awin.com/gb/privacy">Awin privacy policy</a></p>'));
  for (const p of ['/privacy/', '/cookies/', '/terms/']) {
    assert.ok(visible((await get(p)).text).includes('Last updated: 27 December 2026'), `${p}: the date moved on with the text (L103, L375)`);
  }
  // The pages' own words stay true: the guide page does have Awin links for this visitor.
  const guide = (await get('/guides/tech-gift-ideas/')).text;
  assert.ok(/href="https:\/\/www\.awin1\.com\/cread\.php\?/.test(guide), 'the buttons the legal pages describe');
});

test('follow-up 3: the Awin part only where the Awin buttons are (Amazon links on, the countries they show to)', async () => {
  const awinLinks = text => /awin1\.com\/cread\.php/.test(text);
  for (const [cc, env, label] of [['GB', ON, 'UK, on'], ['GB', PRE, 'UK, test address'], ['GB', OFF, 'UK, off'], ['GR', ON, 'Greece'], ['US', ON, 'the US'], ['DE', ON, 'Germany'], [null, ON, 'no country (a local test reads as the UK)']]) {
    const buttons = awinLinks((await get('/guides/tech-gift-ideas/', { cc, env })).text);
    const money = (await get('/how-we-make-money/', { cc, env })).text;
    const privacy = (await get('/privacy/', { cc, env })).text;
    assert.equal(money.includes('<h2 translate="no">Awin</h2>'), buttons, `${label}: how we make money`);
    assert.equal(privacy.includes('awin1.com'), buttons, `${label}: privacy`);
    assert.equal(/\bAwin\b/.test(money + privacy), buttons, `${label}: no word of Awin without its links`);
    assert.equal(buttons, cc !== 'GB' ? cc === null : env === ON, `${label}: buttons`);
  }
  // A store taken off the list: only the other one is named.
  const noAli = { ...site, stores: site.stores.filter(s => s.slug !== site.awinSearch.aliexpress.store) };
  const one = visible((await get('/how-we-make-money/', { s: noAli })).text);
  assert.ok(one.includes('open a search on Joybuy are our own affiliate links through Awin') && !one.includes('AliExpress'), 'Joybuy alone');
  // No Awin searches at all: no Awin part.
  const none = { ...site, awinSearch: {} };
  assert.ok(!/\bAwin\b/.test((await get('/how-we-make-money/', { s: none })).text + (await get('/privacy/', { s: none })).text), 'no Awin searches, no Awin part');
});

test('follow-up 3: the Awin texts in 11 languages: translated, Awin and the names kept, no words of L103/L107', async () => {
  for (const k of [AWIN_MONEY, AWIN_PRIVACY, AWIN_POLICY]) {
    assert.ok(!EN_BAD.test(k) && !/\b(official|partner|sells?)\b/i.test(k), k);
    for (const l of LANGS) {
      const v = DICTS[l][k];
      assert.ok(v && v !== k, `${l}: "${k}" translated`);
      assert.ok(v.includes('Awin'), `${l}: Awin stays`);
      assert.equal((v.match(/\{\d+\}/g) || []).join(), (k.match(/\{\d+\}/g) || []).join(), `${l}: the same {0}`);
      if (k !== AWIN_POLICY) assert.ok(!BAD[l].test(v) && !BEST[l].test(v), `${l}: "${v}"`);
    }
  }
  for (const l of LANGS) {
    assert.ok(DICTS[l][AWIN_PRIVACY].includes('Awin (awin1.com)'), `${l}: the address of the click`);
    // The 13 sites' approved words for the Awin privacy link (their dictionaries).
    assert.equal(DICTS[l][AWIN_POLICY], JSON.parse(readFileSync(`sites/bgw/public/assets/i18n/${l}.json`, 'utf8'))[AWIN_POLICY], `${l}: the 13 sites' words`);
  }
  for (const l of ['el-GR', 'de-DE', 'ru-RU']) {
    const money = (await get('/how-we-make-money/', { lang: l })).text;
    assert.ok(money.includes('<span translate="no">Joybuy</span>') && money.includes('<span translate="no">AliExpress</span>'), `${l}: the names as they are`);
    assert.ok(visible(money).includes(DICTS[l][AWIN_MONEY].split('{0}')[0].trim()), `${l}: the translated sentence`);
  }
  const el = visible((await get('/how-we-make-money/', { lang: 'el-GR' })).text);
  assert.ok(el.includes('τα κουμπιά που ανοίγουν αναζήτηση στα καταστήματα Joybuy και AliExpress είναι δικά μας affiliate links μέσω του Awin'), 'Greek');
  const elp = visible((await get('/privacy/', { lang: 'el-GR' })).text);
  assert.ok(elp.includes('περνούν πρώτα από το Awin (awin1.com)') && elp.includes('Πολιτική απορρήτου του Awin'), 'Greek privacy');
});

test('follow-up: the 11 dictionaries keep the sites\' layout (code-point order, one space, a new line)', () => {
  for (const l of LANGS) {
    const raw = readFileSync(`sites/ogw/i18n/${l}.json`, 'utf8');
    const d = JSON.parse(raw);
    const sorted = {};
    for (const k of Object.keys(d).sort()) sorted[k] = d[k];
    assert.equal(raw, JSON.stringify(sorted, null, 1) + '\n', l);
    assert.deepEqual(Object.keys(d).sort(), Object.keys(DICTS['el-GR']).sort(), `${l}: the same texts as el-GR`);
  }
});
