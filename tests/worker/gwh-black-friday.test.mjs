// Gear World Hub: the Black Friday 2026 page (owner, «ΕΓΚΡΙΝΩ ΙΔΕΑ 11 Β» and «ΕΓΚΡΙΝΩ SITEMAP BLACK FRIDAY», 18/11/2026,
// lessons L188). An honest page: the retailers' own dates and codes, Gear World links only, no saving or percentage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadData, validate, page, build, current, PAGE } from '../../tools/gwh-black-friday.mjs';
import { BAD_WORDS } from '../../tools/gwh-stores.mjs';
import { sitemapBody } from '../../tools/gwh-sitemap.mjs';

const read = rel => readFileSync(new URL(`../../sites/gwh/${rel}`, import.meta.url), 'utf8');
const data = loadData();

// The day the page in the Hub was last built (node tools/gwh-black-friday.mjs build, UK day): 1 Dec 2026, the L254 release.
const BUILT = '2026-12-07'; // L282: built again for the Hub release of 7/12/2026, without the Tooled Up and My Tool Shed codes that ended on 6/12
test('L188: the data is valid on its day, and the page in the Hub is exactly the one the tool builds', () => {
  assert.deepEqual(validate(data), []);
  assert.equal(read(`public/${PAGE}`), build(data, BUILT)[PAGE], 'node tools/gwh-black-friday.mjs build was run');
  assert.ok(read('public-allowlist.txt').split(/\r?\n/).includes('black-friday/index.html'));
});

test('L188: the page says the dates, the retailers that started with their own dates, and the codes with end dates', () => {
  const html = page(data);
  assert.ok(html.includes('<link rel="canonical" href="https://gearworldhub.com/black-friday/">'));
  assert.ok(html.includes('<h1>Black Friday 2026 on Gear World</h1>'));
  assert.ok(html.includes('Black Friday is on Friday 27 Nov 2026 and Cyber Monday on Monday 30 Nov 2026.'));
  // data-delivers (L211): where each retailer delivers, and each code where its retailer does.
  for (const r of data.started) assert.ok(html.includes(`<li class="gd-item rt-item rt-offer" data-end="${r.hide}" data-delivers="${r.deliversTo.join(' ')}">`) && html.includes(`Black Friday from ${r.from.slice(8).replace(/^0/, '')} `), r.name);
  for (const c of data.codes) assert.ok(html.includes(`<li class="gd-item rt-item rt-offer" data-end="${c.end}" data-delivers="${data.started.find(r => r.slug === c.slug).deliversTo.join(' ')}">`), c.code || c.title);
  for (const code of ['CLAIMFIFTY', 'CLAIMSEVFY', 'EIN15PCDD']) assert.ok(html.includes(`<strong class="rt-code" translate="no">${code}</strong>`), code);
  assert.ok(!html.includes('EARLYBF10</strong>'), 'Angel Barocco\'s code ended on 21 Nov 2026 and is out of the data (L211)');
  assert.ok(html.includes('/stores/stores.js?v='), 'the script that hides what ended');
});

test('L188: no saving, percentage, shop or partner words, and only Gear World links (never /out/, /go/ or a retailer)', () => {
  const html = page(data);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  assert.ok(!BAD_WORDS.test(text), (text.match(BAD_WORDS) || [])[0]);
  assert.ok(!/\b(sale|save|savings?|deals?|was)\b/i.test(text), (text.match(/\b(sale|save|savings?|deals?|was)\b/i) || [])[0]);
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    assert.ok(/^\/([^/]|$)/.test(href) || /^https:\/\/([a-z]+gearworld\.com|gearworldhub\.com)\//.test(href) || href === 'mailto:contact@gearworldhub.com', href);
    assert.ok(!/\/(out|go)\//.test(href), href);
  }
});

test('L188: validate refuses an ended code, a percentage and a retailer that is not in the list', () => {
  const ended = { ...data, codes: [{ ...data.codes[0], end: '2026-11-17' }] };
  assert.ok(validate(ended).some(p => p.includes('ended on 2026-11-17')));
  const pct = { ...data, codes: [{ ...data.codes[0], title: '15% off' }] };
  assert.ok(validate(pct).some(p => p.includes('L103/L107')));
  const other = { ...data, codes: [{ ...data.codes[0], slug: 'nobody' }] };
  assert.ok(validate(other).length > 0);
});

test('L188, L254: after Cyber Monday the home page links to /christmas-delivery/ in its place; the page and the sitemap keep /black-friday/', async () => {
  const home = read('public/index.html');
  assert.ok(!home.includes('data-gwh2="bfLink"'), 'the Black Friday line left the home page after Cyber Monday (L254)');
  assert.ok(home.includes('<span data-gwh2="xdLead">Christmas delivery:</span>'));
  assert.ok(home.includes('<a href="/christmas-delivery/" data-gwh2="xdLink">last order dates by country</a>'));
  assert.ok(/\/hub-v2\.js\?v=(20261118-bf1|20261123-mega1|20261123-app1|20261124-hub1|20261130-xd1|20261201-pl1|20261204-l275|20261205-q1|20261207-look1|20261206-light1|20261209-pc1|20261211-ph1|20261213-eur1|20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)/.test(home)); // L192: a later version (the Mega Stores bar)
  const js = read('public/hub-v2.js');
  for (const key of ['bfLead', 'bfLink', 'xdLead', 'xdLink']) {
    const m = js.match(new RegExp(`\\n\\s+${key}: (\\[[^\\n]+\\]),`));
    assert.ok(m, key);
    const list = JSON.parse(m[1]);
    assert.equal(list.length, 12, key);
    assert.ok(list.every(t => t && !/%|\bsale\b|\bdeals?\b/i.test(t)), key);
  }
  assert.ok((await sitemapBody('new')).includes('<loc>https://gearworldhub.com/black-friday/</loc>'));
});

test('L188: every item with an end date inside a counted section is counted (no "Nothing running" while items show)', () => {
  const html = page(data);
  for (const sec of html.split('<section ').slice(1).filter(x => x.startsWith('class="gd-group rt-offers"'))) {
    const items = [...sec.matchAll(/<li class="([^"]+)" data-end=/g)].map(m => m[1]);
    assert.ok(items.length > 0 && items.every(c => c.split(' ').includes('rt-offer')), items.join(' | '));
  }
});

test('L188, L254: after Cyber Monday the page keeps only what still runs (no refusal for what ended on 30 Nov); the data keeps everything for megastoresgearworld.com', () => {
  assert.ok(validate(data, '2026-11-22').length === 0, 'fine on 22 Nov 2026, the day of the L211 release');
  assert.deepEqual(validate(data, '2026-12-01'), [], 'fine on 1 Dec 2026, the day of the L254 release');
  const dec1 = current(data, '2026-12-01');
  assert.deepEqual(dec1.started.map(r => r.slug), ['tooled-up', 'my-tool-shed', 'angel-barocco']);
  assert.ok(!dec1.codes.some(c => c.slug === 'joybuy') && dec1.codes.length === 6);
  assert.ok(data.started.some(r => r.slug === 'joybuy') && data.codes.some(c => c.slug === 'joybuy'), 'the file itself still has Joybuy');
  const html = build(data, '2026-12-01')[PAGE];
  for (const gone of ['SGS Engineering', 'Omlet', 'Joybuy']) assert.ok(!html.includes(gone), gone);
  assert.ok(html.includes('CLAIMFIFTY') && html.includes('EIN15PCDD'));
  // After 6 Dec the codes of Tooled Up and My Tool Shed leave with their retailers; on 31 Dec nothing is left.
  assert.ok(!build(data, '2026-12-07')[PAGE].includes('CLAIMFIFTY'));
  assert.deepEqual(current(data, '2026-12-31').started, []);
  assert.equal(current(data, '2026-11-30'), data, 'during the season nothing is left out');
});
