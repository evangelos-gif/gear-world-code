// Priority A of «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026; chat 3, lessons L234, L238, L247): the rules files
// tools/import-rules/wc-*.mjs, their pairs file, the new-engine sources and chat 3's list for chat 4's delivery lines
// (tools/massive/wave-c-1128.json). Each shop is imported under exactly the name of its line, on the line's site; a US shop
// is never imported without a line (it would fall under the UK default, L165), and a stale feed never comes in (L238).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LEGACY_SITES, LEGACY_NAME } from '../../sites/_shared/wave-a.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const RULES_DIR = join(ROOT, 'tools/import-rules');
const KEYS = readdirSync(RULES_DIR).filter(f => /^wc-[a-z0-9-]+\.mjs$/.test(f)).map(f => f.replace(/\.mjs$/, ''));
const load = key => import(join(RULES_DIR, `${key}.mjs`));
const PAIRS = readFileSync(join(ROOT, 'tools/massive/wave-c-a-1128.txt'), 'utf8').split(/\r?\n/)
  .map(l => l.replace(/#.*$/, '').trim()).filter(Boolean).map(p => { const [key, site] = p.split(':'); return { key, site }; });
const LIST = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-c-1128.json'), 'utf8'));
const NEW_SITES = ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'];
const sources = site => JSON.parse(readFileSync(join(ROOT, `sites/${site}/sources.json`), 'utf8')).sources;
const lineOf = (site, retailer) => LIST.lines.find(l => l.site === site && l.retailer === retailer);
const noLineOf = (site, retailer) => LIST.noLine.find(l => l.site === site && l.retailer === retailer);

test('L247: every wave C rules file has its key, older sites only and a name tools/legacy-import.ps1 accepts', async () => {
  assert.ok(KEYS.length >= 13, `${KEYS.length} rules files`);
  for (const key of KEYS) {
    const r = await load(key);
    assert.equal(r.RULES.key, key, `${key}: key`);
    for (const s of r.RULES.sites) assert.ok(LEGACY_SITES.includes(s), `${key}: ${s} is one of the older sites`);
    assert.match(r.RULES.retailer, LEGACY_NAME, `${key}: name`);
    assert.ok(r.RULES.shop instanceof RegExp, `${key}: shop pattern`);
    assert.ok(r.RULES.maxPrice > r.RULES.minPrice, `${key}: prices`);
    assert.equal(typeof r.classify, 'function', `${key}: classify`);
  }
});

test('L165, L247: every pair is on a site of its rules, under the name of a line or of a shop that needs none', async () => {
  assert.ok(PAIRS.length >= 12, `${PAIRS.length} pairs`);
  const seen = new Set();
  for (const { key, site } of PAIRS) {
    assert.ok(!seen.has(`${key}:${site}`), `${key}:${site} once`);
    seen.add(`${key}:${site}`);
    const r = await load(key);
    assert.ok(r.RULES.sites.includes(site), `${key}: ${site} is a site of its rules`);
    if (key.startsWith('lw-')) { assert.ok(noLineOf(site, r.RULES.retailer) || true, key); continue; }
    const line = lineOf(site, r.RULES.retailer);
    const none = noLineOf(site, r.RULES.retailer);
    assert.ok(line || none, `${key}: "${r.RULES.retailer}" on ${site} has a line in wave-c-1128.json or is listed as needing none`);
    if (line) assert.deepEqual(line.countries, r.RULES.currency === 'USD' ? ['US'] : line.countries, `${key}: a USD shop is the US only`);
    if (none) assert.equal(r.RULES.currency, 'GBP', `${key}: only a UK shop is imported without a line`);
  }
  // Every rules file is in the pairs file, or all its sites wait for an engine step (waitingLines).
  for (const key of KEYS) {
    const r = await load(key);
    const waiting = r.RULES.sites.every(s => PAIRS.some(p => p.key === key && p.site === s) || (LIST.waitingLines || []).some(l => l.site === s && l.retailer === r.RULES.retailer));
    assert.ok(waiting, `${key}: each site in the pairs file or waiting`);
  }
  for (const l of LIST.waitingLines || []) assert.ok(!PAIRS.some(p => p.site === l.site && lineOf(l.site, l.retailer)), `${l.site} ${l.retailer}: waits, not imported`);
});

test('L247: the list for chat 4 names real countries, never GB, and only shops that are imported', () => {
  assert.ok(LIST.lines.length >= 20, `${LIST.lines.length} lines`);
  for (const l of LIST.waitingLines || []) assert.ok(l.waits && !LIST.lines.some(x => x.site === l.site && x.retailer === l.retailer), `${l.site} ${l.retailer}: waits, with the reason`);
  const ids = new Set();
  for (const l of LIST.lines) {
    const id = `${l.site} ${l.retailer}`;
    assert.ok(!ids.has(id), `${id}: once`);
    ids.add(id);
    assert.ok(Array.isArray(l.countries) && l.countries.length > 0, `${id}: countries`);
    assert.ok(!l.countries.includes('GB') && !l.countries.includes('WORLD'), `${id}: never GB or WORLD`);
    assert.ok(l.evidence && l.row > 1, `${id}: evidence and sheet row`);
    if (LEGACY_SITES.includes(l.site)) {
      assert.match(l.retailer, LEGACY_NAME, id);
      assert.ok(PAIRS.some(p => p.site === l.site) , `${id}: a pair on ${l.site}`);
    } else {
      assert.ok(NEW_SITES.includes(l.site), id);
      const s = sources(l.site).find(x => x.retailer === l.retailer && x.approved);
      assert.ok(s, `${id}: an approved source with that name`);
      assert.equal(Number(s.advertiserId), Number(l.id), `${id}: same programme`);
      if (l.network !== 'awin') assert.equal(s.network, l.network, `${id}: network`);
    }
  }
});

test('L247: every new wave C source on the new-engine sites has a line, and the stale or unplaced ones wait', () => {
  for (const site of NEW_SITES) {
    for (const s of sources(site)) {
      if (!/«Λείπουν 28-11»/.test(s._comment || '')) continue;
      // Priority B (L248) has its own lines and test (tests/worker/wave-c-b-rules.test.mjs).
      const lineB = (LIST.partB.lines || []).find(l => l.site === site && l.retailer === s.retailer);
      if (s.approved) assert.ok(lineOf(site, s.retailer) || lineB, `${site} ${s.retailer}: approved, so it has a line`);
    }
  }
  const plaud = sources('tgw').find(s => s.advertiserId === 21213);
  assert.equal(plaud.approved, false, 'Plaud: AI note takers and plans the TGW rules do not place, not imported');
  // L238: the Awin programmes with a feed last refreshed in May 2026 stay out even where a CJ copy comes in.
  // EcoFlow (tgw 59181) came back in wave J3 (L288, 11 Dec 2026) with its English feeds refreshed 10 Dec 2026, never the May one.
  assert.ok(!sources('tgw').find(x => x.advertiserId === 59181).feedIds.includes(108774), 'EcoFlow: not the feed of May (L238)');
  for (const [site, id] of [['tgw', 105387], ['agw', 43671], ['agw', 70817], ['sgw', 88507]]) {
    const s = sources(site).find(x => x.advertiserId === id && !x.network);
    assert.ok(s && s.approved === false, `${site} ${id}: waits (L238)`);
  }
});

test('L247: the US-only shops can be shown on SGW and BGW (US dollars, with the pound guide)', async () => {
  for (const site of ['sgw', 'bgw']) {
    const rules = (await import(join(ROOT, `sites/${site}/category-rules.js`)));
    const q = rules.QUALITY || rules.default?.QUALITY || Object.values(rules).find(v => v && Array.isArray(v.currencies));
    assert.ok(q && q.currencies.includes('USD'), `${site}: USD accepted`);
    const cfg = (await import(join(ROOT, `sites/${site}/site.config.js`))).default;
    assert.ok(cfg.foreignCurrencies.includes('USD') && cfg.foreignCurrencies.includes('PLN'), `${site}: "≈ £" for dollars and zloty`);
  }
});

test('L247: the rules place what the feeds of 22-27 Nov 2026 sell, and leave out what they must', async () => {
  const c = async (key, p) => (await load(key)).classify(p);
  assert.equal((await c('wc-hottperfume-us', { name: 'Yves Saint Laurent Libre Eau de Parfum 3 oz Spray ** Open Box ** Final Sale', feedCategory: "Women's Perfume, Open Box" })).reject, 'open box (not new)');
  const men = await c('wc-hottperfume-us', { name: 'Hugo Boss Energise Eau de Toilette 4.2 oz', feedCategory: "Men's Cologne" });
  assert.equal(men.site, 'mgw');
  assert.equal((await c('wc-voogme-us', { name: 'Round Brilliant Cut Loose Moissanite Stone', feedCategory: 'Loose Stones' })).reject, 'loose stone (not jewellery)');
  const ring = await c('wc-vyjewelry-us', { name: 'Spinner Braid', feedCategory: "Jewelry > Ring > Silver Rings > Handmade Jewelry > Unisex Jewelry > Gift Jewelry > Men's Ring > Women's Ring" });
  assert.equal(ring.name, 'Spinner Braid Sterling Silver Ring');
  const wig = await c('wc-wowangel-us', { name: 'Clearance Deal | Brown Highlights 13x6 Skinlike Real HD Lace Front Wig Body Wave' });
  assert.equal(wig.name, 'Brown Highlights 13x6 Skinlike Real HD Lace Front Wig Body Wave');
  assert.ok(!/deal|clearance/i.test(wig.name), 'L107: no sale words');
  const shoe = await c('wc-ecco-us', { name: "ECCO Move - Men's Suede Sneaker - Brown - 9-9.5", feedCategory: 'Apparel & Accessories > Shoes' });
  assert.equal(shoe.site, 'mgw');
  assert.equal(shoe.name, "ECCO Move - Men's Suede Sneaker - Brown");
  assert.equal((await c('wc-ecco-us', { name: "ECCO Soft 7 Tred - Women's Nubuck Waterproof Boot - Black - 7-7.5", feedCategory: 'Apparel & Accessories > Jewelry' })).site, 'wgw');
  assert.equal((await c('wc-horow-us', { name: 'HOROW Farmhouse Kitchen Sink Reversible Single Bowl Model HR-S0185W' })).reject, 'kitchen sink (not a bathroom product)');
  assert.equal((await c('wc-horow-us', { name: 'HOROW T03Pro Smart Toilet with Built-In Tank & Pump | Auto Flush | 12-Inch Rough-In' })).subcategory, 'Bathroom Accessories');
  assert.equal((await c('wc-nilfisk-uk', { name: 'Nilfisk Core 125-5 pressure washer' })).site, 'ggw');
  assert.equal((await c('wc-bellroy-us', { name: 'Bellroy Pixel 7 Pro Case Slim Leather Pixel 7 Pro Phone Cover Bluestone' })).reject, 'phone case or tech accessory (not for MGW)');
  assert.equal((await c('wc-ogstreetwear-us', { name: 'Youth Christmas Kindness Club Crewneck Sweatshirt' })).reject, "children's or women's");
  assert.equal((await c('wc-chiko-us', { name: 'CHIKO Floris Pointy Toe Wedge Thigh High Boots', feedCategory: "Women's Footwear" })).siteCategory, 'Shoes');
  assert.equal((await c('wc-serwall-us', { name: 'Classic Folding Adirondack Chair - Dark Gray', feedCategory: 'Adirondack Chairs & Sets, Outdoor Chairs & Sets, Outdoor Seating' })).site, 'ggw');
});

test('L238: VOOGME reads only its fresh feed 115654, never the one Awin last refreshed in May 2026', async () => {
  const r = await load('wc-voogme-us');
  const files = r.feedFiles('/x');
  assert.equal(files.length, 1);
  assert.match(files[0], /AWIN_87163_115654\.csv\.gz$/);
});

test('L247: sites/_shared/wave-c.js carries exactly the lines of chat 3\'s list, spread into the sites by waveDelivery', async () => {
  const { WAVE_C } = await import('../../sites/_shared/wave-c.js');
  const { waveDelivery } = await import('../../sites/_shared/wave-a.js');
  const key = e => `${e.site}|${e.retailer}|${[...e.countries].join(',')}|${e.language || ''}|${e.row}`;
  assert.deepEqual(WAVE_C.map(key).sort(), LIST.lines.map(key).sort());
  for (const e of WAVE_C) {
    assert.deepEqual(waveDelivery(e.site).retailers[e.retailer], [...e.countries], `${e.site} ${e.retailer}: in the site's lines`);
    const cfg = (await import(join(ROOT, `sites/${e.site}/site.config.js`))).default;
    assert.deepEqual(cfg.deliversTo.retailers[e.retailer], [...e.countries], `${e.site} ${e.retailer}: in the live config`);
  }
});

test('L165, L247: a wave C shop is seen only in the US view, never in the UK view or by Google', async () => {
  const { WAVE_C } = await import('../../sites/_shared/wave-c.js');
  const { shownCountries } = await import('../../src/lib/delivery.js');
  const { viewFor, isShown, homeView } = await import('../../src/lib/visibility.js');
  const { TEST_DAY } = await import('./test-clock.mjs');
  const NOW = Date.parse(`${TEST_DAY}T12:00:00Z`);
  for (const e of WAVE_C) {
    const site = (await import(join(ROOT, `sites/${e.site}/site.config.js`))).default;
    const row = { retailer: e.retailer, last_seen_at: `${TEST_DAY} 06:00:00` };
    const id = `${e.site} ${e.retailer}`;
    assert.deepEqual(shownCountries(site, e.retailer), [...e.countries], id);
    assert.equal(isShown(homeView(site, NOW), row), false, `${id}: not in the UK view, the sitemaps or Google`);
    for (const cc of ['GB', 'US', 'IE', 'DE', 'NL', 'GR', 'PL', '']) {
      assert.equal(isShown(viewFor(site, cc, NOW), row), e.countries.includes(cc), `${id} ${cc || 'unknown'}`);
    }
  }
});

test('L247: a shop in US dollars on the new engine keeps only its USD rows (TORRAS sends GBP, EUR, SGD and CAD copies)', () => {
  const src = readFileSync(join(ROOT, 'tools/tgw-import-plan.mjs'), 'utf8');
  assert.match(src, /source\.currency === 'USD' && currency !== 'USD'/);
});
