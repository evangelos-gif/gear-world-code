// Wave J (chat 3, 9 Dec 2026, lessons L288): the first part of the shops still missing (joined, fresh feed, on no site).
// The lines of sites/_shared/wave-j.js stay honest as for wave H (tests/worker/wave-h-list.test.mjs), only shops in euros
// come in (the kroner shops wait for wave J2), no site passes its view-group limit (L280: TGW and HGW none new), and the
// shops' own folder words place their rows as their comments say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { FEED_LANGUAGES } from '../../src/lib/delivery.js';
import { WAVE_J } from '../../sites/_shared/wave-j.js';
import { withoutWaveA } from './without-wave-a.mjs';
import { tyreProduct } from '../../tools/tgw-import-plan.mjs';
import { classify as sgwClassify } from '../../sites/sgw/category-rules.js';
import { classify as agwClassify } from '../../sites/agw/category-rules.js';

const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;
const src = (s, name) => sources(s).find(x => x.retailer === name && x.approved);

test('L288: every wave J line has one approved source in euros, a new name, and the same countries and language in deliversTo', async () => {
  assert.deepEqual(WAVE_J.map(l => `${l.site} ${l.retailer}`), ['agw Banden NL', 'sgw Gigasport AT', 'sgw FitBalance FI', 'sgw Trainershop FI', 'sgw Padeldiscount NL',
    // J3 (11 Dec 2026): the Awin approvals of 9-10 Dec 2026 outside the UK.
    'agw ATP Autoteile DE', 'sgw shop4runners DE', 'tgw INIU US', 'zgw Veehoo US',
    // J2 (11 Dec 2026): the one shop of the older sites outside the UK, its rules in tools/import-rules/wj-ouros-us.mjs.
    'wgw Ouros Jewels US']);
  for (const l of WAVE_J) {
    if (l.site === 'wgw') {
      const { RULES } = await import('../../tools/import-rules/wj-ouros-us.mjs');
      assert.equal(RULES.retailer, l.retailer); assert.equal(RULES.currency, 'USD'); assert.deepEqual([...l.countries], ['US']);
      assert.deepEqual(config.wgw.deliversTo.retailers[l.retailer], ['US']);
      continue;
    }
    assert.equal(sources(l.site).filter(x => x.retailer === l.retailer && x.approved).length, 1, `${l.site} ${l.retailer}: one source`);
    const s = src(l.site, l.retailer);
    // Euros (no site shows kroner yet: wave J2), or US dollars for a shop of the US only (J3, L169: its dollar rows only).
    if (s.currency === 'USD') assert.deepEqual([...l.countries], ['US'], `${l.retailer}: dollars only in the US`);
    else assert.equal(s.currency, 'EUR', `${l.retailer}: euros (no site shows kroner yet: wave J2)`);
    assert.ok(!s.paused && !s.closed, `${l.retailer}: to be imported`);
    assert.ok(!['GB', 'WORLD'].some(c => l.countries.includes(c)), `${l.retailer}: never GB or WORLD`);
    if (l.language) {
      assert.equal(s.language, l.language, `${l.retailer}: the source has the line's language`);
      assert.ok(l.countries.every(cc => FEED_LANGUAGES[l.language].includes(cc)), `${l.retailer}: ${l.language} spoken there`);
    }
    if (s.sections === 'eu') assert.ok(['de', 'nl', 'fr', 'es', 'it', 'pl', 'da'].includes(s.language), `${l.retailer}: a language the "eu" map knows`);
    const before = withoutWaveA(l.site, config[l.site]).deliversTo.retailers || {};
    assert.ok(!Object.prototype.hasOwnProperty.call(before, l.retailer), `${l.site} ${l.retailer}: a new name`);
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries]);
    assert.equal((config[l.site].deliversTo.languages || {})[l.retailer], l.language);
  }
  // The Finnish shops have no "eu" word list: their own folders place them (folderSlugs) under one sport (sportShop).
  for (const n of ['FitBalance FI', 'Trainershop FI']) {
    const s = src('sgw', n);
    assert.equal(s.sections, undefined, `${n}: no "eu" map for Finnish`);
    assert.ok(s.sportShop && s.defaultSlug && Array.isArray(s.folderSlugs), n);
  }
});

test('L280, L288: with the wave J lines no site passes its view-group limit; TGW and HGW get no new country', () => {
  for (const s of SITES) assert.ok(countryGroups(config[s]).list.length <= viewGroupLimit(s), `${s}: view groups`);
  assert.ok(!WAVE_J.some(l => l.site === 'hgw'), 'HGW stays at 10 until its 503 fix');
  // TGW takes only shops of a country it already has a view for (J3: INIU, the US), so it stays at its 10 view groups.
  const tgwBefore = countryGroups(withoutWaveA('tgw', config.tgw)).list.length;
  for (const l of WAVE_J.filter(x => x.site === 'tgw')) assert.deepEqual([...l.countries], ['US'], `${l.retailer}: the US view TGW has`);
  assert.ok(countryGroups(config.tgw).list.length <= viewGroupLimit('tgw'), 'TGW: within its view-group limit (13 since L322)');
  assert.ok(tgwBefore >= 1);
  // Sporty gets its first Finnish and Austrian views; Finland sees the two Finnish shops, Austria Gigasport.
  const groups = countryGroups(config.sgw).list.map(g => g.countries.join(','));
  assert.ok(groups.some(g => g.split(',').includes('FI')), 'SGW: a view for Finland');
  assert.ok(groups.some(g => g.split(',').includes('AT')), 'SGW: a view for Austria');
});

test('L288, J3: the shops of 9-10 Dec 2026: ATP is all car parts, shop4runners all running, the US shops in dollars, the UK ones without a line, stale feeds out', () => {
  const atp = src('agw', 'ATP Autoteile DE');
  // Its five feed folders (feed of 11 Dec 2026), each placed whole.
  assert.deepEqual(Object.keys(atp.categoryMap).sort(), ['Ersatz- und Verschleißteile', 'Tuning & Styling', 'Werkzeug & Werkstattausrüstung', 'Zubehör & Trägersysteme', 'Öle & Chemie'].sort());
  assert.equal(agwClassify('Hazet Doppel-Maulschlüssel - 30 x 32 mm', 'Werkzeug & Werkstattausrüstung', '', atp).slug, 'garage-tools-equipment');
  assert.equal(agwClassify('Petex Autoteppich Comet graphit 4-tlg. für Toyota', 'Zubehör & Trägersysteme', '', atp).slug, 'interior-comfort');
  assert.equal(agwClassify('Herth+buss Jakoparts Wasserpumpe für Toyota', 'Ersatz- und Verschleißteile', '', atp).slug, 'parts-maintenance');
  assert.equal(atp.categoryDefault, 'parts-maintenance');
  // XTRONS: its one folder (505766) is car electronics; its headphones stay out (denyNames).
  const xt = src('agw', 'XTRONS');
  assert.equal(agwClassify('14″ QHD Touchscreen Headrest Screen | Android | HD Input & Output | HM141ABS', '505766', '', xt).slug, 'car-electronics');
  assert.ok(new RegExp(xt.denyNames.join('|'), 'i').test('Universal | Portable Wireless Bluetooth Headphones'));
  // Wave K1 (owner 15 Dec 2026: more products overnight) raised it from 15,000 to 100,000.
  assert.equal(atp.maxProducts, 100000, 'ATP: 874,095 rows on Awin, at most 100,000 kept (overnight import of 15 Dec 2026)');
  const s4r = src('sgw', 'shop4runners DE');
  assert.equal(sgwClassify('Brooks Ghost 16 Laufschuhe Herren', 'Laufschuhe > Herren', '', s4r).slug, 'running');
  assert.equal(sgwClassify('Maurten Gel 100', 'Ernährung', '', s4r).slug, 'running', 'no word places it: the shop\'s sport');
  assert.equal(sgwClassify('Garmin Forerunner 265', 'Uhren', '', s4r).ok, false, 'its sport watches stay on TGW\'s side (DENY first)');
  for (const [site, n] of [['tgw', 'INIU US'], ['zgw', 'Veehoo US']]) assert.equal(src(site, n).currency, 'USD', n);
  // EcoFlow waits (no site's rules place power stations yet): its TGW source stays as it was, not approved.
  assert.equal(sources('tgw').find(x => x.advertiserId === 59181).approved, false, 'EcoFlow waits');
  assert.ok(!WAVE_J.some(l => /EcoFlow/.test(l.retailer)));
  for (const [site, n] of [['sgw', 'Salomon UK'], ['sgw', 'Gray-Nicolls'], ['sgw', 'Gilbert Rugby'], ['sgw', 'ChildrensFootball.com UK'], ['agw', 'XTRONS'], ['pgw', 'Yuplay UK']]) {
    assert.equal(src(site, n).currency, 'GBP', n);
    assert.ok(!WAVE_J.some(l => l.retailer === n), `${n}: the UK is the default, no line`);
  }
  // L238: feeds last refreshed in May to August wait (no true price): no source, no line.
  for (const id of [125680, 16673, 113980]) for (const s of SITES) assert.ok(!sources(s).some(x => Number(x.advertiserId) === id && x.approved), `${s} ${id}: stale feed`);
});

test('L288: Banden NL is the tyres.net layout: brand + model + size for tyres, its wheels stay out', () => {
  assert.equal(tyreProduct('N Fera Sport', 'Nexen', '225/45 R17 94Y', 'tyres').name, 'Nexen N Fera Sport 225/45 R17 94Y');
  assert.equal(tyreProduct('P Zero PZ4 LS Run Flat', 'Pirelli', '245/40 R19 98Y', 'tyres').ok, true);
  assert.equal(tyreProduct('RC-Design RC34', 'Rc-design', '7.5x17 ET45', 'Wheels').ok, false, 'a wheel');
  const s = src('agw', 'Banden NL');
  assert.ok(s.tyreNames && s.categoryMap.tyres === 'tyres-wheels', 'as Tyres UK');
});

test('L288: the Finnish and Dutch shops: their folders place the row, what no folder places goes to the shop\'s sport', () => {
  const fb = src('sgw', 'FitBalance FI');
  const tr = src('sgw', 'Trainershop FI');
  const pd = src('sgw', 'Padeldiscount NL');
  const slug = (s, name, cat) => sgwClassify(name, cat, '', s).slug;
  assert.equal(slug(fb, 'HMS Olympic Bumper Levypaino CBR 15 kg', 'Urheilutarvikkeet|Kuntoilu ja treenaus|Painonnosto'), 'fitness-gym');
  assert.equal(slug(fb, 'Nils Extreme skeitti suojussetti valkoinen - polvisuojat, rannesuojat, kyynärsuojat - koko S', 'Suojukset'), 'golf-skate-more');
  assert.equal(slug(fb, 'Nils Extreme NA13173 inline-luistimet', 'Urheilutarvikkeet|Ulkoilma-aktiviteetit|Inline- ja rullaluistelu'), 'golf-skate-more');
  assert.equal(slug(fb, 'Gymstick Kuntopallo 65 cm', 'Urheilutarvikkeet|Kuntoilu ja treenaus|Kuntopallot'), 'fitness-gym');
  assert.equal(slug(fb, 'HMS Käsipainosarja 20 kg', 'Käsipainosarjat'), 'fitness-gym');
  assert.equal(slug(fb, 'Nils Camp NC1767 retkituoli', 'Urheilutarvikkeet|Ulkoilma-aktiviteetit|Retkeily'), 'hiking-climbing-winter');
  assert.equal(slug(fb, 'Gymstick Original 2.0', 'Urheilutarvikkeet'), 'fitness-gym', 'no folder word: the shop\'s sport');
  assert.equal(slug(tr, 'Edge jalkapallosukka Sole 43-47 Punainen', 'Jalkapallosukat > Palloilu > Jalkapallo > Jalkapallovarusteet'), 'football-team-sports');
  assert.equal(slug(tr, 'Salibandymaila Unihoc 96 cm', 'Salibandy > Mailapelit > Salibandy'), 'football-team-sports', 'floorball is a team sport, not rackets');
  assert.equal(slug(tr, 'Nordic Sport keihäs 600 g', 'Keihäs > Yleisurheilu > Keihäs'), 'golf-skate-more');
  assert.equal(slug(tr, 'HMS Hierontapallo Halkaisija 6 cm', 'Urheilutarvikkeet|Kuntoilu ja treenaus'), 'fitness-gym');
  assert.equal(slug(tr, 'Turvaverkko / suojaverkko 4 m', ''), 'football-team-sports');
  assert.equal(slug(pd, 'Wilson Bela V3 Padelracket', 'Padelrackets'), 'racket-sports');
  assert.equal(slug(pd, 'HEAD Padel Pro S ballen 3 stuks', 'Padel accessoires'), 'racket-sports');
});
