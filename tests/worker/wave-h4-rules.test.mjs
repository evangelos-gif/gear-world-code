// Wave H part 4 (Sat 5 Dec 2026, chat 3, lessons L272): the Adtraction UK shops of the morning's feeds and two new Awin UK shops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = k => import(`../../tools/import-rules/${k}.mjs`);

test('L272 wave H4: the list = the rules, Adtraction only on legacy sites, UK shops only', async () => {
  const lines = readFileSync(new URL('../../tools/massive/wave-h4-1205.txt', import.meta.url), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  assert.equal(lines.length, 14);
  for (const l of lines) {
    const [key, site] = l.split(':');
    const m = await load(key);
    assert.ok(m.RULES.sites.includes(site), `${key} lists ${site}`);
    assert.equal(m.RULES.currency, 'GBP', key);
    for (const s of m.RULES.sites) assert.ok(['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw'].includes(s), `${key}: Adtraction and wave H4 only on the 6 legacy sites (L259)`);
    assert.doesNotMatch(m.RULES.retailer, /['%&|^<>]/, `${key}: shop name safe for wrangler (L63)`);
  }
});

test('L272 wave H4: Bensons one card per page, divan sets are beds; Bradfords sizes joined, render is not a jacket', async () => {
  const b = await load('ha-bensons-uk');
  const get = c => (c === 'merchant_deep_link' ? 'https://www.bensonsforbeds.co.uk/products/simply-natural-divan-bed-set/B906900580/' : '');
  assert.equal(b.productKey(get), 'https://www.bensonsforbeds.co.uk/products/simply-natural-divan-bed-set');
  assert.equal(b.classify({ name: 'Staples & Co Iconic II Mattress and Whitmore Sprung Edge Divan Bed Set' }).subcategory, 'Bed Frame');
  const br = await load('ca-bradfords-uk');
  assert.equal(br.displayName('Amblers FS128 Hardwearing Pull On Safety Dealer Boots - Brown - Size 7'), 'Amblers FS128 Hardwearing Pull On Safety Dealer Boots - Brown');
  assert.equal(br.classify({ name: 'Parex Parinter Revovation Base Coat Render 25kg - Grey', feedCategory: 'Bagged Render' }).siteCategory, 'Site Equipment');
  assert.equal(br.classify({ name: 'Dickies Diamond Quilted Nylon Jacket - Black - XXL', feedCategory: 'Jackets' }).subcategory, 'Jackets & Coats');
  assert.match(br.classify({ name: 'Kartell Radiator 600 x 1100mm - Type 11 SC', feedCategory: 'Single Panel Radiators' }).reject, /heating/);
  assert.equal(br.classify({ name: 'Polypipe PolySewer Single Socket Sewer Pipe - 150mm x 3mtr', feedCategory: 'Plastic Pipe' }).site, 'cgw');
  const mg = await load('ca-mgmtimber-uk');
  assert.equal(mg.classify({ name: 'Millboard Enhanced Grain Composite Decking Board - Brushed Basalt', feedCategory: 'Root Catalog - Default Category - Shop by Brand - Millboard' }).subcategory, 'Decking & landscaping');
  assert.equal(mg.classify({ name: 'Armorgard Gorilla Gas Cage (GGC17)', feedCategory: 'Root Catalog - Default Category - Shop by Brand - Armorgard' }).subcategory, 'Storage & Site Containers');
});

test('L272 wave H4: ALDO men to MGW, women to WGW, shoe care out; eve refurbished out; Kitchen Knives stock not given', async () => {
  const a = await load('ma-aldo-uk');
  assert.equal(a.classify({ name: "ALDO Men's Black Loafer Dropwave | Men's Shoes" }).site, 'mgw');
  assert.equal(a.classify({ name: "ALDO Women's Black Sunglasses Calaberyn | Fashion Accessory" }).subcategory, 'Sunglasses');
  assert.equal(a.classify({ name: "ALDO Women's Black Lace-Up Boots Brenna | Women's Shoes" }).site, 'wgw');
  assert.match(a.classify({ name: 'ALDO Shoe Care Gel Cleaner | Fashion Accessory' }).reject, /shoe care/);
  const e = await load('ha-evesleep-uk');
  assert.match(e.classify({ name: 'the original mattress - double', feedCategory: 'mattresses - refurbished - foam - double' }).reject, /refurbished/);
  const k = await load('ha-kitchenknives-uk');
  assert.equal(k.field('in_stock', () => '0'), '');
  assert.equal(k.classify({ name: 'MAC Japanese Series Yanagiba Left Handed 20cm (FKW-7L)', feedCategory: 'MAC Japanese Series' }).subcategory, 'Kitchen Knives');
});

test('L272 wave H4: mytyres.co.uk on AGW reads the English seasons, not the motorbike tyres', async () => {
  const { tyreBracketProduct } = await import('../../tools/tgw-import-plan.mjs');
  assert.equal(tyreBracketProduct('Cooper Cobra Radial G/T ( 295/50 R15 105S RWL )', 'Cooper', 'Summer tires').ok, true);
  assert.equal(tyreBracketProduct('Michelin Pilot Road 6 ( 120/70 ZR17 58W )', 'Michelin', 'Moto tires').ok, false);
  const src = JSON.parse(readFileSync(new URL('../../sites/agw/sources.json', import.meta.url), 'utf8'));
  const list = Array.isArray(src) ? src : src.sources;
  const m = list.find(s => s.advertiserId === 4118);
  assert.equal(m.retailer, 'mytyres.co.uk');
  assert.equal(m.tyreBracket, true);
  assert.equal(m.deliversTo, undefined);
});

test('L272 wave H4: HoukemaTools NL: sealant cartridges are not a tool kit, sandpaper sets and tacker nails stay out', async () => {
  const h = await import('../../tools/import-rules/wh-houkematools-nl.mjs');
  assert.equal(h.classify({ name: 'Bison siliconenkit - sanitair Wit - 310ml' }).subcategory, 'Paint & Coatings');
  assert.ok(h.classify({ name: 'Einhell Schuurpapierset - 5-delig - Ø150 mm' }).reject);
  assert.ok(h.classify({ name: 'Spijkers/nagels tbv Tacker 1mm - 50m lang - 5000 Stuks' }).reject);
  assert.equal(h.classify({ name: 'Stanley Klopboormachine FMEH850K- 850Watt' }).siteCategory, 'Power Tools');
});
