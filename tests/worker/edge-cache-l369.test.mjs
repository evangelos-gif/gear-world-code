// L369 (24 Dec 2026): the Hub's search cut big sites (Home, Sporty, Women's) off, and the answer they were making was
// lost with the request (Cloudflare: clientDisconnected). withEdgeCache now makes the answer inside ctx.waitUntil, so it
// finishes and its copies are kept for the next ask, also when the caller stopped waiting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withEdgeCache, staleKeyUrl } from '../../src/lib/http.js';

function memCache() {
  const store = new Map();
  return {
    store,
    default: {
      match: async key => { const r = store.get(key.url); return r ? r.clone() : undefined; },
      put: async (key, res) => { store.set(key.url, new Response(await res.text(), res)); }
    }
  };
}
function withCaches(c, fn) {
  const before = globalThis.caches;
  globalThis.caches = c;
  return fn().finally(() => { if (before === undefined) delete globalThis.caches; else globalThis.caches = before; });
}
const KEY = 'https://homegearworld.com/api/products?search=lamp&gw-view=gb';

test('L369: the answer and its two copies are one task given to ctx.waitUntil', async () => {
  const c = memCache();
  await withCaches(c, async () => {
    const tasks = [];
    const ctx = { waitUntil: p => tasks.push(p) };
    const res = await withEdgeCache(new Request('https://homegearworld.com/api/products?search=lamp'), ctx,
      async () => new Response('{"products":[1]}', { headers: { 'Cache-Control': 'public, max-age=60' } }), {}, KEY);
    assert.equal(await res.text(), '{"products":[1]}');
    assert.equal(tasks.length, 1, 'one task, given before the answer was made');
    await Promise.all(tasks);
    assert.ok(c.store.has(KEY), 'the 5-minute copy is kept');
    assert.ok(c.store.has(staleKeyUrl(KEY)), 'the day-long copy is kept');
  });
});

test('L369: a caller that stops waiting: the answer still finishes and the next ask gets the copy', async () => {
  const c = memCache();
  await withCaches(c, async () => {
    const tasks = [];
    const ctx = { waitUntil: p => tasks.push(p) };
    let made = 0;
    const slow = () => new Promise(resolve => setTimeout(() => { made++; resolve(new Response('{"products":[2]}')); }, 60));
    // The caller (the Hub) does not wait for this answer: only the task given to waitUntil runs on.
    withEdgeCache(new Request('https://homegearworld.com/api/products?search=lamp'), ctx, slow, {}, KEY).catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 15)); // the cache is looked at first
    assert.equal(tasks.length, 1);
    assert.equal(made, 0, 'the answer is still being made');
    await Promise.all(tasks);
    assert.equal(made, 1);
    const again = await withEdgeCache(new Request('https://homegearworld.com/api/products?search=lamp'), ctx, slow, {}, KEY);
    assert.equal(await again.text(), '{"products":[2]}');
    assert.equal(made, 1, 'the second ask came from the copy, the database was not asked again');
  });
});

test('L369: no ctx.waitUntil: the answer as before and nothing is kept; an error is not hidden', async () => {
  const c = memCache();
  await withCaches(c, async () => {
    const res = await withEdgeCache(new Request('https://homegearworld.com/x'), {}, async () => new Response('ok'), {}, KEY);
    assert.equal(await res.text(), 'ok');
    assert.equal(c.store.size, 0);
    await assert.rejects(() => withEdgeCache(new Request('https://homegearworld.com/x'), { waitUntil: () => {} }, async () => { throw new Error('TypeError'); }, {}, KEY));
  });
});

test('L369: only a 200 answer is kept', async () => {
  const c = memCache();
  await withCaches(c, async () => {
    const tasks = [];
    const res = await withEdgeCache(new Request('https://homegearworld.com/x'), { waitUntil: p => tasks.push(p) }, async () => new Response('busy', { status: 503 }), {}, KEY);
    assert.equal(res.status, 503);
    await Promise.all(tasks);
    assert.equal(c.store.size, 0);
  });
});

test('L369: the lesson is written', () => {
  assert.match(readFileSync('docs/LESSONS.md', 'utf8'), /\| L369 \|/);
});
