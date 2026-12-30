// Wave L1 (chat 3, 29 Dec 2026, lessons L393): the delivery lines, the pairs file, the list of what stays out, and the rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { WAVE_L } from '../../sites/_shared/wave-l.js';
import { LEGACY_NAME } from '../../sites/_shared/wave-a.js';

const NEW_ENGINE = ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'];
const config = {};
for (const s of ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw']) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;
const pairs = ['wave-l1-1230', 'wave-l2-1231', 'wave-l3-1231'].flatMap(f => readFileSync(`tools/massive/${f}.txt`, 'utf8').split(/\r?\n/)).map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
const rules = {};
for (const k of new Set(pairs.map(p => p.split(':')[0]))) rules[k] = await import(`../../tools/import-rules/${k}.mjs`);

test('L393: every pair has rules that list its site; a shop outside the UK has its delivery line there, a UK shop has none', () => {
  for (const p of pairs) {
    const [k, site] = p.split(':');
    const R = rules[k].RULES;
    assert.ok(R.sites.includes(site), p);
    assert.match(R.retailer, LEGACY_NAME, p);
    const line = WAVE_L.find(l => l.site === site && l.retailer === R.retailer);
    if (R.currency === 'GBP') assert.ok(!line, `${p}: the default is GB`);
    else {
      assert.deepEqual(line && line.countries, R.currency === 'USD' ? ['US'] : R.retailer === 'Levis NL' ? ['NL', 'BE'] : [(/ (AT|NL|BE)$/.exec(R.retailer) || [0, 'DE'])[1]], p);
      assert.equal(line.language, R.currency === 'USD' ? undefined : / (NL|BE)$/.test(R.retailer) ? 'nl' : 'de', p);
    }
  }
});

test('L393: every line is live in deliversTo, a new-engine shop is approved in sources.json, no site passes its view groups', () => {
  for (const l of WAVE_L) {
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries], `${l.site} ${l.retailer}`);
    if (NEW_ENGINE.includes(l.site)) assert.ok(sources(l.site).some(s => s.retailer === l.retailer && s.approved), `${l.site} ${l.retailer}`);
    else assert.ok(pairs.some(p => p.endsWith(`:${l.site}`) && rules[p.split(':')[0]].RULES.retailer === l.retailer), `${l.site} ${l.retailer}`);
  }
  for (const s of Object.keys(config)) assert.ok(countryGroups(config[s]).list.length <= viewGroupLimit(s), `${s}: view groups`);
  assert.ok(sources('tgw').some(s => s.retailer === 'EcoFlow UK' && s.approved && s.currency === 'GBP'));
});

test('L393: whatever stays out has its reason', () => {
  assert.ok(existsSync('tools/massive/wave-l1-1230.json'));
  const d = JSON.parse(readFileSync('tools/massive/wave-l1-1230.json', 'utf8'));
  for (const x of d.out) assert.ok(x.retailer && x.id && x.why.length > 5, x.retailer);
  for (const x of d.waiting) assert.ok(x.retailer && x.waits.length > 10, x.retailer);
});

test('L393: HANRO: the article number says men or women, stock_status decides, not in_stock', () => {
  const c = (name, info) => rules['wl-hanro-de'].classify({ name, info });
  assert.equal(c('Cotton Superior Briefs | white 073085-070101', { type: 'Slip', stock: 'in stock' }).site, 'mgw');
  assert.equal(c('Moments Soft Cup Bra | summer sand 071465-072811', { type: 'Soft BH', stock: 'in stock' }).site, 'wgw');
  assert.equal(c('Satin Deluxe Bodydress 85cm | golden cumin 073692-072803', { type: 'Unterkleid', stock: 'in stock' }).site, 'wgw', 'a dress with a men\'s number');
  assert.equal(c('Moments Soft Cup Bra | summer sand 071465-072811', { stock: 'out of stock' }).reject, 'sold out (stock_status)');
  const p = c('Cotton Silk S/SLV Nightdress 90cm | white 074814-070101', { stock: 'in stock' });
  assert.deepEqual([p.site, p.subcategory, p.name], ['wgw', 'Nightwear', 'Cotton Silk Short-Sleeved Nightdress 90cm, white']);
});

test('L393: Easylife: one card per page (parent_product_id is a folder), never health or adult items', () => {
  const R = rules['wl-easylife-uk'];
  const row = { merchant_deep_link: 'https://www.easylife.co.uk/product/desk-lamp/1?channable=x', parent_product_id: '0' };
  assert.equal(R.productKey(k => row[k]), 'https://www.easylife.co.uk/product/desk-lamp/1');
  for (const [name, feedCategory] of [['CBD Gummies x5', ''], ['Rose Petal Clitoral Vibrator', '0'], ['Vital Leg', 'Health & Wellbeing > Mobility'], ['Everyday Prostate (60 Capsules)', 'Wellness'], ['Rollator - Standard', '']]) {
    assert.ok(R.classify({ name, feedCategory }).reject, name);
  }
  assert.equal(R.classify({ name: 'Jacquard sofa covers Brown-2 Seater', feedCategory: 'Household & Home > Soft Furnishings' }).subcategory, 'Sofa Cover');
});

test('L393: scheppach: machines by folder, no B-Ware, no accessories; Emma: no refurbished; Oxygen: menswear brands only', () => {
  const s = (name, feedCategory) => rules['wl-scheppach-de'].classify({ name, feedCategory: `Shopportal > Produkte > ${feedCategory}` });
  assert.deepEqual([s('Bandsäge HBS261', 'Heimwerker > Sägen > Bandsägen').site, s('Benzin-Rasenmäher MP132', 'Garten & Hof > Rasenmäher > Benzin-Rasenmäher').site], ['cgw', 'ggw']);
  assert.ok(s('Kompressor HC30', 'B-Ware').reject && s('Staubbeutel', 'Zubehörartikel > Reinigungstechnik').reject);
  assert.ok(rules['wl-emma-uk'].classify({ name: 'Emma Refurbished Original Mattress Double 135x190' }).reject);
  const o = (name, brand, feedCategory) => rules['wl-oxygen-uk'].classify({ name, feedCategory, info: { brand } });
  assert.equal(o('Steel Polo Shirt', 'Belstaff', 'Polo Shirt').subcategory, 'Polo Shirts');
  assert.ok(o('Stripe Jersey Short', 'Kenzo Kids', 'Shorts').reject && o('Tweed Blazer', 'BCBG', 'Jackets - Casual').reject);
});

test('L393: Stylevana DE has no limit per group (the owner, 29 Dec 2026); reifen DE keeps the 50,000 of 15 Dec', () => {
  assert.ok(rules['wl-stylevana-de'].RULES.maxPerSubcategory >= 30000);
  assert.equal(sources('agw').find(s => s.retailer === 'reifen DE').maxProducts, 50000);
});

test('L395: Kastner Oehler: the deepest folder decides, the size leaves the name, no vouchers', () => {
  const k = (name, feedCategory) => rules['wl-kastner-at'].classify({ name, feedCategory });
  assert.deepEqual(k('BOSS Parka OSIASS1 schwarz | 48', 'Shop > Alle Artikel > Mode für Damen & Herren,Herren > Bekleidung > Jacken > Parkas'), { site: 'mgw', siteCategory: 'Clothing', subcategory: 'Jackets', name: 'BOSS Parka OSIASS1 schwarz' });
  assert.equal(k('OPUS Shirt | 38', 'Shop > Alle Artikel > Mode für Damen & Herren > Damen,Damen > Bekleidung > Shirts & Tops > T Shirts').subcategory, 'T-Shirts');
  assert.equal(k('ZWILLING Pfanne 28cm', 'Home > Küche > Kochgeschirr > Pfannen').site, 'hgw');
  assert.ok(k('Geschenkgutschein', 'Damen > Accessoires > Schmuck').reject && k('Etwas', 'Shop > Fashiontrend').reject);
});

test('L395: Musinsa: only what says women or men; Sams Club: one card per product, no food, no teams; wigs without offers', () => {
  const m = (name, feedCategory) => rules['wl-musinsa-us'].classify({ name, feedCategory });
  const A = 'Apparel & Accessories > ';
  assert.equal(m('ANALOG MOOD - Osolight Men\'s Strap Summer Sandals (Black)', A + 'Shoes').site, 'mgw');
  assert.equal(m('PLAC WOMEN - Twin Clover Ring', A + 'Jewelry > Rings').subcategory, 'Rings');
  assert.ok(m('STAFFONLY - PICK FLOWER T-SHIRT (WHITE)', A + 'Clothing > Shirts & Tops').reject);
  const s = rules['wl-samsclub-us'];
  const key = n => s.productKey(c => (c === 'product_name' ? n : ''));
  assert.equal(key('SKECHERS MENS WATER SANDAL - NAVY 8:- Navy, 8'), key('SKECHERS MENS WATER SANDAL - NAVY 9:- Navy, 9'));
  assert.ok(s.classify({ name: 'Cantina Zaccagnini 750 ml', feedCategory: 'Food, Beverages & Tobacco > Beverages > Alcoholic Beverages > Wine' }).reject);
  assert.ok(s.classify({ name: 'NCAA Outdoor Blanket', feedCategory: 'Home > Bedding > Blankets' }).reject);
  const w = rules['wl-nadula-us'];
  assert.equal(w.classify({ name: '50% OFF | Nadula Flash Sale Yaki Straight Bob Wig 7x5' }).name, 'Nadula Yaki Straight Bob Wig 7x5');
  assert.ok(w.classify({ name: 'Nadula Mystery Box Wig' }).reject);
});

test('L395: a tyre shop (onlySlug) puts every tyre in parts and maintenance', async () => {
  const { classify } = await import('../../sites/bgw/category-rules.js');
  const src = sources('bgw').find(x => x.retailer === 'MotorradreifenDirekt DE');
  assert.deepEqual(classify('Pirelli Diablo Scooter ( 140/70-13 TL 61P Hinterrad, M/C )', 'Motorradreifen', '', src), { ok: true, slug: 'parts-maintenance' });
});

test('L396: fashion by the last word that says what it is; the folder only when the name says nothing; colours are not words', async () => {
  const { fashionPlace } = await import('../../tools/import-rules/lib/eu-fashion.mjs');
  const at = (name, folder = '', gender = 'female') => { const p = fashionPlace({ name, folder, gender }); return p.reject || `${p.site} ${p.siteCategory} ${p.subcategory}`; };
  assert.equal(at("Superlow Loose jeans met riem"), 'wgw Clothing Jeans');
  assert.equal(at('Jack&Jones Herren Mütze Casper', 'Bekleidung & Accessoires|Bekleidungsaccessoires|Handschuhe & Fausthandschuhe', 'male'), 'mgw Bags & Accessories Hats');
  assert.equal(at('Tamaris Pumps 22441', 'Bekleidung & Accessoires|Schuhe > Schuhe'), 'wgw Shoes Heels');
  assert.equal(at('Harley Small Barrel Bag', 'Clothing Accessories|Handbags, Wallets & Cases > Clothing & Accessories'), 'wgw Bags & Accessories Bags');
  assert.equal(at('Collonil Schuhspanner', 'Accessoires|Zubehör', 'unisex'), 'gift card, insole, shoe care or perfume');
});

test('L396: Levis: a row without a name stays out, one card per style and colour, sizes leave the name', async () => {
  const S = await import('../../tools/import-rules/wl-levis-nl.mjs');
  const c = n => S.classify({ name: n, feedCategory: 'Clothing|Trousers & Jeans > Clothing & Accessories', info: { gender: 'male', folder: '' } });
  assert.equal(c("Levi's - unisex - M").reject, 'no product name in the feed');
  assert.equal(c("Levi's Boxerslip - Set van 2 - Men's - XL - Kaki / Khaki").name, "Levi's Boxerslip - Set van 2 - Kaki");
  assert.equal(S.productKey(() => '008DN000002832'), '008DN0000');
  assert.match(S.field('merchant_deep_link', k => ({ aw_deep_link: 'https://glp8.net/c/?si=19949&li=1&wi=2&pid=x&dl=link%3Fid%3D1', merchant_product_id: '008DN000002832' })[k] || ''), /^https:\/\/www\.levi\.com\/NL\/nl_NL\/#product-008DN0000$/);
});

test('L396: BricoInn: a European plug stays out, one card per model, lamp cables are never tools, screws are never storage', async () => {
  const S = await import('../../tools/import-rules/wl-bricoinn.mjs');
  assert.equal(S.displayName('Mascot Crossover 00782 Short Sleeve T-shirt Grey XL Men'), 'Mascot Crossover 00782 Short Sleeve T-shirt');
  assert.equal(S.displayName('Cofra Electric Safety Shoes Black EU 43'), 'Cofra Electric Safety Shoes');
  assert.equal(S.productKey(() => 'https://www.tradeinn.com/bricoinn/en/cofra-electric-safety-shoes/138319765/p?id=1'), 'cofra-electric-safety-shoes');
  const c = (name, feedCategory) => { const p = S.classify({ name, feedCategory }); return p.reject ? 'out' : `${p.site} ${p.siteCategory}`; };
  assert.equal(c('Dewalt Dcd805nt Hammer Drill Yellow One Size / EU Plug 220V', 'Hardware|Tools|Drills > Drills'), 'out');
  assert.equal(c('Cofra Electric Safety Shoes Black EU 43', 'Apparel & Accessories|Shoes > Shoes'), 'cgw Safety Boots');
  assert.equal(c('Cofan M6 Split Ring Hanger 63 Mm 25 Units Silver', 'Hardware|Hardware Accessories|Hardware Fasteners > Hardware Fasteners'), 'cgw Hand Tools');
  assert.notEqual(c('Creative Cables Snake Twisted 5m Lamp Cable Black', 'Hardware|Tools|Flashlights & Headlamps > Flashlights & Headlamps').slice(0, 3), 'cgw');
  assert.equal(c('Orijen Regional Red Adult Dog Food 11.4kg', 'Animals & Pet Supplies|Pet Supplies > Pet Supplies'), 'out');
});
