// Big Christmas gifts (owner, 9 Dec 2026: "first among the guides"): a Mega Stores guide of 8 big presents (console,
// laptop, gaming PC, tablet, headphones, smart TV, robot vacuum, drone or camera), each idea with `tech: true`, a real
// category of its Gear World site, the Amazon and eBay buttons of the UK view (L289) and its texts in the 12 languages.
// And the 301 of a store or guide address typed with capitals (/stores/eBay/ to /stores/ebay/). Fake fetch, a fixed
// day, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../../sites/ogw/site.config.js';
import dictionaries from '../../sites/ogw/i18n.js';
import { createGuidesWorker, gearWorldUrl, guideImage, pagePaths } from '../../src/marketplace-guides.js';
import { GEAR_WORLDS } from '../../promos/network.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-12-10T14:00:00Z');
const ON = { AMAZON_LINKS: 'on' };
const OFF = {};
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const SLUG = 'big-christmas-gifts';
const guide = site.guides.find(g => g.slug === SLUG);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function fakeFetch() {
  return async () => new Response(JSON.stringify({ ok: true, products: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function get(path, { cc = 'GB', env = ON, method = 'GET' } = {}) {
  const w = createGuidesWorker(site, { fetch: fakeFetch(), cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { method, headers: { 'user-agent': BROWSER } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, env);
  return { r, text: method === 'HEAD' ? '' : await r.text() };
}
const ideasPart = text => (text.match(/<ol class="ideas">[\s\S]*?<\/ol>/) || [''])[0];
// Every English text of the guide: what the UK page shows and what every other country reads (whyAbroad).
const texts = g => [g.title, g.teaser, g.intro, ...g.ideas.flatMap(i => [i.name, i.why, ...(i.whyAbroad ? [i.whyAbroad] : [])])];

test('Big Christmas gifts: the first guide, 8 big presents, each a real category of its Gear World site and tech: true', async () => {
  assert.ok(guide, 'the guide exists');
  assert.equal(site.guides[0].slug, SLUG, 'first among the guides (owner, 9 Dec 2026)');
  assert.equal(guide.title, 'Big Christmas gifts');
  assert.ok(guide.teaser && guide.intro.includes('These are ideas, not picks: each button opens a page with current models, so you compare models, sellers and prices yourself.'));
  assert.equal(guide.ideas.length, 8);
  assert.deepEqual(guide.ideas.map(i => [i.name, i.gw, i.cat]), [
    ['Games console', 'PGW', 'consoles'],
    ['Laptop', 'TGW', 'laptops-computing'],
    ['Gaming PC', 'PGW', 'pcs-laptops'],
    ['Tablet', 'TGW', 'laptops-computing'],
    ['Noise-cancelling headphones', 'TGW', 'audio'],
    ['Smart TV', 'TGW', 'tv-home-cinema'],
    ['Robot vacuum', 'HGW', 'home-appliances'],
    ['Drone or camera', 'TGW', 'cameras-drones']
  ]);
  const configs = {};
  for (const w of GEAR_WORLDS) configs[w.code] = (await import(`../../sites/${w.code.toLowerCase()}/site.config.js`)).default;
  for (const i of guide.ideas) {
    assert.equal(i.tech, true, `${i.name}: tech: true (the tech stores' buttons)`);
    assert.ok((configs[i.gw].categories || []).some(k => k.slug === i.cat), `${i.name}: ${i.gw} has the category ${i.cat}`);
    assert.equal(gearWorldUrl(i.gw, i.cat), `https://${configs[i.gw].domain}/category/${i.cat}/`);
    assert.ok(i.q && i.q.length <= 60 && i.q === i.q.toLowerCase(), `${i.name}: short search words`);
    // A text written for the UK has its own line for every other country (L210).
    if (/\bUK\b|TV Licence|\bCAA\b/.test(i.why)) assert.ok(i.whyAbroad && !/\bUK\b|TV Licence|\bCAA\b/.test(i.whyAbroad), `${i.name}: whyAbroad`);
  }
  // The CAA's rules (2026): a Flyer ID from 100 g; an Operator ID from 250 g, or from 100 g with a camera.
  const drone = guide.ideas.find(i => i.name === 'Drone or camera');
  assert.match(drone.why, /100 g or more needs a Flyer ID from the CAA, and an Operator ID too if it has a camera or weighs 250 g or more/);
  assert.equal(guideImage(guide), 'worlds/tgw.jpg', 'its photo: Technology Gear World (5 of its 8 ideas)');
  // Wording (L101, L103, L107): no prices, no "best", "deals", "sale", "save", "shop" and the rest.
  const BANNED = /£|€|\d\s?%|\bbest\b|\bdeals?\b|\bsale\b|\bsave\b|\bshop\b|buy now|\bcheapest\b|lowest price|black friday|\bofficial\b|\bpartners?\b|\boffers?\b|\bdiscounts?\b/i;
  for (const s of texts(guide)) assert.ok(!BANNED.test(s), `"${s}"`);
});

test('Big Christmas gifts: the UK view has an Amazon and an eBay button per idea, the Gear World category, never /out/', async () => {
  const { r, text } = await get(`/guides/${SLUG}/`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Language'), 'en-GB');
  assert.ok(text.includes(`<h1>${esc(guide.title)}</h1>`));
  const part = ideasPart(text);
  for (const i of guide.ideas) {
    assert.ok(part.includes(`<h2>${esc(i.name)}</h2>`), i.name);
    assert.ok(part.includes(`<p>${esc(i.why)}</p>`), `${i.name}: the UK text`);
  }
  const amazon = [...part.matchAll(/<a class="btn btn-market" href="([^"]*)" rel="sponsored nofollow noopener" target="_blank"(?: ping="[^"]*")?>See prices on Amazon<\/a>/g)].map(m => new URL(m[1].replace(/&amp;/g, '&')));
  assert.equal(amazon.length, 8, 'one Amazon button per idea');
  assert.deepEqual(amazon.map(u => u.searchParams.get('k')), guide.ideas.map(i => i.q));
  for (const u of amazon) assert.equal(u.hostname + u.searchParams.get('tag'), 'www.amazon.co.ukgearworld04-21');
  const ebay = [...part.matchAll(/<a class="btn btn-market btn-ebay" href="([^"]*)" rel="sponsored nofollow noopener" target="_blank"(?: ping="[^"]*")?>See prices on eBay<\/a>/g)].map(m => new URL(m[1].replace(/&amp;/g, '&')));
  assert.equal(ebay.length, 8, 'one eBay button per idea (L289)');
  for (const [n, u] of ebay.entries()) {
    assert.equal(u.hostname, 'www.ebay.co.uk');
    assert.equal(u.searchParams.get('_nkw'), guide.ideas[n].q);
    assert.equal(u.searchParams.get('campid'), site.ebay.campid);
    assert.equal(u.searchParams.get('customid'), `ogw-guides-${SLUG}`);
  }
  for (const i of guide.ideas) assert.ok(part.includes(`href="${gearWorldUrl(i.gw, i.cat)}"`), `${i.name}: its Gear World category`);
  assert.ok(!/href="[^"]*\/(out|go)\//.test(text), 'never /out/ or /go/');
  // awin1.com only in the Joybuy and AliExpress buttons of the 8 tech ideas (merge with the buttons branch, L294).
  const awin = [...text.matchAll(/<a class="btn btn-market btn-(joybuy|aliexpress)" href="(https:\/\/www\.awin1\.com\/[^"]*)" rel="sponsored nofollow noopener" target="_blank"(?: ping="[^"]*")?>/g)];
  assert.equal(awin.length, 16, 'one Joybuy and one AliExpress button per tech idea');
  assert.equal((text.match(/awin1\.com/g) || []).length, 16, 'awin1.com nowhere else');
  for (const m of awin) assert.ok(new URL(m[2].replace(/&amp;/g, '&')).searchParams.get('clickref').length <= 50, 'clickref ≤ 50');
  assert.match(text, /<strong>#ad<\/strong>/, '#ad at the top');
  // Without Amazon links: no marketplace button, the Gear World buttons stay.
  const off = ideasPart((await get(`/guides/${SLUG}/`, { env: OFF })).text);
  assert.ok(!/amazon|ebay/i.test(off));
  assert.equal((off.match(/class="btn btn-gw"/g) || []).length, 8);
});

test('Big Christmas gifts: from Greece the page is in Greek, with the texts for abroad and no English text left', async () => {
  const { r, text } = await get(`/guides/${SLUG}/`, { cc: 'GR' });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Language'), 'el-GR');
  const el = dictionaries['el-GR'];
  assert.ok(text.includes(`<h1>${esc(el[guide.title])}</h1>`), 'the Greek title');
  assert.ok(text.includes(esc(el[guide.intro])), 'the Greek intro');
  const part = ideasPart(text);
  for (const i of guide.ideas) {
    assert.ok(part.includes(`<h2>${esc(el[i.name])}</h2>`), `${i.name}: Greek name`);
    assert.ok(part.includes(`<p>${esc(el[i.whyAbroad || i.why])}</p>`), `${i.name}: the Greek text for abroad`);
  }
  // No English text left: the names in the list of ideas, every longer text anywhere on the page.
  for (const i of guide.ideas) assert.ok(!part.includes(`<h2>${esc(i.name)}</h2>`), `no English name left: "${i.name}"`);
  for (const s of texts(guide).filter(x => x.length > 20)) assert.ok(!text.includes(esc(s)), `no English text left: "${s}"`);
  // Greece: no Amazon UK or eBay UK buttons (L210, L289), never /out/.
  assert.ok(!/amazon\.co\.uk\/s\?|ebay\.co\.uk/.test(part));
  assert.ok(!/href="[^"]*\/(out|go)\//.test(text));
  // The home page of Greece lists it first among the guides, in Greek.
  const home = (await get('/', { cc: 'GR' })).text;
  const cards = [...home.matchAll(/<li class="card"><h3><a href="\/guides\/([a-z0-9-]+)\/[^"]*">([^<]*)<\/a><\/h3>/g)];
  assert.equal(cards[0][1], SLUG);
  assert.equal(cards[0][2], esc(el[guide.title]));
});

test('Big Christmas gifts: every text in all 11 dictionaries, translated, Greek in Greek letters', () => {
  assert.equal(Object.keys(dictionaries).length, 11);
  const kept = new Set(['Laptop', 'Tablet', 'Smart TV']);
  for (const [lang, d] of Object.entries(dictionaries)) {
    for (const s of texts(guide)) {
      assert.ok(typeof d[s] === 'string' && d[s].trim(), `${lang}: "${s}"`);
      if (!kept.has(s)) assert.notEqual(d[s], s, `${lang}: "${s}" is translated`);
      for (const n of ['PlayStation', 'Xbox', 'Switch', 'Android', 'HDMI', 'BBC iPlayer', 'TV Licence', 'Flyer ID', 'Operator ID', 'CAA']) {
        if (s.includes(n)) assert.ok(d[s].includes(n), `${lang}: "${n}" stays in "${d[s]}"`);
      }
    }
  }
  for (const s of texts(guide)) assert.match(dictionaries['el-GR'][s], /[Ͱ-Ͽ]/, `el-GR: "${s}"`);
});

test('the home page: the guide is the first card and the first guide button of the hero', async () => {
  const { text } = await get('/');
  const cards = [...text.matchAll(/<li class="card"><h3><a href="\/guides\/([a-z0-9-]+)\/"/g)].map(m => m[1]);
  assert.equal(cards[0], SLUG);
  assert.equal(cards.length, site.guides.length + 1, 'every guide and the checks article');
  const jumps = [...text.matchAll(/<a class="jump" href="\/guides\/([a-z0-9-]+)\/">/g)].map(m => m[1]);
  assert.equal(jumps[0], SLUG);
});

test('the sitemap lists /guides/big-christmas-gifts/, with or without Amazon links', async () => {
  for (const env of [ON, OFF]) {
    const { text } = await get('/sitemap.xml', { env });
    assert.ok(text.includes(`<loc>${LIVE}/guides/${SLUG}/</loc>`));
  }
  assert.ok(pagePaths(site, 'on').includes(`/guides/${SLUG}/`));
});

test('a store or guide address with capitals answers 301 to the lowercase address, keeping the query string', async () => {
  const cases = [
    ['/stores/eBay/', '/stores/ebay/'],
    ['/stores/eBay', '/stores/ebay/'],
    ['/stores/EBAY/?lang=el-GR', '/stores/ebay/?lang=el-GR'],
    ['/stores/eBay/?utm_source=x&b=2', '/stores/ebay/?utm_source=x&b=2'],
    ['/Stores/Amazon/', '/stores/amazon/'],
    ['/stores/AliExpress-UK/Gaming/?page=2', '/stores/aliexpress-uk/gaming/?page=2'],
    ['/guides/Big-Christmas-Gifts', `/guides/${SLUG}/`],
    ['/guides/BIG-CHRISTMAS-GIFTS/?lang=de-DE', `/guides/${SLUG}/?lang=de-DE`],
    [`/guides/${site.checks.slug.toUpperCase()}/`, `/guides/${site.checks.slug}/`],
    ['/GR/stores/Parex-GR/', '/gr/stores/parex-gr/']
  ];
  for (const [from, to] of cases) {
    const { r } = await get(from);
    assert.equal(r.status, 301, from);
    assert.equal(r.headers.get('Location'), LIVE + to, from);
    assert.equal((await get(from, { method: 'HEAD' })).r.status, 301, `${from}: HEAD too`);
  }
  // The lowercase addresses answer as before (no loop).
  assert.equal((await get('/stores/ebay/')).r.status, 200);
  assert.equal((await get(`/guides/${SLUG}/`)).r.status, 200);
  // Unknown slugs, or a guide under a country edition, are not redirected: the 404 of before.
  for (const p of ['/stores/NoSuchStore/', '/guides/No-Such-Guide/', '/GR/guides/Big-Christmas-Gifts/', '/XX/stores/eBay/']) {
    const { r } = await get(p);
    assert.notEqual(r.status, 301, p);
  }
  assert.equal((await get('/stores/NoSuchStore/')).r.status, 404);
  assert.equal((await get('/guides/No-Such-Guide/')).r.status, 404);
});
