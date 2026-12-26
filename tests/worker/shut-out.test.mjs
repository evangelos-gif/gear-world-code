// Lessons L268 (owner, «ΕΓΚΡΙΝΩ ΦΟΡΤΟΣ SITES: 1», 3 Dec 2026): Lightpanda and ElevenlabsCrawler, the two programs that
// copied pages of technologygearworld.com (29% and 23% of its requests, people about 22%) and held its D1 "overloaded",
// get 403 on the 13 sites before any database read; robots.txt stays readable; everyone else is served as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { createWorker } from '../../src/engine.js';
import { SHUT_OUT_UA, shutOut } from '../../src/lib/security.js';

const NOT_SHOPS = new Set(['group', 'gwh', 'ogw']); // L380: ogw is Mega Stores (its own Worker, src/marketplace-guides.js)
const codes = readdirSync('sites').filter(c => !NOT_SHOPS.has(c) && existsSync(`sites/${c}/site.config.js`));
const LIGHTPANDA = 'Lightpanda/1.0';
const ELEVENLABS = 'Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)';
const untouchable = () => {
  const no = () => { throw new Error('D1 must not be read for a shut-out program'); };
  return { prepare: no, batch: no, exec: no, withSession: no };
};

test('L268: exactly Lightpanda and ElevenlabsCrawler are shut out; search engines, AI search, people and our check are not', () => {
  assert.equal(String(SHUT_OUT_UA), String(/\bLightpanda\/|\bElevenlabsCrawler\//i));
  const ua = v => new Request('https://technologygearworld.com/', { headers: v === null ? {} : { 'User-Agent': v } });
  for (const v of [LIGHTPANDA, ELEVENLABS, 'lightpanda/2.3 (agent)']) assert.equal(shutOut(ua(v)), true, v);
  for (const v of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; robots.txt; +https://openai.com/searchbot',
    'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
    'GearWorldQA-bot/1.0 (+read-only check)',
    'Mozilla/5.0 (compatible; Lightpandas-fan; Elevenlabs)', '', null
  ]) assert.equal(shutOut(ua(v)), false, String(v));
});

test('L268: on all 13 sites they get 403 with no store before any D1 read, robots.txt stays readable, a person is not stopped', async () => {
  assert.equal(codes.length, 13);
  for (const c of codes) {
    const site = (await import(`../../sites/${c}/site.config.js`)).default;
    const w = createWorker(site);
    const env = { DB: untouchable(), CLICK_LOG: 'off' };
    const ctx = { waitUntil: p => p, passThroughOnException() {} };
    for (const ua of [LIGHTPANDA, ELEVENLABS]) {
      for (const path of ['/', '/product/some-product-123/', '/category/x/?page=571', '/deals/?page=488', '/api/products?limit=24']) {
        const r = await w.fetch(new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': ua } }), env, ctx);
        assert.equal(r.status, 403, `${c} ${ua} ${path}`);
        assert.equal(r.headers.get('Cache-Control'), 'no-store', `${c} ${path}`);
        assert.equal(await r.text(), 'Forbidden\n');
      }
      const robots = await w.fetch(new Request(`https://${site.domain}/robots.txt`, { headers: { 'User-Agent': ua } }), env, ctx);
      assert.equal(robots.status, 200, `${c} robots.txt for ${ua}`);
    }
    const person = await w.fetch(new Request(`https://${site.domain}/robots.txt`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36' } }), env, ctx);
    assert.equal(person.status, 200, `${c}: a person`);
  }
});

test('L268: a person on a page is not stopped at the door (the page is asked of the database as before)', async () => {
  const site = (await import('../../sites/tgw/site.config.js')).default;
  const w = createWorker(site);
  let asked = 0;
  const db = { prepare() { asked++; throw new Error('D1 down in this test'); }, batch() { asked++; throw new Error('D1 down in this test'); } };
  const r = await w.fetch(new Request(`https://${site.domain}/product/some-product-123/`, { headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36' } }), { DB: db, CLICK_LOG: 'off' }, { waitUntil: p => p, passThroughOnException() {} });
  assert.notEqual(r.status, 403);
  assert.ok(asked > 0, 'the database was asked');
});
