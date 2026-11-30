// L236, L253: the new-engine planner (tools/tgw-import-plan.mjs, used by AGW BGW PGW SGW TGW VGW ZGW) honours
// GW_FEED_MAX_AGE_HOURS of tools/legacy-import-batch.ps1 -FreshHours, as the older sites do: a feed file downloaded more
// than N hours ago is not read (an old copy would get today's «Price checked»), its shop is not counted as read, and the
// report says why; a fresh file is read as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { planImport } from '../../tools/tgw-import-plan.mjs';

const NOW = new Date('2026-11-30T22:00:00Z');
const head = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,brand_name,in_stock,ean\n';
const row = 'https://www.awin1.com/pclick.php?p=1&a=1&m=4242,Logitech MX Master 3S Wireless Mouse,1,M-1,https://img.example/1.jpg,Computers > Mice,89.99,GBP,Logitech,1,\n';

async function plan(ageHours) {
  const dir = mkdtempSync(join(tmpdir(), 'feed-age-'));
  const arc = join(dir, 'GW_AWIN_BULK_ARCHIVE'); mkdirSync(arc);
  const f = join(arc, 'AWIN_4242_99.csv.gz');
  writeFileSync(f, gzipSync(head + row));
  const t = new Date(NOW.getTime() - ageHours * 3600e3);
  utimesSync(f, t, t);
  const sourcesFile = join(dir, 'sources.json');
  writeFileSync(sourcesFile, JSON.stringify({ sources: [{ advertiserId: 4242, feedIds: [99], retailer: 'Test Shop UK', currency: 'GBP', condition: 'new', approved: true }] }));
  return planImport({ archive: arc, sourcesFile, outDir: join(dir, 'out'), now: NOW });
}

test('L236, L253: with GW_FEED_MAX_AGE_HOURS an old feed file is not read; a fresh one is; without it nothing changes', async () => {
  const before = process.env.GW_FEED_MAX_AGE_HOURS;
  try {
    process.env.GW_FEED_MAX_AGE_HOURS = '8';
    const old = await plan(30);
    assert.equal(old.stats.rows, 0, 'the old file is not read');
    assert.equal(old.stats.staleFiles, 1);
    assert.match(old.report, /AWIN_4242_99\.csv\.gz: downloaded .* more than 8 hours ago: not read, nothing of it imported \(L236\)/);
    const fresh = await plan(2);
    assert.equal(fresh.stats.rows, 1, 'a file of 2 hours is read');
    delete process.env.GW_FEED_MAX_AGE_HOURS;
    const any = await plan(30);
    assert.equal(any.stats.rows, 1, 'without the limit an older file is read as before');
  } finally {
    if (before === undefined) delete process.env.GW_FEED_MAX_AGE_HOURS; else process.env.GW_FEED_MAX_AGE_HOURS = before;
  }
});
