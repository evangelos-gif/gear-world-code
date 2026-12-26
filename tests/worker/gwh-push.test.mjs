// GWH-PUSH (L373): web push of gearworldhub.com and gearworld.gr and the app's Expo tokens, kept in the Hub D1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import {
  encryptWebPush, vapidHeader, b64u, unb64u, checkMessage, handlePush, pushAsset, pushHomeHtml, pushCardHtml,
  PUSH_SW_JS, PUSH_CLIENT_JS, PUSH_TOPICS
} from '../../sites/gwh/push.js';
import { withDayPick } from '../../sites/gwh/worker.js';
import { dayInsertAt } from '../../sites/gwh/day-pick.js';

const ROOT = new URL('../../sites/gwh/', import.meta.url);

function makeDb({ table = true } = {}) {
  const sql = new DatabaseSync(':memory:');
  if (table) sql.exec(readFileSync(new URL('migrations/0006_push.sql', ROOT), 'utf8'));
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => { sql.prepare(text).run(...args); return { success: true }; }
  });
  return { sql, db: { prepare: text => wrap(text) } };
}
async function keys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { pair, pub, jwk };
}
async function browserKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return { p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) };
}
const post = (url, body, headers = {}) => new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc123DEF';
const TOKEN = 'ExponentPushToken[abcdefghijklmnopqrstuv]';

test('L373: the encryption repeats RFC 8291 Appendix A byte for byte', async () => {
  const asPub = unb64u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  const jwk = { kty: 'EC', crv: 'P-256', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', x: b64u(asPub.slice(1, 33)), y: b64u(asPub.slice(33)) };
  const out = await encryptWebPush('When I grow up, I want to be a watermelon',
    { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
    { asPrivateJwk: jwk, salt: 'DGv6ra1nlYgDCS1FRnbzlw' });
  assert.equal(b64u(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('L373: the VAPID header is an ES256 JWT for the push service, signed with the key, with the public key', async () => {
  const k = await keys();
  const h = await vapidHeader(ENDPOINT, { VAPID_PRIVATE_JWK: JSON.stringify(k.jwk), VAPID_PUBLIC_KEY: k.pub }, 1_800_000_000);
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
  assert.ok(m, h);
  assert.equal(m[4], k.pub);
  const claims = JSON.parse(new TextDecoder().decode(unb64u(m[2])));
  assert.deepEqual(claims, { aud: 'https://fcm.googleapis.com', exp: 1_800_000_000 + 12 * 3600, sub: 'https://gearworldgroup.com/' });
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k.pair.publicKey, unb64u(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  assert.equal(ok, true);
});

test('L373: a message: title up to 40, text up to 100, a page of ours, a topic, no words of L107', () => {
  const good = { title: 'Η επιλογή της εβδομάδας', body: '3 ιδέες σε 3 τιμές, με τιμή ελέγχου σήμερα.', url: 'https://gearworld.gr/dora/vasilis/', topic: 'gifts' };
  assert.deepEqual(checkMessage(good), []);
  assert.ok(checkMessage({ ...good, title: 'x'.repeat(41) }).length);
  assert.ok(checkMessage({ ...good, body: 'y'.repeat(101) }).length);
  assert.ok(checkMessage({ ...good, url: 'https://technologygearworld.com/out/12' }).length);
  assert.ok(checkMessage({ ...good, url: 'https://gearworldhub.com/go/12' }).length);
  assert.ok(checkMessage({ ...good, topic: 'deals' }).length);
  assert.ok(checkMessage({ ...good, body: 'Big sale today' }).length);
  assert.ok(checkMessage({ ...good, body: '20% off everything' }).length);
});

test('L373: /api/push/key: 404 until the key is set, then the key (no database read)', async () => {
  const none = await handlePush(new Request('https://gearworldhub.com/api/push/key'), { gear_world_registry: null }, {});
  assert.equal(none.status, 404);
  const k = await keys();
  const res = await handlePush(new Request('https://gearworldhub.com/api/push/key'), { VAPID_PUBLIC_KEY: k.pub, gear_world_registry: null }, {});
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, key: k.pub });
  assert.equal(await handlePush(new Request('https://gearworldhub.com/api/products'), {}, {}), null);
});

test('L373: a browser subscribes only from our pages, to a push service; again = the same row; unsubscribe deletes', async () => {
  const { sql, db } = makeDb();
  const env = { gear_world_registry: db };
  const k = await browserKeys();
  const body = { endpoint: ENDPOINT, keys: k, lang: 'el-GR' };
  assert.equal((await handlePush(post('https://gearworld.gr/api/push/subscribe', body), env, {})).status, 403, 'no Origin');
  assert.equal((await handlePush(post('https://gearworld.gr/api/push/subscribe', body, { Origin: 'https://evil.example' }), env, {})).status, 403);
  assert.equal((await handlePush(post('https://gearworld.gr/api/push/subscribe', { ...body, endpoint: 'https://evil.example/push' }, { Origin: 'https://gearworld.gr' }), env, {})).status, 400);
  assert.equal((await handlePush(post('https://gearworld.gr/api/push/subscribe', { ...body, keys: { p256dh: 'abc', auth: 'x' } }, { Origin: 'https://gearworld.gr' }), env, {})).status, 400);
  const req = post('https://gearworld.gr/api/push/subscribe', body, { Origin: 'https://gearworld.gr' });
  Object.defineProperty(req, 'cf', { value: { country: 'CY' } });
  const ok = await handlePush(req, env, {});
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });
  await handlePush(post('https://gearworld.gr/api/push/subscribe', body, { Origin: 'https://gearworld.gr' }), env, {});
  const rows = sql.prepare('SELECT * FROM push_subscriptions').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, 'web');
  assert.equal(rows[0].lang, 'el-GR');
  assert.equal(rows[0].site, 'gearworld.gr');
  assert.equal(rows[0].topics, PUSH_TOPICS.join(','));
  assert.ok(!Object.keys(rows[0]).some(c => /ip/i.test(c)), 'no IP address is kept');
  const gone = await handlePush(post('https://gearworld.gr/api/push/unsubscribe', { endpoint: ENDPOINT }, { Origin: 'https://gearworld.gr' }), env, {});
  assert.equal(gone.status, 200);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').get().n, 0);
});

test('L373: the app registers its Expo token (chat 5\'s contract); 503 before the table; unregister always ok', async () => {
  const body = { token: TOKEN, platform: 'android', locale: 'el-GR', country: 'GR', timeZone: 'Europe/Athens', topics: ['articles', 'gifts', 'news', 'campaigns'], appVersion: '1.0.9' };
  const app = { 'X-GW-Client': 'gear-world-app/1.0.9' };
  const before = makeDb({ table: false });
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/register', body, app), { gear_world_registry: before.db }, {})).status, 503);
  const { sql, db } = makeDb();
  const env = { gear_world_registry: db };
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/register', body), env, {})).status, 403, 'no X-GW-Client');
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/register', { ...body, token: 'nope' }, app), env, {})).status, 400);
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/register', { ...body, topics: [] }, app), env, {})).status, 400);
  const ok = await handlePush(post('https://gearworldhub.com/api/push/register', body, app), env, {});
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });
  const row = sql.prepare('SELECT * FROM push_subscriptions').get();
  assert.equal(row.kind, 'expo');
  assert.equal(row.country, 'GR');
  assert.equal(row.time_zone, 'Europe/Athens');
  assert.equal(row.app_version, '1.0.9');
  const un = await handlePush(post('https://gearworldhub.com/api/push/unregister', { token: 'ExponentPushToken[zzzzzzzzzzzzzzzzzzzz]' }, app), env, {});
  assert.deepEqual(await un.json(), { ok: true });
  await handlePush(post('https://gearworldhub.com/api/push/unregister', { token: TOKEN }, app), env, {});
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').get().n, 0);
});

test('L373: sending: only with the owner\'s token; the plan (dry_run); web and app; gone addresses are deleted', async () => {
  const { sql, db } = makeDb();
  const k = await keys();
  const env = { gear_world_registry: db, PUSH_ADMIN_TOKEN: 'admin-token-for-the-test-only-1234567890', VAPID_PUBLIC_KEY: k.pub, VAPID_PRIVATE_JWK: JSON.stringify(k.jwk) };
  const app = { 'X-GW-Client': 'gear-world-app/1.0.9' };
  for (const [ep, lang] of [[ENDPOINT, 'el-GR'], ['https://updates.push.services.mozilla.com/wpush/v2/gone', 'en-GB']]) {
    await handlePush(post('https://gearworldhub.com/api/push/subscribe', { endpoint: ep, keys: await browserKeys(), lang }, { Origin: 'https://gearworldhub.com' }), env, {});
  }
  for (const token of [TOKEN, 'ExponentPushToken[deviceGoneAAAAAAAAAAAA]']) {
    await handlePush(post('https://gearworldhub.com/api/push/register', { token, platform: 'ios', locale: 'en-GB', country: 'GB', topics: ['gifts'], appVersion: '1.0.9' }, app), env, {});
  }
  const msg = { id: 'pick-2026-12-28', title: 'Pick of the week', body: 'Three ideas at three prices, checked today.', url: 'https://gearworldhub.com/blog/', topic: 'gifts' };
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/send', msg), env, {})).status, 403);
  assert.equal((await handlePush(post('https://gearworldhub.com/api/push/send', msg, { Authorization: 'Bearer wrong' }), env, {})).status, 403);
  const auth = { Authorization: `Bearer ${env.PUSH_ADMIN_TOKEN}` };
  const plan = await (await handlePush(post('https://gearworldhub.com/api/push/send', { ...msg, dry_run: true }, auth), env, {})).json();
  assert.equal(plan.total, 4);
  const bad = await handlePush(post('https://gearworldhub.com/api/push/send', { ...msg, body: 'Sale now' }, auth), env, {});
  assert.equal(bad.status, 400);
  const saved = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('mozilla')) return new Response('', { status: 410 });
    if (String(url).startsWith('https://exp.host/')) {
      const list = JSON.parse(init.body);
      return new Response(JSON.stringify({ data: list.map(m => m.to.includes('deviceGone') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: 'x' }) }), { headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('', { status: 201 });
  };
  try {
    const res = await (await handlePush(post('https://gearworldhub.com/api/push/send', msg, auth), env, {})).json();
    assert.equal(res.sent, 2);
    assert.equal(res.removed, 2);
    assert.equal(res.failed, 0);
    assert.equal(res.next_after_id, null);
  } finally { globalThis.fetch = saved; }
  const web = calls.find(c => c.url === ENDPOINT);
  assert.equal(web.init.headers['Content-Encoding'], 'aes128gcm');
  assert.match(web.init.headers.Authorization, /^vapid t=/);
  const expo = JSON.parse(calls.find(c => c.url.startsWith('https://exp.host/')).init.body);
  assert.deepEqual(expo[0].data, { kind: 'push', url: 'https://gearworldhub.com/blog/' });
  assert.equal(expo[0].channelId, 'gw-topics');
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').get().n, 2);
});

test('L373: the card: hidden until the page script checks the browser; after the day card; inside the marks', () => {
  const html = '<html><head></head><body><div class="search-message" id="searchMessage" aria-live="polite"></div><footer></footer></body></html>';
  const out = pushHomeHtml(html, 'el', dayInsertAt);
  assert.match(out, /<section class="gwp-card" data-gw-push hidden/);
  assert.match(out, /Θέλω ειδοποιήσεις/);
  assert.match(out, /<!--GWH-BLOG--><script src="\/gw-push\.js\?v=[^"]+" defer><\/script><!--\/GWH-BLOG--><\/body>/);
  assert.match(out, /<!--GWH-BLOG--><link rel="stylesheet" href="\/push\.css\?v=[^"]+"><!--\/GWH-BLOG--><\/head>/);
  assert.equal(pushHomeHtml(out, 'el', dayInsertAt), out, 'once only');
  assert.match(pushCardHtml('en'), /Yes, notify me/);
  assert.ok(!/\/out\/|\/go\//.test(pushCardHtml('en') + pushCardHtml('el')));
  assert.ok(!/requestPermission[\s\S]*?\}\)\(\);$/.test('') && PUSH_CLIENT_JS.indexOf('requestPermission') > PUSH_CLIENT_JS.indexOf('addEventListener("click"'), 'permission is asked only after a press');
});

test('L373: /push.css, /gw-push.js and /sw.js come from the Worker; the service worker opens only our pages', () => {
  for (const path of ['/push.css', '/gw-push.js', '/sw.js']) {
    const res = pushAsset(new Request(`https://gearworldhub.com${path}`));
    assert.equal(res.status, 200, path);
  }
  assert.equal(pushAsset(new Request('https://gearworldhub.com/other.js')), null);
  const fake = { location: { origin: 'https://gearworldhub.com' }, addEventListener() {} };
  const safe = new Function('self', `${PUSH_SW_JS}; return safe;`)(fake);
  assert.equal(safe('https://gearworld.gr/dora/vasilis/'), 'https://gearworld.gr/dora/vasilis/');
  assert.equal(safe('https://technologygearworld.com/out/5'), 'https://gearworldhub.com/');
  assert.equal(safe('https://gearworldhub.com/go/5'), 'https://gearworldhub.com/');
  assert.equal(safe('https://evil.example/'), 'https://gearworldhub.com/');
});

test('L373: gearworld.gr asks the day pick for Cyprus when the visitor is in Cyprus', async () => {
  const asked = [];
  const saved = globalThis.fetch;
  globalThis.fetch = async (url) => { asked.push(String(url)); return new Response(JSON.stringify({ ok: true, pick: null }), { headers: { 'Content-Type': 'application/json' } }); };
  try {
    const req = new Request('https://gearworld.gr/');
    Object.defineProperty(req, 'cf', { value: { country: 'CY' } });
    const page = new Response('<html><head></head><body><div class="search-message" id="searchMessage" aria-live="polite"></div></body></html>', { headers: { 'Content-Type': 'text/html' } });
    const out = await (await withDayPick(req, {}, null, page)).text();
    assert.ok(asked.length > 0 && asked.every(u => u.includes('deliver_to=CY')), asked.join(' '));
    assert.match(out, /data-gw-push/);
  } finally { globalThis.fetch = saved; }
});

test('L373: the lesson and the migration', () => {
  assert.match(readFileSync(new URL('../../docs/LESSONS.md', import.meta.url), 'utf8'), /\| L373 \|/);
  const mig = readFileSync(new URL('migrations/0006_push.sql', ROOT), 'utf8').replace(/--[^\n]*/g, '');
  assert.ok(!/\b(DROP|DELETE|UPDATE|ALTER|INSERT)\b/i.test(mig));
  assert.match(mig, /CREATE TABLE IF NOT EXISTS push_subscriptions/);
});

test('L373: gearworld.gr from 26 Dec: no line about delivery before Christmas; the gift pages after their day', async () => {
  const { grXmasLineOver, grGiftLinksOut, GR_XMAS_LINE } = await import('../../sites/gwh/worker.js');
  const { grFeastNote, grFeastDay, GR_GIFT_PAGES } = await import('../../sites/gwh/gr-pages.js');
  const at = s => Date.parse(s);
  assert.equal(grXmasLineOver(at('2026-12-25T21:00:00Z')), false, '25/12 23:00 Athens');
  assert.equal(grXmasLineOver(at('2026-12-25T22:30:00Z')), true, '26/12 00:30 Athens');
  assert.equal(grXmasLineOver(at('2027-01-31T12:00:00Z')), true);
  assert.equal(grXmasLineOver(at('2027-02-01T12:00:00Z')), false);
  const home = '<p class="gwh2-guides"><span data-gwh2="guidesLead">Guides</span> a</p>\n<p class="gwh2-guides"><span data-gwh2="xdLead">Delivery</span> b</p>';
  assert.ok(grGiftLinksOut(home, at('2026-12-20T12:00:00Z')).includes(GR_XMAS_LINE));
  assert.equal(grGiftLinksOut(home, at('2026-12-26T12:00:00Z')).trim(), '');
  assert.deepEqual(grFeastDay('25 Δεκεμβρίου'), { month: 11, day: 25 });
  const page = slug => GR_GIFT_PAGES.find(p => p.slug === slug);
  const xmas = grFeastNote(page('christos'), GR_GIFT_PAGES, at('2026-12-25T08:00:00Z'));
  assert.match(xmas, /Η γιορτή είναι σήμερα: ό,τι παραγγείλεις φτάνει μετά\. Δες στο κατάστημα πότε φτάνει\./);
  assert.match(xmas, /href="\/dora\/stefanos\/"/);
  const after = grFeastNote(page('christos'), GR_GIFT_PAGES, at('2026-12-26T08:00:00Z'));
  assert.match(after, /Η γιορτή ήταν στις 25 Δεκεμβρίου/);
  assert.match(after, /href="\/dora\/stefanos\/"/);
  assert.match(grFeastNote(page('vasilis'), GR_GIFT_PAGES, at('2027-01-02T08:00:00Z')), /href="\/dora\/fotis\/"/);
  assert.equal(grFeastNote(page('vasilis'), GR_GIFT_PAGES, at('2026-12-20T08:00:00Z')), '', 'before the day: nothing');
  assert.ok(!/\/out\/|\/go\//.test(xmas + after));
});

test('L375: every Hub link to a site page carries via=hub, links elsewhere do not change', async () => {
  const { hubVia, hubCardLinks } = await import('../../sites/gwh/worker.js');
  assert.equal(hubVia('https://homegearworld.com/product/x-1'), 'https://homegearworld.com/product/x-1?via=hub');
  assert.equal(hubVia('https://homegearworld.com/?search=a%20b&highlight=1'), 'https://homegearworld.com/?search=a%20b&highlight=1&via=hub', 'the other words keep their encoding');
  assert.equal(hubVia('https://homegearworld.com/p?via=app'), 'https://homegearworld.com/p?via=app');
  assert.equal(hubVia('https://gearworldhub.com/blog/'), 'https://gearworldhub.com/blog/');
  assert.equal(hubVia('https://www.amazon.co.uk/x'), 'https://www.amazon.co.uk/x');
  assert.equal(hubCardLinks('https://technologygearworld.com', { product_url: 'https://technologygearworld.com/product/y-2' }).page_url, 'https://technologygearworld.com/product/y-2?via=hub');
});
