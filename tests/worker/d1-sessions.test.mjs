// Lessons L285: the reads of a GET go through a D1 session (read replicas), the deploy tools' checks read the primary,
// POST and a Worker without sessions keep env.DB, and GW_D1_SESSIONS=off turns it off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, readEnv } from '../../src/engine.js';
import config from '../../sites/agw/site.config.js';

const read = f => readFileSync(f, 'utf8');

function memD1(sql) {
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  const stmt = (q, binds = []) => ({
    bind: (...b) => stmt(q, b),
    all: async () => ({ results: db.prepare(q).all(...binds) }),
    first: async () => db.prepare(q).get(...binds) || null,
    run: async () => { const r = db.prepare(q).run(...binds); return { meta: { changes: r.changes } }; },
    raw: async () => db.prepare(q).all(...binds).map(r => Object.values(r))
  });
  return { prepare: q => stmt(q), batch: async list => Promise.all(list.map(s => s.run())), exec: async q => db.exec(q) };
}

// A binding with withSession(), as Cloudflare's: the session has prepare() and batch() only (no exec, no dump).
function withSessions(DB) {
  const opened = [];
  let reads = 0;
  const binding = {
    ...DB,
    withSession(constraint) {
      opened.push(constraint);
      return {
        prepare: q => { reads++; return DB.prepare(q); },
        batch: list => DB.batch(list),
        getBookmark: () => 'bookmark'
      };
    }
  };
  return { binding, opened, reads: () => reads };
}

const req = (method, ua = 'Mozilla/5.0 test') => new Request('https://cargearworld.com/', { method, headers: { 'User-Agent': ua } });

test('readEnv: GET and HEAD through a session that may start on a replica, the QA checks on the primary', () => {
  const { binding, opened } = withSessions({ prepare() {}, batch() {} });
  const env = { DB: binding, OTHER: 'kept' };
  const get = readEnv(env, req('GET'));
  assert.notEqual(get.DB, binding);
  assert.equal(get.OTHER, 'kept', 'every other binding as it was');
  assert.equal(typeof get.DB.prepare, 'function');
  assert.equal(env.DB, binding, 'the Worker\'s own env is never changed');
  readEnv(env, req('HEAD'));
  readEnv(env, req('GET', 'GearWorldQA-bot/1.0 (+read-only check)'));
  assert.deepEqual(opened, ['first-unconstrained', 'first-unconstrained', 'first-primary']);
});

test('readEnv: POST, a binding without sessions, GW_D1_SESSIONS=off and a failing withSession keep env.DB', () => {
  const { binding, opened } = withSessions({ prepare() {}, batch() {} });
  const env = { DB: binding };
  assert.equal(readEnv(env, req('POST')), env);
  assert.equal(readEnv({ ...env, GW_D1_SESSIONS: 'off' }, req('GET')).DB, binding);
  assert.equal(readEnv({ ...env, GW_D1_SESSIONS: 'OFF' }, req('GET')).DB, binding);
  assert.deepEqual(opened, []);
  const plain = { DB: { prepare() {}, batch() {} } };
  assert.equal(readEnv(plain, req('GET')), plain, 'no withSession (the tests, an older runtime): as before');
  const broken = { DB: { prepare() {}, batch() {}, withSession() { throw new Error('no replicas'); } } };
  assert.equal(readEnv(broken, req('GET')), broken);
  const half = { DB: { prepare() {}, batch() {}, withSession: () => ({ prepare() {} }) } };
  assert.equal(readEnv(half, req('GET')), half, 'a session without batch(): as before');
  assert.equal(readEnv(null, req('GET')), null);
  assert.equal(readEnv({}, req('GET')).DB, undefined);
});

test('a whole site page through a session: the same page as without one, and the reads went through the session', async () => {
  const schema = readdirSync('sites/agw/migrations').sort().map(f => read(`sites/agw/migrations/${f}`)).join('\n');
  const seed = schema + '\n' + read('tests/fixtures/agw-seed.sql');
  const worker = createWorker(config);
  const before = globalThis.caches;
  globalThis.caches = undefined;
  const page = async (env, path) => {
    const r = await worker.fetch(new Request(`https://cargearworld.com${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 test' } }), env, { waitUntil: p => p });
    return { status: r.status, text: await r.text() };
  };
  try {
    for (const path of ['/', '/deals/', '/sitemap-static.xml', '/api/products?limit=3']) {
      const plainEnv = { DB: memD1(seed), CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } };
      const s = withSessions(memD1(seed));
      const sessionEnv = { DB: s.binding, CLICK_LOG: 'off', FX_FETCH: async () => { throw new Error('offline'); } };
      const a = await page(plainEnv, path);
      const b = await page(sessionEnv, path);
      assert.equal(b.status, a.status, path);
      assert.equal(b.text.replace(/nonce-[^"' ]+/g, ''), a.text.replace(/nonce-[^"' ]+/g, ''), `${path}: the same answer`);
      assert.deepEqual(s.opened, ['first-unconstrained'], `${path}: one session per request`);
      assert.ok(s.reads() > 0, `${path}: its reads went through the session`);
    }
  } finally {
    globalThis.caches = before;
  }
});

test('the engine reads through readEnv for every request, and the lesson is written down', () => {
  const engine = read('src/engine.js');
  assert.match(engine, /response = await handle\(request, readEnv\(env, request\), ctx\);/);
  assert.match(read('docs/LESSONS.md'), /^\| L285 \|/m);
});
