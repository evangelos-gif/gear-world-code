// GWH-GREEK-CATEGORIES (L317; the owner's decision of 14 Dec 2026 ~21:50, chat 1's check of gearworld.gr/api/search):
// a Greek search whose words name a category of HUB_CATEGORY_INTENTS also asks that site for the category itself, and
// those products come first. «λάστιχα αυτοκινήτου» and «χειμερινά ελαστικά» found nothing, «αξεσουάρ αυτοκινήτου» nothing
// from Car Gear World, whose Greek tyres and accessories are named only by brand and model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import hub, { HUB_CATEGORY_INTENTS, matchCategoryIntent, categoryIntentUrls, foldGreekQuery, intentLink } from '../../sites/gwh/worker.js';

const SITES = [
  ['CGW', 'Construction Gear World', 'constructiongearworld.com'], ['MGW', "Men's Gear World", 'mensgearworld.com'],
  ['WGW', "Women's Gear World", 'womensgearworld.com'], ['KGW', "Kids' Gear World", 'kidsgearworld.com'],
  ['HGW', 'Home Gear World', 'homegearworld.com'], ['TGW', 'Technology Gear World', 'technologygearworld.com'],
  ['AGW', 'Car Gear World', 'cargearworld.com'], ['VGW', 'Travel Gear World', 'travelgearworld.com']
];

function makeEnv() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE sites (id INTEGER PRIMARY KEY, site_key TEXT, site_name TEXT, domain TEXT, priority INTEGER, is_active INTEGER)');
  const add = sql.prepare('INSERT INTO sites (site_key, site_name, domain, priority, is_active) VALUES (?, ?, ?, ?, 1)');
  SITES.forEach(([k, n, d], i) => add.run(k, n, d, (i + 1) * 10));
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => { sql.prepare(text).run(...args); return { success: true }; }
  });
  return { gear_world_registry: { prepare: text => wrap(text) } };
}

// The sites: a category ask of Car Gear World gives its Greek retailers (Hub view of Greece); any search gives one
// product per site whose name has the words (clothes with "ελαστικά κορδόνια" on Men's, a lucky charm on Home).
function fakeSites({ agwDown = false } = {}) {
  const asked = [];
  const fetch = async url => {
    const u = new URL(url);
    asked.push(u);
    const host = u.hostname;
    const p = u.searchParams;
    let products = [];
    if (host === 'cargearworld.com' && (p.get('category') || /υαλοκαθαριστ/.test(p.get('search') || ''))) {
      if (agwDown) return new Response('down', { status: 503 });
      const cat = p.get('category') || 'parts-maintenance';
      const words = p.get('search') || '';
      const base = { tyres: ['Elastiko GR', 'Hankook Kinergy 4S2 195/55 R15'], winter: ['Elastika-Online GR', 'Taurus Winter 195/65 R15'],
        alpin: ['Elastiko GR', 'Michelin Alpin 6 205/55 R16'] };
      const pick = words === 'winter' ? base.winter : words === 'alpin' ? base.alpin : cat === 'tyres-wheels' ? base.tyres : ['SavelTrade GR', `${cat} ${words || 'item'} AMIO`];
      const n = Number(p.get('limit') || 8);
      products = Array.from({ length: n }, (_, i) => ({
        id: 1000 + i + (words === 'alpin' ? 100 : 0) + cat.length * 10, product_name: `${pick[1]} #${i}`, brand: 'B', retailer: pick[0],
        site_category: cat, subcategory: 'tyres', price: 80 + i, currency: 'EUR', delivers_to: ['GR'],
        product_url: `https://cargearworld.com/product/x-${1000 + i}/`, checked_at: '2026-12-08'
      }));
    } else if (p.get('search')) {
      products = [{ id: 7, product_name: `${p.get('search')} from ${host}`, brand: 'Test', retailer: 'Shop', price: 20, currency: 'GBP', delivers_to: ['GB'] }];
      if (host === 'cargearworld.com') products = [{ id: 1001, product_name: `${p.get('search')} car`, brand: 'Test', retailer: 'Elastiko GR', price: 81, currency: 'EUR', delivers_to: ['GR'] }];
    }
    return new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}

async function search(host, q, opts = {}, sites = fakeSites()) {
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request(`https://${host}/api/search?q=${encodeURIComponent(q)}${opts.extra || ''}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' } });
    Object.defineProperty(req, 'cf', { value: { country: opts.cc || 'GR' } });
    const response = await hub.fetch(req, makeEnv(), { waitUntil: () => {} });
    return { status: response.status, data: await response.json(), asked: sites.asked };
  } finally {
    globalThis.fetch = saved;
  }
}
const categoryAsks = asked => asked.filter(u => u.searchParams.has('category') || (u.hostname === 'cargearworld.com' && /υαλοκαθαριστ/.test(u.searchParams.get('search') || '')));

test('L317: the Greek words of a category find the entry; other words, English and «ελαστικά» alone do not', () => {
  const cases = {
    'λάστιχα αυτοκινήτου': 'car-tyres', 'ελαστικά αυτοκινήτου': 'car-tyres', 'ΕΛΑΣΤΙΚΑ ΑΥΤΟΚΙΝΗΤΩΝ': 'car-tyres',
    'λάστιχα για το αμάξι': 'car-tyres', 'ελαστικά 4 εποχών 205/55': 'car-tyres', 'ζαντολάστιχα': 'car-tyres',
    'χειμερινά ελαστικά': 'car-winter-tyres', 'Χειμερινά λάστιχα': 'car-winter-tyres', 'ελαστικά χιονιού': 'car-winter-tyres',
    'αξεσουάρ αυτοκινήτου': 'car-accessories', 'αξεσουαρ για αμαξι': 'car-accessories',
    'υαλοκαθαριστήρες': 'car-wipers', 'λαστιχάκια υαλοκαθαριστήρων': 'car-wipers'
  };
  for (const [q, id] of Object.entries(cases)) assert.equal((matchCategoryIntent(q) || {}).id, id, q);
  for (const q of ['ξύστρα πάγου', 'βαλίτσα καμπίνας', 'ελαστικά', 'ελαστικά κορδόνια παπουτσιών', 'λάστιχο ποτίσματος', 'car tyres', 'winter tyres', 'tyres', ''])
    assert.equal(matchCategoryIntent(q), null, q);
  assert.equal(foldGreekQuery('Χειμερινά  Ελαστικά!'), 'χειμερινα ελαστικα');
  // Every entry is well formed: a site code, phrases and asks; the winter tyres come before the tyres (first wins).
  for (const e of HUB_CATEGORY_INTENTS) {
    assert.match(e.site, /^[a-z]{3}$/);
    assert.ok(e.phrases.length > 0 && e.asks.length > 0 && e.asks.every(a => a.category || a.search), e.id);
  }
  assert.ok(HUB_CATEGORY_INTENTS.findIndex(e => e.id === 'car-winter-tyres') < HUB_CATEGORY_INTENTS.findIndex(e => e.id === 'car-tyres'));
});

test('L317: the asks of an entry: the category, the visitor\'s country without badges=1 (only what delivers there), no translation', () => {
  const urls = categoryIntentUrls(matchCategoryIntent('αξεσουάρ αυτοκινήτου'), 'https://cargearworld.com', { deliverTo: 'GR', max: 50 }).map(x => new URL(x));
  assert.deepEqual(urls.map(u => u.searchParams.get('category')), ['interior-comfort', 'car-electronics', 'car-care-detailing']);
  for (const u of urls) {
    assert.equal(u.pathname, '/api/products');
    assert.equal(u.searchParams.get('deliver_to'), 'GR');
    assert.equal(u.searchParams.has('badges'), false, 'the Hub view of the country (L151)');
    assert.equal(u.searchParams.get('translate'), '0');
    assert.equal(u.searchParams.get('max'), '50');
    assert.equal(u.searchParams.get('limit'), '3');
  }
  assert.equal(intentLink('https://cargearworld.com', matchCategoryIntent('λάστιχα αυτοκινήτου'), 5), 'https://cargearworld.com/category/tyres-wheels/?highlight=5');
  assert.match(intentLink('https://cargearworld.com', matchCategoryIntent('υαλοκαθαριστήρες'), 5), /^https:\/\/cargearworld\.com\/\?search=.+&highlight=5$/);
});

test('L317 (acceptance): on gearworld.gr the four searches show Car Gear World\'s Greek products first', async () => {
  for (const q of ['λάστιχα αυτοκινήτου', 'χειμερινά ελαστικά', 'ελαστικά αυτοκινήτου', 'αξεσουάρ αυτοκινήτου']) {
    const { status, data, asked } = await search('gearworld.gr', q);
    assert.equal(status, 200, q);
    const asks = categoryAsks(asked);
    assert.ok(asks.length >= 1 && asks.every(u => u.hostname === 'cargearworld.com' && u.searchParams.get('deliver_to') === 'GR'), q);
    assert.ok(data.results.length > 1, q);
    const first = data.results.slice(0, data.category_intent.count);
    assert.ok(first.length >= 3 && first.every(r => r.site === 'agw' && / GR$/.test(r.retailer) && r.intent && r.delivers_to.includes('GR')), `${q}: ${first.map(r => r.retailer).join(', ')}`);
    assert.equal(data.results[0].site, 'agw', q);
    assert.ok(data.results.slice(first.length).some(r => r.site !== 'agw'), `${q}: the usual search follows`);
    assert.equal(new Set(data.results.map(r => `${r.site}:${r.id}`)).size, data.results.length, `${q}: each product once`);
    assert.ok(data.sites.agw <= 9, q);
  }
  const winter = await search('gearworld.gr', 'χειμερινά ελαστικά');
  assert.deepEqual(categoryAsks(winter.asked).map(u => u.searchParams.get('search')), ['winter', 'alpin']);
  assert.match(winter.data.results[0].product_name, /Winter/);
  assert.equal(winter.data.category_intent.id, 'car-winter-tyres');
});

test('L317 (acceptance): «ξύστρα πάγου» and «βαλίτσα καμπίνας» stay the same; English on gearworldhub.com does not change', async () => {
  for (const [host, q, cc] of [['gearworld.gr', 'ξύστρα πάγου', 'GR'], ['gearworld.gr', 'βαλίτσα καμπίνας', 'GR'], ['gearworldhub.com', 'car tyres', 'GB'], ['gearworldhub.com', 'winter tyres', 'DE']]) {
    const { data, asked } = await search(host, q, { cc });
    assert.equal(categoryAsks(asked).length, 0, `${host} ${q}: no category asked`);
    assert.equal(data.category_intent, undefined);
    assert.ok(data.results.every(r => !r.intent));
    assert.equal(asked.filter(u => u.searchParams.get('search')).length, SITES.length, `${host} ${q}: one usual search per site`);
  }
  // The same Greek search on gearworldhub.com (a visitor from Greece) gets the category too.
  const hubGr = await search('gearworldhub.com', 'λάστιχα αυτοκινήτου', { cc: 'GR' });
  assert.equal(hubGr.data.results[0].site, 'agw');
  assert.equal(categoryAsks(hubGr.asked)[0].searchParams.get('deliver_to'), 'GR');
});

test('L317: exact=1, the gift finder without Car Gear World, and a site that does not answer leave the search as before', async () => {
  const exact = await search('gearworld.gr', 'λάστιχα αυτοκινήτου', { extra: '&exact=1' });
  assert.equal(categoryAsks(exact.asked).length, 0);
  const worlds = await search('gearworld.gr', 'λάστιχα αυτοκινήτου', { extra: '&worlds=mgw,tgw' });
  assert.equal(categoryAsks(worlds.asked).length, 0);
  const down = await search('gearworld.gr', 'λάστιχα αυτοκινήτου', {}, fakeSites({ agwDown: true }));
  assert.equal(down.status, 200);
  assert.equal(down.data.category_intent, undefined);
  assert.ok(down.data.results.length > 0, 'the usual search still answers');
});
