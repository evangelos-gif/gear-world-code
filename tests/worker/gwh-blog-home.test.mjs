// The blog on the home page (lessons L361; owner, 23 Dec 2026: «Πάνω με λίνκ στο μπλογκ και κάρτα με τα τρία νεότερα άρθρα
// με Λινκ στον τίτλο τους», his marked screenshot, and «βγάλε το What are you looking for, το έχουμε και πιο κάτω»): the
// Worker takes the season card off the home page of gearworldhub.com and gearworld.gr, and with a published article of the
// page's language adds «Blog» / «Άρθρα» to the top menu and a card with the 3 newest articles in the card's place. Every
// piece is between <!--GWH-BLOG--> and <!--/GWH-BLOG-->, so the page without them is the file, byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import hub, { withBlogHome } from '../../sites/gwh/worker.js';
import {
  blogHomeHtml, blogHomeCardHtml, blogHomeArticles, withoutBlogHome, blogImage, BLOG_HOME_MAX, BLOG_HOME_CSS, BLOG_HOME_STYLE, BLOG_CACHE_VERSION
} from '../../sites/gwh/blog.js';

const MIGRATION = readFileSync('sites/gwh/migrations/0005_blog.sql', 'utf8');
const PUB = 'sites/gwh/public';
const FILE = readFileSync(`${PUB}/index.html`, 'utf8');
function memD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(MIGRATION);
  let reads = 0;
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { reads++; return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { reads++; const r = sql.prepare(text).get(...args); return r ? { ...r } : null; }
  });
  return { sql, prepare: t => stmt(t), get reads() { return reads; } };
}
const add = (db, lang, slug, title, day, extra = {}) => db.sql.prepare('INSERT INTO blog_articles (lang, slug, title, status, published_at, translation_of) VALUES (?, ?, ?, ?, ?, ?)')
  .run(lang, slug, title, extra.status ?? 'published', day, extra.translation_of ?? null);
const ASSETS = { fetch: async r => {
  let f = `${PUB}${new URL(r.url).pathname}`;
  if (f.endsWith('/')) f += 'index.html';
  return existsSync(f) ? new Response(readFileSync(f), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : new Response('Not found', { status: 404 });
} };
const req = (url, method = 'GET') => {
  const r = new Request(url, { method, headers: { 'User-Agent': 'Mozilla/5.0' } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  return r;
};
const ctx = { waitUntil: p => p };
const noCache = { default: { match: async () => undefined, put: async () => {} } };
async function withCaches(c, fn) {
  const before = globalThis.caches;
  globalThis.caches = c;
  try { return await fn(); } finally { globalThis.caches = before; }
}
const pieces = html => html.match(/<!--GWH-BLOG-->[\s\S]*?<!--\/GWH-BLOG-->/g) || [];

test('L361: no article: the season card is off (inside <div hidden>), no menu link, no card, and the page without the marks is the file', () => {
  const out = blogHomeHtml(FILE, 'en', []);
  assert.notEqual(out, FILE);
  assert.ok(out.includes('<!--GWH-BLOG--><div hidden><!--/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"'), 'the season card inside <div hidden>');
  assert.ok(!out.includes('data-gw-blog-home') && !out.includes('data-gw-blog-nav') && !out.includes(BLOG_HOME_CSS), 'nothing of the blog without an article');
  assert.equal(pieces(out).length, 2);
  assert.equal(withoutBlogHome(out), FILE, 'byte for byte the file');
});

test('L361: with articles: «Blog» after «Gift finder», the style in <head>, the 3 newest in the season card\'s place, each title a link', () => {
  const list = [
    { slug: 'newest', title: 'Newest <b>one</b> & more', published: '2026-12-23' },
    { slug: 'second', title: 'Second', published: '2026-12-22' },
    { slug: 'third', title: 'Third', published: '2026-12-21' },
    { slug: 'fourth', title: 'Fourth', published: '2026-12-20' }
  ];
  const out = blogHomeHtml(FILE, 'en', list);
  assert.equal(withoutBlogHome(out), FILE, 'byte for byte the file');
  assert.ok(out.includes('<a href="#gifts" data-gwh2="navGifts">Gift finder</a><!--GWH-BLOG--><a href="/blog/" data-gw-blog-nav>Blog</a><!--/GWH-BLOG-->'), 'the menu link right after «Gift finder»');
  assert.ok(out.includes(`<!--GWH-BLOG--><link rel="stylesheet" href="${BLOG_HOME_CSS}?v=${BLOG_CACHE_VERSION}"><!--/GWH-BLOG--></head>`), 'the style, from the Hub itself');
  const card = /<div class="gwh2-strip-box gwb-home-box" data-gw-blog-home="en">[\s\S]*?<\/section><\/div><div hidden><!--\/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"/.exec(out);
  assert.ok(card, 'the card stands where the season card was, and the season card is hidden');
  const links = [...card[0].matchAll(/<a class="gwb-home-title" href="([^"]+)">([^<]*)<\/a>/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(links, [['/blog/newest/', 'Newest &lt;b&gt;one&lt;/b&gt; &amp; more'], ['/blog/second/', 'Second'], ['/blog/third/', 'Third']], 'the 3 newest, titles as text, each a link to its article');
  assert.equal(BLOG_HOME_MAX, 3);
  assert.ok(card[0].includes('<span class="gwb-home-day">23 December 2026</span>') && card[0].includes('<a class="gwh2-btn" href="/blog/">All articles</a>'));
  assert.ok(!/\/out\/|\/go\/|£|€/.test(card[0]), 'no /out/, no /go/, no price');
  assert.ok(!card[0].includes('<img'), 'no picture in the rows: text only');
  assert.equal(pieces(out).length, 4);
});

test('L361: gearworld.gr gets «Άρθρα» and Greek days; a bad slug or an empty title is left out; another page is untouched', () => {
  const out = blogHomeHtml(FILE.replace('>Gift finder<', '>Ιδέες δώρων<'), 'el', [{ slug: 'dora-gia-ola', title: 'Δώρα για όλους', published: '2026-12-23' }, { slug: '../x', title: 'Bad', published: '2026-12-22' }, { slug: 'ok', title: '   ', published: '2026-12-21' }]);
  assert.ok(out.includes('<a href="#gifts" data-gwh2="navGifts">Ιδέες δώρων</a><!--GWH-BLOG--><a href="/blog/" data-gw-blog-nav>Άρθρα</a><!--/GWH-BLOG-->'));
  assert.ok(out.includes('data-gw-blog-home="el"') && out.includes('<span class="gwh2-eyebrow">Άρθρα του Gear World</span>') && out.includes('<span class="gwb-home-day">23 Δεκεμβρίου 2026</span>') && out.includes('>Όλα τα άρθρα</a>'));
  assert.equal([...out.matchAll(/class="gwb-home-title"/g)].length, 1, 'only the good row');
  assert.equal(blogHomeCardHtml('el', [{ slug: '../x', title: 'Bad', published: '2026-12-22' }]), '', 'no good row: no card');
  const about = '<html><head></head><body><nav><a href="#gifts" data-gwh2="navGifts">Gift finder</a></nav></body></html>';
  assert.equal(blogHomeHtml(about, 'en', [{ slug: 'a', title: 'A', published: '2026-12-23' }]), about, 'no season card: not the home page, nothing changes');
  assert.equal(blogHomeHtml(FILE, 'fr', [{ slug: 'a', title: 'A', published: '2026-12-23' }]), FILE, 'only English and Greek');
});

test('L361 (Blog · Άρθρα 23/12): a small picture beside each title, the article\'s own and ours only', () => {
  const card = blogHomeCardHtml('en', [
    { slug: 'a', title: 'A', published: '2026-12-23', image: '/blog-january-sales-2027.jpg' },
    { slug: 'b', title: 'B', published: '2026-12-22', image: 'https://evil.com/x.jpg' },
    { slug: 'c', title: 'C', published: '2026-12-21', image: 'https://gearworld.gr/blog-giortes-ianouariou-2027.jpg' }
  ]);
  const imgs = [...card.matchAll(/<img class="gwb-home-img" src="([^"]+)" alt="" width="96" height="54" loading="lazy" decoding="async">/g)].map(m => m[1]);
  assert.deepEqual(imgs, ['/blog-january-sales-2027.jpg', 'https://gearworld.gr/blog-giortes-ianouariou-2027.jpg'], 'ours only; another site: no picture');
  assert.match(card, /<li><span class="gwb-home-text"><a class="gwb-home-title" href="\/blog\/b\/">B<\/a>/, 'the row without a picture keeps its title');
  assert.ok(BLOG_HOME_STYLE.includes('.gwb-home-img{'));
});

test('L361 (Blog · Άρθρα 23/12): the pictures of the articles (9 of L361, 3 of L374) are Hub files, allowed, jpg of 1400×788 at most 200 KB each', () => {
  const allow = readFileSync('sites/gwh/public-allowlist.txt', 'utf8').split(/\r?\n/);
  const names = ['blog-air-fryer-scene.jpg', 'blog-friteza-aeros-posa-litra.jpg', 'blog-giortes-ianouariou-2027.jpg', 'blog-january-2027-scene.jpg', 'blog-january-sales-2027.jpg',
    'blog-what-size-air-fryer.jpg', 'blog-winter-site-kit.jpg', 'blog-winter-site-scene.jpg', 'blog-xeimerines-ekptoseis-2027.jpg',
    'blog-allagi-dorou.jpg', 'blog-unwanted-gift-return.jpg', 'blog-unwanted-gift-scene.jpg',
    'blog-argies-pasxa-2027.jpg', 'blog-electric-blanket-cost.jpg', 'blog-electric-blanket-scene.jpg', 'blog-ilektriki-kouverta-revma.jpg',
    'blog-isothermika.jpg', 'blog-kettlebell-posa-kila.jpg', 'blog-thermals-base-layer.jpg', 'blog-thermals-scene.jpg',
    'blog-walking-pad-scene.jpg', 'blog-walking-pad.jpg', 'blog-window-condensation-scene.jpg', 'blog-window-condensation.jpg',
    'blog-afygrantiras-posa-litra.jpg', 'blog-air-fryer-sausages-scene.jpg', 'blog-air-fryer-sausages.jpg', 'blog-cabin-bag-scene.jpg', 'blog-cabin-bag-size-2027.jpg', 'blog-jump-start-car.jpg',
    'blog-jump-start-scene.jpg', 'blog-mpataria-aytokinitou.jpg', 'blog-mpiftekia-air-fryer.jpg', 'blog-winter-duvet-scene.jpg', 'blog-winter-duvet-tog.jpg', 'blog-xeiraposkevi-2027.jpg'];
  for (const n of names) {
    const b = readFileSync(`${PUB}/${n}`);
    assert.ok(allow.includes(n), `${n}: allowed`);
    assert.ok(b[0] === 0xff && b[1] === 0xd8 && b.length <= 200 * 1024, `${n}: a jpg of ${b.length} bytes`);
    assert.ok(blogImage(`/${n}`), `${n}: the blog takes it`);
  }
});

test('L361: the Worker: the home pages of gearworldhub.com (English) and gearworld.gr (Greek), translations and drafts out, other pages untouched', async () => {
  const db = memD1();
  for (const [i, s] of ['one', 'two', 'three', 'four'].entries()) add(db, 'en', s, `Title ${s}`, `2026-10-1${i}`);
  add(db, 'en', 'draft', 'Draft', '2026-10-19', { status: 'draft' });
  add(db, 'el', 'dora', 'Δώρα για όλους', '2026-10-15');
  add(db, 'el', 'one-el', 'Μετάφραση', '2026-10-16', { translation_of: 'en/one' });
  const env = { ASSETS, gear_world_registry: db };
  await withCaches(noCache, async () => {
    const en = await (await hub.fetch(req('https://gearworldhub.com/'), env, ctx)).text();
    assert.deepEqual([...en.matchAll(/class="gwb-home-title" href="([^"]+)"/g)].map(m => m[1]), ['/blog/four/', '/blog/three/', '/blog/two/'], 'the 3 newest English, no draft');
    assert.ok(en.includes('<a href="/blog/" data-gw-blog-nav>Blog</a>'));
    assert.equal(withoutBlogHome(en), FILE, 'the UK home page without the marks is the file');
    const gr = await (await hub.fetch(req('https://gearworld.gr/'), env, ctx)).text();
    assert.deepEqual([...gr.matchAll(/class="gwb-home-title" href="([^"]+)"/g)].map(m => m[1]), ['/blog/dora/'], 'the Greek article only, no translation');
    assert.ok(gr.includes('<a href="/blog/" data-gw-blog-nav>Άρθρα</a>') && gr.includes('<div hidden><!--/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"'));
    const about = await (await hub.fetch(req('https://gearworldhub.com/about/'), env, ctx)).text();
    assert.ok(!about.includes('GWH-BLOG'), 'another page is untouched');
    const css = await hub.fetch(req(`https://gearworldhub.com${BLOG_HOME_CSS}?v=${BLOG_CACHE_VERSION}`), env, ctx);
    assert.equal(css.status, 200);
    assert.match(css.headers.get('Content-Type'), /^text\/css/);
    assert.equal(await css.text(), BLOG_HOME_STYLE);
    assert.ok(!/(^|[^-])(red|green)\b|#f00|#0f0/i.test(BLOG_HOME_STYLE), 'theme colours only, no red or green');
  });
  const empty = memD1();
  await withCaches(noCache, async () => {
    const en = await (await hub.fetch(req('https://gearworldhub.com/'), { ASSETS, gear_world_registry: empty }, ctx)).text();
    assert.ok(!en.includes('data-gw-blog-home') && !en.includes('data-gw-blog-nav') && en.includes('<div hidden><!--/GWH-BLOG-->'), 'no article: only the season card off');
  });
});

test('L361: the D1 at most once per 5 minutes; a database error shows the page without the card, never a broken page; HEAD and POST untouched', async () => {
  const db = memD1();
  add(db, 'en', 'one', 'One', '2026-10-10');
  const store = new Map();
  const cache = { match: async k => (store.has(k.url) ? new Response(store.get(k.url)) : undefined), put: async (k, r) => { store.set(k.url, await r.text()); } };
  const pending = [];
  const ctxWait = { waitUntil: p => { pending.push(p); } };
  assert.equal((await blogHomeArticles({ gear_world_registry: db }, ctxWait, 'en', { cache })).length, 1);
  await Promise.all(pending);
  const reads = db.reads;
  assert.equal((await blogHomeArticles({ gear_world_registry: db }, ctx, 'en', { cache })).length, 1);
  assert.equal(db.reads, reads, 'the second home page reads the copy');
  const broken = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error('D1_ERROR: busy'); } }) }) };
  const before = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await blogHomeArticles({ gear_world_registry: broken }, ctx, 'en', { cache: null }), []);
    const page = new Response(FILE, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': String(Buffer.byteLength(FILE)) } });
    const res = await withBlogHome(req('https://gearworldhub.com/'), { gear_world_registry: broken }, ctx, page, { cache: null });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Length'), null, 'no old length');
    const text = await res.text();
    assert.ok(text.includes('<div hidden><!--/GWH-BLOG-->') && !text.includes('data-gw-blog-home'));
  } finally {
    console.error = before;
  }
  const head = new Response(null, { headers: { 'Content-Type': 'text/html' } });
  assert.equal(await withBlogHome(req('https://gearworldhub.com/', 'HEAD'), {}, ctx, head), head);
  const json = new Response('{}', { headers: { 'Content-Type': 'application/json' } });
  assert.equal(await withBlogHome(req('https://gearworldhub.com/'), {}, ctx, json), json);
});

test('L361: every tool that compares the live home page with the file takes the blog pieces out, and the Hub tool checks them', () => {
  for (const f of ['gwh-hub-v2.ps1', 'gwh-mailerlite.ps1', 'poster-setup.ps1', 'gwh-photo.ps1', 'gwh-search-labels.ps1']) {
    const t = readFileSync(`tools/${f}`, 'utf8');
    assert.ok(t.includes("$clean = [regex]::Replace($clean, '<!--GWH-BLOG-->[\\s\\S]*?<!--/GWH-BLOG-->', '')"), f);
  }
  const hv2 = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.ok(hv2.includes('Blog στην αρχική (L361): ΕΝΤΑΞΕΙ') && hv2.includes('<a href="/blog/" data-gw-blog-nav>Άρθρα</a>') && hv2.includes("data-gw-blog-home=\"en\"") && hv2.includes('L361 23/12:'));
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L361 |'));
});

test('L362: on gearworld.gr the 3 articles come first, right under the search and before «Ποιος γιορτάζει»; gearworldhub.com keeps its place', async () => {
  const db = memD1();
  for (const s of ['ena', 'dyo', 'tria']) add(db, 'el', s, `Άρθρο ${s}`, '2026-10-10');
  add(db, 'en', 'one', 'One', '2026-10-10');
  await withCaches(noCache, async () => {
    const env = { ASSETS, gear_world_registry: db };
    const gr = await (await hub.fetch(req('https://gearworld.gr/'), env, ctx)).text();
    const card = gr.indexOf('data-gw-blog-home="el"');
    assert.ok(card > gr.indexOf('id="searchMessage"') && gr.indexOf('id="searchMessage"') > 0, 'under the search');
    assert.ok(card < gr.indexOf('class="gwh2-popular"') && card < gr.indexOf('id="gwh2Campaigns"'));
    const nd = gr.indexOf('<!-- GWH-GR-NAMEDAY (L350) -->');
    if (nd >= 0) assert.ok(card < nd, 'before «Ποιος γιορτάζει»');
    assert.equal([...gr.matchAll(/class="gwb-home-title"/g)].length, 3);
    assert.equal([...gr.matchAll(/data-gw-blog-home=/g)].length, 1, 'one card');
    assert.ok(gr.includes('<!--GWH-BLOG--><div hidden><!--/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"'), 'the season card still off');
    const en = await (await hub.fetch(req('https://gearworldhub.com/'), env, ctx)).text();
    assert.ok(en.indexOf('data-gw-blog-home="en"') > en.indexOf('class="gwh2-popular"') && !en.includes('gwb-home-first'), 'gearworldhub.com does not change');
  });
  const list = [{ slug: 'a', title: 'Α', published: '2026-12-23' }];
  const nd = FILE.replace('<div class="gwh2-popular"', '<!-- GWH-GR-NAMEDAY (L350) --><section class="gr-nd"></section><!-- GWH-GR-NAMEDAY-END --><div class="gwh2-popular"');
  const out = blogHomeHtml(nd, 'el', list);
  assert.match(out, /<\/section><\/div><!--\/GWH-BLOG--><!-- GWH-GR-NAMEDAY \(L350\) -->/, 'right before the name days');
  assert.equal(withoutBlogHome(out), nd, 'byte for byte the page');
  assert.match(blogHomeHtml(FILE, 'el', list), /<\/section><\/div><!--\/GWH-BLOG--><div class="gwh2-popular"/, 'no name day near: before «Δημοφιλή»');
  assert.equal(withoutBlogHome(blogHomeHtml(FILE, 'el', list)), FILE);
  assert.ok(!blogHomeHtml(nd, 'el', []).includes('data-gw-blog-home'), 'no article: no card');
  assert.match(BLOG_HOME_STYLE, /\.gwh2-top-grid \.gwh2-strip-box\.gwb-home-first\{order:0;/, 'hub-look.css puts every strip box last on the phone (order:3)');
  const hv2 = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.ok(hv2.includes('$bhArt -gt $bhNd') && hv2.includes('L362 23/12:'), 'the Hub tool checks the order');
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L362 |'));
});
