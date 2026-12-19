// The "eu" section map of the new-engine sites (tools/import-rules/lib/eu-sections.mjs, Priority B of «Λείπουν 28-11»,
// chat 3, 29 Nov 2026, lessons L165, L248): a shop in German, Dutch, French, Spanish, Italian, Polish or Danish is placed by
// the site's own rules, which read English, with the English words for what the product is added to its text. The name
// the visitor sees never changes; a shop with such a feed is seen only where its language is spoken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { englishWords, euText, euSection, englishFolder } from '../../tools/import-rules/lib/eu-sections.mjs';
import * as TGW from '../../sites/tgw/category-rules.js';
import * as SGW from '../../sites/sgw/category-rules.js';
import * as ZGW from '../../sites/zgw/category-rules.js';
import * as VGW from '../../sites/vgw/category-rules.js';
import * as PGW from '../../sites/pgw/category-rules.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = (language, extra = {}) => ({ sections: 'eu', language, retailer: 'Test shop', ...extra });

test('L248: German, Dutch and Danish words are read by their last part, the others by their first', () => {
  assert.match(englishWords('de', 'Laufschuhe für Herren'), /\brunning\b.*\bshoes\b/);
  assert.match(englishWords('nl', 'Telefoonhoesje voor Samsung Galaxy S24'), /\bphone case\b/);
  assert.match(englishWords('fr', 'Coque iPhone 15 transparente'), /\bphone case\b/);
  assert.match(englishWords('es', 'Zapatillas de running hombre'), /\bshoes\b/);
  assert.match(englishWords('pl', 'Buty do biegania damskie'), /\bshoes\b/);
  assert.match(englishWords('de', 'Hartschalenkoffer 4 Rollen'), /\bsuitcase\b/);
  assert.match(englishWords('nl', 'Hondenvoer brokken 12 kg'), /\bdog\b.*\bfood\b|\bfood\b.*\bdog\b/);
  // Not a running shoe: an ice skate ("Eislaufschuhe") is read as a skate.
  assert.doesNotMatch(englishWords('de', 'Eislaufschuhe Kinder'), /\brunning\b/);
  // A cable grommet ("Doorvoer") is no pet food ("voer").
  assert.doesNotMatch(englishWords('nl', 'Doorvoer voor kabels'), /\bfood\b/);
});

test('L248: a game whose name ends with its console is a video game; a network switch is not', () => {
  assert.match(englishWords('nl', 'Mario Kart 8 Deluxe Switch'), /\bvideo games\b/);
  assert.doesNotMatch(englishWords('nl', 'TP-Link 8-poorts Gigabit Switch'), /\bgames\b/);
});

test('L64, L248: the UK-buyer words are taken out of what the rules read, never out of the name shown', () => {
  const t = euText('de', 'Ladegerät USB-C 65W EU Stecker');
  assert.doesNotMatch(t, /\bEU\b/);
  assert.match(t, /\bcharger\b/);
  assert.match(t, /^Ladegerät USB-C 65W/);
  assert.equal(euText('de', ''), '');
});

test('L248: the site\'s own rules decide, with all their yes and no lists', () => {
  assert.deepEqual(euSection(TGW.classify, 'Telefoonhoesje voor Samsung Galaxy S24 zwart', 'Telefoonhoesjes', '', src('nl')),
    { ok: true, slug: 'accessories-storage', sub: 'Cases' });
  assert.equal(euSection(TGW.classify, 'Anker Ladegerät USB-C 65W', 'Ladegeräte', '', src('de')).slug, 'accessories-storage');
  const run = euSection(SGW.classify, 'ASICS Gel-Nimbus 26 Laufschuhe Herren', 'Laufschuhe', '', src('de'));
  assert.equal(run.ok, true);
  assert.equal(run.slug, 'running');
  // Sporty Gear World's own "no": children's items go to Kids' Gear World.
  assert.equal(euSection(SGW.classify, 'Bauer Eislaufschuhe Kinder', 'Schlittschuhe', '', src('de')).ok, false);
  assert.equal(euSection(ZGW.classify, 'Royal Canin Hondenvoer Medium Adult 15 kg', 'Hondenvoer', '', src('nl')).slug, 'food');
  assert.equal(euSection(VGW.classify, 'Samsonite Hartschalenkoffer 4 Rollen 69 cm', 'Koffer', '', src('de')).slug, 'luggage-suitcases');
  assert.equal(euSection(PGW.classify, "Assassin's Creed Shadows PS5", 'Games', '', src('de', { gamingShop: true, defaultSlug: 'games-cards' })).slug, 'games-cards');
});

test('L248: an unknown language is refused, and the subcategory is the shop\'s folder in English when the list knows it', () => {
  assert.equal(euSection(TGW.classify, 'x', '', '', src('xx')).ok, false);
  assert.equal(englishFolder('de', 'Laufschuhe für Herren'), 'Running shoes');
  assert.equal(englishFolder('nl', 'Fietstassen'), 'Bike bags');
  assert.equal(englishFolder('it', 'Scarpe'), '');
});

test('L248: the planner sends "sections": "eu" to the map, and every new-engine B source has a language it knows', async () => {
  const planner = readFileSync(join(ROOT, 'tools/tgw-import-plan.mjs'), 'utf8');
  assert.match(planner, /source\.sections === 'eu' \? euSection\(classify, name,/);
  const LIST = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-c-1128.json'), 'utf8')).partB;
  // + «Αχρησιμοποίητα 29-11» (L253): the lines of tools/massive/wave-d-1130.json (sites/_shared/wave-d.js).
  const D = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-d-1130.json'), 'utf8'));
  // + wave E (L259): the lines of tools/massive/wave-e-1201.json (sites/_shared/wave-e.js).
  const E = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-e-1201.json'), 'utf8'));
  // + wave F (L260): the lines of tools/massive/wave-f-1201.json (sites/_shared/wave-f.js).
  const F = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-f-1201.json'), 'utf8'));
  // + wave G (L267): the lines of tools/massive/wave-g-1203.json (sites/_shared/wave-g.js).
  const G = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-g-1203.json'), 'utf8'));
  // + wave H (L272): the lines of sites/_shared/wave-h.js (AsVIVA DE).
  const { WAVE_H } = await import('../../sites/_shared/wave-h.js');
  // + wave J (L288): the lines of sites/_shared/wave-j.js (Gigasport AT).
  const { WAVE_J } = await import('../../sites/_shared/wave-j.js');
  // + wave K (L288, K3 of 19 Dec 2026): the lines of sites/_shared/wave-k.js (Laufbar DE).
  const { WAVE_K } = await import('../../sites/_shared/wave-k.js');
  for (const site of ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw']) {
    const sources = JSON.parse(readFileSync(join(ROOT, `sites/${site}/sources.json`), 'utf8')).sources;
    for (const s of sources.filter(x => x.sections === 'eu')) {
      assert.ok(['de', 'nl', 'fr', 'es', 'it', 'pl', 'da'].includes(s.language), `${site} ${s.retailer}: language ${s.language}`);
      const line = LIST.lines.find(l => l.site === site && l.retailer === s.retailer) || D.lines.find(l => l.site === site && l.retailer === s.retailer) || E.lines.find(l => l.site === site && l.retailer === s.retailer) || F.lines.find(l => l.site === site && l.retailer === s.retailer) || G.lines.find(l => l.site === site && l.retailer === s.retailer) || WAVE_H.find(l => l.site === site && l.retailer === s.retailer) || WAVE_J.find(l => l.site === site && l.retailer === s.retailer) || WAVE_K.find(l => l.site === site && l.retailer === s.retailer);
      assert.ok(line, `${site} ${s.retailer}: a line of B or of wave D, E, F, G, H, J or K`);
      assert.equal(line.language, s.language, `${site} ${s.retailer}: the same language as its line`);
    }
  }
});
