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

const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;
const src = (s, name) => sources(s).find(x => x.retailer === name && x.approved);

test('L288: every wave J line has one approved source in euros, a new name, and the same countries and language in deliversTo', () => {
  assert.deepEqual(WAVE_J.map(l => `${l.site} ${l.retailer}`), ['agw Banden NL', 'sgw Gigasport AT', 'sgw FitBalance FI', 'sgw Trainershop FI', 'sgw Padeldiscount NL']);
  for (const l of WAVE_J) {
    assert.equal(sources(l.site).filter(x => x.retailer === l.retailer && x.approved).length, 1, `${l.site} ${l.retailer}: one source`);
    const s = src(l.site, l.retailer);
    assert.equal(s.currency, 'EUR', `${l.retailer}: euros (no site shows kroner yet: wave J2)`);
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
  assert.ok(!WAVE_J.some(l => l.site === 'tgw' || l.site === 'hgw'), 'TGW and HGW stay at 10 until their 503 fix');
  // Sporty gets its first Finnish and Austrian views; Finland sees the two Finnish shops, Austria Gigasport.
  const groups = countryGroups(config.sgw).list.map(g => g.countries.join(','));
  assert.ok(groups.some(g => g.split(',').includes('FI')), 'SGW: a view for Finland');
  assert.ok(groups.some(g => g.split(',').includes('AT')), 'SGW: a view for Austria');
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
