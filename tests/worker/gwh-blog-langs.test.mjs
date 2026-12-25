// The blog in the reader's language (lessons L363; Blog · Άρθρα and the owner, 23 Dec 2026: «ο πελάτης να μπορεί να
// διαβάσει το άρθρο στη γλώσσα του», a visible «Language / Γλώσσα» on the article, a list per language, gearworld.gr
// Greek only, the Greek translations of English articles only at gearworldhub.com/blog/el/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  blogResponse, blogRoute, articleVersions, blogLanguages, blogTrEdition, blogDay, listArticles, blogSitemapPaths, blogHomeArticles,
  BLOG_TR_LANGS, BLOG_LANG_NAMES, BLOG_SITEMAP_PATH, blogSitemapXml
} from '../../sites/gwh/blog.js';

const MIGRATION = readFileSync('sites/gwh/migrations/0005_blog.sql', 'utf8');
function memD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(MIGRATION);
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; }
  });
  return { sql, prepare: t => stmt(t) };
}
const add = (db, lang, slug, title, of = null, status = 'published', day = '2026-12-23') => db.sql.prepare('INSERT INTO blog_articles (lang, slug, title, summary, body, status, published_at, translation_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  .run(lang, slug, title, `About ${title}`, 'One.\n\n## Two\n- three', status, day, of);
const NOW = new Date('2026-12-23T18:00:00Z');
const req = url => new Request(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
const ctx = { waitUntil: p => p };
function seeded() {
  const db = memD1();
  add(db, 'en', 'air-fryer-size', 'What size air fryer?');
  add(db, 'de', 'heissluftfritteuse-liter', 'Heißluftfritteuse: wie viel Liter?', 'air-fryer-size');
  add(db, 'fr', 'friteuse-litres', 'Friteuse à air : combien de litres ?', 'air-fryer-size');
  add(db, 'ru', 'aerogril-litrov', 'Аэрогриль: сколько литров?', 'air-fryer-size');
  add(db, 'el', 'air-fryer-size', 'Φριτέζα (μετάφραση, πρόχειρη)', 'air-fryer-size', 'draft');
  add(db, 'es', 'freidora-manana', 'Mañana', 'air-fryer-size', 'published', '2026-12-24');
  add(db, 'el', 'friteza-litra', 'Φριτέζα αέρος: πόσα λίτρα');
  add(db, 'en', 'winter-kit', 'Winter site kit');
  return db;
}
const ask = async (db, url, isGr = false) => {
  const r = await blogResponse(req(url), { gear_world_registry: db }, ctx, isGr, { cache: null, now: NOW });
  return { status: r.status, location: r.headers.get('Location'), text: await r.text(), lang: r.headers.get('Content-Language') };
};

test('L363: the addresses: /blog/<lang>/ and /blog/<lang>/<slug>/ for the 11 languages, a language code is never an English slug', () => {
  assert.deepEqual([...BLOG_TR_LANGS], ['de', 'fr', 'it', 'es', 'pt', 'nl', 'pl', 'ro', 'ru', 'sq', 'el']);
  assert.deepEqual(blogRoute('/blog/de/'), { kind: 'langIndex', lang: 'de', path: '/blog/de/' });
  assert.deepEqual(blogRoute('/blog/de'), { kind: 'redirect', to: '/blog/de/' });
  assert.deepEqual(blogRoute('/blog/de/x'), { kind: 'redirect', to: '/blog/de/x/' });
  assert.deepEqual(blogRoute('/blog/de/x/'), { kind: 'langArticle', lang: 'de', slug: 'x', path: '/blog/de/x/' });
  assert.equal(blogRoute('/blog/de/Bad_Slug/').kind, 'missing');
  assert.equal(blogRoute('/blog/xx/').kind, 'article', 'not a language of ours: an English slug as before');
  assert.equal(blogRoute('/blog/en/').kind, 'article', 'English stays at /blog/');
});

test('L363: an English article shows «Language» with every published version, hreflang for each and x-default English', async () => {
  const db = seeded();
  const en = await ask(db, 'https://gearworldhub.com/blog/air-fryer-size/');
  assert.equal(en.status, 200);
  const nav = /<nav class="gwb-langs" aria-label="Language">([\s\S]*?)<\/nav>/.exec(en.text);
  assert.ok(nav, 'the visible row');
  assert.match(nav[1], /<span class="gwb-langs-label">Language<\/span>/);
  assert.match(nav[1], /<span class="gwb-lang gwb-lang-on" lang="en-GB" aria-current="page">English<\/span>/);
  assert.deepEqual([...nav[1].matchAll(/<a class="gwb-lang" href="([^"]+)" hreflang="([^"]+)"/g)].map(m => [m[1], m[2]]),
    [['/blog/de/heissluftfritteuse-liter/', 'de-DE'], ['/blog/fr/friteuse-litres/', 'fr-FR'], ['/blog/ru/aerogril-litrov/', 'ru-RU']], 'published and of today only, in the order of the languages');
  for (const h of ['<link rel="alternate" hreflang="en-GB" href="https://gearworldhub.com/blog/air-fryer-size/">', '<link rel="alternate" hreflang="de-DE" href="https://gearworldhub.com/blog/de/heissluftfritteuse-liter/">',
    '<link rel="alternate" hreflang="x-default" href="https://gearworldhub.com/blog/air-fryer-size/">']) assert.ok(en.text.includes(h), h);
  assert.ok(!en.text.includes('/blog/el/') && !en.text.includes('/blog/es/'), 'no draft, no article of tomorrow');
  const lone = await ask(db, 'https://gearworldhub.com/blog/winter-kit/');
  assert.ok(lone.status === 200 && !lone.text.includes('<nav class="gwb-langs"') && !lone.text.includes('hreflang'), 'no translation: no row');
});

test('L363: a translated article in its own language: words, day, back link, canonical, «Language / Sprache», the products of the English one', async () => {
  const db = seeded();
  const de = await ask(db, 'https://gearworldhub.com/blog/de/heissluftfritteuse-liter/');
  assert.equal(de.status, 200);
  assert.equal(de.lang, 'de-DE');
  assert.match(de.text, /<html lang="de-DE" data-gw-blog="de">/);
  assert.ok(de.text.includes('<link rel="canonical" href="https://gearworldhub.com/blog/de/heissluftfritteuse-liter/">'));
  assert.ok(de.text.includes('<span class="gwb-langs-label">Language / Sprache</span>') && de.text.includes('<a class="gwb-lang" href="/blog/air-fryer-size/" hreflang="en-GB" lang="en-GB">English</a>'));
  assert.ok(de.text.includes('23. Dezember 2026') && de.text.includes('Von Gear World') && de.text.includes('<a href="/blog/de/">← Alle Artikel</a>'));
  assert.ok(de.text.includes('Provision vom Händler'), 'the commission note in German');
  assert.equal(blogTrEdition('de').country, 'GB');
  assert.equal(blogTrEdition('de').currency, 'GBP');
  const ru = await ask(db, 'https://gearworldhub.com/blog/ru/aerogril-litrov/');
  assert.ok(ru.text.includes('Language / Язык') && ru.text.includes('23 декабря 2026'));
  assert.equal(blogDay('2026-12-23', blogTrEdition('es')), '23 de diciembre de 2026');
  assert.equal(blogDay('2026-12-23', blogTrEdition('pt')), '23 de dezembro de 2026');
  assert.equal((await ask(db, 'https://gearworldhub.com/blog/de/air-fryer-size/')).status, 404, 'the English slug under /de/: no');
  assert.equal((await ask(db, 'https://gearworldhub.com/blog/el/air-fryer-size/')).status, 404, 'the Greek translation is a draft');
  assert.equal((await ask(db, 'https://gearworldhub.com/blog/es/freidora-manana/')).status, 404, 'tomorrow');
  assert.equal((await ask(db, 'https://gearworldhub.com/blog/heissluftfritteuse-liter/')).status, 404, 'a translation is not an English article');
});

test('L363: /blog/<lang>/ lists that language, every list has the row of languages; a Greek translation lives on the Hub only', async () => {
  const db = seeded();
  const de = await ask(db, 'https://gearworldhub.com/blog/de/');
  assert.equal(de.status, 200);
  assert.ok(de.text.includes('<h1>Gear World Blog</h1>') && de.text.includes('href="/blog/de/heissluftfritteuse-liter/"') && !de.text.includes('Winter site kit'));
  assert.ok(de.text.includes('<link rel="canonical" href="https://gearworldhub.com/blog/de/">'));
  const en = await ask(db, 'https://gearworldhub.com/blog/');
  assert.ok(en.text.includes('<a class="gwb-lang" href="/blog/de/" hreflang="de-DE" lang="de-DE">Deutsch</a>') && en.text.includes('Русский') && !en.text.includes('Español'));
  assert.deepEqual(await blogLanguages(db, '2026-12-23'), ['de', 'fr', 'ru']);
  db.sql.prepare("UPDATE blog_articles SET status = 'published' WHERE lang = 'el' AND translation_of = 'air-fryer-size'").run();
  const el = await ask(db, 'https://gearworldhub.com/blog/el/air-fryer-size/');
  assert.ok(el.status === 200 && el.text.includes('Language / Γλώσσα') && el.text.includes('og-hub.jpg'), 'published: on the Hub, in Greek');
  assert.deepEqual((await articleVersions(db, 'air-fryer-size', '2026-12-23')).map(v => v.lang), ['en', 'de', 'fr', 'ru', 'el']);
  // gearworld.gr: Greek only, never a translation, no row of languages.
  const gr = await ask(db, 'https://gearworld.gr/blog/', true);
  assert.ok(gr.text.includes('Φριτέζα αέρος: πόσα λίτρα') && !gr.text.includes('μετάφραση') && !gr.text.includes('<nav class="gwb-langs"'));
  for (const u of ['https://gearworld.gr/blog/el/', 'https://gearworld.gr/blog/el/air-fryer-size/', 'https://gearworld.gr/blog/de/', 'https://gearworld.gr/blog/de/heissluftfritteuse-liter/', 'https://gearworld.gr/blog/de']) {
    assert.equal((await ask(db, u, true)).status, 404, u);
  }
  const art = await ask(db, 'https://gearworld.gr/blog/friteza-litra/', true);
  assert.ok(art.status === 200 && !art.text.includes('<nav class="gwb-langs"') && !art.text.includes('hreflang'));
  assert.deepEqual(await blogSitemapPaths({ gear_world_registry: db }, 'el', NOW), ['/blog/', '/blog/friteza-litra/'], 'the Greek map: originals only');
  assert.deepEqual((await blogHomeArticles({ gear_world_registry: db }, ctx, 'el', { cache: null, now: NOW })).map(a => a.slug), ['friteza-litra'], 'the home card: originals only');
  assert.deepEqual((await listArticles(db, 'el', '2026-12-23')).map(a => a.slug), ['friteza-litra']);
});

test('L363: the words of every language: names, no offer or sale words, no red or green in the row', () => {
  const bad = /\bshop|\bsale\b|offre|angebot|ofert|aanbied|предложени|προσφορ|offerta|oferta|lowest|% off/i;
  for (const l of BLOG_TR_LANGS) {
    const ed = blogTrEdition(l);
    assert.ok(ed && BLOG_LANG_NAMES[l] && ed.langWord && ed.months.length === 12 && ed.htmlLang.startsWith(l), l);
    const words = [ed.h1, ed.title, ed.lead, ed.empty, ed.all, ed.updated, ed.by, ed.checked, ed.store, ed.view, ed.gone, ed.goneLead, ed.busy, ed.footer].join(' ');
    assert.ok(!bad.test(words), `${l}: ${(words.match(bad) || [])[0]}`);
  }
  const blog = readFileSync('sites/gwh/blog.js', 'utf8');
  const css = /\.gwb-langs\{[\s\S]*?\.gwb-lang-on\{[^}]*\}/.exec(blog)[0];
  assert.ok(!/red|green|#f00|#0f0/i.test(css), css);
});

test('L363: the Hub tool checks the translations and gearworld.gr\'s 404', () => {
  const hv2 = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.ok(hv2.includes('Μεταφράσεις blog (L363): ΕΝΤΑΞΕΙ') && hv2.includes("'/blog/de/?gwcheck='"));
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L363 |'));
});

test('L378: /blog/sitemap.xml of the Hub: every published article and translation once, with its other languages; no draft, hidden, tomorrow or Greek article', async () => {
  const db = seeded();
  add(db, 'en', 'taken-down', 'Taken down', null, 'hidden');
  add(db, 'xx', 'not-ours', 'Not ours', 'air-fryer-size');
  const r = await blogResponse(req('https://gearworldhub.com' + BLOG_SITEMAP_PATH), { gear_world_registry: db }, ctx, false, { cache: null, now: NOW });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'application/xml; charset=utf-8');
  const xml = await r.text();
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset /);
  const H = 'https://gearworldhub.com/blog/';
  assert.deepEqual([...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]), [H, H + 'winter-kit/', H + 'air-fryer-size/', H + 'de/', H + 'de/heissluftfritteuse-liter/',
    H + 'fr/', H + 'fr/friteuse-litres/', H + 'ru/', H + 'ru/aerogril-litrov/']);
  const urls = xml.split('\n').filter(l => l.startsWith('<url>'));
  assert.equal(urls[1], `<url><loc>${H}winter-kit/</loc><lastmod>2026-12-23</lastmod></url>`.replace('2026-12-23', (urls[1].match(/<lastmod>([^<]*)/) || [])[1]), 'one language: no alternates');
  for (const i of [2, 4, 6, 8]) {
    assert.equal((urls[i].match(/<xhtml:link rel="alternate"/g) || []).length, 5, 'en, de, fr, ru and x-default on each version');
    assert.ok(urls[i].includes(`hreflang="x-default" href="${H}air-fryer-size/"`) && urls[i].includes(`href="${H}de/heissluftfritteuse-liter/"`));
  }
  assert.ok(!/<(?!\?xml|\/?urlset|\/?url>|\/?loc>|\/?lastmod>|xhtml:link )/.test(xml), 'well formed: known elements only');
  const head = await blogResponse(new Request('https://gearworldhub.com' + BLOG_SITEMAP_PATH, { method: 'HEAD' }), { gear_world_registry: db }, ctx, false, { cache: null, now: NOW });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('L378: gearworld.gr has no /blog/sitemap.xml (its articles are in its own sitemap.xml); no article = 404; a busy database = 503 that no cache keeps', async () => {
  const db = seeded();
  assert.equal((await ask(db, 'https://gearworld.gr' + BLOG_SITEMAP_PATH, true)).status, 404);
  assert.equal(await blogSitemapXml(memD1(), '2026-12-23'), '');
  assert.equal((await ask(memD1(), 'https://gearworldhub.com' + BLOG_SITEMAP_PATH)).status, 404);
  const busy = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error('D1 is overloaded'); } }) }) };
  const r = await blogResponse(req('https://gearworldhub.com' + BLOG_SITEMAP_PATH), { gear_world_registry: busy }, ctx, false, { cache: null, now: NOW });
  assert.equal(r.status, 503);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
});
