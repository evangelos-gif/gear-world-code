// «Ψάξε για μένα» / "Search for me" (owner 23/12/2026): plain Node tests (no React) for the saved searches, the
// background run, the texts in 12 languages, and the rules (local notifications only, one background task, JS only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

import { LOCALES } from '../src/i18n/core.ts';
import { SEARCH_ALERT_KEYS, SEARCH_ALERT_STRINGS } from '../src/i18n/search-alert-strings.ts';
import { ApiError, parseSearch, searchAll, searchUrl } from '../src/lib/api.ts';
import { setDeliveryCountry } from '../src/lib/client.ts';
import {
  alertCurrency, backgroundWanted, capSeen, checkAlert, cleanQuery, currencyFor, isAlertQuery, MAX_SEARCH_ALERTS, MAX_SEEN,
  mergeRun, newAlertId, notifyWords, orderForRun, parseLimit, parseSearchAlerts, putAlert, removeAlert, runSearchAlerts,
  sameQuery, seedAlert, serializeSearchAlerts, SEARCH_ALERTS_KEY, SEARCH_NOTIFY_PREFIX, TITLE_QUERY_MAX, withinLimit,
  type AlertProduct, type SearchAlert
} from '../src/lib/search-alerts.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const p = (key: string, price: number | null = 10, currency = 'GBP', inStock: boolean | null = true): AlertProduct => ({ key, price, currency, inStock });
const seed = (products: AlertProduct[], extra: Partial<Parameters<typeof seedAlert>[0]> = {}) => seedAlert({
  id: 'abcd1234', query: 'drill', max: null, currency: 'GBP', where: 'GB', answer: { products, partial: false, country: 'GB' }, today: '2026-12-23', ...extra
});

test('Search for me: stored list is checked, each search once, at most 5, seen keys capped', () => {
  assert.equal(SEARCH_ALERTS_KEY, 'gw-search-alerts-v1');
  assert.equal(MAX_SEARCH_ALERTS, 5);
  assert.equal(MAX_SEEN, 300);
  assert.deepEqual(parseSearchAlerts(null), []);
  assert.deepEqual(parseSearchAlerts('not json'), []);
  assert.deepEqual(parseSearchAlerts('{"id":"x"}'), []);
  const good = seed([p('CGW:1'), p('TGW:2')]);
  const round = parseSearchAlerts(serializeSearchAlerts([good]));
  assert.deepEqual(round, [good], 'what is written is read back the same');
  const many = Array.from({ length: 8 }, (_, i) => ({ ...good, id: `abcd000${i}`, query: `drill ${i}` }));
  assert.equal(parseSearchAlerts(JSON.stringify(many)).length, 5, 'never more than 5');
  assert.equal(JSON.parse(serializeSearchAlerts(many)).length, 5, 'never more than 5 written');
  const dupes = [good, { ...good, id: 'other123' }, { ...good, id: 'third123', query: '  DRILL ' }];
  assert.equal(parseSearchAlerts(JSON.stringify(dupes)).length, 1, 'the same id or the same words only once');
  const broken = [
    { ...good, id: 'BAD ID' }, { ...good, id: 'ok123456', query: 'x' }, { ...good, id: 'ok223456', query: '' },
    { ...good, id: 'ok323456', query: 'saw', max: -5, currency: 'pounds', where: 'Greece', hub: 7, seen: ['CGW:1', 'x', 5, 'CGW:1'], full: 'yes', savedAt: 'today', checkedAt: -1 }
  ];
  const kept = parseSearchAlerts(JSON.stringify(broken));
  assert.equal(kept.length, 1);
  assert.deepEqual(kept[0], { id: 'ok323456', query: 'saw', max: null, currency: 'GBP', where: '', hub: '', seen: ['CGW:1'], full: false, savedAt: '', checkedAt: 0 });
  const keys = Array.from({ length: 400 }, (_, i) => `CGW:${i}`);
  assert.equal(capSeen(keys).length, MAX_SEEN);
  assert.equal(capSeen(keys)[0], 'CGW:0', 'newest (first) kept');
  assert.equal(capSeen(['CGW:1', 'CGW:1', 'TGW:1']).length, 2);
  assert.match(newAlertId(1766500000000, 0.5), /^[a-z0-9]{4,24}$/);
  assert.notEqual(newAlertId(1, 0.1), newAlertId(1, 0.9));
});

test('Search for me: the words and the price limit as typed', () => {
  assert.equal(cleanQuery('  cordless\n  drill\t'), 'cordless drill');
  assert.equal(cleanQuery('x'.repeat(200)).length, 80, 'the Hub reads 80 characters');
  assert.ok(sameQuery('Cordless  Drill', 'cordless drill'));
  assert.ok(!sameQuery('drill', 'drills'));
  assert.deepEqual(parseLimit(''), { ok: true, value: null });
  assert.deepEqual(parseLimit('  '), { ok: true, value: null });
  assert.deepEqual(parseLimit('50'), { ok: true, value: 50 });
  assert.deepEqual(parseLimit('49,99'), { ok: true, value: 49.99 });
  assert.deepEqual(parseLimit('49.99'), { ok: true, value: 49.99 });
  assert.deepEqual(parseLimit('1 200'), { ok: true, value: 1200 });
  for (const bad of ['0', '0,00', 'abc', '-5', '£50', '1.234,50', '12345678', '5.999', '1e3']) assert.deepEqual(parseLimit(bad), { ok: false }, bad);
  // The limit is in the delivery currency: the chosen country first, then the Hub's country, then the phone's region.
  assert.equal(currencyFor('GB'), 'GBP');
  assert.equal(currencyFor('gr'), 'EUR');
  assert.equal(currencyFor('CY'), 'EUR');
  assert.equal(currencyFor('DE'), 'EUR');
  assert.equal(currencyFor('NL'), 'EUR');
  assert.equal(currencyFor('PL'), 'PLN');
  assert.equal(currencyFor('US'), 'USD');
  assert.equal(currencyFor(''), null);
  assert.equal(alertCurrency(['PL', 'GB'], []), 'PLN');
  assert.equal(alertCurrency(['', 'GR', 'GB'], []), 'EUR', 'Automatic: the country the Hub answered for');
  assert.equal(alertCurrency(['', '', 'US'], []), 'USD', 'else the phone region');
  assert.equal(alertCurrency(['', '', 'JP'], [p('A:1', 5, 'EUR'), p('A:2', 5, 'EUR'), p('A:3', 5, 'GBP')]), 'EUR', 'else most results');
  assert.equal(alertCurrency([], []), 'GBP');
});

test('Search for me: saving marks every product shown as seen, so the first notification is only about new ones', () => {
  const a = seed([p('CGW:1'), p('TGW:2'), p('CGW:1')], { query: '  Drill ', max: 50 });
  assert.deepEqual(a.seen, ['CGW:1', 'TGW:2']);
  assert.equal(a.query, 'Drill');
  assert.equal(a.max, 50);
  assert.equal(a.full, true);
  assert.equal(a.hub, 'GB');
  assert.equal(a.checkedAt, 0);
  assert.equal(a.savedAt, '2026-12-23');
  // The same products again: nothing new.
  const same = checkAlert(a, { products: [p('TGW:2'), p('CGW:1')], partial: false, country: 'GB' }, 'GB', 1000);
  assert.equal(same.fresh, 0);
  assert.equal(same.alert.checkedAt, 1000);
  // Two new products, one above the limit, one in another currency, one without a price, one out of stock.
  const next = checkAlert(a, { products: [p('CGW:1'), p('CGW:9', 40), p('CGW:10', 60), p('CGW:11', 30, 'EUR'), p('CGW:12', null), p('CGW:13', 20, 'GBP', false), p('HGW:5', 50)], partial: false, country: 'GB' }, 'GB', 2000);
  assert.equal(next.fresh, 2, 'only new, in stock, within £50 (CGW:9 and HGW:5)');
  assert.deepEqual(next.alert.seen.slice(0, 7), ['CGW:1', 'CGW:9', 'CGW:10', 'CGW:11', 'CGW:12', 'CGW:13', 'HGW:5'], 'all of them are seen now');
  assert.ok(next.alert.seen.includes('TGW:2'), 'older ones stay seen');
  assert.equal(checkAlert(next.alert, { products: [p('CGW:9', 40)], partial: false }, 'GB', 3000).fresh, 0, 'told once');
  // Without a limit every new product counts, also one without a price.
  const open = seed([p('CGW:1')]);
  assert.equal(checkAlert(open, { products: [p('CGW:1'), p('CGW:2', null), p('CGW:3', 999, 'EUR')], partial: false }, 'GB', 1).fresh, 2);
  assert.ok(withinLimit(p('X:1', 50), { max: 50, currency: 'GBP' }));
  assert.ok(!withinLimit(p('X:1', 50.01), { max: 50, currency: 'GBP' }));
  assert.ok(!withinLimit(p('X:1', 10, 'EUR'), { max: 50, currency: 'GBP' }));
  assert.ok(withinLimit(p('X:1', null), { max: null, currency: 'GBP' }));
  // Saved with nothing found yet: everything that appears later is new.
  const empty = seed([]);
  assert.equal(checkAlert(empty, { products: [p('ZGW:1'), p('ZGW:2')], partial: false }, 'GB', 1).fresh, 2);
});

test('Search for me: never a flood: another country, a partial answer and the cap never bring old products back', () => {
  const a = seed([p('CGW:1')]);
  // The delivery country changed (Settings): other products, all taken as seen, nothing told.
  const moved = checkAlert(a, { products: [p('CGW:7'), p('CGW:8')], partial: false, country: 'GR' }, 'GR', 5);
  assert.equal(moved.fresh, 0);
  assert.deepEqual(moved.alert.seen, ['CGW:7', 'CGW:8']);
  assert.equal(moved.alert.where, 'GR');
  assert.equal(moved.alert.hub, 'GR');
  // Automatic: the Hub answered for another country (the phone travelled).
  const auto = seed([p('CGW:1')], { where: '' });
  const away = checkAlert(auto, { products: [p('CGW:5')], partial: false, country: 'DE' }, '', 5);
  assert.equal(away.fresh, 0);
  assert.equal(away.alert.hub, 'DE');
  assert.equal(checkAlert(away.alert, { products: [p('CGW:5'), p('CGW:6')], partial: false, country: 'DE' }, '', 6).fresh, 1);
  // Saved while a site did not answer: its products are not "new" when it answers again.
  const partial = seedAlert({ id: 'part1234', query: 'tent', max: null, currency: 'GBP', where: 'GB', answer: { products: [p('VGW:1')], partial: true }, today: '2026-12-23' });
  assert.equal(partial.full, false);
  const filled = checkAlert(partial, { products: [p('VGW:1'), p('SGW:1'), p('SGW:2')], partial: false }, 'GB', 7);
  assert.equal(filled.fresh, 0, 'the first complete answer is taken as seen');
  assert.equal(filled.alert.full, true);
  assert.equal(checkAlert(filled.alert, { products: [p('SGW:3')], partial: true }, 'GB', 8).fresh, 1, 'then new ones are told, even from a partial answer');
  const stillPartial = checkAlert(partial, { products: [p('SGW:1')], partial: true }, 'GB', 9);
  assert.equal(stillPartial.fresh, 0);
  assert.equal(stillPartial.alert.full, false);
  // The cap keeps every product of the newest answer, so one still listed is never told again.
  let b = seed(Array.from({ length: 100 }, (_, i) => p(`CGW:${i}`)));
  for (let round = 1; round <= 5; round++) {
    const products = [...Array.from({ length: 50 }, (_, i) => p(`CGW:${i}`)), ...Array.from({ length: 60 }, (_, i) => p(`TGW:${round * 100 + i}`))];
    const r = checkAlert(b, { products, partial: false }, 'GB', round);
    assert.equal(r.fresh, 60, `round ${round}: only the 60 new ones`);
    assert.ok(r.alert.seen.length <= MAX_SEEN);
    for (let i = 0; i < 50; i++) assert.ok(r.alert.seen.includes(`CGW:${i}`), 'still listed, still seen');
    b = r.alert;
  }
});

test('Search for me: the background run, one request per saved search, silent offline, one notification each', async () => {
  const make = (id: string, query: string, checkedAt: number): SearchAlert => ({ ...seed([p('CGW:1')]), id, query, checkedAt });
  let stored: SearchAlert[] = [make('aaaa1111', 'drill', 300), make('bbbb2222', 'tent', 100), make('cccc3333', 'lamp', 200)];
  const calls: string[] = [];
  const told: { id: string; fresh: number }[] = [];
  let writes = 0;
  const shown = await runSearchAlerts({
    read: async () => stored.map(a => ({ ...a })),
    write: async list => { writes++; stored = list; },
    search: async q => {
      calls.push(q);
      if (q === 'lamp') throw new ApiError('network');
      return { products: [p('CGW:1'), p(`CGW:${q.length}0`), p(`CGW:${q.length}1`)], partial: false, country: 'GB' };
    },
    notify: async (a, fresh) => { told.push({ id: a.id, fresh }); },
    where: 'GB',
    now: () => 5000
  });
  assert.deepEqual(calls, ['tent', 'lamp', 'drill'], 'each once, the one looked at longest ago first');
  assert.equal(shown, 2);
  assert.deepEqual(told, [{ id: 'bbbb2222', fresh: 2 }, { id: 'aaaa1111', fresh: 2 }], 'one notification per search, with how many are new');
  assert.equal(writes, 2, 'stored after each answer');
  assert.equal(stored.find(a => a.query === 'lamp')!.checkedAt, 200, 'no answer: left as it was, first next time');
  assert.equal(stored.find(a => a.query === 'tent')!.checkedAt, 5000);
  assert.equal(orderForRun(stored)[0].query, 'lamp');
  // A run again: nothing is new, nothing is told.
  told.length = 0;
  await runSearchAlerts({ read: async () => stored, write: async l => { stored = l; }, search: async q => ({ products: [p('CGW:1'), p(`CGW:${q.length}0`), p(`CGW:${q.length}1`)], partial: false }), notify: async (a, n) => { told.push({ id: a.id, fresh: n }); }, where: 'GB' });
  assert.equal(told.length, 1, 'only lamp, now reached for the first time');
  // A search deleted (or saved again) while the phone was asking is left as the person left it.
  stored = [make('aaaa1111', 'drill', 0)];
  let deleted = false;
  await runSearchAlerts({
    read: async () => (deleted ? [] : stored),
    write: async l => { stored = l; },
    search: async () => { deleted = true; return { products: [p('CGW:99')], partial: false }; },
    notify: async () => { throw new Error('must not notify a deleted search'); },
    where: 'GB'
  });
  assert.equal(mergeRun([], make('aaaa1111', 'drill', 1)), null);
  assert.deepEqual(mergeRun([make('aaaa1111', 'drill', 0), make('zzzz9999', 'tent', 0)], make('aaaa1111', 'drill', 9))!.map(a => a.checkedAt), [9, 0]);
  // Notifications off: the products stay seen, the run goes on.
  stored = [make('aaaa1111', 'drill', 0), make('bbbb2222', 'tent', 1)];
  const n = await runSearchAlerts({
    read: async () => stored, write: async l => { stored = l; },
    search: async q => ({ products: [p(`CGW:${q.length}5`)], partial: false }), notify: async () => { throw new Error('no permission'); }, where: 'GB'
  });
  assert.equal(n, 0);
  assert.ok(stored.every(a => a.seen.length === 2));
});

test('Search for me: the background search is the search screen\'s, one request, never asked again', async () => {
  setDeliveryCountry('GR');
  assert.equal(searchUrl('drill'), 'https://gearworldhub.com/api/search?q=drill&country=GR', 'the chosen delivery country, as on the screen');
  setDeliveryCountry('');
  assert.equal(searchUrl('drill'), 'https://gearworldhub.com/api/search?q=drill');
  const r = parseSearch({ ok: true, country_code: 'gb', sites: { cgw: 1 }, results: [
    { id: 235821, site: 'cgw', site_name: 'Construction Gear World', site_url: 'https://constructiongearworld.com', product_name: 'Drill', price: 319, currency: 'GBP', stock_status: 'in_stock' }
  ] } as Parameters<typeof parseSearch>[0]);
  assert.equal(r.country, 'GB', 'the country the Hub answered for');
  assert.equal(r.products[0].key, 'CGW:235821', 'site and product id: the same key every time');
  assert.equal(parseSearch({ ok: true, results: [] }).country, '');
  const realFetch = globalThis.fetch;
  let calls = 0;
  const answers: (number | 'drop')[] = [];
  globalThis.fetch = (async () => {
    calls++;
    const a = answers.shift() ?? 200;
    if (a === 'drop') throw new TypeError('Network request failed');
    return new Response(a === 200 ? '{"ok":true,"country_code":"GB","results":[]}' : 'busy', { status: a });
  }) as typeof fetch;
  try {
    answers.push(503);
    calls = 0;
    await assert.rejects(searchAll('drill', { once: true }), ApiError);
    assert.equal(calls, 1, 'a busy Hub: one request, no second try');
    answers.push('drop');
    calls = 0;
    await assert.rejects(searchAll('drill', { once: true }), ApiError);
    assert.equal(calls, 1, 'offline: one request');
    calls = 0;
    assert.equal((await searchAll('drill', { once: true })).country, 'GB');
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Search for me: the notification says the words and how many are new, never a price or a retailer', () => {
  assert.deepEqual(notifyWords({ query: 'drill', max: null }, 1), { title: 'searchAlertNotifTitle', body: 'searchAlertNewOne', vars: { query: 'drill', n: 1 } });
  assert.equal(notifyWords({ query: 'drill', max: null }, 7).body, 'searchAlertNewMany');
  assert.equal(notifyWords({ query: 'drill', max: 50 }, 1).body, 'searchAlertNewOneLimit');
  assert.equal(notifyWords({ query: 'drill', max: 50 }, 3).body, 'searchAlertNewManyLimit');
  const long = notifyWords({ query: 'a very long search for a cordless hammer drill with two batteries', max: null }, 2).vars.query;
  assert.ok(long.length <= TITLE_QUERY_MAX && long.endsWith('…'), long);
  assert.equal(SEARCH_NOTIFY_PREFIX, 'gw-search-');
  assert.ok(isAlertQuery('drill'));
  assert.ok(!isAlertQuery('d'));
  assert.ok(!isAlertQuery(' drill'));
  assert.ok(!isAlertQuery(42));
  assert.ok(!isAlertQuery('a\nb'));
  // Saving and deleting.
  const a = seed([], { id: 'aaaa1111', query: 'drill' });
  const b = seed([], { id: 'bbbb2222', query: 'tent' });
  assert.deepEqual(putAlert([a], b).map(x => x.id), ['aaaa1111', 'bbbb2222']);
  assert.deepEqual(putAlert([a, b], { ...a, id: 'cccc3333', query: 'DRILL', max: 20 }).map(x => [x.id, x.max]), [['cccc3333', 20], ['bbbb2222', null]], 'the same words again: the new limit');
  const five = Array.from({ length: 5 }, (_, i) => ({ ...a, id: `abcd000${i}`, query: `q${i}x` }));
  assert.equal(putAlert(five, b).length, 5, 'never a sixth');
  assert.deepEqual(removeAlert([a, b], 'aaaa1111').map(x => x.id), ['bbbb2222']);
  // One background task, on while a price alert or a saved search is kept.
  assert.equal(backgroundWanted(0, 0), false);
  assert.equal(backgroundWanted(1, 0), true);
  assert.equal(backgroundWanted(0, 1), true);
  assert.equal(backgroundWanted(3, 5), true);
});

test('Search for me: texts in 12 languages, same placeholders, no price, selling or "sites" words', () => {
  assert.deepEqual(Object.keys(SEARCH_ALERT_STRINGS).sort(), LOCALES.map(l => l.code).sort());
  const vars = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
  // L107 and the owner's list (23/12/2026), with the words the other languages use for them.
  const BAD = /\b(shops?|shopping|cart|basket|checkout|buy now|sale|sales|official|partners?|lowest price|deals?|discount|offer)\b|SALE|UK retailers|Save \d|Was £|% off|-\d+ ?%|%|£|€|\$|zł|Gear World sells|αγόρασε τώρα|αγοράστε τώρα|καλάθι|κατάστημα|έκπτωσ|προσφορ|επίσημ|συνεργάτ|κόσμ|Κόσμ|ιστότοπ|Warenkorb|Rabatt|Angebot|Ausverkauf|offiziell|Partner|Jetzt kaufen|Laden|panier|soldes|réduction|promo|officiel|partenaire|Acheter maintenant|boutique|magasin|carrello|sconto|saldi|offerta|ufficial|Acquista ora|negozio|carrito|descuento|rebajas|oferta|Compra ahora|tienda|carrinho|desconto|saldos|promoç|Compre já|loja|winkelwagen|korting|uitverkoop|aanbieding|officieel|Koop nu|winkel|shport|zbritj|ofert|zyrtar|Bli tani|dyqan|coș|reducer|reduceri|promoți|oficial|Cumpără acum|magazin|корзин|скидк|распродаж|акци|официальн|партн|Купить сейчас|магазин|koszyk|rabat|zniżk|wyprzedaż|promocj|oficjaln|Kup teraz|sklep/i;
  for (const [loc, texts] of Object.entries(SEARCH_ALERT_STRINGS)) {
    assert.equal(Object.keys(texts).length, SEARCH_ALERT_KEYS.length, `${loc}: no extra keys`);
    for (const k of SEARCH_ALERT_KEYS) {
      const v = (texts as Record<string, string>)[k];
      assert.ok(typeof v === 'string' && v.trim().length > 0, `${loc} ${k}`);
      assert.equal(vars(v), vars(SEARCH_ALERT_STRINGS['en-GB'][k]), `${loc} ${k}: the same {…} as English`);
      assert.doesNotMatch(v, BAD, `${loc} ${k}: ${v}`);
      if (loc === 'el-GR') assert.doesNotMatch(v, /(?<!\p{L})(?:sites?|SITES?)(?!\p{L})|κόσμ/u, `el-GR says «ιστοσελίδα», never «site» or «κόσμοι»: ${v}`);
    }
    // The one notification names the words; only the "many" texts carry the number.
    assert.match(texts.searchAlertNotifTitle, /\{query\}/);
    assert.match(texts.searchAlertNewMany, /\{n\}/);
    assert.match(texts.searchAlertNewManyLimit, /\{n\}/);
    assert.doesNotMatch(texts.searchAlertNewOne, /\{n\}/);
  }
  const el = SEARCH_ALERT_STRINGS['el-GR'];
  const en = SEARCH_ALERT_STRINGS['en-GB'];
  assert.equal(el.searchAlertTitle, 'Ψάξε για μένα');
  assert.equal(en.searchAlertTitle, 'Search for me');
  assert.equal(el.searchAlertNotifTitle, 'Νέα προϊόντα για «{query}»');
  assert.equal(el.searchAlertNewManyLimit, '{n} νέα μέσα στο όριό σας · Πατήστε για να τα δείτε');
  assert.equal(el.searchAlertNewMany, '{n} νέα · Πατήστε για να τα δείτε');
  // Registered with the other texts of the app, the same way as «Θύμισέ μου», the blog and the update bar.
  const index = src('i18n/index.tsx');
  assert.match(index, /import \{ SEARCH_ALERT_STRINGS, type SearchAlertKey \} from '\.\/search-alert-strings';/);
  assert.match(index, /\| SearchAlertKey \|/);
  assert.match(index, /\.\.\.\(SEARCH_ALERT_STRINGS\[code\] \?\? \{\}\)/);
});

test('Search for me: local only, one background task, asked on the first save, JS only (in the 1.0.9 store build)', () => {
  // One task name: the price task runs the saved searches too, and stays registered while either is kept.
  const task = src('lib/price-task.ts');
  const all = readdirSync(new URL('../src/lib/', import.meta.url)).map(f => src(`lib/${f}`)).join('\n');
  assert.equal((all.match(/defineTask\(/g) ?? []).length, 1, 'one background task');
  assert.equal((all.match(/\bregisterTaskAsync\(/g) ?? []).length, 1);
  assert.match(task, /export const PRICE_TASK = 'gw-price-alerts';/);
  assert.match(task, /registerTaskAsync\(PRICE_TASK, \{ minimumInterval: 6 \* 60 \}\)/);
  assert.match(task, /export async function backgroundCheck\(\)[\s\S]*?checkSavedPrices\(\)[\s\S]*?checkSearchAlerts\(\)/);
  assert.match(task, /syncBackgroundTask\(backgroundWanted\(Object\.keys\(alerts\)\.length, searches\.length\)\)/);
  assert.doesNotMatch(task, /export async function syncBackgroundTask/, 'every caller goes through syncBackgroundFromStore');
  const callers = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(String).filter(f => /\.tsx?$/.test(f))
    .filter(f => /syncBackground/.test(src(f))).map(f => f.replace(/\\/g, '/')).sort();
  assert.deepEqual(callers, ['app/search-alerts.tsx', 'components/search-alert-save.tsx', 'lib/price-task.ts', 'lib/saved-context.tsx']);
  for (const f of callers.filter(f => f !== 'lib/price-task.ts')) {
    assert.doesNotMatch(src(f), /syncBackgroundTask/, `${f}: uses syncBackgroundFromStore`);
    assert.match(src(f), /syncBackgroundFromStore\(\)/, f);
  }
  // Local notifications only: no push token (the Gear World push of 1.0.9 is lib/push.ts alone), no server, the
  // permission only with the first saved search.
  const notify = src('lib/search-alert-notify.ts');
  const notPush = readdirSync(new URL('../src/lib/', import.meta.url)).filter(f => f !== 'push.ts').map(f => src(`lib/${f}`)).join('\n');
  assert.doesNotMatch(notPush, /getExpoPushTokenAsync|getDevicePushTokenAsync|addPushTokenListener/);
  assert.doesNotMatch(notify, /requestPermissionsAsync|allowNotifications|fetch\(/, 'the background never asks and sends only the search');
  assert.match(notify, /searchAll\(query, \{ once: true \}\)/, 'one request, the search screen\'s search');
  assert.match(notify, /identifier: `\$\{SEARCH_NOTIFY_PREFIX\}\$\{alert\.id\}`/, 'one notification per saved search');
  assert.match(notify, /data: \{ kind: 'search-alert', q: alert\.query \}/);
  const save = src('components/search-alert-save.tsx');
  assert.equal((save.match(/allowNotifications\(/g) ?? []).length, 1);
  assert.match(save, /now\.length === 0 \? await allowNotifications\(locale\) : await canNotify\(\)/, 'asked with the first saved search only');
  assert.match(save, /t\('alertsOff'\)/, 'refused: the search stays saved and the card says notifications are off');
  assert.doesNotMatch(src('app/search-alerts.tsx'), /allowNotifications|requestPermissionsAsync/);
  assert.doesNotMatch(src('app/_layout.tsx'), /allowNotifications|requestPermissionsAsync/, 'nothing is asked at start');
  // A tap opens the app's search screen for the words.
  assert.match(src('app/_layout.tsx'), /data\?\.kind === 'search-alert'[\s\S]*?isAlertQuery\(data\.q\)[\s\S]*?router\.push\(\{ pathname: '\/search', params: \{ q: data\.q \} \}\)/);
  // Where it is: the search results (typed searches), Home next to «Θύμισέ μου», Settings next to «Θύμισέ μου».
  assert.match(src('app/search.tsx'), /\{!photo && used === q && q\.length >= 2 \? <SearchAlertSave query=\{used\} result=\{result\} \/> : null\}/);
  assert.match(src('app/(tabs)/index.tsx'), /<RemindBar \/>\s*<BlogBar \/>[\s\S]*?<SearchAlertBar \/>/);
  assert.match(src('app/(tabs)/settings.tsx'), /router\.push\('\/remind'\)[\s\S]*?router\.push\('\/search-alerts'\)/);
  assert.match(src('components/search-alert-bar.tsx'), /router\.push\('\/search-alerts'\)/);
  // Colours from the theme only (the owner is colour-blind): no fixed colours, no red or green.
  for (const f of ['components/search-alert-save.tsx', 'components/search-alert-bar.tsx', 'app/search-alerts.tsx']) {
    const code = src(f);
    assert.match(code, /themed\(C => StyleSheet\.create/, f);
    assert.doesNotMatch(code, /#[0-9a-f]{3,8}\b|rgba?\(|\b(red|green)\b/i, `${f}: colours come from the theme`);
  }
  // JS only, no new package; it goes out with the 1.0.9 store build (owner 23/12/2026: push needs a new store build).
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(app.version, '1.0.9');
  assert.equal(pkg.version, '1.0.9');
  for (const f of ['search-alerts.ts', 'search-alert-notify.ts']) assert.doesNotMatch(src(`lib/${f}`), /from '(?!@\/|\.|expo-notifications'|react-native'|@react-native-async-storage\/async-storage')/, `${f}: no new package`);
});
