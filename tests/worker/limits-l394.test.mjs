// The limits of a shop (lessons L394, the owner, 29 Dec 2026): a rules file's own limit counts only for the shops of OWN_LIMIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { groupLimit, shopLimit, GROUP_MAX, SHOP_MAX, OWN_LIMIT } from '../../tools/import-rules/lib/limits.mjs';

test('L394: 20,000 cards per group and 50,000 per shop, except marketplaces, bol.com and three very big shops', async () => {
  assert.equal(groupLimit('garvee-us', 60), GROUP_MAX);
  assert.equal(groupLimit('wl-stylevana-de', 30000), 30000, 'a higher limit stays');
  assert.equal(groupLimit('x', undefined), 0, 'no limit stays no limit');
  assert.equal(shopLimit('garvee-us'), SHOP_MAX);
  for (const k of OWN_LIMIT) {
    const { RULES } = await import(`../../tools/import-rules/${k}.mjs`);
    assert.equal(RULES.key, k, 'the key of a real rules file');
    assert.equal(groupLimit(k, 300), 300); assert.equal(shopLimit(k), 0);
  }
});

test('L394: every pair of the list is a rules file that lists its site, none of them with its own limit', async () => {
  const pairs = readFileSync('tools/massive/limits-1231.txt', 'utf8').split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  assert.ok(pairs.length >= 80);
  for (const p of pairs) {
    const [k, site] = p.split(':');
    assert.ok(existsSync(`tools/import-rules/${k}.mjs`), p);
    assert.ok((await import(`../../tools/import-rules/${k}.mjs`)).RULES.sites.includes(site), p);
    assert.ok(!OWN_LIMIT.has(k), p);
  }
});

test('L394: the newer sites keep at most 50,000 of a shop (ATP Autoteile 100,000), bol.com its 1,000', () => {
  for (const s of ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw']) {
    for (const x of JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources) {
      if (!x.maxProducts) continue;
      assert.equal(x.maxProducts, x.retailer === 'bol.com' ? 1000 : x.retailer === 'ATP Autoteile DE' ? 100000 : 50000, `${s} ${x.retailer}`);
    }
  }
});
