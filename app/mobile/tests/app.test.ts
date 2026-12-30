// Plain Node tests (no React): language choice, texts in all 12 languages, Hub/site API parsing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { LOCALES, pickLocale, fill, lookup, HUB_LOCALES, hubLocale } from '../src/i18n/core.ts';
import { APP_STRINGS, APP_KEYS } from '../src/i18n/app-strings.ts';
import {
  parseRegistry, parseSearch, parseSiteProduct, parseHubResult, worldProductsUrl, safeBase, safeHttps, outUrl, isValidEmail, FALLBACK_WORLDS,
  checkedDay, productsByIdUrl, pickAsked, searchUrl, fetchJson, ApiError, RETRY, retryAfterMs, isBusy, errorKey, parsePicks, PICKS_URL, picksUrl, deliversTo,
  type Product
} from '../src/lib/api.ts';
import {
  clientHeaders, setClientVersion, setClientPlatform, isShown, parseAppConfig, setHiddenRetailers, IOS_HIDDEN_RETAILERS, IOS_DELIVERY_COUNTRIES, iosDeliveryCountry, setDeliveryCountry, deliveryCountry, DELIVERY_COUNTRIES,
  COUNTRY_NAMES, MEGA_STORES_URL, megaStoresUrl, hasMegaStoresPage, megaStoreNames
} from '../src/lib/client.ts';
import { daysBetween, isFresh, setAlert, checkAlerts, keepSaved, parseAlerts, MAX_ALERTS } from '../src/lib/alerts.ts';
import { RELEASE_KEYS, RELEASE_STRINGS } from '../src/i18n/release-strings.ts';
import { FEATURE_KEYS, FEATURE_STRINGS } from '../src/i18n/feature-strings.ts';
import { LOOK_KEYS, LOOK_STRINGS } from '../src/i18n/look-strings.ts';
import { REMIND_STRINGS } from '../src/i18n/remind-strings.ts';
import { SEARCH_ALERT_STRINGS } from '../src/i18n/search-alert-strings.ts';
import { PUSH_STRINGS } from '../src/i18n/push-strings.ts';
import { picksPage, PICKS_PER_PAGE } from '../src/lib/picks-pages.ts';
import { wordCut, textEm } from '../src/lib/name-lines.ts';
import { toSaved, addSaved, removeSaved, mergeFresh, idsByWorld, parseSaved, imageFileName, withAppMark, MAX_SAVED } from '../src/lib/saved.ts';
import { formatPrice } from '../src/lib/format.ts';
import {
  parsePhotoAnswer, photoErrorMessage, shrinkSize, base64ToBytes, isJpeg, searchPlan, isBrand, mergeResults, photoResults,
  orderByBest, countByWorld, photoWords, encodePhotoParam, decodePhotoParam, PHOTO_MAX_BYTES
} from '../src/lib/photo.ts';
import {
  ukDay, blackFridayDay, heroSlides, countdownParts, seasonFor, parseDeals, activeDeals, campaignLabel, CAMPAIGNS, FALLBACK_CAMPAIGN, seasonsOf,
  SEASONS_ON_DEFAULT, parseSeasonsOn, seasonOn, IOS_SEASONS_ON
} from '../src/lib/seasons.ts';
import { apiSlug, categoriesFor } from '../src/lib/site-categories.ts';
import { dayPart, worldIcon, WORLD_ICONS, DEFAULT_WORLD_ICON } from '../src/lib/warm.ts';
import { DARK, LIGHT, PALETTES, DEFAULT_THEME, THEME_CHOICES, isThemeChoice, resolveMode } from '../src/theme.ts';
import { newestCodeOnFirstStart, FIRST_START_WAIT_MS, type UpdatesLike } from '../src/lib/first-start-update.ts';

const HUB = JSON.parse(readFileSync(new URL('../src/i18n/hub-strings.json', import.meta.url), 'utf8'));
// The world order the Hub uses for its titles and descriptions (src/lib/worlds-meta.ts, read as text).
const HUB_ORDER: string[] = JSON.parse(
  /HUB_ORDER = (\[[^\]]*\])/.exec(readFileSync(new URL('../src/lib/worlds-meta.ts', import.meta.url), 'utf8'))![1].replace(/'/g, '"')
);

test('language: phone language picks the right one, unknown falls back to English', () => {
  assert.equal(pickLocale(['el-GR']), 'el-GR');
  assert.equal(pickLocale(['el-CY']), 'el-GR');
  assert.equal(pickLocale(['de-AT', 'en-US']), 'de-DE');
  assert.equal(pickLocale(['ja-JP', 'pt-BR']), 'pt-PT');
  assert.equal(pickLocale(['ja-JP']), 'en-GB');
  assert.equal(pickLocale([null, undefined]), 'en-GB');
  // Polish, the 12th language (Manager and owner, 29/11/2026): a Polish phone opens the app in Polish.
  assert.equal(LOCALES.length, 12);
  assert.equal(LOCALES[11].code, 'pl-PL');
  assert.equal(LOCALES[11].name, 'Polski');
  assert.equal(pickLocale(['pl-PL']), 'pl-PL');
  assert.equal(pickLocale(['pl']), 'pl-PL');
  assert.equal(pickLocale(['en-US', 'pl-PL']), 'en-GB', 'the first language of the phone wins');
  // The Hub has 11 languages: its newsletter gets English for Polish, and every other language as it is.
  assert.equal(HUB_LOCALES.length, 11);
  for (const l of LOCALES) assert.equal(hubLocale(l.code), l.code === 'pl-PL' ? 'en-GB' : l.code, l.code);
  assert.match(readFileSync(new URL('../src/lib/api.ts', import.meta.url), 'utf8'), /locale: hubLocale\(locale\)/);
});

test('texts: every app text exists and is filled in all 12 languages', () => {
  for (const l of LOCALES) {
    const dict = APP_STRINGS[l.code];
    assert.ok(dict, l.code);
    for (const k of APP_KEYS) assert.ok(typeof dict[k] === 'string' && dict[k].trim().length > 0, `${l.code}.${k}`);
    for (const k of ['viewAt', 'moreOnSite', 'searchIn', 'visitSite', 'version', 'worldProducts', 'aboutText', 'runBy']) {
      const en = APP_STRINGS['en-GB'][k].match(/\{\w+\}/g);
      assert.deepEqual(dict[k].match(/\{\w+\}/g), en, `${l.code}.${k} keeps its placeholders`);
    }
  }
});

test('texts: Hub texts (worlds, steps, newsletter) exist in all 12 languages', () => {
  for (const l of LOCALES) {
    const h = HUB[l.code];
    assert.ok(h, l.code);
    assert.equal(h.worldTitles.length, HUB_ORDER.length);
    assert.equal(h.worldDescriptions.length, HUB_ORDER.length);
    assert.equal(h.steps.length, 3);
    for (const k of ['searchPlaceholder', 'searchButton', 'disclosure', 'nl_consent', 'nl_button', 'productsFound', 'noProductsFor']) assert.ok(h[k], `${l.code}.${k}`);
  }
  assert.equal(fill(HUB['en-GB'].noProductsFor, { query: 'x' }), 'No products found for "x".');
  assert.equal(lookup({ 'en-GB': { a: 'A' }, 'el-GR': {} }, 'el-GR', 'a'), 'A');
});

test('registry: worlds come from the Hub; bad rows are skipped', () => {
  const w = parseRegistry({ ok: true, sites: [
    { site_key: 'cgw', site_name: 'Construction Gear World', domain: 'constructiongearworld.com', categories: [{ category_key: 'pt', category_name: 'Power Tools', slug: 'power-tools' }, { category_key: 'x', category_name: 'Bad', slug: 'bad slug!' }] },
    { site_key: 'VGW', site_name: 'Travel Gear World', domain: 'travelgearworld.com' },
    { site_key: 'EVIL', site_name: 'x', domain: 'javascript:alert(1)' }
  ] });
  assert.deepEqual(w.map(x => x.key), ['CGW', 'VGW']);
  assert.equal(w[0].base, 'https://constructiongearworld.com');
  assert.deepEqual(w[0].categories.map(c => c.slug), ['power-tools']);
  assert.throws(() => parseRegistry({ ok: false }));
  assert.equal(FALLBACK_WORLDS.length, HUB_ORDER.length);
  assert.deepEqual(FALLBACK_WORLDS.map(w => w.key), HUB_ORDER);
});

test('search: Hub results become products with an /out/ link on the same site', () => {
  const r = parseSearch({ ok: true, partial: true, sites: { cgw: 1, tgw: 0 }, results: [
    { id: 111401, site: 'cgw', site_name: 'Construction Gear World', site_url: 'https://constructiongearworld.com', product_name: 'Drill', brand: 'Dormer', retailer: 'GS Workwear', category: 'Power Tools', price: 75.99, currency: 'GBP', stock_status: 'in_stock', image_url: 'https://cdn.example.com/a.jpg', product_url: 'https://constructiongearworld.com/?search=drill&highlight=111401' },
    { id: 1, site: 'x', site_url: 'http://insecure.example.com', product_name: 'bad' }
  ] });
  assert.equal(r.products.length, 1);
  const p = r.products[0];
  assert.equal(p.key, 'CGW:111401');
  assert.equal(p.outUrl, 'https://constructiongearworld.com/out/111401?via=app');
  assert.equal(p.inStock, true);
  assert.equal(p.price, 75.99);
  assert.deepEqual(r.counts, { CGW: 1 });
  assert.equal(r.partial, true);
});

test('world: site products and request URL', () => {
  const world = { key: 'TGW', name: 'Technology Gear World', base: 'https://technologygearworld.com' };
  const p = parseSiteProduct({ id: 1695, product_name: 'Mic', price: 35.9, was_price: 40, currency: 'GBP', stock_status: 'out_of_stock', image_url: 'javascript:x', product_url: 'https://technologygearworld.com/product/mic-1695/' }, world);
  assert.ok(p);
  assert.equal(p.inStock, false);
  assert.equal(p.image, '', 'only https images');
  assert.equal(p.wasPrice, 40);
  assert.equal(worldProductsUrl(world, { search: ' usb c ', category: 'audio', sort: 'price-asc', page: 2, limit: 500 }),
    'https://technologygearworld.com/api/products?search=usb%20c&category=audio&sort=price-asc&page=2&limit=60');
  assert.equal(worldProductsUrl(world, {}), 'https://technologygearworld.com/api/products?page=1&limit=24');
});

test('safety helpers', () => {
  assert.equal(safeBase('Example.com'), 'https://example.com');
  assert.equal(safeBase('https://a.b/'), 'https://a.b');
  assert.equal(safeBase('localhost'), null);
  assert.equal(safeHttps('http://x.com'), null);
  assert.equal(safeHttps('https://x.com/a?b=1'), 'https://x.com/a?b=1');
  assert.equal(outUrl('https://a.com', '12/3'), 'https://a.com/out/12%2F3?via=app', 'L327: the app mark');
  assert.equal(isValidEmail('a@b.co'), true);
  assert.equal(isValidEmail('nope'), false);
  assert.equal(formatPrice(75.99, 'GBP', 'en-GB'), '£75.99');
  assert.equal(formatPrice(null, 'GBP', 'en-GB'), '');
});

test('voice: what was heard becomes a clean search, errors become a clear message', async () => {
  const { cleanTranscript, transcriptOf, voiceErrorMessage, voiceOptions } = await import('../src/lib/voice.ts');
  assert.equal(cleanTranscript('  cordless   drill. '), 'cordless drill');
  assert.equal(cleanTranscript('δράπανο μπαταρίας…'), 'δράπανο μπαταρίας');
  assert.equal(cleanTranscript(null), '');
  assert.equal(cleanTranscript('x'.repeat(200)).length, 80);
  assert.deepEqual(transcriptOf({ isFinal: true, results: [{ transcript: 'Running shoes.' }] }), { text: 'Running shoes', isFinal: true });
  assert.deepEqual(transcriptOf({ results: 'bad' }), { text: '', isFinal: false });
  assert.deepEqual(transcriptOf(null), { text: '', isFinal: false });
  assert.equal(voiceErrorMessage('aborted'), null);
  assert.equal(voiceErrorMessage('not-allowed'), 'voiceDenied');
  assert.equal(voiceErrorMessage('no-speech'), 'voiceNoSpeech');
  assert.equal(voiceErrorMessage('language-not-supported'), 'voiceLanguage');
  assert.equal(voiceErrorMessage('network'), 'voiceFailed');
  assert.equal(voiceErrorMessage(undefined), 'voiceFailed');
  const o = voiceOptions('el-GR');
  assert.equal(o.lang, 'el-GR');
  assert.equal(voiceOptions('pl-PL').lang, 'pl-PL', 'voice search listens in Polish when the app is in Polish');
  assert.match(readFileSync(new URL('../src/components/search-box.tsx', import.meta.url), 'utf8'), /lang: locale/);
  assert.equal(o.continuous, false);
  assert.equal(o.interimResults, true);
  for (const k of ['voiceDenied', 'voiceBlocked', 'voiceNoSpeech', 'voiceLanguage', 'voiceUnavailable', 'voiceFailed']) {
    assert.ok(APP_KEYS.includes(k as never), `${k} is an app text`);
  }
  for (const l of LOCALES) assert.ok(!/keyboard|πληκτρολόγιο|Tastatur|clavier|tastiera|teclado|toetsenbord|tastierë|tastatură|клавиатур|klawiatur/i.test(APP_STRINGS[l.code].voiceTip), `${l.code}.voiceTip points to the app's own microphone`);
});

test('voice: the app asks for the microphone with a clear reason, and nothing else', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const plugin = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-speech-recognition');
  assert.ok(plugin, 'speech plugin configured');
  assert.match(plugin[1].microphonePermission, /microphone button/);
  assert.match(plugin[1].speechRecognitionPermission, /does not keep any recordings/);
  assert.equal(app.android.permissions, undefined, 'no extra Android permissions listed by hand');
  // The photo library and camera reasons now come from the image picker (photo search); no hand-written one is left.
  assert.equal(app.ios.infoPlist.NSPhotoLibraryUsageDescription, undefined);
  assert.deepEqual([...app.android.blockedPermissions].sort(), [
    'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.WRITE_EXTERNAL_STORAGE',
    'com.google.android.gms.permission.AD_ID'
  ].sort(), 'storage, overlay and advertising ID permissions are removed: the app does not need them');
});

test('photo: the camera and gallery are asked for with a clear reason, and the microphone keeps working', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const picker = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-image-picker');
  assert.ok(picker, 'image picker configured');
  assert.match(picker[1].cameraPermission, /camera button/);
  assert.match(picker[1].cameraPermission, /not saved/);
  assert.match(picker[1].photosPermission, /not saved/);
  // `false` would block RECORD_AUDIO on Android and break voice search; it must be the same text as the speech plugin.
  const speech = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-speech-recognition');
  assert.equal(picker[1].microphonePermission, speech[1].microphonePermission);
});

test('screens: Android draws no grey band over the bottom of the app', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const nav = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-navigation-bar');
  assert.ok(nav, 'navigation bar plugin configured');
  assert.equal(nav[1].enforceContrast, false);
  // Screens opened over the tabs end their list above the phone's buttons themselves.
  for (const f of ['search.tsx', 'world/[key].tsx']) {
    const src = readFileSync(new URL(`../src/app/${f}`, import.meta.url), 'utf8');
    assert.match(src, /useSafeAreaInsets\(\)\.bottom/, `${f} ends its list above the phone's buttons`);
  }
  // The tab screens sit above the tab bar, which keeps clear of the phone's buttons on its own (version 1.0.1).
  const tabs = readFileSync(new URL('../src/app/(tabs)/_layout.tsx', import.meta.url), 'utf8');
  assert.match(tabs, /from 'expo-router\/js-tabs'/);
  for (const name of ['index', 'saved', 'settings']) {
    assert.match(tabs, new RegExp(`Tabs\\.Screen name="${name}"`), `tab ${name}`);
    readFileSync(new URL(`../src/app/(tabs)/${name}.tsx`, import.meta.url), 'utf8');
  }
});

test('photo: the Hub answer is checked, and every failure has its own message', () => {
  const a = parsePhotoAnswer({ ok: true, found: true, product: 'cordless drill', query: 'Bosch cordless drill', keywords: ['drill', 'cordless', 'green'], brand: 'Bosch', world: { key: 'cgw', name: 'Construction Gear World', domain: 'constructiongearworld.com' } });
  assert.deepEqual(a, { product: 'cordless drill', query: 'Bosch cordless drill', keywords: ['drill', 'cordless', 'green'], brand: 'Bosch', world: { key: 'CGW', name: 'Construction Gear World' } });
  assert.equal(parsePhotoAnswer({ ok: true, found: false, query: '' }), null);
  assert.equal(parsePhotoAnswer({ ok: true, found: true, query: 'x' }), null, 'a query needs 2 characters');
  assert.equal(parsePhotoAnswer(null), null);
  assert.equal(parsePhotoAnswer({ ok: true, found: true, query: 'lamp', world: { key: '<script>' } })!.world, null);
  assert.equal(photoErrorMessage(429, { error: 'limit_day' }), 'photoLimitDay');
  assert.equal(photoErrorMessage(429, { error: 'limit_hour' }), 'photoLimitHour');
  assert.equal(photoErrorMessage(413, null), 'photoTooBig');
  assert.equal(photoErrorMessage(415, null), 'photoNotPhoto');
  assert.equal(photoErrorMessage(400, null), 'photoNotPhoto');
  assert.equal(photoErrorMessage(200, { ok: true, found: false }), 'photoNoProduct');
  assert.equal(photoErrorMessage(503, { error: 'busy' }), 'photoUnavailable');
  assert.equal(photoErrorMessage(403, { error: 'origin' }), 'photoUnavailable');
  for (const k of ['photoStart', 'photoNote', 'photoTake', 'photoPick', 'photoCancel', 'photoLooking', 'photoFound', 'photoBrand',
    'photoBestMatch', 'photoEditHint', 'photoNoProduct', 'photoLimitHour', 'photoLimitDay', 'photoTooBig', 'photoNotPhoto',
    'photoUnavailable', 'photoDenied', 'photoBlocked']) {
    assert.ok(APP_KEYS.includes(k as never), `${k} is an app text`);
  }
  for (const l of LOCALES) {
    for (const k of ['photoFound', 'photoBrand', 'photoBestMatch']) {
      assert.deepEqual(APP_STRINGS[l.code][k].match(/\{\w+\}/g), APP_STRINGS['en-GB'][k].match(/\{\w+\}/g), `${l.code}.${k} keeps its placeholder`);
    }
  }
});

test('photo: the photo is made small, and only a real JPEG is sent', () => {
  assert.deepEqual(shrinkSize(4000, 3000), { width: 1024 });
  assert.deepEqual(shrinkSize(3000, 4000), { height: 1024 });
  assert.equal(shrinkSize(800, 600), null);
  assert.deepEqual(shrinkSize(0, 0), { width: 1024 });
  assert.deepEqual(shrinkSize(2000, 1000, 800), { width: 800 });
  const bytes = base64ToBytes('/9j/4AAQSkZJRgABAQ==');
  assert.deepEqual([...bytes.slice(0, 4)], [0xff, 0xd8, 0xff, 0xe0]);
  assert.equal(bytes.length, 13);
  assert.ok(isJpeg(bytes));
  assert.equal(base64ToBytes('data:image/jpeg;base64,/9j/').length, 3);
  assert.ok(!isJpeg(base64ToBytes('iVBORw0KGgo=')), 'a PNG is not sent as a JPEG');
  assert.equal(PHOTO_MAX_BYTES, 1024 * 1024);
});

const item = (world: string, id: number, brand = '', name = 'thing') => ({ key: `${world}:${id}`, worldKey: world, brand, name });

test('photo: brand first, then similar products, like the Hub camera', async () => {
  const answer = { product: 'cordless drill', query: 'Bosch cordless drill', keywords: [], brand: 'Bosch', world: null };
  assert.deepEqual(searchPlan(answer).map(p => p.q), ['Bosch cordless drill', 'cordless drill']);
  assert.deepEqual(searchPlan({ ...answer, query: 'cordless drill' }).map(p => p.q), ['Bosch cordless drill', 'cordless drill']);
  assert.deepEqual(searchPlan({ ...answer, brand: '', query: 'desk lamp', product: 'lamp' }).map(p => p.q), ['desk lamp', 'lamp']);
  assert.ok(isBrand(item('CGW', 1, 'Bosch Professional'), 'Bosch'));
  assert.ok(isBrand(item('CGW', 2, '', 'Bosch GSR 18V drill'), 'Bosch'));
  assert.ok(!isBrand(item('CGW', 3, 'Makita', 'drill'), 'Bosch'));

  const asked: string[] = [];
  const fewBrand = await photoResults(answer, async q => {
    asked.push(q);
    return q.startsWith('Bosch') ? [item('CGW', 1, 'Bosch'), item('CGW', 9, 'Makita')] : [item('CGW', 2, 'Makita'), item('HGW', 3)];
  });
  assert.deepEqual(asked.sort(), ['Bosch cordless drill', 'cordless drill'], 'both searched at once');
  assert.deepEqual(fewBrand!.products.map(p => p.key), ['CGW:1', 'CGW:2', 'HGW:3'], 'one Bosch product, then the similar ones');
  assert.equal(fewBrand!.query, 'Bosch cordless drill');

  const manyBrand = await photoResults(answer, async q =>
    q.startsWith('Bosch') ? [1, 2, 3, 4].map(i => item('CGW', i, 'Bosch')) : [item('HGW', 9)]);
  assert.deepEqual(manyBrand!.products.map(p => p.key), ['CGW:1', 'CGW:2', 'CGW:3', 'CGW:4'], 'enough of the brand: only those');

  const noBrand = await photoResults(answer, async q => (q.startsWith('Bosch') ? [] : [item('CGW', 5, 'Makita')]));
  assert.deepEqual(noBrand!.products.map(p => p.key), ['CGW:5']);
  assert.equal(noBrand!.query, 'cordless drill');

  const failed = await photoResults(answer, async () => null);
  assert.equal(failed, null, 'every search failed: the screen shows the load error');

  const typeOnly = await photoResults({ ...answer, brand: '', query: 'blue desk lamp', product: 'lamp' }, async q => (q === 'lamp' ? [item('HGW', 7)] : []));
  assert.deepEqual(typeOnly!.products.map(p => p.key), ['HGW:7']);
  assert.equal(typeOnly!.query, 'lamp');

  const capped = mergeResults(Array.from({ length: 12 }, (_, i) => item('CGW', i)), []);
  assert.equal(capped.length, 8, 'at most 8 per Gear World');
});

test('photo: best Gear World first, words shown, and the screen address is checked', () => {
  const list = [item('HGW', 1), item('CGW', 2), item('HGW', 3), item('KGW', 4), item('CGW', 5), item('HGW', 6)];
  assert.deepEqual(orderByBest(list, 'cgw').map(p => p.key), ['CGW:2', 'CGW:5', 'HGW:1', 'HGW:3', 'HGW:6', 'KGW:4']);
  assert.deepEqual(orderByBest(list, null).map(p => p.worldKey), ['HGW', 'HGW', 'HGW', 'CGW', 'CGW', 'KGW']);
  assert.deepEqual(Object.keys(countByWorld(orderByBest(list, 'KGW'))), ['KGW', 'HGW', 'CGW']);
  const answer = { product: 'cordless drill', query: 'Bosch cordless drill', keywords: ['drill', 'battery', 'green'], brand: 'Bosch', world: { key: 'CGW', name: 'Construction Gear World' } };
  assert.equal(photoWords(answer, answer.query), 'cordless drill · battery · green');
  assert.equal(photoWords({ ...answer, product: '', keywords: [] }, 'lamp'), 'lamp');
  assert.deepEqual(decodePhotoParam(encodePhotoParam(answer)), answer);
  assert.equal(decodePhotoParam(''), null);
  assert.equal(decodePhotoParam('{not json'), null);
  assert.equal(decodePhotoParam(undefined), null);
});


const SEASON = JSON.parse(readFileSync(new URL('../src/i18n/season-strings.json', import.meta.url), 'utf8'));

test('seasons: UK days, Black Friday and the slides of each period, like the Hub', () => {
  assert.equal(ukDay(Date.parse('2026-11-04T23:30:00Z')), '2026-11-04', 'November is GMT');
  assert.equal(ukDay(Date.parse('2026-07-01T23:30:00Z')), '2026-07-02', 'summer is BST (+1 h)');
  assert.equal(ukDay(Date.parse('2026-10-25T00:30:00Z')), '2026-10-25');
  assert.equal(ukDay(Date.parse('2026-03-29T23:30:00Z')), '2026-03-30', 'BST starts on the last Sunday of March');
  assert.equal(blackFridayDay(2026), 27);
  assert.equal(blackFridayDay(2027), 26);
  // With every season switched on, the dates say when each one may show (the same windows as the Hub).
  const ALL_ON = Object.fromEntries(Object.keys(SEASONS_ON_DEFAULT).map(k => [k, true]));
  const ids = (iso: string) => heroSlides(Date.parse(iso), ALL_ON).map(x => x.id);
  assert.deepEqual(ids('2026-11-04T12:00:00Z'), ['season-christmas']);
  assert.deepEqual(ids('2026-11-15T12:00:00Z'), ['season-christmas', 'black-friday-soon'], 'from 13/11 the Black Friday countdown slide, no offers promised');
  assert.deepEqual(ids('2026-11-28T12:00:00Z'), ['season-black-friday', 'christmas']);
  assert.deepEqual(ids('2026-12-27T12:00:00Z'), ['winter-sales']);
  assert.deepEqual(ids('2027-03-10T12:00:00Z'), ['all-worlds'], 'outside every season: the "13 Gear Worlds" slide');
  // The campaigns repeat every year: no new app version is needed for them (owner, 8/11/2026).
  assert.deepEqual(ids('2027-01-10T12:00:00Z'), ['winter-sales', 'new-year-fitness'], 'sales over New Year, then the January slide');
  assert.deepEqual(ids('2027-02-10T12:00:00Z'), ['valentines-day']);
  assert.deepEqual(ids('2027-10-25T12:00:00Z'), ['season-halloween']);
  assert.deepEqual(ids('2027-11-13T12:00:00Z'), ['season-christmas', 'black-friday-soon'], 'Black Friday 2027 is 26/11, so its countdown starts on 12/11');
  assert.deepEqual(ids('2027-11-27T12:00:00Z'), ['season-black-friday', 'christmas']);
  assert.deepEqual(ids('2028-01-10T12:00:00Z'), ['winter-sales', 'new-year-fitness']);
  assert.deepEqual(ids('2030-12-27T12:00:00Z'), ['winter-sales']);
  const bf = seasonFor('2026-11-28')!;
  assert.deepEqual(countdownParts(bf, Date.parse('2026-11-28T00:00:00Z')), { d: 2, h: 23, m: 59 });
  assert.equal(countdownParts(bf, Date.parse('2026-12-01T00:00:00Z')), null, 'no countdown once it is over');
  assert.equal(countdownParts(seasonFor('2026-11-04')!, Date.now()), null, 'Christmas has no countdown');
  const xmas = seasonFor('2026-11-04')!;
  assert.equal(xmas.title, 'xmasTitle', 'the Christmas picture promises no offers (none from the retailers yet)');
  assert.ok(!/offer/i.test(SEASON['en-GB'][xmas.title]));
});

test('seasons: nothing switches on by its dates alone, like the Hub (lessons L107)', () => {
  // The Hub's switches on 9/11/2026: only Christmas; Black Friday stays closed until the owner opens it.
  assert.deepEqual(SEASONS_ON_DEFAULT, {
    halloween: false, 'black-friday': false, christmas: true, 'winter-sales': false, 'new-year-fitness': false, 'valentines-day': false
  });
  const ids = (iso: string, on = SEASONS_ON_DEFAULT) => heroSlides(Date.parse(iso), on).map(x => x.id);
  assert.deepEqual(ids('2026-11-15T12:00:00Z'), ['season-christmas'], 'no "Black Friday is coming" while Black Friday is closed');
  assert.deepEqual(ids('2026-11-21T12:00:00Z'), ['season-christmas'], 'no countdown picture either');
  assert.deepEqual(ids('2026-11-28T12:00:00Z'), ['season-christmas'], 'on Black Friday itself only the Christmas picture');
  assert.deepEqual(ids('2026-12-27T12:00:00Z'), ['all-worlds'], 'the winter slide waits for its switch');
  assert.deepEqual(ids('2027-10-25T12:00:00Z'), ['all-worlds'], 'Halloween waits for its switch');
  // The owner opens Black Friday on the Hub: the same file brings the switch, no new app version.
  const open = parseSeasonsOn({ seasons_on: { ...SEASONS_ON_DEFAULT, 'black-friday': true } });
  assert.equal(seasonOn(open, 'black-friday-soon'), true, '"Black Friday is coming" belongs to Black Friday');
  assert.deepEqual(ids('2026-11-15T12:00:00Z', open), ['season-christmas', 'black-friday-soon']);
  assert.deepEqual(ids('2026-11-28T12:00:00Z', open), ['season-black-friday', 'christmas']);
  // Only true switches on; anything else, unknown names or a broken file keep the app's own copy.
  assert.equal(parseSeasonsOn({ seasons_on: { 'black-friday': 'yes', christmas: true } })['black-friday'], false);
  assert.equal(parseSeasonsOn({ seasons_on: { christmas: true, extra: true } }).extra, undefined);
  assert.deepEqual(parseSeasonsOn({ deals: [] }), SEASONS_ON_DEFAULT);
  assert.deepEqual(parseSeasonsOn(null), SEASONS_ON_DEFAULT);
  assert.deepEqual(parseSeasonsOn({ seasons_on: ['x'] }), SEASONS_ON_DEFAULT);
});

test('seasons: every campaign text exists in all 12 languages, with the same placeholders', () => {
  const keys = new Set<string>();
  for (const c of [...CAMPAIGNS, FALLBACK_CAMPAIGN]) [c.eyebrow, c.title, c.text, c.cta].forEach(k => keys.add(k));
  for (const s2 of seasonsOf(2026)) [s2.name, s2.title].forEach(k => keys.add(k));
  for (const k of ['countdown', 'countdownHours', 'bfCta', 'soonCta', 'allCta', 'prev', 'next', 'slideAria', 'seasonAria', 'navDeals',
    'dealsTitle', 'dealsSub', 'dealCode', 'dealCodeNoMin', 'dealWithCode', 'dealSale', 'dealUntil', 'dealCta', 'soonText']) keys.add(k);
  for (const l of LOCALES) {
    for (const k of keys) {
      const v = SEASON[l.code]?.[k];
      assert.ok(typeof v === 'string' && v.trim(), `${l.code}.${k}`);
      assert.deepEqual((v.match(/\{\w+\}/g) ?? []).sort(), (SEASON['en-GB'][k].match(/\{\w+\}/g) ?? []).sort(), `${l.code}.${k} placeholders`);
    }
  }
  for (const c of CAMPAIGNS) assert.ok(!/gift/i.test(SEASON['en-GB'][c.cta]), `${c.id}: no gift-finder button (the app has none yet)`);
});

test('deals: only checked site links, only running deals, codes first, old season names hidden', () => {
  const raw = { deals: [
    { id: 'a', retailer: 'Joybuy', kind: 'code', campaign: 'Halloween', currency: 'GBP', sites: ['TGW', 'mgw', 'x'], start: '2026-10-20', end: '2026-12-31', link: 'https://technologygearworld.com/discount-codes/joybuy/', off: 5, minSpend: 30 },
    { id: 'b', retailer: 'Joybuy', kind: 'code', campaign: '', currency: 'GBP', sites: ['TGW'], start: '2026-10-20', end: '2026-12-31', link: 'https://technologygearworld.com/discount-codes/joybuy/', off: 4, minSpend: 20 },
    { id: 'c', retailer: 'SGS', kind: 'sale', campaign: 'Black Friday', currency: 'GBP', sites: ['CGW'], start: '2026-11-02', end: '2026-11-30', link: 'https://constructiongearworld.com/discount-codes/sgs/', upTo: 25 },
    { id: 'd', retailer: 'Old', kind: 'code', start: '2026-09-01', end: '2026-10-01', link: 'https://cgw.example.com/discount-codes/old/', off: 3 },
    { id: 'e', retailer: 'Bad', kind: 'code', start: '2026-10-01', end: '2026-12-31', link: 'https://constructiongearworld.com/go/123', off: 3 },
    { id: 'f', retailer: 'Zero', kind: 'sale', start: '2026-10-01', end: '2026-12-31', link: 'https://constructiongearworld.com/discount-codes/zero/', upTo: 0 },
    { id: 'g', retailer: 'Joybuy', kind: 'sale', campaign: 'Household & Cleaning', currency: 'GBP', sites: ['HGW'], start: '2026-10-20', end: '2026-12-31', link: 'https://homegearworld.com/discount-codes/joybuy/' }
  ] };
  const deals = parseDeals(raw);
  assert.deepEqual(deals.map(d => d.id), ['a', 'b', 'c', 'd', 'f', 'g'], 'a /go/ link is never taken');
  assert.deepEqual(deals[0].sites, ['TGW', 'MGW']);
  // Like the Hub (lessons L107): a sale needs its name and shows no percentage; one that still says "up to N%" is left out.
  assert.deepEqual(activeDeals(deals, '2026-11-04').map(d => d.id), ['b', 'a', 'g'], 'codes by smaller minimum spend, then named sales');
  const dealsSrc = readFileSync(new URL('../src/components/deals.tsx', import.meta.url), 'utf8');
  assert.ok(!/dealUpTo|upTo|%/.test(dealsSrc), 'the deals card never shows a percentage');
  assert.equal(campaignLabel(deals[0], '2026-11-04'), '', 'Halloween is over: the name is not shown, the code still runs');
  assert.equal(campaignLabel(deals[2], '2026-11-04'), 'Black Friday');
  assert.deepEqual(parseDeals(null), []);
  assert.deepEqual(parseDeals({ deals: 'x' }), []);
});


test('Idea 17 Α: greeting by the hour, world names with icons, our word "Sale" gone from the deals', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.equal(dayPart(4), 'greetEvening');
  assert.equal(dayPart(5), 'greetMorning');
  assert.equal(dayPart(11), 'greetMorning');
  assert.equal(dayPart(12), 'greetAfternoon');
  assert.equal(dayPart(17), 'greetAfternoon');
  assert.equal(dayPart(18), 'greetEvening');
  assert.equal(dayPart(23), 'greetEvening');
  assert.equal(dayPart(Number.NaN), 'greetAfternoon');
  // Every world of the Hub has an icon that exists in the app's icon font.
  const glyphs = JSON.parse(read('../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json'));
  const order = JSON.parse(read('../src/lib/worlds-meta.ts').match(/HUB_ORDER = (\[[^\]]+\])/)![1].replace(/'/g, '"'));
  assert.equal(order.length, 13);
  for (const k of order) assert.ok(WORLD_ICONS[k] && glyphs[WORLD_ICONS[k]] !== undefined, `${k}: icon`);
  assert.ok(glyphs[DEFAULT_WORLD_ICON] !== undefined);
  assert.equal(worldIcon('XYZ'), DEFAULT_WORLD_ICON);
  assert.equal(new Set(Object.values(WORLD_ICONS)).size, 13, 'one icon per world');
  // The product cards and the Saved rows name the world, never its code alone.
  // The world cards on Home show the world's icon above its name, never the code (owner 27/11/2026).
  const card = read('../src/components/world-card.tsx');
  assert.ok(!/\{world\.key\}<\/Txt>/.test(card), 'world card: no code');
  assert.match(card, /worldIcon\(world\.key\)/, 'world card: the world icon');
  for (const f of ['../src/components/product-card.tsx', '../src/app/(tabs)/saved.tsx']) {
    const src = read(f);
    assert.match(src, /<WorldTag worldKey=/, `${f}: world name with icon`);
    assert.ok(!/>\{(product|item)\.worldKey\}</.test(src), `${f}: no bare world code`);
  }
  assert.match(read('../src/components/world-tag.tsx'), /worldTitle\(/);
  // The greeting sits right above the Hub's title, which already asks "What are you looking for?".
  assert.match(read('../src/app/(tabs)/index.tsx'), /heroEyebrow[\s\S]*\{t\(part\)\}[\s\S]*heroTitle1/);
  assert.match(read('../src/app/(tabs)/index.tsx'), /t\('howWeSell'\)/);
  assert.match(read('../src/app/search.tsx'), /t\('noResultsHelp'\)/);
  // Our own "Sale" / «Εκπτώσεις» is never shown: a sale says only the retailer's campaign name (lessons L107).
  for (const f of files('../src/')) assert.ok(!/dealSale/.test(readFileSync(f, 'utf8')), `${f}: no dealSale`);
  const sale = (id: string, campaign: string) => ({ id, retailer: 'R', kind: 'sale', campaign, currency: 'GBP', sites: ['HGW'], start: '2026-10-01', end: '2026-12-31', link: 'https://homegearworld.com/discount-codes/r/' });
  const deals = parseDeals({ deals: [sale('h', 'Halloween'), sale('p', 'Up to 50% off'), sale('n', 'Black Friday')] });
  assert.deepEqual(activeDeals(deals, '2026-10-25').map(d => d.id), ['h', 'n']);
  assert.deepEqual(activeDeals(deals, '2026-11-25').map(d => d.id), ['n'], 'a sale whose name is over has nothing to say');
  assert.match(read('../src/components/deals.tsx'), /if \(d\.kind !== 'code'\) return campaignLabel\(d, day\);/);
});

test('categories: every world has categories the site understands', () => {
  const none = (key: string) => ({ key, categories: [] as { key: string; name: string; slug: string }[] });
  for (const key of ['TGW', 'AGW', 'VGW', 'SGW', 'BGW', 'PGW', 'ZGW']) {
    const list = categoriesFor(none(key));
    assert.ok(list.length >= 5, `${key} has its own categories while the Hub gives none`);
    for (const c of list) assert.match(c.slug, /^[a-z0-9-]+$/);
  }
  // The Hub's own list wins when it has one.
  assert.deepEqual(categoriesFor({ key: 'TGW', categories: [{ key: 'x', name: 'X', slug: 'x' }] }).map(c => c.slug), ['x']);
  // Older sites: the four names their product API does not know are corrected, the unfilterable gifts are left out.
  assert.equal(apiSlug('CGW', 'safety-boots'), 'safety-footwear');
  assert.equal(apiSlug('MGW', 'mens-jewellery'), 'jewellery');
  assert.equal(apiSlug('WGW', 'everyday-carry-edc'), 'everyday-essentials');
  assert.equal(apiSlug('MGW', 'gifts-for-men'), null);
  assert.equal(apiSlug('HGW', 'lighting'), 'lighting');
  const mgw = categoriesFor({ key: 'MGW', categories: [{ key: 'g', name: 'Gifts', slug: 'gifts-for-men' }, { key: 'j', name: 'Jewellery', slug: 'mens-jewellery' }] });
  assert.deepEqual(mgw.map(c => c.slug), ['jewellery']);
});

test('texts: the app never sounds like a shop (no shop, cart or basket) and says who runs it', () => {
  // Gear World sells nothing: people compare products and buy on the retailer's website (owner and Manager, 7/11/2026).
  const SEASONS = JSON.parse(readFileSync(new URL('../src/i18n/season-strings.json', import.meta.url), 'utf8'));
  const english = [APP_STRINGS['en-GB'], HUB['en-GB'], SEASONS['en-GB']]
    .flatMap(d => Object.values(d)).map(v => (typeof v === 'string' ? v : JSON.stringify(v)));
  for (const s of english) {
    assert.ok(!/\b(shop|shops|shopping|cart|basket|checkout)\b/i.test(s), `no shop wording: ${s}`);
    assert.ok(!/UK retailers/i.test(s), `never "UK retailers": ${s}`);
  }
  for (const l of LOCALES) {
    assert.ok(!/shop/i.test(SEASONS[l.code].allTitle) && !/shop/i.test(HUB[l.code].shopInterest), `${l.code}: no shop words`);
  }
  const settings = readFileSync(new URL('../src/app/(tabs)/settings.tsx', import.meta.url), 'utf8');
  assert.match(settings, /t\('runBy', \{ name: LEGAL\.operator \}\)/);
  const api = readFileSync(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
  assert.match(api, /operator: 'Evangelos Kalogerakis, United Kingdom'/);
});

// ---------- version 1.0.1 (10/11/2026): the app's own features after Apple's 4.2.2 review ----------

test('products: the check day, "check at the retailer" and the RRP come from the sites as they say them', () => {
  const world = { key: 'CGW', name: 'Construction Gear World', base: 'https://constructiongearworld.com' };
  const p = parseSiteProduct({ id: 1047, product_name: 'Makita M9400', price: 157.95, was_price: 199.99, stock_status: 'check_retailer', price_checked: '2026-11-08T03:12:00Z' }, world)!;
  assert.equal(p.checkRetailer, true);
  assert.equal(p.inStock, null, 'no stock claim for a price checked 14-30 days ago (lessons L107)');
  assert.equal(p.checked, '2026-11-08');
  assert.equal(p.wasPrice, 199.99);
  assert.equal(checkedDay('2026-11-08', '2026-11-10'), '2026-11-08');
  assert.equal(checkedDay('2026-12-01', '2026-11-10'), null, 'never a day in the future');
  assert.equal(checkedDay('yesterday'), null);
  const h = parseHubResult({ site: 'cgw', site_url: 'constructiongearworld.com', id: 5, product_name: 'X', stock_status: 'in_stock', last_seen_at: '2026-11-09 06:00:00' })!;
  assert.equal(h.checked, '2026-11-09');
  assert.equal(h.inStock, true);
  assert.equal(h.checkRetailer, false);
  // Saved products: one request per world for exactly their ids; an answer with other products is not trusted.
  assert.equal(productsByIdUrl(world, ['1047', 'x', '12']), 'https://constructiongearworld.com/api/products?ids=1047%2C12&limit=2');
  const a = parseSiteProduct({ id: 1047, product_name: 'A' }, world)!;
  const b = parseSiteProduct({ id: 9, product_name: 'B' }, world)!;
  assert.deepEqual(pickAsked([a], ['1047', '12']), { found: [a], listed: true });
  assert.deepEqual(pickAsked([a, b], ['1047', '12']), { found: [a], listed: false }, 'a site without ids= answers with other products');
  // The product screen says who sells it and never crosses out a price.
  const screen = readFileSync(new URL('../src/app/product.tsx', import.meta.url), 'utf8');
  for (const k of ['soldBy', 'stockAt', 'priceChecked', 'rrp', 'checkRetailer', 'saveBtn', 'share']) assert.match(screen, new RegExp(`t\\('${k}'`), k);
  assert.ok(!/line-through|<s>|wasPrice > product\.price \? formatPrice\(product\.wasPrice[^)]*\) : '';\s*\n\s*.*was/.test(screen), 'no crossed-out "was" price');
});

test('saved: kept on the phone, newest first, refreshed per world, broken data dropped', () => {
  const world = { key: 'CGW', name: 'Construction Gear World', base: 'https://constructiongearworld.com' };
  const p1 = parseSiteProduct({ id: 1, product_name: 'One', price: 10, image_url: 'https://img.example.com/a.JPEG?x=1' }, world)!;
  const p2 = parseSiteProduct({ id: 2, product_name: 'Two', price: 20 }, world)!;
  let list = addSaved([], toSaved(p1, '2026-11-10'));
  list = addSaved(list, toSaved(p2, '2026-11-10'));
  list = addSaved(list, toSaved(p1, '2026-11-11'));
  assert.deepEqual(list.map(x => x.key), ['CGW:1', 'CGW:2'], 'newest first, no duplicates');
  assert.deepEqual(idsByWorld(list), { CGW: ['1', '2'] });
  const fresh = parseSiteProduct({ id: 1, product_name: 'One', price: 9.5, stock_status: 'in_stock', price_checked: '2026-11-09' }, world)!;
  const merged = mergeFresh(list, 'CGW', [fresh], true, '2026-11-12');
  assert.equal(merged[0].price, 9.5);
  assert.equal(merged[0].checked, '2026-11-09');
  assert.equal(merged[1].notListed, true, 'the site answered for exactly these ids and no longer lists it');
  assert.equal(mergeFresh(list, 'CGW', [fresh], false, '2026-11-12')[1].notListed, false, 'an answer that cannot be trusted marks nothing');
  assert.deepEqual(removeSaved(merged, 'CGW:2').map(x => x.key), ['CGW:1']);
  const back = parseSaved(JSON.stringify([...merged, { key: 'BAD', id: '3', worldKey: 'CGW', base: 'https://x' }, { key: 'CGW:4', id: '4', worldKey: 'CGW', base: 'http://x' }]));
  assert.deepEqual(back.map(x => x.key), ['CGW:1', 'CGW:2'], 'only well-formed https items come back');
  assert.equal(back[0].price, 9.5);
  assert.equal(back[0].outUrl, `${world.base}/out/1?via=app`, 'L327: saved today, the mark is already there');
  const old = parseSaved(JSON.stringify([{ ...merged[0], outUrl: `${merged[0].base}/out/1` }, { ...merged[1], outUrl: 'https://other.example.com/out/2' }]));
  assert.equal(old[0].outUrl, `${merged[0].base}/out/1?via=app`, 'L327: a product saved before the update gets the mark');
  assert.equal(old[1].outUrl, 'https://other.example.com/out/2', 'any other address stays exactly as it was');
  assert.equal(withAppMark('', 'https://x.com', '1'), '');
  assert.equal(withAppMark('https://x.com/out/1?via=app', 'https://x.com', '1'), 'https://x.com/out/1?via=app', 'never twice');
  assert.deepEqual(parseSaved('not json'), []);
  assert.deepEqual(parseSaved(null), []);
  assert.equal(imageFileName(list[0]), 'cgw-1.jpg');
  let many: ReturnType<typeof addSaved> = [];
  for (let i = 0; i < MAX_SAVED + 5; i++) many = addSaved(many, toSaved({ ...p2, id: String(i), key: `CGW:${i}` }, '2026-11-10'));
  assert.equal(many.length, MAX_SAVED);
});

test('texts: the 1.0.1 texts exist in all 12 languages, with the same placeholders', () => {
  for (const l of LOCALES) {
    for (const k of FEATURE_KEYS) {
      const v = FEATURE_STRINGS[l.code]?.[k];
      assert.ok(typeof v === 'string' && v.trim(), `${l.code}.${k}`);
      assert.deepEqual((v.match(/\{\w+\}/g) ?? []).sort(), (FEATURE_STRINGS['en-GB'][k].match(/\{\w+\}/g) ?? []).sort(), `${l.code}.${k} placeholders`);
    }
    assert.equal(Object.keys(FEATURE_STRINGS[l.code]).length, FEATURE_KEYS.length, `${l.code}: no extra keys`);
  }
});

test('texts: no shop, partner, cart or "our retailers" words in any of the 12 languages (lessons L101-L103)', () => {
  const SEASONS = JSON.parse(readFileSync(new URL('../src/i18n/season-strings.json', import.meta.url), 'utf8'));
  // The words the Hub and the sites removed (tests/worker/ads-cleanup.test.mjs), in every language. "партнёрские ссылки"
  // is the Russian term for affiliate links, as the Hub keeps "партнёрская сеть" for affiliate network.
  const BAD = /\bshops?\b|shopping|\bpartners?\b|partnership|sponsor|\bcart\b|basket|checkout|our retailers|Gear World retailers|trusted|Boxing Day and January sales|price drop|\bSave \d|Partnerhändler|vertrauenswürdig|einkaufen|unsere Händler|Warenkorb|συνεργαζόμεν|αξιόπιστ|Αγορές ανά|καλάθι|καταστήματά μας|tiendas? asociadas?|de confianza|Compra por|nuestras tiendas|carrito|partenaires?|de confiance|Acheter par|nos marchands|boutique|paniers?|negozi? partner|affidabil|Acquista per|nostri negozi|carrello|partnerwinkels?|betrouwba|Winkelen|onze winkels|winkelwagen|lojas? parceiras?|de confiança|Compre por|nossas lojas|carrinho|partener|de încredere|Cumpără pe|magazinele noastre|магазин(ов)?-партн|надёжн|Покупки по категориям|наши магазины|корзин|dyqane? partner|partnerëve|besueshm|Bli sipas|dyqanet tona|shport|partnersk|nasze sklepy|naszych sklep|koszyk|zaufan|Kupuj według|Zakupy według|do kasy/i;
  for (const [name, dicts] of [['app', APP_STRINGS], ['features', FEATURE_STRINGS], ['hub', HUB], ['seasons', SEASONS]] as const) {
    for (const l of LOCALES) {
      for (const [k, v] of Object.entries((dicts as Record<string, Record<string, unknown>>)[l.code] ?? {})) {
        const s = typeof v === 'string' ? v : JSON.stringify(v);
        assert.ok(!BAD.test(s), `${name} ${l.code}.${k}: ${s}`);
      }
    }
  }
  // The retailer is named in each language, as the Hub does, never left as the English word (lessons L103).
  for (const l of LOCALES.filter(x => !['en-GB', 'nl-NL', 'de-DE'].includes(x.code))) {
    assert.ok(!/\bretailer/i.test(String(HUB[l.code].disclosure)), `${l.code} disclosure names the retailer in its own language`);
  }
  for (const l of LOCALES) assert.match(String(HUB[l.code].footerRights), /Evangelos Kalogerakis/, `${l.code}: the footer says who runs Gear World`);
});

test('no barcode scanner in 1.0.1 (owner, 10/11/2026): no camera package, no scan screen, no scan words', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-camera'), undefined);
  assert.equal(pkg.dependencies['expo-camera'], undefined);
  const tabs = readFileSync(new URL('../src/app/(tabs)/_layout.tsx', import.meta.url), 'utf8');
  assert.ok(!/name="scan"/.test(tabs));
  for (const l of LOCALES) assert.ok(!Object.keys(FEATURE_STRINGS[l.code]).some(k => /^scan|barcode/i.test(k)), `${l.code}: no scanner texts`);
});

test('store screenshots: the photo and voice buttons are drawn only in the screenshot build, never in a phone build', () => {
  const box = readFileSync(new URL('../src/components/search-box.tsx', import.meta.url), 'utf8');
  assert.match(box, /process\.env\.EXPO_PUBLIC_STORE_SHOTS === '1'/);
  for (const f of ['../eas.json', '../app.json', '../package.json']) {
    assert.ok(!readFileSync(new URL(f, import.meta.url), 'utf8').includes('STORE_SHOTS'), `${f} never sets the screenshot flag`);
  }
});

// ---------- version 1.0.2 (25/11/2026): price alerts, delivery country, the Hub's app file, Mega Stores, updates ----------

test('client: the app names itself, hides Amazon and what the Hub asks, and sends the chosen delivery country', () => {
  const world = { key: 'MGW', name: 'Mens Gear World', base: 'https://mensgearworld.com' };
  try {
    setClientVersion('1.0.2');
    assert.deepEqual(clientHeaders(), { 'X-GW-Client': 'gear-world-app/1.0.2' });
    setClientVersion('bad version!');
    assert.deepEqual(clientHeaders(), { 'X-GW-Client': 'gear-world-app/0' });
    // Amazon never shows inside the app (owner's decision «Α», 25/11/2026), whatever the Hub sends.
    assert.equal(isShown({ retailer: 'Amazon UK' }), false);
    assert.equal(isShown({ retailer: 'X', productUrl: 'https://www.amazon.co.uk/dp/B0' }), false);
    assert.equal(isShown({ retailer: 'X', outUrl: 'https://amzn.to/abc' }), false);
    assert.equal(isShown({ retailer: 'Tooled Up' }), true);
    // The 5 big Linkwise retailers never show (L226, 25/11/2026); the other Linkwise retailers may (approved 25/11).
    for (const r of ['Kotsovolos GR', 'Κωτσόβολος', 'Public', 'Public GR', 'Sephora GR', 'e-shop.gr', 'AB Vassilopoulos', 'ΑΒ Βασιλόπουλος']) {
      assert.equal(isShown({ retailer: r }), false, r);
    }
    assert.equal(isShown({ retailer: 'X', productUrl: 'https://www.kotsovolos.gr/item' }), false);
    assert.equal(isShown({ retailer: 'Public Desire' }), true, 'another retailer whose name starts the same');
    assert.equal(isShown({ retailer: 'Parex GR' }), true, 'Linkwise retailers of the 13 sites may show');
    // The Hub's app file hides retailers without a new app version; a broken file hides nothing extra.
    assert.deepEqual(parseAppConfig({ hidden_retailers: ['Parex GR', ' ', 7, 'x'.repeat(81)] }), { hiddenRetailers: ['Parex GR'], megaStores: {} });
    assert.deepEqual(parseAppConfig(null), { hiddenRetailers: [], megaStores: {} });
    assert.deepEqual(parseAppConfig({ hidden_retailers: 'Parex GR' }), { hiddenRetailers: [], megaStores: {} });
    setHiddenRetailers(['Parex GR']);
    assert.equal(isShown({ retailer: 'parex gr ' }), false);
    const r = parseSearch({ ok: true, results: [
      { site: 'mgw', site_url: 'mensgearworld.com', id: 1, product_name: 'A', retailer: 'Parex GR' },
      { site: 'mgw', site_url: 'mensgearworld.com', id: 2, product_name: 'B', retailer: 'Amazon' },
      { site: 'mgw', site_url: 'mensgearworld.com', id: 3, product_name: 'C', retailer: 'Tooled Up' }
    ] });
    assert.deepEqual(r.products.map(p => p.id), ['3']);
    assert.deepEqual(parseDeals({ deals: [
      { id: 'a', retailer: 'Amazon', kind: 'code', start: '2026-11-20', end: '2026-12-01', link: 'https://mensgearworld.com/codes/' },
      { id: 'b', retailer: 'Parex GR', kind: 'code', start: '2026-11-20', end: '2026-12-01', link: 'https://mensgearworld.com/codes/' }
    ] }), []);
    // Delivery country: none = automatic (where the phone is), as in 1.0.1; a chosen one is sent to the Hub and the sites.
    setDeliveryCountry('');
    assert.equal(searchUrl('drill'), 'https://gearworldhub.com/api/search?q=drill');
    assert.equal(productsByIdUrl(world, ['5']), 'https://mensgearworld.com/api/products?ids=5&limit=1');
    setDeliveryCountry('GR');
    assert.equal(deliveryCountry(), 'GR');
    assert.equal(searchUrl('drill'), 'https://gearworldhub.com/api/search?q=drill&country=GR');
    assert.equal(worldProductsUrl(world, { page: 1 }), 'https://mensgearworld.com/api/products?page=1&limit=24&deliver_to=GR');
    assert.equal(productsByIdUrl(world, ['5']), 'https://mensgearworld.com/api/products?ids=5&limit=1&deliver_to=GR');
    setDeliveryCountry('FR');
    assert.equal(deliveryCountry(), '', 'only the countries the app is published in');
    assert.deepEqual([...DELIVERY_COUNTRIES], ['GB', 'GR', 'CY', 'PL', 'US', 'DE']);
    for (const c of DELIVERY_COUNTRIES) assert.ok(COUNTRY_NAMES[c], c);
  } finally {
    setClientVersion(''); setDeliveryCountry(''); setHiddenRetailers([]);
  }
});

test('alerts: only a lower, fresh, real price is told, once, and never a discount word', () => {
  const p = (price: number | null, checked: string | null, extra: Partial<{ currency: string; inStock: boolean | null }> = {}) =>
    ({ key: 'CGW:1047', name: 'Makita M9400', retailer: 'Tooled Up', price, currency: 'GBP', checked, inStock: true, ...extra });
  assert.equal(daysBetween('2026-11-23', '2026-11-25'), 2);
  assert.equal(daysBetween('x', '2026-11-25'), null);
  assert.equal(isFresh(p(10, '2026-11-23'), '2026-11-25'), true);
  assert.equal(isFresh(p(10, '2026-11-22'), '2026-11-25'), false, 'checked more than 2 days ago (lessons L211)');
  assert.equal(isFresh(p(10, '2026-11-26'), '2026-11-25'), false, 'never a day in the future');
  assert.equal(isFresh(p(null, '2026-11-25'), '2026-11-25'), false);
  assert.equal(isFresh(p(10, '2026-11-25', { inStock: false }), '2026-11-25'), false);
  let map = setAlert({}, p(100, null), true);
  assert.deepEqual(map, { 'CGW:1047': { price: 100, currency: 'GBP' } });
  let r = checkAlerts(map, [p(90, '2026-11-25')], '2026-11-25');
  assert.deepEqual(r.alerts, [{ key: 'CGW:1047', name: 'Makita M9400', retailer: 'Tooled Up', price: 90, currency: 'GBP', checked: '2026-11-25' }]);
  assert.deepEqual(r.map['CGW:1047'], { price: 90, currency: 'GBP' });
  assert.deepEqual(checkAlerts(r.map, [p(90, '2026-11-25')], '2026-11-25').alerts, [], 'the same price is told once');
  r = checkAlerts(r.map, [p(95, '2026-11-25')], '2026-11-25');
  assert.deepEqual(r.alerts, [], 'a higher price is not told');
  assert.equal(r.map['CGW:1047'].price, 95, 'but it becomes the last price seen');
  assert.deepEqual(checkAlerts(r.map, [p(50, '2026-11-20')], '2026-11-25').alerts, [], 'an old check is not told');
  assert.deepEqual(checkAlerts(r.map, [p(50, '2026-11-25', { currency: 'EUR' })], '2026-11-25').alerts, [], 'another currency is not compared');
  assert.deepEqual(checkAlerts({}, [p(1, '2026-11-25')], '2026-11-25').alerts, [], 'no alert, no notification');
  assert.deepEqual(setAlert(map, p(100, null), false), {});
  assert.deepEqual(setAlert({}, { key: 'BAD', price: 1, currency: 'GBP' }, true), {});
  assert.deepEqual(keepSaved({ 'CGW:1': { price: 1, currency: 'GBP' }, 'CGW:2': { price: 2, currency: 'GBP' } }, ['CGW:2']), { 'CGW:2': { price: 2, currency: 'GBP' } });
  assert.deepEqual(parseAlerts(JSON.stringify({ 'CGW:1': { price: 5, currency: 'EUR' }, bad: {}, 'CGW:2': { price: -1, currency: 'xx' } })),
    { 'CGW:1': { price: 5, currency: 'EUR' }, 'CGW:2': { price: null, currency: 'GBP' } });
  assert.deepEqual(parseAlerts('nope'), {});
  assert.ok(MAX_ALERTS <= MAX_SAVED);
});

test('texts: the 1.0.2 texts exist in all 12 languages, same placeholders, no shop or discount words', () => {
  const BAD = /\bshops?\b|shopping|\bpartners?\b|sponsor|\bcart\b|basket|trusted|price drop|discount|\bsale\b|%|έκπτωσ|προσφορ|Rabatt|Angebot|réduction|promo|soldes|sconto|offerta|descuento|oferta|desconto|korting|aanbieding|zbritje|ofert|reducere|скидк|акци|rabat|zniżk|promocj|wyprzedaż|obniżk/i;
  for (const l of LOCALES) {
    for (const k of RELEASE_KEYS) {
      const v = RELEASE_STRINGS[l.code]?.[k];
      assert.ok(typeof v === 'string' && v.trim(), `${l.code}.${k}`);
      assert.deepEqual((v.match(/\{\w+\}/g) ?? []).sort(), (RELEASE_STRINGS['en-GB'][k].match(/\{\w+\}/g) ?? []).sort(), `${l.code}.${k} placeholders`);
      assert.ok(!BAD.test(v), `${l.code}.${k}: ${v}`);
    }
    assert.equal(Object.keys(RELEASE_STRINGS[l.code]).length, RELEASE_KEYS.length, `${l.code}: no extra keys`);
  }
  // A price alert says the new price and the day it was checked.
  for (const l of LOCALES) assert.match(RELEASE_STRINGS[l.code].alertBody, /\{price\}.*\{date\}/, l.code);
});

test('Mega Stores and Amazon: Mega Stores opens in the phone browser, and no Amazon link is in the app', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const f of ['../src/app/(tabs)/settings.tsx', '../src/components/footer.tsx']) {
    // (the Home card has its own check below)
    const src = read(f);
    assert.match(src, /openInBrowser\(megaStoresUrl\(country, phoneRegion\(\)\)\)/, `${f}: Mega Stores opens in the phone's browser`);
    assert.ok(!/openSheet\((MEGA_STORES_URL|megaStoresUrl)/.test(src), `${f}: never in a sheet inside the app`);
  }
  assert.equal(MEGA_STORES_URL, 'https://megastoresgearworld.com/');
  // The page of the delivery country (Manager 25/11/2026); on "Automatic" the phone's country; else the main page.
  assert.equal(megaStoresUrl('DE'), 'https://megastoresgearworld.com/de/');
  assert.equal(megaStoresUrl('US', 'GB'), 'https://megastoresgearworld.com/us/');
  assert.equal(megaStoresUrl('PL'), 'https://megastoresgearworld.com/pl/');
  assert.equal(megaStoresUrl('GB', 'DE'), MEGA_STORES_URL, 'the chosen country decides: the UK opens the main page');
  assert.equal(megaStoresUrl('GR'), 'https://megastoresgearworld.com/gr/', 'Greece has its own page (checked 25/11/2026)');
  assert.equal(megaStoresUrl('CY'), 'https://megastoresgearworld.com/gr/', 'Cyprus opens the Greek page (owner 28/11/2026)');
  assert.equal(megaStoresUrl('', 'NL'), 'https://megastoresgearworld.com/nl/', 'the Netherlands (owner 28/11/2026)');
  assert.equal(megaStoresUrl('', 'de'), 'https://megastoresgearworld.com/de/', 'Automatic: the phone\'s country');
  assert.equal(megaStoresUrl('', ''), MEGA_STORES_URL);
  assert.equal(megaStoresUrl('', null), MEGA_STORES_URL);
  // The card on Home shows only where Mega Stores has a page (its main page says "no store for your country yet").
  for (const c of ['GB', 'GR', 'CY', 'DE', 'NL', 'PL', 'US']) assert.ok(hasMegaStoresPage(c) && hasMegaStoresPage('', c.toLowerCase()), c);
  for (const c of ['FR', 'IT', 'RO', '']) assert.ok(!hasMegaStoresPage('', c), c || 'none');
  assert.equal(megaStoresUrl('GB'), MEGA_STORES_URL, 'the UK: the main page shows UK visitors the UK stores (owner 28/11/2026)');
  const card = readFileSync(new URL('../src/components/mega-stores-card.tsx', import.meta.url), 'utf8');
  assert.match(card, /openInBrowser\(megaStoresUrl\(country, region\)\)/, 'the Home card opens the browser');
  assert.match(card, /if \(!hasMegaStoresPage\(country, region\)\) return null;/);
  assert.ok(!/openSheet/.test(card), 'never inside the app');
  assert.match(readFileSync(new URL('../src/app/(tabs)/index.tsx', import.meta.url), 'utf8'), /<MegaStoresCard \/>/);
  assert.ok(hasMegaStoresPage('', 'gr') && hasMegaStoresPage('', 'GB') && !hasMegaStoresPage('', null));
  const app = JSON.parse(read('../app.json')).expo;
  assert.equal(JSON.stringify(app).includes('megastoresgearworld'), false, 'no App Links / Universal Links for Mega Stores');
  // No Amazon address anywhere in the app's code or settings.
  const files: string[] = [];
  const walk = (dir: URL) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
      if (e.isDirectory()) walk(u); else if (/\.(tsx?|json|js)$/.test(e.name)) files.push(fileURLToPath(u));
    }
  };
  walk(new URL('../src/', import.meta.url));
  walk(new URL('../plugins/', import.meta.url));
  for (const f of [...files, fileURLToPath(new URL('../app.json', import.meta.url)), fileURLToPath(new URL('../eas.json', import.meta.url))]) {
    assert.ok(!/https?:\/\/[^\s'"`]*(amazon\.|amzn\.)|amzn\.to/i.test(readFileSync(f, 'utf8')), `${f}: no Amazon link`);
  }
});

test('busy sites: reads are asked again twice, after a growing wait and the Retry-After of the site, never a send', async () => {
  // Chat 1, 1/12/2026: the 503s are the sites' busy database; asking again at once adds to the load.
  assert.deepEqual(RETRY.waitMs, [2500, 6000]);
  assert.ok(RETRY.waitMs[1] > RETRY.waitMs[0] && RETRY.waitMs[0] >= 2000, 'a few seconds, longer the second time');
  assert.equal(retryAfterMs('5'), 5000);
  assert.equal(retryAfterMs(' 0 '), 0);
  assert.equal(retryAfterMs(null), 0);
  assert.equal(retryAfterMs('soon'), 0);
  assert.equal(retryAfterMs('Tue, 01 Dec 2026 15:00:08 GMT', Date.parse('Tue, 01 Dec 2026 15:00:00 GMT')), 8000);
  assert.equal(retryAfterMs('Tue, 01 Dec 2026 14:59:00 GMT', Date.parse('Tue, 01 Dec 2026 15:00:00 GMT')), 0);

  const realFetch = globalThis.fetch;
  const saved = { waitMs: [...RETRY.waitMs], maxWaitMs: RETRY.maxWaitMs };
  RETRY.waitMs = [1, 1];
  RETRY.maxWaitMs = 1500;
  const answers: (number | 'drop' | { status: number; retryAfter: string; body?: string })[] = [];
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    const a = answers.shift() ?? 200;
    if (a === 'drop') throw new TypeError('Network request failed');
    const status = typeof a === 'number' ? a : a.status;
    const headers = typeof a === 'number' ? undefined : { 'Retry-After': a.retryAfter };
    const body = typeof a === 'object' && a.body ? a.body : status === 200 ? '{"ok":true}' : '<html>Something went wrong</html>';
    return new Response(body, { status, headers });
  }) as typeof fetch;
  try {
    // A site answered 503 for a few seconds; the second or third try gets the products.
    answers.push(503, 503);
    calls = 0;
    assert.deepEqual(await fetchJson('https://example.com/api/products'), { ok: true });
    assert.equal(calls, 3);
    answers.push('drop');
    calls = 0;
    assert.deepEqual(await fetchJson('https://example.com/api/products'), { ok: true });
    assert.equal(calls, 2);
    // The site says how long to wait: the app waits that long before asking again.
    answers.push({ status: 503, retryAfter: '1' });
    calls = 0;
    const t0 = Date.now();
    assert.deepEqual(await fetchJson('https://one.example.org/api/products'), { ok: true });
    assert.equal(calls, 2);
    assert.ok(Date.now() - t0 >= 950, 'waited for Retry-After');
    // Chat 4, 1/12/2026: a busy site answers {"ok":false,"error":"busy"}, 503 and Retry-After: 60. The app does not
    // keep the person waiting a minute: it says "busy, try again in a minute" and does not ask that site again until
    // the minute has passed, not even when the person presses "Try again". Other sites are asked as usual.
    answers.push({ status: 503, retryAfter: '60', body: '{"ok":false,"error":"busy"}' });
    calls = 0;
    let first: unknown = null;
    await assert.rejects(fetchJson('https://busy.example.net/api/products?category=x'), (e: unknown) => { first = e; return true; });
    assert.equal(calls, 1);
    assert.ok(first instanceof ApiError && first.status === 503 && first.message === 'busy' && first.retryAfterMs === 60000);
    assert.ok(isBusy(first));
    assert.equal(errorKey(first), 'busyError');
    let again: unknown = null;
    await assert.rejects(fetchJson('https://busy.example.net/api/products?category=y'), (e: unknown) => { again = e; return true; });
    assert.equal(calls, 1, 'the busy site is not asked again before Retry-After');
    assert.ok(isBusy(again) && again instanceof ApiError && again.retryAfterMs > 55000 && again.retryAfterMs <= 60000);
    assert.deepEqual(await fetchJson('https://other.example.net/api/products'), { ok: true });
    assert.equal(calls, 2);
    // A 502/503/504 is the site, not the person's internet; no internet or another error: the usual message.
    assert.equal(errorKey(new ApiError('HTTP 503', 503)), 'busyError');
    assert.equal(errorKey(new ApiError('network')), 'loadError');
    assert.equal(errorKey(new ApiError('timeout')), 'loadError');
    assert.equal(errorKey(new ApiError('HTTP 404', 404)), 'loadError');
    assert.equal(errorKey(new Error('load')), 'loadError');
    // Still busy after 3 tries: the person sees "Could not load" and can try again.
    answers.push(503, 503, 503);
    calls = 0;
    await assert.rejects(fetchJson('https://example.com/api/products'), (e: unknown) => e instanceof ApiError && e.status === 503);
    assert.equal(calls, 3);
    // Not busy (404) or a send (POST, the newsletter): never asked again.
    answers.push(404);
    calls = 0;
    await assert.rejects(fetchJson('https://example.com/x'), (e: unknown) => e instanceof ApiError && e.status === 404);
    assert.equal(calls, 1);
    answers.push(503);
    calls = 0;
    await assert.rejects(fetchJson('https://example.com/api/subscribe', { method: 'POST', body: '{}' }));
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
    RETRY.waitMs = saved.waitMs;
    RETRY.maxWaitMs = saved.maxWaitMs;
  }
  // Site lists wait up to 25 s (Greek delivery took 11-14 s on some sites, 1/12/2026).
  const api = readFileSync(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
  assert.match(api, /worldProductsUrl\(world, opts\), \{\}, 25000\)/);
  assert.match(api, /productsByIdUrl\(world, ids\), \{\}, 25000\)/);
});

test('Mega Stores card: the stores of the country pass by, never the 5 big Linkwise retailers; Amazon only as a UK name', () => {
  setHiddenRetailers([]);
  // Greece and Cyprus: the Greek page without Κωτσόβολος, Public, Sephora, e-shop.gr and ΑΒ Βασιλόπουλος (L226).
  const gr = megaStoreNames('GR');
  assert.deepEqual(gr, ['Kouzinika', 'Katoikein', 'Minipini', 'XXXL Leo', 'CasualShoes', 'Parex', 'Tsakiris Mallas']);
  assert.deepEqual(megaStoreNames('CY'), gr, 'Cyprus has the Greek page');
  assert.deepEqual(megaStoreNames('', 'gr'), gr, 'Automatic: the phone\'s country');
  // The UK: "Amazon" as a name on the card (owner 10/12/2026), the rest as before; "Westwing DE" reads "Westwing".
  const gb = megaStoreNames('GB');
  assert.equal(gb.length, 10);
  assert.deepEqual(gb.slice(0, 2), ['Amazon', 'eBay'], 'both on megastoresgearworld.com (/stores/ebay/ live 10/12/2026)');
  assert.ok(gb.includes('AliExpress') && gb.includes('Tooled Up') && !gb.includes('Amazon UK'));
  assert.deepEqual(megaStoreNames('DE').slice(0, 2), ['Westwing', 'La Redoute']);
  assert.ok(megaStoreNames('NL').includes('Autobandenmarkt.nl') && megaStoreNames('PL').includes('AliExpress'));
  assert.equal(megaStoreNames('US')[0], 'TEMU');
  for (const c of ['FR', 'IT', '']) assert.deepEqual(megaStoreNames('', c), [], c || 'none');
  // Every list, of every country: no big Linkwise retailer, no repeats; Amazon/eBay only as the UK's names.
  for (const c of ['GB', 'GR', 'CY', 'DE', 'NL', 'PL', 'US']) {
    const names = megaStoreNames(c);
    assert.ok(names.length > 0, c);
    for (const n of names) {
      const nameOnly = c === 'GB' && (n === 'Amazon' || n === 'eBay');
      assert.ok((nameOnly || isShown({ retailer: n })) && !/κωτσ|kotsov|^public$|sephora|e-shop|βασιλ|vassil/i.test(n), `${c}: ${n}`);
      if (!nameOnly) assert.ok(!/amazon|ebay/i.test(n), `${c}: ${n}`);
    }
    assert.equal(new Set(names.map(n => n.toLowerCase())).size, names.length, `${c}: no repeats`);
  }
  // The Hub's newer lists win (app-config.json "mega_stores"), checked the same way; a broken list is dropped.
  const live = parseAppConfig({ mega_stores: { gb: ['Joybuy', 'Amazon UK', 'joybuy', 'New Store UK', 7, ' '], GR: ['Public', 'Parex GR'], XXX: ['a'], DE: 'x' } }).megaStores;
  assert.deepEqual(Object.keys(live).sort(), ['GB', 'GR']);
  assert.deepEqual(megaStoreNames('GB', null, live), ['Joybuy', 'Amazon', 'New Store']);
  assert.deepEqual(megaStoreNames('CY', null, live), ['Parex'], 'Cyprus follows the Greek list from the Hub');
  assert.deepEqual(megaStoreNames('DE', null, live).slice(0, 1), ['Westwing'], 'no list from the Hub: the app\'s own');
  assert.deepEqual(megaStoreNames('FR', null, { FR: ['A'] }), [], 'no card where Mega Stores has no page');
  setHiddenRetailers(['Parex GR']);
  assert.ok(!megaStoreNames('GR').includes('Parex'), 'a retailer the Hub hides is hidden here too');
  setHiddenRetailers([]);
  // The names on the card: slow, stopped by a finger, still with Reduce motion or a screen reader, read once.
  const card = readFileSync(new URL('../src/components/mega-stores-card.tsx', import.meta.url), 'utf8');
  assert.match(card, /megaStoreNames\(country, region, megaStores\)/);
  assert.match(card, /<StoreTicker [^>]*onPress=\{open\}/, 'a tap on the names opens the same page, in the browser');
  const ticker = readFileSync(new URL('../src/components/store-ticker.tsx', import.meta.url), 'utf8');
  assert.match(ticker, /isReduceMotionEnabled\(\)/);
  assert.match(ticker, /isScreenReaderEnabled\(\)/);
  assert.match(ticker, /onPressIn=\{\(\) => setHeld\(true\)\}/);
  assert.match(ticker, /accessibilityElementsHidden/);
  assert.ok(!/openSheet|amazon/i.test(ticker));
});

test('Mega Stores card, owner 10/12/2026: "Amazon" and "eBay" as UK names only; no Amazon or eBay product, price, link or search', () => {
  setHiddenRetailers([]);
  // The Hub's UK list today (app-config.json, 10/12/2026): "Amazon" first, no eBay yet.
  const hubGb = { GB: ['Amazon', 'AliExpress UK', 'Joybuy', 'Tooled Up'] };
  assert.deepEqual(megaStoreNames('GB', null, hubGb), ['Amazon', 'AliExpress', 'Joybuy', 'Tooled Up']);
  // eBay appears once the Mega Stores list has it, in its own spelling, as text.
  const withEbay = { GB: ['Amazon UK', 'eBay UK', 'EBAY', 'Joybuy'] };
  assert.deepEqual(megaStoreNames('GB', null, withEbay), ['Amazon', 'eBay', 'Joybuy'], 'one each, written "Amazon" and "eBay"');
  // The Hub can take eBay off (if eBay does not approve the app) without a new app version (Android).
  setHiddenRetailers(['eBay']);
  assert.deepEqual(megaStoreNames('GB', null, withEbay), ['Amazon', 'Joybuy']);
  setHiddenRetailers(['eBay UK']);
  assert.deepEqual(megaStoreNames('GB', null, withEbay), ['Amazon', 'Joybuy']);
  setHiddenRetailers([]);
  // Only the UK card: other countries never show them.
  for (const c of ['DE', 'US', 'PL', 'NL', 'GR', 'CY']) {
    assert.deepEqual(megaStoreNames(c, null, { [c === 'CY' ? 'GR' : c]: ['Amazon', 'eBay', 'Amazon DE', 'Store X'] }), ['Store X'], c);
  }
  // Everywhere else in the app they stay out: products, prices, links, search, picks, saved.
  for (const retailer of ['Amazon', 'Amazon UK', 'eBay', 'eBay UK', 'EBAY', 'e-bay']) assert.equal(isShown({ retailer }), false, retailer);
  for (const url of ['https://www.ebay.co.uk/itm/123', 'https://rover.ebay.com/rover/1/710', 'https://ebay.com/', 'https://www.amazon.co.uk/dp/B0']) {
    assert.equal(isShown({ retailer: 'Store X', outUrl: url }), false, url);
  }
  for (const retailer of ['Bombay Duck', 'Debay Tools', 'Tooled Up']) assert.equal(isShown({ retailer }), true, retailer);
  const row = (site: string, id: number, retailer: string) => ({ id, site, site_name: site, site_url: `https://${site}.example.com`,
    product_name: `Product ${id}`, retailer, price: 9.99, currency: 'GBP', stock_status: 'in_stock',
    image_url: `https://img.example.com/${id}.jpg`, page_url: `https://${site}.example.com/?highlight=${id}`, checked_at: '' });
  const picks = parsePicks({ ok: true, country_code: 'GB', results: [row('tgw', 1, 'eBay UK'), row('cgw', 2, 'Amazon'), row('hgw', 3, 'Tooled Up'), row('kgw', 4, 'Joybuy')] });
  assert.deepEqual(picks.products.map(p => p.retailer), ['Tooled Up', 'Joybuy'], 'picks: no Amazon or eBay');
  // The card shows text only: no logo or picture of a store.
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const ticker = read('../src/components/store-ticker.tsx');
  assert.ok(!/<Image|expo-image|logo/i.test(ticker), 'names only, no logo');
  assert.match(read('../src/components/mega-stores-card.tsx'), /openInBrowser\(megaStoresUrl\(country, region\)\)/);
  // No eBay address anywhere in the app's code or settings (as for Amazon).
  for (const f of files('../src/')) assert.ok(!/https?:\/\/[^\s'"`]*ebay\./i.test(readFileSync(f, 'utf8')), `${f}: no eBay link`);
  assert.ok(!/ebay\./i.test(read('../app.json')) && !/ebay\./i.test(read('../eas.json')));
});

test('updates and notifications: remote updates per version, push only after the switch, nothing asked at start', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const app = JSON.parse(read('../app.json')).expo;
  const eas = JSON.parse(read('../eas.json'));
  const pkg = JSON.parse(read('../package.json'));
  // 1.0.9 (owner 23/12/2026): the first store build with Gear World push; a new store build, never an OTA to 1.0.3.
  assert.equal(app.version, '1.0.9');
  assert.equal(pkg.version, '1.0.9');
  assert.deepEqual(app.runtimeVersion, { policy: 'appVersion' }, 'an update reaches only phones with the same app version');
  assert.equal(app.updates.url, undefined, 'the Expo project address is added on the PC by gw-app-dev, never kept in the repo');
  assert.equal(app.extra, undefined, 'no projectId in the repo');
  assert.equal(eas.build.production.channel, 'production');
  assert.equal(eas.build.preview.channel, 'preview');
  assert.equal(eas.cli.appVersionSource, 'remote', 'the Android versionCode and iOS buildNumber are counted by EAS');
  assert.equal(eas.build.production.autoIncrement, true, 'each store build gets the next versionCode / buildNumber');
  assert.equal(app.android.versionCode, undefined, 'no versionCode in app.json (the remote count decides)');
  assert.equal(app.ios.buildNumber, undefined);
  const notif = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
  assert.ok(notif, 'expo-notifications plugin');
  assert.equal(notif[1].enableRemoteNotifications, true, 'push (1.0.9): the iPhone gets aps-environment');
  assert.equal(notif[1].mode, 'production', 'iPhone 1.0.9 (30/12/2026): App Store builds get aps-environment production (APNs)');
  assert.equal(notif[1].icon, './assets/brand/adaptive-monochrome.png');
  assert.equal(notif[1].color, '#FFC23D');
  assert.ok(app.android.blockedPermissions.includes('com.google.android.gms.permission.AD_ID'), 'AD_ID stays blocked with Firebase');
  assert.ok(app.plugins.includes('expo-background-task'));
  assert.ok(app.plugins.includes('./plugins/portrait-optional'));
  assert.match(read('../plugins/portrait-optional.js'), /android\.hardware\.screen\.portrait[\s\S]*'android:required': 'false'/);
  for (const k of ['expo-updates', 'expo-notifications', 'expo-background-task', 'expo-task-manager']) assert.ok(pkg.dependencies[k], k);
  // The notification permission is asked only when someone turns on a price alert, or taps «Θύμισέ μου» (21/12/2026),
  // or saves their first «Ψάξε για μένα» search (23/12/2026), or turns on the Gear World push switch (1.0.9).
  const ask = files('../src/').filter(f => /Notifications\.requestPermissionsAsync|allowNotifications\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(ask.map(f => f.split(/[\\/]src[\\/]/)[1].replace(/\\/g, '/')).sort(),
    ['app/remind.tsx', 'components/search-alert-save.tsx', 'lib/notify.ts', 'lib/push.ts', 'lib/saved-context.tsx']);
  assert.match(read('../src/lib/saved-context.tsx'), /toggleAlert = useCallback\(async[\s\S]*allowNotifications\(locale\)/);
  // The background check is defined when the app's code loads.
  assert.match(read('../src/app/_layout.tsx'), /import '@\/lib\/price-task';/);
});

// ---------- version 1.0.4 (8/12/2026): the iPhone after Apple's guideline 5.6 review of 7/12/2026 ----------
test('1.0.4 iPhone: no remote updates, no file from our server that changes what it shows; Android keeps them', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const require = createRequire(import.meta.url);
  const appConfig = require('../app.config.js') as (a: { config: Record<string, unknown> }) => Record<string, unknown>;
  const base = JSON.parse(read('../app.json')).expo;
  const before = process.env.EAS_BUILD_PLATFORM;
  try {
    process.env.EAS_BUILD_PLATFORM = 'ios';
    const ios = appConfig({ config: structuredClone(base) }) as { updates: Record<string, unknown>; version: string };
    assert.equal(ios.updates.enabled, false, 'the iPhone build: EXUpdatesEnabled = false');
    assert.equal(ios.updates.checkAutomatically, 'NEVER');
    assert.equal(ios.version, '1.0.9', 'the version in app.json');
    process.env.EAS_BUILD_PLATFORM = 'android';
    const android = appConfig({ config: structuredClone(base) }) as { updates: Record<string, unknown> };
    assert.equal(android.updates.enabled, undefined, 'Android keeps its remote updates for fixes');
    assert.equal(android.updates.checkAutomatically, 'ON_LOAD');
    delete process.env.EAS_BUILD_PLATFORM;
    assert.deepEqual(appConfig({ config: structuredClone(base) }), base, 'eas update and the PC: app.json as it is');
  } finally {
    if (before === undefined) delete process.env.EAS_BUILD_PLATFORM; else process.env.EAS_BUILD_PLATFORM = before;
  }
  assert.match(read('../../../tools/gw-app-dev.ps1'), /@\('update', '--channel', 'production', '--platform', 'android'/, 'remote updates are sent to Android only');
  // Second lock, inside the iOS project itself (tested with prebuild 8/12/2026: iOS EXUpdatesEnabled false, Android true).
  assert.ok(base.plugins.includes('./plugins/ios-no-updates'));
  const plugin = read('../plugins/ios-no-updates.js');
  assert.match(plugin, /withExpoPlist/);
  assert.match(plugin, /EXUpdatesEnabled = false/);
  assert.match(plugin, /EXUpdatesCheckOnLaunch = 'NEVER'/);
  assert.ok(!/withAndroid/.test(plugin), 'Android is not touched');
  // The retailers the iPhone does not show are fixed in the build (the Hub's list on 8/12/2026).
  assert.deepEqual([...IOS_HIDDEN_RETAILERS], ['bol.com']);
  setHiddenRetailers(IOS_HIDDEN_RETAILERS);
  assert.equal(isShown({ retailer: 'bol.com' }), false);
  assert.equal(isShown({ retailer: 'Amazon UK' }), false, 'Amazon: never, in every build');
  assert.equal(isShown({ retailer: 'Tooled Up' }), true);
  setHiddenRetailers([]);
  const settings = read('../src/lib/settings-context.tsx');
  assert.match(settings, /export const READS_APP_CONFIG = !IPHONE_RULES;/);
  assert.match(read('../src/lib/iphone-rules.ts'), /export const IPHONE_RULES = Platform\.OS === 'ios' \|\| process\.env\.EXPO_PUBLIC_STORE_SHOTS === 'ios';/);
  assert.match(settings, /if \(!READS_APP_CONFIG\) setHiddenRetailers\(IOS_HIDDEN_RETAILERS\);/, 'at start');
  assert.match(settings, /if \(!READS_APP_CONFIG\) \{\s*setHiddenRetailers\(IOS_HIDDEN_RETAILERS\);\s*return \{ country: code, megaStores: \{\} \};/,
    'the background price check too: no stored copy of the Hub file on the iPhone');
  assert.match(settings, /if \(READS_APP_CONFIG\) getAppConfig\(\)/, 'the Hub file is read only off the iPhone');
  assert.equal((read('../src/lib/api.ts').match(/getAppConfig\(/g) ?? []).length, 1, 'one reader of app-config.json');
  const deals = read('../src/lib/use-deals.ts');
  assert.match(deals, /const READS_SEASON_SWITCHES = !IPHONE_RULES;/);
  assert.match(deals, /const OWN_SEASONS = READS_SEASON_SWITCHES \? SEASONS_ON_DEFAULT : IOS_SEASONS_ON;/);
  assert.match(deals, /READS_SEASON_SWITCHES \? parseSeasonsOn\(data\) : OWN_SEASONS/, 'iPhone: no season switch, no season on');
  assert.ok(!/SEASONS_ON_DEFAULT \}/.test(deals) && !/\?\? SEASONS_ON_DEFAULT/.test(deals), 'every fallback is OWN_SEASONS');
  // Nothing in the app looks for App Review or changes by the build's review state.
  for (const f of files('../src/')) assert.ok(!/review(er)?Mode|isReview|appReview|TestFlight|sandbox/i.test(readFileSync(f, 'utf8')), f);
});

test('iPhone 1.0.6, owner 18/12/2026 («ΕΓΚΡΙΝΩ ΜΠΑΡΑ MEGA STORES ΣΤΟ IPHONE»): one Mega Stores bar, no retailer names', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const bar = read('../src/components/mega-stores-bar.tsx');
  // It opens megastoresgearworld.com in the browser, at the delivery country's page, never inside the app.
  assert.match(bar, /const open = \(\) => openInBrowser\(megaStoresUrl\(country, region\)\);/);
  assert.match(bar, /if \(!hasMegaStoresPage\(country, region\)\) return null;/);
  for (const c of IOS_DELIVERY_COUNTRIES) assert.ok(hasMegaStoresPage(c), `Mega Stores has a page for ${c}`);
  assert.equal(megaStoresUrl('GB'), 'https://megastoresgearworld.com/');
  assert.equal(megaStoresUrl('GR'), 'https://megastoresgearworld.com/gr/');
  // No retailer names and nothing from our server: no ticker, no list, no app-config.
  assert.doesNotMatch(bar, /megaStoreNames|StoreTicker|megaStores\b|Amazon|eBay|fetch\(/);
  // The words are the ones the Android card has in all 12 languages; a finger-size link with a spoken hint (L35).
  assert.match(bar, /<Txt style=\{s\.title\}>Mega Stores<\/Txt>/);
  assert.match(bar, /\{t\('megaText'\)\}/);
  assert.match(bar, /accessibilityRole="link"[\s\S]{0,160}accessibilityHint=\{t\('opensBrowser'\)\}/);
  assert.match(bar, /minHeight: 56/);
  const texts = read('../src/i18n/release-strings.ts').match(/megaText: "[^"]+"/g) ?? [];
  assert.equal(texts.length, 12, 'megaText in the 12 languages');
  for (const x of texts) assert.doesNotMatch(x, /\b(all|sale|shop|official|lowest)\b/i, x);
});

test('iPhone 1.0.4, owner 10/12/2026 ("nothing hidden, as simple as possible"), with the countries of 1.0.7: one Home picture, no Mega Stores card', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  // Delivery country (1.0.7, owner 21/12/2026): the six countries of Google Play, never "automatic"; the phone's region
  // when it is one of them, else the United Kingdom. The person's choice stays.
  assert.deepEqual([...IOS_DELIVERY_COUNTRIES], ['GB', 'GR', 'CY', 'PL', 'US', 'DE']);
  assert.deepEqual([...IOS_DELIVERY_COUNTRIES].sort(), [...DELIVERY_COUNTRIES].sort(), 'the same countries as Android');
  assert.equal(iosDeliveryCountry(null, 'US'), 'US', 'a phone in the US: the US');
  assert.equal(iosDeliveryCountry(null, 'FR'), 'GB', 'a phone elsewhere: the UK');
  assert.equal(iosDeliveryCountry('', ''), 'GB');
  assert.equal(iosDeliveryCountry(undefined, 'gr'), 'GR', 'a Greek phone: Greece');
  assert.equal(iosDeliveryCountry(null, 'CY'), 'CY', 'Cyprus: Cyprus (the Greek Mega Stores page)');
  assert.equal(iosDeliveryCountry(null, 'de'), 'DE');
  assert.equal(iosDeliveryCountry(null, 'PL'), 'PL');
  assert.equal(iosDeliveryCountry('GR', 'US'), 'GR', 'the person\'s choice stays');
  assert.equal(iosDeliveryCountry('GB', 'GR'), 'GB');
  assert.equal(iosDeliveryCountry('PL', 'GB'), 'PL');
  for (const c of ['NL', 'BE', 'IE', 'XX', 'gb', 7]) assert.equal(iosDeliveryCountry(c, 'FR'), 'GB', String(c));
  const settings = read('../src/lib/settings-context.tsx');
  assert.match(settings, /export const IPHONE_SET_COUNTRY = IPHONE_RULES;/);
  assert.match(settings, /if \(IPHONE_SET_COUNTRY\) setDeliveryCountry\(iosDeliveryCountry\(null, phoneRegion\(\)\)\);/, 'from the first request');
  assert.match(settings, /const code: Country \| '' = IPHONE_SET_COUNTRY \? iosDeliveryCountry\(country, phoneRegion\(\)\)/, 'stored, and in the background check');
  assert.match(settings, /if \(IPHONE_SET_COUNTRY && code && country !== code\) await AsyncStorage\.setItem\(COUNTRY_KEY, code\)/, 'the first default is stored');
  assert.match(settings, /useState<Country \| ''>\(\(\) => \(IPHONE_SET_COUNTRY \? iosDeliveryCountry\(null, phoneRegion\(\)\) : ''\)\)/);
  assert.match(settings, /const code: Country \| '' = IPHONE_SET_COUNTRY \? iosDeliveryCountry\(chosen, phoneRegion\(\)\) : chosen;/);
  const screen = read('../src/app/(tabs)/settings.tsx');
  assert.match(screen, /\{!IPHONE_SET_COUNTRY && <Row label=\{t\('deliverAuto'\)\}/, 'no "automatic" on the iPhone');
  assert.match(screen, /\(IPHONE_SET_COUNTRY \? IOS_DELIVERY_COUNTRIES : DELIVERY_COUNTRIES\)\.map\(/);
  // Home: the same picture every day of the year, nothing that changes with the date.
  assert.deepEqual(Object.keys(IOS_SEASONS_ON).sort(), Object.keys(SEASONS_ON_DEFAULT).sort());
  assert.ok(Object.values(IOS_SEASONS_ON).every(v => v === false));
  for (let ms = Date.UTC(2026, 0, 1, 12); ms < Date.UTC(2028, 0, 1); ms += 86400000) {
    const slides = heroSlides(ms, IOS_SEASONS_ON);
    assert.deepEqual(slides.map(x => x.id), ['all-worlds'], new Date(ms).toISOString());
  }
  // No Mega Stores card on the iPhone (1.0.6: a plain bar in its place, see its own test); Android keeps the card.
  assert.match(settings, /export const SHOWS_MEGA_STORES = !IPHONE_RULES;/);
  assert.match(read('../src/app/(tabs)/index.tsx'), /\{SHOWS_MEGA_STORES \? <MegaStoresCard \/> : <MegaStoresBar \/>\}/);
  assert.match(screen, /\{SHOWS_MEGA_STORES && <Row label="Mega Stores/);
  assert.match(read('../src/components/footer.tsx'), /\{SHOWS_MEGA_STORES && \(\s*<Pressable[\s\S]{0,160}megaStoresUrl/);
  // Apple-reviewer pass (10/12/2026): no "Codes and campaigns" and no deals file on the iPhone.
  const deals = read('../src/lib/use-deals.ts');
  assert.match(deals, /const READS_DEALS = !IPHONE_RULES;/);
  assert.match(deals, /function fetchDeals\(force: boolean\): Promise<DealsData> \{\s*if \(!READS_DEALS\) return Promise\.resolve\(NO_DEALS\);/);
  assert.match(deals, /const NO_DEALS: DealsData = \{ deals: \[\], seasonsOn: IOS_SEASONS_ON \};/);
  // The delivery country in plain sight under the search, a tap to Settings.
  const home = read('../src/app/(tabs)/index.tsx');
  assert.match(home, /\{IPHONE_SET_COUNTRY && isCountry\(country\) \? \(\s*<Pressable accessibilityRole="button" onPress=\{\(\) => router\.navigate\('\/settings'\)\} style=\{s\.country\}>/);
  assert.match(home, /country: \{ minHeight: 44/, 'a finger-size line (L35)');
  // The first screen waits for the stored country, and an answer for an older country never replaces the newer one.
  const layout = read('../src/app/_layout.tsx');
  assert.match(layout, /if \(ready && theme\.ready && settings\.ready && codeReady\) SplashScreen\.hideAsync\(\)/);
  assert.match(read('../src/lib/use-picks.ts'), /fetchPicks\(force, country\)\.then\(p => \{ if \(current\.current === country\) setPicks\(p\); \}\);/);
  // The world page's title is white on its picture in both themes.
  assert.match(read('../src/app/world/[key].tsx'), /<DarkScope>\s*<View style=\{s\.heroText\}>/);
  // Photo search says where the photo goes (guideline 5.1.2: a third-party AI), in all 12 languages and the iPhone texts.
  const strings = read('../src/i18n/app-strings.ts');
  const notes = strings.match(/photoNote: "[^"]+"/g) ?? [];
  assert.equal(notes.length, 12);
  for (const n of notes) assert.match(n, /Cloudflare Workers AI/, n);
  const appJson = read('../app.json');
  assert.match(appJson, /"cameraPermission": "[^"]*Cloudflare Workers AI[^"]*"/);
  assert.match(appJson, /"photosPermission": "[^"]*Cloudflare Workers AI[^"]*"/);
  for (const f of files('../src/')) {
    const src = readFileSync(f, 'utf8');
    // Every other Mega Stores link or card is Android-only; the iPhone has only the bar (1.0.6), which names no retailer.
    if (/megaStoresUrl\(|<MegaStoresCard/.test(src) && !/mega-stores-(card|bar)\.tsx$|client\.ts$/.test(f)) assert.match(src, /SHOWS_MEGA_STORES (&&|\? <MegaStoresCard \/> : <MegaStoresBar \/>)/, f);
  }
});

test('delivery country (10/12/2026): a Hub result shows only where its retailer delivers; counts are of what shows', () => {
  const row = (site: string, id: number, to: string[] | undefined) => ({ id, site, site_name: site, site_url: `https://${site}.example.com`,
    product_name: `P${id}`, retailer: 'Store X', price: 10, currency: 'EUR', image_url: 'https://cdn.example.com/a.jpg', delivers_to: to });
  assert.equal(deliversTo({ delivers_to: ['GB'] }, 'GR'), false);
  assert.equal(deliversTo({ delivers_to: ['gb', 'GR'] }, 'GR'), true);
  assert.equal(deliversTo({ delivers_to: [] }, 'GR'), true, 'no list: it stays');
  assert.equal(deliversTo({}, 'GR'), true);
  assert.equal(deliversTo({ delivers_to: ['GB'] }, ''), true, 'no chosen country: nothing is dropped');
  const results = [row('tgw', 1, ['GB']), row('tgw', 2, ['GB', 'GR']), row('cgw', 3, ['GR']), row('cgw', 4, undefined), row('hgw', 5, ['GB'])];
  const gr = parseSearch({ ok: true, sites: { tgw: 40, cgw: 30, hgw: 9 }, results }, 'GR');
  assert.deepEqual(gr.products.map(p => p.id), ['2', '3', '4']);
  assert.deepEqual(gr.counts, { TGW: 1, CGW: 2 }, 'the counts of the products shown, not the Hub\'s totals');
  const gb = parseSearch({ ok: true, results }, 'GB');
  assert.deepEqual(gb.products.map(p => p.id), ['1', '2', '4', '5']);
  const picks = parsePicks({ ok: true, country_code: 'GR', results }, 'GR');
  assert.deepEqual(picks.products.map(p => p.id), ['2', '3', '4']);
  assert.deepEqual(picks.worlds, ['TGW', 'CGW']);
});

function files(rel: string): string[] {
  const out: string[] = [];
  const walk = (dir: URL) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
      if (e.isDirectory()) walk(u); else if (/\.tsx?$/.test(e.name)) out.push(fileURLToPath(u));
    }
  };
  walk(new URL(rel, import.meta.url));
  return out;
}

// ---------- version 1.0.3 (Idea 17 Γ, owner 25/11/2026): a light theme, chosen in Settings ----------

function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('theme: both themes have the same colours, and every text colour reads at least 4.5:1 (owner is colour-blind, L35)', () => {
  assert.deepEqual(Object.keys(LIGHT).sort(), Object.keys(DARK).sort());
  assert.equal(PALETTES.dark, DARK);
  assert.equal(PALETTES.light, LIGHT);
  for (const P of [DARK, LIGHT]) {
    for (const fg of ['text', 'muted', 'faint', 'gold', 'blue'] as const) {
      for (const bg of ['bg', 'card', 'cardHigh'] as const) {
        assert.ok(contrast(P[fg], P[bg]) >= 4.5, `${P.mode}: ${fg} on ${bg} = ${contrast(P[fg], P[bg]).toFixed(2)}`);
      }
    }
    assert.ok(contrast(P.onGold, P.goldFill) >= 4.5, `${P.mode}: button words on gold`);
  }
  assert.ok(contrast(LIGHT.text, LIGHT.bg) > 10 && contrast(DARK.text, DARK.bg) > 10, 'body text is very clear in both');
  // Choosing: light until the person chooses dark (owner, 25/11/2026), "system" follows the phone, light when it does not say.
  assert.equal(DEFAULT_THEME, 'light');
  assert.deepEqual([...THEME_CHOICES], ['light', 'dark', 'system'], 'Light is first in Settings');
  assert.equal(resolveMode('light', 'dark'), 'light');
  assert.equal(resolveMode('dark', 'light'), 'dark');
  assert.equal(resolveMode('system', 'light'), 'light');
  assert.equal(resolveMode('system', 'dark'), 'dark');
  assert.equal(resolveMode('system', null), 'light');
  assert.equal(resolveMode('system', 'unspecified'), 'light');
  assert.ok(isThemeChoice('system') && !isThemeChoice('blue') && !isThemeChoice(null));
});

test('theme: every screen takes its colours from the chosen theme; the brand bars stay dark', () => {
  const read = (f: string) => readFileSync(f, 'utf8');
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  assert.equal(app.userInterfaceStyle, 'automatic', 'the app can know the phone\'s light or dark setting');
  for (const f of files('../src/')) {
    const src = read(f);
    const rel = f.split(/[\\/]src[\\/]/)[1];
    assert.ok(!/import \{[^}]*\bC\b[^}]*\} from '@\/theme'/.test(src), `${rel}: no fixed colours imported`);
    assert.ok(!/SafeAreaView/.test(src) || rel === 'components/ui.tsx', `${rel}: screens use <Screen>, whose top strip stays dark`);
    // A style block that is made once (not per theme) may use colours only in the always-dark picture cards.
    for (const m of src.matchAll(/^const \w+ = StyleSheet\.create\(\{[\s\S]*?^\}\);/gm)) {
      if (/\bC\./.test(m[0])) assert.match(src, /^const C = DARK;$/m, `${rel}: colours in a fixed style block`);
    }
  }
  const ui = read(fileURLToPath(new URL('../src/components/ui.tsx', import.meta.url)));
  assert.match(ui, /export function Screen[\s\S]*backgroundColor: DARK\.bgDeep/, 'the strip under the status bar is dark in both themes');
  assert.match(ui, /export function TopBar[\s\S]*<BrandBar>/);
  assert.match(read(fileURLToPath(new URL('../src/app/(tabs)/index.tsx', import.meta.url))), /<BrandBar style=\{s\.topbar\}>/, 'the logo stays on dark navy');
  assert.match(read(fileURLToPath(new URL('../src/app/(tabs)/_layout.tsx', import.meta.url))), /const C = DARK;/, 'the tab bar stays dark');
  assert.match(read(fileURLToPath(new URL('../src/app/_layout.tsx', import.meta.url))), /<StatusBar style="light" \/>/);
  const settings = read(fileURLToPath(new URL('../src/app/(tabs)/settings.tsx', import.meta.url)));
  assert.match(settings, /THEME_CHOICES\.map\(c => <Row[^>]*selected=\{theme\.choice === c\}/, 'Settings: Dark, Light, Same as the phone');
  // Bright gold is only a fill (with dark words on it); gold words use the theme's readable gold.
  for (const f of files('../src/')) assert.ok(!/backgroundColor: C\.gold\b/.test(read(f)), `${f}: gold fills use goldFill`);
});

test('first start: a new install starts the newest code at once (owner 3/12/2026: Mega Stores only after a restart)', async () => {
  assert.ok(FIRST_START_WAIT_MS >= 3000 && FIRST_START_WAIT_MS <= 8000, 'the splash waits a few seconds at most');
  const fake = (o: Partial<UpdatesLike> & { delayMs?: number }) => {
    const calls: string[] = [];
    const wait = () => new Promise(r => setTimeout(r, o.delayMs ?? 0));
    const u: UpdatesLike = {
      isEnabled: o.isEnabled ?? true,
      isEmbeddedLaunch: o.isEmbeddedLaunch ?? true,
      checkForUpdateAsync: o.checkForUpdateAsync ?? (async () => { calls.push('check'); await wait(); return { isAvailable: true }; }),
      fetchUpdateAsync: o.fetchUpdateAsync ?? (async () => { calls.push('fetch'); await wait(); return { isNew: true }; }),
      reloadAsync: o.reloadAsync ?? (async () => { calls.push('reload'); })
    };
    return { u, calls };
  };
  // First start after installing, newer code on the server: fetched and started before the splash goes.
  let f = fake({});
  assert.equal(await newestCodeOnFirstStart(f.u, false, 500), true);
  assert.deepEqual(f.calls, ['check', 'fetch', 'reload']);
  // Every later start (the code already came from an update): nothing asked, nothing slowed down.
  f = fake({ isEmbeddedLaunch: false });
  assert.equal(await newestCodeOnFirstStart(f.u, false, 500), false);
  assert.deepEqual(f.calls, []);
  // Development, or updates switched off: nothing.
  f = fake({});
  assert.equal(await newestCodeOnFirstStart(f.u, true, 500), false);
  assert.deepEqual(f.calls, []);
  f = fake({ isEnabled: false });
  assert.equal(await newestCodeOnFirstStart(f.u, false, 500), false);
  assert.deepEqual(f.calls, []);
  // Nothing newer on the server: the store code opens.
  f = fake({});
  f.u.checkForUpdateAsync = async () => { f.calls.push('check'); return { isAvailable: false }; };
  assert.equal(await newestCodeOnFirstStart(f.u, false, 500), false);
  assert.deepEqual(f.calls, ['check']);
  // No internet: the app opens as usual.
  f = fake({});
  f.u.checkForUpdateAsync = async () => { throw new Error('offline'); };
  assert.equal(await newestCodeOnFirstStart(f.u, false, 500), false);
  // A slow download: the splash does not wait longer than allowed and the app does not restart under the person.
  f = fake({ delayMs: 200 });
  const t0 = Date.now();
  assert.equal(await newestCodeOnFirstStart(f.u, false, 100), false);
  assert.ok(Date.now() - t0 < 180, 'gave up after the wait');
  await new Promise(r => setTimeout(r, 450));
  assert.ok(!f.calls.includes('reload'), 'no restart after the wait');
});

test('new look (7/12/2026, the Hub\'s card, L282): texts in 12 languages, no basket, shop, deals or discount words', () => {
  const BAD = /\bshops?\b|shopping|\bcart\b|basket|checkout|\bdeals?\b|\bsale\b|discount|%|lowest|buy now|quantity|έκπτωσ|καλάθι|Rabatt|Warenkorb|réduction|panier|sconto|carrello|descuento|carrito|desconto|carrinho|korting|winkelwagen|zbritje|shport|reducere|coș|скидк|корзин|rabat|koszyk|zniżk/i;
  for (const l of LOCALES) {
    for (const k of LOOK_KEYS) {
      const v = LOOK_STRINGS[l.code]?.[k];
      assert.ok(typeof v === 'string' && v.trim(), `${l.code}.${k}`);
      assert.deepEqual((v.match(/\{\w+\}/g) ?? []).sort(), (LOOK_STRINGS['en-GB'][k].match(/\{\w+\}/g) ?? []).sort(), `${l.code}.${k} placeholders`);
      assert.ok(!BAD.test(v), `${l.code}.${k}: ${v}`);
    }
    assert.equal(Object.keys(LOOK_STRINGS[l.code]).length, LOOK_KEYS.length, `${l.code}: no extra keys`);
    // A saved card says so with a sign and a word, never by colour alone (L35).
    assert.match(LOOK_STRINGS[l.code].savedCard, /^✓ \S/, l.code);
    assert.match(LOOK_STRINGS[l.code].saveCard, /^\+ \S/, l.code);
  }
  // The Hub's own words, so the app and gearworldhub.com say the same (sites/gwh/public/hub-look.js).
  assert.equal(LOOK_STRINGS['en-GB'].myList, 'My list');
  assert.equal(LOOK_STRINGS['el-GR'].myList, 'Η λίστα μου');
  assert.equal(LOOK_STRINGS['el-GR'].viewProduct, 'Δείτε το προϊόν');
});

test('L107 (Manager 5/12/2026): "deals" is gone from every English text; codes and campaigns as on the Hub', () => {
  const SEASONS = JSON.parse(readFileSync(new URL('../src/i18n/season-strings.json', import.meta.url), 'utf8'));
  for (const [name, dict] of [['app', APP_STRINGS['en-GB']], ['features', FEATURE_STRINGS['en-GB']], ['release', RELEASE_STRINGS['en-GB']],
    ['look', LOOK_STRINGS['en-GB']], ['hub', HUB['en-GB']], ['seasons', SEASONS['en-GB']]] as const) {
    for (const [k, v] of Object.entries(dict as Record<string, unknown>)) {
      const s = typeof v === 'string' ? v : JSON.stringify(v);
      assert.ok(!/\bdeals?\b|\bsale\b/i.test(s), `${name}.${k}: ${s}`);
    }
  }
  assert.equal(SEASONS['en-GB'].navDeals, 'Codes & campaigns');
  assert.equal(SEASONS['el-GR'].navDeals, 'Κωδικοί & καμπάνιες');
  assert.equal(SEASONS['en-GB'].dealsTitle, 'Retailer codes and campaigns');
  for (const l of LOCALES) assert.ok(SEASONS[l.code].bfCta && SEASONS[l.code].bfCta !== SEASONS['en-GB'].bfCta || l.code === 'en-GB', `${l.code}.bfCta in its own language`);
});

test('picks: the Hub\'s picks become product cards; away before the Hub has them, for another delivery country, or with fewer than 2 worlds', () => {
  setHiddenRetailers([]);
  const row = (site: string, id: number, extra: Record<string, unknown> = {}) => ({
    id, site, site_name: `${site.toUpperCase()} name`, site_url: `https://${site}.example.com`, product_name: `Product ${site} ${id}`,
    retailer: 'Tooled Up', price: 19.99, currency: 'GBP', stock_status: 'in_stock', image_url: `https://img.example.com/${id}.jpg`,
    page_url: `https://${site}.example.com/?highlight=${id}`, checked_at: '2026-12-05', ...extra
  });
  const data = { ok: true, country_code: 'GB', results: [row('tgw', 1), row('tgw', 2), row('cgw', 3), row('cgw', 3), row('hgw', 4, { image_url: '' }),
    row('pgw', 5, { price: 0 }), row('kgw', 6, { retailer: 'Amazon' })] };
  const p = parsePicks(data);
  assert.equal(p.country, 'GB');
  assert.deepEqual(p.products.map(x => x.key), ['TGW:1', 'TGW:2', 'CGW:3'], 'no picture, no price, a repeat or Amazon: left out');
  assert.deepEqual(p.worlds, ['TGW', 'CGW']);
  assert.equal(p.products[0].checked, '2026-12-05', 'the Hub\'s checked_at is the check day');
  assert.equal(p.products[0].outUrl, 'https://tgw.example.com/out/1?via=app', 'the retailer opens through the site, as every card');
  assert.deepEqual(parsePicks(data, 'GB').worlds, ['TGW', 'CGW']);
  assert.deepEqual(parsePicks(data, 'GR').products, [], 'another delivery country: not shown');
  assert.deepEqual(parsePicks({ ok: true, country_code: 'GB', results: [row('tgw', 1), row('tgw', 2)] }).products, [], 'one world: not shown');
  assert.deepEqual(parsePicks({ ok: false, error: 'Picks are not available right now.' }).products, []);
  assert.deepEqual(parsePicks(null).products, []);
  assert.equal(PICKS_URL, 'https://gearworldhub.com/api/picks');
  // The delivery country chosen in Settings goes to the Hub as ?country= (Hub 59e2e27), as for the search.
  setDeliveryCountry('');
  assert.equal(picksUrl(), 'https://gearworldhub.com/api/picks', 'no country chosen: the Hub answers for where the phone is');
  setDeliveryCountry('GR');
  assert.equal(picksUrl(), 'https://gearworldhub.com/api/picks?country=GR');
  assert.equal(deliveryCountry(), 'GR');
  setDeliveryCountry('');
  // A site answer with checked_at too (the sites' next release), and the older price_checked.
  assert.equal(parseSiteProduct({ id: 7, product_name: 'Drill', checked_at: '2026-12-04' }, { key: 'CGW', name: 'C', base: 'https://c.example.com' })!.checked, '2026-12-04');
  assert.equal(parseSiteProduct({ id: 7, product_name: 'Drill', price_checked: '2026-12-03' }, { key: 'CGW', name: 'C', base: 'https://c.example.com' })!.checked, '2026-12-03');
});

test('picks pages: 4 at a time as on the Hub, "All" one Gear World in turn, the arrows go round', () => {
  const prod = (world: string, n: number) => ({ key: `${world}:${n}`, worldKey: world }) as unknown as Product;
  const worlds = ['TGW', 'CGW', 'HGW'];
  const products = [prod('TGW', 1), prod('TGW', 2), prod('CGW', 3), prod('CGW', 4), prod('HGW', 5), prod('HGW', 6)];
  assert.equal(PICKS_PER_PAGE, 4);
  const first = picksPage(products, worlds, 'all', 0);
  assert.deepEqual(first.products.map(p => p.key), ['TGW:1', 'CGW:3', 'HGW:5', 'TGW:2'], 'the first of each Gear World, then the second');
  assert.deepEqual([first.page, first.pages], [0, 2]);
  assert.deepEqual(picksPage(products, worlds, 'all', 1).products.map(p => p.key), ['CGW:4', 'HGW:6']);
  assert.equal(picksPage(products, worlds, 'all', 2).page, 0, 'after the last page, the first');
  assert.equal(picksPage(products, worlds, 'all', -1).page, 1, 'before the first page, the last');
  const tab = picksPage(products, worlds, 'CGW', 5);
  assert.deepEqual([tab.products.map(p => p.key), tab.page, tab.pages], [['CGW:3', 'CGW:4'], 0, 1], 'one Gear World: its products, one page');
  // 8 Gear Worlds × 2 products (the Hub's picks): 4 pages, as «1 / 4» on the Hub.
  const eight = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  assert.equal(picksPage(eight.flatMap(w => [prod(w, 1), prod(w, 2)]), eight, 'all', 0).pages, 4);
  assert.deepEqual(picksPage([], [], 'all', 0), { products: [], page: 0, pages: 1 });
});

test('picks cards (Manager 6/12): «Price checked» only with the Hub\'s date, the product page\'s words; names in 2 lines cut at a whole word', () => {
  // The card's line is the start of the product page's priceChecked, in every language.
  for (const l of LOCALES) {
    const card = LOOK_STRINGS[l.code].cardChecked;
    const page = FEATURE_STRINGS[l.code].priceChecked;
    assert.ok(page.startsWith(`${card},`), `${l.code}: «${card}» = the start of «${page}»`);
  }
  // From /api/picks: checked_at as it comes (ALL UPDATES of Wed 9/12); empty today, so no line.
  setHiddenRetailers([]);
  const row = (site: string, id: number, checked: string) => ({ id, site, site_name: site, site_url: `https://${site}.example.com`,
    product_name: `Product ${id}`, retailer: 'Tooled Up', price: 9.99, currency: 'GBP', stock_status: 'in_stock',
    image_url: `https://img.example.com/${id}.jpg`, page_url: `https://${site}.example.com/?highlight=${id}`, checked_at: checked });
  const today = parsePicks({ ok: true, country_code: 'GB', results: [row('tgw', 1, ''), row('cgw', 2, '')] });
  assert.deepEqual(today.products.map(p => p.checked), [null, null], 'no date: the line is not shown');
  const sent = parsePicks({ ok: true, country_code: 'GB', results: [row('tgw', 1, '2026-12-05T19:20:00Z'), row('cgw', 2, '2026-12-04')] });
  assert.deepEqual(sent.products.map(p => p.checked), ['2026-12-05', '2026-12-04'], 'with a date: the day of the check');
  assert.equal(parsePicks({ ok: true, country_code: 'GB', results: [row('tgw', 1, '2999-01-01'), row('cgw', 2, '')] }).products[0].checked, null,
    'a day after today is never shown');
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const card = read('../src/components/product-card.tsx');
  assert.match(card, /product\.checked \? t\('cardChecked'/, 'the line only with a date');
  assert.match(card, /\{price \? <Txt style=\{s\.price\}>[\s\S]*?\{checked \? <Txt v="small"/, 'right under the price');
  assert.match(card, /numberOfLines=\{nameLines\}/);
  assert.match(card, /wordCut\(product\.name, nameWidth, NAME_SIZE, nameLines\)/);
  assert.match(read('../src/components/picks.tsx'), /<ProductCard [^>]*nameLines=\{2\}/, 'the picks: 2 lines');
  // Whole words: what is kept is the name's first words, then «…»; a name that fits stays as it is.
  const names = ['K50-TWS Wireless Earbuds - Metallic Design, Long Battery Life, Bluetooth 5.3',
    'Bosch GSR 18V-45 Professional 45Nm 13mm Cordless Drill Driver (Bare Tool)',
    'Feandrea Fluffy Dog Bed, Cat Bed, Doughnut Cushion, Washable', 'Ηλεκτρικό δράπανο μπαταρίας 18V με δύο μπαταρίες και θήκη'];
  for (const n of names) for (const width of [120, 155, 200]) {
    const cut = wordCut(n, width, 14, 2);
    assert.ok(cut.endsWith('…'), `${width}: ${cut}`);
    const kept = cut.slice(0, -1);
    assert.ok(n.startsWith(kept) && /^[\s,;:\-–(]/.test(n.slice(kept.length)), `cut at a whole word: «${cut}»`);
    assert.ok(!/[\s,\-–]$/.test(kept), `no comma or dash before «…»: «${cut}»`);
    assert.ok(textEm(cut) <= (2 * width) / 14, `fits in 2 lines: «${cut}»`);
  }
  assert.equal(wordCut('K50-TWS Wireless Earbuds - Metallic Design', 155, 14, 2), 'K50-TWS Wireless Earbuds - Metallic…');
  assert.equal(wordCut('Yoga Mat', 155, 14, 2), 'Yoga Mat', 'fits: unchanged');
  assert.equal(wordCut('Yoga  Mat ', 0, 14, 2), 'Yoga Mat', 'before the card knows its width: the whole name');
  assert.ok(wordCut(names[0], 155, 14, 3).length > wordCut(names[0], 155, 14, 2).length, '3 lines keep more words');
});

test('new look: one card everywhere with View product and + Save, the picks right under the search, the tab is My list', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const card = read('../src/components/product-card.tsx');
  assert.match(card, /t\('viewProduct'\)/);
  assert.match(card, /saved \? t\('savedCard'\) : t\('saveCard'\)/);
  assert.match(card, /accessibilityState=\{\{ selected: saved \}\}/, 'a screen reader hears that it is saved');
  assert.match(card, /t\('cardChecked', \{ date: formatDay\(product\.checked/);
  assert.match(card, /toggle\(product\)/);
  const code = card.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.ok(!/quantity|total|openSheet|outUrl|\/out\//.test(code), 'a list, never a basket; the card never opens a retailer');
  assert.match(card, /minHeight: 44/, 'buttons at least 44 px');
  for (const f of ['../src/app/search.tsx', '../src/app/world/[key].tsx', '../src/components/picks.tsx']) assert.match(read(f), /<ProductCard /, f);
  const home = read('../src/app/(tabs)/index.tsx');
  assert.match(home, /<SearchBox [\s\S]*?<\/View>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?\{picks\.worlds\.length >= 2[\s\S]*<Picks picks=\{picks\} \/>[\s\S]*<SeasonBanner [\s\S]*<MegaStoresCard \/>[\s\S]*<Deals /,
    'Home as the Hub from 7/12 (idea A): the search, right under it the picks, then the season, Mega Stores and the codes');
  const picksCode = read('../src/components/picks.tsx');
  assert.match(picksCode, /t\('picksPrev'\)[\s\S]*`\$\{shown\.page \+ 1\} \/ \$\{shown\.pages\}`[\s\S]*t\('picksNext'\)/, 'arrows with «1 / 4» between them, each with its words for a screen reader');
  assert.match(picksCode, /width: 44, height: 44/, 'arrows at least 44 px');
  assert.match(picksCode, /onImageError=\{\(\) => dropImage\(p\.key\)\}/, 'a picture that does not load: the next product takes its place, as the Hub');
  assert.match(card, /onError=\{onImageError\}/);
  assert.match(home, /loadPicks\(\)/, 'pulling down reads the picks again');
  assert.ok(!/setInterval|setTimeout/.test(read('../src/components/picks.tsx')), 'nothing moves or changes by itself (L35)');
  assert.match(read('../src/app/(tabs)/_layout.tsx'), /title: t\('myList'\)/);
  assert.match(read('../src/app/(tabs)/saved.tsx'), /t\('myList'\)/);
  // The light (cream) theme stays the first one (owner 6/12/2026: «ΚΡΕΜ ΠΡΩΤΟ»).
  assert.equal(DEFAULT_THEME, 'light');
});

test('L339 in the app (21/12/2026): Android names itself "GearWorld/<version> Android"; the iPhone keeps its own', () => {
  setClientVersion('1.0.3');
  setClientPlatform('android');
  assert.deepEqual(clientHeaders(), { 'X-GW-Client': 'gear-world-app/1.0.3', 'User-Agent': 'GearWorld/1.0.3 Android' });
  assert.ok(clientHeaders()['User-Agent'].startsWith('GearWorld/'), 'what the sites\' Cloudflare rule lets through');
  setClientPlatform('ios');
  assert.deepEqual(clientHeaders(), { 'X-GW-Client': 'gear-world-app/1.0.3' }, 'the iPhone already sends "GearWorld/<build> CFNetwork"');
  setClientPlatform('web');
  assert.equal(clientHeaders()['User-Agent'], undefined);
  setClientVersion('');
  const settings = readFileSync(new URL('../src/lib/settings-context.tsx', import.meta.url), 'utf8');
  assert.match(settings, /setClientPlatform\(Platform\.OS\);/, 'set at start, before any request');
  // Every request of the app goes through clientHeaders().
  const api = readFileSync(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
  assert.equal((api.match(/\bfetch\(/g) ?? []).length, (api.match(/\.\.\.clientHeaders\(\)/g) ?? []).length);
});

test('L336 in the app (21/12/2026): our sites are "sites" / «ιστοσελίδες», never "Gear Worlds", worlds or «κόσμοι»', () => {
  const BAD = /Gear Worlds|GEAR WORLDS|EVERY GEAR WORLD|[κΚ]όσμ|ΚΟΣΜ|ΚΌΣΜ|(?<!\p{L})(?:worlds?|WORLDS?|World|Welten?|WELT|mondes?|MONDE|univers|UNIVERS|mondi|mondo|MONDO|mundos?|MUNDO|werelden|wereld|WERELD|botë|BOTË|bota|Bota|lume|lumi|LUME|мир|миры|МИР|раздел|РАЗДЕЛ|świat|ŚWIAT|Świat)(?!\p{L})/u;
  const GREEK_SITE = /(?<!\p{L})(?:sites?|SITES?)(?!\p{L})/u;
  const dir = new URL('../src/i18n/', import.meta.url);
  const check = (where: string, loc: string, v: string) => {
    const text = v.replace(/\{[A-Za-z]+\}/g, '').replace(/\bGear[- ]World\b(?!s)/g, '');
    assert.doesNotMatch(text, BAD, `${where} ${loc}: ${v}`);
    if (loc === 'el-GR') assert.doesNotMatch(text, GREEK_SITE, `${where} el-GR says «ιστοσελίδα», never «site»: ${v}`);
  };
  for (const f of ['hub-strings.json', 'season-strings.json']) {
    const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Record<string, Record<string, unknown>>;
    for (const [loc, texts] of Object.entries(d)) for (const [k, v] of Object.entries(texts)) if (typeof v === 'string') check(`${f} ${k}`, loc, v);
  }
  for (const [name, table] of [['app', APP_STRINGS], ['release', RELEASE_STRINGS], ['feature', FEATURE_STRINGS], ['look', LOOK_STRINGS], ['remind', REMIND_STRINGS], ['searchAlert', SEARCH_ALERT_STRINGS], ['push', PUSH_STRINGS]] as const) {
    for (const [loc, texts] of Object.entries(table as Record<string, Record<string, string>>)) for (const [k, v] of Object.entries(texts)) check(`${name} ${k}`, loc, v);
  }
  // The Hub's own words (0ef4fbaa), e.g. the title of the picks and the Christmas slide.
  assert.equal(LOOK_STRINGS['en-GB'].picksTitle, 'Picked from {count} of our sites');
  assert.equal(LOOK_STRINGS['el-GR'].picksTitle, 'Επιλογές από {count} ιστοσελίδες μας');
});


// «Θύμισέ μου» / "Remind me" (owner 21/12/2026, chat 1 block ~15:20): name days, birthdays, anniversaries, on the phone only.
test('Remind me: Orthodox Easter and the movable name days', async () => {
  const { orthodoxEaster, nameDayIn, nameDay, isoDay, NAME_DAYS, DORA_PAGES, findNames, plain } = await import('../src/lib/namedays.ts');
  const easter: Record<number, string> = { 2021: '2021-05-02', 2022: '2022-04-24', 2023: '2023-04-16', 2024: '2024-05-05', 2025: '2025-04-20', 2026: '2026-04-12', 2027: '2027-05-02', 2028: '2028-04-16' };
  for (const [y, day] of Object.entries(easter)) assert.equal(isoDay(orthodoxEaster(Number(y))), day, `Easter ${y}`);
  const on = (id: string, y: number) => isoDay(nameDayIn(nameDay(id)!, y));
  // Saint George: 23 April, or Easter Monday when 23 April is on or before Easter Sunday.
  assert.equal(on('giorgos', 2026), '2026-04-23');
  assert.equal(on('giorgos', 2023), '2023-04-23', '23 April was Thomas Sunday, after Easter');
  assert.equal(on('giorgos', 2024), '2024-05-06');
  assert.equal(on('giorgos', 2021), '2021-05-03');
  assert.equal(on('giorgos', 2022), '2022-04-25');
  assert.equal(on('georgia', 2027), '2027-05-03');
  // Saint Mark: 25 April, or Easter Tuesday when 25 April is on or before Easter Monday.
  assert.equal(on('markos', 2026), '2026-04-25');
  assert.equal(on('markos', 2022), '2022-04-26');
  assert.equal(on('markos', 2027), '2027-05-04');
  assert.equal(on('lazaros', 2026), '2026-04-04', 'Saturday of Lazarus');
  assert.equal(on('thomas', 2026), '2026-04-19', 'Thomas Sunday');
  assert.equal(on('anastasis', 2026), '2026-04-12');
  assert.equal(on('pigi', 2026), '2026-04-17', 'Life-giving Spring, the Friday after Easter');
  assert.equal(on('foteini', 2026), '2026-05-10', 'Sunday of the Samaritan woman');
  assert.equal(on('thodoris', 2026), '2026-02-28', 'Saturday of Saint Theodore, first week of Lent');
  assert.equal(on('vasilis', 2027), '2027-01-01');
  assert.equal(on('christos', 2026), '2026-12-25');
  // The list: ids unique, Latin ids, Greek names, every page of /dora/ used and only those.
  assert.ok(NAME_DAYS.length >= 75);
  assert.equal(new Set(NAME_DAYS.map(n => n.id)).size, NAME_DAYS.length);
  for (const n of NAME_DAYS) {
    assert.match(n.id, /^[a-z]{3,20}$/);
    assert.match(n.el, /^[\u0370-\u03ff\u1f00-\u1fff]+$/u, n.id);
    if ('m' in n.when) assert.ok(n.when.d <= new Date(Date.UTC(2024, n.when.m, 0)).getUTCDate(), n.id);
    if (n.dora) assert.ok(DORA_PAGES.includes(n.dora), n.id);
  }
  for (const p of DORA_PAGES) assert.ok(NAME_DAYS.some(n => n.dora === p), p);
  // The search: Greek with or without accents, the church name, Latin letters.
  assert.deepEqual(findNames('γιωργ').map(n => n.id), ['giorgos']);
  assert.deepEqual(findNames('Γεώργιος').map(n => n.id), ['giorgos']);
  assert.deepEqual(findNames('Giorg').map(n => n.id), ['giorgos']);
  assert.ok(findNames('μαρ').some(n => n.id === 'maria'));
  assert.deepEqual(findNames(''), []);
  assert.equal(plain('Ζωή ΣΟΦΊΑ ς'), 'ζωη σοφια σ');
});

test('Remind me: checking, storing and planning the reminders', async () => {
  const R = await import('../src/lib/reminders.ts');
  const { isoDay } = await import('../src/lib/namedays.ts');
  const ok = R.validReminder({ id: 'abcd1234', kind: 'birthday', who: '  Μαμά\n<b>  ', m: 12, d: 30 });
  assert.deepEqual(ok, { id: 'abcd1234', kind: 'birthday', who: 'Μαμά b', m: 12, d: 30 });
  assert.equal(R.validReminder({ id: 'abcd1234', kind: 'birthday', who: '', m: 12, d: 30 }), null, 'no one');
  assert.equal(R.validReminder({ id: 'abcd1234', kind: 'birthday', who: 'X', m: 2, d: 30 }), null, '30 February');
  assert.ok(R.validReminder({ id: 'abcd1234', kind: 'birthday', who: 'X', m: 2, d: 29 }), '29 February');
  assert.equal(R.validReminder({ id: 'abcd1234', kind: 'other', who: 'X', m: 1, d: 1 }), null, 'other needs its words');
  assert.equal(R.validReminder({ id: 'abcd1234', kind: 'nameday', who: 'X', name: 'nobody' }), null);
  assert.deepEqual(R.validReminder({ id: 'abcd1234', kind: 'nameday', who: 'Νίκος', name: 'nikos', m: 3, d: 3 }), { id: 'abcd1234', kind: 'nameday', who: 'Νίκος', name: 'nikos' });
  assert.equal(R.validReminder({ id: 'AB', kind: 'birthday', who: 'X', m: 1, d: 1 }), null, 'bad id');
  assert.equal(R.cleanText('x'.repeat(50), R.WHO_MAX).length, R.WHO_MAX);
  // Stored list: good ones only, each id once, at most 5.
  const many = Array.from({ length: 8 }, (_, i) => ({ id: `id00000${i}`, kind: 'birthday', who: `P${i}`, m: 1, d: i + 1 }));
  assert.equal(R.parseReminders(JSON.stringify(many)).length, R.MAX_REMINDERS);
  assert.equal(R.parseReminders(JSON.stringify([many[0], many[0], { bad: 1 }])).length, 1);
  assert.deepEqual(R.parseReminders('not json'), []);
  assert.deepEqual(R.parseReminders(null), []);
  assert.match(R.newReminderId(1797800000000, 0.5), /^[a-z0-9]{4,24}$/);
  // Next day: today counts; 29 February is 28 February in a year without it.
  const today = { y: 2026, m: 12, d: 21 };
  assert.equal(isoDay(R.nextEvent(ok!, today)!), '2026-12-30');
  assert.equal(isoDay(R.nextEvent({ id: 'abcd1234', kind: 'birthday', who: 'X', m: 12, d: 21 }, today)!), '2026-12-21');
  assert.equal(isoDay(R.nextEvent({ id: 'abcd1234', kind: 'birthday', who: 'X', m: 2, d: 29 }, today)!), '2027-02-28');
  assert.equal(isoDay(R.nextEvent({ id: 'abcd1234', kind: 'nameday', who: 'X', name: 'giorgos' }, today)!), '2027-05-03');
  // The plan: the next two days, 7 days before and on the day, at 9:00 of the phone; only what is still to come.
  const plan = R.planReminders([ok!], today, 10);
  assert.deepEqual(plan.map(p => `${isoDay(p.at)} ${p.soon ? 7 : 0}`), ['2026-12-23 7', '2026-12-30 0', '2027-12-23 7', '2027-12-30 0']);
  assert.ok(plan.every(p => p.id.startsWith(R.REMIND_PREFIX) && p.id.length < 64));
  assert.equal(new Set(plan.map(p => p.id)).size, plan.length);
  assert.deepEqual(R.planReminders([ok!], { y: 2026, m: 12, d: 23 }, 10).map(p => isoDay(p.at)), ['2026-12-30', '2027-12-23', '2027-12-30'], 'today after 9:00: not today');
  assert.deepEqual(R.planReminders([ok!], { y: 2026, m: 12, d: 23 }, 8).map(p => isoDay(p.at))[0], '2026-12-23', 'today before 9:00: today');
  assert.ok(R.planReminders(many as never, today, 10).length <= R.MAX_REMINDERS * 4, 'iPhone keeps at most 64 scheduled notifications');
  // Where a tap goes: our own pages, always utm_source=app&utm_medium=reminder.
  const nd = (name: string) => ({ id: 'abcd1234', kind: 'nameday' as const, who: 'X', name });
  assert.equal(R.giftUrl(nd('vasilis'), 'GR'), 'https://gearworld.gr/dora/vasilis/?utm_source=app&utm_medium=reminder');
  assert.equal(R.giftUrl(nd('stefania'), 'CY'), 'https://gearworld.gr/dora/stefanos/?utm_source=app&utm_medium=reminder');
  assert.equal(R.giftUrl(nd('maria'), 'GR'), 'https://gearworld.gr/?utm_source=app&utm_medium=reminder#gifts', 'no page for Maria yet');
  assert.equal(R.giftUrl(nd('vasilis'), 'GB'), 'https://gearworldhub.com/?utm_source=app&utm_medium=reminder#gifts');
  assert.equal(R.giftUrl(ok!, 'PL'), 'https://gearworldhub.com/?utm_source=app&utm_medium=reminder#gifts');
  for (const u of [R.giftUrl(nd('giannis'), 'GR'), R.giftUrl(ok!, 'GR'), R.giftUrl(ok!, 'US')]) assert.ok(R.isReminderUrl(u), u);
  for (const u of ['https://evil.example/?utm_source=app&utm_medium=reminder', 'https://gearworld.gr/out/1', 'javascript:alert(1)', 7]) assert.equal(R.isReminderUrl(u), false, String(u));
});

test('Remind me: texts in 12 languages, no price and no selling words, local notifications only', async () => {
  const { REMIND_KEYS, REMIND_STRINGS } = await import('../src/i18n/remind-strings.ts');
  assert.deepEqual(Object.keys(REMIND_STRINGS).sort(), LOCALES.map(l => l.code).sort());
  const vars = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
  for (const [loc, texts] of Object.entries(REMIND_STRINGS)) {
    for (const k of REMIND_KEYS) {
      const v = (texts as Record<string, string>)[k];
      assert.ok(typeof v === 'string' && v.trim().length > 0, `${loc} ${k}`);
      assert.equal(vars(v), vars(REMIND_STRINGS['en-GB'][k]), `${loc} ${k}: the same {…} as English`);
      assert.doesNotMatch(v, /\b(shop|shopping|cart|buy now|sale|lowest price|deals?)\b|SALE|%|£|€|\$|Gear World sells/i, `${loc} ${k}: ${v}`);
    }
  }
  assert.equal(REMIND_STRINGS['el-GR'].remindTitle, 'Θύμισέ μου');
  assert.equal(REMIND_STRINGS['en-GB'].remindTitle, 'Remind me');
  // Local only: no push token in the reminders (the Gear World push of 1.0.9 lives in lib/push.ts alone), no server,
  // the permission asked only when «Θύμισέ μου» is tapped.
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const all = readdirSync(new URL('../src/lib/', import.meta.url)).filter(f => f !== 'push.ts').map(f => src(`lib/${f}`)).join('\n') + src('app/_layout.tsx') + src('app/remind.tsx');
  assert.doesNotMatch(all, /getExpoPushTokenAsync|getDevicePushTokenAsync|addPushTokenListener/);
  const notify = src('lib/remind-notify.ts');
  assert.match(notify, /SchedulableTriggerInputTypes\.DATE/);
  assert.doesNotMatch(notify, /fetch\(|requestPermissionsAsync|allowNotifications/, 'scheduling never asks and never sends');
  assert.doesNotMatch(src('app/_layout.tsx'), /allowNotifications|requestPermissionsAsync/, 'nothing is asked at start');
  const screen = src('app/remind.tsx');
  assert.equal((screen.match(/allowNotifications\(/g) ?? []).length, 1, 'asked once, on «Θύμισέ μου»');
  assert.doesNotMatch(screen, /fetch\(|api\./, 'the screen sends nothing');
  // Home and Settings open it; a tapped reminder opens only our own pages.
  assert.match(src('app/(tabs)/index.tsx'), /<RemindBar \/>/);
  assert.match(src('app/(tabs)/settings.tsx'), /router\.push\('\/remind'\)/);
  assert.match(src('app/_layout.tsx'), /isReminderUrl\(data\.url\)/);
});
