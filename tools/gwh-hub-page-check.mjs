#!/usr/bin/env node
// Gear World Hub V2 ("Συνδυασμός") - page check. READ-ONLY, runs on a copy of the Hub files (sites/gwh/public).
// Opens the home page in a real browser (Chromium) on a small phone (320 px), a phone (390 px) and a desktop
// (1366 px), and checks what the owner asked for on 27/10/2026:
//   - the search is on the first screen of the phone, with the camera inside it and the big photo button
//   - nothing moves by itself: the season picture drops in once (ends within 3 s), and the slide stays the same
//     until an arrow is used; with "reduce motion" nothing moves at all. The one exception the owner approved (L192):
//     the store names of the Mega Stores bar roll past, paused on hover and focus, still with "reduce motion"
//   - the Mega Stores bar (L192): first on the page, as wide as the grid of world cards; smaller since L282 (46 px on
//     the phone, 64 px on the PC, where the 13 worlds and the Stores card make two rows of 7)
//   - the new look of 7/12/2026 (L282): the product card (the site's own page, "+ Save"), «Picked from N Gear Worlds»
//     with tabs, My list (/my-list/, this browser only) and the page colours Dark / Light in Settings
//   - the campaigns follow their dates (Black Friday only 27-30/11), the arrows go round
//   - the gift finder asks only the Gear Worlds of the idea and the chosen price (no new database cost)
//   - the deals come from hub-deals.json, keep their end date and link to a site page, never /go/ or /out/
//   - the phone dock never covers the cookie notice, the results or the camera, and is not on the desktop
//   - "Sell Your Business" is a quiet card at the bottom; buttons at least 44 px; no sideways scrolling
//   - the 11 languages, no JavaScript errors, no request for the old 2.8 MB picture (gwh-hero.png)
// The API answers are fixed test data (no live sites). Screenshots are saved.
//
// Usage: node tools/gwh-hub-page-check.mjs [--shots <dir>] [--out report.txt]
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { chromium } from 'playwright';
import { hubScriptWithSeasons } from './gwh-deals.mjs';
import { savingClaims } from './gwh-guides.mjs';

const args = process.argv.slice(2);
const val = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : ''; };
const shotsDir = val('shots') || 'gwh-hub-shots';
const outFile = val('out');
mkdirSync(shotsDir, { recursive: true });
const publicDir = fileURLToPath(new URL('../sites/gwh/public/', import.meta.url));

// The texts of the page, read from the script itself.
const sandbox = { window: { addEventListener() {}, dispatchEvent() {} }, document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, Intl };
vm.runInNewContext(readFileSync(join(publicDir, 'hub-v2.js'), 'utf8'), sandbox);
const HUB = sandbox.window.GearWorldHubV2;
const LOCALES = [...HUB.locales];
const text = (key, locale) => HUB.strings[key][LOCALES.indexOf(locale)];
// The "idea" title of translations.js in the 11 languages (lessons L102: product search and price comparison).
const ABOUT_TITLE = JSON.parse(readFileSync(join(publicDir, 'translations.js'), 'utf8').match(/\n    aboutTitle: (\[[^\n]*\]),\n/)[1]);

const results = [];
const check = (ok, name, detail = '') => results.push({ ok: Boolean(ok), name, detail });

// The season switches (lessons L107): the real hub-v2.js keeps Black Friday off until the owner turns it on. The page is
// checked with every season switched on, so the calendar, the arrows and the countdown are still checked for the day
// the owner turns them on; the real switches are checked here and in the unit tests.
const REAL_SEASONS = { ...HUB.seasonsOn };
const claims = savingClaims(publicDir);
check(claims.length === 0, 'sites/gwh/public: no "previous price", <s> or gd-save anywhere (L107)', claims.slice(0, 5).join('; '));
check(REAL_SEASONS['black-friday'] === false && REAL_SEASONS.halloween === false, 'the real hub-v2.js: Black Friday and Halloween switched off (L107)', JSON.stringify(REAL_SEASONS));
const ALL_SEASONS = { halloween: true, 'black-friday': true, christmas: true, 'winter-sales': true, 'new-year-fitness': true, 'valentines-day': true, 'new-year': true };
const HUB_JS_ALL_ON = hubScriptWithSeasons(readFileSync(join(publicDir, 'hub-v2.js'), 'utf8'), ALL_SEASONS);

// ---------- a tiny static server for the Hub files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const asked = [];
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  asked.push(path);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(publicDir, path));
  if (!file.startsWith(publicDir) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(path === '/hub-v2.js' ? HUB_JS_ALL_ON : readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

// ---------- fixed test answers ----------
// The real host of each Gear World: a card links only to a page of the product's own site (L282, hub-look.js).
const HOSTS = { cgw: 'constructiongearworld.com', mgw: 'mensgearworld.com', wgw: 'womensgearworld.com', kgw: 'kidsgearworld.com', hgw: 'homegearworld.com', ggw: 'gardengearworld.com', tgw: 'technologygearworld.com', agw: 'cargearworld.com', vgw: 'travelgearworld.com', sgw: 'sportygearworld.com', bgw: 'bikergearworld.com', pgw: 'gaminggearworld.com', zgw: 'petsgearworld.com' };
const product = (site, id, price, name) => ({
  id, product_id: id, site, site_name: site.toUpperCase(), site_url: `https://${HOSTS[site]}`, product_name: name,
  brand: 'Test Brand', retailer: 'Test Shop', price, currency: 'GBP', image_url: '', product_url: `https://${HOSTS[site]}/?search=x&highlight=${id}`,
  page_url: `https://${HOSTS[site]}/product/test-${id}`, checked_at: '2026-11-27',
  // Lessons L153: where the retailer delivers, as /api/search passes it on from the site.
  delivers_to: ['GB', 'IE', 'FR', 'DE']
});
const searchAnswer = url => {
  const q = url.searchParams.get('q') || '';
  const worlds = (url.searchParams.get('worlds') || 'cgw,tgw,agw').split(',');
  const max = Number(url.searchParams.get('max_price') || 0);
  const items = worlds.flatMap((w, i) => [product(w, 100 + i * 10, 12.5, `${q} one`), product(w, 101 + i * 10, 39, `${q} two`), product(w, 102 + i * 10, 89, `${q} three`)])
    .filter(p => !max || p.price <= max);
  return { ok: true, query: q, count: items.length, sites: {}, results: items, partial: false, failed_sites: [] };
};

// «Picked from N Gear Worlds» (L282): 2 products of each of 8 Gear Worlds.
const PICKS = { ok: true, country_code: 'GB', results: ['tgw', 'cgw', 'hgw', 'pgw', 'kgw', 'sgw', 'agw', 'zgw'].flatMap((w, i) => [product(w, 500 + i * 2, 19.99, `Pick ${w} one`), product(w, 501 + i * 2, 29.99, `Pick ${w} two`)]) };

const viewports = [
  { name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'small-phone', width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'desktop', width: 1366, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }
];

async function openPage(browser, vp, locale, { day = '2026-11-28', consent = 'denied' } = {}) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor });
  await context.addInitScript(([l, c]) => {
    try { localStorage.setItem('gwh-language', l); if (c) localStorage.setItem('gwh_cookie_consent', c); else localStorage.removeItem('gwh_cookie_consent'); } catch (_) { /* ignore */ }
  }, [locale, consent]);
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
  const errors = [];
  const searches = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (url.pathname === '/api/search') { searches.push(url); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(searchAnswer(url)) }); }
    if (url.pathname === '/api/picks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PICKS) });
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false}' });
    return route.continue();
  });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { context, page, errors, searches };
}

const browser = await chromium.launch();
try {
  for (const vp of viewports) {
    for (const locale of LOCALES) {
      const full = vp.name !== 'small-phone' && (locale === 'en-GB' || locale === 'el-GR');
      if (vp.name === 'small-phone' && locale !== 'en-GB' && locale !== 'ru-RU') continue;
      const tag = `${vp.name} ${locale}`;
      const { context, page, errors, searches } = await openPage(browser, vp, locale);

      // texts in the chosen language
      const lead = await page.locator('.gwh2-lead').innerText();
      check(lead === text('lead', locale), `${tag}: the new texts are in the chosen language`, lead.slice(0, 60));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(overflow <= 1, `${tag}: no sideways scrolling`, `${overflow}px`);

      // the search on the first screen, the camera inside the field, the big photo button
      const field = await page.locator('.gwh2-field').boundingBox();
      check(field && field.y + field.height <= vp.height, `${tag}: the search box is on the first screen`, field ? `${Math.round(field.y)}-${Math.round(field.y + field.height)}px` : 'missing');
      const cam = await page.locator('.gw-photo-v1-button').boundingBox().catch(() => null);
      const camIn = await page.evaluate(() => !!document.querySelector('.gwh2-field .gw-photo-v1-button'));
      check(cam && camIn && cam.width >= 44 && cam.height >= 44, `${tag}: camera button inside the search box, at least 44 px`, cam ? `${Math.round(cam.width)}x${Math.round(cam.height)}` : 'missing');
      const big = await page.locator('#gwh2Photo').boundingBox().catch(() => null);
      check(big && big.height >= 44 && field && big.y + big.height <= vp.height + 80, `${tag}: big "photo" button next to the search`, big ? `${Math.round(big.width)}x${Math.round(big.height)} at ${Math.round(big.y)}px` : 'missing');

      // buttons at least 44 px (chips, arrows, nav, gift finder, dock)
      // Owner, 7/12/2026: on the PC (mouse) the buttons of «Picked from» and of the season card are smaller, 38 px (the
      // guides 32 px), so «Choose a world» comes up; on the phone every button stays at least 44 px.
      const small = await page.evaluate((touch) => [...document.querySelectorAll('main button, main .gwh2-btn, .main-nav a, .gwh2-chip, .footer-legal a, .gwh-business-link')]
        .filter(el => el.offsetParent !== null).map(el => ({ t: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), h: el.getBoundingClientRect().height, min: !touch && el.closest('#gwh3Picks, #gwh2Campaigns') ? 31.5 : 43.5 }))
        .filter(x => x.h < x.min), Boolean(vp.isMobile));
      check(small.length === 0, `${tag}: every button at least 44 px tall (on the PC 32-38 px in «Picked from» and the season card, owner 7/12/2026)`, small.map(x => `${x.t}:${Math.round(x.h)}`).join(', '));

      // nothing moves by itself
      // The campaign picture drops in once; after 3 s nothing moves any more, and nothing repeats.
      // (L192: except the store names of the Mega Stores bar, the one loop the owner approved.)
      const endless = await page.evaluate(() => document.getAnimations().filter(a => a.animationName !== 'gwh2Mega').filter(a => { const t = a.effect && a.effect.getComputedTiming(); return !t || t.iterations !== 1 || t.endTime > 3000; }).length);
      check(endless === 0, `${tag}: every animation plays once and ends within 3 s (but the Mega Stores names, L192)`, `${endless} endless or long`);
      await page.waitForTimeout(3000);
      const anims = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName || 'other'));
      check(anims.every(n => n === 'gwh2Mega') && anims.length <= 1, `${tag}: after 3 s nothing moves or blinks by itself, but the Mega Stores names (L192)`, anims.join(',') || 'none');
      if (full) {
        const before = await page.getAttribute('.gwh2-slide', 'data-campaign');
        await page.clock.runFor(8000);
        const after = await page.getAttribute('.gwh2-slide', 'data-campaign');
        check(before === after, `${tag}: the campaign slide stays the same without the arrows (8 s)`, `${before} -> ${after}`);
        const seen = [before];
        for (let i = 0; i < 2; i++) { await page.click('[data-gwh2-slide="1"]'); seen.push(await page.getAttribute('.gwh2-slide', 'data-campaign')); }
        check(seen.join(',') === 'season-black-friday,christmas,season-black-friday', `${tag}: the arrows go through the 2 slides of 28/11 (Black Friday video, Christmas) and round`, seen.join(','));
        await page.click('[data-gwh2-slide="-1"]');
        check(await page.getAttribute('.gwh2-slide', 'data-campaign') === 'christmas', `${tag}: the back arrow works`);
      }

      // the 13 worlds, translated by translations.js
      const worlds = await page.$$eval('.gwh-image-world', els => els.map(e => ({ world: e.dataset.world, href: e.getAttribute('href'), title: e.querySelector('.gwh-image-world-title').textContent.trim() })));
      check(worlds.length === 13 && worlds.every(w => /^https:\/\/[a-z]+gearworld\.com\/$/.test(w.href)), `${tag}: 13 Gear World cards with their sites (BGW and PGW since 31/10/2026, ZGW since 1/11/2026)`, worlds.map(w => w.world).join(','));
      if (locale === 'el-GR') check(worlds[0].title === 'Εργαλεία & ρούχα εργασίας' || /[Α-Ωα-ω]/.test(worlds[0].title), `${tag}: world titles in Greek`, worlds[0].title);
      // Lessons L174 (Linkwise, 17/11/2026): the Hub's language goes with a link to a site when it is used. The link is
      // not followed: the event only, then the address back. (The «Featured pick» card of L121/L174 is gone, L222.)
      const carried = await page.$eval('.gwh-image-world', a => {
        const before = a.getAttribute('href');
        a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        const after = a.getAttribute('href');
        a.setAttribute('href', before);
        return after;
      });
      const wantLink = locale === 'en-GB' ? worlds[0].href : `${worlds[0].href}?lang=${locale}`;
      check(carried === wantLink, `${tag}: a world card opens its site in the Hub's language (L174)`, carried);
      // The legal links of the footer, with the words of the legal pages (L176, the check of 17/11/2026).
      const footLegal = await page.$$eval('.footer-legal a', els => els.map(e => e.textContent.trim()));
      const legalWords = locale === 'en-GB' ? null : JSON.parse(readFileSync(join(publicDir, 'legal', 'i18n', `${locale}.json`), 'utf8'));
      const wantFoot = ['Privacy', 'Cookies', 'Terms', 'Affiliate disclosure', 'Contact'].map(w => legalWords ? legalWords[w] : w);
      check(footLegal.join('|') === wantFoot.join('|'), `${tag}: the legal links of the footer in the chosen language (L176)`, footLegal.join('|'));

      // deals: from hub-deals.json, to site pages only (the list the script fills)
      await page.locator('#gwh2Deals .gwh2-deal').first().waitFor({ state: 'attached', timeout: 5000 }).catch(() => {});
      const deals = await page.$$eval('#gwh2Deals .gwh2-deal', els => els.map(e => ({ href: e.getAttribute('href'), end: e.querySelector('.gwh2-deal-end').textContent, meta: e.querySelector('.gwh2-deal-meta').textContent.trim() })));
      check(deals.length >= 1 && deals.length <= 4, `${tag}: deals shown (at most 4)`, String(deals.length));
      check(deals.every(d => /^https:\/\/[a-z]+gearworld\.com\/discount-codes\/[a-z0-9-]+\/$/.test(d.href)), `${tag}: every deal links to a site page, never /go/ or /out/`, deals.map(d => d.href).join(' '));
      check(deals.every(d => d.end && d.end.length > 3), `${tag}: every deal shows its end date`, deals.map(d => d.end).join(' | '));
      // L176 (the check of 17/11/2026): the campaign names in the chosen language, from the sites' dictionaries.
      const wantMeta = JSON.parse(readFileSync(join(publicDir, 'hub-deals.json'), 'utf8')).deals.map(d => (d.campaignNames && d.campaignNames[locale]) || d.campaign);
      check(deals.every(d => wantMeta.includes(d.meta) || d.kind === 'code' || /·/.test(d.meta)), `${tag}: the campaign names of the deals in the chosen language (L176)`, deals.map(d => d.meta).join(' | '));
      const allLinks = await page.$$eval('a[href]', els => els.map(e => e.getAttribute('href')));
      check(!allLinks.some(h => /\/(go|out)\//.test(h)), `${tag}: no /go/ or /out/ link on the page`);
      // Lessons L222 (after L121): Sovrn turned the Hub down, so no Sovrn link, no «Featured pick» card and never the
      // Sovrn script. Read from the page only: nothing is opened.
      const sovrn = await page.$$eval('a[href*="sovrn.co"]', els => els.length);
      const sovrnScript = await page.$$eval('script[src]', els => els.some(e => /sovrn|viglink/i.test(e.getAttribute('src'))));
      const featuredCard = await page.$('#featured, #gwh2FeaturedTitle');
      check(sovrn === 0 && !sovrnScript && !featuredCard, `${tag}: no Sovrn link, no Featured pick card, no Sovrn script (L222)`, `${sovrn} ${sovrnScript} ${!!featuredCard}`);

      // Google Ads review (7/11/2026, lessons L101): no sponsored card, "About" opens /about/, the footer says who
      // runs Gear World and that it sells nothing (in the page's language).
      const ads = await page.evaluate(() => ({
        card: !!document.querySelector('.gwh-business-banner, .gwh-business-link'),
        about: (document.querySelector('.main-nav a[href="/about/"]') || {}).textContent || '',
        footer: ((document.querySelector('.footer-inner > span') || {}).textContent || '').replace(/\s+/g, ' ')
      }));
      check(!ads.card, `${tag}: no "Sell Your Business" sponsored card`);
      check(ads.about.trim().length > 0, `${tag}: "About" in the menu opens /about/`, ads.about);
      check(/Evangelos Kalogerakis/.test(ads.footer) && /Gear World/.test(ads.footer), `${tag}: the footer says who runs Gear World`, ads.footer);
      // Lessons L102: a network of product search and price-comparison sites, never shops (in the page's language).
      const words = await page.evaluate(() => ({
        about: ((document.querySelector('.about-section h2') || {}).textContent || '').trim(),
        cta: [...document.querySelectorAll('.gwh-image-world-cta')].map(e => e.textContent.trim()),
        body: document.body.innerText
      }));
      check(words.about.length > 0 && words.about === ABOUT_TITLE[LOCALES.indexOf(locale)], `${tag}: "The idea" is product search and price comparison`, words.about);
      check(words.cta.length === 13 && !words.cta.some(t => /^(Shop|Einkaufen)\b/i.test(t)), `${tag}: the world cards say "Explore", not "Shop"`, words.cta[0] || '');
      check(!/shopping ecosystem|specialist shopping|specialist shops|shopping sites|Shop sport|our retailers|Christmas offers|Halloween offers/i.test(words.body), `${tag}: no shop or "offers" wording on the page`);
      // Lessons L103: no partner, sponsor or basket words in any language (the Greek "partner shops", the French
      // "paniers" and "Baskets" are gone), and the retailer of every deal stays untranslated.
      const l103 = words.body.match(/\bpartners?\b|sponsor|συνεργαζόμεν|\bpaniers?\b|\bBaskets\b|shopping|Boxing Day and January sales/i);
      check(!l103, `${tag}: no partner, sponsor or basket words on the page (L103)`, l103 ? l103[0] : '');
      const dealNames = await page.$$eval('#gwh2Deals .gwh2-deal-retailer', els => els.map(e => e.getAttribute('translate')));
      check(dealNames.length >= 1 && dealNames.every(t => t === 'no') && !(await page.$('.gwh2-deal-shop')), `${tag}: the retailer of every deal is translate="no" (L103)`, dealNames.join(','));

      if (full) {
        // gift finder: Her, up to £25, perfume -> only WGW, max_price=25
        searches.length = 0;
        await page.click('[data-gwh2-who="1"]');
        await page.click('[data-gwh2-budget="0"]');
        await page.click('[data-gwh2-idea="1"]');
        await page.locator('#gwh2GiftResults .gwh3-card').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
        const last = searches[searches.length - 1];
        check(last && last.searchParams.get('q') === 'perfume' && last.searchParams.get('worlds') === 'wgw' && last.searchParams.get('max_price') === '25', `${tag}: gift finder asks only WGW, up to £25`, last ? last.search : 'no request');
        const gifts = await page.$$eval('#gwh2GiftResults .gwh3-card', els => els.length);
        check(gifts === 1, `${tag}: gift ideas within the price`, `${gifts} shown`);
        // L153: every card says where its retailer delivers, the retailer name untranslated, 3 countries then "+1".
        const ship = await page.$$eval('#gwh2GiftResults .gwh3-card', els => els.map(e => {
          const s = e.querySelector('.gwh-search-ship');
          const name = s && s.querySelector('[translate="no"]');
          return s ? { text: s.textContent.trim(), name: name ? name.textContent : '', codes: s.getAttribute('data-ship') } : null;
        }));
        check(ship.length > 0 && ship.every(s => s && s.name === 'Test Shop' && s.codes === 'GB IE FR DE' && /\+1$/.test(s.text) && s.text.includes('Test Shop')),
          `${tag}: every gift card says "<retailer> delivers to: ..." (L153)`, JSON.stringify(ship[0] || null));
        await page.click('[data-gwh2-budget="3"]');
        await page.waitForTimeout(300);
        const any = searches[searches.length - 1];
        check(any && !any.searchParams.has('max_price'), `${tag}: "any price" sends no price`, any ? any.search : '');
        await page.locator('#gifts').screenshot({ path: join(shotsDir, `${vp.name}-${locale}-gifts.png`) });
      }

      // the phone dock
      if (vp.isMobile) {
        await page.evaluate(() => window.scrollTo(0, document.getElementById('worlds').offsetTop));
        await page.waitForTimeout(300);
        const dockOn = await page.locator('#gwh2Dock').isVisible();
        check(dockOn, `${tag}: the dock shows when the search is out of sight`);
        if (full) {
          await page.screenshot({ path: join(shotsDir, `${vp.name}-${locale}-dock.png`) });
          // the dock search button brings back the search box
          await page.click('#gwh2DockSearch');
          await page.waitForTimeout(900);
          const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
          check(focused === 'hubSearchInput', `${tag}: the dock button goes to the search box`, focused);
          check(!(await page.locator('#gwh2Dock').isVisible()), `${tag}: the dock hides while typing`);
          // open results: the dock stays hidden
          await page.fill('#hubSearchInput', 'drill');
          await page.press('#hubSearchInput', 'Enter');
          await page.locator('#hubSearchResults.is-open').waitFor({ timeout: 5000 }).catch(() => {});
          await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, document.getElementById('gifts').offsetTop); });
          await page.waitForTimeout(300);
          check(!(await page.locator('#gwh2Dock').isVisible()), `${tag}: the dock stays hidden while results are open`);
        }
      } else {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(300);
        check(!(await page.locator('#gwh2Dock').isVisible()), `${tag}: no dock on the desktop`);
      }

      if (full || vp.name === 'small-phone') {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: join(shotsDir, `${vp.name}-${locale}-top.png`) });
        await page.screenshot({ path: join(shotsDir, `${vp.name}-${locale}-full.png`), fullPage: true });
      }
      check(errors.length === 0, `${tag}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
      await context.close();
    }
  }

  // Lessons L192 (owner, 18/11/2026): the Mega Stores bar. Phone 390x844: as wide as the 2 columns of world cards and as tall
  // as one card, above the search, which stays on the first screen. PC 1280x800 and 1440x900: as wide as the 7 columns (two rows of 7 cards), half a card tall.
  // The names move (CSS), stop on hover and keyboard focus, and do not move with "reduce motion". The link is not followed.
  for (const [w, h, mobile, tall] of [[390, 844, true, 46], [1280, 800, false, 64], [1440, 900, false, 64]]) {
    for (const reduce of [false, true]) {
      const tag = `Mega Stores bar ${w}x${h}${reduce ? ' reduce motion' : ''}`;
      const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference' });
      await context.addInitScript(() => { try { localStorage.setItem('gwh-language', 'en-GB'); localStorage.setItem('gwh_cookie_consent', 'denied'); } catch (_) { /* ignore */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e.message || e)));
      await page.route('**/*', route => (new URL(route.request().url()).origin === base ? route.continue() : route.abort()));
      await page.goto(base + '/', { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const r = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
        const imgs = [...document.querySelectorAll('.gwh2-mega-logo img')].map(i => ({ ok: i.complete && i.naturalWidth > 0, ratio: Math.abs(i.getBoundingClientRect().width / i.getBoundingClientRect().height - i.naturalWidth / i.naturalHeight) }));
        return { bar: r('.gwh2-mega'), grid: r('.gwh-quick-worlds'), card: r('.gwh-image-world'), field: r('.gwh2-field'), strip: r('.gwh2-mega-strip'), list: r('.gwh2-mega-list'),
          first: (document.querySelector('main > *') || {}).className || '', links: document.querySelectorAll('.gwh2-mega-wrap a').length, imgs,
          running: document.getAnimations().filter(a => a.animationName === 'gwh2Mega' && a.playState === 'running').length };
      });
      const show = b => (b ? `${Math.round(b.w * 10) / 10}x${Math.round(b.h * 10) / 10}` : 'missing');
      check(m.first === 'gwh2-mega-wrap' && m.links === 1 && m.bar && m.field && m.bar.y + m.bar.h <= m.field.y, `${tag}: the bar is first, one link, above the search`, `${m.first} ${m.links} link(s)`);
      if (!reduce) {
        check(m.bar && m.grid && Math.abs(m.bar.w - m.grid.w) <= 1 && Math.abs(m.bar.x - m.grid.x) <= 1, `${tag}: as wide as the grid of world cards`, `bar ${show(m.bar)}, grid ${show(m.grid)}`);
        check(m.bar && Math.abs(m.bar.h - tall) <= 1, `${tag}: ${tall} px tall (smaller since L282)`, `bar ${show(m.bar)}`);
        check(m.field && m.field.y + m.field.h <= h, `${tag}: the search is still on the first screen`, m.field ? `${Math.round(m.field.y)}-${Math.round(m.field.y + m.field.h)}px` : 'missing');
        check(m.list && m.strip && m.list.w >= m.strip.w, `${tag}: one list is at least as wide as the strip (the loop never shows a gap)`, `${Math.round(m.list ? m.list.w : 0)} >= ${Math.round(m.strip ? m.strip.w : 0)}`);
        check(m.imgs.length === 12 && m.imgs.every(i => i.ok && i.ratio < 0.05), `${tag}: the 6 logos (twice) load and keep their shape`, JSON.stringify(m.imgs.filter(i => !i.ok || i.ratio >= 0.05)));
        check(m.running === 1, `${tag}: the store names roll past`, `${m.running} running`);
        if (!mobile) {
          await page.hover('.gwh2-mega');
          const hovered = await page.evaluate(() => document.getAnimations().filter(a => a.animationName === 'gwh2Mega').map(a => a.playState).join(','));
          check(hovered === 'paused', `${tag}: they stop while the mouse is on the bar`, hovered);
          await page.mouse.move(0, h - 1);
        }
        await page.focus('.gwh2-mega');
        const focused = await page.evaluate(() => document.getAnimations().filter(a => a.animationName === 'gwh2Mega').map(a => a.playState).join(','));
        check(focused === 'paused', `${tag}: they stop while the bar has the keyboard focus`, focused);
        await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
        await page.screenshot({ path: join(shotsDir, `mega-stores-${w}x${h}.png`) });
      } else {
        check(m.running === 0, `${tag}: nothing moves`, `${m.running} running`);
      }
      check(errors.length === 0, `${tag}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
      await context.close();
    }
  }

  // Lessons L282 (owner, 4-5 Dec 2026, proposals 3, 3b and 4): the new look on the phone and the PC. «Picked from N Gear
  // Worlds» with tabs, the one product card (the product's page on its own Gear World site, never /out/ or a retailer),
  // "+ Save" to My list (this browser only, never a cookie), the page colours Dark / Light in Settings (kept after a
  // reload), and the My list page.
  for (const vp of [viewports[0], viewports[2]]) {
    const tag = `L282 ${vp.name}`;
    const { context, page, errors } = await openPage(browser, vp, 'en-GB', { day: '2026-12-10' });
    await page.locator('#gwh3PickGrid .gwh3-tile').first().waitFor({ timeout: 5000 }).catch(() => {});
    const picks = await page.evaluate(() => ({
      shown: !document.getElementById('gwh3Picks').hidden,
      title: document.getElementById('gwh3PicksTitle').textContent,
      tabs: [...document.querySelectorAll('#gwh3PickTabs [data-gwh3-tab]')].map(b => b.getAttribute('data-gwh3-tab')),
      tiles: document.querySelectorAll('#gwh3PickGrid .gwh3-tile').length,
      links: [...document.querySelectorAll('#gwh3PickGrid a[href]')].map(a => a.href)
    }));
    check(picks.shown && picks.title === 'Picked from 8 of our sites' && picks.tiles === 4, `${tag}: «Picked from 8 of our sites», 4 products at a time (owner 6/12/2026, idea A)`, JSON.stringify({ title: picks.title, tiles: picks.tiles }));
    // Owner, 6/12/2026 (idea A): the products stand where the seasonal card was. On the PC beside the search, all 4 on the
    // first screen; on the phone under the search, and the search itself stays on the first screen.
    const place = await page.evaluate(() => {
      const r = el => el.getBoundingClientRect();
      const search = r(document.getElementById('hubSearchInput')), box = r(document.getElementById('gwh3Picks'));
      const tiles = [...document.querySelectorAll('#gwh3PickGrid .gwh3-tile')].map(r);
      const strip = document.querySelector('#gwh2Campaigns .gwh2-strip');
      return { searchTop: Math.round(search.top), headingTop: Math.round(r(document.querySelector('.hero-copy h1')).top), boxHeadTop: Math.round(r(document.querySelector('.gwh3-hero-picks-head')).top), searchBottom: Math.round(search.bottom), searchRight: Math.round(r(document.querySelector('.hero-copy')).right), boxTop: Math.round(box.top), boxLeft: Math.round(box.left),
        lastTileBottom: Math.round(Math.max(...tiles.map(x => x.bottom))), firstTileTop: Math.round(tiles[0] ? tiles[0].top : 99999), stripTop: strip ? Math.round(r(strip).top) : -1, boxBottom: Math.round(box.bottom), h: window.innerHeight,
        popularTop: Math.round(r(document.querySelector('.gwh2-popular')).top),
        once: document.querySelectorAll('#gwh3Picks').length, oldSection: !!document.querySelector('section.gwh3-picks'), video: !!document.querySelector('video') };
    });
    if (vp.isMobile) check(place.searchBottom <= place.h && place.boxTop >= place.searchBottom, `${tag}: on the phone the products come under the search, and the search stays on the first screen`, JSON.stringify(place));
    // Owner, 7/12/2026 (Option B): on the phone the products come right under the search buttons, before «Popular», and
    // the first row of products is on the first screen.
    if (vp.isMobile) check(place.boxTop < place.popularTop && place.firstTileTop < place.h, `${tag}: on the phone «Picked from» comes before «Popular», with products on the first screen (Option B)`, JSON.stringify(place));
    else check(place.boxLeft >= place.searchRight && place.boxTop < place.h && place.lastTileBottom <= place.h, `${tag}: on the PC the 4 products stand beside the search, all on the first screen`, JSON.stringify(place));
    // 7/12/2026 (ΤΩΡΑ/ΜΕΤΑ photos): the text and the search start at the top beside the products, not centred lower down.
    if (!vp.isMobile) check(Math.abs(place.headingTop - place.boxHeadTop) <= 40, `${tag}: on the PC the title and the search start at the top, level with «Picked from»`, JSON.stringify(place));
    // Owner, 7/12/2026: on the PC the season card stands in the left column, its bottom level with the «+ Save» buttons of the
    // second row (also after a page turn); on the phone it is the line under the products, as before.
    if (vp.isMobile) check(place.once === 1 && !place.oldSection && place.stripTop >= place.boxBottom && !place.video, `${tag}: the picks once, the season strip under them, no video`, JSON.stringify(place));
    else {
      const level = async () => page.evaluate(() => {
        const saves = [...document.querySelectorAll('#gwh3PickGrid .gwh3-save')].map(b => b.getBoundingClientRect().bottom);
        const card = document.querySelector('#gwh2Campaigns .gwh2-strip');
        const r = card ? card.getBoundingClientRect() : null;
        const B = s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().bottom) : -1; };
        return { dbg: { aside: B('#gwh3Picks'), grid: B('#gwh3PickGrid'), row: B('.gwh2-top-grid'), copy: B('.hero-copy'), tiles: [...document.querySelectorAll('#gwh3PickGrid .gwh3-tile')].map(x => Math.round(x.getBoundingClientRect().bottom)), last: [...(document.querySelector('#gwh3PickGrid .gwh3-tile:last-child') || document.body).children].map(c => c.className + ':' + Math.round(c.getBoundingClientRect().bottom)).join(' ') }, saveBottom: saves.length ? Math.round(Math.max(...saves)) : -1, cardBottom: r ? Math.round(r.bottom) : -1, cardRight: r ? Math.round(r.right) : -1, boxLeft: Math.round(document.getElementById('gwh3Picks').getBoundingClientRect().left), guides: [...document.querySelectorAll('#gwh2Campaigns .gwh2-strip-guides a')].map(a => a.getAttribute('href')) };
      });
      const lv = await level();
      check(place.once === 1 && !place.oldSection && !place.video && lv.cardRight <= lv.boxLeft && Math.abs(lv.cardBottom - lv.saveBottom) <= 2, `${tag}: the season card in the left column, its bottom level with «+ Save» of the second row (owner 7/12/2026)`, JSON.stringify(lv));
      await page.click('#gwh3PickPager [data-gwh3-page="1"]').catch(() => {});
      await page.waitForTimeout(300);
      const lv2 = await level();
      check(Math.abs(lv2.cardBottom - lv2.saveBottom) <= 2, `${tag}: still level after the next page of products`, JSON.stringify(lv2));
      await page.click('#gwh3PickPager [data-gwh3-page="-1"]').catch(() => {});
    }
    const pager = await page.evaluate(() => ({ shown: !document.getElementById('gwh3PickPager').hidden, count: (document.querySelector('#gwh3PickPager .gwh2-slide-count') || {}).textContent || '' }));
    check(pager.shown && pager.count === '1 / 4', `${tag}: arrows under the products, "1 / 4"`, JSON.stringify(pager));
    const first4 = await page.$$eval('#gwh3PickGrid .gwh3-tile', els => els.map(e => e.getAttribute('data-gwh3-key')).join(','));
    check(first4 === 'tgw:500,cgw:502,hgw:504,pgw:506', `${tag}: "All" starts with one product of each Gear World`, first4);
    await page.click('#gwh3PickPager [data-gwh3-page="1"]');
    const next4 = await page.$$eval('#gwh3PickGrid .gwh3-tile', els => els.map(e => e.getAttribute('data-gwh3-key')).join(','));
    check(next4 === 'kgw:508,sgw:510,agw:512,zgw:514', `${tag}: the arrow shows the next 4`, next4);
    await page.click('#gwh3PickPager [data-gwh3-page="-1"]');
    const back4 = await page.$$eval('#gwh3PickGrid .gwh3-tile', els => els.map(e => e.getAttribute('data-gwh3-key')).join(','));
    check(back4 === first4, `${tag}: the back arrow shows the first 4 again`, back4);
    check(picks.tabs.join(',') === 'all,tgw,cgw,hgw,pgw,kgw,sgw,agw,zgw', `${tag}: a tab for each Gear World`, picks.tabs.join(','));
    check(picks.links.length > 0 && picks.links.every(h => /^https:\/\/[a-z]+gearworld\.com\/product\/test-\d+$/.test(h)), `${tag}: every card opens the product's page on its Gear World site, never /out/ or a retailer`, picks.links[0] || '');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(shotsDir, `look-${vp.name}-home-first.png`) });
    await page.click('#gwh3PickTabs [data-gwh3-tab="tgw"]');
    const tgw = await page.$$eval('#gwh3PickGrid .gwh3-tile', els => els.map(e => e.getAttribute('data-gwh3-key')));
    check(tgw.join(',') === 'tgw:500,tgw:501', `${tag}: a Gear World's tab shows its products`, tgw.join(','));
    await page.click('#gwh3PickGrid [data-gwh3-save="tgw:500"]');
    const saved = await page.evaluate(() => {
      const b = document.querySelector('[data-gwh3-save="tgw:500"]');
      return { pressed: b.getAttribute('aria-pressed'), text: b.textContent, count: document.querySelector('[data-gwh3-count]').textContent, store: localStorage.getItem('gwh-my-list') || '', cookie: document.cookie };
    });
    check(saved.pressed === 'true' && saved.text === '✓ Saved' && saved.count === '1', `${tag}: "+ Save" becomes "✓ Saved" and My list counts 1`, JSON.stringify({ pressed: saved.pressed, text: saved.text, count: saved.count }));
    check(saved.store.includes('"site":"tgw","id":"500"') && !saved.cookie.includes('my-list'), `${tag}: kept in this browser (localStorage), never a cookie`);
    await page.fill('#hubSearchInput', 'drill');
    await page.press('#hubSearchInput', 'Enter');
    await page.locator('#hubSearchResults .gwh3-card').first().waitFor({ timeout: 5000 }).catch(() => {});
    const res = await page.evaluate(() => {
      const c = document.querySelector('#hubSearchResults .gwh3-card');
      return c ? { view: c.querySelector('.gwh3-view').href, checked: (c.querySelector('.gwh3-checked') || {}).textContent || '', save: c.querySelector('.gwh3-save').textContent, ship: Boolean(c.querySelector('.gwh-search-ship')), flow: getComputedStyle(document.getElementById('hubSearchResults')).position } : null;
    });
    check(res && /^https:\/\/constructiongearworld\.com\/product\/test-\d+$/.test(res.view) && res.checked === 'Price checked 27 Nov 2026' && res.save === '+ Save' && res.ship && res.flow === 'static',
      `${tag}: a search card opens the site's product page, says "Price checked", has "+ Save" and the delivery line; the results sit in the page`, JSON.stringify(res));
    const outLinks = await page.$$eval('a[href]', els => els.map(a => a.getAttribute('href')).filter(h => /\/(out|go)\//.test(h)));
    check(outLinks.length === 0, `${tag}: no /out/ or /go/ link anywhere (the Hub has no affiliate links)`, outLinks.join(' '));
    // Owner, 6 Dec 2026: "first I want the white to show": light for everyone, nothing saved until the visitor chooses.
    const colours = () => page.evaluate(() => ({ attr: document.documentElement.getAttribute('data-theme'), saved: localStorage.getItem('gwh-theme'), bg: getComputedStyle(document.body).backgroundColor, meta: document.querySelector('meta[name="theme-color"]').content, light: (document.querySelector('[data-gwh3-theme="light"]') || {}).getAttribute ? document.querySelector('[data-gwh3-theme="light"]').getAttribute('aria-checked') : '' }));
    const first = await colours();
    check(first.attr === 'light' && first.saved === null && first.bg === 'rgb(244, 246, 250)' && first.meta === '#f4f6fa' && first.light === 'true', `${tag}: the page opens light (white) first, nothing saved`, JSON.stringify(first));
    await page.screenshot({ path: join(shotsDir, `look-${vp.name}-search-light.png`) });
    await page.click('#gwh3SettingsBtn');
    await page.click('[data-gwh3-theme="dark"]');
    const dark = await colours();
    check(dark.attr === null && dark.saved === 'dark' && dark.bg === 'rgb(8, 17, 31)' && dark.meta === '#08111f' && dark.light === 'false', `${tag}: Settings → Dark makes the page dark`, JSON.stringify(dark));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(300);
    const darkKept = await colours();
    check(darkKept.attr === null && darkKept.light === 'false', `${tag}: the dark colours stay after a reload (theme.js)`, JSON.stringify(darkKept));
    await page.screenshot({ path: join(shotsDir, `look-${vp.name}-home-dark.png`) });
    await page.click('#gwh3SettingsBtn');
    await page.click('[data-gwh3-theme="light"]');
    const light = await colours();
    check(light.attr === 'light' && light.saved === 'light' && light.bg === 'rgb(244, 246, 250)' && light.meta === '#f4f6fa', `${tag}: Settings → Light makes the page light again`, JSON.stringify(light));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(300);
    const kept = await page.evaluate(() => ({ attr: document.documentElement.getAttribute('data-theme'), checked: (document.querySelector('[data-gwh3-theme="light"]') || {}).getAttribute ? document.querySelector('[data-gwh3-theme="light"]').getAttribute('aria-checked') : '', overflow: document.documentElement.scrollWidth - window.innerWidth }));
    check(kept.attr === 'light' && kept.checked === 'true', `${tag}: the light colours stay after a reload (theme.js)`, JSON.stringify(kept));
    check(kept.overflow <= 1, `${tag}: no sideways scrolling in the new header`, `${kept.overflow}px`);
    // On the PC the buttons of «Picked from» are 38 px (owner, 7/12/2026); everywhere else, and on the phone, 44 px.
    const small = await page.$$eval('header button, .gwh3-card button, .gwh3-pick-tabs button', (els, touch) => els.filter(e => e.offsetParent && e.getBoundingClientRect().height < (!touch && e.closest('#gwh3Picks') && !e.closest('.gwh3-pick-tabs') ? 37.5 : 44)).map(e => e.textContent.trim().slice(0, 20)), Boolean(vp.isMobile));
    check(small.length === 0, `${tag}: the new buttons are at least 44 px tall (38 px in «Picked from» on the PC)`, small.join(', '));
    await page.locator('#gwh3PickGrid .gwh3-tile').first().waitFor({ timeout: 5000 }).catch(() => {});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(shotsDir, `look-${vp.name}-home-light.png`) });
    await page.goto(base + '/my-list/', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const list = await page.evaluate(() => ({ cards: document.querySelectorAll('#gwh3List .gwh3-card').length, link: (document.querySelector('#gwh3List .gwh3-view') || {}).href || '', meta: (document.querySelector('#gwh3List .gwh3-card-meta') || {}).textContent || '', summary: document.getElementById('gwh3ListSummary').textContent, theme: document.documentElement.getAttribute('data-theme'), robots: (document.querySelector('meta[name="robots"]') || {}).content || '' }));
    check(list.cards === 1 && /^https:\/\/technologygearworld\.com\/product\/test-500$/.test(list.link) && list.meta === 'Saved on Technology Gear World' && list.summary === 'Products: 1 · Retailers: 1 · Sites: 1',
      `${tag}: /my-list/ shows the saved product, its Gear World and its page`, JSON.stringify(list));
    check(list.theme === 'light' && /noindex/.test(list.robots), `${tag}: /my-list/ in the chosen colours, not in Google (noindex)`, JSON.stringify({ theme: list.theme, robots: list.robots }));
    await page.screenshot({ path: join(shotsDir, `look-${vp.name}-mylist-light.png`) });
    await page.click('#gwh3List [data-gwh3-remove]');
    const empty = await page.evaluate(() => ({ text: (document.querySelector('.gwh3-list-empty') || {}).textContent || '', count: document.querySelector('[data-gwh3-count]').hidden }));
    check(/^Your list is empty/.test(empty.text) && empty.count === true, `${tag}: "Remove" takes it off the list`, JSON.stringify(empty));
    check(errors.length === 0, `${tag}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
    await context.close();
  }

  // The cookie notice (first visit): the dock never covers it.
  for (const vp of viewports.filter(v => v.isMobile)) {
    const { context, page, errors } = await openPage(browser, vp, 'en-GB', { consent: '' });
    const notice = await page.locator('#gwhAnalyticsConsent').isVisible();
    await page.evaluate(() => window.scrollTo(0, document.getElementById('worlds').offsetTop));
    await page.waitForTimeout(300);
    check(notice, `${vp.name}: the cookie notice shows on the first visit (test set-up)`);
    check(!(await page.locator('#gwh2Dock').isVisible()), `${vp.name}: the dock stays hidden while the cookie notice is open`);
    await page.screenshot({ path: join(shotsDir, `${vp.name}-cookie-notice.png`) });
    await page.click('#gwhAnalyticsReject');
    await page.waitForTimeout(300);
    check(await page.locator('#gwh2Dock').isVisible(), `${vp.name}: the dock comes back after the cookie answer`);
    check(errors.length === 0, `${vp.name} cookie notice: no JavaScript errors`, errors.join(' | ').slice(0, 300));
    await context.close();
  }

  // "Reduce motion" on the phone: the campaign picture is there, but nothing moves at all.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-10-28T12:00:00Z'));
    await page.route('**/*', route => (new URL(route.request().url()).origin === base ? route.continue() : route.abort()));
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ strip: (document.querySelector('#gwh2Campaigns [data-gwh2-season] .gwh2-slide-title') || {}).textContent || '', video: !!document.querySelector('video'), running: document.getAnimations().filter(a => a.playState === 'running').length }));
    check(r.strip.length > 5 && !r.video && r.running === 0, 'reduce motion: the Halloween strip shows under the products and nothing moves', JSON.stringify(r));
    await page.locator('#gwh2Campaigns').screenshot({ path: join(shotsDir, 'phone-halloween-reduce-motion.png') });
    await context.close();
  }

  // The campaigns follow their dates (UK days).
  // Owner, 1/11/2026: the Christmas video from 1 November (Black Friday first in its own days).
  const days = { '2026-12-25': 'season-new-year', '2026-12-31': 'season-new-year,winter-sales', '2026-10-28': 'season-halloween', '2026-11-15': 'season-christmas,black-friday-soon', '2026-11-30': 'season-black-friday,christmas', '2026-12-10': 'season-christmas', '2027-01-05': 'winter-sales,new-year-fitness', '2027-02-20': 'all-worlds' };
  for (const [day, want] of Object.entries(days)) {
    const { context, page } = await openPage(browser, viewports[0], 'en-GB', { day });
    const seen = [];
    const n = await page.locator('[data-gwh2-slide="1"]').count() ? want.split(',').length : 1;
    for (let i = 0; i < n; i++) {
      seen.push(await page.getAttribute('.gwh2-slide', 'data-campaign'));
      if (i < n - 1) await page.click('[data-gwh2-slide="1"]');
    }
    check(seen.join(',') === want, `campaigns on ${day}`, seen.join(','));
    const pic = await page.evaluate(() => { if (document.querySelector('#gwh2Campaigns video, #gwh2Campaigns img, #gwh2Campaigns .gwh2-slide-video')) return 'video-slide'; const a = document.querySelector('#gwh2Campaigns .gwh2-art'); return a ? a.tagName.toLowerCase() + (a.classList.contains('gwh2-mosaic') ? ':mosaic' : '') : ''; });
    check(pic === '', `campaigns on ${day}: one line of text, no picture or video (owner 6/12/2026)`, pic);
    await page.waitForTimeout(2500);
    await page.locator('#gwh2Campaigns').screenshot({ path: join(shotsDir, `campaign-${day}.png`) });
    await context.close();
  }
  // The season strip under the products (owner, 6/12/2026, idea A): the season of the day first, its title and button in
  // HTML, a countdown in the Black Friday days, no picture or video, in both page colours.
  for (const [day, want, vp, opts] of [
    ['2026-10-28', 'halloween', viewports[0], {}], ['2026-11-28', 'black-friday', viewports[2], {}], ['2026-12-10', 'christmas', viewports[0], {}],
    ['2026-11-10', 'christmas', viewports[0], {}], ['2026-10-19', '', viewports[0], {}], ['2026-12-10', 'christmas', viewports[2], { dark: true }],
    ['2026-12-25', 'new-year', viewports[0], {}], ['2026-12-31', 'new-year', viewports[2], { dark: true }]
  ]) {
    const tag = `season strip ${day} ${vp.name}${opts.dark ? ' dark' : ''}`;
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
    await context.addInitScript((dark) => { try { localStorage.setItem('gwh-language', 'en-GB'); localStorage.setItem('gwh_cookie_consent', 'denied'); if (dark) localStorage.setItem('gwh-theme', 'dark'); } catch (_) { /* ignore */ } }, Boolean(opts.dark));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
    await page.route('**/*', route => (new URL(route.request().url()).origin === base ? route.continue() : route.abort()));
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const b = document.querySelector('#gwh2Campaigns [data-gwh2-season]');
      const s = document.querySelector('#gwh2Campaigns .gwh2-strip');
      const cs = s ? getComputedStyle(s) : null;
      return { shown: !!b, season: b ? (b.getAttribute('data-campaign') || '').replace('season-', '') : '', title: (b && b.querySelector('.gwh2-slide-title') || {}).textContent || '',
        count: (b && b.querySelector('[data-gwh2-count]:not([hidden])') || {}).textContent || '', media: !!document.querySelector('#gwh2Campaigns video, #gwh2Campaigns img'),
        first: s ? s.getAttribute('data-campaign') : '', bg: cs ? cs.backgroundColor : '', color: cs ? cs.color : '', theme: document.documentElement.getAttribute('data-theme') || 'dark' };
    });
    check(!info.media, `${tag}: no picture or video`, JSON.stringify(info));
    check(opts.dark ? info.theme === 'dark' && info.bg === 'rgb(19, 34, 56)' : info.theme === 'light' && info.bg === 'rgb(255, 255, 255)' && info.color === 'rgb(11, 22, 38)', `${tag}: the strip in the page colours`, JSON.stringify({ theme: info.theme, bg: info.bg, color: info.color }));
    if (!want) {
      check(!info.shown && info.first.length > 0, `${tag}: no season outside the seasons (a campaign line instead)`, JSON.stringify(info));
    } else {
      check(info.shown && info.season === want && info.first === `season-${want}` && info.title.length > 5, `${tag}: the ${want} line first, with its title`, `${info.season} "${info.title}"`);
      if (want === 'black-friday') check(/^Ends in \d+ d \d+ h \d+ min$/.test(info.count), `${tag}: countdown to 30/11 23:59`, info.count);
      else if (want === 'new-year') {
        // Owner, 6/12/2026: from 25/12 a countdown to midnight of 1 January (the visitor's own time); on 31/12 at noon, hours only.
        check(day === '2026-12-25' ? /^\d+ d \d+ h \d+ min to go$/.test(info.count) : /^\d+ h \d+ min to go$/.test(info.count), `${tag}: countdown to New Year`, info.count);
        check(info.title === 'Counting down to New Year 2027', `${tag}: the year in the title`, info.title);
        const btn = await page.evaluate(() => { const a = document.querySelector('#gwh2Campaigns [data-gwh2-season] .gwh2-btn'); return a ? `${a.getAttribute('href')} ${a.textContent.trim()}` : ''; });
        check(btn === '#worlds What are you looking for?', `${tag}: its button opens the 13 sites`, btn);
      } else check(!info.count, `${tag}: no countdown`);
    }
    await page.locator('#gwh2Campaigns').screenshot({ path: join(shotsDir, `strip-${want || 'none'}-${vp.name}${opts.dark ? '-dark' : ''}.png`) });
    check(errors.length === 0, `${tag}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
    await context.close();
  }
  // Lessons L103: a deals slide (the winter slide, the Black Friday video) speaks of the retailers' codes only while one
  // runs (hub-deals.json); without one it shows the sign-up text and button.
  for (const [day, emptyList, want] of [['2026-12-28', false, 'deals'], ['2026-12-28', true, 'signup'], ['2027-01-05', false, 'deals'], ['2027-01-05', true, 'signup'], ['2026-11-28', false, 'deals'], ['2026-11-28', true, 'signup']]) {
    const tag = `deals slide ${day}${emptyList ? ' (no deals in the list)' : ''}`;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.addInitScript(() => { try { localStorage.setItem('gwh-language', 'en-GB'); localStorage.setItem('gwh_cookie_consent', 'denied'); } catch (_) { /* ignore */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      if (emptyList && url.pathname === '/hub-deals.json') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"deals":[]}' });
      return route.continue();
    });
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(600);
    // From 25/12 the New Year line comes first (owner 6/12/2026); the winter line is the next one.
    if (day === '2026-12-28') { await page.click('#gwh2Campaigns [data-gwh2-slide="1"]'); await page.waitForTimeout(200); }
    const v = await page.evaluate(() => {
      const slide = document.querySelector('#gwh2Campaigns .gwh2-slide');
      const btn = slide && slide.querySelector('.gwh2-btn');
      return { id: slide ? slide.getAttribute('data-campaign') : '', text: ((slide && slide.querySelector('.gwh2-slide-text')) || {}).textContent || '',
        cta: btn ? btn.textContent.trim() : '', jump: btn ? btn.getAttribute('data-gwh2-jump') || '' : '' };
    });
    if (day === '2026-11-28') {
      check(v.id === 'season-black-friday' && v.cta === text(want === 'deals' ? 'bfCta' : 'soonCta', 'en-GB'), `${tag}: the Black Friday video button says "${text(want === 'deals' ? 'bfCta' : 'soonCta', 'en-GB')}"`, JSON.stringify(v));
    } else {
      const wantText = text(want === 'deals' ? 'bfText' : 'soonText', 'en-GB');
      const wantCta = text(want === 'deals' ? 'bfCta' : 'soonCta', 'en-GB');
      check(v.id === 'winter-sales' && v.text === wantText && v.cta === wantCta && v.jump === (want === 'deals' ? '#deals' : '#newsletter'), `${tag}: the winter slide says "${wantText}" with "${wantCta}"`, JSON.stringify(v));
    }
    check(errors.length === 0, `${tag}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
    await context.close();
  }
  // Lessons L176: the legal pages in the visitor's language (legal.js and public/legal/i18n). A language chosen in the
  // menu (Greek, Russian), and one from the country only (German, as the Worker names it on <html>): every block of
  // the page is the translation, or has nothing to translate (an e-mail address, a storage name, the brand).
  const LEGAL_BLOCKS = '.lg-crumbs a, .lg-crumbs > span:last-child, .lg-prose h1, .lg-prose h2, .lg-prose p, .lg-prose li, .lg-prose th, .lg-prose td > span, .lg-legal a, .lg-footer p';
  for (const [locale, how] of [['el-GR', 'chosen'], ['ru-RU', 'chosen'], ['de-DE', 'country']]) {
    const dict = JSON.parse(readFileSync(new URL(`../sites/gwh/public/legal/i18n/${locale}.json`, import.meta.url), 'utf8'));
    const values = new Set(Object.values(dict));
    const context = await browser.newContext();
    await context.addInitScript(([l, chosen]) => {
      try { if (chosen) localStorage.setItem('gwh-language', l); else localStorage.removeItem('gwh-language'); } catch (_) { /* ignore */ }
    }, [locale, how === 'chosen']);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    if (how === 'country') {
      await page.route(/\/(privacy|cookies|terms|affiliate-disclosure|contact)\/$/, async route => {
        const res = await route.fetch();
        const body = (await res.text()).replace(/<html\b/, `<html data-country-lang="${locale}"`);
        await route.fulfill({ response: res, body });
      });
    }
    for (const p of ['privacy', 'cookies', 'terms', 'affiliate-disclosure', 'contact']) {
      const tag = `legal ${p} ${locale} (${how})`;
      await page.goto(`${base}/${p}/`, { waitUntil: 'load' });
      await page.waitForSelector('.lg-lang-note', { timeout: 5000 }).catch(() => {});
      const r = await page.evaluate(B => {
        const norm = h => String(h).replace(/\s+/g, ' ').trim();
        const blocks = [];
        document.querySelectorAll(B).forEach(el => { if (!el.querySelector('button')) blocks.push(norm(el.innerHTML)); });
        return { lang: document.documentElement.lang, note: (document.querySelector('.lg-lang-note') || {}).textContent || '', title: document.title,
          blocks, labels: [...document.querySelectorAll('.lg-prose td[data-label]')].map(td => td.getAttribute('data-label')),
          button: (document.getElementById('gwhAnalyticsReset') || {}).textContent || '' };
      }, LEGAL_BLOCKS);
      check(r.lang === locale && r.note === dict['This is a translation. If it differs from the English text, the English text applies.'], `${tag}: in ${locale}, with the note that the English text applies`, `${r.lang} | ${r.note.slice(0, 50)}`);
      // The footer's year is the day's own (lgYear), the dictionary keeps the year of the English page (1 Jan 2027: 15 false failures).
      const sameYear = b => b.replace(/(<span id="lgYear">)\d{4}/, (_, x) => `${x}2026`);
      const left = r.blocks.filter(b => !values.has(b) && !values.has(sameYear(b)) && /[A-Za-z]/.test(b.replace(/<[^>]+>/g, '')) &&
        !/^(<a href="mailto:[^"]+">[^<]+<\/a>|<code>[^<]+<\/code>(, <code>[^<]+<\/code>)*|Gear <span>World<\/span> Hub)$/.test(b));
      check(left.length === 0, `${tag}: every block translated`, left.slice(0, 3).join(' | ').slice(0, 300));
      check(!/^(Privacy policy|Cookies|Terms of use|Affiliate disclosure|Contact) \|/.test(r.title) || dict[r.title.split(' | ')[0]] === r.title.split(' | ')[0], `${tag}: the title`, r.title);
      if (p === 'cookies') {
        check(r.labels.length > 0 && r.labels.every(l => values.has(l)), `${tag}: the table labels of the phone`, r.labels.slice(0, 4).join(','));
        check(r.button === dict['Reset my choice'], `${tag}: the reset button`, r.button);
      }
    }
    check(errors.length === 0, `legal ${locale}: no JavaScript errors`, errors.join(' | ').slice(0, 300));
    await context.close();
  }
  check(!asked.some(p => p.includes('gwh-hero.png')), 'the old 2.8 MB picture (gwh-hero.png) is never loaded');
  check(!asked.some(p => p === '/styles.css'), 'the old styles.css is not loaded by the new page');
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter(r => !r.ok);
const lines = [`GWH Hub V2 page check - ${new Date().toISOString()}`, `${results.length - failed.length} passed, ${failed.length} failed`, ''];
for (const r of [...failed, ...results.filter(x => x.ok)]) lines.push(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const report = lines.join('\n') + '\n';
if (outFile) writeFileSync(outFile, report);
console.log(report);
process.exit(failed.length ? 1 : 0);
