// Wave H (chat 3, 4 Dec 2026, lessons L272): the shops on the newer sites and the one line outside the UK (WAVE_H,
// sites/_shared/wave-h.js) stay honest, as for wave G (tests/worker/wave-g-list.test.mjs), and the planner options of
// Ghost Bikes and Fytique do what their comments say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { FEED_LANGUAGES } from '../../src/lib/delivery.js';
import { WAVE_H } from '../../sites/_shared/wave-h.js';
import { withoutWaveA } from './without-wave-a.mjs';
import { stripCodePrefix, dropSizeWord, pageKey } from '../../tools/tgw-import-plan.mjs';
import { planBgwImport } from '../../tools/bgw-import-plan.mjs';
import * as oldNl from '../../tools/cleanup-rules/spartoo-nl-old.mjs';

const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;

test('L272: the wave H shops on the newer sites: one approved source each, UK shops without a line', () => {
  const want = { bgw: ['Ghost Bikes', 'iScooter UK'], sgw: ['Fytique', 'Gael Force Marine', 'AsVIVA DE'], tgw: ['Tech Trade'] };
  for (const [s, names] of Object.entries(want)) {
    for (const n of names) {
      const src = sources(s).filter(x => x.retailer === n && x.approved);
      assert.equal(src.length, 1, `${s} ${n}`);
      if (src[0].currency === 'GBP') assert.ok(!WAVE_H.some(e => e.retailer === n), `${n}: a UK shop has no line (default GB)`);
    }
  }
  const gb = sources('bgw').find(x => x.retailer === 'Ghost Bikes');
  assert.ok(gb.motoShop && gb.stripCodePrefix && gb.joinByPage, 'Ghost Bikes: motorbike shop, part numbers off, one card per page');
  assert.ok(!sources('tgw').some(x => x.retailer === 'PAJ GPS UK'), 'PAJ GPS UK: 16 of 18 not tech, left out');
});

test('L165, L199, L272: AsVIVA DE (Germany, German) and HoukemaTools NL (Netherlands, Dutch): in deliversTo, and no site past 10 view groups', async () => {
  assert.equal(WAVE_H.length, 2);
  for (const l of WAVE_H) {
    assert.ok(l.countries.every(cc => FEED_LANGUAGES[l.language].includes(cc)), `${l.retailer}: ${l.language} spoken there`);
    const before = withoutWaveA(l.site, config[l.site]).deliversTo.retailers || {};
    assert.ok(!Object.prototype.hasOwnProperty.call(before, l.retailer), `${l.site} ${l.retailer}: a new name`);
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries]);
    assert.equal((config[l.site].deliversTo.languages || {})[l.retailer], l.language);
    if (l.site === 'cgw') {
      // A legacy site: the shop is a rules file whose name is the line's name (wave H part 4, 5 Dec 2026).
      const m = await import('../../tools/import-rules/wh-houkematools-nl.mjs');
      assert.equal(m.RULES.retailer, l.retailer);
      assert.deepEqual(m.RULES.sites, ['cgw']);
      continue;
    }
    const src = sources(l.site).find(x => x.retailer === l.retailer);
    assert.equal(src.language, l.language);
    assert.equal(src.sections, 'eu');
  }
  for (const s of SITES) assert.ok(countryGroups(config[s]).list.length <= viewGroupLimit(s), `${s}: view groups`);
});

test('L272: part numbers in front of a name go, a brand in front stays; the size word goes; a page is a short stable id', () => {
  assert.equal(stripCodePrefix('GXR001 - GXR001 - Bobster GXR Convertible Sunglasses - Matte Black'), 'Bobster GXR Convertible Sunglasses - Matte Black');
  assert.equal(stripCodePrefix('0022230.319. - Acerbis Vertical No Water Bag - Black/Grey 40L'), 'Acerbis Vertical No Water Bag - Black/Grey 40L');
  assert.equal(stripCodePrefix('Alpinestars - SMX-1 Boots'), 'Alpinestars - SMX-1 Boots');
  assert.equal(dropSizeWord('Icon Upstate Mesh CE Jacket Small - Black/Grey'), 'Icon Upstate Mesh CE Jacket - Black/Grey');
  assert.equal(dropSizeWord('Agrius Storm Solid Motorcycle Helmet XS Carbon Matt Black'), 'Agrius Storm Solid Motorcycle Helmet Carbon Matt Black');
  assert.equal(dropSizeWord('Alpinestars SMX-1 Boots 42'), 'Alpinestars SMX-1 Boots');
  assert.equal(dropSizeWord('Alpinestars S-R10 Solid Standard Spoiler'), 'Alpinestars S-R10 Solid Standard Spoiler');
  assert.equal(pageKey('https://www.ghostbikes.com/products/547544-icon?x=1'), pageKey('https://www.ghostbikes.com/products/547544-icon/'));
  assert.match(pageKey('https://www.ghostbikes.com/products/547544-icon'), /^pg[0-9a-f]+$/);
  assert.equal(pageKey('not a link'), '');
});

test('L272: "joinByPage": the sizes of one page are one card at the cheapest size in stock, named without the size', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gb-plan-'));
  const a = join(dir, 'GW_AWIN_BULK_ARCHIVE');
  mkdirSync(a);
  const head = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_deep_link,merchant_image_url,merchant_category,search_price,currency,in_stock,brand_name\n';
  const link = p => `https://www.awin1.com/pclick.php?p=${p}&a=1&m=2695`;
  const page = 'https://www.ghostbikes.com/products/51135-agrius-storm-solid-helmet';
  const cat = '"Automotive > Clothing, Protective Gear & Merchandise > Helmets & Accessories > Motorcycle & Motorsports Helmets"';
  writeFileSync(join(a, 'AWIN_2695_113125.csv.gz'), gzipSync(head
    + `${link(1)},Agrius Storm Solid Motorcycle Helmet XS Carbon Matt Black,1,51135,${page},https://img.example/1.jpg,${cat},129.99,GBP,1,Agrius\n`
    + `${link(2)},Agrius Storm Solid Motorcycle Helmet M Carbon Matt Black,2,51136,${page},https://img.example/1.jpg,${cat},119.99,GBP,1,Agrius\n`
    + `${link(3)},Agrius Storm Solid Motorcycle Helmet XL Carbon Matt Black,3,51137,${page},https://img.example/1.jpg,${cat},99.99,GBP,0,Agrius\n`));
  const sf = join(dir, 'sources.json');
  writeFileSync(sf, JSON.stringify({ sources: [{ advertiserId: 2695, feedIds: [113125], retailer: 'Ghost Bikes', currency: 'GBP', condition: 'new', approved: true, motoShop: true, allowPaths: ['clothing, protective gear & merchandise'], stripCodePrefix: true, joinByPage: true }] }));
  mkdirSync(join(dir, 'out'));
  const { stats, products } = await planBgwImport({ archive: a, sourcesFile: sf, outDir: join(dir, 'out'), now: new Date('2026-12-04T12:00:00Z') });
  assert.equal(stats.accepted, 1, 'three sizes, one card');
  assert.equal(products[0].price, 119.99, 'the cheapest size in stock (the XL is out of stock)');
  assert.equal(products[0].product_name, 'Agrius Storm Solid Motorcycle Helmet Carbon Matt Black');
});

test('L272: the old Spartoo NL cards are hidden only when the full feed import is there, with SQL the tools can pass', () => {
  for (const sql of [oldNl.summarySql(), oldNl.samplesSql(), oldNl.idsSql(), oldNl.keptSql()]) {
    assert.ok(!/[%<>&|^]/.test(sql), 'no % < > & | ^ on a cmd line');
    assert.match(sql, /BETWEEN 3000 AND 100000000/);
    assert.match(sql, /retailer = 'Spartoo NL' AND updated_at BETWEEN '2000-01-01 00:00:00' AND '2026-12-03 22:59:59'/);
  }
  assert.equal(oldNl.updateSql([1, 2], false).trim(), "UPDATE products SET is_active = 0, updated_at = datetime('now') WHERE id IN (1, 2);");
});
