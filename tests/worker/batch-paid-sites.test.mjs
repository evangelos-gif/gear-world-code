// 8 Dec 2026 (chat 3): tools/legacy-import-batch.ps1 -PaidPlan passes -PaidPlan only to the site tools in $paidSites.
// ZGW was missing: its own tool stops above 90,000 D1 writes without -PaidPlan (lessons L49), so a big ZGW refresh in a
// batch stopped without changes. Every new-engine tool that has a -PaidPlan switch must be in the list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('legacy-import-batch: every new-engine site tool with -PaidPlan is in $paidSites', () => {
  const batch = read('tools/legacy-import-batch.ps1');
  const m = batch.match(/\$paidSites = @\(([^)]*)\)/);
  assert.ok(m, '$paidSites line found');
  const listed = [...m[1].matchAll(/'([a-z]{3})'/g)].map((x) => x[1]);
  for (const site of ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw']) {
    const tool = `tools/${site}-cloudflare.ps1`;
    if (!existsSync(new URL(`../../${tool}`, import.meta.url))) continue;
    const hasPaid = /\[switch\]\$PaidPlan/.test(read(tool));
    assert.equal(listed.includes(site), hasPaid, `${site}: in $paidSites = ${listed.includes(site)}, tool has -PaidPlan = ${hasPaid}`);
  }
});
