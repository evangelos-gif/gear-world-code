// Buying guides (/guides/, lessons L82): live prices and stock from the database, rows and cards hidden when a
// product is gone, a note when something changed since the guide was written, facts only (no "tested", no scores),
// and every text of every guide page in every dictionary of the site (lessons L24).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../src/engine.js';
import * as db from '../../src/db.js';
import { guidePage, guidesIndexPage, guideProductIds, guideChanged, pencePer, guidePath, listedGuides, MIN_GUIDE_PRODUCTS } from '../../src/pages/guides.js';
import { sitemapStatic } from '../../src/seo.js';
import { translatableTexts } from './i18n-keys.mjs';
import wgw from '../../sites/wgw/site.config.js';
import agw from '../../sites/agw/site.config.js';
import cgw from '../../sites/cgw/site.config.js';
import tgw from '../../sites/tgw/site.config.js';

const SITES = { wgw, agw, cgw };
const LANGS = ['el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'pl-PL', 'sq-AL', 'ro-RO', 'ru-RU']; // pl-PL: lessons L162

// Products as the database would give them, at the price each guide was written with, all in stock.
function productsFor(guide, change = {}) {
  return guideProductIds(guide).flatMap(id => {
    const c = change[id] || {};
    if (c.gone) return [];
    return [{
      id, product_name: `Product ${id}`, product_slug: `product-${id}`, retailer: c.retailer || 'Shop',
      price: c.price ?? guide.prices[id], currency: 'GBP', image_url: `https://img.example/${id}.jpg`, in_stock: c.out ? 0 : 1, last_seen_at: c.seen || '2026-10-24 10:00:00'
    }];
  });
}
const render = (site, guide, products) => {
  db.useLayout(site);
  return guidePage(site, guide, products);
};

// All words of a guide that a reader sees, for the wording checks.
function guideWords(g) {
  const out = [g.title, g.description, ...g.lead, g.howWeChose];
  for (const b of g.blocks) {
    out.push(b.heading || '');
    if (b.type === 'text') out.push(...b.paragraphs);
    if (b.type === 'offers') { out.push(...b.columns, ...(b.notes || [])); for (const r of b.rows) out.push(...r.cells); }
    if (b.type === 'table') for (const row of b.rows) for (const c of row) out.push(typeof c === 'string' ? c : (c && c.text) || '');
    if (b.type === 'picks') for (const it of b.items) out.push(it.pros, it.cons, it.forWho, it.skip);
    if (b.type === 'kit') { out.push(...(b.notes || [])); for (const t of b.tiers) { out.push(t.name, t.intro || ''); for (const it of t.items) out.push(it.label); } }
  }
  return out;
}

test('guides: WGW, AGW and CGW have one each; every product id they show has the price it was written with', () => {
  assert.deepEqual(Object.values(SITES).map(s => s.guides.map(g => g.slug)), [['perfume-gift-sets-under-30'], ['battery-charger-or-jump-starter'], ['makita-vs-dewalt', 'arc-flash-kit', 'new-starter-site-kit']]);
  assert.ok(!tgw.guides, 'a site without guides has none');
  for (const site of Object.values(SITES)) {
    for (const g of site.guides) {
      assert.match(g.slug, /^[a-z0-9-]{1,80}$/);
      assert.match(g.written, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(g.description.length <= 160, `${g.slug}: meta description ${g.description.length} characters`);
      // L349: a kit has no written prices (its prices and totals are only the database's, per item and per tier).
      if (g.blocks.some(b => b.type === 'kit')) continue;
      for (const id of guideProductIds(g)) assert.ok(Number(g.prices[id]) > 0, `${site.code} ${g.slug}: price for ${id}`);
    }
  }
});

test('guides: facts only. "tested" only as "not tested"/"do not test", no scores or stars, no link or HTML inside a text', () => {
  for (const site of Object.values(SITES)) {
    for (const g of site.guides) {
      for (const w of guideWords(g)) {
        for (const m of w.matchAll(/\btest(ed|s|ing)?\b/gi)) {
          const before = w.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
          assert.ok(/(not |do not )$/.test(before), `${g.slug}: "${w.slice(0, 80)}"`);
        }
        assert.ok(!/\b(reviewed|rated|our verdict|\d(\.\d)?\s*\/\s*10|★)/i.test(w), `${g.slug}: "${w.slice(0, 80)}"`);
        assert.ok(!/[<>]|https?:\/\//.test(w), `${g.slug}: no HTML or link inside "${w.slice(0, 60)}"`);
        // Lessons L107: the words never quote a price, a price difference or a price per ml (the tables do, from the
        // database), and make no "cheaper", "lowest price" or "for the money" claim that a new price could undo.
        assert.ok(!/£|€|\d(\.\d)?p per|\d+p\b|cheaper|lowest price of|lowest-price|highest price|for the money|for less|biggest gap|budget/i.test(w.replace('Price from (retailers listed)', '').replace('uses the lowest price', '')), `${g.slug}: no price in "${w.slice(0, 80)}"`);
      }
      assert.match(g.howWeChose, /^We have not tested/);
    }
  }
});

test('guides: with nothing changed, every row and card is there, no change note, oldest price date, Article schema', () => {
  for (const site of Object.values(SITES)) {
    const g = site.guides[0];
    const products = productsFor(g, { [guideProductIds(g)[0]]: { seen: '2026-10-06 09:00:00' } });
    const html = render(site, g, products);
    assert.ok(!guideChanged(g, new Map(products.map(p => [p.id, p]))));
    assert.ok(!html.includes('guide-changed'), site.code);
    const cards = g.blocks.filter(b => b.type === 'picks').reduce((n, b) => n + b.items.length, 0);
    assert.equal((html.match(/<section class="guide-pick">/g) || []).length, cards, site.code);
    assert.match(html, /data-i18n="Prices checked \{0\}, may change\." data-i18n-0="6 Oct 2026" data-i18n-0-date="2026-10-06"/);
    assert.match(html, /"@type":"Article","headline":/);
    assert.match(html, /<link rel="canonical" href="https:\/\/[a-z]+\.com\/guides\/[a-z0-9-]+\/">/);
    // Each card's button goes through /out/ (click log, Awin), never straight to a shop.
    assert.ok(!/href="https?:\/\/(?!(www\.makitatools|www\.dewalt|[a-z]+gearworld|gearworldhub))/.test(html.split('<main')[1].split('</main>')[0]), site.code);
    assert.match(html, /class="btn btn-deal" href="\/out\/\d+" rel="sponsored nofollow noopener"/);
    // A photo on every card and every table row (the cheapest shop's), linking to the product page.
    assert.equal((html.match(/<a class="guide-pick-photo" href="\/product\/[^"]+" tabindex="-1" aria-hidden="true"><img src="https:\/\/img\.example\/\d+\.jpg" alt=""/g) || []).length, cards, site.code);
    const rows = g.blocks.filter(b => b.type === 'offers').reduce((n, b) => n + b.rows.length, 0);
    assert.equal((html.match(/<a class="guide-thumb" href=/g) || []).length, rows, site.code);
  }
});

test('guides: a product out of stock loses its price cell; when no shop has it, its row and its card are hidden and the note shows', () => {
  const g = cgw.guides[0];
  // The DeWalt battery is only at My Tool Shed (26479): gone -> its row and card 5 go, the Makita battery stays.
  let html = render(cgw, g, productsFor(g, { 26479: { out: true } }));
  assert.ok(!html.includes('>DeWalt DCB182 Battery<'), 'row hidden');
  assert.ok(!html.includes('DeWalt DCB182 18V XR 4 Ah Battery'), 'card hidden');
  assert.ok(html.includes('Makita BL1850B 18V LXT 5 Ah Battery'));
  assert.match(html, /<span>6\.<\/span> <a href="\/product\/product-37328-37328\/" translate="no">Makita BL1850B/, 'card numbers stay as written');
  assert.match(html, /class="guide-changed"><span data-i18n="Some prices or stock have changed since we wrote this guide on \{0\}\./);
  // One of two shops gone: the row stays, that cell is empty and the price links to the other shop.
  html = render(cgw, g, productsFor(g, { 875: { gone: true } }));
  assert.ok(html.includes('>DeWalt DCK266P2 Twin Kit<'));
  assert.ok(!html.includes('/product/product-875-875/'));
  assert.ok(html.includes('/product/product-29689-29689/'));
});

test('guides: a new price shows in the tables and cards, with the note; the cheapest shop wins', () => {
  const g = agw.guides[0];
  const html = render(agw, g, productsFor(g, { 2965: { price: 24.5, retailer: 'Tooled Up' } }));
  assert.match(html, /class="guide-changed"/);
  assert.match(html, /<h3><span>1\.<\/span> <a href="\/product\/product-2965-2965\/" translate="no">Sealey 100HF/);
  assert.match(html, /data-price="24.50" data-currency="GBP">£24\.50<\/span> <span class="retailer" translate="no">Tooled Up<\/span>/);
  assert.match(html, /<td><a href="\/product\/product-2965-2965\/" translate="no"><span class="price" data-price="24.50"/, '"Lowest price (retailers listed)" is the new lowest');
});

test('guides: price per ml from the lowest price, as written in the guide (14.0p, 14.5p, 73p, 97p, 89p)', () => {
  assert.equal(pencePer(13.99, 100), '14.0p');
  assert.equal(pencePer(10.85, 75), '14.5p');
  assert.equal(pencePer(28.99, 200), '14.5p');
  assert.equal(pencePer(14.59, 20), '73p');
  assert.equal(pencePer(29, 30), '97p');
  assert.equal(pencePer(8.88, 10), '89p');
  const g = wgw.guides[0];
  const html = render(wgw, g, productsFor(g));
  for (const p of ['89p', '14.5p', '14.0p', '73p', '97p']) assert.ok(html.includes(`<td translate="no">${p}</td>`), p);
});

test('guides: every text of the guide pages and the guides list is in every dictionary of the site, same {placeholders}', () => {
  const digits = s => (s.match(/\d/g) || []).sort().join('');
  for (const [code, site] of Object.entries(SITES)) {
    const g = site.guides[0];
    const pages = [render(site, g, productsFor(g)), render(site, g, productsFor(g, { [guideProductIds(g)[0]]: { price: 1 } })), guidesIndexPage(site)];
    const keys = new Set();
    for (const p of pages) for (const k of translatableTexts(p)) keys.add(k);
    const words = new Set(guideWords(g));
    for (const lang of LANGS) {
      const dict = JSON.parse(readFileSync(`sites/${code}/public/assets/i18n/${lang}.json`, 'utf8').replace(/^﻿/, ''));
      for (const k of keys) {
        assert.ok(Object.hasOwn(dict, k), `${code} ${lang}: "${k.slice(0, 70)}"`);
        assert.equal((dict[k].match(/\{\d+\}/g) || []).sort().join(), (k.match(/\{\d+\}/g) || []).sort().join(), `${code} ${lang}: ${k}`);
        if (words.has(k)) assert.equal(digits(dict[k]), digits(k), `${code} ${lang}: the same numbers in "${k.slice(0, 70)}"`);
      }
    }
  }
});

test('guides: /guides/ and the guide answer on a site that has them, 404 elsewhere; sitemap and footer link', async () => {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('tests/fixtures/ggw-legacy-schema.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/cgw-seed.sql', 'utf8'));
  const g = cgw.guides[0];
  const add = sql.prepare(`INSERT OR REPLACE INTO products (id, awin_product_id, retailer, site_category, product_name, price, currency, stock_status, affiliate_url, is_active, updated_at)
    VALUES (?, ?, ?, 'Power Tools', ?, ?, 'GBP', 'In Stock', 'https://www.awin1.com/pclick.php?p=1&a=1&m=1', 1, '2026-10-06 20:49:24')`);
  for (const id of guideProductIds(g)) add.run(id, String(id), id % 2 ? 'Tooled Up' : 'My Tool Shed', `Guide product ${id}`, g.prices[id]);
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  const env = { DB: { prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) } };
  const worker = createWorker(cgw);
  const get = path => worker.fetch(new Request(`https://constructiongearworld.com${path}`), env, { waitUntil: p => p });

  const list = await get('/guides/');
  assert.equal(list.status, 200);
  const listHtml = await list.text();
  assert.ok(listHtml.includes(`<a href="${guidePath(g)}">${g.title}</a>`));
  assert.ok(listHtml.includes('<li><a href="/guides/">Buying guides</a></li>'), 'footer link');
  const page = await get(guidePath(g));
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('Makita vs DeWalt: which 18V cordless system should you buy?'));
  assert.match(html, /data-i18n-0="6 Oct 2026"/);
  assert.equal((await get('/guides')).status, 301);
  assert.equal((await get('/guides/nothing-here/')).status, 404);
  assert.ok(sitemapStatic(cgw).includes('<loc>https://constructiongearworld.com/guides/makita-vs-dewalt/</loc>'));
  assert.ok(!sitemapStatic(tgw).includes('/guides/'));
  const t = await createWorker(tgw).fetch(new Request('https://technologygearworld.com/guides/'), { DB: env.DB }, { waitUntil: p => p });
  assert.equal(t.status, 404);
});

test('guides: the products are read by primary key only ("+p.is_active", lessons L51/L82)', async () => {
  let text = '';
  const fake = { prepare: t => { text = t; return { bind: () => ({ all: async () => ({ results: [] }) }) }; } };
  for (const site of [agw, cgw]) {
    db.useLayout(site);
    await db.getGuideProducts(fake, [1, 2, 3]);
    assert.match(text, /WHERE \+p\.is_active = 1 AND p\.id IN \(\?,\?,\?\)$/, site.code);
  }
});

test('guides: a guide with fewer than 3 products shown is noindex,follow and leaves the guides list and the sitemap (L107)', async () => {
  assert.equal(MIN_GUIDE_PRODUCTS, 3);
  const g = cgw.guides[0];
  const ids = guideProductIds(g);
  // All shown: index,follow.
  assert.match(render(cgw, g, productsFor(g)), /<meta name="robots" content="index,follow">/);
  // Two left: noindex,follow, and not listed.
  const two = productsFor(g, Object.fromEntries(ids.slice(2).map(id => [id, { gone: true }])));
  assert.match(render(cgw, g, two), /<meta name="robots" content="noindex,follow">/);
  assert.deepEqual(listedGuides(cgw, two), []);
  assert.deepEqual(listedGuides(cgw, productsFor(g)).map(x => x.slug), [g.slug]);
  const list = guidesIndexPage(cgw, []);
  assert.ok(!list.includes(guidePath(g)) && /<meta name="robots" content="noindex,follow">/.test(list));
  assert.ok(!sitemapStatic(cgw, null, []).includes('/guides/'));
  // Through the Worker: the stale products (more than 30 days) do not count.
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('tests/fixtures/ggw-legacy-schema.sql', 'utf8'));
  sql.exec(readFileSync('tests/fixtures/cgw-seed.sql', 'utf8'));
  const add = sql.prepare(`INSERT OR REPLACE INTO products (id, awin_product_id, retailer, site_category, product_name, price, currency, stock_status, affiliate_url, is_active, updated_at)
    VALUES (?, ?, 'Tooled Up', 'Power Tools', ?, ?, 'GBP', 'In Stock', 'https://www.awin1.com/pclick.php?p=1&a=1&m=1', 1, ?)`);
  ids.forEach((id, i) => add.run(id, String(id), `Guide product ${id}`, g.prices[id], i < 2 ? '2026-10-20 10:00:00' : '2026-09-01 10:00:00'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = sql.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } })
  });
  const env = { DB: { prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) } };
  const worker = createWorker(cgw);
  const get = path => worker.fetch(new Request(`https://constructiongearworld.com${path}`), env, { waitUntil: p => p });
  assert.match(await (await get(guidePath(g))).text(), /<meta name="robots" content="noindex,follow">/);
  assert.ok(!(await (await get('/guides/')).text()).includes(`href="${guidePath(g)}"`));
  assert.ok(!(await (await get('/sitemap-static.xml')).text()).includes('/guides/'));
  // Fresh again: back in the list and the sitemap.
  sql.exec("UPDATE products SET updated_at = '2026-10-20 10:00:00'");
  assert.ok((await (await get('/guides/')).text()).includes(`href="${guidePath(g)}"`));
  assert.ok((await (await get('/sitemap-static.xml')).text()).includes(`/guides/${g.slug}/`));
});

// ---------------------------------------------------------------- L349: kits («Σετ», owner 19 Dec 2026) --
const kitGuides = cgw.guides.filter(g => g.blocks.some(b => b.type === 'kit'));
function kitProducts(g, change = {}) {
  return guideProductIds(g).flatMap(id => {
    const c = change[id] || {};
    if (c.gone) return [];
    return [{ id, product_name: `Item ${id}`, product_slug: `item-${id}`, retailer: c.retailer || 'GS Workwear', price: c.price ?? 10 + (id % 7),
      currency: c.currency || 'GBP', image_url: `https://img.example/${id}.jpg`, in_stock: c.out ? 0 : 1, last_seen_at: c.seen || '2026-12-17 02:00:00' }];
  });
}
const tiersOf = html => [...html.matchAll(/<section class="guide-kit" data-tier="([^"]+)">/g)].map(m => m[1]);

test('L349 kits: two kits of Construction Gear World, three tiers each, every item at GS Workwear, no written price', () => {
  assert.deepEqual(kitGuides.map(g => g.slug), ['arc-flash-kit', 'new-starter-site-kit']);
  for (const g of kitGuides) {
    const kit = g.blocks.find(b => b.type === 'kit');
    assert.equal(kit.retailer, 'GS Workwear');
    assert.equal(kit.currency, 'GBP');
    assert.deepEqual(kit.tiers.map(t => t.name), ['Essential', 'Standard', 'Premium']);
    for (const t of kit.tiers) {
      assert.ok(t.items.length >= 4, `${g.slug} ${t.name}`);
      for (const it of t.items) assert.ok(Number.isSafeInteger(it.id) && it.id > 0 && it.label, `${g.slug} ${t.name}`);
    }
    assert.deepEqual(g.prices, {});
    assert.ok(g.description.length <= 160, g.slug);
  }
  // The new starter kit has the six items in every tier: helmet, boots, hi-vis, gloves, glasses, ear defenders.
  const starter = kitGuides[1].blocks.find(b => b.type === 'kit');
  for (const t of starter.tiers) assert.equal(t.items.length, 6);
  // The arc flash kit says where the rating comes from, and is not advice.
  const arc = kitGuides[0].blocks.find(b => b.type === 'kit');
  assert.ok(arc.notes.some(n => /cal\/cm²/.test(n) && /risk assessment/.test(n) && /EN 61482-1-2/.test(n)));
  assert.ok(arc.notes.some(n => /not advice/.test(n)));
});

test('L349 kits: each item with its price and the day it was checked, each tier with its total; only our product pages', () => {
  const g = kitGuides[0];
  const products = kitProducts(g);
  const html = render(cgw, g, products);
  assert.deepEqual(tiersOf(html), ['Essential', 'Standard', 'Premium']);
  const kit = g.blocks.find(b => b.type === 'kit');
  const byId = new Map(products.map(p => [p.id, p]));
  for (const t of kit.tiers) {
    const sum = Math.round(t.items.reduce((a, it) => a + byId.get(it.id).price, 0) * 100) / 100;
    const sec = html.split(`data-tier="${t.name}"`)[1].split('</section>')[0];
    assert.ok(sec.includes(`Total of these ${t.items.length} items`), t.name);
    assert.ok(sec.includes(`data-price="${sum.toFixed(2)}"`), `${t.name}: total ${sum}`);
    assert.equal((sec.match(/17 Dec 2026/g) || []).length, t.items.length, `${t.name}: the check day of every item`);
    for (const it of t.items) assert.ok(sec.includes(`href="/product/item-${it.id}-${it.id}/"`), `${t.name}: ${it.id}`);
  }
  assert.ok(!/\/out\//.test(html), 'never /out/');
  assert.ok(!/sav(e|ing)|%|discount|bundle price|\bsale\b|\bshops?\b|\bdeals?\b|lowest price|official|partner/i.test(html.split('<main')[1].split('</main>')[0].replace(/<[^>]+>/g, ' ')), 'no saving, percentage or L107 words');
  assert.match(html, /<meta name="robots" content="index,follow">/);
});

test('L349 kits: one item gone, out of stock, at another retailer or in another currency hides its whole tier, never a partial total', () => {
  const g = kitGuides[1];
  const kit = g.blocks.find(b => b.type === 'kit');
  const [ess, std, pre] = kit.tiers.map(t => t.items[0].id);
  const cases = [
    [{ [ess]: { gone: true } }, ['Standard', 'Premium']],
    [{ [std]: { out: true } }, ['Essential', 'Premium']],
    [{ [pre]: { retailer: 'Another Retailer' } }, ['Essential', 'Standard']],
    [{ [ess]: { currency: 'EUR' }, [pre]: { gone: true } }, ['Standard']]
  ];
  for (const [change, shown] of cases) {
    const html = render(cgw, g, kitProducts(g, change));
    assert.deepEqual(tiersOf(html), shown, JSON.stringify(change));
    assert.ok(/: not shown now, because one of its items is not available at <span translate="no">GS Workwear<\/span> at the moment\./.test(html));
  }
  const none = render(cgw, g, []);
  assert.deepEqual(tiersOf(none), []);
  assert.match(none, /<meta name="robots" content="noindex,follow">/);
});
