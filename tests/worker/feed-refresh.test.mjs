// L265: the nightly feed refresh («Γ»), phase 1 = rehearsal. The decisions are the PC refresh's (shared module), the
// Awin key never leaves the Awin address, a big feed is read as a stream keeping only the sites' products.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../../src/lib/refresh-core.js';
import * as pcTool from '../../tools/legacy-refresh-plan.mjs';
import * as importTool from '../../tools/legacy-import-plan.mjs';
import * as tgwTool from '../../tools/tgw-import-plan.mjs';
import * as csv from '../../src/lib/csv.js';
import {
  FEED_SITES, AWIN_COLUMNS, awinListUrl, awinFeedUrl, maskKey, parseAwinFeedList, rowsSql, namesFor, readFeedFor, planSite,
  feedHeld, SITE_DATE_DAYS
} from '../../src/feed-refresh.js';

const NOW = new Date('2026-12-02T02:00:00Z');
const enc = new TextEncoder();
// A feed as the bytes of a web stream, split at awkward places (inside a Greek letter, inside a quoted field).
function* chunksOf(text, size = 7) { const b = enc.encode(text); for (let i = 0; i < b.length; i += size) yield b.slice(i, i + size); }

test('L265: the PC tools and the Worker use ONE copy of the refresh decisions and the CSV reader', () => {
  for (const k of ['planRefresh', 'matchRow', 'writeCosts', 'keyOf', 'inStockText', 'feedProduct', 'STALE_DAYS', 'PRICE_JUMP']) assert.equal(pcTool[k], core[k], k);
  assert.equal(importTool.stockFlag, core.stockFlag);
  assert.equal(importTool.pickImage, core.pickImage);
  assert.equal(tgwTool.readCsvRecords, csv.readCsvRecords);
  assert.equal(tgwTool.parsePrice, csv.parsePrice);
  for (const f of ['src/lib/refresh-core.js', 'src/lib/csv.js', 'src/feed-refresh.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /from 'node:/, f + ' must run in a Worker');
});

test('csv: bytes of a web stream split inside a Greek letter and a quoted comma read whole', async () => {
  const text = 'merchant_name,product_name,search_price\n"Κωτσόβολος","Τηλεόραση, 55""",499.00\nΑΒ,Γάλα,1.20\n';
  const recs = [];
  for await (const r of csv.readCsvRecords(chunksOf(text, 3))) recs.push(r);
  assert.deepEqual(recs, [['merchant_name', 'product_name', 'search_price'], ['Κωτσόβολος', 'Τηλεόραση, 55"', '499.00'], ['ΑΒ', 'Γάλα', '1.20']]);
});

test('Awin addresses: only productdata.awin.com, only the columns the refresh reads, and the key never in a message', () => {
  const key = 'k3y-SECRET';
  assert.equal(new URL(awinListUrl(key)).host, 'productdata.awin.com');
  const u = awinFeedUrl(key, 12345);
  assert.equal(new URL(u).host, 'productdata.awin.com');
  assert.ok(u.includes('/fid/12345/') && u.includes('/compression/gzip/') && u.includes('/columns/' + AWIN_COLUMNS.join(',') + '/'));
  assert.throws(() => awinFeedUrl(key, '1/../2'));
  const msg = maskKey(`fetch failed: ${u} (${key})`, key);
  assert.ok(!msg.includes(key) && msg.includes('apikey/***'));
  assert.ok(!maskKey('GET https://productdata.awin.com/datafeed/list/apikey/abc123').includes('abc123'));
});

test('the feed list: only programmes we are a member of, with feed id and products', async () => {
  const list = 'Advertiser ID,Advertiser Name,Primary Region,Membership Status,Feed ID,Feed Name,Language,Last Imported,No of products\n' +
    '30645,Coes,GB,active,114093,Coes UK,en,2026-12-01 20:00:00,12000\n' +
    '1234,Other,GB,notjoined,555,Other feed,en,,10\n' +
    '99013,Cozy,DE,joined,777,Cozy DE,de,2026-12-01 21:00:00,3500\n';
  const feeds = await parseAwinFeedList(chunksOf(list, 11));
  assert.deepEqual(feeds.map(f => [f.advertiserId, f.fid, f.products]), [[30645, 114093, 12000], [99013, 777, 3500]]);
});

test('the 13 sites, each with its layout; the rows SQL of each layout reads only, by retailer name', () => {
  assert.equal(FEED_SITES.length, 13);
  assert.deepEqual(FEED_SITES.filter(s => s.layout === 'legacy').map(s => s.code).sort(), ['cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'wgw']);
  for (const layout of ['legacy', 'native']) {
    const sql = rowsSql(layout, ['Coes', 'COES Ltd']);
    assert.match(sql, /^SELECT /);
    assert.doesNotMatch(sql, /\b(UPDATE|INSERT|DELETE|DROP|ALTER)\b/i);
    assert.match(sql, /retailer IN \(\?, \?\)/);
    assert.match(sql, layout === 'native' ? /last_seen_at AS site_date/ : /updated_at AS site_date/);
  }
  assert.deepEqual(namesFor(['Coes', 'COES', 'Tooled-Up', 'Reidl'], 'coes'), ['Coes', 'COES']);
  assert.deepEqual(namesFor(['Coes'], ''), []);
});

test('a feed is read as a stream: only the products some site has are kept, merchant_name first', async () => {
  let asked = '';
  const head = 'merchant_name,aw_product_id,merchant_product_id,search_price,currency,in_stock,merchant_image_url,last_updated\n';
  let body = '';
  for (let i = 1; i <= 2000; i++) body += `Coes,${i},M${i},${(10 + i / 100).toFixed(2)},GBP,1,https://img.example/${i}.jpg,2026-12-01 20:00:00\n`;
  const out = await readFeedFor(chunksOf(head + body, 4096), async merchant => {
    asked = merchant;
    return [{ code: 'cgw', rows: [{ id: 1, awin_product_id: '5', merchant_product_id: '' }, { id: 2, awin_product_id: '30645:M7', merchant_product_id: '' }] },
      { code: 'hgw', rows: [{ id: 9, awin_product_id: '', merchant_product_id: 'M1999' }] }];
  });
  assert.equal(asked, 'Coes');
  assert.equal(out.feed.rows, 2000);
  assert.equal(out.feed.newest, '2026-12-01 20:00:00');
  assert.deepEqual([...out.feed.byAw.keys()].sort(), ['1999', '5', '7']);
  assert.equal(out.feed.byMid.size, 3);
});

function feedOf(entries, newest = '2026-12-01 20:00:00') {
  const byAw = new Map(), byMid = new Map();
  for (const e of entries) { if (e.aw) byAw.set(e.aw, e); if (e.mid) byMid.set(e.mid, e); }
  return { byAw, byMid, rows: entries.length, newest, newestFile: 0 };
}
const row = (id, o = {}) => ({ id, awin_product_id: String(id), merchant_product_id: '', price: 10, currency: 'GBP', stock_status: 'in stock',
  image_url: `https://img.example/${id}.jpg`, is_active: 1, site_date: '2026-11-30 01:00:00', product_name: 'P' + id, ...o });
const fp = (id, o = {}) => ({ aw: String(id), mid: '', price: 10, currency: 'GBP', inStock: true, stockText: 'in stock', image: `https://img.example/${id}.jpg`, ...o });

test('planSite: the same decisions as the PC refresh, plus the site date of confirmed products older than 7 days', () => {
  const rows = [row(1), row(2, { site_date: '2026-11-20 00:00:00' }), row(3), row(4), row(5, { site_date: '2026-11-01 00:00:00' }), row(6, { is_active: 0 })];
  const feed = feedOf([fp(1, { price: 12 }), fp(2), fp(3, { inStock: false, stockText: 'out of stock' }), fp(5, { price: 100 })]);
  const p = planSite({ rows, feed, now: NOW });
  assert.equal(p.active, 5);
  assert.equal(p.price, 1);          // 1: 10 -> 12
  assert.equal(p.toOut, 1);          // 3: sold out
  assert.equal(p.hides, 1);          // 4: no longer in the feed (5 active, 1 gone: under half)
  assert.equal(p.bigPrice, 1);       // 5: 10 -> 100 is listed, not changed
  assert.equal(p.dateBumps, 2);      // 2 and 5: confirmed, date older than 7 days; 1 and 3 change anyway
  const pc = pcTool.planRefresh({ rows, feed, costs: pcTool.writeCosts([]), maxWrites: Number.MAX_SAFE_INTEGER, now: NOW });
  assert.equal(pc.counts.price, p.price);
  assert.equal(pc.hides.length, p.hides);
  assert.equal(SITE_DATE_DAYS, 7);
});

test('planSite: a stale feed (products older than 30 days) changes nothing and confirms nothing', () => {
  const rows = [row(1, { site_date: '2026-10-01 00:00:00' }), row(2)];
  const p = planSite({ rows, feed: feedOf([fp(1, { price: 11 })], '2026-10-15 00:00:00'), now: NOW });
  assert.equal(p.stale, true);
  assert.equal(p.writes, 0);
  assert.equal(p.dateBumps, 0);
});

test('planSite: a feed missing more than half of 100+ active products hides nothing (broken download)', () => {
  const rows = Array.from({ length: 120 }, (_, i) => row(i + 1));
  const p = planSite({ rows, feed: feedOf(Array.from({ length: 40 }, (_, i) => fp(i + 1))), now: NOW });
  assert.equal(p.safe, false);
  assert.equal(p.hides, 0);
});

test('L168: a feed far smaller than last time is held', () => {
  assert.equal(feedHeld(790, 1000), true);
  assert.equal(feedHeld(800, 1000), false);
  assert.equal(feedHeld(5, 0), false);
});
