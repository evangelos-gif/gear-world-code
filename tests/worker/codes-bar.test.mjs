// Lessons L115 (owner's decision, 10 Nov 2026): the discount codes were reachable only from the footer link "Discount
// codes". Every page now has a thin bar between the masthead row (brand, Saved list, search) and the menu (nav.catbar):
// one link to /discount-codes/ with a tag icon and the number of running codes ("4 active codes", "1 active code"; a
// sale or a coupon with no code to type is an "offer"). It shows exactly when the footer link shows, for the same view
// of the visitor (lessons L107, L114): a code of a retailer that is not in the visitor's view never counts (since L151 the
// all view of every country that is not open has every retailer, with where each delivers). No
// retailer is the hero, no campaign name ("Black Friday"), no saving and no shop words, in any language. The bar is part
// of the page HTML (cached per view group, no D1 read, no JavaScript needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { createWorker } from '../../src/engine.js';
import { activePromos, ukToday } from '../../src/lib/promos.js';
import { viewFor, countryGroups, OWN_VIEW_COUNTRIES } from '../../src/lib/visibility.js';
import { codesBar, codesBarFor, codesCountText } from '../../src/pages/layout.js';
import { toString } from '../../src/lib/html.js';

const LANGS = ['de-DE', 'el-GR', 'es-ES', 'fr-FR', 'it-IT', 'nl-NL', 'pl-PL', 'pt-PT', 'ro-RO', 'ru-RU', 'sq-AL']; // pl-PL: lessons L162
const KEYS = ['Discount codes', '1 active code', '{0} active codes', '1 active offer', '{0} active offers', '{0} active codes and offers'];
const FOOTER_LINK = '<li><a href="/discount-codes/">Discount codes</a></li>';
// The bar, right after the masthead row and right before the menu. On /discount-codes/ itself it also says
// aria-current="page" (a screen reader hears that it is the page they are on); everywhere else it does not.
const BAR = /<\/div>\n {2}<a class="codes-bar" href="\/discount-codes\/"(?: aria-current="page")?>([\s\S]*?)<\/a>\n {2}<nav class="catbar" aria-label="Categories">/;
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
// The visitors of the check: [name, request.cf.country, user agent]. The 32 European countries (until L151 each could
// have a view of its own), the US (a view of its own since 14 Nov 2026, lessons L141), Canada, an unknown country and
// Google's crawler (from Germany and from the US). Google's crawlers get the UK view (src/engine.js).
const EUROPE = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'IS', 'LI', 'NO', 'CH', 'GB'];
// The countries with a view of their own since L151 (14 Nov 2026): the open countries (today the UK) and the US.
// Poland has a view of its own since 15 Nov 2026 (L157): only what delivers there, so no UK codes.
// Greece and Cyprus have a view of their own since 14 Dec 2026 (L320): only what delivers there, so no UK codes; the
// Greek view of WGW has iQueens GR's QNSFLASH10 (L290); Pets Gear World has no retailer for Cyprus: the all view (L157).
// Ireland, the Netherlands, Belgium, Germany, Austria and Spain since 15 Dec 2026 (L322): only what delivers there, so no
// UK codes, except where no retailer of the site delivers there: the all view (or the UK view, when the two are one).
const OWN_VIEW = ['GB', 'PL', 'GR', 'CY', 'IE', 'NL', 'BE', 'DE', 'AT', 'ES', 'US'];
const VIEWS = [...[...EUROPE, 'US'].map(c => [c, c, '']), ['CA', 'CA', ''], ['unknown', '', ''], ['Googlebot', 'DE', GOOGLEBOT],
  ['Googlebot US', 'US', GOOGLEBOT]];
// Who sees the bar. The codes of CGW, AGW and BGW are of retailers that deliver to the UK only (Tooled Up, My Tool
// Shed), those of GGW, HGW and KGW too (Joybuy and the other UK shops, lessons L114), and WGW's (Angel Barocco EARLYBF10
// until 21 Nov 2026, lessons L186).
//   The UK view (the UK, Google's crawlers from anywhere) has them.
//   The all view (every other country and an unknown one, lessons L151) has every retailer, so them too; each code card
//   says where its retailer delivers.
//   The US view (L141: CGW GRABO, GGW Click and Grow, HGW Kincmo, AlorAir, Mosaic Weighted Blankets, KGW Dream Pairs,
//   Kaiya Baby, Diecast Models Wholesale; AGW since Priority A, L234: Rexing) has none of them: no bar.
const seeing = (except = []) => Object.fromEntries(VIEWS.map(([name]) => [name, !except.includes(name)]));
const NEW_OPEN = ['IE', 'NL', 'BE', 'DE', 'AT', 'ES'];
const OWN = ['US', 'PL', 'GR', 'CY', ...NEW_OPEN];
const but = c => OWN.filter(x => x !== c);
// L322: Spain on GGW, KGW and MGW and Ireland on SGW have no retailer of their own: the all view, with the codes.
// L324 (16 Dec 2026): codes of a shop of one of those countries, in that country's view only: AGW the US (AutoPartsToys US
// CHRISTMAS5), HGW Germany (NORMA24 DE, not Austria: `countries`), MGW Greece (Notino GR, TOBROS GR), WGW Greece (Notino GR
// and iQueens GR).
// L330 (17 Dec 2026): TGW in Germany, Austria, Belgium, Spain and the Netherlands (ESR DE MRCH20, where it delivers), ZGW
// and KGW in the US (Bonne et Filou XMAS26, Dream Pairs BLC008).
// 22 Dec 2026 (offer #167, «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 22/12: 167»): SGW in Germany (AsVIVA DE NEUSTART, from 28 Dec 2026).
const ESR = ['DE', 'AT', 'BE', 'ES', 'NL'];
const SHOWN = { CGW: seeing(OWN), AGW: seeing(but('US')), BGW: seeing(OWN), GGW: seeing(but('ES')), HGW: seeing(OWN.filter(c => !['US', 'DE'].includes(c))),
  KGW: seeing(OWN.filter(c => !['ES', 'US', 'GR'].includes(c))), WGW: seeing(['PL', 'CY', ...NEW_OPEN]), TGW: seeing(OWN.filter(c => !ESR.includes(c))),
  PGW: seeing(OWN), MGW: seeing(OWN.filter(c => !['ES', 'GR'].includes(c))), SGW: seeing(OWN.filter(c => !['IE', 'DE'].includes(c))), ZGW: seeing(['PL', 'GR', ...NEW_OPEN]) };
// The views of their own with codes of their own (L324, L330): [site, country].
const OWN_CODES = [['AGW', 'US'], ['HGW', 'DE'], ['HGW', 'US'], ['MGW', 'GR'], ['WGW', 'GR'], ['WGW', 'US'], ...ESR.map(c => ['TGW', c]), ['ZGW', 'US'], ['KGW', 'US'], ['SGW', 'DE'], ['KGW', 'GR']];
// MGW since 1 Dec 2026: Weird Fish UK's XMAS20 (a UK retailer, so the UK view and the all view, not Poland or the US).
// How many view groups each site has: gb, all, pl, and us where a retailer ships to the US; and one for the countries
// that speak the language of a feed (L165: CGW Reidl in German for DE and AT, AGW VEVOR in Dutch for NL and BE).
// HGW: +5 language views from 17 Nov 2026 (Westwing NL, DE, FR, IT, ES, chat 9, L165); GGW: +1 (Tuinmeubelwereld NL, chat 9).
// TGW 5 since 18 Nov 2026: refurbed NL in Dutch (L194). Since 19 Nov 2026 the Linkwise shops in Greek (L199): Greece and
// Cyprus on WGW and KGW (two groups, some shops deliver only to Greece), both in one group on GGW, Greece only on HGW.
// bol.com (L204, Dutch names, the Netherlands and Belgium only): one more group, Belgium (CGW, KGW, WGW) or the Netherlands
// and Belgium (GGW); AGW already had them for VEVOR, HGW shows bol.com in the Netherlands only (its limit of 10 groups).
// The NL/BE-only line of bol.com on TGW, BGW and PGW too (review of 6954a135, none listed there): TGW had that group for
// refurbed NL; BGW and PGW one more (the Netherlands and Belgium in Dutch).
// AGW, BGW and TGW +2 since 21 Nov 2026 (L209): the Greek Linkwise shops, one view for Greece and one for Cyprus.
// Priority A since 28 Nov 2026 (L234, sites/_shared/wave-a.js): Rexing US, a shop of the US only on AGW, so the US has a
// view of its own there too: AGW 7. The other lines of Priority A make no new group.
// «Λείπουν 28-11» (L247, sites/_shared/wave-c.js): FRP Moto US, the first US-only shop of BGW, gives the US a view of its
// own there too: BGW 7, without the codes (as the US view of the other sites).
// Priority B of «Λείπουν 28-11» (L248, sites/_shared/wave-c.js WAVE_C_B): the feeds in German, Dutch, French, Spanish and
// Polish of one country split the groups of their language by country: CGW 8 (Wixx Coatings DE parts Germany from Austria,
// Gereedschapspecialist and Verfuitverkoop the Netherlands from Belgium), AGW 9 (Tirendo BE and ES), BGW 8 (MKC Moto DE),
// GGW 8 (Gabiona DE and AT), KGW 10, TGW 10, PGW 9 (Ubisoft's five stores); HGW stays at its 10, WGW's lines wait (L193).
// «Αχρησιμοποίητα 29-11» (L253, sites/_shared/wave-d.js): Chromeburner NL in Dutch splits the Netherlands from Belgium and
// Alpinestars DE in German Germany from Austria on BGW (10), Valhalla Board Games NL the Netherlands from Belgium on PGW (10);
// the other lines of the wave join groups that were there.
// Wave E (1 Dec 2026, L259): AGW 10 with pneucity.com PT in Portuguese, GGW 9 with Rasendoktor DE (Germany apart from Austria).
// CGW 9 and GGW 10 since wave G (3 Dec 2026, L267): Vevor FR, in French, for France only, gives each a French view.
// AGW 11 since wave J3 (L288, 11 Dec 2026): ATP Autoteile DE gives Germany a German view of its own.
// CGW 10, HGW 11 and PGW 11 since 14 Dec 2026 (L320): Greece and Cyprus are open, each a view of its own where a
// retailer delivers there (in one group where the same ones deliver to both: CGW, GGW, PGW).
// BGW 12 since wave L1 (L393, 29 Dec 2026): moto-tyres.ie gives Ireland a view of its own.
const GROUPS = { CGW: 9, AGW: 13, BGW: 12, GGW: 10, HGW: 14, KGW: 11, WGW: 13, TGW: 13, PGW: 13, MGW: 12, SGW: 12, ZGW: 10 };
// L322 (15 Dec 2026): the six new open countries take the place of their language views and add their own.
// WGW 13 with wave K1 (15 Dec 2026, L288): Ventis NL (the Netherlands only) and bruno banani DE (Germany only) split
// NL from BE and DE from AT (limit 20, src/lib/visibility.js).
// SGW 12 since wave J (9 Dec 2026, L288): Austria (Gigasport, German) and Finland (FitBalance, Trainershop, Finnish).
// What the bar says in the UK view while the codes of the config run (promos/promos.js, 10 Nov 2026).
// BGW 6 since 19 Nov 2026: Tooled Up's 2 and iHoverboard's 4 (BF8%, 12%H1Q4, 15%iK1S, F7Ultra100, lessons L196).
const WORDS = {
  CGW: ['{0} active codes', '6'], GGW: ['{0} active codes', '5'], AGW: ['{0} active codes', '3'], BGW: ['{0} active codes', '6'],
  HGW: ['{0} active codes and offers', '6'], KGW: ['{0} active codes and offers', '5'], WGW: ['{0} active codes and offers', '4'],
  TGW: ['{0} active offers', '3'], PGW: ['{0} active offers', '2'], MGW: ['{0} active codes', '2'], SGW: ['1 active code', ''],
  ZGW: ['{0} active codes', '5']
};
// 16 Dec 2026 (L324): KGW 5 with MojoFun MOJO15, WGW 4 with VO SALE15 (from Boxing Day; the copies here run today).
// 11 Dec 2026 (owner's «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 11/12: 63,64»): ZGW 3 with Petlibro UK PLAFF18 and PLAFF20 (until 25 Dec).
// 8 Dec 2026 (owner's «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 8/12»): HGW 6 with Ecovacs ROBOT5, MGW 2 with Jowissa 1212, SGW 1 (Olight 10TORCH),
// ZGW 1 (Omlet JOLLY10).
// 1 Dec 2026: KGW 4 with PlayPress PLAY10 (its Joybuy offers and one code), MGW 1 with Weird Fish XMAS20.
const NO_CODES = ['VGW'];
// A view with one code more than the UK view (L290, 9 Dec 2026): iQueens GR QNSFLASH10, a Linkwise shop of Greece only,
// in the Greek view of WGW.
// Since L320 the Greek view has only what delivers to Greece: that code alone.
// Since L324 (16 Dec 2026) WGW's Greek view has 3 (QNSFLASH10, Notino GR CHRISTMAS, iQueens GR 10QNSOFF), MGW's 2 (Notino GR,
// TOBROS GR), HGW's German view 2 (NORMA24 DE) and AGW's US view 1 (AutoPartsToys US).
// Since L335 (18 Dec 2026) the UK view (and Google's crawlers, which get it) has one code more on HGW (Bensons for Beds
// MATTS10) and on MGW (EMP UK BOXINGDAY20): codes for the UK only, never in the all view, an unknown country included.
const UK_ONLY = n => ({ GB: n, Googlebot: n, 'Googlebot US': n });
// Since L346 (21 Dec 2026) WGW's Greek view has 4: Parabita GR FREE, a Linkwise shop of Greece only, too.
// Since L372 (24 Dec 2026): AliExpress UK's six Boxing Day codes in the UK view of every site, Bensons' two and one more
// night (HGW), Kaiia the Label's two (WGW), EMP UK's two and Jowissa's (MGW), Spartoo GR's in the Greek view of MGW, WGW and
// KGW, and 365Rider DE's in the German view of SGW. VGW has only the six of AliExpress UK (NO_CODES below).
const CODES = n => ['{0} active codes', String(n)];
const BOTH = n => ['{0} active codes and offers', String(n)];
const ONE = ['1 active code', ''];
const WORDS_IN = {
  CGW: UK_ONLY(CODES(12)), GGW: UK_ONLY(CODES(11)), BGW: UK_ONLY(CODES(12)),
  WGW: { GR: CODES(5), US: CODES(2), ...UK_ONLY(BOTH(12)) }, MGW: { GR: CODES(3), ...UK_ONLY(CODES(12)) },
  // L383 (27 Dec 2026): ARIEL Bath US NEWYEAR5, the first code of HGW's US view.
  // 28 Dec 2026 (offers #215): AutoPartsToys US NEWYEAR5, the second code of AGW's US view.
  // 30 Dec 2026 (offers #135, #216, #218): Easylife in HGW's UK view, Sunber and Klaiyi in WGW's US view.
  HGW: { DE: CODES(3), US: ONE, ...UK_ONLY(BOTH(17)) }, AGW: { US: CODES(2), ...UK_ONLY(CODES(9)) },
  // 31 Dec 2026 (L406, offers #231, #232, #241, #242): ESR DE's two in its 5 countries, Petlibro UK's two in ZGW's UK view.
  TGW: { ...Object.fromEntries(ESR.map(c => [c, CODES(3)])), ...UK_ONLY(BOTH(9)) }, PGW: UK_ONLY(BOTH(8)),
  ZGW: { US: ONE, ...UK_ONLY(CODES(11)) }, KGW: { US: ONE, GR: ONE, ...UK_ONLY(BOTH(11)) },
  SGW: { DE: CODES(2), ...UK_ONLY(CODES(7)) }
};

// All 13 site configs, by code, with their folder.
async function allSites() {
  const out = {};
  for (const dir of readdirSync('sites').sort()) {
    const file = `sites/${dir}/site.config.js`;
    if (!existsSync(file) || !existsSync(`sites/${dir}/public/assets/i18n`)) continue;
    const site = (await import(pathToFileURL(file).href)).default;
    out[site.code] = { dir, site };
  }
  return out;
}

// The engine reads the real clock for the codes, so the test copies run around today.
const UK_DAY = ukToday();
const dayFrom = n => { const d = new Date(`${UK_DAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// An end moment on the last day (L290: iQueens GR) goes too, so the copies run all day.
const runningToday = site => ({ ...site, promos: site.promos.map(p => ({ ...p, start: dayFrom(-1), end: dayFrom(5), until: undefined, from: undefined })) });
const endedYesterday = site => ({ ...site, promos: site.promos.map(p => ({ ...p, start: dayFrom(-9), end: dayFrom(-1) })) });

// A database with no rows (pages that read nothing), and one with the test products of the site (src/ reads it as D1).
function memoryDb() {
  const rows = [];
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => { rows.push({ sql, args }); return { meta: {} }; }, first: async () => null, all: async () => ({ results: [] }) });
  return { rows, prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.all())) };
}
function seededDb(dir, site) {
  const db = new DatabaseSync(':memory:');
  const legacy = site.database && site.database.layout === 'legacy';
  db.exec(readFileSync(legacy ? 'tests/fixtures/ggw-legacy-schema.sql' : `sites/${dir}/migrations/0001_init.sql`, 'utf8'));
  db.exec(readFileSync(`tests/fixtures/${dir}-seed.sql`, 'utf8'));
  const asked = [];
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    all: async () => { asked.push(text); return { results: db.prepare(text).all(...args).map(r => ({ ...r })) }; },
    first: async () => { asked.push(text); const r = db.prepare(text).get(...args); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: 0 } })
  });
  return { asked, prepare: text => stmt(text), batch: async list => Promise.all(list.map(s => s.all())) };
}
const FX_FETCH = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } });

function visitor(site) {
  const worker = createWorker(site);
  return async (path, env, country = '', ua = '') => {
    const req = new Request(`https://${site.domain}${path}`, { headers: { 'User-Agent': ua || 'Mozilla/5.0 test' } });
    if (country) Object.defineProperty(req, 'cf', { value: { country } });
    const r = await worker.fetch(req, env, { waitUntil: p => p });
    return { status: r.status, html: await r.text() };
  };
}
const barOf = html => (html.match(BAR) || [])[1] || '';

test('L115, L151: every view group of the sites with codes: the UK view and the all view have the codes, the US view (L141) none', async () => {
  // The list of the check is the engine's list of countries with a view of their own.
  assert.deepEqual([...OWN_VIEW].sort(), [...OWN_VIEW_COUNTRIES].sort(), 'the countries of the check');
  const sites = await allSites();
  for (const [code, want] of Object.entries(SHOWN)) {
    const site = runningToday(sites[code].site);
    const { home, all, list } = countryGroups(site);
    assert.equal(list.length, GROUPS[code], `${code}: view groups ${list.map(g => g.id).join(', ')}`);
    // SGW (codes since 8 Dec 2026), and GGW, KGW, ZGW (L322: their Dutch and German feeds went to their own countries' views): every
    // retailer of the UK view is in the all view too, so the two are one group.
    if (!['SGW', 'GGW', 'KGW', 'ZGW'].includes(code)) assert.notEqual(all, home, `${code}: the all view is a copy of its own (the UK view hides some retailers)`);
    for (const g of list) {
      const codes = activePromos(site, Date.now(), viewFor(site, g === all ? 'CA' : g.countries[0])).length;
      const has = g === home || g === all || Boolean(g.language) || OWN_CODES.some(([s, c]) => s === code && g.countries.includes(c));
      assert.equal(codes > 0, has, `${code} ${g.id}: ${codes} codes`);
      for (const c of g.countries) assert.equal(want[c], has, `${code} ${g.id} ${c}: expected ${has ? 'the bar' : 'no bar'}`);
    }
    // By name: France, Italy, Switzerland and Denmark (not open) are in the all view (L151), or in the all view plus the
    // feeds in their language (L165), with the codes.
    const allLike = [all.id, home.id, ...list.filter(g => g.language).map(g => g.id)];
    for (const c of ['FR', 'IT', 'CH', 'DK']) assert.ok(allLike.includes(viewFor(site, c).group) && want[c], `${code} ${c}: the all view, the codes`);
    // The US (lessons L141): a view of its own where a retailer ships there (CGW GRABO, the US shops of GGW, HGW, KGW, WGW, TGW, PGW).
    const usOwn = ['CGW', 'GGW', 'HGW', 'KGW', 'WGW', 'TGW', 'PGW', 'AGW', 'BGW', 'MGW', 'SGW', 'ZGW'].includes(code);
    assert.equal(viewFor(site, 'US').group !== home.id, usOwn, `${code} US: ${usOwn ? 'a view of its own' : 'the UK view'}`);
    const usCodes = OWN_CODES.some(([s, c]) => s === code && c === 'US');
    assert.equal(want.US, !usOwn || usCodes, `${code} US: ${usCodes ? 'its own codes' : usOwn ? 'no codes' : 'the codes of the UK view'}`);
  }
});

test('L115: the bar shows exactly when the footer link shows, per view (all 32 European countries, US, Canada, unknown, Googlebot), on the 9 sites with codes', async () => {
  const sites = await allSites();
  for (const [code, want] of Object.entries(SHOWN)) {
    const site = runningToday(sites[code].site);
    assert.ok(site.promos.length > 0, `${code}: has codes`);
    const get = visitor(site);
    const env = { DB: memoryDb(), CLICK_LOG: 'off', FX_FETCH };
    for (const [name, country, ua] of VIEWS) {
      // The same rule as the codes pages: the codes of the visitor's view (Google's crawler = the UK).
      const inView = activePromos(site, Date.now(), viewFor(site, ua ? 'GB' : country));
      assert.equal(inView.length > 0, want[name], `${code} ${name}: codes in the view`);
      for (const path of ['/', '/about/', '/discount-codes/', '/this-page-does-not-exist/']) {
        const { html } = await get(path, env, country, ua);
        const bar = barOf(html);
        assert.equal(Boolean(bar), want[name], `${code} ${name} ${path}: bar`);
        assert.equal(html.includes(FOOTER_LINK), want[name], `${code} ${name} ${path}: footer link`);
        assert.equal((html.match(/class="codes-bar"/g) || []).length, want[name] ? 1 : 0, `${code} ${name} ${path}: one bar at most, in its place`);
        assert.equal(/<body class="[^"]*" data-codes>/.test(html), want[name], `${code} ${name} ${path}: <body data-codes> with the bar only`);
        if (!bar) continue;
        // The number is the codes of this view, in the words of their kind.
        const [key, n] = (WORDS_IN[code] && WORDS_IN[code][name]) || WORDS[code];
        assert.equal(String(inView.length), n || '1', `${code} ${name}: count`);
        assert.ok(bar.includes(`<span class="codes-count"><span data-i18n="${key}"${n ? ` data-i18n-0="${n}"` : ''}>${key.replace('{0}', n)}</span></span>`), `${code} ${name} ${path}: "${key.replace('{0}', n)}"`);
      }
    }
  }
});

test('L115: no bar on the sites without codes, nor on a site whose codes have ended', async () => {
  const sites = await allSites();
  assert.deepEqual(Object.keys(sites).filter(c => !(c in SHOWN)).sort(), [...NO_CODES].sort(), 'the 13 sites are 12 with codes and 1 without');
  // VGW since L372: only AliExpress UK's six codes, for the UK view, 25-28 Dec 2026 (offers-2412.test.mjs); here without them.
  const cases = NO_CODES.map(c => [c, { ...sites[c].site, promos: sites[c].site.promos.filter(p => p.retailer !== 'AliExpress UK') }]);
  // VGW has none (MGW has Weird Fish XMAS20 since 1 Dec 2026, SGW and ZGW codes since 8 Dec 2026) (TGW's Joy Day ended on 31 Oct 2026; its Black Friday coupons are in SHOWN, L187).
  for (const [code, site] of cases) assert.ok(site.promos.every(p => p.end < '2026-11-10'), `${code}: nothing runs from 10 Nov 2026`);
  cases.push(['CGW ended', endedYesterday(sites.CGW.site)], ['HGW ended', endedYesterday(sites.HGW.site)]);
  for (const [code, site] of cases) {
    assert.equal(activePromos(site).length, 0, `${code}: no code runs today`);
    assert.equal(toString(codesBar(site)), '', `${code}: codesBar() is empty`);
    const get = visitor(site);
    const env = { DB: memoryDb(), CLICK_LOG: 'off', FX_FETCH };
    for (const [name, country, ua] of VIEWS) {
      for (const path of ['/', '/about/', '/this-page-does-not-exist/']) {
        const { html } = await get(path, env, country, ua);
        assert.ok(!/codes-bar|data-codes\b/.test(html), `${code} ${name} ${path}: no bar`);
        assert.ok(!html.includes(FOOTER_LINK), `${code} ${name} ${path}: no footer link`);
      }
    }
  }
});

test('L115: the bar sits between the masthead row and the menu: one plain link that works without JavaScript (snapshot)', async () => {
  const sites = await allSites();
  for (const [code, key, n] of [['CGW', '{0} active codes', '12'], ['HGW', '{0} active codes and offers', '17'], ['WGW', '{0} active codes and offers', '12']]) {
    // The UK view, with the UK-only codes (L335, L372).
    const site = runningToday(sites[code].site);
    const { html } = await visitor(site)('/about/', { DB: memoryDb(), CLICK_LOG: 'off', FX_FETCH }, 'GB');
    const v = encodeURIComponent(site.assetVersion);
    const text = key.replace('{0}', n);
    const want = `<div class="wrap masthead-row">
    <a class="brand" href="/" aria-label="${site.name.replace(/'/g, '&#39;')} home" translate="no">`;
    assert.ok(html.includes(want), `${code}: the masthead row`);
    const nav = '<nav class="catbar" aria-label="Categories">';
    const head = html.slice(html.indexOf('<div class="wrap masthead-row">'), html.indexOf(nav) + nav.length);
    assert.ok(head.endsWith(`</form>
  </div>
  <a class="codes-bar" href="/discount-codes/">
    <span class="wrap codes-row"><svg class="icon codes-icon" aria-hidden="true" focusable="false"><use href="/assets/icons.svg?v=${v}#tag"></use></svg><span class="codes-word">Discount codes</span> <span class="codes-count"><span data-i18n="${key}"${n ? ` data-i18n-0="${n}"` : ''}>${text}</span></span><svg class="icon codes-chevron" aria-hidden="true" focusable="false"><use href="/assets/icons.svg?v=${v}#chevron"></use></svg></span>
  </a>
  <nav class="catbar" aria-label="Categories">`), `${code}: snapshot\n${head.slice(-900)}`);
    // Order in the header: (offer bar,) language and currency, masthead row, codes bar, menu, Hub strip.
    const at = s => html.indexOf(s);
    assert.ok(at('data-prefs') < at('masthead-row') && at('masthead-row') < at('class="codes-bar"') && at('class="codes-bar"') < at('class="catbar"') && at('class="catbar"') < at('</header>'), `${code}: order`);
    // One link, nothing hidden, nothing for a script to fill in.
    const bar = barOf(html);
    assert.ok(!/<a\b|<button\b|(?<![-\w])hidden\b|data-cart|data-copy|onclick/.test(bar), `${code}: one plain link`);
  }
  // The site script does not touch the bar: it works without JavaScript (the language only swaps its words, L24).
  for (const { dir } of Object.values(await allSites())) assert.ok(!/codes-/.test(readFileSync(`sites/${dir}/public/assets/site.js`, 'utf8')), dir);
});

test('L115: on /discount-codes/ the bar says aria-current="page" and stays a visible link; nowhere else', async () => {
  const sites = await allSites();
  for (const code of Object.keys(SHOWN)) {
    const site = runningToday(sites[code].site);
    const get = visitor(site);
    const env = { DB: memoryDb(), CLICK_LOG: 'off', FX_FETCH };
    const slug = site.promos[0].slug;
    for (const path of ['/discount-codes/', '/discount-codes/?utm_source=poster', '/', '/about/', `/discount-codes/${slug}/`, '/this-page-does-not-exist/']) {
      const { status, html } = await get(path, env, 'GB');
      const here = path.split('?')[0] === '/discount-codes/';
      assert.ok(barOf(html), `${code} ${path}: the bar (${status})`);
      const tag = (html.match(/<a class="codes-bar"[^>]*>/) || [''])[0];
      assert.equal(tag, `<a class="codes-bar" href="/discount-codes/"${here ? ' aria-current="page"' : ''}>`, `${code} ${path}: ${tag}`);
      // Still a link that works and shows: an href, nothing hidden, the same words as on every page.
      assert.ok(!/hidden|aria-hidden|tabindex|aria-disabled/.test(tag), `${code} ${path}: visible and clickable`);
      assert.equal((html.match(/aria-current="page"/g) || []).length - (html.match(/<span aria-current="page"/g) || []).length, here ? 1 : 0, `${code} ${path}: one current link at most`);
    }
  }
  // The stylesheet keeps the bar on screen on the codes page too, and marks it like the current menu link (a line under
  // it, not a colour alone).
  for (const { dir } of Object.values(sites)) {
    const css = readFileSync(`sites/${dir}/public/assets/site.css`, 'utf8');
    assert.ok(!/\.codes-bar\[aria-current[^{]*\{[^}]*(display: none|visibility: hidden|pointer-events: none)/.test(css), `${dir}: the current bar stays visible and clickable`);
    assert.match(css, /\.codes-bar\[aria-current="page"\] \{[^}]*box-shadow: inset 0 -3px 0 var\(--gold\);/, `${dir}: the current bar is underlined like the current menu link`);
  }
});

test('L115: the count says codes, offers or both; never a retailer, a code, a campaign or a saving', async () => {
  const code = (id, extra = {}) => ({ id, kind: 'code', code: 'X', ...extra });
  const sale = id => ({ id, kind: 'sale', campaign: 'Baby' });
  const coupon = id => ({ id, kind: 'coupon', off: 15, minSpend: 99 });
  const say = list => toString(codesCountText(list));
  assert.equal(say([code('a')]), '<span data-i18n="1 active code">1 active code</span>');
  assert.equal(say([code('a'), code('b'), code('c'), code('d')]), '<span data-i18n="{0} active codes" data-i18n-0="4">4 active codes</span>');
  assert.equal(say([sale('a')]), '<span data-i18n="1 active offer">1 active offer</span>');
  assert.equal(say([coupon('a')]), '<span data-i18n="1 active offer">1 active offer</span>', 'a coupon has no code to type: an offer');
  assert.equal(say([sale('a'), sale('b'), coupon('c')]), '<span data-i18n="{0} active offers" data-i18n-0="3">3 active offers</span>');
  assert.equal(say([code('a'), code('b'), sale('c')]), '<span data-i18n="{0} active codes and offers" data-i18n-0="3">3 active codes and offers</span>');
  // The bars of the real codes: neutral words only.
  const sites = await allSites();
  const BAD = /shop|cart|basket|buy now|UK retailers|save \d|\d+ ?%|price drop|was £|partner|official|trusted|black ?friday|deals?\b|sale\b|£/i;
  for (const c of Object.keys(SHOWN)) {
    const site = runningToday(sites[c].site);
    const bar = toString(codesBar(site));
    assert.ok(bar.startsWith('<a class="codes-bar" href="/discount-codes/">'), c);
    const words = bar.replace(/<[^>]*>/g, ' ') + ' ' + [...bar.matchAll(/(?:data-i18n(?:-\d+)?|aria-label|title)="([^"]*)"/g)].map(m => m[1]).join(' ');
    assert.ok(!BAD.test(words), `${c}: "${(words.match(BAD) || [])[0]}"`);
    for (const p of site.promos) {
      for (const name of [p.retailer, p.code, p.campaign, p.slug].filter(Boolean)) assert.ok(!words.includes(name) && !bar.includes(name), `${c}: no "${name}" in the bar`);
    }
  }
});

test('L115: every text of the bar is in the 143 dictionaries, with no shop, partner, saving or Black Friday words in any language', async () => {
  const BAD = new RegExp([
    'shop', 'cart', 'basket', 'buy', 'retailer', 'partner', 'official', 'trusted', 'black ?friday', 'deal', 'sale\\b', 'save', 'drop', '%', '£',
    'geschäft', 'laden', 'kauf', 'warenkorb', 'händler', 'offiziell', 'vertrauens', 'rabatt ?%',
    'κατάστημ', 'αγορ', 'καλάθι', 'συνεργ', 'επίσημ', 'αξιόπιστ', 'έκπτωση \\d',
    'tienda', 'compra', 'carrito', 'socio', 'oficial', 'confianza',
    'boutique', 'magasin', 'achat', 'achet', 'panier', 'partenai', 'officiel', 'confiance',
    'negozi', 'acquist', 'carrell', 'ufficial', 'affidabil',
    'winkel', 'koop', 'kopen', 'officieel', 'betrouwba',
    'loja', 'carrinho', 'parceir', 'confiança',
    'magazin', 'cumpăr', 'coș', 'partener', 'încredere',
    'магазин', 'покуп', 'корзин', 'партн', 'официальн', 'надёжн', 'надежн', 'пятниц',
    'dyqan', '\\bble', 'blerje', 'shport', 'zyrtar', 'besueshm'
  ].join('|'), 'i');
  const ph = s => (String(s).match(/\{\d+\}/g) || []).sort().join(',');
  for (const k of KEYS) assert.ok(!BAD.test(k), `English "${k}"`);
  const sites = await allSites();
  let n = 0;
  for (const { dir, site } of Object.values(sites)) {
    for (const lang of LANGS) {
      assert.ok(site.languages.some(l => l.code === lang), `${dir}: ${lang}`);
      const d = JSON.parse(readFileSync(`sites/${dir}/public/assets/i18n/${lang}.json`, 'utf8'));
      for (const k of KEYS) {
        assert.ok(typeof d[k] === 'string' && d[k].trim(), `${dir}/${lang}: "${k}"`);
        assert.equal(ph(d[k]), ph(k), `${dir}/${lang}: "${k}" keeps its placeholder`);
        assert.ok(!BAD.test(d[k]), `${dir}/${lang}: "${k}" => "${d[k]}"`);
        if (k.startsWith('1 ')) assert.match(d[k], /\b1\b/, `${dir}/${lang}: "${k}" says one`);
      }
      n++;
    }
  }
  assert.equal(n, 143);
  // The same words on every site (one bar for the whole network).
  for (const lang of LANGS) {
    const ref = JSON.parse(readFileSync(`sites/tgw/public/assets/i18n/${lang}.json`, 'utf8'));
    for (const { dir } of Object.values(sites)) {
      const d = JSON.parse(readFileSync(`sites/${dir}/public/assets/i18n/${lang}.json`, 'utf8'));
      for (const k of KEYS.slice(1)) assert.equal(d[k], ref[k], `${dir}/${lang}: "${k}" as on TGW`);
    }
  }
});

test('L115, L151: cached pages keep the bar in the copy of their own view group only (home, category, product, deals, guide)', async () => {
  const sites = await allSites();
  const { dir, site: config } = sites.CGW;
  const cgw = runningToday(config);
  const get = visitor(cgw);
  const store = new Map();
  const before = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => (store.has(key.url) ? store.get(key.url).clone() : undefined),
    put: async (key, res) => { if (!key.url.includes('gw-stale=1')) store.set(key.url, res); } // L159: day-long copies apart
  } };
  try {
    const env = { DB: seededDb(dir, cgw), CLICK_LOG: 'off', FX_FETCH };
    const home = await get('/', env, 'GB');
    const category = (home.html.match(/href="(\/category\/[a-z0-9-]+\/)"/) || [])[1];
    const product = (home.html.match(/href="(\/product\/[^"#?]+\/)"/) || [])[1];
    // A buying guide (its words in sites/cgw/guides.js; the test products are not in it, so it shows as no longer listed).
    const guide = `/guides/${cgw.guides[0].slug}/`;
    assert.ok(category && product && cgw.guides[0].slug, 'pages to check');
    const us = viewFor(cgw, 'US').group;
    for (const path of ['/', category, product, '/deals/', '/guides/', guide]) {
      const gb = await get(path, env, 'GB');
      assert.equal(gb.status, 200, path);
      const usa = await get(path, env, 'US');
      assert.equal(usa.status, 200, `${path} US`);
      assert.ok(barOf(gb.html), `${path}: the UK copy has the bar`);
      assert.ok(!/codes-bar/.test(usa.html), `${path}: the US copy (GRABO only, L141) has none`);
      const key = `https://${cgw.domain}${path}`;
      const sep = path.includes('?') ? '&' : '?';
      assert.ok(store.has(`${key}${sep}gw-view=gb`) && store.has(`${key}${sep}gw-view=${us}`), `${path}: one copy per group`);
      assert.ok(barOf(await store.get(`${key}${sep}gw-view=gb`).clone().text()), `${path}: the bar is in the cached UK copy`);
      assert.ok(!/codes-bar/.test(await store.get(`${key}${sep}gw-view=${us}`).clone().text()), `${path}: and not in the US one`);
      // Google's crawler (from Germany or the US): the UK copy, no other.
      let size = store.size;
      for (const country of ['DE', 'US']) assert.ok(barOf((await get(path, env, country, GOOGLEBOT)).html), `${path} ${country} Googlebot`);
      assert.equal(store.size, size, `${path}: no other copy for the UK view`);
      // The all view (L151): Canada and an unknown country share one more copy, with the bar. Under a product (L306) the
      // suggestions come only from retailers that deliver to the visitor's country, so Canada has a copy of its own there.
      const own = path === product ? 1 : 0;
      for (const country of ['CA', '']) assert.ok(barOf((await get(path, env, country)).html), `${path} ${country || 'unknown'}`);
      assert.equal(store.size, size + 1 + own, `${path}: one copy for the all view`);
      // France (L267: Vevor FR in French, for France only): a copy of its own, with the bar.
      assert.ok(barOf((await get(path, env, 'FR')).html), `${path} FR`);
      assert.equal(store.size, size + 2 + own, `${path}: one copy for France`);
      // Germany and Austria (open since 15 Dec 2026, L322: only what delivers there, so no UK codes): a copy each.
      for (const country of ['DE', 'AT']) assert.ok(!/codes-bar/.test((await get(path, env, country)).html), `${path} ${country}`);
      assert.equal(store.size, size + 4 + own, `${path}: one copy for Germany, one for Austria`);
      // The Netherlands and Belgium (open, L322; on CGW the same shops deliver to both since the delivery check): one copy.
      for (const country of ['NL', 'BE']) assert.ok(!/codes-bar/.test((await get(path, env, country)).html), `${path} ${country}`);
      assert.equal(store.size, size + 5 + own, `${path}: one copy for the Netherlands and Belgium`);
      assert.ok(barOf(await store.get(`${key}${sep}gw-view=all`).clone().text()), `${path}: the bar is in the cached all copy`);
      assert.ok(!/codes-bar/.test((await get(path, env, 'US')).html), `${path} US`);
    }
  } finally {
    if (before === undefined) delete globalThis.caches; else globalThis.caches = before;
  }
});

test('L115: the bar reads nothing from D1: the same queries with and without running codes', async () => {
  const sites = await allSites();
  for (const code of ['CGW', 'AGW', 'HGW']) {
    const { dir, site } = sites[code];
    const running = runningToday(site);
    const none = { ...site, promos: [] };
    const paths = ['/', '/deals/', '/about/', '/discount-codes/', '/this-page-does-not-exist/', '/search?q=a'];
    const probe = await visitor(running)('/', { DB: seededDb(dir, running), CLICK_LOG: 'off', FX_FETCH }, 'GB');
    paths.push((probe.html.match(/href="(\/category\/[a-z0-9-]+\/)"/) || [])[1], (probe.html.match(/href="(\/product\/[^"#?]+\/)"/) || [])[1]);
    for (const path of paths) {
      assert.ok(path, `${code}: a page`);
      const a = { DB: seededDb(dir, running), CLICK_LOG: 'off', FX_FETCH };
      const b = { DB: seededDb(dir, none), CLICK_LOG: 'off', FX_FETCH };
      const withBar = await visitor(running)(path, a, 'GB');
      const without = await visitor(none)(path, b, 'GB');
      assert.ok(barOf(withBar.html) && !/codes-bar/.test(without.html), `${code} ${path}: bar only with codes`);
      assert.deepEqual(a.DB.asked, b.DB.asked, `${code} ${path}: the same D1 queries`);
      if (['/about/', '/discount-codes/'].includes(path)) assert.equal(a.DB.asked.length, 0, `${code} ${path}: no D1 query at all`);
    }
  }
});

test('L115: colours from each site\'s palette (text 7:1, icon 3:1, nothing fixed), the tag icon, a new asset version and the 360 px check', async () => {
  const lum = hex => {
    const c = [0, 2, 4].map(i => parseInt(hex.slice(1).slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const sites = await allSites();
  for (const { dir, site } of Object.values(sites)) {
    const css = readFileSync(`sites/${dir}/public/assets/site.css`, 'utf8');
    const root = css.match(/:root \{([\s\S]*?)\n\}/)[1];
    const v = name => (root.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
    // The rules of the bar use the site's own colours only (custom properties), so each site keeps its palette.
    const rules = css.split('\n').filter(l => /\.codes-|\[data-codes\]/.test(l) && /\{/.test(l));
    assert.ok(rules.length >= 10, `${dir}: the bar's rules`);
    for (const r of rules) assert.ok(!/#[0-9a-f]{3,6}\b|rgba?\(|hsla?\(|\b(red|green)\b/i.test(r), `${dir}: no fixed colour in "${r.trim()}"`);
    assert.match(css, /\.codes-bar \{[^}]*background: var\(--panel\); color: var\(--text\);/, `${dir}: panel and text`);
    assert.match(css, /\.codes-row \.icon \{[^}]*color: var\(--link\);/, `${dir}: icon in the link colour`);
    assert.ok(ratio(v('text'), v('panel')) >= 7, `${dir}: text on the bar ${ratio(v('text'), v('panel')).toFixed(2)}:1`);
    assert.ok(ratio(v('link'), v('panel')) >= 3, `${dir}: tag, arrow and underline ${ratio(v('link'), v('panel')).toFixed(2)}:1`);
    // The words carry the meaning: no red or green pair in the bar (the owner cannot tell them apart, lessons L35).
    assert.match(readFileSync(`sites/${dir}/public/assets/icons.svg`, 'utf8'), /<symbol id="tag" viewBox="0 0 24 24" fill="none" stroke="currentColor"/, `${dir}: the tag icon`);
    // New stylesheet (12 Nov 2026: the compact phone hero and aria-current): a new asset version (lessons L31), the same
    // on every site; KGW one later for its new words (Winter Boots, 14 Nov 2026, L143).
    assert.match(site.assetVersion, new RegExp(`^(2026-11-12-${dir}-codes-2|2026-11-14-${dir}-boots-1|2026-11-15-${dir}-pl-1|2026-11-16-${dir}-lang-1|2026-11-17-${dir}-legal-1|2026-11-19-${dir}-popup-1|2026-11-20-${dir}-photos-1|2026-11-21-${dir}-au-1|2026-11-23-${dir}-app-1|2026-12-02-${dir}-yadore-1|2026-12-05-${dir}-kelkoo-1|2026-12-11-${dir}-allupd-2|2026-12-12-${dir}-disc-1|2026-12-17-${dir}-appstore-1|2026-12-18-${dir}-sites-1|2026-12-19-${dir}-app-1|2026-12-22-${dir}-kits-1|2026-12-23-${dir}-outy-1|2026-12-24-${dir}-thu-1)$`), `${dir}: asset version`);
  }
  const layout = readFileSync('tools/layout-check.mjs', 'utf8');
  assert.match(layout, /\{ name: 'phone-360', width: 360,/);
  assert.match(layout, /the discount codes bar sits between the masthead row and the menu \(L115\)/);
  assert.match(readFileSync('tools/qa-gate.mjs', 'utf8'), /check\('L115'/);
});

test('L30, L115: a phone keeps the hero search and "Browse by category" on the first screen in every language, with both bars', async () => {
  // The browser check (tools/layout-check.mjs, every site job of the checks): 390 px and 360 px, English and the 10 other
  // languages, the country bar and the codes bar added when the page has none, 620 px at most.
  const layout = readFileSync('tools/layout-check.mjs', 'utf8');
  assert.match(layout, /const FIRST_SCREEN = 620;/);
  assert.match(layout, /const LANGUAGES = \['en-GB', 'de-DE', 'el-GR', 'es-ES', 'fr-FR', 'it-IT', 'nl-NL', 'pt-PT', 'ro-RO', 'ru-RU', 'sq-AL'\];/);
  assert.match(layout, /for \(const vp of viewports\.filter\(v => v\.isMobile\)\)/, 'both phone sizes');
  assert.match(layout, /search box and "Browse by category" on the first screen \(L30, L115\)/);
  // The bars it adds are the engine's own HTML, with the longest words of the codes bar.
  assert.match(layout, /import \{ ukBarHtml, codesBarFor(, appBarHtml)? \} from '\.\.\/src\/pages\/layout\.js';/); // L218: and the app row
  assert.equal(toString(codesBarFor([{ kind: 'code' }, { kind: 'code' }, { kind: 'sale' }, { kind: 'coupon' }])).match(/data-i18n="([^"]*)"/)[1], '{0} active codes and offers');
  // The stylesheet: on a phone the title uses the full width and the country bar fewer lines; every language but English
  // gets a slightly smaller title (smaller again at 360 px), and the longest site name keeps the Saved list on its row.
  const sites = await allSites();
  for (const { dir } of Object.values(sites)) {
    const css = readFileSync(`sites/${dir}/public/assets/site.css`, 'utf8');
    const phone = css.slice(css.indexOf('@media (max-width: 699px) {\n  .prefs-row'));
    assert.match(phone, /\.hero h1 \{ max-width: none; font-size: 1\.9rem; margin-bottom: 0; \}/, `${dir}: full-width title`);
    assert.match(phone, /\.country-row \{ padding-top: 5px; padding-bottom: 5px; font-size: \.82rem; line-height: 1\.3; \}/, `${dir}: slim country bar`);
    assert.match(phone, /html:not\(:lang\(en\)\) \.hero h1 \{ font-size: 1\.7rem; line-height: 1\.1; \}/, `${dir}: long languages`);
    assert.match(phone, /@media \(max-width: 380px\) \{\n {2}\.brand-name \{ font-size: 1\.04rem; \}[\s\S]*?html:not\(:lang\(en\)\) \.hero h1 \{ font-size: 1\.5rem; \}/, `${dir}: 360 px`);
    // At 360 px the categories of the footer are one column: two columns of long Russian words moved the page sideways.
    assert.match(phone, /@media \(max-width: 380px\) \{[^}]*\}[\s\S]*?\.footer-grid section:first-child ul \{ columns: 1; \}\n\}/, `${dir}: footer list at 360 px`);
    // Nothing of the hero is hidden on a phone: the search box, the button and the words stay.
    assert.ok(!/\.hero[^{]*\{[^}]*display: none/.test(phone) && !/\.hero-search[^{]*\{[^}]*(display: none|visibility: hidden)/.test(css), `${dir}: nothing hidden`);
  }
});
