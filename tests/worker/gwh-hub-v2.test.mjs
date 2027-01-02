// Gear World Hub V2 ("Συνδυασμός", 27/10/2026): the new home page. Texts in 11 languages, campaigns by date (Black
// Friday only 27-30/11), the gift finder (only the right Gear Worlds, a price), deals from promos.js with end dates
// and site links (never /go/ or /out/), the ids the other scripts need, no red or green, nothing that moves by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { PROMOS } from '../../promos/promos.js';
import { buildDeals, dealsJson, siteDomains, hubScriptWithSeasons, siteCampaignNames, HUB_LANGUAGES } from '../../tools/gwh-deals.mjs';

const ROOT = new URL('../../sites/gwh/', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');
const LOCALES = ['en-GB', 'el-GR', 'de-DE', 'fr-FR', 'it-IT', 'es-ES', 'pt-PT', 'nl-NL', 'sq-AL', 'ro-RO', 'ru-RU', 'pl-PL'];

// seasons: other season switches than the real ones (lessons L107: the real ones keep Black Friday off). ALL_SEASONS
// tests the calendar itself; the real switches are tested in seasons.test.mjs and below.
function hub(locationLike, seasons = null) {
  const window = { addEventListener() {}, dispatchEvent() {} };
  const document = { readyState: 'loading', addEventListener() {} };
  const context = { window, document, URL, URLSearchParams, Intl, console };
  if (locationLike) context.location = locationLike;
  const code = read('public/hub-v2.js');
  vm.runInNewContext(seasons ? hubScriptWithSeasons(code, seasons) : code, context);
  return window.GearWorldHubV2;
}
const ALL_SEASONS = { halloween: true, 'black-friday': true, christmas: true, 'winter-sales': true, 'new-year-fitness': true, 'valentines-day': true, 'new-year': true };
const at = day => Date.parse(`${day}T12:00:00Z`);

test('hub v2: every text in the 12 languages of the Hub, translated, with the same {placeholders}', () => {
  const h = hub();
  assert.deepEqual([...h.locales], LOCALES);
  const translations = read('public/translations.js');
  for (const l of LOCALES) assert.ok(translations.includes(`"${l}"`), `translations.js has ${l}`);
  const keys = Object.keys(h.strings);
  assert.ok(keys.length >= 30, `about 30 new texts or more (${keys.length})`);
  for (const key of keys) {
    const list = h.strings[key];
    assert.equal(list.length, 12, key);
    const same = (h.sameAsEnglish[key] || []);
    list.forEach((text, i) => {
      assert.ok(typeof text === 'string' && text.trim().length > 0, `${key} ${LOCALES[i]}`);
      if (i > 0 && !same.includes(LOCALES[i])) assert.notEqual(text, list[0], `${key} is translated in ${LOCALES[i]}`);
    });
    const vars = (list[0].match(/\{[a-z]+\}/g) || []).sort().join();
    list.forEach((text, i) => assert.equal((text.match(/\{[a-z]+\}/g) || []).sort().join(), vars, `${key} keeps its {placeholders} in ${LOCALES[i]}`));
  }
  assert.equal(h.strings.lead[1], 'Γράψτε το, πείτε το ή φωτογραφίστε το. Ψάχνουμε σε όλες τις 13 ιστοσελίδες μας μαζί.');
  assert.equal(h.strings.photoBtn[1], 'Αναζήτηση με φωτογραφία');
  // Every text the page or the script asks for exists.
  const html = read('public/index.html');
  const asked = new Set([...html.matchAll(/data-gwh2(?:-aria)?="([A-Za-z]+)"/g)].map(m => m[1]));
  const code = read('public/hub-v2.js');
  for (const m of code.matchAll(/tx\("([A-Za-z]+)"/g)) asked.add(m[1]);
  for (const c of [...h.campaigns, h.fallbackCampaign]) for (const k of ['eyebrow', 'title', 'text', 'cta']) if (c[k]) asked.add(c[k]);
  for (const g of h.gifts) { asked.add(g.label); for (const idea of g.ideas) asked.add(idea[0]); }
  for (const p of h.popular) asked.add(p[0]);
  for (const k of asked) assert.ok(h.strings[k], `text "${k}" exists`);
});

test('hub v2: campaigns follow their UK dates; Black Friday only 27-30 November; nothing outside the dates', () => {
  const h = hub(null, ALL_SEASONS);
  const ids = day => h.activeCampaigns(at(day)).map(c => c.id).join(',');
  assert.equal(ids('2026-10-28'), 'halloween');
  assert.equal(ids('2026-10-31'), 'halloween');
  assert.equal(ids('2026-11-12'), 'christmas');
  assert.equal(ids('2026-11-13'), 'black-friday-soon,christmas');
  assert.equal(ids('2026-11-26'), 'black-friday-soon,christmas');
  assert.equal(ids('2026-11-27'), 'black-friday,christmas');
  assert.equal(ids('2026-11-30'), 'black-friday,christmas');
  assert.equal(ids('2026-12-01'), 'christmas');
  assert.equal(ids('2026-12-25'), 'all-worlds');
  assert.equal(ids('2026-12-26'), 'winter-sales');
  assert.equal(ids('2027-01-05'), 'winter-sales,new-year-fitness');
  assert.equal(ids('2027-02-14'), 'valentines-day');
  assert.equal(ids('2027-02-15'), 'all-worlds', 'without campaigns: the general slide');
  // Shopping seasons only: no slide about a new site (the owner, 27/10/2026).
  assert.ok(!h.campaigns.some(c => /new-?site|gear-world$|sporty-gear-world/.test(c.id)));
  for (const c of h.campaigns) for (const k of ['eyebrow', 'title', 'text']) if (c[k]) assert.ok(!/NEW GEAR WORLD|ΝΕΟ GEAR WORLD/i.test(h.strings[c[k]][0] + h.strings[c[k]][1]), `${c.id}: no "new Gear World" text`);
  // 30/11 at 23:30 in London is still Black Friday week; 1/12 00:30 London is not.
  assert.ok(h.activeCampaigns(Date.parse('2026-11-30T23:30:00Z')).some(c => c.id === 'black-friday'));
  assert.ok(!h.activeCampaigns(Date.parse('2026-12-01T00:30:00Z')).some(c => c.id === 'black-friday'));
  const bf = h.campaigns.find(c => c.id === 'black-friday');
  assert.deepEqual([bf.start, bf.end], ['2026-11-27', '2026-11-30']);
  for (const c of h.campaigns) {
    assert.match(c.start, /^\d{4}-\d{2}-\d{2}$/, c.id);
    assert.match(c.end, /^\d{4}-\d{2}-\d{2}$/, c.id);
    assert.ok(c.start <= c.end, c.id);
    assert.ok(/^(#[a-z]+|https:\/\/[a-z]+gearworld\.com\/)$/.test(c.href), `${c.id}: a part of the page or a Gear World site`);
    assert.ok(typeof h.art[c.art] === 'string' && h.art[c.art].startsWith('<svg class="gwh2-art"') && h.art[c.art].endsWith('</svg>'), `${c.id}: its own drawn picture (no photo of our sites)`);
    assert.ok(!/<img|\.jpg|\.png|href=/.test(h.art[c.art]), `${c.id}: the picture is drawn, not a photo or a link`);
  }
});

test('hub v2: ?gwh-date= changes the slides only on the test address, never on gearworldhub.com', () => {
  const preview = hub({ hostname: 'gear-world-hub-preview.example.workers.dev', search: '?gwh-date=2026-11-28' }, ALL_SEASONS);
  assert.ok(preview.activeCampaigns().some(c => c.id === 'black-friday'));
  const live = hub({ hostname: 'gearworldhub.com', search: '?gwh-date=2026-11-28' }, ALL_SEASONS);
  const today = live.ukToday();
  if (today < '2026-11-27' || today > '2026-11-30') assert.ok(!live.activeCampaigns().some(c => c.id === 'black-friday'));
  const bad = hub({ hostname: 'gear-world-hub-preview.example.workers.dev', search: '?gwh-date=<script>' });
  assert.deepEqual(bad.activeCampaigns().map(c => c.id), bad.activeCampaigns(Date.now()).map(c => c.id));
});

test('hub v2: the gift finder asks only Gear Worlds that exist, with a price, and the search accepts its parameters', () => {
  const h = hub();
  const codes = readdirSync(new URL('../../sites/', import.meta.url)).filter(n => existsSync(new URL(`../../sites/${n}/site.config.js`, import.meta.url)));
  assert.equal(h.gifts.length, 8);
  for (const g of h.gifts) {
    assert.equal(g.ideas.length, 3, g.id);
    for (const [label, q, worlds] of g.ideas) {
      assert.ok(q.length >= 2 && /^[a-z ]+$/.test(q), `${label}: English search words`);
      assert.ok(worlds.length >= 1 && worlds.length <= 3, label);
      for (const w of worlds) assert.ok(codes.includes(w), `${label}: ${w} is a Gear World`);
    }
  }
  assert.deepEqual([...h.budgets], [25, 50, 100, 0]);
  assert.equal(h.giftSearchUrl(['ideaPlanter', 'planter', ['ggw', 'hgw']], 50), '/api/search?q=planter&worlds=ggw%2Chgw&photos=1&max_price=50'); // photos=1: L303
  assert.equal(h.giftSearchUrl(['ideaDrill', 'drill', ['cgw']], 0), '/api/search?q=drill&worlds=cgw&photos=1', 'any price: no price sent');
  // L305: the price chips in euros on gearworld.gr and for a country that pays in euros, else in pounds.
  const root = attrs => ({ getAttribute: n => (n in attrs ? attrs[n] : null) });
  assert.equal(h.giftCurrency(root({ 'data-gw-edition': 'gr', 'data-country-lang': 'el-GR' })), 'EUR');
  assert.equal(h.giftCurrency(root({ 'data-country-lang': 'de-DE' })), 'EUR');
  assert.equal(h.giftCurrency(root({ 'data-country-lang': 'en-GB' })), 'GBP');
  assert.equal(h.giftCurrency(root({})), 'GBP');
  const worker = read('worker.js');
  assert.match(worker, /searchParams\.get\("worlds"\)/);
  assert.match(worker, /readPrice\("max_price"\)/);
});

test('hub v2: deals come from promos.js (hub-deals.json is up to date), keep the end date, link to a site page only', async () => {
  const domains = await siteDomains();
  assert.equal(Object.keys(domains).length, 13, 'the 13 Gear Worlds (ZGW the newest; its Hub card comes with the Hub step)');
  const want = dealsJson(buildDeals(PROMOS, domains, siteCampaignNames));
  assert.equal(read('public/hub-deals.json'), want, 'run: node tools/gwh-deals.mjs');
  const { deals } = JSON.parse(want);
  assert.ok(deals.length > 0);
  for (const d of deals) {
    assert.match(d.end, /^\d{4}-\d{2}-\d{2}$/, `${d.id}: end date`);
    assert.match(d.link, /^https:\/\/[a-z]+gearworld\.com\/discount-codes\/[a-z0-9-]+\/$/, `${d.id}: a retailer page of a site`);
    assert.ok(!/\/(go|out)\//.test(d.link));
    assert.ok(!('code' in d), `${d.id}: the code itself stays on the site page`);
    assert.ok(!('url' in d) && !('awinMid' in d) && !('source' in d), `${d.id}: only what the page needs`);
    assert.ok(d.sites.includes(Object.keys(domains).find(k => d.link.startsWith(`https://${domains[k]}/`))), `${d.id}: the link is a site that has the deal`);
  }
  // The page shows only running deals, codes first, never a link outside the site pages.
  const h = hub();
  const list = h.activeDeals([
    ...deals,
    { ...deals[0], id: 'old', start: '2020-01-01', end: '2020-01-31' },
    { ...deals[0], id: 'evil', link: 'https://technologygearworld.com/go/x/' },
    { ...deals[0], id: 'noend', end: '' }
  ], at('2026-10-28'));
  assert.ok(list.length >= 1);
  assert.ok(!list.some(d => ['old', 'evil', 'noend'].includes(d.id)));
  const kinds = list.map(d => d.kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => (a === b ? 0 : a === 'code' ? -1 : 1)), 'codes first');
  assert.equal(h.activeDeals(deals, at('2031-01-01')).length, 0, 'after their end date the deals disappear by themselves');
});

test('hub v2: the page keeps every id and class the other scripts need, and loads the new files (new ?v=, L31)', () => {
  const html = read('public/index.html');
  for (const id of ['hubSearch', 'hubSearchInput', 'searchMessage', 'gwhLanguage', 'gwhEmailForm', 'gwhEmailInput', 'gwhEmailConsent', 'gwhEmailSubmit', 'gwhEmailMessage', 'gwhEmailTitle', 'gwhAnalyticsConsent', 'gwhAnalyticsConsentText', 'gwhAnalyticsAccept', 'gwhAnalyticsReject', 'year', 'worlds', 'about', 'gifts', 'deals', 'newsletter', 'gwh2Campaigns', 'gwh2Dock']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<body class="gwh2" data-gwh-compact-v2="true">/);
  assert.match(html, /<div class="hero-copy">\s*<span class="eyebrow">/);
  assert.match(html, /<link rel="stylesheet" href="\/hub-v2\.css\?v=(20261109-compliance|20261116-stores|20261120-popup|20261123-mega|20261123-app|20261207-look|20261217-app)\d+">/);
  // A new ?v= with every change of the script (L31): 9/11/2026 the season switches (L107), 14/11/2026 the delivery line
  // on the gift cards (L153), 16/11/2026 the texts of the Stores card (L166), 17/11/2026 the Featured pick and the
  // language of the links to the sites (L174), 18/11/2026 the Black Friday link (L188), the Mega Stores bar (L192), the
  // Google Play row (L218), 24/11/2026 the texts of the Featured pick gone (L222), 30/11/2026 the Christmas delivery link (L254),
  // 1/12/2026 Polish, the 12th language (L255).
  assert.match(html, /<script src="\/hub-v2\.js\?v=(20261114-badges|20261116-stores|20261117-lang|20261118-bf|20261123-mega|20261123-app|20261124-hub|20261130-xd|20261201-pl|20261204-l|20261205-q|20261207-look|20261206-light|20261209-pc|20261211-ph|20261213-eur|20261215-gr|20261217-app|20261218-sites|20270102-deals)\d+" defer><\/script>/); // 6/12/2026: the season strip under the products (idea A) // 4/12/2026 L275: no "sale" word; 5/12/2026 L278: ?q= from Mega Stores
  assert.ok(html.indexOf('/gear-world-camera.js?v=') < html.indexOf('/hub-v2.js?v='), 'hub-v2.js after the camera script');
  assert.ok(!html.includes('/styles.css'), 'the old styles.css is not loaded');
  assert.ok(!html.includes('gwh-hero.png'), 'the 2.8 MB picture is gone from the page');
  // The 13 worlds in the order of the V2 translations (translations.js translates them by position). Biker (BGW) and Gaming (PGW) since 31/10/2026, Pets (ZGW) since 1/11/2026.
  const order = [...html.matchAll(/data-world="([A-Z]{3})"/g)].map(m => m[1]);
  assert.deepEqual(order, ['CGW', 'MGW', 'WGW', 'KGW', 'HGW', 'GGW', 'TGW', 'AGW', 'VGW', 'SGW', 'BGW', 'PGW', 'ZGW']);
  for (const cls of ['gwh-image-world-title', 'gwh-image-world-description', 'gwh-image-world-cta', 'gwh-choose-world-label', 'gwh-compact-how-heading', 'gwh-compact-how-grid', 'gwh-compact-disclosure', 'footer-inner', 'about-box']) {
    assert.ok(html.includes(cls), cls);
  }
  // Google Ads review (7/11/2026, lessons L101): the "Sell Your Business" sponsored card is gone, "About" opens /about/,
  // and the footer says who runs Gear World and that it sells nothing.
  assert.ok(!/gwh-business-banner|Sponsored Partner|worldbusinessesforsale|Plans from £395/.test(html), 'no sponsored card');
  assert.match(html, /<a href="\/about\/">About<\/a>/);
  assert.ok(!html.includes('href="#about"'), 'About is the /about/ page now');
  assert.match(html, /&copy; <span id="year"><\/span> Gear World · Run by Evangelos Kalogerakis, United Kingdom · We don't sell products: we link to retailers and may earn a commission\./);
  assert.ok(!/gwhBusinessBlink|@keyframes/.test(html));
  assert.ok(!/href="[^"]*\/(go|out)\//.test(html), 'no /go/ or /out/ link');
  const allow = read('public-allowlist.txt').split('\n').map(s => s.trim());
  for (const f of ['hub-v2.css', 'hub-v2.js', 'hub-deals.json']) assert.ok(allow.includes(f), `allow-list has ${f} (L04)`);
});

test('hub v2: no red or green (L35), nothing that moves by itself, buttons at least 44 px in the styles', () => {
  for (const file of ['public/hub-v2.css', 'public/hub-v2.js']) {
    const code = read(file);
    for (const c of code.match(/#[0-9a-f]{6}\b/gi) || []) {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
      assert.ok(!(r > 150 && g < 90 && b < 90), `${file}: ${c} is not red`);
      assert.ok(!(g > 150 && r < 110 && b < 110), `${file}: ${c} is not green`);
    }
    // The one exception (owner, 18/11/2026, L192): the store names of the Mega Stores bar loop (CSS only, tested in gwh-mega-stores.test.mjs).
    const rest = code.replace('.gwh2-mega-track{display:flex;width:max-content;height:100%;animation:gwh2Mega 24s linear infinite;}', '');
    assert.ok(!/setInterval\(|requestAnimationFrame\(|infinite/.test(rest), `${file}: no timer or endless animation that changes the page`);
  }
  // Campaign pictures: things drop in ONCE (at most 2 s, at most 1 s late), then stay still; none with "reduce motion".
  const css = read('public/hub-v2.css');
  assert.deepEqual([...css.matchAll(/@keyframes\s+([A-Za-z0-9]+)/g)].map(m => m[1]).sort(), ['gwh2Drop', 'gwh2Fall', 'gwh2Mega']);
  for (const m of css.matchAll(/animation:([a-zA-Z0-9]+) ([0-9.]+)s/g)) if (m[1] !== 'gwh2Mega') assert.ok(Number(m[2]) <= 2, `${m[1]} lasts at most 2 s`);
  for (const m of css.matchAll(/animation-delay:([0-9.]+)s/g)) assert.ok(Number(m[1]) <= 1, 'starts within 1 s');
  assert.match(css, /prefers-reduced-motion:reduce\)\{\s*\*\{[^}]*animation:none !important;/);
  const js = read('public/hub-v2.js');
  assert.ok(!/setTimeout\([^)]*slide/.test(js), 'slides change only with the arrows');
  assert.match(css, /\.gwh2-chip\{min-height:44px;/);
  assert.match(css, /\.gwh2-round\{[^}]*width:44px;height:44px;/);
  // The rules of the sponsored card left with the card (Google Ads review, lessons L101, L102).
  assert.ok(!/gwh-business|gwh-sponsored|sponsored/i.test(css), 'no sponsored-card styles left');
  assert.match(css, /prefers-reduced-motion/);
});

test('hub v2: the seasonal video banner of the deals follows its own yearly calendar, with a countdown for Black Friday', () => {
  const h = hub(null, ALL_SEASONS);
  const id = day => { const x = h.seasonFor(at(day)); return x ? x.id : ''; };
  // The owner's dates for 2026: Halloween 20/10-31/10, Black Friday 20/11-1/12 (countdown to 30/11 23:59), Christmas 1/11-24/12
  // (owner, 1/11/2026: the Christmas video from 1 November; in the Black Friday days that one shows).
  // Owner, 6/12/2026: New Year 25/12-31/12 (a countdown to 1 January), nothing from 1 January.
  assert.deepEqual(['2026-10-19', '2026-10-20', '2026-10-31', '2026-11-01', '2026-11-19', '2026-11-20', '2026-12-01', '2026-12-02', '2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'].map(id),
    ['', 'halloween', 'halloween', 'christmas', 'christmas', 'black-friday', 'black-friday', 'christmas', 'christmas', 'new-year', 'new-year', '']);
  // New Year: to midnight of 1 January in the visitor's own time (here the test's), in minutes; then the greeting.
  const ny = h.seasonsOf(2026).find(x => x.id === 'new-year');
  assert.equal(ny.newYear, 2027);
  const midnight = new Date(2027, 0, 1, 0, 0, 0).getTime();
  assert.equal(h.countdownText(ny, midnight - (6 * 1440 + 12 * 60) * 60000), '6 d 12 h 0 min to go');
  assert.equal(h.countdownText(ny, midnight - 90 * 60000), '1 h 30 min to go');
  assert.equal(h.countdownText(ny, midnight + 1000), 'Happy New Year 2027!');
  assert.ok(!(h.countdownLeft(ny, midnight + 1000) > 0), 'no more updates after midnight');
  const bf = h.seasonsOf(2026).find(x => x.id === 'black-friday');
  assert.equal(bf.countdownTo, '2026-11-30T23:59:00Z', '30/11 23:59 UK time (GMT in November)');
  // Every year by itself: Black Friday is the day after the 4th Thursday of November.
  assert.deepEqual([2026, 2027, 2028, 2029].map(h.blackFridayDay), [27, 26, 24, 23]);
  assert.equal(id('2027-11-19'), 'black-friday');
  assert.equal(id('2027-11-30'), 'black-friday');
  assert.equal(id('2027-12-01'), 'christmas');
  // The countdown: days, hours and minutes; nothing after the end.
  assert.equal(h.countdownText(bf, Date.parse('2026-11-28T10:30:00Z')), 'Ends in 2 d 13 h 29 min');
  assert.equal(h.countdownText(bf, Date.parse('2026-11-30T22:00:00Z')), 'Ends in 1 h 59 min');
  assert.equal(h.countdownText(bf, Date.parse('2026-12-01T00:00:00Z')), '');
  assert.equal(h.countdownText(h.seasonsOf(2026)[0], at('2026-10-25')), '', 'no countdown for Halloween');
});

test('hub v2: the seasonal files are ready for the web and are served from the Hub itself', () => {
  const allow = read('public-allowlist.txt').split('\n').map(x => x.trim());
  for (const name of ['halloween', 'black-friday', 'christmas']) {
    const mp4 = readFileSync(new URL(`public/seasonal/${name}.mp4`, ROOT));
    const jpg = readFileSync(new URL(`public/seasonal/${name}.jpg`, ROOT));
    assert.ok(mp4.length > 20000 && mp4.length <= 200 * 1024, `${name}.mp4 is small (${mp4.length} bytes)`);
    assert.ok(jpg.length > 5000 && jpg.length <= 80 * 1024, `${name}.jpg is small (${jpg.length} bytes)`);
    assert.equal(mp4.toString('latin1', 4, 8), 'ftyp', `${name}.mp4 is an MP4`);
    const moov = mp4.indexOf('moov', 0, 'latin1');
    const mdat = mp4.indexOf('mdat', 0, 'latin1');
    assert.ok(moov > 0 && moov < mdat, `${name}.mp4 can start before it is fully downloaded (moov first)`);
    assert.ok(mp4.indexOf('soun', 0, 'latin1') < 0, `${name}.mp4 has no sound track`);
    assert.equal(jpg[0], 0xff); assert.equal(jpg[1], 0xd8);
    assert.ok(allow.includes(`seasonal/${name}.mp4`) && allow.includes(`seasonal/${name}.jpg`), `${name}: in the allow-list (L04)`);
  }
  const js = read('public/hub-v2.js');
  // The files keep their ?v= and are served from our own domain: the banners of the sites load them (src/lib/seasons.js).
  assert.match(js, /const SEASON_MEDIA_VERSION = "[0-9a-f]{7}";/);
  assert.ok(!/raw\.githubusercontent|github\.com\/.*seasonal/.test(js), 'never straight from GitHub');
  // Owner, 6/12/2026 (idea A, «text strip»): the Hub shows the season as one line of text under the products, without
  // its video or picture (the fireplace card was too dark on the light page), and nothing starts a video.
  assert.ok(!/createElement\("video"\)|gwh2-season-pause|gwh2-season-media|allowVideo/.test(js), 'no video in the Hub hero');
  assert.match(js, /<div class="gwh2-slide gwh2-strip gwh2-strip-season" data-campaign="\$\{esc\(c\.id\)\}" data-gwh2-season role="group"/);
  assert.match(js, /<div class="gwh2-slide gwh2-strip" data-campaign="\$\{esc\(c\.id\)\}"/);
  const look = read('public/hub-look.css');
  assert.match(look, /\.gwh2-strip\{display:flex;flex-wrap:wrap;[^}]*border:1px solid var\(--line-strong\);[^}]*background:var\(--card\);color:var\(--text\);\}/, 'the strip takes the page colours (light and dark)');
  const html = read('public/index.html');
  // Owner 7/12/2026: in the left column after the app row (a card on the PC; on the phone after the products, CSS order).
  assert.ok(html.indexOf('id="gwh2Campaigns"') > html.indexOf('<!-- GWH-APP-END -->') && html.indexOf('id="gwh2Campaigns"') < html.indexOf('id="gwh3Picks"') && html.indexOf('id="gwh2Campaigns"') < html.indexOf('id="worlds"'), 'the season card after the app row, before the 13 worlds (owner, 6-7/12/2026)');
  assert.match(html, /<div class="gwh2-strip-box" id="gwh2Campaigns" data-gwh2-aria="campaigns" aria-label="Campaigns"><\/div>/);
  assert.ok(!html.includes('id="gwh2Season"'), 'not a second time in the deals');
  // The hero: the seasonal video first in its days, then the other campaigns, without the drawn slide of the same season.
  const h = hub(null, ALL_SEASONS);
  const ids = day => h.heroSlides(at(day)).map(x => x.id).join(',');
  assert.equal(ids('2026-10-28'), 'season-halloween');
  assert.equal(ids('2026-11-10'), 'season-christmas');
  assert.equal(ids('2026-11-15'), 'season-christmas,black-friday-soon');
  assert.equal(ids('2026-11-20'), 'season-black-friday,christmas');
  assert.equal(ids('2026-12-01'), 'season-black-friday,christmas');
  assert.equal(ids('2026-12-10'), 'season-christmas');
  assert.equal(ids('2026-12-25'), 'season-new-year');
  assert.equal(ids('2026-12-28'), 'season-new-year,winter-sales');
  assert.equal(ids('2027-01-05'), 'winter-sales,new-year-fitness');
  // With the real switches (lessons L107): Black Friday off, so no Black Friday video, countdown or slide in its days.
  const real = hub();
  const realIds = day => real.heroSlides(at(day)).map(x => x.id).join(',');
  assert.equal(realIds('2026-11-15'), 'season-christmas');
  assert.equal(realIds('2026-11-28'), 'season-christmas');
  assert.equal(realIds('2026-12-28'), 'season-new-year', 'the winter sales need their switch too; New Year is on (owner, 6/12/2026)');
  assert.equal(realIds('2027-01-02'), 'all-worlds');
});

test('hub v2: the Worker answers byte ranges for the seasonal files (iPhone Safari needs 206), with a long cache', async () => {
  const { default: worker } = await import('../../sites/gwh/worker.js');
  const file = readFileSync(new URL('public/seasonal/halloween.mp4', ROOT));
  const asked = [];
  const env = {
    ASSETS: {
      fetch: async (req) => {
        asked.push(`${req.method} ${new URL(req.url).pathname}${new URL(req.url).search} ${req.headers.get('Range') || ''}`.trim());
        const path = new URL(req.url).pathname;
        if (path === '/seasonal/halloween.mp4') return new Response(file, { status: 200, headers: { 'Content-Type': 'video/mp4', ETag: '"abc"' } });
        return new Response('not found', { status: 404 });
      }
    }
  };
  const get = (path, headers = {}, method = 'GET') => worker.fetch(new Request(`https://gearworldhub.com${path}`, { method, headers }), env, { waitUntil() {} });

  const whole = await get('/seasonal/halloween.mp4?v=29bd24c');
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(whole.headers.get('Content-Type'), 'video/mp4');
  assert.equal(whole.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal((await whole.arrayBuffer()).byteLength, file.length);
  assert.equal(asked[0], 'GET /seasonal/halloween.mp4', 'the static file is read whole, without ?v= or Range');

  const first = await get('/seasonal/halloween.mp4?v=29bd24c', { Range: 'bytes=0-1' });
  assert.equal(first.status, 206);
  assert.equal(first.headers.get('Content-Range'), `bytes 0-1/${file.length}`);
  assert.equal(first.headers.get('Content-Length'), '2');
  assert.deepEqual([...new Uint8Array(await first.arrayBuffer())], [...file.subarray(0, 2)]);

  const tail = await get('/seasonal/halloween.mp4', { Range: 'bytes=-10' });
  assert.equal(tail.status, 206);
  assert.equal(tail.headers.get('Content-Range'), `bytes ${file.length - 10}-${file.length - 1}/${file.length}`);
  const open = await get('/seasonal/halloween.mp4', { Range: `bytes=${file.length - 5}-` });
  assert.equal((await open.arrayBuffer()).byteLength, 5);
  const big = await get('/seasonal/halloween.mp4', { Range: 'bytes=0-99999999' });
  assert.equal(big.status, 206);
  assert.equal(big.headers.get('Content-Range'), `bytes 0-${file.length - 1}/${file.length}`);
  const bad = await get('/seasonal/halloween.mp4', { Range: `bytes=${file.length}-` });
  assert.equal(bad.status, 416);
  assert.equal(bad.headers.get('Content-Range'), `bytes */${file.length}`);
  const head = await get('/seasonal/halloween.mp4', { Range: 'bytes=0-1' }, 'HEAD');
  assert.equal(head.status, 206);
  assert.equal((await head.arrayBuffer()).byteLength, 0);
  assert.equal((await get('/seasonal/missing.mp4')).status, 404);
  assert.equal((await get('/seasonal/halloween.mp4', {}, 'POST')).status !== 206, true, 'only GET and HEAD');
});

// Lessons L121 (owner, 14/11/2026) put ONE product link of Sovrn Commerce on the home page, the «Featured pick» card
// (STRAUSS boots), for the approval of gearworldhub.com there; L174 put the card in the 11 languages. Sovrn turned the Hub
// down on 23/11/2026, so the card went with the next release (owner, lessons L222): no Sovrn link, no card, no texts of
// it left in hub-v2.js, and never the Sovrn script (it would rewrite links, Awin and CJ too).
test('home page: no Sovrn Commerce link, no «Featured pick» card and none of its texts, no Sovrn script (L222, after L121, L174)', () => {
  const html = read('public/index.html');
  assert.ok(!/sovrn/i.test(html), 'no Sovrn link or word on the home page');
  assert.ok(!/id="featured"|gwh2FeaturedTitle|data-gwh2="featured|data-gwh2-featured|gwh2-featured-note/.test(html), 'no Featured pick card');
  assert.ok(!/STRAUSS|Engelbert Strauss|engelbert-strauss/.test(html), 'not the product of the card');
  assert.ok(!/<script[^>]+(sovrn|viglink)|commerce\.sovrn|viglink/i.test(html), 'no Sovrn script');
  // The deals come right after the gift finder again, with no other section between them.
  const gifts = html.indexOf('id="gifts"');
  const deals = html.indexOf('id="deals"');
  assert.ok(gifts > 0 && deals > gifts);
  assert.equal((html.slice(gifts, deals).match(/<section\b/g) || []).length, 1, 'only the section of the deals itself starts there');
  const h = hub();
  assert.deepEqual(Object.keys(h.strings).filter(k => /^featured/.test(k)), [], 'the featured* texts are gone from hub-v2.js');
  // Every text key on the page still has its 11 languages in hub-v2.js (none left in English only).
  for (const m of html.matchAll(/data-gwh2="([A-Za-z]+)"/g)) assert.equal((h.strings[m[1]] || []).length, 12, m[1]);
  for (const f of ['worker.js', 'photo-search.js', 'security.js', 'public/hub-v2.js', 'public/app.js', 'public/translations.js']) {
    assert.ok(!/sovrn|viglink/i.test(read(f)), `${f}: no Sovrn code`);
  }
});

test('hub v2: a link to a Gear World site carries the language chosen on the Hub; other sites and /go/ /out/ stay as they are (L174)', () => {
  const h = hub();
  assert.equal(h.siteHosts.length, 13);
  const html = read('public/index.html');
  const worlds = [...html.matchAll(/class="gwh-quick-world gwh-image-world" href="https:\/\/([a-z]+\.com)\/"/g)].map(m => m[1]);
  assert.deepEqual([...worlds].sort(), [...h.siteHosts].sort(), 'the 13 world cards are the 13 sites');
  assert.equal(h.withLanguage('https://constructiongearworld.com/', 'el-GR'), 'https://constructiongearworld.com/?lang=el-GR');
  assert.equal(h.withLanguage('https://homegearworld.com/search/?q=kettle', 'de-DE'), 'https://homegearworld.com/search/?q=kettle&lang=de-DE');
  assert.equal(h.withLanguage('https://mensgearworld.com/?search=watch&highlight=45551', 'el-GR'), 'https://mensgearworld.com/?search=watch&highlight=45551&lang=el-GR');
  assert.equal(h.withLanguage('https://www.petsgearworld.com/category/dog/?lang=el-GR', 'ru-RU'), 'https://www.petsgearworld.com/category/dog/?lang=ru-RU');
  assert.equal(h.withLanguage('https://kidsgearworld.com/discount-codes/x/?lang=el-GR', 'en-GB'), 'https://kidsgearworld.com/discount-codes/x/?lang=en-GB', 'English chosen on the Hub goes too');
  assert.equal(h.withLanguage('https://kidsgearworld.com/', 'el-GR', false), 'https://kidsgearworld.com/', 'not chosen (country or default): nothing, the site finds it itself');
  assert.equal(h.withLanguage('https://kidsgearworld.com/', 'en-GB', false), 'https://kidsgearworld.com/');
  assert.equal(h.withLanguage('https://kidsgearworld.com/?lang=el-GR', 'el-GR'), 'https://kidsgearworld.com/?lang=el-GR', 'already there');
  assert.equal(h.withLanguage('https://kidsgearworld.com/', 'pl-PL'), 'https://kidsgearworld.com/?lang=pl-PL', 'Polish since L255: the 13 sites have it too');
  assert.equal(h.withLanguage('https://kidsgearworld.com/', 'cs-CZ'), 'https://kidsgearworld.com/', 'a language the Hub does not have adds nothing');
  for (const href of ['https://cargearworld.com/out/123', 'https://cargearworld.com/go/abc', 'https://sovrn.co/o4ablp8', '/stores/', '/affiliate-disclosure/', 'https://gearworldhub.com/', 'https://evilgearworld.com/', 'http://homegearworld.com/', 'mailto:evangelos@gearworldgroup.com', '#deals']) {
    assert.equal(h.withLanguage(href, 'el-GR'), href, href);
  }
  // Added only when a link is used, never to the addresses written on the page; only a language the visitor chose.
  const code = read('public/hub-v2.js');
  assert.match(code, /for \(const type of \["pointerdown", "click", "auxclick", "contextmenu"\]\) document\.addEventListener\(type, languageOnLink, true\)/);
  assert.match(code, /const chosen = typeof window\.GWH_languageChosen === "function" \? window\.GWH_languageChosen\(\) : false;/);
  // L293: on gearworld.gr Greek counts as chosen too (the sites open in Greek from there).
  assert.match(read('public/translations.js'), /window\.GWH_languageChosen = \(\) => chosenLocale( \|\| \(GR_EDITION && currentLocale === "el-GR"\))?;/);
  assert.ok(!/gearworld\.com\/\?lang=/.test(html), 'the page keeps the plain addresses');
});

// The check of 17/11/2026 (L176): the campaign name of a deal ("Household & Cleaning") was English on a Greek Hub. It now
// comes in the visitor's language from the dictionary of the deal's site (campaignNames in hub-deals.json, made by
// tools/gwh-deals.mjs), and stays as it is in English or when the site's dictionary has no such text.
test('hub v2: the campaign name of a deal in the visitor\'s language, from the dictionary of its site (L176)', () => {
  const { deals } = JSON.parse(read('public/hub-deals.json'));
  const household = deals.find(d => d.campaign === 'Household & Cleaning');
  assert.ok(household, 'the Joybuy Household & Cleaning sale');
  assert.equal(household.campaignNames['el-GR'], JSON.parse(readFileSync('sites/hgw/public/assets/i18n/el-GR.json', 'utf8'))['Household & Cleaning']);
  for (const d of deals) for (const [l, v] of Object.entries(d.campaignNames || {})) {
    assert.ok(HUB_LANGUAGES.includes(l) && typeof v === 'string' && v.trim() && v !== d.campaign, `${d.id} ${l}`);
  }
  const label = (lang, d) => {
    const window = { addEventListener() {}, dispatchEvent() {}, GWH_getLocale: () => lang };
    vm.runInNewContext(read('public/hub-v2.js'), { window, document: { readyState: 'loading', addEventListener() {} }, URL, URLSearchParams, Intl, console });
    return window.GearWorldHubV2.campaignLabel(d, at('2026-11-20'));
  };
  assert.equal(label('el-GR', household), household.campaignNames['el-GR']);
  assert.equal(label('ru-RU', household), household.campaignNames['ru-RU']);
  assert.equal(label('en-GB', household), 'Household & Cleaning');
  assert.equal(label('el-GR', { campaign: 'Baby' }), 'Baby', 'no campaignNames: the name as it is');
  assert.equal(label('el-GR', { campaign: 'Halloween', campaignNames: { 'el-GR': 'Χάλοουιν' } }), '', 'a season that is over is still not shown');
  assert.deepEqual(siteCampaignNames('HGW', 'no such text of the dictionary'), {});
});

test('Hub home on the PC (owner, 7 Dec 2026): the Christmas card has the 5 gift guides, in the left column, tighter', () => {
  const js = read('public/hub-v2.js');
  assert.match(js, /const GIFT_GUIDES = \[\{ slug: "him", key: "guideHim" \}, \{ slug: "her", key: "guideHer" \}, \{ slug: "kids", key: "guideKids" \},\s*\{ slug: "diy-lovers", key: "guideDiy" \}, \{ slug: "travellers", key: "guideTravel" \}\];/);
  assert.match(js, /season\.gifts(?: && guideButtons\(\))? \? `<nav class="gwh2-strip-guides"/);
  for (const slug of ['him', 'her', 'kids', 'diy-lovers', 'travellers']) assert.ok(existsSync(new URL(`../../sites/gwh/public/guides/christmas-gifts-for-${slug}/index.html`, import.meta.url)), slug);
  const css = read('public/hub-look.css');
  const pc = css.slice(css.lastIndexOf('@media (min-width:980px)'));
  assert.match(pc, /\.gwh2 \.hero-copy \.gwh2-strip-box\{flex:1 1 auto;display:flex;margin-top:6px;margin-bottom:9px;\}/);
  assert.match(pc, /\.gwh3-hero-picks \.gwh3-tile \.gwh3-card-img\{aspect-ratio:auto;height:72px;\}/);
  assert.match(pc, /\.gwh3-hero-picks \.gwh3-view,\.gwh3-hero-picks \.gwh3-save\{min-height:38px;\}/);
  assert.match(pc, /\.gwh2-top\{padding:28px 0 24px;\}/);
  assert.match(pc, /#worlds\.gwh2-section\{padding-top:32px;\}/);
  assert.match(css, /\.gwh2-strip-guides\{display:none;\}/, 'hidden on the phone');
});
