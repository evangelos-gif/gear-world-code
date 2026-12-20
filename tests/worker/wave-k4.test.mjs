// Wave K4 (chat 3, 19 Dec 2026, lessons L341): Ultra Premium Direct NL and BE (ZGW, Dutch), tink AT (TGW, German, smart
// home with no folders), Addmotor US (SGW, electric bikes and trikes). The planner's "dupScope" and "defaultFolder", the Dutch
// pet words of the "eu" map, TGW's controllers that are not game controllers, and SGW's adult electric trikes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { findDuplicates, planImport } from '../../tools/tgw-import-plan.mjs';
import { euSection } from '../../tools/import-rules/lib/eu-sections.mjs';
import * as ZGW from '../../sites/zgw/category-rules.js';
import * as TGW from '../../sites/tgw/category-rules.js';
import * as SGW from '../../sites/sgw/category-rules.js';

const sources = site => JSON.parse(readFileSync(`sites/${site}/sources.json`, 'utf8')).sources;
const row = (id, name, price, gtin = null) => ({ awin_advertiser_id: id, product_name: name, price, gtin, item_condition: 'new' });

test('L341: dupScope: a BE copy of an NL shop keeps its products; without a scope the same rows are shown once', () => {
  const rows = [row(21834, 'Graanvrije brokken - Lam', 34.9), row(21835, 'Graanvrije brokken - Lam', 34.9)];
  assert.deepEqual(findDuplicates(rows).keep, [true, false], 'no scope: the second shop is "shown from" the first');
  assert.deepEqual(findDuplicates(rows, ['', 'BE']).keep, [true, true], 'BE scope: both stay');
  assert.deepEqual(findDuplicates(rows, ['BE', 'BE']).keep, [true, false], 'same scope: shown once');
  const upd = sources('zgw').filter(s => /^Ultra Premium Direct/.test(s.retailer));
  assert.deepEqual(upd.map(s => [s.retailer, s.network, s.language, s.dupScope || '']),
    [['Ultra Premium Direct NL', 'daisycon', 'nl', ''], ['Ultra Premium Direct BE', 'daisycon', 'nl', 'BE']]);
});

test('L341: the Dutch pet words of Ultra Premium Direct find a ZGW category', () => {
  const src = { sections: 'eu', language: 'nl', petShop: true };
  const z = (name, folder = 'Dieren en dierbenodigdheden|Dierbenodigdheden') => euSection(ZGW.classify, name, folder, '', src);
  assert.equal(z('Klontvormende minerale kattenbakvulling - 100% van natuurlijke klei - 5L').slug, 'cats');
  assert.equal(z('Hondenshampoo - Alle soorten vachten').slug, 'grooming');
  assert.equal(z('Ultrazachte deken voor honden en katten').slug, 'beds-crates');
  assert.equal(z('Koekjes voor honden met een gevoelige spijsvertering - Lam', 'Hond').slug, 'food');
  assert.equal(z('Oorreinigingslotion voor honden en katten - 125 mL').slug, 'grooming');
  assert.equal(z('Zalmolie').slug, 'food');
});

test('L341: tink AT: no folders, so "defaultFolder" Smart Home; a name the rules know keeps its category', async () => {
  const tink = sources('tgw').find(s => s.retailer === 'tink AT');
  assert.equal(tink.defaultFolder, 'Smart Home');
  assert.equal(tink.sections, 'eu');
  assert.equal(tink.language, 'de');
  const dir = mkdtempSync(join(tmpdir(), 'k4-tink-'));
  const a = join(dir, 'GW_AWIN_BULK_ARCHIVE');
  mkdirSync(a);
  const head = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,category_name,search_price,currency,brand_name,in_stock,ean\n';
  const link = p => `https://www.awin1.com/pclick.php?p=${p}&a=1&m=19655`;
  writeFileSync(join(a, 'AWIN_19655_42123.csv.gz'), gzipSync(head
    + `${link(1)},Homematic IP Bewegungssensor mit Dämmerungssensor - außen - anthrazit,1,T-1,https://img.example/1.jpg,,,79.95,EUR,Homematic,1,\n`
    + `${link(2)},Samsung Galaxy Tab S10 FE - 128 GB - Grau,2,T-2,https://img.example/2.jpg,,,578.95,EUR,Samsung,1,\n`
    + `${link(3)},Husqvarna Automower 405X Mähroboter - Schwarz,3,T-3,https://img.example/3.jpg,,,2148.95,EUR,Husqvarna,1,\n`
    + `${link(4)},Homematic IP Starter-Set Fußbodenheizung motorisch für 6 Räume - mit Access Point 2 und 8-fach Controller,4,T-4,https://img.example/4.jpg,,,549.95,EUR,Homematic,1,\n`
    + `${link(5)},RingConn Smart Ring (3. Gen.) - Brushed Silver - Größe 7,5,T-5,https://img.example/5.jpg,,,365.95,EUR,RingConn,1,\n`
    + `${link(6)},RingConn Smart Ring (3. Gen.) - Brushed Silver - Größe 8,6,T-6,https://img.example/6.jpg,,,365.95,EUR,RingConn,1,\n`));
  const sourcesFile = join(dir, 'sources.json');
  writeFileSync(sourcesFile, JSON.stringify({ sources: [{ ...tink, feedIds: [42123] }] }));
  const { stats } = await planImport({ archive: a, sourcesFile, outDir: join(dir, 'out'), only: ['19655'], now: new Date('2026-12-19T20:00:00Z') });
  assert.equal(stats.rows, 6);
  assert.equal(stats.perCategory['smart-home-wifi'], 2, 'the sensor and the heating set (its "8-fach Controller" is not a game controller)');
  assert.equal(stats.perCategory['laptops-computing'], 1, 'the tablet');
  assert.equal(stats.perCategory['phones-smartwatches'], 1, 'one ring card, not one per size (nameDrop)');
  assert.ok(!stats.perCategory.gaming, 'nothing under gaming');
  assert.ok(Object.keys(stats.rejected).some(k => /business IT|tink AT/.test(k)), 'the robot mower stays out (denyNames)');
});

test('L341: TGW: a shade, valve or multi-channel controller is not gaming; a game controller still is', () => {
  assert.notEqual(TGW.classify('Aqara Roller Shade Controller T1S - Weiß', 'Smart Home', '', {}).slug, 'gaming');
  assert.notEqual(TGW.classify('Aqara Valve Controller T1 - Weiß', 'Smart Home', '', {}).slug, 'gaming');
  assert.notEqual(TGW.classify('Sensibo Sky Smart AC Controller - Weiß', 'Smart Home', '', {}).slug, 'gaming', 'L342: live 20/12, 2 cards');
  assert.equal(TGW.classify('Xbox Wireless Controller - Carbon Black', '', '', {}).slug, 'gaming');
  assert.equal(TGW.classify('PS5 DualSense Controller', '', '', {}).slug, 'gaming');
});

test('L341: SGW: an adult electric trike is cycling, a kids trike is still Kids\' Gear World', () => {
  const src = { sportShop: true, defaultSlug: 'cycling' };
  assert.equal(SGW.classify('SOLETRI M-366X Full-Suspension Electric Trike Pearl White', '', '', src).slug, 'cycling');
  assert.equal(SGW.classify('Addmotor Citytri E-310 750W 20Ah Folding Electric Trike for Adults', '', '', src).slug, 'cycling');
  assert.equal(SGW.classify('Kids Electric Trike 6V', '', '', src).ok, false);
  assert.equal(SGW.classify('Radio Flyer Tricycle', '', '', src).ok, false);
  const add = sources('sgw').find(s => s.retailer === 'Addmotor US');
  assert.deepEqual([add.currency, add.feedIds, add.sportShop, add.defaultSlug], ['USD', [119833], true, 'cycling']);
});

test('L342: every D1 tool tries again on "Upstream service unavailable [code: 7009]" (SGW finish file, 19 and 20 Dec 2026)', () => {
  for (const t of ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'].map(s => `tools/${s}-cloudflare.ps1`).concat(['tools/legacy-import.ps1', 'tools/legacy-cleanup.ps1', 'tools/legacy-refresh.ps1'])) {
    const busy = readFileSync(t, 'utf8').split(/\r?\n/).find(l => /^\s*\$busy = \$text -match /.test(l));
    assert.ok(busy, `${t}: busy line`);
    const re = new RegExp(busy.match(/-match '([^']+)'/)[1].replace('(?i)', ''), 'i');
    assert.ok(re.test('X [ERROR] A request to the Cloudflare API (/accounts/x/d1/database/y/import) failed. Upstream service unavailable [code: 7009]'), `${t}: 7009 is busy`);
    assert.ok(!re.test('no such column: foo'), `${t}: a real SQL error is not`);
  }
});
