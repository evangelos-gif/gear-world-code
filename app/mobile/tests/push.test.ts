// «Ειδοποιήσεις Gear World» / Gear World push (owner 23/12/2026, version 1.0.9): plain Node tests of the rules
// (push-core.ts), the texts in 12 languages, where the token and the permission may be asked, app.config.js and eas.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import {
  acceptedOnCard, CARD_TOPICS, cardAnswerAfter, cardWanted, parseCardAnswer, PUSH_CARD_KEY,
  bodyKey, cleanTimeZone, cleanTopics, DEFAULT_PUSH, hubAccepted, isExpoToken, needsRegister, parsePushState, PUSH_CHANNELS,
  PUSH_TOPICS, pushCountry, pushHosts, pushPath, pushTarget, pushWanted, REFRESH_MS, REGISTER_URL, registerBody, safePushUrl,
  serializePushState, switchedOn, syncPush, TOPIC_CHANNEL, UNREGISTER_URL, withTopic, type PushDeps, type PushState
} from '../src/lib/push-core.ts';
import { PUSH_KEYS, PUSH_STRINGS } from '../src/i18n/push-strings.ts';
import { LOCALES } from '../src/i18n/core.ts';
import { APP_STRINGS } from '../src/i18n/app-strings.ts';

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const src = (f: string) => read(`../src/${f}`);
const T1 = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
const T2 = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]';
const CTX = { platform: 'android', locale: 'el-GR', country: 'GR', timeZone: 'Europe/Athens', appVersion: '1.0.9' };
const DAY = 24 * 60 * 60 * 1000;

test('push: the four topics, their channels, and the switch is off until the person turns it on', () => {
  assert.deepEqual([...PUSH_TOPICS], ['articles', 'gifts', 'news', 'campaigns']);
  assert.deepEqual(PUSH_CHANNELS, { topics: 'gw-topics', campaigns: 'gw-campaigns' }, 'channel ids never change after release');
  assert.deepEqual(TOPIC_CHANNEL, { articles: 'gw-topics', gifts: 'gw-topics', news: 'gw-topics', campaigns: 'gw-campaigns' });
  assert.equal(DEFAULT_PUSH.on, false, 'off by default');
  assert.equal(parsePushState(null).on, false);
  assert.equal(parsePushState('not json').on, false);
  assert.equal(parsePushState('{"on":"yes"}').on, false, 'only a real true turns it on');
  // Once the switch is on, all four topics are on; each one can be turned off on its own.
  const on = switchedOn(DEFAULT_PUSH);
  assert.deepEqual(on.topics, ['articles', 'gifts', 'news', 'campaigns']);
  assert.deepEqual(switchedOn({ ...DEFAULT_PUSH, topics: [] }).topics, [...PUSH_TOPICS], 'none left: all four again');
  assert.deepEqual(switchedOn({ ...DEFAULT_PUSH, topics: ['news'] }).topics, ['news'], 'the choices made before stay');
  assert.deepEqual(withTopic(on.topics, 'news', false), ['articles', 'gifts', 'campaigns']);
  assert.deepEqual(withTopic(['campaigns'], 'news', true), ['news', 'campaigns'], 'always in the same order');
  assert.deepEqual(cleanTopics(['news', 'news', 'sale', 3, 'articles']), ['articles', 'news']);
  // A stored copy keeps only what is valid.
  const s = parsePushState(JSON.stringify({ on: true, topics: ['gifts', 'x'], token: T1, sent: 'k', sentAt: 5, pending: true, drop: [T2, 'bad', T2], noToken: true }));
  assert.deepEqual(s, { on: true, topics: ['gifts'], token: T1, sent: 'k', sentAt: 5, pending: true, drop: [T2], noToken: true });
  assert.deepEqual(parsePushState(serializePushState(s)), s);
  assert.equal(parsePushState(JSON.stringify({ token: 'ExponentPushToken[x' })).token, '');
  assert.ok(isExpoToken(T1) && isExpoToken('ExpoPushToken[abcdefgh12]') && !isExpoToken('fcm-token') && !isExpoToken(''));
});

test('push: what is sent to the Hub, exactly, with the country chosen in the app (never from the internet address)', () => {
  assert.equal(REGISTER_URL, 'https://gearworldhub.com/api/push/register');
  assert.equal(UNREGISTER_URL, 'https://gearworldhub.com/api/push/unregister');
  const b = registerBody(T1, CTX, ['news', 'articles', 'campaigns', 'gifts']);
  assert.deepEqual(Object.keys(b), ['token', 'platform', 'locale', 'country', 'timeZone', 'topics', 'appVersion']);
  assert.deepEqual(b, { token: T1, platform: 'android', locale: 'el-GR', country: 'GR', timeZone: 'Europe/Athens',
    topics: ['articles', 'gifts', 'news', 'campaigns'], appVersion: '1.0.9' });
  assert.equal(registerBody(T1, { ...CTX, platform: 'ios' }, []).platform, 'ios');
  assert.equal(registerBody(T1, { ...CTX, platform: 'web' }, []).platform, 'android');
  assert.equal(registerBody(T1, { ...CTX, locale: 'pl-PL' }, []).locale, 'pl-PL', 'the 12 languages of the app, Polish too');
  assert.equal(registerBody(T1, { ...CTX, locale: 'xx' }, []).locale, 'en-GB');
  assert.equal(registerBody(T1, { ...CTX, timeZone: 'Europe/London; drop' }, []).timeZone, '');
  assert.equal(registerBody(T1, { ...CTX, appVersion: 'bad version' }, []).appVersion, '');
  assert.equal(registerBody(T1, { ...CTX, country: 'gr' }, []).country, '', 'already a country code from pushCountry');
  // The chosen delivery country wins; on "Automatic" the phone's region; else nothing.
  assert.equal(pushCountry('DE', 'GB'), 'DE', 'a country of the iPhone list (1.0.7)');
  assert.equal(pushCountry('', 'gb'), 'GB');
  assert.equal(pushCountry('', 'FR'), 'FR');
  assert.equal(pushCountry('XX', 'de'), 'DE', 'not a country of the app: the phone region');
  assert.equal(pushCountry('', ''), '');
  assert.equal(pushCountry(undefined, null), '');
  assert.equal(cleanTimeZone('America/Argentina/Buenos_Aires'), 'America/Argentina/Buenos_Aires');
  assert.equal(cleanTimeZone('Etc/GMT+2'), 'Etc/GMT+2');
  assert.equal(cleanTimeZone(''), '');
  // The app never works out a country from the network: no IP lookups, no country headers read, in the push files.
  for (const f of ['lib/push.ts', 'lib/push-core.ts']) {
    assert.doesNotMatch(src(f), /ipapi|ipinfo|geoip|cf-ipcountry|country_code|\/api\/geo|getCurrentPosition|expo-location/i, f);
  }
  assert.match(src('lib/push.ts'), /country: pushCountry\(hint\.country !== undefined \? hint\.country : deliveryCountry\(\), phoneRegion\(\)\)/);
  assert.match(src('lib/push.ts'), /locale: hint\.locale \?\? await storedLocale\(\)/);
});

test('push: when to register again', () => {
  const body = registerBody(T1, CTX, [...PUSH_TOPICS]);
  const now = 1_800_000_000_000;
  const done: PushState = { ...switchedOn(DEFAULT_PUSH), token: T1, sent: bodyKey(body), sentAt: now - DAY };
  assert.equal(needsRegister(done, body, now), false, 'nothing changed: nothing sent');
  for (const changed of [
    registerBody(T2, CTX, [...PUSH_TOPICS]),
    registerBody(T1, { ...CTX, locale: 'en-GB' }, [...PUSH_TOPICS]),
    registerBody(T1, { ...CTX, country: 'CY' }, [...PUSH_TOPICS]),
    registerBody(T1, { ...CTX, timeZone: 'Europe/Nicosia' }, [...PUSH_TOPICS]),
    registerBody(T1, { ...CTX, appVersion: '1.0.10' }, [...PUSH_TOPICS]),
    registerBody(T1, CTX, ['articles', 'gifts', 'campaigns'])
  ]) assert.equal(needsRegister(done, changed, now), true, JSON.stringify(changed));
  assert.equal(needsRegister({ ...done, pending: true }, body, now), true, 'a failed try is tried again');
  assert.equal(needsRegister(done, body, done.sentAt + REFRESH_MS), true, 'after 30 days the Hub hears again');
  assert.equal(needsRegister(done, body, done.sentAt - 1), true, 'a clock set back');
  assert.equal(pushWanted({ on: true, topics: ['news'] }, true), true);
  assert.equal(pushWanted({ on: true, topics: [] }, true), false, 'no topic left: the Hub forgets the phone');
  assert.equal(pushWanted({ on: true, topics: ['news'] }, false), false);
  assert.equal(pushWanted({ on: false, topics: ['news'] }, true), false);
});

test('push: only a 2xx JSON "ok": true counts; the 404 of today, an HTML page or a busy answer are "not yet"', () => {
  assert.equal(hubAccepted(200, '{"ok":true}'), true);
  assert.equal(hubAccepted(201, '{"ok":true,"id":1}'), true);
  assert.equal(hubAccepted(404, '{"ok":true}'), false);
  assert.equal(hubAccepted(404, 'Not found'), false);
  assert.equal(hubAccepted(200, '<!DOCTYPE html><html>'), false, 'a page of the Hub is not an answer');
  assert.equal(hubAccepted(200, '{"ok":false,"error":"bad"}'), false);
  assert.equal(hubAccepted(204, ''), false);
  assert.equal(hubAccepted(503, '{"ok":false,"error":"busy"}'), false);
});

/** A phone and a Hub in memory: every call is counted. */
function fakePhone(o: { state?: Partial<PushState>; allowed?: boolean; token?: string | Error; hub?: (url: string, body: object) => boolean; now?: number } = {}) {
  const log: string[] = [];
  const posts: { url: string; body: object }[] = [];
  let stored: PushState = { ...DEFAULT_PUSH, ...(o.state ?? {}) };
  const phone = {
    log, posts,
    get stored() { return stored; },
    set: (p: Partial<PushState>) => { stored = { ...stored, ...p }; },
    allowed: o.allowed ?? true,
    token: o.token ?? T1,
    hub: o.hub ?? (() => true),
    now: o.now ?? 1_800_000_000_000,
    deps: null as unknown as PushDeps
  };
  phone.deps = {
    read: async () => parsePushState(serializePushState(stored)),
    write: async s => { log.push('write'); stored = s; },
    allowed: async () => { log.push('allowed'); return phone.allowed; },
    token: async () => {
      log.push('token');
      if (phone.token instanceof Error) throw phone.token;
      return phone.token;
    },
    post: async (url, body) => { log.push(url === REGISTER_URL ? 'register' : 'unregister'); posts.push({ url, body }); return phone.hub(url, body); },
    stopTokenRefresh: async () => { log.push('stopTokenRefresh'); },
    context: async () => CTX,
    now: () => phone.now
  };
  return phone;
}

test('push: switch off (the default): no permission look, no token, nothing sent', async () => {
  const p = fakePhone();
  const s = await syncPush(p.deps);
  assert.deepEqual(p.log, [], 'a phone that never turned it on asks nothing and sends nothing');
  assert.equal(s.on, false);
});

test('push: switch on: one register with the exact request, then nothing until something changes', async () => {
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH) });
  let s = await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed', 'token', 'register', 'write']);
  assert.deepEqual(p.posts, [{ url: REGISTER_URL, body: registerBody(T1, CTX, [...PUSH_TOPICS]) }]);
  assert.deepEqual((p.posts[0].body as { topics: string[] }).topics, ['articles', 'gifts', 'news', 'campaigns'], 'news is sent too');
  assert.equal(s.token, T1);
  assert.equal(s.pending, false);
  // The next start: the token is compared, nothing changed, nothing sent.
  p.log.length = 0;
  s = await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed', 'token']);
  // A topic turned off: registered again with the new topics.
  p.set({ topics: withTopic(s.topics, 'news', false) });
  p.log.length = 0;
  await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed', 'token', 'register', 'write']);
  assert.deepEqual((p.posts.at(-1)!.body as { topics: string[] }).topics, ['articles', 'gifts', 'campaigns']);
});

test('push: the Hub is not there yet (404): pending, one try per start, never a loop, and fine once it is there', async () => {
  let up = false;
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH), hub: () => up });
  let s = await syncPush(p.deps);
  assert.equal(s.pending, true);
  assert.equal(s.sent, '');
  assert.equal(p.posts.length, 1, 'one request, no second try now');
  s = await syncPush(p.deps);
  assert.equal(p.posts.length, 2, 'the next start tries once more');
  assert.equal(s.pending, true);
  up = true;
  s = await syncPush(p.deps);
  assert.equal(p.posts.length, 3);
  assert.equal(s.pending, false);
  await syncPush(p.deps);
  assert.equal(p.posts.length, 3, 'registered: quiet');
});

test('push: no token (no internet, or no Google Play services): quiet, a note in Settings, tried at the next start', async () => {
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH), token: new Error('SERVICE_NOT_AVAILABLE') });
  let s = await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed', 'token', 'write']);
  assert.equal(s.noToken, true);
  assert.equal(s.pending, true);
  assert.equal(p.posts.length, 0, 'nothing sent without a token');
  p.token = 'garbage';
  s = await syncPush(p.deps);
  assert.equal(s.noToken, true, 'a token that is not an Expo token is no token');
  p.token = T1;
  s = await syncPush(p.deps);
  assert.equal(s.noToken, false);
  assert.equal(s.token, T1);
  assert.equal(p.posts.length, 1);
});

test('push: notifications not allowed on the phone: no token, nothing registered; the Hub forgets a token it had', async () => {
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH), allowed: false });
  await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed'], 'no token without the permission');
  p.allowed = true;
  await syncPush(p.deps);
  assert.equal(p.stored.token, T1);
  p.allowed = false;
  p.log.length = 0;
  const s = await syncPush(p.deps);
  assert.deepEqual(p.log, ['allowed', 'stopTokenRefresh', 'unregister', 'write']);
  assert.deepEqual(p.posts.at(-1), { url: UNREGISTER_URL, body: { token: T1 } });
  assert.equal(s.token, '');
});

test('push: switch off: unregister and the token is dropped; a failed unregister is tried at the next start', async () => {
  let up = true;
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH), hub: () => up });
  await syncPush(p.deps);
  up = false;
  p.set({ on: false });
  p.log.length = 0;
  let s = await syncPush(p.deps);
  assert.deepEqual(p.log, ['stopTokenRefresh', 'unregister', 'write'], 'switched off: the token refresh stops; never a token or a permission look');
  assert.deepEqual(p.posts.at(-1), { url: UNREGISTER_URL, body: { token: T1 } });
  assert.equal(s.token, '', 'the stored token is dropped');
  assert.equal(s.sent, '');
  assert.deepEqual(s.drop, [T1], 'kept only to be forgotten by the Hub');
  assert.equal(s.pending, true);
  up = true;
  s = await syncPush(p.deps);
  assert.deepEqual(s.drop, []);
  assert.equal(s.pending, false);
  p.log.length = 0;
  await syncPush(p.deps);
  assert.deepEqual(p.log, [], 'off and forgotten: nothing more');
  // No topic left with the switch on: the same as off.
  const q = fakePhone({ state: { ...switchedOn(DEFAULT_PUSH), token: T1, sent: 'x', sentAt: 1 } });
  q.set({ topics: [] });
  await syncPush(q.deps);
  assert.deepEqual(q.log, ['stopTokenRefresh', 'unregister', 'write']);
});

test('push: a new token from the phone: the new one is registered first, then the Hub forgets the old one', async () => {
  const p = fakePhone({ state: switchedOn(DEFAULT_PUSH) });
  await syncPush(p.deps);
  p.token = T2;
  const s = await syncPush(p.deps);
  assert.deepEqual(p.posts.slice(1).map(x => [x.url, (x.body as { token: string }).token]), [[REGISTER_URL, T2], [UNREGISTER_URL, T1]]);
  assert.equal(s.token, T2);
  assert.deepEqual(s.drop, []);
});

test('push taps: an app screen, our own website, or Home; never a retailer, never /out/ or /go/', () => {
  // data.path: the app's own screens.
  assert.deepEqual(pushPath('/search?q=%CF%84%CF%81%CF%85%CF%80%CE%AC%CE%BD%CE%B9'), { kind: 'search', q: 'τρυπάνι' });
  assert.deepEqual(pushPath('/search?q=drill+bits'), { kind: 'search', q: 'drill bits' });
  assert.equal(pushPath('/search?q=a'), null, 'too short a search');
  assert.deepEqual(pushPath('/'), { kind: 'home' });
  assert.deepEqual(pushPath('/world/tgw?category=laptops'), { kind: 'world', key: 'TGW', category: 'laptops' });
  assert.deepEqual(pushPath('/world/TGW?category=<b>'), { kind: 'world', key: 'TGW', category: '' });
  assert.deepEqual(pushPath('/remind'), { kind: 'screen', pathname: '/remind' });
  assert.deepEqual(pushPath('/search-alerts/'), { kind: 'screen', pathname: '/search-alerts' });
  for (const bad of ['/product?key=CGW:1', '//evil.com/x', 'https://gearworldhub.com/', '/out/123', '/go/x', '/unknown', 'search', '/settings\\x', 7, null]) {
    assert.equal(pushPath(bad), null, String(bad));
  }
  // data.url: https on our own websites only.
  const hosts = pushHosts();
  for (const h of ['gearworldhub.com', 'gearworld.gr', 'megastoresgearworld.com', 'technologygearworld.com', 'petsgearworld.com', 'constructiongearworld.com']) {
    assert.ok(hosts.has(h), h);
  }
  for (const ok of ['https://gearworldhub.com/blog/christmas/', 'https://gearworld.gr/blog/?utm_source=app&utm_medium=push',
    'https://www.gearworldhub.com/', 'https://technologygearworld.com/category/laptops', 'https://gearworldhub.com/output-guide/',
    'https://gearworldhub.com/gone/']) assert.equal(safePushUrl(ok, hosts), ok, ok);
  for (const bad of ['http://gearworldhub.com/', 'https://gearworldhub.com/out/123', 'https://cargearworld.com/go/abc',
    'https://cargearworld.com/OUT/1', 'https://cargearworld.com//out/1', 'https://cargearworld.com/%6Fut/1', 'https://cargearworld.com/%256Fut/1',
    'https://cargearworld.com/go', 'https://cargearworld.com/out?x=1', 'https://www.amazon.co.uk/dp/B0', 'https://www.awin1.com/cread.php?a=1',
    'https://gearworldhub.com.evil.com/', 'https://gearworldhub.com@evil.com/', 'https://gearworldhub.com:8443/', 'https://evilgearworldhub.com/',
    'javascript:alert(1)', 'https://gearworldhub.com/a b', 'https://gearworldhub.com/%E0%A4%A', '', 12]) {
    assert.equal(safePushUrl(bad, hosts), null, String(bad));
  }
  assert.ok(pushHosts(['newgearworld.com']).has('newgearworld.com'), "a site from the Hub's list");
  assert.ok(!pushHosts(['not a host']).has('not a host'));
  // pushTarget: path first, then url, else Home.
  assert.deepEqual(pushTarget({ kind: 'push', path: '/search?q=drill', url: 'https://gearworldhub.com/' }), { kind: 'search', q: 'drill' });
  assert.deepEqual(pushTarget({ kind: 'push', url: 'https://gearworldhub.com/blog/' }), { kind: 'url', url: 'https://gearworldhub.com/blog/' });
  assert.deepEqual(pushTarget({ kind: 'push', url: 'https://www.amazon.co.uk/dp/B0' }), { kind: 'home' });
  assert.deepEqual(pushTarget({ kind: 'push', path: '/out/1', url: 'https://kidsgearworld.com/out/9' }), { kind: 'home' });
  assert.deepEqual(pushTarget({ kind: 'push' }), { kind: 'home' });
  assert.deepEqual(pushTarget(null), { kind: 'home' });
  assert.deepEqual(pushTarget({ url: 'https://newgearworld.com/x' }, ['newgearworld.com']), { kind: 'url', url: 'https://newgearworld.com/x' });
  // The tap handler of the app uses these, next to «Ψάξε για μένα», and opens links only through openInBrowser.
  const layout = src('app/_layout.tsx');
  assert.match(layout, /if \(data\?\.kind === 'push'\) \{\s*openPushTarget\(pushTarget\(data, domains\.current\)\);/);
  assert.ok(layout.indexOf("data?.kind === 'push'") < layout.indexOf("data?.kind === 'search-alert'"));
  assert.match(layout, /case 'url': void openInBrowser\(t\.url\); return;/);
  assert.match(layout, /default: router\.navigate\('\/'\);/);
  assert.doesNotMatch(layout.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /outUrl|\/out\//, 'the code never builds a retailer link');
});

test('push texts: every key in all 12 languages, the same placeholders, Greek and English as decided', () => {
  assert.deepEqual(Object.keys(PUSH_STRINGS).sort(), LOCALES.map(l => l.code).sort());
  const vars = (s: string) => (s.match(/\{[A-Za-z]+\}/g) ?? []).sort().join(',');
  for (const [loc, texts] of Object.entries(PUSH_STRINGS)) {
    assert.deepEqual(Object.keys(texts).sort(), [...PUSH_KEYS].sort(), `${loc}: every key, no extra`);
    for (const k of PUSH_KEYS) {
      const v = texts[k];
      assert.ok(typeof v === 'string' && v.trim().length > 0, `${loc} ${k}`);
      assert.equal(vars(v), vars(PUSH_STRINGS['en-GB'][k]), `${loc} ${k}: the same {…} as English`);
    }
    // The consent names every kind of message (ideas, campaigns, news and greetings) and how to stop them.
    assert.ok(texts.pushConsent.length > 80, `${loc}: a real consent text`);
    assert.match(texts.pushConsent, /Gear World/);
    if (loc !== 'en-GB') {
      for (const k of ['pushTopicNews', 'pushTopicNewsHint', 'pushConsent'] as const) assert.notEqual(texts[k], PUSH_STRINGS['en-GB'][k], `${loc} ${k}: translated`);
    }
  }
  const el = PUSH_STRINGS['el-GR'];
  const en = PUSH_STRINGS['en-GB'];
  assert.equal(el.pushTitle, 'Ειδοποιήσεις Gear World');
  assert.equal(el.pushTopicArticles, 'Νέα άρθρα και οδηγοί');
  assert.equal(el.pushTopicGifts, 'Ιδέες πριν από γιορτές');
  assert.equal(el.pushTopicCampaigns, 'Καμπάνιες της εβδομάδας');
  assert.equal(el.pushTopicNews, 'Νέα και ευχές από το Gear World');
  assert.equal(el.pushChannelTopics, 'Άρθρα και ιδέες');
  assert.equal(el.pushChannelCampaigns, 'Καμπάνιες Gear World');
  assert.equal(en.pushTopicNews, 'News & greetings from Gear World');
  assert.equal(en.pushChannelTopics, 'Articles & ideas');
  assert.equal(en.pushChannelCampaigns, 'Gear World campaigns');
  assert.match(el.pushConsent, /ιδέες.*καμπάνιες.*νέα και ευχές/);
  assert.match(el.pushConsent, /μόνο όσο ο διακόπτης είναι ανοιχτός/);
  assert.match(el.pushConsent, /να τις κλείσετε εδώ όποτε θέλετε/);
  assert.match(en.pushConsent, /ideas.*campaigns, news and greetings/);
  assert.match(en.pushConsent, /only while this switch is on/);
  assert.match(en.pushConsent, /turn them off here at any time/);
  // Greek: the formal «σας», never the informal; a website is «ιστοσελίδα», never «site» or «κόσμος».
  for (const v of Object.values(el)) {
    assert.doesNotMatch(v, /(?<!\p{L})(?:σου|σένα|πάτα|δες|άνοιξε)(?!\p{L})/u, `formal Greek: ${v}`);
    assert.doesNotMatch(v, /(?<!\p{L})sites?(?!\p{L})|[κΚ]όσμ/u, v);
  }
  assert.match(el.pushConsent, /σας/);
  // Registered with the other texts of the app.
  const index = src('i18n/index.tsx');
  assert.match(index, /import \{ PUSH_STRINGS, type PushKey \} from '\.\/push-strings';/);
  assert.match(index, /\| PushKey \|/);
  assert.match(index, /\.\.\.\(PUSH_STRINGS\[code\] \?\? \{\}\)/);
});

test('push texts: no selling words in any of the 12 languages (L107: shop, cart, buy now, sale, official, partner, % off…)', () => {
  const BAD = new RegExp([
    // English and the owner's list
    String.raw`\bshops?\b`, 'shopping', String.raw`\bcart\b`, 'basket', 'checkout', String.raw`buy\s*now`, 'UK retailers', String.raw`save\s*\d+\s*%`,
    'was\\s*£', 'official', 'partner', String.raw`\bsale\b`, 'lowest price', String.raw`%\s*off`, String.raw`-\s*\d+\s*%`, '%', '£', '€', String.raw`\$`,
    'deal', 'discount', 'bargain', 'cheapest',
    // Greek
    'αγόρασε', 'αγοράστε', 'καλάθι', 'κατάστημα', 'επίσημ', 'συνεργάτ', 'έκπτωσ', 'προσφορ', 'χαμηλότερη τιμή', 'φθηνότερ', 'sites?',
    // German
    'Laden', 'Shop', 'Warenkorb', 'jetzt kaufen', 'Ausverkauf', 'Rabatt', 'Angebot', 'offiziell', 'Partner', 'niedrigster Preis', 'günstigst',
    // French
    'boutique', 'magasin', 'panier', 'achetez', 'acheter maintenant', 'soldes', 'promo', 'réduction', 'officiel', 'partenaire', 'prix le plus bas',
    // Italian
    'negozi', 'carrello', 'compra ora', 'acquista', 'saldi', 'sconto', 'offert', 'ufficial', 'prezzo più basso',
    // Spanish
    'tienda', 'carrito', 'compra ahora', 'cómpralo', 'rebajas', 'descuento', 'oferta', 'oficial', 'socio', 'precio más bajo',
    // Portuguese
    'loja', 'carrinho', 'compre já', 'compre agora', 'saldos', 'promoç', 'desconto', 'parceir', 'preço mais baixo',
    // Dutch
    'winkel', 'koop nu', 'uitverkoop', 'korting', 'aanbieding', 'officieel', 'laagste prijs',
    // Albanian
    'dyqan', 'shport', 'bli tani', 'ulje', 'zbritje', 'ofert', 'zyrtar', 'partner', 'çmimi më i ulët',
    // Romanian
    'magazin', 'coș', 'cumpără acum', 'reducer', 'ofert', 'oficial', 'partener', 'cel mai mic preț',
    // Russian
    'магазин', 'корзин', 'купить', 'купите', 'распродаж', 'скидк', 'акци', 'официальн', 'партнёр', 'партнер', 'самая низкая цена',
    // Polish
    'sklep', 'koszyk', 'kup teraz', 'kupuj', 'wyprzedaż', 'promocj', 'rabat', 'zniżk', 'oficjaln', 'partner', 'najniższa cena'
  ].join('|'), 'iu');
  for (const [loc, texts] of Object.entries(PUSH_STRINGS)) {
    for (const [k, v] of Object.entries(texts)) {
      const text = v.replace(/\bGear World\b/g, '');
      assert.doesNotMatch(text, BAD, `${loc} ${k}: ${v}`);
    }
  }
});

test('push: the token is asked only in lib/push.ts, only after the switch; the permission only from that switch', () => {
  const all: string[] = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(String)
    .filter(f => /\.tsx?$/.test(f)).map(f => f.replace(/\\/g, '/'));
  const withToken = all.filter(f => /getExpoPushTokenAsync|getDevicePushTokenAsync|addPushTokenListener/.test(src(f)));
  assert.deepEqual(withToken, ['lib/push.ts'], 'token calls only in the push module');
  const push = src('lib/push.ts');
  // The token: one place asks Google/Apple and Expo (expoToken), reached only from syncPush's token step, which
  // syncPush calls only while the switch is on and notifications are allowed (tested above with the fake phone).
  assert.equal((push.match(/Notifications\.getDevicePushTokenAsync\(/g) ?? []).length, 1);
  assert.equal((push.match(/Notifications\.getExpoPushTokenAsync\(/g) ?? []).length, 1);
  assert.equal((push.match(/expoToken\(\)/g) ?? []).length, 2, 'defined once, called once');
  assert.match(push, /token: async \(\) => \{\s*await ensurePushChannels\([^)]*\)\);\s*return withTimeout\(expoToken\(\), TOKEN_TIMEOUT_MS\);/,
    'the two channels exist before a token is asked for');
  assert.match(push, /getExpoPushTokenAsync\(\{ projectId: id, devicePushToken: device \}\)/);
  assert.match(push, /Constants\.expoConfig\?\.extra\?\.eas\?\.projectId \?\? Constants\.easConfig\?\.projectId/, 'projectId from the config');
  const core = src('lib/push-core.ts');
  assert.match(core, /if \(pushWanted\(s, s\.on && s\.topics\.length > 0 \? await d\.allowed\(\) : false\)\) \{\s*let token = '';\s*try \{ token = await d\.token\(\);/);
  assert.equal((core.match(/d\.token\(\)/g) ?? []).length, 1);
  // A new token from the phone is used only while the switch is on, and never asks for one itself (no loop).
  assert.match(push, /addPushTokenListener\(device => \{[\s\S]*?if \(!s\.on\) return;[\s\S]*?\}\)\);/);
  assert.doesNotMatch(push.slice(push.indexOf('addPushTokenListener(')), /getDevicePushTokenAsync|getExpoPushTokenAsync/);
  // The permission question: once in push.ts, inside turnPushOn, after the channels; turnPushOn only from the card's
  // yes and the Settings switch.
  assert.equal((push.match(/requestPermissionsAsync\(/g) ?? []).length, 1);
  const on = push.slice(push.indexOf('export async function turnPushOn'), push.indexOf('export async function turnPushOff'));
  assert.match(on, /await ensurePushChannels\(hint\.locale\);[\s\S]*?Notifications\.requestPermissionsAsync\(\)/);
  assert.match(on, /requestPermissionsAsync/);
  assert.deepEqual(all.filter(f => /turnPushOn\(/.test(src(f))).map(f => f.replace(/\\/g, '/')).sort(),
    ['components/push-card.tsx', 'components/push-settings.tsx', 'lib/push.ts']);
  const card = src('components/push-settings.tsx');
  assert.match(card, /if \(on\) \{[\s\S]*?const r = await turnPushOn\(hint\);/);
  assert.doesNotMatch(card, /requestPermissionsAsync|allowNotifications|getExpoPushTokenAsync/);
  assert.doesNotMatch(src('app/_layout.tsx'), /turnPushOn|requestPermissionsAsync|allowNotifications/, 'nothing is asked at start');
  // Two new channels, the old ones unchanged.
  assert.match(push, /setNotificationChannelAsync\(PUSH_CHANNELS\.topics, \{\s*name: translate\(locale, 'pushChannelTopics'\),\s*importance: Notifications\.AndroidImportance\.DEFAULT/);
  assert.match(push, /setNotificationChannelAsync\(PUSH_CHANNELS\.campaigns, \{\s*name: translate\(locale, 'pushChannelCampaigns'\),\s*importance: Notifications\.AndroidImportance\.LOW/);
  assert.match(src('lib/notify.ts'), /export const ALERT_CHANNEL = 'price-alerts';/);
  assert.match(src('lib/remind-notify.ts'), /export const REMIND_CHANNEL = 'reminders';/);
  assert.match(src('lib/search-alert-notify.ts'), /export const SEARCH_CHANNEL = 'search-alerts';/);
  // At start: one sync with the language and country of the app, and the token listener.
  const layout = src('app/_layout.tsx');
  assert.match(layout, /<PlanReminders \/>\s*<SyncPush \/>/);
  assert.match(layout, /void syncPushNow\(\{ locale, country \}\);\s*\}, \[locale, country, ready, settingsReady\]\);/);
  // No Expo project id, key or token written in the code.
  for (const f of all) assert.doesNotMatch(src(f), /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, `${f}: no UUID`);
});

test('push settings: the consent words first, the switch off by default, four topics, the blocked note, theme colours only', () => {
  const card = src('components/push-settings.tsx');
  const consent = card.indexOf("t('pushConsent')");
  const master = card.indexOf("label={t('pushMaster')}");
  assert.ok(consent > 0 && master > consent, 'the consent words come before the switch (Apple 4.5.4)');
  assert.match(card, /value=\{state\.on\}/);
  assert.match(card, /\{state\.on \? PUSH_TOPICS\.map\(name => \(/, 'the topics show once the switch is on');
  assert.match(card, /news: \{ label: 'pushTopicNews', hint: 'pushTopicNewsHint' \}/);
  assert.match(card, /const blocked = state\.on && !permission\.granted;/);
  assert.match(card, /t\('alertsOff'\)[\s\S]*?t\('openSettings'\)[\s\S]*?Linking\.openSettings\(\)/, 'the existing texts and button');
  assert.match(card, /t\('pushNoToken'\)[\s\S]*?Platform\.OS === 'android' \? <Txt v="small">\{t\('pushNoPlay'\)\}/);
  assert.match(card, /themed\(C => StyleSheet\.create/);
  assert.doesNotMatch(card, /#[0-9a-f]{3,8}\b|rgba?\(|\b(red|green)\b/i, 'colours come from the theme (the owner is colour-blind)');
  assert.match(card, /trackColor=\{\{ false: C\.faint, true: C\.goldFill \}\}/);
  const settings = src('app/(tabs)/settings.tsx');
  assert.match(settings, /router\.push\('\/search-alerts'\)[\s\S]*?<PushSettings \/>[\s\S]*?t\('legal'\)/, 'after «Ψάξε για μένα», before the legal pages');
});

test('app.config.js: never throws on a PC, needs the Firebase file only for Android on EAS, never changes the version', () => {
  const require = createRequire(import.meta.url);
  const make = require('../app.config.js') as (a: { config: Record<string, unknown> }) => Record<string, unknown>;
  const base = JSON.parse(read('../app.json')).expo;
  const keys = ['GOOGLE_SERVICES_JSON', 'EAS_BUILD', 'EAS_BUILD_PLATFORM'] as const;
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  const run = (env: Partial<Record<(typeof keys)[number], string>>) => {
    for (const k of keys) delete process.env[k];
    Object.assign(process.env, env);
    try { return make({ config: structuredClone(base) }); } finally {
      for (const k of keys) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    }
  };
  try {
    const pc = run({});
    assert.deepEqual(pc, base, 'on a PC (expo start, export, eas update) app.json comes through unchanged');
    assert.equal((pc.android as Record<string, unknown>).googleServicesFile, undefined);
    assert.throws(() => run({ EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'android' }), /GOOGLE_SERVICES_JSON missing/);
    // The iPhone build (iOS 1.0.9, 30/12/2026): no Firebase file (push goes through Apple), and still no remote updates
    // (Apple 5.6, 1.0.4): only `updates` differs from app.json.
    const ios = run({ EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'ios' });
    assert.equal((ios.android as Record<string, unknown>).googleServicesFile, undefined, 'the iPhone build needs no Firebase file');
    assert.deepEqual(ios.updates, { ...(base.updates as Record<string, unknown>), enabled: false, checkAutomatically: 'NEVER' });
    assert.deepEqual({ ...ios, updates: base.updates }, base, 'nothing else changes on the iPhone');
    assert.deepEqual(run({ EAS_BUILD_PLATFORM: 'android' }), base, 'not on EAS: no throw');
    const eas = run({ EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'android', GOOGLE_SERVICES_JSON: '/home/expo/workingdir/gs.json' });
    assert.equal((eas.android as Record<string, unknown>).googleServicesFile, '/home/expo/workingdir/gs.json');
    assert.equal((eas.android as Record<string, unknown>).package, 'com.gearworldhub.app');
    for (const c of [pc, eas, run({ GOOGLE_SERVICES_JSON: 'x.json' })]) {
      assert.equal(c.version, '1.0.9', 'the version never depends on an environment variable');
      assert.deepEqual(c.runtimeVersion, { policy: 'appVersion' });
      assert.deepEqual(c.plugins, base.plugins);
    }
  } finally {
    for (const k of keys) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
  const code = read('../app.config.js').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /version/i, 'the code never sets a version or runtimeVersion');
  assert.doesNotMatch(code, /projectId|owner|slug/, 'everything else comes from app.json as it is');
  // `updates` only to switch them off on the iPhone build (Apple 5.6, 1.0.4), never for Android or a PC.
  assert.match(code, /platform === 'ios'\) \{\s*return \{ \.\.\.config, updates: \{ \.\.\.\(config\.updates \|\| \{\}\), enabled: false, checkAutomatically: 'NEVER' \} \};/);
  assert.equal((code.match(/updates/g) || []).length, 2, 'updates appears only in the iPhone line');
});

test('eas.json and the repo: each build profile has its EAS environment; Firebase files are never committed', () => {
  const eas = JSON.parse(read('../eas.json'));
  assert.equal(eas.build.production.environment, 'production');
  assert.equal(eas.build.preview.environment, 'preview');
  assert.equal(eas.build.production.channel, 'production');
  assert.equal(eas.build.preview.channel, 'preview');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.deepEqual(eas.submit.production.ios, { appName: 'Gear World', language: 'en-GB', sku: 'gear-world-app' });
  const ignore = read('../.gitignore').split(/\r?\n/);
  assert.ok(ignore.includes('google-services.json') && ignore.includes('gw-fcm-v1-key.json'));
  assert.ok(!existsSync(new URL('../google-services.json', import.meta.url)) && !existsSync(new URL('../gw-fcm-v1-key.json', import.meta.url)));
  // No new native package for push: expo-notifications was already there.
  const pkg = JSON.parse(read('../package.json'));
  assert.ok(pkg.dependencies['expo-notifications'] && pkg.dependencies['expo-constants']);
  assert.equal(pkg.dependencies['@react-native-firebase/app'], undefined);
  assert.equal(pkg.dependencies['@react-native-firebase/messaging'], undefined);
});

test('Firebase stays quiet until the switch: no token at start (auto-init off), no Analytics; plugin in app.json', async () => {
  const require = createRequire(import.meta.url);
  const plugin = require('../plugins/firebase-no-auto-init.js') as ((c: Record<string, unknown>) => Record<string, unknown>) & {
    applyMetaData: (m: unknown) => { manifest: { application: { 'meta-data': { $: Record<string, string> }[] }[] } };
    META: Record<string, string>;
  };
  assert.deepEqual(plugin.META, {
    firebase_messaging_auto_init_enabled: 'false',
    firebase_analytics_collection_enabled: 'false',
    firebase_analytics_collection_deactivated: 'true'
  });
  // On a manifest that already has other meta-data, and one of ours with the wrong value: ours win, nothing else changes.
  const manifest = { manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' }, 'meta-data': [
    { $: { 'android:name': 'expo.modules.updates.ENABLED', 'android:value': 'true' } },
    { $: { 'android:name': 'firebase_messaging_auto_init_enabled', 'android:value': 'true' } }
  ] }] } };
  const meta = plugin.applyMetaData(manifest).manifest.application[0]['meta-data'];
  const value = (name: string) => meta.filter(m => m.$['android:name'] === name).map(m => m.$['android:value']);
  assert.deepEqual(value('firebase_messaging_auto_init_enabled'), ['false'], 'once, and false');
  assert.deepEqual(value('firebase_analytics_collection_enabled'), ['false']);
  assert.deepEqual(value('firebase_analytics_collection_deactivated'), ['true']);
  assert.deepEqual(value('expo.modules.updates.ENABLED'), ['true'], 'the other meta-data stay');
  assert.equal(meta.length, 4);
  // As an Expo plugin: it adds an Android manifest step.
  const withMods = plugin({ name: 'x', slug: 'x' }) as { mods?: { android?: { manifest?: unknown } } };
  assert.equal(typeof withMods.mods?.android?.manifest, 'function');
  // Registered in app.json after expo-notifications, and it comes through app.config.js on EAS too.
  const app = JSON.parse(read('../app.json')).expo;
  const names = app.plugins.map((p: unknown) => (Array.isArray(p) ? p[0] : p));
  assert.ok(names.includes('./plugins/firebase-no-auto-init'));
  assert.ok(names.indexOf('./plugins/firebase-no-auto-init') > names.indexOf('expo-notifications'));
  const make = require('../app.config.js') as (a: { config: Record<string, unknown> }) => { plugins: unknown[] };
  assert.ok(make({ config: structuredClone(app) }).plugins.includes('./plugins/firebase-no-auto-init'));
  // After switching off, Expo's own token refresh at every start is turned off again (push.ts), so nothing asks
  // Google or Apple for a token until the switch is on again; only push.ts does this.
  const push = src('lib/push.ts');
  assert.match(push, /stopTokenRefresh: async \(\) => \{[\s\S]*?sessionToken = '';\s*await Notifications\.setAutoServerRegistrationEnabledAsync\(false\)/);
  assert.match(src('lib/push-core.ts'), /if \(s\.token \|\| s\.drop\.length\) await d\.stopTokenRefresh\(\);/);
  const all: string[] = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(String).filter(f => /\.tsx?$/.test(f));
  assert.deepEqual(all.filter(f => /setAutoServerRegistrationEnabledAsync|unregisterForNotificationsAsync/.test(src(f))).map(f => f.replace(/\\/g, '/')), ['lib/push.ts']);
});

// «προρυθμισμένο» (owner 23/12/2026): the one-time card on Home, with the four topics already on.
test('push card: shows once per install while unanswered and off; the topics start on; «Όχι τώρα» stays', () => {
  assert.equal(PUSH_CARD_KEY, 'gw-push-card-v1');
  assert.deepEqual([...CARD_TOPICS], ['articles', 'gifts', 'news', 'campaigns'], 'all four on (pre-set)');
  // When it shows: never answered, the switch off, a real build (not the web, not Expo Go), not the screenshots build.
  assert.equal(cardWanted('', DEFAULT_PUSH, true), true, 'the first opening of 1.0.9 (installed or updated)');
  assert.equal(cardWanted('no', DEFAULT_PUSH, true), false, '«Όχι τώρα» or closed: never again by itself');
  assert.equal(cardWanted('yes', DEFAULT_PUSH, true), false, 'answered yes: never again');
  assert.equal(cardWanted('', switchedOn(DEFAULT_PUSH), true), false, 'already on from Settings: no card');
  assert.equal(cardWanted('', DEFAULT_PUSH, false), false, 'no push here (web, Expo Go)');
  assert.equal(cardWanted('', DEFAULT_PUSH, true, true), false, 'never in the store screenshots');
  assert.equal(parseCardAnswer('no'), 'no');
  assert.equal(parseCardAnswer('yes'), 'yes');
  assert.equal(parseCardAnswer(null), '');
  assert.equal(parseCardAnswer('maybe'), '');
  // The first answer stays: «Όχι τώρα» then the Settings switch on is still "answered", and the card does not return.
  assert.equal(cardAnswerAfter('', false), 'no');
  assert.equal(cardAnswerAfter('', true), 'yes');
  assert.equal(cardAnswerAfter('no', true), 'no');
  assert.equal(cardAnswerAfter('yes', false), 'yes');
  for (const a of ['no', 'yes'] as const) for (const on of [true, false]) assert.equal(cardWanted(cardAnswerAfter(a, on), DEFAULT_PUSH, true), false);
  // The yes keeps the topics as they were left on the card.
  assert.deepEqual(acceptedOnCard(DEFAULT_PUSH, ['campaigns', 'news']), { ...DEFAULT_PUSH, on: true, topics: ['news', 'campaigns'] });
  assert.deepEqual(acceptedOnCard(DEFAULT_PUSH, CARD_TOPICS).topics, [...PUSH_TOPICS]);
});

test('push card: nothing is asked or registered before its yes; «Όχι τώρα» and closing switch off and are kept', async () => {
  // Unanswered card = the switch is still off: no permission look, no token, nothing sent.
  const p = fakePhone();
  await syncPush(p.deps);
  await syncPush(p.deps);
  assert.deepEqual(p.log, []);
  const card = src('components/push-card.tsx');
  const push = src('lib/push.ts');
  // The card only reads whether it should show; it asks nothing at all until the yes.
  assert.match(card, /useEffect\(\(\) => \{\s*let live = true;\s*whenScreenShown\(\)[\s\S]*?\.then\(\(\) => pushCardWanted\(\)\)\s*\.then\(w => \{ if \(live && w\) setOpen\(true\); \}\)/,
    'only after the splash screen has gone, and only when it should show');
  assert.match(src('app/_layout.tsx'), /SplashScreen\.hideAsync\(\)\.catch\(\(\) => undefined\)\.finally\(markScreenShown\)/);
  const { markScreenShown, whenScreenShown } = await import('../src/lib/screen-shown.ts');
  let seen = false;
  const waiting = whenScreenShown().then(() => { seen = true; });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(seen, false, 'waits for the splash screen');
  markScreenShown();
  await waiting;
  assert.equal(seen, true);
  await whenScreenShown();
  assert.doesNotMatch(card, /requestPermissionsAsync|getPermissionsAsync|getExpoPushTokenAsync|getDevicePushTokenAsync|syncPushNow|allowNotifications/);
  const wanted = push.slice(push.indexOf('export async function pushCardWanted'), push.indexOf('/** Push needs a store'));
  assert.match(wanted, /cardWanted\(answer, state, true, STORE_SHOTS\)/);
  assert.doesNotMatch(wanted, /Notifications\.|turnPushOn|change\(|setItem/, 'reading only');
  assert.match(push, /const STORE_SHOTS = process\.env\.EXPO_PUBLIC_STORE_SHOTS === '1';/);
  // The topics start all on; the yes turns push on with them (channels, then the phone's question, then the Hub).
  assert.match(card, /useState<PushTopic\[\]>\(\[\.\.\.CARD_TOPICS\]\)/);
  assert.equal((card.match(/turnPushOn\(/g) ?? []).length, 1);
  assert.match(card, /const yes = async \(\) => \{[\s\S]*?await turnPushOn\(hint, topics\);/);
  assert.match(push, /return \{ \.\.\.\(await change\(s => \(cardTopics \? acceptedOnCard\(s, cardTopics\) : switchedOn\(s\)\), hint\)\), permission \};/);
  // A no to the phone after the yes: the existing «off on this phone» words and the button to the phone's settings.
  assert.match(card, /if \(r\.permission\.granted\) setOpen\(false\); else setBlocked\(true\);/);
  assert.match(card, /t\('alertsOff'\)[\s\S]*?t\('openSettings'\)[\s\S]*?Linking\.openSettings\(\)/);
  // «Όχι τώρα», the back button and a tap outside: off, and answered for good.
  assert.match(card, /const notNow = \(\) => \{\s*setOpen\(false\);\s*void turnPushOff\(hint\);/);
  assert.match(card, /const close = blocked \? \(\) => setOpen\(false\) : notNow;/);
  assert.match(card, /onRequestClose=\{close\}/);
  assert.match(card, /<Pressable style=\{s\.flex\} onPress=\{busy \? undefined : close\}/);
  assert.match(card, /onPress=\{notNow\}/);
  assert.match(push, /export async function turnPushOff\(hint: PushHint\): Promise<PushChange> \{\s*await answerCard\(false\);/);
  assert.match(push, /\): Promise<PushChange & \{ permission: PushPermission \}> \{\s*await answerCard\(true\);\s*await ensurePushChannels/);
  assert.match(push, /async function answerCard\(on: boolean\)[\s\S]*?cardAnswerAfter\(now, on\);[\s\S]*?AsyncStorage\.setItem\(PUSH_CARD_KEY, next\)/);
  // The order on the card: title, consent words, the four switches, the big yes, the small «Όχι τώρα».
  const order = ["t('pushTitle')", "t('pushCardText')", 'CARD_TOPICS.map', "label={t('pushCardYes')}", "t('pushCardNotNow')}</Txt>"].map(x => card.indexOf(x));
  assert.ok(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), `order ${order}`);
  assert.match(card, /<Button icon="notifications-outline" label=\{t\('pushCardYes'\)\} busy=\{busy\} disabled=\{topics\.length === 0\}/);
  // On Home only (once per install: the stored answer), styled with the theme's colours.
  assert.match(src('app/(tabs)/index.tsx'), /<PushCard \/>\s*<\/Screen>/);
  assert.doesNotMatch(src('app/_layout.tsx'), /PushCard/);
  assert.match(card, /themed\(C => StyleSheet\.create/);
  assert.doesNotMatch(card, /#[0-9a-f]{3,8}\b|rgba?\(|\b(red|green)\b/i, 'colours come from the theme');
  // The Settings switch also counts as the answer, and shows the real state.
  assert.match(src('components/push-settings.tsx'), /value=\{state\.on\}/);
});

test('push card texts: 12 languages, the kinds of message and the Settings word, the decided Greek and English', () => {
  const el = PUSH_STRINGS['el-GR'];
  const en = PUSH_STRINGS['en-GB'];
  assert.equal(el.pushTitle, 'Ειδοποιήσεις Gear World');
  assert.equal(el.pushCardYes, 'Ναι, θέλω ειδοποιήσεις');
  assert.equal(el.pushCardNotNow, 'Όχι τώρα');
  assert.equal(en.pushCardYes, 'Yes, I want notifications');
  assert.equal(en.pushCardNotNow, 'Not now');
  assert.match(el.pushCardText, /ιδέες, νέα άρθρα και οδηγούς, καμπάνιες, νέα και ευχές/);
  assert.match(el.pushCardText, /όποτε θέλετε από τις Ρυθμίσεις/);
  assert.match(en.pushCardText, /ideas, new articles and guides, campaigns, news and greetings/);
  assert.match(en.pushCardText, /at any time in Settings/);
  for (const l of LOCALES) {
    const texts = PUSH_STRINGS[l.code];
    for (const k of ['pushCardText', 'pushCardYes', 'pushCardNotNow', 'pushCardClose', 'pushCardPickOne'] as const) {
      assert.ok(texts[k].trim().length > 0, `${l.code} ${k}`);
      if (l.code !== 'en-GB') assert.notEqual(texts[k], en[k], `${l.code} ${k}: translated`);
    }
    // "…in Settings": the name of the app's own Settings tab in that language.
    const tab = String(APP_STRINGS[l.code].settings).toLowerCase();
    assert.ok(texts.pushCardText.toLowerCase().includes(tab.slice(0, Math.max(5, tab.length - 2))), `${l.code}: names ${tab}`);
    assert.match(texts.pushCardText, /Gear World/);
    assert.ok(texts.pushCardYes.length <= 32, `${l.code}: a short yes`);
  }
});
