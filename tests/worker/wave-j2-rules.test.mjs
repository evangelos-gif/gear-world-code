// Wave J2 (chat 3, 11 Dec 2026, lessons L288): the Awin approvals of 9-10 Dec 2026 on the older sites, La Beaute on Women's,
// the Finnish children's items and VNP GR's English folders. Dry runs of 11 Dec 2026 on the feeds of that morning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAVE_J } from '../../sites/_shared/wave-j.js';
import { PROGRAMMES } from '../../tools/import-rules/lib/linkwise-programmes.mjs';
import { linkwiseSection } from '../../tools/import-rules/lib/linkwise-sections.mjs';
import { classify as sgwClassify } from '../../sites/sgw/category-rules.js';

const load = k => import(`../../tools/import-rules/${k}.mjs`);
const LEGACY = ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw'];

test('L288 J2: the list = the rules, older sites only, names safe for wrangler; only Ouros (US dollars) has a line', async () => {
  const lines = readFileSync(new URL('../../tools/massive/wave-j2-1212.txt', import.meta.url), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  assert.equal(lines.length, 7);
  for (const l of lines) {
    const [key, site] = l.split(':');
    assert.ok(LEGACY.includes(site), `${l}: an older site`);
    if (key.startsWith('lw-')) { assert.ok(PROGRAMMES.some(p => `lw-${p.id}` === key && p.site === site), `${key} in linkwise-programmes.mjs`); continue; }
    const m = await load(key);
    assert.ok(m.RULES.sites.includes(site), `${key} lists ${site}`);
    assert.match(m.RULES.retailer, /^[A-Za-z0-9 .-]{2,40}$/, `${key}: shop name safe for wrangler (L63)`);
    const line = WAVE_J.find(x => x.site === site && x.retailer === m.RULES.retailer);
    if (m.RULES.currency === 'USD') assert.deepEqual(line && [...line.countries], ['US'], `${key}: dollars, the US only`);
    else assert.ok(!line, `${key}: a UK shop needs no line`);
  }
  assert.deepEqual(PROGRAMMES.find(p => p.id === 14178), { id: 14178, name: 'La Beaute', site: 'wgw', cc: ['GR'] });
});

test('L288 J2: Suitableshop sizes joined, folders placed; Home Art Haven by the last word; PHORIA kinds; Urban by folder; Ouros by folder', async () => {
  const s = await load('wj-suitableshop-uk');
  assert.equal(s.displayName('Desoto Essential Shirt Hai Jersey Navy Blue Dark Blue size 48'), 'Desoto Essential Shirt Hai Jersey Navy Blue Dark Blue');
  assert.equal(s.classify({ name: 'Gant Boxers Trunk 3-Pack Black Grey White size S', feedCategory: 'Boxers' }).subcategory, 'Underwear');
  assert.equal(s.classify({ name: 'Fred Perry Polo Twin Tipped M3600 74A Red size L', feedCategory: 'Polo Shirts' }).subcategory, 'Shirts');
  assert.match(s.classify({ name: 'Shoe polish brown', feedCategory: 'Shoe Care & Repair' }).reject, /shoe care/);
  const h = await load('wj-homearthaven-uk');
  assert.equal(h.classify({ name: 'Park Bench in Autumn Cotton Cushion', feedCategory: 'Art' }).subcategory, 'Cushion');
  assert.equal(h.classify({ name: 'Teacup Hen Blanket', feedCategory: 'Art' }).subcategory, 'Throw');
  assert.equal(h.classify({ name: 'Geometric Peaks Canvas', feedCategory: 'Art' }).subcategory, 'Wall Art');
  const p = await load('wj-phoria-uk');
  assert.equal(p.classify({ name: 'Bond Chain Bracelet' }).subcategory, 'Bracelets');
  assert.equal(p.classify({ name: 'Hookup Chain Ring II' }).subcategory, 'Rings');
  assert.equal(p.classify({ name: 'Nova Hand Chain' }).subcategory, 'Jewellery');
  assert.equal(p.displayName('Runaway-clasp-gold'), 'Runaway clasp gold');
  const u = await load('wj-urbansunglasses-uk');
  assert.equal(u.classify({ name: 'Gucci GG0748S 001 Sunglasses', feedCategory: "Men's Sunglasses" }).site, 'mgw');
  assert.equal(u.classify({ name: 'Prada PR17WS 19Q10D Sunglasses', feedCategory: "Women's Sunglasses" }).site, 'wgw');
  const o = await load('wj-ouros-us');
  assert.equal(o.classify({ name: 'Marquise Lab Diamond Bezel Set Engagement Ring', feedCategory: 'Engagement Rings' }).subcategory, 'Rings');
  assert.ok(o.classify({ name: '1.50 CT Oval Lab Grown Diamond', feedCategory: 'Loose Stones' }).reject);
  assert.equal(o.RULES.currency, 'USD');
});

test('L288 J2: the Finnish shops keep children\'s items out; golf and kick scooters to Golf, Skate & More', () => {
  const src = JSON.parse(readFileSync(new URL('../../sites/sgw/sources.json', import.meta.url), 'utf8')).sources;
  const fb = src.find(x => x.retailer === 'FitBalance FI');
  const tr = src.find(x => x.retailer === 'Trainershop FI');
  for (const s of [fb, tr]) {
    const deny = new RegExp(s.denyNames.join('|'), 'i');
    for (const n of ['Loopo Little House 5in1 - lasten sisäkiipeilyteline', 'IGLU Soft Play Tunnel Set - Pehmopalikkasetti', 'Keinu - lautakeinu sisäkäyttöön', 'Lila kypärä lapselle XS 48–52 cm', 'Nuorten in-line rullaluistimet Vibe turkoosi']) assert.ok(deny.test(n), `${s.retailer}: ${n}`);
    assert.ok(!deny.test('HMS Slam ball kuntopallo 4kg'), `${s.retailer}: an adult item stays`);
  }
  assert.equal(sgwClassify('Pure Swing Speed Trainer 85 - Regular Flex', 'Urheilutarvikkeet|Ulkoilma-aktiviteetit|Golf > Golf', '', fb).slug, 'golf-skate-more');
  assert.equal(sgwClassify('Taitettava Nils Extreme potkulauta HM0107', 'Urheilutarvikkeet|Ulkoilma-aktiviteetit|Potkulaudat', '', fb).slug, 'golf-skate-more');
});

test('L288 J2: VNP GR English leaf folders are placed; a board game elsewhere is not', () => {
  const vnp = { advertiserId: 14156, retailer: 'VNP GR' };
  assert.equal(linkwiseSection('TGW', 'Samsung Galaxy Tab A9 8.7 64GB Wi-Fi', 'Tablets', vnp).slug, 'laptops-computing');
  assert.equal(linkwiseSection('TGW', 'Kingston DataTraveler Exodia 64GB USB 3.2', 'Memory devices', vnp).slug, 'accessories-storage');
  assert.equal(linkwiseSection('TGW', 'WD Elements 2TB USB 3.0', 'HDDs', vnp).slug, 'accessories-storage');
  assert.equal(linkwiseSection('TGW', 'EA Sports FC 26 PS5', 'Games', vnp).slug, 'gaming');
  assert.equal(linkwiseSection('TGW', 'Monopoly Classic', 'Επιτραπέζια > Board games', vnp).ok, false);
  // A whole folder anywhere in the path (VNP's «Memory devices > DIMM (DDR V)», «Kühlung > Luftkühlung»), never a word in a name.
  assert.equal(linkwiseSection('TGW', 'Kingston FURY Beast 16GB DDR5', 'Αρχική > Memory devices > DIMM (DDR V)', vnp).sub, 'PC components');
  assert.equal(linkwiseSection('TGW', 'Noctua NH-D15 chromax.black', 'Αρχική > Kühlung > Luftkühlung', vnp).sub, 'PC components');
  assert.equal(linkwiseSection('TGW', 'Ruijie Reyee Switch RG-ES205GC', 'Αρχική > Network Equipment', vnp).slug, 'smart-home-wifi');
  assert.equal(linkwiseSection('TGW', 'Seagate Exos X20 20TB', 'Αρχική > Enterprise drives > Enterprise HDDs', vnp).slug, 'accessories-storage');
});
