// Gear World Hub: "Will it arrive before Christmas?" (idea of the week, 30/11/2026; owner's answer "A": the page also
// goes into the Hub sitemap; lessons L254). Only dates the carriers and retailers published, each with the day we
// checked it; Gear World links only; the visitor's own country first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadData, validate, page, build, PAGE, PATH, storeLink, longDay } from '../../tools/gwh-christmas.mjs';
import { BAD_WORDS, SITES } from '../../tools/gwh-stores.mjs';
import { sitemapBody } from '../../tools/gwh-sitemap.mjs';
import { christmasHtml, withMegaCountry, MEGA_COUNTRY_PAGES } from '../../sites/gwh/worker.js';

const read = rel => readFileSync(new URL(`../../sites/gwh/${rel}`, import.meta.url), 'utf8');
const data = loadData();

test('L254: the data is valid, and the page in the Hub is exactly the one the tool builds', () => {
  assert.deepEqual(validate(data), []);
  assert.equal(read(`public/${PAGE}`), build(data)[PAGE], 'node tools/gwh-christmas.mjs build was run');
  const allow = read('public-allowlist.txt').split(/\r?\n/);
  for (const f of ['christmas-delivery/index.html', 'christmas-delivery/christmas.js', 'christmas-delivery/christmas.css']) assert.ok(allow.includes(f), f);
});

test('L254: Royal Mail\'s dates are the ones on royalmail.com on 30/11/2026, each with the day it was checked', () => {
  const rm = data.carriers.find(k => k.id === 'royal-mail');
  const at = to => rm.dates.filter(d => d.to === to).map(d => d.date);
  assert.deepEqual(at('GB'), ['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-23']);
  assert.deepEqual([...at('US'), ...at('CA'), ...at('AU'), ...at('DE'), ...at('GR')], ['2026-12-12', '2026-12-12', '2026-12-11', '2026-12-15', '2026-12-09']);
  for (const c of ['IE', 'NL', 'BE', 'FR', 'ES']) assert.deepEqual(at(c), ['2026-12-15'], c);
  for (const c of ['AT', 'IT', 'CY', 'PL']) assert.deepEqual(at(c), [], `${c}: no Royal Mail date was published for it`);
  assert.equal(rm.checked, '2026-11-30');
  const html = page(data);
  assert.ok(html.includes('<h4>Fri 18 Dec 2026</h4><p class="gd-why">2nd Class and 2nd Class Signed For</p>'));
  assert.ok(html.includes('<h4>Wed 23 Dec 2026</h4><p class="gd-why">Special Delivery Guaranteed</p>'));
  assert.ok(html.includes('Published by <span translate="no">Royal Mail</span> on royalmail.com, checked 30 Nov 2026.'));
  assert.ok(html.includes('last recommended posting dates within the United Kingdom'));
  assert.ok(html.includes('last recommended posting dates from the UK to Greece'));
  assert.equal(longDay('2026-12-24'), 'Thu 24 Dec 2026');
});

test('L254: one section per country, a country list that opens the UK, every date with data-end (hidden once passed)', () => {
  const html = page(data);
  assert.ok(html.includes(`<link rel="canonical" href="https://gearworldhub.com${PATH}">`));
  assert.ok(html.includes('<h1>Will it arrive before Christmas?</h1>'));
  assert.ok(html.includes('<select id="xd-country" data-default="GB">'));
  assert.ok(html.includes('<option value="GB" selected>United Kingdom</option>'));
  for (const c of data.countries) assert.ok(html.includes(`<section class="gd-group xd-country" id="xd-${c.code.toLowerCase()}" data-country="${c.code}"`), c.code);
  for (const li of html.match(/<li class="[^"]*"[^>]*>/g)) assert.match(li, /^<li class="gd-item rt-item rt-offer" data-end="2026-12-\d\d">$/);
  assert.ok(html.includes('/christmas-delivery/christmas.js?v=') && html.includes('/stores/stores.js?v=') && html.includes('/christmas-delivery/christmas.css?v='));
  // Before stores.js: the country picker first, then the script that hides what passed.
  assert.ok(html.indexOf('/christmas-delivery/christmas.js') < html.indexOf('/stores/stores.js'));
  // A country without any retailer date says so, never a date of ours.
  assert.ok(html.includes('No retailer on the Gear World sites has published its Christmas 2026 date for Greece yet.'));
  assert.ok(html.includes('No carrier date for Poland on this page yet.'));
  assert.ok(!/onsubmit|onclick|onchange/.test(html), 'no inline handlers (CSP)');
});

test('L254: no saving, percentage, shop, partner or "official" words, no countdown, and only Gear World links', () => {
  const html = page(data);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  assert.ok(!BAD_WORDS.test(text), (text.match(BAD_WORDS) || [])[0]);
  assert.ok(!/\b(sale|save|savings?|deals?|was|official|hurry|days? (left|to go))\b/i.test(text), (text.match(/\b(sale|save|savings?|deals?|was|official|hurry|days? (left|to go))\b/i) || [])[0]);
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    assert.ok(/^(\/|#xd-[a-z]{2}$)/.test(href) || /^https:\/\/([a-z]+gearworld\.com|gearworldhub\.com)\//.test(href) || href === 'mailto:contact@gearworldhub.com', href);
    assert.ok(!/\/(out|go)\//.test(href), href);
  }
  const css = read('public/christmas-delivery/christmas.css');
  assert.ok(!/animation|@keyframes|blink/i.test(css), 'nothing moves or blinks');
});

test('L254: a retailer date shows only where it was published, with its source and a link to its products on that Gear World site', () => {
  const withStore = {
    ...data,
    stores: [{ name: 'Tooled Up', slug: 'tooled-up', sites: ['cgw', 'ggw'], source: "the retailer's delivery page", checked: '2026-12-01',
      dates: [{ to: 'GB', service: 'Standard delivery', last_order: '2026-12-17' }] }]
  };
  assert.deepEqual(validate(withStore), []);
  const html = page(withStore);
  const gb = html.split('<section ').find(s => s.includes('data-country="GB"'));
  const gr = html.split('<section ').find(s => s.includes('data-country="GR"'));
  assert.ok(gb.includes('<h4><span translate="no">Tooled Up</span> · order by Thu 17 Dec 2026</h4>'));
  assert.ok(gb.includes("Standard delivery · published on the retailer's delivery page, checked 1 Dec 2026"));
  assert.ok(gb.includes(`href="${storeLink(withStore.stores[0], 'cgw', 'GB').replace(/&/g, '&amp;')}"`));
  assert.ok(gb.includes(`<h4 class="xd-world-name">${SITES.cgw.name}</h4>`) && gb.includes(`<h4 class="xd-world-name">${SITES.ggw.name}</h4>`));
  assert.ok(!gr.includes('Tooled Up'), 'not in a country it published no date for');
  assert.equal(storeLink(withStore.stores[0], 'cgw', 'GR'), 'https://constructiongearworld.com/search?q=Tooled+Up&retailer=Tooled+Up&for=gr');
  // Refused: a date after Christmas Eve, a source of ours, a site that is not Gear World, a promise word.
  const bad = patch => validate({ ...withStore, stores: [{ ...withStore.stores[0], ...patch }] });
  assert.ok(bad({ dates: [{ to: 'GB', service: 'Standard delivery', last_order: '2026-12-26' }] }).length);
  assert.ok(bad({ source: 'our estimate' }).length);
  assert.ok(bad({ sites: ['xyz'] }).length);
  assert.ok(bad({ dates: [{ to: 'GB', service: 'Official delivery', last_order: '2026-12-17' }] }).some(p => p.includes('L103/L107')));
  assert.ok(bad({ dates: [{ to: 'JP', service: 'Standard delivery', last_order: '2026-12-17' }] }).length, 'a country of the list only');
});

test('L254: the Hub Worker opens the visitor\'s own country; the UK, a crawler and a country not on the page get the file itself', async () => {
  const file = page(data);
  assert.equal(christmasHtml(file, 'GB'), file);
  assert.equal(christmasHtml(file, 'JP'), file);
  assert.equal(christmasHtml(file, 'XX'), file);
  const gr = christmasHtml(file, 'GR');
  assert.ok(gr.includes('<select id="xd-country" data-default="GR">'));
  assert.ok(gr.includes('<option value="GR" selected>Greece</option>') && gr.includes('<option value="GB">United Kingdom</option>'));
  assert.equal(gr.replace('data-default="GR"', 'data-default="GB"').replace('<option value="GR" selected>', '<option value="GR">').replace('<option value="GB">', '<option value="GB" selected>'), file, 'nothing else changes');
  assert.equal(MEGA_COUNTRY_PAGES['/christmas-delivery/'], christmasHtml);
  const asset = new Response(file, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"x"' } });
  const req = (country, ua = 'Mozilla/5.0') => {
    const r = new Request('https://gearworldhub.com/christmas-delivery/', { headers: { 'User-Agent': ua } });
    Object.defineProperty(r, 'cf', { value: { country } });
    return r;
  };
  const de = await withMegaCountry(req('DE'), asset.clone());
  assert.ok((await de.text()).includes('<option value="DE" selected>Germany</option>'));
  assert.equal(de.headers.get('Cache-Control'), 'private, max-age=60');
  const bot = await withMegaCountry(req('DE', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), asset.clone());
  assert.equal(await bot.text(), file, 'Google reads the UK page');
});

test('L254: the home page links to the page in 12 languages (Polish since L255), and the sitemap has it', async () => {
  const home = read('public/index.html');
  assert.ok(home.includes('<a href="/christmas-delivery/" data-gwh2="xdLink">last order dates by country</a>'));
  assert.ok(/<script src="\/hub-v2\.js\?v=(20261130-xd1|20261201-pl1|20261204-l275|20261205-q1|20261207-look1|20261206-light1|20261209-pc1|20261211-ph1|20261213-eur1|20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)" defer><\/script>/.test(home));
  const js = read('public/hub-v2.js');
  for (const key of ['xdLead', 'xdLink']) {
    const m = js.match(new RegExp(`\\n\\s+${key}: (\\[[^\\n]+\\]),`));
    assert.ok(m, key);
    const list = JSON.parse(m[1]);
    assert.equal(list.length, 12, key);
    assert.ok(list.every(t => t && !/%|\bsale\b|\bdeals?\b|προσφορ|έκπτωσ|κατάστημ/i.test(t)), key);
  }
  assert.ok((await sitemapBody('new')).includes('<loc>https://gearworldhub.com/christmas-delivery/</loc>'));
  assert.ok(!(await sitemapBody('before')).includes('christmas-delivery'));
});
