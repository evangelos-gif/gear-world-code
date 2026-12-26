// The blog of gearworldhub.com and gearworld.gr (lessons L359; owner, 23 Dec 2026: «να τα βάζει η ίδια, όχι η 4»): the
// chat «Blog · Άρθρα» writes rows of the D1 table blog_articles (gear-world-registry), and the Hub shows them: plain
// text only, links only to our own addresses (never /out/ or /go/), published rows of today or earlier only, English
// on the Hub, Greek on gearworld.gr, 5 minutes in the cache, a busy database = 503, never another page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import hub, { grSitemapXml } from '../../sites/gwh/worker.js';
import {
  blogLink, inlineHtml, bodyHtml, cleanArticle, blogRoute, blogResponse, blogSitemapPaths, listArticles, getArticle, londonDay,
  blogImage, productRefs, blogProducts, cardProduct, deliversTo, blogEdition, BLOG_DOMAINS, BLOG_LIMITS, BLOG_TABLE, BLOG_CACHE_VERSION
} from '../../sites/gwh/blog.js';

const MIGRATION = readFileSync('sites/gwh/migrations/0005_blog.sql', 'utf8');
function memD1(seed = true) {
  const sql = new DatabaseSync(':memory:');
  if (seed) sql.exec(MIGRATION);
  let reads = 0;
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { reads++; return { results: sql.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { reads++; const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; }
  });
  return { sql, prepare: t => stmt(t), get reads() { return reads; } };
}
const add = (db, row) => db.sql.prepare(`INSERT INTO blog_articles (lang, slug, title, summary, body, status, published_at, updated_at, translation_of, image, image_alt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  .run(row.lang, row.slug, row.title, row.summary ?? '', row.body ?? '', row.status ?? 'published', row.published_at ?? '2026-12-23', row.updated_at ?? '2026-12-23 09:00:00', row.translation_of ?? null, row.image ?? '', row.image_alt ?? '');
const NOW = new Date('2026-12-23T15:00:00Z');
const req = (url, method = 'GET') => {
  const r = new Request(url, { method, headers: { 'User-Agent': 'Mozilla/5.0' } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  return r;
};
const ctx = { waitUntil: p => p };
function seeded() {
  const db = memD1();
  add(db, { lang: 'en', slug: 'best-gifts-under-50', title: 'Gift ideas under £50', summary: 'Ten ideas from our sites.', body: 'First paragraph.\n\n## Why\n- one\n- two\n\nSee [the Hub](https://gearworldhub.com/) and https://www.technologygearworld.com/category/audio/.', published_at: '2026-12-22', updated_at: '2026-12-23 08:00:00' });
  add(db, { lang: 'en', slug: 'draft-one', title: 'Not yet', status: 'draft' });
  add(db, { lang: 'en', slug: 'hidden-one', title: 'Taken down', status: 'hidden' });
  add(db, { lang: 'en', slug: 'tomorrow', title: 'Tomorrow', published_at: '2026-12-24' });
  add(db, { lang: 'el', slug: 'dora-gia-ola', title: 'Δώρα για όλους', summary: 'Ιδέες από καταστήματα που στέλνουν στην Ελλάδα.', body: 'Πρώτη παράγραφος.', published_at: '2026-12-23' });
  return db;
}

test('L359: links only to our own addresses, never /out/ or /go/, never another site, http, a user name or a port', () => {
  assert.equal(BLOG_DOMAINS.length, 17, 'the 13 sites, the Hub, gearworld.gr, Mega Stores, the Group');
  for (const ok of ['https://gearworldhub.com/', 'https://www.homegearworld.com/category/lighting/', 'https://gearworld.gr/dora/christos/', 'https://megastoresgearworld.com/gr/']) assert.ok(blogLink(ok), ok);
  for (const no of ['http://gearworldhub.com/', 'https://evil.com/', 'https://gearworldhub.com.evil.com/', 'https://user:pw@gearworldhub.com/', 'https://gearworldhub.com:8443/',
    'https://technologygearworld.com/out/123', 'https://technologygearworld.com/OUT/y/abc', 'https://technologygearworld.com/go/code-1/', 'https://technologygearworld.com/%6Fut/1',
    'https://technologygearworld.com//out/1', 'javascript:alert(1)', 'data:text/html,x', '']) assert.equal(blogLink(no), '', no);
});

test('L359: the body is plain text: HTML and scripts show as letters, paragraphs, «## » subheadings, «- » bullets, our links only', () => {
  const h = bodyHtml('<script>alert(1)</script> & <b>bold</b>\nsame paragraph\n\n## Sub <i>title</i>\n- a [x](https://evil.com/)\n- b\n\nEnd with https://gearworld.gr/blog/. And [buy](https://technologygearworld.com/out/5) [ok](https://cargearworld.com/).');
  assert.ok(!/<script|<b>|<i>|href="https:\/\/evil|\/out\//.test(h), h);
  assert.match(h, /<p>&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &lt;b&gt;bold&lt;\/b&gt; same paragraph<\/p>/);
  assert.match(h, /<h2>Sub &lt;i&gt;title&lt;\/i&gt;<\/h2>/);
  assert.match(h, /<ul><li>a x<\/li><li>b<\/li><\/ul>/, 'another site: its words, no link');
  assert.match(h, /<a href="https:\/\/gearworld\.gr\/blog\/">https:\/\/gearworld\.gr\/blog\/<\/a>\. And buy <a href="https:\/\/cargearworld\.com\/">ok<\/a>\./);
  assert.equal(inlineHtml('"quote" \'x\''), '&quot;quote&quot; &#39;x&#39;');
  assert.ok(!/\u202e/.test(bodyHtml('a\u202eb')), 'no direction override letters');
  assert.equal(bodyHtml('x'.repeat(BLOG_LIMITS.body + 50)).length, `<p>${'x'.repeat(BLOG_LIMITS.body)}</p>`.length, 'cut at the limit');
});

test('L359: a row shows only published, of its language, with a good slug and a day of today or before; long titles are cut', () => {
  const base = { lang: 'en', slug: 'a-b', title: 'T', status: 'published', published_at: '2026-12-23', updated_at: '2026-12-23 10:00:00' };
  assert.ok(cleanArticle(base, 'en', '2026-12-23'));
  for (const [name, row] of [['draft', { status: 'draft' }], ['hidden', { status: 'hidden' }], ['tomorrow', { published_at: '2026-12-24' }], ['bad slug', { slug: 'A B' }],
    ['slug with a dot', { slug: '../x' }], ['other language', { lang: 'el' }], ['no title', { title: '  ' }], ['no day', { published_at: 'soon' }]]) {
    assert.equal(cleanArticle({ ...base, ...row }, 'en', '2026-12-23'), null, name);
  }
  assert.equal(cleanArticle({ ...base, title: 'x'.repeat(300) }, 'en', '2026-12-23').title.length, BLOG_LIMITS.title);
  assert.equal(cleanArticle({ ...base, updated_at: '2026-12-25 10:00:00', published_at: '2026-12-20' }, 'en', '2026-12-23').updated, '2026-12-25');
  assert.equal(cleanArticle(base, 'en', '2026-12-23').updated, '', 'updated the same day: not shown twice');
  assert.equal(londonDay(new Date('2026-12-23T23:30:00Z')), '2026-12-23');
  assert.deepEqual(blogRoute('/blog'), { kind: 'redirect', to: '/blog/' });
  assert.deepEqual(blogRoute('/blog/x-1'), { kind: 'redirect', to: '/blog/x-1/' });
  assert.deepEqual(blogRoute('/blog/x-1/'), { kind: 'article', slug: 'x-1', path: '/blog/x-1/' });
  assert.equal(blogRoute('/blog/x/y/').kind, 'missing');
  assert.equal(blogRoute('/blog/<s>/').kind, 'missing');
  assert.equal(blogRoute('/blogs/'), null);
});

test('L359: the Hub shows the English articles, gearworld.gr the Greek ones, each in its own language; drafts, hidden and tomorrow\'s are 404', async () => {
  const db = seeded();
  const env = { gear_world_registry: db };
  const get = async (url, isGr) => {
    const r = await blogResponse(req(url), env, ctx, isGr, { cache: null, now: NOW });
    return { r, t: await r.text() };
  };
  const en = await get('https://gearworldhub.com/blog/', false);
  assert.equal(en.r.status, 200);
  assert.equal(en.r.headers.get('Content-Language'), 'en-GB');
  assert.match(en.t, /<html lang="en-GB" data-gw-blog="en">/);
  assert.match(en.t, /<link rel="canonical" href="https:\/\/gearworldhub\.com\/blog\/">/);
  assert.match(en.t, /<meta name="robots" content="index,follow">/);
  assert.equal((en.t.match(/class="gwb-item"/g) || []).length, 1, 'only the published English article of today or before');
  assert.match(en.t, /href="\/blog\/best-gifts-under-50\/"><h2>Gift ideas under £50<\/h2><p>Ten ideas from our sites\.<\/p><span class="gwb-date"><time datetime="2026-12-22">22 December 2026<\/time>/);
  assert.ok(!/Δώρα για όλους|Not yet|Taken down|Tomorrow/.test(en.t));
  const a = await get('https://gearworldhub.com/blog/best-gifts-under-50/', false);
  assert.equal(a.r.status, 200);
  assert.match(a.t, /<h1>Gift ideas under £50<\/h1>/);
  assert.match(a.t, /<p class="gwb-meta"><time datetime="2026-12-22">22 December 2026<\/time> · Updated <time datetime="2026-12-23">23 December 2026<\/time> · By Gear World<\/p>/);
  assert.match(a.t, /<h2>Why<\/h2>\n<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(a.t, /<a href="https:\/\/www\.technologygearworld\.com\/category\/audio\/">https:\/\/www\.technologygearworld\.com\/category\/audio\/<\/a>\./);
  assert.match(a.t, /"@type":"BlogPosting","headline":"Gift ideas under £50"/);
  assert.match(a.t, /we may earn a commission from the store, at no extra cost to you/);
  assert.ok(!/href="[^"]*\/(out|go)\//.test(a.t));
  for (const slug of ['draft-one', 'hidden-one', 'tomorrow', 'dora-gia-ola', 'no-such']) {
    const x = await get(`https://gearworldhub.com/blog/${slug}/`, false);
    assert.equal(x.r.status, 404, slug);
    assert.match(x.t, /<meta name="robots" content="noindex,follow">/, slug);
  }
  const gr = await get('https://gearworld.gr/blog/', true);
  assert.match(gr.t, /<html lang="el-GR" data-gw-blog="el">/);
  assert.match(gr.t, /<link rel="canonical" href="https:\/\/gearworld\.gr\/blog\/">/);
  assert.match(gr.t, /<h1>Το blog του Gear World<\/h1>/);
  assert.match(gr.t, /Δώρα για όλους[\s\S]*23 Δεκεμβρίου 2026/);
  assert.ok(!/Gift ideas/.test(gr.t));
  assert.equal((await get('https://gearworld.gr/blog/best-gifts-under-50/', true)).r.status, 404, 'an English article is not on gearworld.gr');
  assert.equal((await get('https://gearworld.gr/blog/dora-gia-ola/', true)).r.status, 200);
  // The addresses without the last slash, and HEAD.
  const moved = await blogResponse(req('https://gearworldhub.com/blog'), env, ctx, false, { cache: null, now: NOW });
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.get('Location'), '/blog/');
  const head = await blogResponse(req('https://gearworldhub.com/blog/', 'HEAD'), env, ctx, false, { cache: null, now: NOW });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(await blogResponse(req('https://gearworldhub.com/'), env, ctx, false, { cache: null }), null, 'not a blog address');
  assert.equal(await blogResponse(req('https://gearworldhub.com/blog/', 'POST'), env, ctx, false, { cache: null }), null);
});

test('L359: no table yet = an empty blog, noindex; a busy database = 503 that no cache keeps; 5 minutes in the cache', async () => {
  const empty = memD1(false);
  const r = await blogResponse(req('https://gearworldhub.com/blog/'), { gear_world_registry: empty }, ctx, false, { cache: null, now: NOW });
  assert.equal(r.status, 200);
  const t = await r.text();
  assert.match(t, /<meta name="robots" content="noindex,follow">/);
  assert.match(t, /The first articles are on their way\./);
  assert.deepEqual(await listArticles(empty, 'en', '2026-12-23'), []);
  assert.equal(await getArticle(empty, 'en', 'x', '2026-12-23'), null);
  assert.equal((await blogResponse(req('https://gearworldhub.com/blog/'), {}, ctx, false, { cache: null, now: NOW })).status, 200, 'no database binding at all (a test address)');
  const busy = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error('D1_ERROR: overloaded'); }, first: async () => { throw new Error('D1_ERROR: overloaded'); } }) }) };
  const b = await blogResponse(req('https://gearworldhub.com/blog/x/'), { gear_world_registry: busy }, ctx, false, { cache: null, now: NOW });
  assert.equal(b.status, 503);
  assert.equal(b.headers.get('Cache-Control'), 'no-store');
  // The cache: one D1 read for two visits, the 404 kept as a 404.
  const store = new Map();
  const cache = { match: async k => (store.has(k.url) ? store.get(k.url).clone() : undefined), put: async (k, v) => { store.set(k.url, v); } };
  const db = seeded();
  const env = { gear_world_registry: db };
  await blogResponse(req('https://gearworldhub.com/blog/'), env, ctx, false, { cache, now: NOW });
  const before = db.reads;
  const again = await blogResponse(req('https://gearworldhub.com/blog/'), env, ctx, false, { cache, now: NOW });
  assert.equal(db.reads, before, 'the second visit reads no D1');
  assert.equal(again.headers.get('Cache-Control'), 'public, max-age=300');
  await blogResponse(req('https://gearworldhub.com/blog/no-such/'), env, ctx, false, { cache, now: NOW });
  assert.equal((await blogResponse(req('https://gearworldhub.com/blog/no-such/'), env, ctx, false, { cache, now: NOW })).status, 404);
  assert.ok([...store.keys()].every(k => k.includes(`/__blog-${BLOG_CACHE_VERSION}-`)), 'the version is in the key (L344)');
  assert.ok([...store.keys()].some(k => k.startsWith('https://gearworldhub.com/__blog-')) && ![...store.keys()].some(k => k.includes('gearworld.gr')), 'one copy per edition');
});

test('L359: the Hub Worker answers /blog/ on both addresses, and the map of gearworld.gr lists the Greek articles', async () => {
  const PUB = 'sites/gwh/public';
  const ASSETS = { fetch: async r => {
    let f = `${PUB}${new URL(r.url).pathname}`;
    if (f.endsWith('/')) f += 'index.html';
    return existsSync(f) ? new Response(readFileSync(f), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : new Response('Not found', { status: 404 });
  } };
  const db = seeded();
  const env = { ASSETS, gear_world_registry: db };
  const before = globalThis.caches;
  globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
  try {
    const en = await hub.fetch(req('https://gearworldhub.com/blog/'), env, ctx);
    assert.equal(en.status, 200);
    assert.match(await en.text(), /data-gw-blog="en"[\s\S]*Gift ideas under £50/);
    const gr = await hub.fetch(req('https://gearworld.gr/blog/'), env, ctx);
    assert.equal(gr.status, 200);
    assert.match(await gr.text(), /data-gw-blog="el"[\s\S]*Δώρα για όλους/);
    const map = await (await hub.fetch(req('https://gearworld.gr/sitemap.xml'), env, ctx)).text();
    assert.ok(map.includes('<loc>https://gearworld.gr/blog/</loc>') && map.includes('<loc>https://gearworld.gr/blog/dora-gia-ola/</loc>'), map);
    assert.ok(!map.includes('best-gifts-under-50'), 'no English article in the Greek map');
    assert.deepEqual(await blogSitemapPaths({ gear_world_registry: memD1(false) }, 'el', NOW), [], 'no article: no /blog/ in the map');
    assert.ok(!grSitemapXml().includes('/blog/'), 'without articles the map stays as it was');
  } finally {
    globalThis.caches = before;
  }
});

test('L359: the table, its tool and the Hub release tool', () => {
  const code = MIGRATION.replace(/--[^\n]*/g, '');
  assert.match(code, /CREATE TABLE IF NOT EXISTS blog_articles \(/);
  assert.ok(!/\b(DROP|DELETE|UPDATE|ALTER|INSERT)\b/i.test(code), 'additive only');
  assert.equal(BLOG_TABLE, 'blog_articles');
  for (const f of ['lang', 'slug', 'title', 'summary', 'body', 'status', 'published_at', 'updated_at', 'translation_of', 'author', 'image', 'image_alt']) assert.match(code, new RegExp(`\\n\\s+${f} TEXT`), f);
  assert.match(code, /CHECK \(status IN \('draft', 'published', 'hidden'\)\)/);
  assert.match(code, /UNIQUE \(lang, slug\)/);
  const raw = readFileSync('tools/gwh-blog-d1.ps1');
  assert.deepEqual([...raw.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 with BOM');
  const ps = raw.toString('utf8');
  assert.ok(ps.includes('\r\n') && !/[^\r]\n/.test(ps), 'CRLF');
  assert.match(ps, /\$Phrase = 'ΕΓΚΡΙΝΩ BLOG HUB ΚΑΙ GEARWORLD\.GR'/);
  assert.match(ps, /\$Migration = 'migrations\/0005_blog\.sql'/);
  assert.match(ps, /CREATE TABLE IF NOT EXISTS blog_articles/);
  assert.match(ps, /d1 time-travel info/, 'a restore point first');
  assert.ok(!/remind/i.test(ps));
  assert.match(readFileSync('README.md', 'utf8'), /\| `tools\/gwh-blog-d1\.ps1` \|[^\n]*«ΕΓΚΡΙΝΩ BLOG HUB ΚΑΙ GEARWORLD\.GR»/);
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.match(tool, /\$newFiles = @\([^)]*'blog\.js'[^)]*\)/);
  assert.match(tool, /'blog\.js'\s+= 'νέο αρχείο \(L359\)/);
  assert.match(tool, /Blog \(L359\): ΕΝΤΑΞΕΙ/, 'the preview checks the blog');
  assert.match(readFileSync('sites/gwh/worker.js', 'utf8'), /from "\.\/blog\.js"/);
  // The fixed texts of the blog: no L107 word.
  const blog = readFileSync('sites/gwh/blog.js', 'utf8');
  for (const w of [/\bshop/i, /\bsale\b/i, /\bofficial\b/i, /\bpartner/i, /buy now/i, /lowest price/i, /% off/i]) assert.ok(!w.test(blog.replace(/\/\/[^\n]*/g, '')), String(w));
});

// ---- Owner, 23 Dec 2026 13:15 («και βγαίνουν live σήμερα»): pictures, product cards, translations hidden ----
function product(site, id, extra = {}) {
  const domains = { cgw: 'constructiongearworld.com', tgw: 'technologygearworld.com', hgw: 'homegearworld.com' };
  return {
    id, product_name: `Product ${id} <b>`, retailer: 'GS Workwear', price: 1234.5, currency: 'GBP', stock_status: 'in_stock',
    image_url: `https://img.test/${id}.jpg`, delivers_to: ['GB'], checked_at: '2026-12-22',
    product_url: `https://${domains[site]}/product/p-${id}/`, ...extra
  };
}
function fakeSites(catalogue) {
  const calls = [];
  const fetcher = async url => {
    const u = new URL(url);
    calls.push(u);
    const site = Object.keys(catalogue).find(k => u.hostname === catalogue[k].domain);
    const rows = site ? catalogue[site].rows : [];
    const ids = String(u.searchParams.get('ids') || '').split(',').map(Number);
    return new Response(JSON.stringify({ ok: true, products: rows.filter(p => ids.includes(p.id)) }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetcher, calls };
}

test('L359: the picture of an article is ours only (a Hub file or an https address of our domains, jpg/png/webp)', () => {
  assert.equal(blogImage('/hub-cgw.jpg'), '/hub-cgw.jpg');
  assert.equal(blogImage('/guides/x/photo.webp'), '/guides/x/photo.webp');
  assert.equal(blogImage('https://www.technologygearworld.com/assets/a.png'), 'https://www.technologygearworld.com/assets/a.png');
  for (const no of ['', '/x.svg', '/../x.jpg', '//evil.com/a.jpg', '/a b.jpg', 'https://evil.com/a.jpg', 'http://gearworldhub.com/a.jpg', 'https://gearworldhub.com/a.jpg?x=1',
    'https://technologygearworld.com/out/1.jpg', 'javascript:alert(1)//.jpg', '/hub-cgw.jpg" onerror="x']) assert.equal(blogImage(no), '', no);
});

test('L359: the picture shows at the top of the article, in the list, in og:image and in the schema; none = the default picture', async () => {
  const db = memD1();
  add(db, { lang: 'en', slug: 'with-photo', title: 'With a photo', image: '/hub-cgw.jpg', image_alt: 'Hi-vis on a site <b>', published_at: '2026-12-22' });
  add(db, { lang: 'en', slug: 'bad-photo', title: 'Bad photo', image: 'https://evil.com/x.jpg' });
  add(db, { lang: 'el', slug: 'me-foto', title: 'Με φωτογραφία', image: 'https://homegearworld.com/assets/x.webp', image_alt: 'Σαλόνι' });
  const env = { gear_world_registry: db };
  const get = async (url, isGr = false) => (await blogResponse(req(url), env, ctx, isGr, { cache: null, now: NOW })).text();
  const list = await get('https://gearworldhub.com/blog/');
  assert.match(list, /<span class="gwb-thumb"><img src="\/hub-cgw\.jpg" alt="Hi-vis on a site &lt;b&gt;" loading="lazy" decoding="async"><\/span><h2>With a photo<\/h2>/);
  assert.match(list, /"image":"https:\/\/gearworldhub\.com\/hub-cgw\.jpg"/);
  const a = await get('https://gearworldhub.com/blog/with-photo/');
  assert.match(a, /<figure class="gwb-hero"><img src="\/hub-cgw\.jpg" alt="Hi-vis on a site &lt;b&gt;" decoding="async"><\/figure>/);
  assert.match(a, /<meta property="og:image" content="https:\/\/gearworldhub\.com\/hub-cgw\.jpg">/);
  assert.match(a, /"image":"https:\/\/gearworldhub\.com\/hub-cgw\.jpg"/);
  const bad = await get('https://gearworldhub.com/blog/bad-photo/');
  assert.ok(!/evil\.com|<figure class="gwb-hero"/.test(bad), 'another site\'s picture never shows');
  assert.match(bad, /<meta property="og:image" content="https:\/\/gearworldhub\.com\/og-hub\.jpg">/);
  const gr = await get('https://gearworld.gr/blog/me-foto/', true);
  assert.match(gr, /<meta property="og:image" content="https:\/\/homegearworld\.com\/assets\/x\.webp">/);
  assert.match(gr, /<img src="https:\/\/homegearworld\.com\/assets\/x\.webp" alt="Σαλόνι"/);
});

test('L359: [[product:cgw-119212]] becomes a card read live from its site (GB for the Hub, GR for gearworld.gr); gone, out of stock, not delivering or /out/ = nothing', async () => {
  const en = blogEdition('en');
  const el = blogEdition('el');
  assert.deepEqual(productRefs('a\n[[product:cgw-1]]\n[[product:cgw-1]]\n [[product:tgw-2]] \n[[product:xxx-3]]\ntext [[product:cgw-4]]\n[[product:hgw-0]]'),
    [{ site: 'cgw', id: 1 }, { site: 'tgw', id: 2 }], 'own line, our 13 codes, once each');
  assert.equal(productRefs(Array.from({ length: 40 }, (_, i) => `[[product:cgw-${i + 1}]]`).join('\n')).length, BLOG_LIMITS.cards);
  assert.ok(deliversTo(['UK'], 'GB') && deliversTo(['EU'], 'GR') && !deliversTo(['EU'], 'GB') && deliversTo(['WORLD'], 'GR') && !deliversTo(['GB'], 'GR'));
  const ok = product('cgw', 1);
  assert.ok(cardProduct(ok, 'cgw', en));
  for (const [name, p] of [['out of stock', { stock_status: 'out_of_stock' }], ['only Greece', { delivers_to: ['GR'] }], ['euros on the Hub', { currency: 'EUR' }],
    ['/out/ address', { product_url: 'https://constructiongearworld.com/out/1' }], ['another site\'s page', { product_url: 'https://evil.com/product/p-1/' }], ['no check day', { checked_at: '' }], ['no price', { price: 0 }]]) {
    assert.equal(cardProduct({ ...ok, ...p }, 'cgw', en), false, name);
  }
  const { fetcher, calls } = fakeSites({
    cgw: { domain: 'constructiongearworld.com', rows: [product('cgw', 1), product('cgw', 2, { stock_status: 'out_of_stock' }), product('cgw', 5, { delivers_to: ['GR'], currency: 'EUR', price: 19.9 })] },
    tgw: { domain: 'technologygearworld.com', rows: [product('tgw', 3, { stock_status: 'check_retailer' })] }
  });
  const body = 'Intro.\n[[product:cgw-1]]\n[[product:cgw-2]]\n[[product:tgw-3]]\n[[product:cgw-404]]\n\nMiddle.\n\n[[product:cgw-5]]\nEnd.';
  const found = await blogProducts(productRefs(body), en, fetcher);
  assert.deepEqual([...found.keys()].sort(), ['cgw:1', 'tgw:3']);
  assert.ok(calls.every(u => u.searchParams.get('deliver_to') === 'GB' && u.pathname === '/api/products'), 'the Hub\'s cards: the UK view');
  assert.equal(calls.length, 2, 'one question per site');
  const h = bodyHtml(body, en, found);
  assert.match(h, /<p>Intro\.<\/p>\n<ul class="gwb-cards"><li class="gwb-card"><a class="gwb-plink" href="https:\/\/constructiongearworld\.com\/product\/p-1\/">/);
  assert.equal((h.match(/class="gwb-card"/g) || []).length, 2, 'one grid of the two that may show');
  assert.equal((h.match(/class="gwb-cards"/g) || []).length, 1);
  assert.match(h, /<span class="gwb-pname" translate="no">Product 1 &lt;b&gt;<\/span><span class="gwb-price">£1,234\.50 <small>Price checked 22 December 2026<\/small><\/span><span class="gwb-store">Retailer: <span translate="no">GS Workwear<\/span><\/span><span class="gwb-go">See the product<\/span>/);
  assert.match(h, /referrerpolicy="no-referrer"/);
  assert.ok(!/\[\[product|cgw-404|cgw-5|\/out\/|\/go\//.test(h), 'no code, no hidden product, no retailer link');
  assert.match(h, /<p>Middle\.<\/p>\n<p>End\.<\/p>$/, 'cgw-5 does not deliver to the UK: nothing where it was');
  // gearworld.gr: Greece, euros, the Greek page of the product.
  const gr = fakeSites({ cgw: { domain: 'constructiongearworld.com', rows: [product('cgw', 5, { delivers_to: ['GR'], currency: 'EUR', price: 19.9 }), product('cgw', 1)] } });
  const fgr = await blogProducts(productRefs('[[product:cgw-5]]\n[[product:cgw-1]]'), el, gr.fetcher);
  assert.ok(gr.calls.every(u => u.searchParams.get('deliver_to') === 'GR'));
  const hg = bodyHtml('[[product:cgw-5]]\n[[product:cgw-1]]', el, fgr);
  assert.match(hg, /href="https:\/\/constructiongearworld\.com\/product\/p-5\/\?lang=el"/);
  assert.match(hg, /19,90 € <small>τιμή ελέγχου 22\/12\/2026<\/small>/);
  assert.match(hg, /Κατάστημα: <span translate="no">GS Workwear<\/span>[\s\S]*Δες το προϊόν/);
  assert.equal((hg.match(/class="gwb-card"/g) || []).length, 1, 'the UK-only product: no card in Greece');
  // A site that does not answer: no cards, the article still opens.
  const down = await blogProducts(productRefs('[[product:cgw-1]]'), en, async () => { throw new Error('down'); });
  assert.equal(down.size, 0);
});

test('L359: the article page reads its products live (once per 5 minutes) and shows the cards', async () => {
  const db = memD1();
  add(db, { lang: 'en', slug: 'kit', title: 'Site kit', body: 'Our picks:\n[[product:cgw-1]]\n[[product:cgw-2]]', published_at: '2026-12-22' });
  const { fetcher, calls } = fakeSites({ cgw: { domain: 'constructiongearworld.com', rows: [product('cgw', 1), product('cgw', 2)] } });
  const store = new Map();
  const cache = { match: async k => (store.has(k.url) ? store.get(k.url).clone() : undefined), put: async (k, v) => { store.set(k.url, v); } };
  const env = { gear_world_registry: db };
  const t = await (await blogResponse(req('https://gearworldhub.com/blog/kit/'), env, ctx, false, { cache, now: NOW, fetcher })).text();
  assert.equal((t.match(/class="gwb-card"/g) || []).length, 2);
  await blogResponse(req('https://gearworldhub.com/blog/kit/'), env, ctx, false, { cache, now: NOW, fetcher });
  assert.equal(calls.length, 1, 'the second visit asks no site');
  const list = await (await blogResponse(req('https://gearworldhub.com/blog/'), env, ctx, false, { cache: null, now: NOW, fetcher })).text();
  assert.ok(!/class="gwb-card"/.test(list) && calls.length === 1, 'the list asks no site');
});

test('L359 (Blog · Άρθρα, 13:15): a translation (translation_of) is in no list, page or map, gearworld.gr included, until the translations step', async () => {
  const db = memD1();
  add(db, { lang: 'en', slug: 'gifts', title: 'Gifts' });
  add(db, { lang: 'el', slug: 'gifts', title: 'Δώρα (μετάφραση)', translation_of: 'gifts' });
  add(db, { lang: 'de', slug: 'geschenke', title: 'Geschenke', translation_of: 'gifts' });
  add(db, { lang: 'el', slug: 'dika-mas', title: 'Δικό μας ελληνικό', translation_of: '' });
  const env = { gear_world_registry: db };
  const gr = await (await blogResponse(req('https://gearworld.gr/blog/'), env, ctx, true, { cache: null, now: NOW })).text();
  assert.ok(gr.includes('Δικό μας ελληνικό') && !gr.includes('μετάφραση'), 'an empty translation_of is not a translation');
  assert.equal((await blogResponse(req('https://gearworld.gr/blog/gifts/'), env, ctx, true, { cache: null, now: NOW })).status, 404);
  assert.deepEqual(await blogSitemapPaths(env, 'el', NOW), ['/blog/', '/blog/dika-mas/']);
  assert.equal(cleanArticle({ lang: 'en', slug: 'x', title: 'X', status: 'published', published_at: '2026-12-01', translation_of: 'y' }, 'en', '2026-12-23'), null);
  const en = await (await blogResponse(req('https://gearworldhub.com/blog/'), env, ctx, false, { cache: null, now: NOW })).text();
  assert.ok(en.includes('Gifts') && !en.includes('Geschenke'));
  assert.equal((await blogResponse(req('https://gearworldhub.com/blog/geschenke/'), env, ctx, false, { cache: null, now: NOW })).status, 404);
});
