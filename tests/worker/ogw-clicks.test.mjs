// L375 (owner, 25 Dec 2026): every click of Mega Stores to a store is one row of hub_clicks (gear-world-awin), through the
// browser's own ping of the link; the link still goes straight to the store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import site from '../../sites/ogw/site.config.js';
import { storeOfLink, withStorePings, megaClick, clickPing, MEGA_CLICK_PATH, createGuidesWorker } from '../../src/marketplace-guides.js';

function clicksDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('sites/awin/migrations/0002_hub_clicks.sql', 'utf8'));
  const wrap = (text, args = []) => ({ bind: (...a) => wrap(text, a), run: async () => { sql.prepare(text).run(...args); return {}; } });
  return { sql, db: { prepare: t => wrap(t) } };
}
// What a browser sends for a link of an https page to another site: Ping-To only (no Ping-From, no Referer).
const ping = (to, page = '/stores/aliexpress-uk/', extra = {}) => {
  const r = new Request(`https://megastoresgearworld.com${clickPing(page)}`, { method: 'POST', body: 'PING', headers: { 'Content-Type': 'text/ping', Origin: 'https://megastoresgearworld.com', 'Ping-To': to, 'User-Agent': 'Mozilla/5.0 Chrome/131', ...extra } });
  Object.defineProperty(r, 'cf', { value: { country: 'GB' } });
  return r;
};

test('L375: the store of a link: Amazon, eBay, Awin (its store by awinmid), Linkwise (its store by program); anything else null', () => {
  assert.deepEqual(storeOfLink(site, 'https://www.amazon.co.uk/s?k=kettle&tag=x-21', '/gifts/for-him/'), { retailer: 'Amazon UK', click_ref: 'ogw-gifts-for-him' });
  assert.equal(storeOfLink(site, 'https://www.ebay.co.uk/sch/i.html?_nkw=x&customid=ogw-home').click_ref, 'ogw-home');
  const aw = storeOfLink(site, 'https://www.awin1.com/cread.php?awinmid=7035&awinaffid=1&clickref=ogw-tech&ued=https%3A%2F%2Fwww.aliexpress.com');
  assert.equal(aw.click_ref, 'ogw-tech');
  assert.ok(/aliexpress/i.test(aw.retailer), aw.retailer);
  const lw = site.stores.find(st => st.direct && st.direct.program);
  if (lw) assert.equal(storeOfLink(site, `https://go.linkwi.se/z/${lw.direct.program}-0/CD1/?lnkurl=x`).retailer, lw.name);
  assert.equal(storeOfLink(site, 'https://evil.example/x'), null);
  assert.equal(storeOfLink(site, 'https://technologygearworld.com/product/1'), null);
});

test('L375: every store link of a page gets its ping at the end of the tag; other links do not; href, rel, target stay', async () => {
  const html = '<a class="btn" href="https://www.amazon.co.uk/s?k=x" rel="sponsored nofollow noopener" target="_blank">A</a><a href="/stores/">S</a>';
  const out = await (await withStorePings(new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }), '/gifts/for-him/')).text();
  assert.equal(out, '<a class="btn" href="https://www.amazon.co.uk/s?k=x" rel="sponsored nofollow noopener" target="_blank" ping="/api/click?p=%2Fgifts%2Ffor-him%2F">A</a><a href="/stores/">S</a>');
  assert.equal(await (await withStorePings(new Response(out, { headers: { 'Content-Type': 'text/html' } }), '/gifts/for-him/')).text(), out, 'once');
  const css = await withStorePings(new Response('a{}', { headers: { 'Content-Type': 'text/css' } }));
  assert.equal(await css.text(), 'a{}');
});

test('L375: the pages of the Worker carry the pings; the live check (ogw-site.ps1) still finds its Linkwise links', async () => {
  const w = createGuidesWorker(site, { fetch: async () => new Response('{"ok":true,"products":[]}', { headers: { 'Content-Type': 'application/json' } }), cache: null, now: () => Date.parse('2026-12-27T10:00:00Z') });
  const req = new Request('https://megastoresgearworld.com/search/?q=earbuds', { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1' } });
  Object.defineProperty(req, 'cf', { value: { country: 'GB' } });
  const res = await w.fetch(req, { AMAZON_LINKS: 'on' });
  const html = await res.text();
  const links = html.match(/<a [^>]*rel="sponsored nofollow noopener"[^>]*>/g) || [];
  assert.ok(links.length > 0, 'the search page has store links');
  for (const a of links) assert.ok(a.endsWith(' ping="/api/click?p=%2Fsearch%2F">'), a);
  assert.ok(!/href="\/api\/click/.test(html), 'no link goes through us');
  const ps1 = readFileSync('tools/ogw-site.ps1', 'utf8');
  assert.ok(ps1.includes('[^"]*" rel="sponsored nofollow noopener" target="_blank"'), 'the live check pattern is unchanged');
});

test('L375: a ping of our page to a store link is one row (no IP); anything else writes nothing; always 204', async () => {
  const { sql, db } = clicksDb();
  const env = { CLICKS: db };
  const r = await megaClick(ping('https://www.amazon.co.uk/s?k=kettle&tag=x-21'), env, null, site);
  assert.equal(r.status, 204);
  const rows = sql.prepare('SELECT * FROM hub_clicks').all();
  assert.equal(rows.length, 1);
  assert.deepEqual({ ...rows[0], id: 0, clicked_at: 'x' }, { id: 0, clicked_at: 'x', source: 'mega', retailer: 'Amazon UK', country_code: 'GB', click_ref: 'ogw-stores-aliexpress-uk', page_path: '/stores/aliexpress-uk/' });
  assert.ok(!Object.keys(rows[0]).some(c => /ip|email|name/i.test(c)));
  // An older browser that sends Ping-From and no Origin: the same row.
  await megaClick(ping('https://www.ebay.co.uk/sch/i.html?_nkw=x&customid=ogw-home', '/', { Origin: '', 'Ping-From': 'https://megastoresgearworld.com/' }), env, null, site);
  assert.equal(sql.prepare("SELECT retailer FROM hub_clicks WHERE id = 2").get().retailer, 'eBay UK');
  for (const req of [ping('https://evil.example/'), ping('https://www.amazon.co.uk/x', '/', { Origin: 'https://evil.example' }),
    ping('https://www.amazon.co.uk/x', '/', { 'Ping-From': 'https://evil.example/' }), ping('https://www.amazon.co.uk/x', undefined, { 'User-Agent': 'Googlebot' }),
    ping('https://www.amazon.co.uk/x', undefined, { 'Content-Type': 'text/plain' })]) {
    assert.equal((await megaClick(req, env, null, site)).status, 204);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM hub_clicks').get().n, 2);
  await megaClick(ping('https://www.amazon.co.uk/x', '//evil.example/x'), env, null, site);
  assert.equal(sql.prepare('SELECT page_path FROM hub_clicks WHERE id = 3').get().page_path, '/', 'a page that is not ours is written as /');
  assert.equal((await megaClick(ping('https://www.amazon.co.uk/x'), {}, null, site)).status, 204, 'without the database: nothing, still 204');
  assert.equal((await megaClick(new Request('https://megastoresgearworld.com/api/click'), env, null, site)).status, 405);
});

test('L375: the lesson and the migration', () => {
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\| L375 \|/);
  const mig = readFileSync('sites/awin/migrations/0002_hub_clicks.sql', 'utf8').replace(/--[^\n]*/g, '');
  assert.ok(!/\b(DROP|DELETE|UPDATE|ALTER|INSERT)\b/i.test(mig));
  assert.match(mig, /CREATE TABLE IF NOT EXISTS hub_clicks/);
});
