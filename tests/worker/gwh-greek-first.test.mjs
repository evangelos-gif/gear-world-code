// GWH-GREEK-FIRST (L318; chat 1's check of gearworld.gr/api/search, 14 Dec 2026 22:50): the Hub translated every
// Greek search to English before it asked the sites, so the Greek retailers, whose products have Greek names, were lost
// («βαλίτσα καμπίνας»: Case Luggage 8, which delivers only to the UK, while Women's Gear World has 24 Greek bags for the
// words as typed). Now a Greek search from Greece or Cyprus asks the sites with the words as typed first; the English
// translation only fills in after them, and the retailers that deliver to the country come before those that do not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import hub, { greekFirstSearch, deliversTo, orderGreekFirst } from '../../sites/gwh/worker.js';
import { photosBlocked } from '../../sites/gwh/photos-blocked.js';

const ROOT = new URL('../../sites/gwh/', import.meta.url);
const SITES = [
  ['CGW', 'Construction Gear World', 'constructiongearworld.com'], ['MGW', "Men's Gear World", 'mensgearworld.com'],
  ['WGW', "Women's Gear World", 'womensgearworld.com'], ['KGW', "Kids' Gear World", 'kidsgearworld.com'],
  ['HGW', 'Home Gear World', 'homegearworld.com'], ['TGW', 'Technology Gear World', 'technologygearworld.com'],
  ['AGW', 'Car Gear World', 'cargearworld.com'], ['VGW', 'Travel Gear World', 'travelgearworld.com'],
  ['SGW', 'Sporty Gear World', 'sportygearworld.com'], ['ZGW', 'Pets Gear World', 'petsgearworld.com']
];
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function makeEnv(ai) {
  const sql = new DatabaseSync(':memory:');
  // The daily limit of model calls lives in subscribe_usage (members.js aiSlot, lessons L106).
  sql.exec(readFileSync(new URL('migrations/0002_mailerlite_sync.sql', ROOT), 'utf8').match(/CREATE TABLE IF NOT EXISTS subscribe_usage \([^;]+\);/)[0]);
  sql.exec('CREATE TABLE sites (id INTEGER PRIMARY KEY, site_key TEXT, site_name TEXT, domain TEXT, priority INTEGER, is_active INTEGER)');
  const add = sql.prepare('INSERT INTO sites (site_key, site_name, domain, priority, is_active) VALUES (?, ?, ?, ?, 1)');
  SITES.forEach(([k, n, d], i) => add.run(k, n, d, (i + 1) * 10));
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => { sql.prepare(text).run(...args); return { success: true }; }
  });
  return { gear_world_registry: { prepare: text => wrap(text) }, ...(ai ? { AI: ai } : {}) };
}

// The 10 searches of chat 1's block (23:00), the English the model gives, and where the Greek retailers are (as live:
// Women's Gear World has Modivo/Notos/Answear for «βαλίτσα καμπίνας», Pets Gear World Pitsiriki for «κρεβάτι σκύλου" ...).
const CASES = {
  'βαλίτσα καμπίνας': ['cabin suitcase', ['womensgearworld.com', 'mensgearworld.com'], ['Modivo GR', 'Notos GR']],
  'γυναικεία τσάντα': ['womens handbag', ['womensgearworld.com'], ['Notos GR', 'PieDini GR']],
  'κρεβάτι σκύλου': ['dog bed', ['petsgearworld.com'], ['Pitsiriki GR']],
  'ασύρματα ακουστικά': ['wireless headphones', ['technologygearworld.com', 'womensgearworld.com'], ['Answear GR', 'Public GR']],
  'γυναικείες μπότες': ['womens boots', ['womensgearworld.com'], ['Answear GR', 'Spartoo GR']],
  'ανδρικά παπούτσια': ['mens shoes', ['mensgearworld.com'], ['Spartoo GR']],
  'χαλιά': ['rugs', ['homegearworld.com'], ['Carpetlinen GR', 'Spitishop GR']],
  'μπάλα ποδοσφαίρου': ['football', ['sportygearworld.com', 'kidsgearworld.com'], ['Sportsfactory GR']],
  'αξεσουάρ αυτοκινήτου': ['car accessories', ['cargearworld.com'], ['SavelTrade GR']],
  'ξύστρα πάγου': ['ice scraper', ['cargearworld.com'], ['SavelTrade GR']]
};
const ENGLISH = Object.fromEntries(Object.entries(CASES).map(([g, [e]]) => [e, g]));

function makeAi() {
  const calls = [];
  return {
    calls,
    run: async (model, input) => {
      calls.push(input);
      const system = String(input.messages[0].content);
      const query = String(input.messages[1].content);
      if (!/Translate the following product search query/.test(system)) return { response: '' };
      return { response: (CASES[query] || ['translated words'])[0] };
    }
  };
}

// A site answers the Greek words with its Greek retailers' products (Greek names, delivers to Greece), and the English
// words with UK-only retailers (AliExpress UK, Joybuy, Case Luggage: GB), as the live sites do with badges=1.
function fakeSites({ down = [] } = {}) {
  const asked = [];
  const fetch = async url => {
    const u = new URL(url);
    asked.push(u);
    const host = u.hostname;
    if (down.includes(host)) return new Response('down', { status: 503 });
    const words = u.searchParams.get('search') || '';
    const limit = Number(u.searchParams.get('limit') || 8);
    let products = [];
    if (u.searchParams.has('category')) {
      // L317 category asks of Car Gear World: its Greek retailers.
      products = [1, 2, 3].map(i => ({ id: 9000 + i, product_name: `AMIO κάλυμμα ${i}`, retailer: 'SavelTrade GR', price: 10 + i, currency: 'EUR', delivers_to: ['GR'] }));
    } else if (CASES[words]) {
      const [, hosts, retailers] = CASES[words];
      if (hosts.includes(host)) {
        products = Array.from({ length: Math.min(limit, 4) }, (_, i) => ({
          id: 100 + i, product_name: `${words} ${retailers[i % retailers.length]} #${i}`, brand: 'Ελληνική', retailer: retailers[i % retailers.length],
          price: 30 + i, currency: 'EUR', delivers_to: ['GR'], site_category: 'Bags'
        }));
      }
    } else if (ENGLISH[words] || words === 'translated words') {
      const uk = host === 'travelgearworld.com' ? 'Case Luggage' : host === 'petsgearworld.com' ? 'Joybuy' : 'AliExpress UK';
      products = Array.from({ length: Math.min(limit, 3) }, (_, i) => ({
        id: 500 + i, product_name: `${words} ${uk} #${i}`, brand: 'UK', retailer: uk, price: 20 + i, currency: 'GBP', delivers_to: ['GB'], site_category: 'Bags'
      }));
      // One retailer of the translation that does deliver to Greece (the EU).
      if (host === 'homegearworld.com') products.push({ id: 600, product_name: `${words} vidaXL`, brand: 'vidaXL', retailer: 'vidaXL GR', price: 50, currency: 'EUR', delivers_to: ['EU'] });
    }
    return new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}

async function search(host, q, { cc = 'GR', extra = '', ai = makeAi(), sites = fakeSites() } = {}) {
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request(`https://${host}/api/search?q=${encodeURIComponent(q)}${extra}`, { headers: { 'User-Agent': BROWSER } });
    Object.defineProperty(req, 'cf', { value: { country: cc } });
    const response = await hub.fetch(req, makeEnv(ai), { waitUntil: () => {} });
    return { status: response.status, data: await response.json(), asked: sites.asked, ai };
  } finally {
    globalThis.fetch = saved;
  }
}
const usual = asked => asked.filter(u => u.pathname === '/api/products' && u.searchParams.has('search') && !u.searchParams.has('category'));
const here = r => r.delivers_to.includes('GR') || r.delivers_to.includes('EU') || r.delivers_to.includes('WORLD');

test('L318: who gets the Greek-first search, and what delivers to a country', () => {
  assert.equal(greekFirstSearch('βαλίτσα καμπίνας', 'GR'), true);
  assert.equal(greekFirstSearch('Βαλίτσα', 'cy'), true);
  assert.equal(greekFirstSearch('iphone θήκη', 'GR'), true);
  assert.equal(greekFirstSearch('cabin suitcase', 'GR'), false, 'English words: as before');
  assert.equal(greekFirstSearch('βαλίτσα καμπίνας', 'GB'), false, 'a Greek search from the UK: as before');
  assert.equal(greekFirstSearch('чемодан', 'GR'), false, 'other scripts: as before');
  assert.equal(deliversTo(['GR'], 'GR'), true);
  assert.equal(deliversTo(['EU'], 'CY'), true);
  assert.equal(deliversTo(['WORLD'], 'GR'), true);
  assert.equal(deliversTo(['GB'], 'GR'), false);
  assert.equal(deliversTo([], 'GR'), false);
  const row = (id, codes) => ({ id, delivers_to: codes });
  const order = orderGreekFirst([row('g1', ['GR']), row('g2', ['GB']), row('g3', ['GR'])], [row('e1', ['GB']), row('e2', ['EU'])], 'GR').map(r => r.id);
  assert.deepEqual(order, ['g1', 'g3', 'e2', 'g2', 'e1']);
});

test('L318 (acceptance): on gearworld.gr the 10 searches of chat 1 show the Greek retailers first, the translation after them', async () => {
  for (const [q, [english, , retailers]] of Object.entries(CASES)) {
    const { status, data, asked } = await search('gearworld.gr', q);
    assert.equal(status, 200, q);
    const terms = usual(asked).map(u => u.searchParams.get('search'));
    assert.deepEqual([...new Set(terms)], [q, english], `${q}: the words as typed first, then the translation`);
    assert.equal(terms.length, SITES.length * 2, `${q}: each site asked twice`);
    assert.ok(usual(asked).every(u => u.searchParams.get('deliver_to') === 'GR' && u.searchParams.get('translate') === '0'), q);
    // The shops whose photos never load go last whatever they are (L303: PieDini GR), so they are left out here.
    const rows = data.results.slice(data.category_intent ? data.category_intent.count : 0).filter(r => !photosBlocked(r.retailer));
    const firstUk = rows.findIndex(r => !here(r));
    const lastGr = rows.map(here).lastIndexOf(true);
    assert.ok(firstUk === -1 || lastGr < firstUk, `${q}: every retailer that delivers to Greece before the UK-only ones: ${rows.map(r => r.retailer).join(', ')}`);
    assert.ok(retailers.includes(rows[0].retailer), `${q}: first ${rows[0].retailer}`);
    const typed = rows.filter(r => r.product_name.startsWith(q));
    const translated = rows.filter(r => r.product_name.startsWith(english) && here(r));
    if (typed.length && translated.length) assert.ok(rows.indexOf(typed[typed.length - 1]) < rows.indexOf(translated[0]), `${q}: the Greek words before the translation`);
    assert.ok(rows.some(r => !here(r)), `${q}: the translation still fills in after them`);
    assert.equal(new Set(data.results.map(r => `${r.site}:${r.id}`)).size, data.results.length, `${q}: each product once`);
    assert.ok(Object.values(data.sites).every(n => n <= 8 + 3), `${q}: at most 8 per site (+ the L317 category)`);
    // A Greek product opens its site with the Greek words; a product of the translation with the English ones.
    const g = data.results.find(r => r.product_name.startsWith(q));
    assert.match(g.product_url, new RegExp(`\\?search=${encodeURIComponent(q).replace(/[%]/g, '%')}&`), q);
    const e = data.results.find(r => r.product_name.startsWith(english));
    assert.match(e.product_url, new RegExp(`\\?search=${encodeURIComponent(english)}&`), q);
  }
  // «βαλίτσα καμπίνας»: the 8 Greek bags first, Case Luggage (UK only) only after them.
  const bag = await search('gearworld.gr', 'βαλίτσα καμπίνας');
  assert.deepEqual(bag.data.results.slice(0, 8).map(r => r.retailer).sort(), ['Modivo GR', 'Modivo GR', 'Modivo GR', 'Modivo GR', 'Notos GR', 'Notos GR', 'Notos GR', 'Notos GR']);
  const caseLuggage = bag.data.results.findIndex(r => r.retailer === 'Case Luggage');
  assert.ok(caseLuggage >= 8, 'Case Luggage after the Greek retailers');
  // «χαλιά»: vidaXL of the translation delivers to the EU, so it comes before the UK-only retailers.
  const rugs = await search('gearworld.gr', 'χαλιά');
  const vida = rugs.data.results.findIndex(r => r.retailer === 'vidaXL GR');
  assert.ok(vida > 0 && rugs.data.results.slice(0, vida).every(here) && rugs.data.results.slice(vida + 1).every(r => !here(r)), rugs.data.results.map(r => r.retailer).join(', '));
  // «αξεσουάρ αυτοκινήτου»: the L317 category stays first.
  const car = await search('gearworld.gr', 'αξεσουάρ αυτοκινήτου');
  assert.equal(car.data.category_intent.id, 'car-accessories');
  assert.ok(car.data.results.slice(0, car.data.category_intent.count).every(r => r.intent === 'car-accessories'));
});

test('L318: a visitor of Cyprus and of Greece on gearworldhub.com get the same; the UK and English do not change', async () => {
  for (const cc of ['GR', 'CY']) {
    const { data, asked } = await search('gearworldhub.com', 'γυναικεία τσάντα', { cc });
    assert.deepEqual([...new Set(usual(asked).map(u => u.searchParams.get('search')))], ['γυναικεία τσάντα', 'womens handbag'], cc);
    assert.equal(data.results[0].retailer.endsWith(' GR'), true, cc);
  }
  // From the UK: one pass with the translation, as before L318 (the Greek words are not asked).
  const uk = await search('gearworldhub.com', 'γυναικεία τσάντα', { cc: 'GB' });
  assert.deepEqual([...new Set(usual(uk.asked).map(u => u.searchParams.get('search')))], ['womens handbag']);
  assert.equal(usual(uk.asked).length, SITES.length);
  // English words from Greece: one pass, as before.
  const en = await search('gearworld.gr', 'womens handbag');
  assert.deepEqual([...new Set(usual(en.asked).map(u => u.searchParams.get('search')))], ['womens handbag']);
  assert.equal(usual(en.asked).length, SITES.length);
  assert.equal(en.ai.calls.length, 0, 'English words: no model call');
});

test('L318: without the model (limit of the day, no AI) the Greek words are asked once; a site down in one pass is not a failure', async () => {
  const noAi = await search('gearworld.gr', 'γυναικεία τσάντα', { ai: null });
  assert.equal(usual(noAi.asked).length, SITES.length, 'one pass with the words as typed');
  assert.ok(noAi.data.results.length > 0 && noAi.data.results.every(r => r.retailer.endsWith(' GR')));
  // Pets Gear World does not answer at all: a failure, as before; the others answer.
  const down = await search('gearworld.gr', 'κρεβάτι σκύλου', { sites: fakeSites({ down: ['petsgearworld.com'] }) });
  assert.equal(down.status, 200);
  assert.deepEqual(down.data.failed_sites, ['zgw']);
  assert.equal(down.data.partial, true);
  // A bot: no model, the words as typed (GWH-AI-GUARD), still Greek first.
  const saved = globalThis.fetch;
  const sites = fakeSites();
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request(`https://gearworld.gr/api/search?q=${encodeURIComponent('χαλιά')}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)' } });
    const res = await hub.fetch(req, makeEnv(makeAi()), { waitUntil: () => {} });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual([...new Set(usual(sites.asked).map(u => u.searchParams.get('search')))], ['χαλιά']);
    assert.ok(data.results.every(r => r.retailer.endsWith(' GR')));
  } finally {
    globalThis.fetch = saved;
  }
});
