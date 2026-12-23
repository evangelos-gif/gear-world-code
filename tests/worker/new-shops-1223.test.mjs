// New shops of 22 Dec 2026 (chat 3, 23 Dec 2026, lessons L357): Flava Car Scents (AGW) and SteelSeries UK (PGW), and the
// planner's "pageMatch": one feed with the same products once per country, told apart by the page address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { planImport } from '../../tools/tgw-import-plan.mjs';
import * as AGW from '../../sites/agw/category-rules.js';
import * as PGW from '../../sites/pgw/category-rules.js';

const source = (site, id) => JSON.parse(readFileSync(`sites/${site}/sources.json`, 'utf8')).sources.find(s => s.advertiserId === id);
const HEAD = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,category_name,search_price,currency,brand_name,in_stock,ean,merchant_deep_link\n';
async function plan(src, file, rows, rules, label) {
  const dir = mkdtempSync(join(tmpdir(), 'l357-'));
  const archive = join(dir, 'archive');
  mkdirSync(archive);
  writeFileSync(join(archive, file), gzipSync(HEAD + rows.join('\n') + '\n'));
  const sourcesFile = join(dir, 'sources.json');
  writeFileSync(sourcesFile, JSON.stringify({ sources: [src] }));
  const outDir = join(dir, 'out');
  const { stats } = await planImport({ archive, sourcesFile, outDir, rules, label, now: new Date('2026-12-23T22:00:00Z') });
  const sql = readdirSync(join(outDir, 'sql')).map(f => readFileSync(join(outDir, 'sql', f), 'utf8')).join('\n');
  return { stats, sql };
}

test('L357: SteelSeries UK reads only the rows of steelseries.com/en-gb, whatever row comes first', async () => {
  const src = source('pgw', 7263737);
  assert.equal(src.retailer, 'SteelSeries UK');
  assert.equal(src.currency, 'GBP');
  const link = n => `https://www.anrdoezrs.net/click-1-2?sku=${n}`;
  const r = (id, name, price, cur, page, cat = 'mouse') => `${link(id)},${name},${id},${id},https://img.example/${id}.jpg,${cat},,${price},${cur},SteelSeries,1,,https://steelseries.com/${page}`;
  const { stats, sql } = await plan(src, 'CJ_7263737.csv.gz', [
    r('62513', 'SteelSeries Aerox 3 Gaming-Maus', '69.99', 'EUR', 'de-de/gaming-mice/aerox-3'),
    r('62513', 'SteelSeries Aerox 3 Gaming Mouse', '59.99', 'GBP', 'en-gb/gaming-mice/aerox-3'),
    r('62513', 'SteelSeries Aerox 3 Gaming Mouse', '64.99', 'USD', 'gaming-mice/aerox-3'),
    r('70001', 'No-Slip Thumb Grips - PlayStation', '12.99', 'GBP', 'en-gb/gaming-kontrolfreek/thumb-grips', 'kontrolfreek'),
    r('70002', 'Call of Duty Black Ops 7 Chimera Thumbsticks - PS5', '19.99', 'GBP', 'en-gb/gaming-kontrolfreek/x', 'kontrolfreek'),
    r('70003', 'Call of Duty® Deadshot Standard Edition - PlayStation', '10.99', 'GBP', 'en-gb/gaming-kontrolfreek/y', 'kontrolfreek')
  ], PGW, 'PGW');
  assert.equal(stats.accepted, 3);
  assert.match(sql, /SteelSeries Aerox 3 Gaming Mouse/);
  assert.match(sql, /59\.99/);
  assert.doesNotMatch(sql, /Gaming-Maus|69\.99|64\.99|Deadshot/);
  assert.equal(stats.perRetailer['SteelSeries UK'].perCategory.controllers, 2, 'thumb grips and thumbsticks are with the controllers');
});

test('L357: Flava Car Scents: car air fresheners in Car Care; gift cards, perfumes and fragrance bars stay out', async () => {
  const src = source('agw', 119599);
  const r = (id, name, cat) => `https://www.awin1.com/pclick.php?p=${id}&a=1&m=119599,${name},${id},F-${id},https://img.example/${id}.jpg,${cat},,4.99,GBP,Flava,1,,https://flavacarscents.com/products/${id}`;
  const { stats, sql } = await plan(src, 'AWIN_119599_111254.csv.gz', [
    r(1, 'Flava Scent Tin - Bubblegum', 'Car Parts'),
    r(2, 'Flava Turbo Can Spray - Fresh Linen', 'House Accessories'),
    r(3, 'FLAVA GIFT CARD', 'Other Occasions'),
    r(4, 'Flava Spritz Fragrance For Men - Nomad', 'Cleaning'),
    r(5, 'Adore Fragrance Bar', 'Car Parts')
  ], AGW, 'AGW');
  assert.equal(stats.accepted, 2);
  assert.equal(stats.perRetailer['Flava Car Scents'].perCategory['car-care-detailing'], 2);
  assert.doesNotMatch(sql, /GIFT CARD|Fragrance/);
});
