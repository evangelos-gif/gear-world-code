// L388 (GR · Έλεγχος σαν πελάτης, 29 Dec 2026 07:12 UTC): on gearworld.gr «βασιλόπιτα», «ρεβεγιόν», «φόρεμα Πρωτοχρονιάς»,
// «δώρο Πρωτοχρονιάς» and «δώρο για Βασίλη» gave «Δεν βρέθηκαν προϊόντα», while the pin of 29 Dec and the video of 30 Dec
// speak of the vasilopita. Now the first three ask Home or Women's Gear World for words that find products, and a present
// for a name of a gift page (or for New Year) shows that page's products first, read live as the page reads them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import hub, { HUB_CATEGORY_INTENTS, matchCategoryIntent, giftSearchIntents } from '../../sites/gwh/worker.js';
import { GR_GIFT_PAGES_LIST } from '../../sites/gwh/gr-lists.js';

const SITES = [
  ['MGW', "Men's Gear World", 'mensgearworld.com'], ['WGW', "Women's Gear World", 'womensgearworld.com'],
  ['KGW', "Kids' Gear World", 'kidsgearworld.com'], ['HGW', 'Home Gear World', 'homegearworld.com'],
  ['TGW', 'Technology Gear World', 'technologygearworld.com'], ['AGW', 'Car Gear World', 'cargearworld.com'],
  ['GGW', 'Garden Gear World', 'gardengearworld.com'], ['SGW', 'Sporty Gear World', 'sportygearworld.com']
];
const KEY = { 'mensgearworld.com': 'mgw', 'womensgearworld.com': 'wgw', 'kidsgearworld.com': 'kgw', 'homegearworld.com': 'hgw',
  'technologygearworld.com': 'tgw', 'cargearworld.com': 'agw' };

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

const today = new Date().toISOString().slice(0, 10);
const product = (host, id, name) => ({ id, product_name: name, brand: 'B', retailer: 'Shop GR', price: 20 + (id % 7), currency: 'EUR',
  stock_status: 'in_stock', delivers_to: ['GR', 'CY'], image_url: `https://${host}/i/${id}.jpg`, checked_at: today,
  product_url: `https://${host}/product/p-${id}/` });
// Every site: ?ids= gives those products; Home Gear World finds baking tins, dinner sets, wine glasses and table cloths
// by their Greek words; Women's Gear World finds dresses; any other search finds nothing.
function fakeSites() {
  const asked = [];
  const fetch = async url => {
    const u = new URL(url);
    asked.push(u);
    const host = u.hostname;
    const p = u.searchParams;
    let products = [];
    if (p.get('ids')) products = p.get('ids').split(',').map(Number).map(id => product(host, id, `Δώρο ${id}`));
    else if (host === 'homegearworld.com' && ['στρογγυλό ταψί', 'ταψί', 'σερβίτσιο', 'ποτήρια κρασιού', 'τραπεζομάντηλο'].includes(p.get('search')))
      products = [1, 2, 3, 4].map(i => product(host, p.get('search').length * 100 + i, `${p.get('search')} ${i}`));
    else if (host === 'womensgearworld.com' && p.get('search') === 'φόρεμα') products = [1, 2, 3, 4, 5].map(i => product(host, 900 + i, `Φόρεμα ${i}`));
    return new Response(JSON.stringify({ products }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}
async function search(q, cc = 'GR', host = 'gearworld.gr') {
  const sites = fakeSites();
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request(`https://${host}/api/search?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' } });
    Object.defineProperty(req, 'cf', { value: { country: cc } });
    const response = await hub.fetch(req, makeEnv(), { waitUntil: () => {} });
    return { status: response.status, data: await response.json(), asked: sites.asked };
  } finally {
    globalThis.fetch = saved;
  }
}

test('L388: the words of GR\'s check find their entry; others, English and «δώρο χρηστικό» do not', () => {
  const cases = {
    'βασιλόπιτα': 'gr-vasilopita', 'ταψί βασιλόπιτας': 'gr-vasilopita', 'ΒΑΣΙΛΟΠΙΤΑ': 'gr-vasilopita', 'φόρμα για βασιλόπιτα': 'gr-vasilopita',
    'ρεβεγιόν': 'gr-reveillon', 'τραπέζι Πρωτοχρονιάς': 'gr-reveillon',
    'φόρεμα Πρωτοχρονιάς': 'gr-newyear-dress', 'φόρεμα για το ρεβεγιόν': 'gr-newyear-dress', 'ρούχα για ρεβεγιόν': 'gr-newyear-dress',
    'δώρο Πρωτοχρονιάς': 'gr-gift-vasilis', 'δώρο για Βασίλη': 'gr-gift-vasilis', 'δώρο για τον Βασίλη': 'gr-gift-vasilis', 'γιορτή Βασίλη': 'gr-gift-vasilis',
    'δώρο για Φώτη': 'gr-gift-fotis', 'δώρο για Γιάννη': 'gr-gift-giannis', 'δώρο για Χρήστο': 'gr-gift-christos', 'δώρο Χρήστου': 'gr-gift-christos',
    'δώρο για Στέφανο': 'gr-gift-stefanos'
  };
  for (const [q, id] of Object.entries(cases)) assert.equal((matchCategoryIntent(q) || {}).id, id, q);
  for (const q of ['δώρο χρηστικό', 'δώρο Χριστουγέννων', 'στρογγυλό ταψί', 'φόρεμα', 'vasilopita', 'new year dress', 'χειμερινά ελαστικά μαύρα'])
    assert.notEqual((matchCategoryIntent(q) || {}).id || '', q === 'χειμερινά ελαστικά μαύρα' ? 'car-tyres' : 'x', q);
  for (const q of ['δώρο χρηστικό', 'δώρο Χριστουγέννων', 'στρογγυλό ταψί', 'φόρεμα', 'vasilopita', 'new year dress']) assert.equal(matchCategoryIntent(q), null, q);
  // The dress comes before the New Year table (first wins), and the car entries stay first.
  const ids = HUB_CATEGORY_INTENTS.map(e => e.id);
  assert.ok(ids.indexOf('gr-newyear-dress') < ids.indexOf('gr-reveillon'));
  assert.equal(ids[0], 'car-winter-tyres');
  // One gift entry for every published gift page; the New Year words only for Vasilis.
  const gifts = giftSearchIntents();
  assert.deepEqual(gifts.map(g => g.gift).sort(), GR_GIFT_PAGES_LIST.map(p => p.slug).sort());
  assert.ok(gifts.every(g => g.items.length >= 8));
  assert.equal(gifts.filter(g => g.phrases.some(p => p.includes('πρωτοχρονι'))).map(g => g.gift).join(), 'vasilis');
});

test('L388 (acceptance): «βασιλόπιτα», «ρεβεγιόν» and «φόρεμα Πρωτοχρονιάς» show products on gearworld.gr, in Greece and Cyprus', async () => {
  for (const [q, site, word] of [['βασιλόπιτα', 'hgw', 'στρογγυλό ταψί'], ['ταψί βασιλόπιτας', 'hgw', 'στρογγυλό ταψί'], ['ρεβεγιόν', 'hgw', 'σερβίτσιο'], ['φόρεμα Πρωτοχρονιάς', 'wgw', 'φόρεμα']]) {
    for (const cc of ['GR', 'CY']) {
      const { status, data, asked } = await search(q, cc);
      assert.equal(status, 200, q);
      assert.ok(data.results.length >= 4, `${q} ${cc}: ${data.results.length}`);
      assert.equal(data.results[0].site, site, q);
      assert.ok(data.category_intent && data.category_intent.count >= 4, `${q} ${cc}: ${JSON.stringify(data.category_intent)} ${data.results.slice(0, 3).map(r => r.site + ':' + r.id).join(' ')}`);
      assert.ok(asked.some(u => u.hostname === `${site === 'hgw' ? 'home' : 'womens'}gearworld.com` && u.searchParams.get('search') === word &&
        ['GR', cc].includes(u.searchParams.get('deliver_to'))), `${q} ${cc}: ${word} asked`);
    }
  }
});

test('L388 (acceptance): «δώρο για Βασίλη» and «δώρο Πρωτοχρονιάς» show the products of gearworld.gr/dora/vasilis/ first', async () => {
  const page = GR_GIFT_PAGES_LIST.find(p => p.slug === 'vasilis');
  for (const q of ['δώρο για Βασίλη', 'δώρο Πρωτοχρονιάς']) {
    const { status, data } = await search(q);
    assert.equal(status, 200, q);
    const first = data.results.slice(0, data.category_intent.count);
    assert.equal(data.category_intent.gift, 'vasilis', q);
    assert.equal(data.category_intent.site, null, q);
    assert.equal(first.length, 8, q);
    assert.deepEqual(first.map(r => `${r.site}:${r.id}`), page.items.slice(0, 8).map(it => `${it.site}:${it.id}`), q);
    assert.ok(first.every(r => r.intent === 'gr-gift-vasilis' && r.currency === 'EUR' && r.site_url && /highlight=/.test(decodeURIComponent(r.product_url))), q);
    assert.equal(new Set(data.results.map(r => `${r.site}:${r.id}`)).size, data.results.length, `${q}: each product once`);
  }
});

test('L397: in Cyprus a gift search shows only the products that are delivered there, in the order of the page', async () => {
  const page = GR_GIFT_PAGES_LIST.find(p => p.slug === 'vasilis');
  const onlyGreece = new Set(page.items.slice(0, 3).map(it => it.id));
  const saved = globalThis.fetch;
  const sites = fakeSites();
  globalThis.fetch = async url => {
    const data = await (await sites.fetch(url)).json();
    for (const p of data.products) if (onlyGreece.has(p.id)) p.delivers_to = ['GR'];
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const ask = async cc => {
      const req = new Request('https://gearworld.gr/api/search?q=' + encodeURIComponent('δώρο για Βασίλη') + '&country=' + cc, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131.0' } });
      return (await (await hub.fetch(req, makeEnv(), { waitUntil: () => {} })).json()).results.filter(r => r.intent);
    };
    const cy = await ask('CY'), gr = await ask('GR');
    assert.ok(cy.length > 0 && cy.every(r => r.delivers_to.includes('CY') && !onlyGreece.has(r.id)));
    assert.deepEqual(cy.map(r => r.id), page.items.map(it => it.id).filter(id => !onlyGreece.has(id)).slice(0, 8));
    assert.equal(gr.length, 8);
  } finally {
    globalThis.fetch = saved;
  }
});

test('L388: English on gearworldhub.com and exact=1 do not change', async () => {
  const en = await search('new year dress', 'GB', 'gearworldhub.com');
  assert.equal(en.data.category_intent, undefined);
  const sites = fakeSites();
  const saved = globalThis.fetch;
  globalThis.fetch = sites.fetch;
  try {
    const req = new Request('https://gearworld.gr/api/search?q=' + encodeURIComponent('βασιλόπιτα') + '&exact=1', { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131.0' } });
    Object.defineProperty(req, 'cf', { value: { country: 'GR' } });
    const data = await (await hub.fetch(req, makeEnv(), { waitUntil: () => {} })).json();
    assert.equal(data.category_intent, undefined);
  } finally {
    globalThis.fetch = saved;
  }
});
