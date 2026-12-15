// Priority B of «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β»; chat 3, 29 Nov 2026, lessons L165,
// L199, L248): the rules files tools/import-rules/wb-*.mjs of the older sites, their pairs file, the new-engine sources and
// the delivery lines WAVE_C_B (sites/_shared/wave-c.js). Every shop is imported under exactly the name of its line, on the
// line's site, and is seen only in the line's countries and, for a feed in another language, only where it is spoken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LEGACY_SITES, LEGACY_NAME, WAVE_A, waveDelivery } from '../../sites/_shared/wave-a.js';
import { WAVE_C, WAVE_C_B } from '../../sites/_shared/wave-c.js';
import { piecesOf, nameParts, folderParts, noColourTail } from '../../tools/import-rules/lib/wave-b.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RULES_DIR = join(ROOT, 'tools/import-rules');
const KEYS = readdirSync(RULES_DIR).filter(f => /^wb-[a-z0-9-]+\.mjs$/.test(f)).map(f => f.replace(/\.mjs$/, ''));
const load = key => import(join(RULES_DIR, `${key}.mjs`));
const PAIRS = readFileSync(join(ROOT, 'tools/massive/wave-c-b-1128.txt'), 'utf8').split(/\r?\n/)
  .map(l => l.replace(/#.*$/, '').trim()).filter(Boolean).map(p => { const [key, site] = p.split(':'); return { key, site }; });
const B = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-c-1128.json'), 'utf8')).partB;
const NEW_SITES = ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'];
const sources = site => JSON.parse(readFileSync(join(ROOT, `sites/${site}/sources.json`), 'utf8')).sources;
const lineOf = (site, retailer) => B.lines.find(l => l.site === site && l.retailer === retailer);
const config = async site => (await import(join(ROOT, `sites/${site}/site.config.js`))).default;

test('L248: every B rules file has its key, one older site, a name the import accepts and a line of B', async () => {
  assert.ok(KEYS.length >= 26, `${KEYS.length} rules files`);
  for (const key of KEYS) {
    const r = await load(key);
    assert.equal(r.RULES.key, key, `${key}: key`);
    assert.equal(r.RULES.sites.length, 1, `${key}: one site`);
    assert.ok(LEGACY_SITES.includes(r.RULES.sites[0]) && r.RULES.sites[0] !== 'wgw', `${key}: an older site (WGW's lines wait, L193)`);
    assert.match(r.RULES.retailer, LEGACY_NAME, `${key}: name`);
    assert.ok(r.RULES.shop instanceof RegExp, `${key}: shop pattern`);
    assert.ok(r.RULES.maxPrice > r.RULES.minPrice, `${key}: prices`);
    assert.ok(r.RULES.maxPerSubcategory > 0 && r.RULES.maxPerSubcategory <= 400, `${key}: at most 400 a subcategory (L161, L164)`);
    assert.equal(typeof r.classify, 'function', `${key}: classify`);
    const line = lineOf(r.RULES.sites[0], r.RULES.retailer);
    assert.ok(line, `${key}: "${r.RULES.retailer}" has a line on ${r.RULES.sites[0]}`);
    assert.equal(Number(r.RULES.advertiserId), Number(line.id), `${key}: the line's programme`);
    if (line.network === 'daisycon') {
      assert.equal(r.RULES.network, 'daisycon', `${key}: a Daisycon shop (its tracking link earns, L86)`);
      assert.equal(typeof r.field, 'function', `${key}: the page from Daisycon's link`);
    }
  }
});

test('L165, L248: the pairs file names every B rules file once, on its site, and every line of an older site is in it', async () => {
  const seen = new Set();
  for (const { key, site } of PAIRS) {
    assert.ok(KEYS.includes(key), `${key}: a rules file`);
    assert.ok(!seen.has(key), `${key}: once`);
    seen.add(key);
    const r = await load(key);
    assert.deepEqual(r.RULES.sites, [site], `${key}: ${site}`);
  }
  assert.deepEqual([...seen].sort(), [...KEYS].sort(), 'every wb- rules file is in the pairs file');
  for (const l of B.lines.filter(x => LEGACY_SITES.includes(x.site))) {
    const ok = [];
    for (const { key } of PAIRS) ok.push((await load(key)).RULES);
    assert.ok(ok.some(R => R.sites[0] === l.site && R.retailer === l.retailer), `${l.site} ${l.retailer}: imported by a pair`);
  }
});

test('L248: every line of a new-engine site has its approved source, same programme and network', () => {
  for (const l of B.lines.filter(x => NEW_SITES.includes(x.site))) {
    const s = sources(l.site).filter(x => x.retailer === l.retailer);
    assert.equal(s.length, 1, `${l.site} ${l.retailer}: one source`);
    assert.equal(s[0].approved, true, `${l.site} ${l.retailer}: approved`);
    assert.equal(Number(s[0].advertiserId), Number(l.id), `${l.site} ${l.retailer}: programme`);
    assert.equal(s[0].network || 'awin', l.network, `${l.site} ${l.retailer}: network`);
    if (l.countries.length === 1 && l.countries[0] === 'US') assert.equal(s[0].currency, 'USD', `${l.retailer}: a US shop in dollars`);
    if (!l.language) assert.ok(!s[0].sections || s[0].sections !== 'eu', `${l.retailer}: English names need no section map`);
  }
  // No B source without its line (it would fall under the site's default, the UK, L165).
  for (const site of NEW_SITES) {
    for (const s of sources(site).filter(x => /Priority B of «Λείπουν 28-11»/.test(x._comment || ''))) {
      assert.ok(lineOf(site, s.retailer), `${site} ${s.retailer}: a line of B`);
    }
  }
});

test('L248: sites/_shared/wave-c.js carries exactly the lines of B, spread into the sites by waveDelivery', async () => {
  const key = e => `${e.site}|${e.retailer}|${[...e.countries].join(',')}|${e.language || ''}|${e.row}`;
  assert.deepEqual(WAVE_C_B.map(key).sort(), B.lines.map(key).sort());
  const names = new Set([...WAVE_A, ...WAVE_C].map(e => `${e.site}|${e.retailer}`));
  for (const e of WAVE_C_B) {
    assert.ok(!names.has(`${e.site}|${e.retailer}`), `${e.site} ${e.retailer}: not a line of A too`);
    assert.deepEqual(waveDelivery(e.site).retailers[e.retailer], [...e.countries], `${e.site} ${e.retailer}: in the site's lines`);
    const cfg = await config(e.site);
    assert.deepEqual(cfg.deliversTo.retailers[e.retailer], [...e.countries], `${e.site} ${e.retailer}: in the live config`);
    assert.equal((cfg.deliversTo.languages || {})[e.retailer], e.language, `${e.site} ${e.retailer}: its language`);
  }
  // The WGW lines of B wait for chat 4 (L193): none of them is in a site yet.
  for (const l of B.waitingLines) assert.ok(!WAVE_C_B.some(e => e.site === l.site && e.retailer === l.retailer), `${l.retailer}: waits`);
});

test('L165, L248: a B shop is seen in its countries (in its language where it has one), never in the UK view or by Google', async () => {
  const { shownCountries } = await import('../../src/lib/delivery.js');
  const { viewFor, isShown, homeView } = await import('../../src/lib/visibility.js');
  const { TEST_DAY } = await import('./test-clock.mjs');
  const NOW = Date.parse(`${TEST_DAY}T12:00:00Z`);
  for (const e of WAVE_C_B) {
    const site = await config(e.site);
    const row = { retailer: e.retailer, last_seen_at: `${TEST_DAY} 06:00:00` };
    const id = `${e.site} ${e.retailer}`;
    // Its countries, + the ones its own delivery page names (L322, src/lib/checked-delivery.js), where its language is spoken.
    const { CHECKED_DELIVERY } = await import('../../src/lib/checked-delivery.js');
    const { FEED_LANGUAGES } = await import('../../src/lib/delivery.js');
    const all = [...new Set([...e.countries, ...(CHECKED_DELIVERY[e.retailer] || [])])];
    const shown = e.language ? all.filter(c => FEED_LANGUAGES[e.language].includes(c)) : all;
    assert.deepEqual([...shownCountries(site, e.retailer)].sort(), [...shown].sort(), id);
    assert.equal(isShown(homeView(site, NOW), row), false, `${id}: not in the UK view, the sitemaps or Google`);
    for (const cc of ['GB', 'US', ...all]) {
      assert.equal(isShown(viewFor(site, cc, NOW), row), shown.includes(cc), `${id} ${cc}`);
    }
  }
});

test('L248: the shared helpers read pieces, name parts, folders and colour tails', () => {
  assert.equal(piecesOf('Ravensburger Puzzle Neuschwanstein - 1000 Teile'), 1000);
  assert.equal(piecesOf('Castorland Puzzle Course en Montagne - 500 à 999 pièces'), 999);
  assert.equal(piecesOf('Grafika Puzzle 1.500 Teile'), 1500);
  assert.equal(piecesOf('Bluebird Puzzle Winter Walk'), null);
  assert.deepEqual(nameParts('TinyTrend – Cool & bequem – Pullover'), ['TinyTrend', 'Cool & bequem', 'Pullover', 'TinyTrend – Cool & bequem – Pullover']);
  assert.deepEqual(folderParts('Kleding|Schoenen > Schoenen'), ['Schoenen', 'Kleding']);
  assert.equal(noColourTail('Mini Fashion – Kinder-Winterschuhe Weiß - Rosa Blume', 'de'), 'Mini Fashion – Kinder-Winterschuhe');
});

test('L248: the B rules place what the shops sell and leave out what is not for the site', async () => {
  const c = async (key, args) => (await load(key)).classify({ feedCategory: '', info: {}, url: '', ...args });
  // Kids: a children's jumper, a toy; matching clothes for the whole family stay out.
  assert.equal((await c('wb-meinkleinesbaby-de', { name: 'TinyTrend – Cool & bequem – Pullover für Jungen & Mädchen Braun / 80 (12-18 Monate) | Pädagogisches Holzspielzeug' })).siteCategory, 'Clothing');
  assert.equal((await c('wb-mijnhummeltje-nl', { name: 'LogicStack – Slim & Educatief – Vorm- en Nummer Sorteerspel | Educatief Speelgoed' })).siteCategory, 'Toys & Games');
  assert.ok((await c('wb-mijnhummeltje-nl', { name: 'KnitMatch – Feestelijk & Gezellig – Bijpassende Kersttruien voor het Gezin Peperkoek / XXL | Educatief Speelgoed' })).reject);
  assert.equal((await load('wb-meinkleinesbaby-de')).displayName('Tent Building Kit™ - Bauen Sie Ihr eigenes Zelt - Zeltbausatz 85 Stück - €64.95 - fast ausverkauft | Pädagogisches Holzspielzeug'),
    'Tent Building Kit – Zeltbausatz 85 Stück');
  // Puzzles: up to 1,000 pieces; explicit titles never.
  assert.equal((await c('wb-puzzle-de', { name: 'Ravensburger Puzzle Neuschwanstein - 300 Teile' })).subcategory, 'Jigsaw Puzzles');
  assert.equal((await c('wb-puzzle-fr', { name: 'Grafika Puzzle Stone Rose - 1000 pièces' })).subcategory, 'Family Puzzles');
  assert.ok((await c('wb-puzzle-fr', { name: 'Grafika Puzzle Stone Rose - 2000 pièces' })).reject);
  assert.ok((await c('wb-puzzle-fr', { name: 'Marie-Chantal Puzzle Pussy Power - 1000 pièces' })).reject);
  assert.ok(!(await c('wb-puzzle-fr', { name: "La Loutre Puzzle Un Crochet par PORNICHET - 500 pièces" })).reject, 'a town is not an explicit word');
  // Men's: a men's watch; a women's watch waits for Women's Gear World's line.
  assert.equal((await c('wb-timeshop24-de', { name: 'Casio GA-100-1A2ER G-Shock Herrenuhr 51mm 20atm', feedCategory: 'Armbanduhr' })).subcategory, "Men's Watches");
  assert.ok((await c('wb-timeshop24-de', { name: 'Bering Classic 10126-001 Damenuhr', feedCategory: 'Armbanduhr' })).reject);
  assert.ok((await c('wb-drmartens-de', { name: 'Dr. Martens 1460 Leder Stiefel in Schwarz, Größe: 41', feedCategory: 'Schuhe', info: { gender: 'female' } })).reject);
  assert.equal((await c('wb-drmartens-de', { name: 'Dr. Martens 1460 Leder Stiefel in Schwarz, Größe: 41', feedCategory: 'Schuhe', info: { gender: 'male' } })).subcategory, 'Boots');
  assert.ok((await c('wb-bamboobasics-be', { name: 'Seamless Padded Bra Fleur - Rood' })).reject);
  assert.equal((await c('wb-bamboobasics-be', { name: 'Boxershorts Rico (3-pack) - Petrol' })).subcategory, 'Underwear');
  // Home: home lighting only, never stage equipment; a bed base is not a mattress.
  assert.equal((await c('wb-lttversand-eu', { name: 'SLV ONE 60 DALI, Indoor LED pendant, black - Pendant lamps', feedCategory: 'Light|Lights for home & commercial use|Pendant lamps > Pendant lamps' })).subcategory, 'Pendant Light');
  assert.ok((await c('wb-lttversand-eu', { name: 'SHOWTEC Separate Cone for Aircone Q6', feedCategory: 'Light|Deco lighting|Accessories for deco lights' })).reject);
  assert.equal((await c('wb-aznar-es', { name: 'Canapé Abatible Arcón de madera con patas y tirador embutido altura 34 cm 180x190 cm Bruma' })).subcategory, 'Bed Frame');
  assert.equal((await c('wb-aznar-es', { name: 'Colchón visco Line 19 cm firmeza alta 90x190 cm' })).subcategory, 'Mattress');
  assert.ok((await c('wb-aznar-es', { name: 'Hidráulicos para canapé abatible Juego de 2 hidráulicos B' })).reject);
  // Model kits: never a name with a Nazi unit or symbol.
  assert.ok((await c('wb-modellbau-de', { name: 'SS Grenadier at rest 1944', feedCategory: 'Modellbausätze' })).reject);
  assert.equal((await c('wb-modellbau-de', { name: 'Tank T-34/76 (1942)', feedCategory: 'Modellbausätze' })).subcategory, 'Model Kits');
});
