// Wave M (chat 3, 1 Jan 2027, lessons L407): the shops whose Awin feed exists only in the Google format: their lines, lists and places.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { WAVE_M } from '../../sites/_shared/wave-m.js';
import { LEGACY_NAME } from '../../sites/_shared/wave-a.js';
import { SHOPS } from '../../tools/import-rules/lib/wave-m-shops.mjs';
import { googleShop, makerName, sharedName } from '../../tools/import-rules/lib/google-shop.mjs';
import { googleTitle, commonName, placeOf, planImport } from '../../tools/tgw-import-plan.mjs';
import * as VGW from '../../sites/vgw/category-rules.js';

const NEW_ENGINE = ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'];
const config = {};
for (const s of ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw']) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;
const lines = f => readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
const pairs = lines('tools/massive/wave-m-0103.txt').filter(p => p.startsWith('wm-'));
const ids = lines('tools/massive/wave-m-sites-0103.txt');

test('L407: every pair has its rule and site; a shop outside the UK has its delivery line there, a UK shop has none', async () => {
  assert.ok(pairs.length > 100);
  for (const p of pairs) {
    const [k, site] = p.split(':');
    const R = (await import(`../../tools/import-rules/${k}.mjs`)).RULES;
    assert.equal(R.key, k); assert.equal(R.retailer, SHOPS[k].retailer, k);
    assert.ok(R.sites.includes(site), p);
    assert.match(R.retailer, LEGACY_NAME, p);
    const line = WAVE_M.find(l => l.site === site && l.retailer === R.retailer);
    if (R.currency === 'GBP') assert.ok(!line, `${p}: the default is GB`);
    else assert.deepEqual(line && line.countries, [R.currency === 'USD' ? 'US' : 'DE'], p);
  }
  for (const k of Object.keys(SHOPS)) assert.ok(pairs.some(p => p.startsWith(`${k}:`)), `${k} is in the pairs file`);
});

test('L407: every line is live in deliversTo; the newer sites list the same shops; no site passes its view groups', () => {
  for (const l of WAVE_M) {
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries], `${l.site} ${l.retailer}`);
    if (NEW_ENGINE.includes(l.site)) assert.ok(sources(l.site).some(s => s.retailer === l.retailer && s.approved && s.format === 'google'), `${l.site} ${l.retailer}`);
  }
  for (const x of ids) { const [site, id] = x.split(':'); assert.ok(sources(site).some(s => s.advertiserId === Number(id) && s.format === 'google' && s.approved), x); }
  for (const s of NEW_ENGINE) for (const x of sources(s).filter(x => /^Wave M /.test(x._comment || ''))) {
    assert.ok(ids.includes(`${s}:${x.advertiserId}`), `${s} ${x.retailer}`);
    for (const [re, slug, sub] of [...(x.places || []), ...(x.folderPlaces || [])]) { new RegExp(re, 'i'); assert.ok(sub, x.retailer); }
    if (x.currency !== 'GBP') assert.ok(WAVE_M.some(l => l.site === s && l.retailer === x.retailer), `${s} ${x.retailer}: no line`);
  }
  for (const s of Object.keys(config)) assert.ok(countryGroups(config[s]).list.length <= viewGroupLimit(s), `${s}: view groups`);
});

test('L407: the places of the newer sites are real categories of the site', async () => {
  for (const s of NEW_ENGINE) {
    const { CATEGORY_SLUGS } = await import(`../../sites/${s}/category-rules.js`);
    const ok = new Set(CATEGORY_SLUGS);
    for (const x of sources(s).filter(x => /^Wave M /.test(x._comment || ''))) for (const [, slug] of [...(x.places || []), ...(x.folderPlaces || [])]) assert.ok(!slug || ok.has(slug), `${s} ${x.retailer} ${slug}`);
  }
});

test('L407: whatever stays out has its reason', () => {
  const d = JSON.parse(readFileSync('tools/massive/wave-m-0103.json', 'utf8'));
  for (const x of d.out) assert.ok(x.retailer && x.id > 1 && x.why.length > 5, x.retailer);
  for (const x of d.waiting) assert.ok(x.retailer && x.waits.length > 10, x.retailer);
});

test('L407: one shared engine: a garment by what it is, never by its lapel or belt; adult, health and licensed names stay out', () => {
  const c = (k, name, feedCategory = '', brand = '') => googleShop({ key: k, ...SHOPS[k] }).classify({ name, feedCategory, brand });
  assert.equal(c('wm-zapaka-us', 'Black Shawl Lapel 2 Piece Men\'s Prom Suit with Belt').subcategory, 'Suits');
  assert.equal(c('wm-slipintosoft-us', 'Chunky Cable Knit Cashmere Beanie Ribbed').subcategory, 'Hats');
  assert.equal(c('wm-goplus-us', 'Goplus 6ft Pre-Lit Artificial Christmas Tree').subcategory, 'Christmas');
  assert.ok(c('wm-goplus-us', 'Goplus Heavy Duty Folding Treadmill').reject);
  assert.equal(c('wm-casamoro-de', 'Casa Moro Serviertablett aus Aluminium in Gold, quadratisch').subcategory, 'Tableware');
  assert.equal(c('wm-lightingdesign-us', 'Kenbridge 52" Ceiling Fan Noble Bronze').subcategory, 'Fan');
  const e = c('wm-electronicexpress-us', '24 Cu. Ft. Stainless French Door Refrigerator', 'Refrigerators', 'LG');
  assert.deepEqual([e.site, e.subcategory, e.name], ['hgw', 'Refrigerator', 'LG 24 Cu. Ft. Stainless French Door Refrigerator']);
  assert.ok(c('wm-electronicexpress-us', '75 inch Smart TV', 'Televisions (TV)', 'LG').reject, 'on Technology Gear World');
  for (const [n, b, f] of [['Psyllium Husk Capsules', 'BritishVita | Premium UK Vitamins', ''], ['Phone Case', 'Mira Sales', ''], ['Herbal Cough Syrup', 'X', 'Health & Beauty > Healthcare'], ['Poster of something', 'X', '']]) assert.ok(c('wm-instock-uk', n, f, b).reject, n);
  assert.equal(c('wm-instock-uk', 'Carmel Cream-Blue Abstract Rug', 'Home & Garden > Decor > Rugs', 'The Rugs').subcategory, 'Rug');
});

test('L407: InStock UK keeps the number its cards already have on the sites: the first option of the page', () => {
  const S = googleShop({ key: 'wm-instock-uk', ...SHOPS['wm-instock-uk'] });
  const k = q => S.productKey(() => `https://instock.net/products/blue-rug?variant=${q}`);
  assert.equal(k('48129831141641'), '48129831141641');
  assert.equal(k('48129831141642'), '48129831141641', 'the second option is the same card');
});

test('L407: names: the maker in front, offers and emojis out, the words all options share', () => {
  assert.deepEqual(['JBL HARMAN/KARDON', 'BOSE CORPORATION', 'LG', 'GE', 'YETI', 'ZZZZZZ'].map(makerName), ['JBL', 'Bose', 'LG', 'GE', 'YETI', '']);
  assert.equal(googleTitle('🎉【New Year Sale】Redodo 12V 100Ah Battery - 1 Pack'), 'Redodo 12V 100Ah Battery - 1 Pack');
  assert.equal(googleTitle('TITAN', { namePrefix: 'XGIMI', nameSuffix: ['projector|stand', 'Projector'] }), 'XGIMI TITAN Projector');
  assert.equal(googleTitle('HORIZON 30 Pro - HORIZON 30 Pro'), 'HORIZON 30 Pro');
  assert.equal(commonName('Gill Jacket - Navy', 'Gill Jacket - Black'), 'Gill Jacket');
  assert.equal(sharedName(['Oval Rug - Red / 80x150', 'Oval Rug - Blue / 80x150']), 'Oval Rug');
  const src = { retailer: 'X', places: [['glove', '', 'not here'], ['bag', 'travel-bags-backpacks', 'Travel Bags']], placesOnly: true };
  assert.ok(!placeOf(src, 'Ski glove').ok && !placeOf(src, 'Lamp').ok && !placeOf(src, 'Bag with refurbished strap').ok);
  assert.deepEqual(placeOf(src, 'Sling Bag'), { ok: true, slug: 'travel-bags-backpacks', sub: 'Travel Bags' });
});

test('L407: a folderless Shopify feed on a newer site: one card per page, cheapest option in stock, an Awin link, dollars on Travel', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wave-m-'));
  try {
    const row = (id, t, v, price, a = 'in_stock') => `54911,Waterfly,${id},"${t}",d,https://waterflyshop.com/products/a?variant=${v},https://x.test/a.jpg,,,,${''},,,,,${id},Waterfly,,${a},,,${price} USD`;
    const head = 'advertiser_id,advertiser_name,id,title,description,link,image_link,additional_image_link,mobile_link,virtual_model_link,aw_deep_link,aw_mobile_link,google_product_category,product_type,gtin,mpn,brand,identifier_exists,availability,availability_date,expiration_date,price';
    writeFileSync(join(dir, '54911-retail-en_US.csv.gz'), gzipSync([head, row(1, 'Waterfly Elite Sling Bag - Black', 11, '29.99'), row(2, 'Waterfly Elite Sling Bag - Blue', 12, '24.99'), row(3, 'Waterfly Elite Sling Bag - Red', 13, '9.99', 'out_of_stock')].join('\n') + '\n'));
    const r = await planImport({ archive: dir, sourcesFile: 'sites/vgw/sources.json', outDir: join(dir, 'out'), rules: VGW, label: 'VGW', only: [54911], writeSql: false });
    const P = [...r.products.values()];
    assert.equal(P.length, 1);
    assert.deepEqual([P[0].product_name, P[0].price, P[0].currency, P[0].category_slug], ['Waterfly Elite Sling Bag', 24.99, 'USD', 'travel-bags-backpacks']);
    assert.match(P[0].affiliate_url, /awinmid=54911&awinaffid=3057233/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
